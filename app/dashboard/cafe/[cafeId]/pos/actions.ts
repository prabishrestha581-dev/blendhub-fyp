"use server";

import type { PoolClient } from "pg";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startKhaltiPayment } from "@/lib/payment";
import { verifyKhaltiPayment } from "@/lib/payment-verification";

type PosOrderInput = {
  cafeId: string;
  requestId: string;
  orderType: "dine_in" | "takeaway";
  tableId: string | null;
  paymentMethod?: "cash" | "khalti";
  cashReceived?: boolean;
  confirmedAmountPaisa?: number;
  items: { id: string; quantity: number }[];
};

type PosOrderResult =
  | {
      error: string;
      retryable?: boolean;
      orderId?: never;
      total?: never;
      paymentStatus?: never;
      paymentMethod?: never;
      paymentUrl?: never;
    }
  | {
      error?: never;
      orderId: string;
      total: string;
      paymentStatus: string | null;
      paymentMethod: "cash" | "khalti";
      paymentUrl?: string;
    };

class PosOrderError extends Error {}

async function finishPosCheckout(
  orderId: string,
  total: string,
  trackingToken: string,
  paymentMethod: "cash" | "khalti",
  paymentStatus: string | null,
): Promise<PosOrderResult> {
  const orderResult = {
    orderId,
    total,
    paymentMethod,
    paymentStatus,
  };

  if (paymentMethod === "cash") {
    return orderResult;
  }

  const result = await db.query<{
    pidx: string | null;
    callback_token: string | null;
    payment_status: string;
    order_status: string;
  }>(
    `SELECT p.pidx,
            p.callback_token,
            p.payment_status,
            o.status AS order_status
     FROM payment AS p
     JOIN cafe_order AS o ON o.id = p.order_id
     WHERE o.id = $1
       AND o.tracking_token = $2
       AND p.payment_method = 'khalti'
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT 1`,
    [orderId, trackingToken],
  );

  const existing = result.rows[0];

  if (!existing) {
    return {
      error: "Payment record not found.",
      retryable: true,
    };
  }

  if (
    existing.payment_status !== "pending" ||
    existing.order_status !== "awaiting_payment"
  ) {
    return {
      ...orderResult,
      paymentStatus: existing.payment_status,
    };
  }

  if (existing.pidx && existing.callback_token) {
    const verification = await verifyKhaltiPayment(
      existing.pidx,
      existing.callback_token,
    );

    if (verification.success) {
      const updated = await db.query<{
        payment_status: string;
      }>(
        `SELECT payment_status
         FROM payment
         WHERE pidx = $1
           AND callback_token = $2`,
        [existing.pidx, existing.callback_token],
      );

      return {
        ...orderResult,
        paymentStatus: updated.rows[0]?.payment_status ?? "pending",
      };
    }

    if (!verification.pending) {
      return {
        error: verification.error,
        retryable: true,
      };
    }
  } else if (process.env.KHALTI_ENABLED !== "true") {
    return {
      error: "New online payment sessions are disabled.",
      retryable: true,
    };
  }

  const payment = await startKhaltiPayment(orderId, trackingToken);

  if (payment.error !== undefined) {
    return {
      error: payment.error,
      retryable: true,
    };
  }

  return {
    ...orderResult,
    paymentStatus: "pending",
    paymentUrl: payment.paymentUrl,
  };
}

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

  if (
    input.cashReceived !== undefined &&
    typeof input.cashReceived !== "boolean"
  ) {
    return {
      error: "Invalid cash payment confirmation.",
      retryable: false,
    };
  }

  const cashReceived = input.cashReceived === true;

  const paymentMethod = input.paymentMethod ?? "cash";

  if (paymentMethod !== "cash" && paymentMethod !== "khalti") {
    return {
      error: "Invalid payment method.",
      retryable: false,
    };
  }

  if (paymentMethod === "khalti" && cashReceived) {
    return {
      error: "Khalti payments cannot be confirmed as cash.",
      retryable: false,
    };
  }

  const khaltiEnabled = process.env.KHALTI_ENABLED === "true";

  if (
    cashReceived &&
    (!Number.isSafeInteger(input.confirmedAmountPaisa) ||
      Number(input.confirmedAmountPaisa) <= 0)
  ) {
    return {
      error: "Invalid confirmed cash amount.",
      retryable: false,
    };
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

    const inserted = await client.query<{
      id: string;
      tracking_token: string;
    }>(
      `INSERT INTO cafe_order (
     cafe_id, request_id, customer_name, customer_phone,
     status, total, order_source, order_type,
     created_by_user_id, table_id
   )
   VALUES (
    $1, $2, NULL, NULL,
    $6, 0, 'pos', $3, $4, $5
   )
   ON CONFLICT (cafe_id, request_id) DO NOTHING
   RETURNING id, tracking_token`,
      [
        input.cafeId,
        input.requestId,
        input.orderType,
        session.user.id,
        input.tableId,
        paymentMethod === "khalti" ? "awaiting_payment" : "accepted",
      ],
    );

    // A retry returns this staff member's original POS order.
    if (inserted.rows.length === 0) {
      const previous = await client.query<{
        id: string;
        total: string;
        tracking_token: string;
        payment_method: "cash" | "khalti";
        payment_status: string | null;
      }>(
        `SELECT o.id,
                o.total,
                o.tracking_token,
                COALESCE(p.payment_method, 'cash') AS payment_method,
                p.payment_status
         FROM cafe_order AS o
         LEFT JOIN LATERAL (
           SELECT payment_method, payment_status
           FROM payment
           WHERE order_id = o.id
           ORDER BY
             CASE WHEN payment_status = 'paid' THEN 0 ELSE 1 END,
             created_at DESC,
             id DESC
           LIMIT 1
         ) AS p ON true
         WHERE o.cafe_id = $1
           AND o.request_id = $2
           AND o.order_source = 'pos'
           AND o.created_by_user_id = $3`,
        [input.cafeId, input.requestId, session.user.id],
      );

      if (!previous.rows[0]) {
        throw new PosOrderError(
          "This request ID belongs to another order. Start a new request.",
        );
      }

      const existingOrder = previous.rows[0];

      if (existingOrder.payment_method !== paymentMethod) {
        throw new Error(
          "The payment method cannot be changed for an existing order.",
        );
      }

      await client.query("COMMIT");

      client.release();
      client = undefined;

      return await finishPosCheckout(
        existingOrder.id,
        existingOrder.total,
        existingOrder.tracking_token,
        existingOrder.payment_method,
        existingOrder.payment_status,
      );
    }

    if (paymentMethod === "khalti" && !khaltiEnabled) {
      throw new PosOrderError("Online payments are not available right now.");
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

    if (cashReceived && input.confirmedAmountPaisa !== totalPaisa) {
      throw new PosOrderError(
        "The order total has changed. Review the current prices and reconcile the cash received before trying again.",
      );
    }

    if (paymentMethod === "khalti" && totalPaisa <= 0) {
      throw new PosOrderError("Invalid Khalti payment amount.");
    }

    const total = (totalPaisa / 100).toFixed(2);

    await client.query(`UPDATE cafe_order SET total = $1 WHERE id = $2`, [
      total,
      orderId,
    ]);

    if (totalPaisa > 0) {
      await client.query(
        `INSERT INTO payment (
       order_id,
       payment_method,
       payment_status,
       amount,
       paid_at
     )
     VALUES (
       $1,
       $2,
       $3,
       $4,
       CASE WHEN $3 = 'paid' THEN NOW() ELSE NULL END
     )`,
        [orderId, paymentMethod, cashReceived ? "paid" : "pending", total],
      );
    }

    await client.query("COMMIT");

    client.release();
    client = undefined;

    return await finishPosCheckout(
      orderId,
      total,
      inserted.rows[0].tracking_token,
      paymentMethod,
      totalPaisa > 0 ? (cashReceived ? "paid" : "pending") : null,
    );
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

export async function getPendingPosPayments(cafeId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  try {
    const result = await db.query<{
      order_id: string;
      request_id: string;
      total: string;
      created_at: string;
    }>(
      `SELECT
         o.id AS order_id,
         o.request_id,
         o.total,
         p.created_at
       FROM cafe_order AS o
       JOIN payment AS p
         ON p.order_id = o.id
       JOIN cafe_member AS m
         ON m.cafe_id = o.cafe_id
       WHERE o.cafe_id::text = $1
         AND m.user_id = $2
         AND m.role IN ('owner', 'staff')
         AND o.order_source = 'pos'
         AND o.status = 'awaiting_payment'
         AND p.payment_method = 'khalti'
         AND p.payment_status = 'pending'
       ORDER BY p.created_at DESC`,
      [cafeId, session.user.id],
    );

    return {
      payments: result.rows,
    };
  } catch {
    return {
      error: "Could not load pending payments.",
    };
  }
}

export async function recoverPosPayment(
  cafeId: string,
  orderId: string,
): Promise<PosOrderResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  if (!uuidPattern.test(cafeId) || !uuidPattern.test(orderId)) {
    return { error: "Invalid order reference." };
  }

  try {
    const result = await db.query<{
      id: string;
      total: string;
      tracking_token: string;
      payment_status: string;
    }>(
      `SELECT
         o.id,
         o.total,
         o.tracking_token,
         p.payment_status
       FROM cafe_order AS o
       JOIN payment AS p
         ON p.order_id = o.id
       JOIN cafe_member AS m
         ON m.cafe_id = o.cafe_id
       WHERE o.id = $1
         AND o.cafe_id = $2
         AND m.user_id = $3
         AND m.role IN ('owner', 'staff')
         AND o.order_source = 'pos'
         AND p.payment_method = 'khalti'
       ORDER BY
         CASE WHEN p.payment_status = 'paid' THEN 0 ELSE 1 END,
         p.created_at DESC,
         p.id DESC
       LIMIT 1`,
      [orderId, cafeId, session.user.id],
    );

    const order = result.rows[0];

    if (!order) {
      return {
        error: "Payment not found or access denied.",
      };
    }

    return await finishPosCheckout(
      order.id,
      order.total,
      order.tracking_token,
      "khalti",
      order.payment_status,
    );
  } catch {
    return {
      error: "Could not recover payment. Please try again.",
      retryable: true,
    };
  }
}
