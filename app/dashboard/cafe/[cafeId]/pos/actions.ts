"use server";

import type { PoolClient } from "pg";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

type PosOrderInput = {
  cafeId: string;
  requestId: string;
  orderType: "dine_in" | "takeaway";
  tableId: string | null;
  items: { id: string; quantity: number }[];
};

type PosOrderResult =
  | {
      error: string;
      retryable?: boolean;
      orderId?: never;
      total?: never;
    }
  | {
      error?: never;
      orderId: string;
      total: string;
    };

class PosOrderError extends Error {}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createPosOrder(
  input: PosOrderInput,
): Promise<PosOrderResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  if (
    !input ||
    typeof input.cafeId !== "string" ||
    typeof input.requestId !== "string" ||
    !uuidPattern.test(input.cafeId) ||
    !uuidPattern.test(input.requestId)
  ) {
    return { error: "Invalid order request." };
  }

  if (input.orderType !== "dine_in" && input.orderType !== "takeaway") {
    return { error: "Choose dine-in or takeaway." };
  }

  if (
    input.orderType === "dine_in" &&
    (typeof input.tableId !== "string" || !uuidPattern.test(input.tableId))
  ) {
    return { error: "Choose a valid table for dine-in orders." };
  }

  if (input.orderType === "takeaway" && input.tableId !== null) {
    return { error: "Takeaway orders cannot have a table." };
  }

  if (
    !Array.isArray(input.items) ||
    input.items.length === 0 ||
    input.items.length > 50
  ) {
    return { error: "Choose between 1 and 50 different items." };
  }

  const quantities = new Map<string, number>();

  for (const item of input.items) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !uuidPattern.test(item.id) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      return { error: "Invalid item or quantity." };
    }

    const id = item.id.toLowerCase();

    if (quantities.has(id)) {
      return { error: "The cart contains a duplicate item." };
    }

    quantities.set(id, item.quantity);
  }

  let client: PoolClient | undefined;
  let discardConnection = false;

  try {
    client = await db.connect();
    await client.query("BEGIN");

    // Check and lock this membership until the transaction ends.
    const membership = await client.query(
      `SELECT user_id
       FROM cafe_member
       WHERE cafe_id::text = $1
         AND user_id = $2
         AND role IN ('owner', 'staff')
       FOR SHARE`,
      [input.cafeId, session.user.id],
    );

    if (membership.rows.length === 0) {
      throw new PosOrderError("Only this café's owner or staff can use POS.");
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO cafe_order (
     cafe_id, request_id, customer_name, customer_phone,
     status, total, order_source, order_type,
     created_by_user_id, table_id
   )
   VALUES (
     $1, $2, NULL, NULL,
     'accepted', 0, 'pos', $3, $4, $5
   )
   ON CONFLICT (cafe_id, request_id) DO NOTHING
   RETURNING id`,
      [
        input.cafeId,
        input.requestId,
        input.orderType,
        session.user.id,
        input.tableId,
      ],
    );

    // A retry returns this staff member's original POS order.
    if (inserted.rows.length === 0) {
      const previous = await client.query<{ id: string; total: string }>(
        `SELECT id, total
         FROM cafe_order
         WHERE cafe_id = $1
           AND request_id = $2
           AND order_source = 'pos'
           AND created_by_user_id = $3`,
        [input.cafeId, input.requestId, session.user.id],
      );

      if (!previous.rows[0]) {
        throw new PosOrderError(
          "This request ID belongs to another order. Start a new request.",
        );
      }

      await client.query("COMMIT");

      return {
        orderId: previous.rows[0].id,
        total: previous.rows[0].total,
      };
    }

    const orderId = inserted.rows[0].id;

    if (input.orderType === "dine_in") {
      const table = await client.query(
        `SELECT id
     FROM cafe_table
     WHERE id = $1
       AND cafe_id = $2
       AND is_active = true
     FOR SHARE`,
        [input.tableId, input.cafeId],
      );

      if (table.rows.length === 0) {
        throw new PosOrderError(
          "The selected table is unavailable or does not belong to this café.",
        );
      }
    }

    const menu = await client.query<{
      id: string;
      name: string;
      price: string;
      is_available: boolean;
    }>(
      `SELECT id, name, price, is_available
       FROM menu_item
       WHERE cafe_id = $1 AND id = ANY($2::uuid[])
       ORDER BY id
       FOR SHARE`,
      [input.cafeId, [...quantities.keys()]],
    );

    if (menu.rows.length !== quantities.size) {
      throw new PosOrderError(
        "Some items are no longer on this café's menu. Refresh the POS.",
      );
    }

    let totalPaisa = 0;

    for (const item of menu.rows) {
      if (!item.is_available) {
        throw new PosOrderError(
          `${item.name} is unavailable. Remove it from the cart.`,
        );
      }

      const quantity = quantities.get(item.id)!;
      const [rupees, paisa = ""] = item.price.split(".");
      const unitPaisa = Number(rupees) * 100 + Number(paisa.padEnd(2, "0"));

      totalPaisa += unitPaisa * quantity;

      await client.query(
        `INSERT INTO order_item
           (order_id, menu_item_id, item_name, unit_price, quantity)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, item.id, item.name, item.price, quantity],
      );
    }

    const total = (totalPaisa / 100).toFixed(2);

    await client.query(`UPDATE cafe_order SET total = $1 WHERE id = $2`, [
      total,
      orderId,
    ]);

    await client.query("COMMIT");

    return { orderId, total };
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discardConnection = true;
      }
    }

    return {
      error:
        error instanceof PosOrderError
          ? error.message
          : "Could not confirm the POS order. Retry the same request.",
      retryable: !(error instanceof PosOrderError),
    };
  } finally {
    client?.release(discardConnection);
  }
}
