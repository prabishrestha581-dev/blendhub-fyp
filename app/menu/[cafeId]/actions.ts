"use server";

import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { validateCustomerDetails } from "@/lib/customer-validation";
import { startKhaltiPayment } from "@/lib/payment";
import { verifyKhaltiPayment } from "@/lib/payment-verification";

type PaymentMethod = "cash" | "khalti";

type OrderInput = {
  cafeId: string;
  requestId: string;
  tableId?: string | null;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  items: { id: string; quantity: number }[];
};

type OrderResult =
  | {
      error: string;
      retryable?: boolean;
      orderId?: never;
      total?: never;
      trackingToken?: never;
      paymentUrl?: never;
    }
  | {
      error?: never;
      orderId: string;
      total: string;
      trackingToken: string;
      paymentUrl?: string;
      trackingUrl?: string;
    };
class OrderError extends Error {}

async function finishCheckout(
  orderId: string,
  total: string,
  trackingToken: string,
  paymentMethod: PaymentMethod,
): Promise<OrderResult> {
  if (paymentMethod === "cash") {
    return {
      orderId,
      total,
      trackingToken,
    };
  }

  const trackingUrl = `/orders/${orderId}?token=${encodeURIComponent(trackingToken)}`;

  // Check the current payment and order status.
  const result = await db.query<{
    payment_status: string;
    order_status: string;
    pidx: string | null;
    callback_token: string | null;
  }>(
    `SELECT p.payment_status,
       o.status AS order_status,
       p.pidx,
       p.callback_token
     FROM payment AS p
     JOIN cafe_order AS o ON o.id = p.order_id
     WHERE o.id = $1
       AND o.tracking_token = $2
       AND p.payment_method = 'khalti'
     ORDER BY
       CASE WHEN p.payment_status = 'paid' THEN 0 ELSE 1 END,
       p.created_at DESC,
       p.id DESC
     LIMIT 1`,
    [orderId, trackingToken],
  );

  const existingPayment = result.rows[0];

  if (!existingPayment) {
    return {
      error: "Payment record not found. Contact the café.",
      retryable: true,
    };
  }

  // Return completed or closed payments to tracking.
  if (
    existingPayment.payment_status !== "pending" ||
    existingPayment.order_status !== "awaiting_payment"
  ) {
    return {
      orderId,
      total,
      trackingToken,
      trackingUrl,
    };
  }

  // Reconcile an existing Khalti payment before resuming.
  if (existingPayment.pidx && existingPayment.callback_token) {
    await verifyKhaltiPayment(
      existingPayment.pidx,
      existingPayment.callback_token,
    );

    return {
      orderId,
      total,
      trackingToken,
      trackingUrl,
    };
  }

  if (process.env.KHALTI_ENABLED !== "true") {
    return {
      orderId,
      total,
      trackingToken,
      trackingUrl,
    };
  }

  // Initiate or resume the existing payment.
  const payment = await startKhaltiPayment(orderId, trackingToken);

  if (payment.error !== undefined) {
    // Keep the saved request and allow status recovery.
    return {
      orderId,
      total,
      trackingToken,
      trackingUrl,
    };
  }

  return {
    orderId,
    total,
    trackingToken,
    paymentUrl: payment.paymentUrl,
  };
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function placeOrder(input: OrderInput): Promise<OrderResult> {
  // TypeScript types do not validate incoming browser requests.
  if (
    !input ||
    typeof input.cafeId !== "string" ||
    typeof input.requestId !== "string" ||
    !uuidPattern.test(input.cafeId) ||
    !uuidPattern.test(input.requestId)
  ) {
    return { error: "Invalid order request. Refresh and try again." };
  }

  const paymentMethod = input.paymentMethod ?? "cash";

  if (paymentMethod !== "cash" && paymentMethod !== "khalti") {
    return { error: "Invalid payment method." };
  }

  const khaltiEnabled = process.env.KHALTI_ENABLED === "true";

  const tableId = input.tableId ?? null;

  if (
    tableId !== null &&
    (typeof tableId !== "string" || !uuidPattern.test(tableId))
  ) {
    return { error: "Invalid table. Scan the table QR code again." };
  }

  if (
    typeof input.customerName !== "string" ||
    typeof input.customerPhone !== "string"
  ) {
    return { error: "Enter your name and phone number." };
  }

  const customer = validateCustomerDetails(
    input.customerName,
    input.customerPhone,
  );

  if (customer.error !== undefined) {
    return { error: customer.error };
  }

  const { name, phone } = customer;

  if (
    !Array.isArray(input.items) ||
    input.items.length === 0 ||
    input.items.length > 50
  ) {
    return { error: "Choose between 1 and 50 different menu items." };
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

    // Claim this request ID. The unique constraint prevents duplicates.
    const inserted = await client.query<{
      id: string;
      tracking_token: string;
    }>(
      `INSERT INTO cafe_order
    (cafe_id, request_id, customer_name, customer_phone, total, status)
    VALUES ($1, $2, $3, $4, 0, $5)
    ON CONFLICT (cafe_id, request_id) DO NOTHING
    RETURNING id, tracking_token`,
      [
        input.cafeId,
        input.requestId,
        name,
        phone,
        paymentMethod === "khalti" ? "awaiting_payment" : "pending",
      ],
    );

    // Reuse an existing order when the same request is retried.
    if (inserted.rows.length === 0) {
      const previous = await client.query<{
        id: string;
        total: string;
        tracking_token: string;
        payment_method: PaymentMethod;
      }>(
        `SELECT o.id, o.total, o.tracking_token,
       CASE WHEN EXISTS (
         SELECT 1
         FROM payment AS p
         WHERE p.order_id = o.id
           AND p.payment_method = 'khalti'
       ) THEN 'khalti'
       ELSE 'cash'
       END AS payment_method
     FROM cafe_order AS o
     WHERE o.cafe_id = $1
       AND o.request_id = $2`,
        [input.cafeId, input.requestId],
      );

      const existingOrder = previous.rows[0];

      if (!existingOrder) {
        throw new OrderError("Could not find the previous order.");
      }

      if (existingOrder.payment_method !== paymentMethod) {
        throw new OrderError(
          "The payment method cannot be changed for an existing order.",
        );
      }

      await client.query("COMMIT");

      client.release();
      client = undefined;

      return await finishCheckout(
        existingOrder.id,
        existingOrder.total,
        existingOrder.tracking_token,
        existingOrder.payment_method,
      );
    }

    // Prevent new Khalti orders when online payments are disabled.
    if (paymentMethod === "khalti" && !khaltiEnabled) {
      throw new OrderError("Online payments are not available yet.");
    }

    const orderId = inserted.rows[0].id;

    if (tableId !== null) {
      const tableResult = await client.query(
        `SELECT id
     FROM cafe_table
     WHERE id = $1
       AND cafe_id = $2
       AND is_active = true
     FOR SHARE`,
        [tableId, input.cafeId],
      );

      if (tableResult.rows.length === 0) {
        throw new OrderError(
          "This table is unavailable or does not belong to this café. Scan the correct QR code again.",
        );
      }
    }

    // Read current prices and lock these items until the order is saved.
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
      throw new OrderError(
        "Some items are no longer on this café's menu. Refresh your menu.",
      );
    }

    let totalPaisa = 0;

    for (const item of menu.rows) {
      if (!item.is_available) {
        throw new OrderError(
          `${item.name} is currently unavailable. Remove it from your cart.`,
        );
      }

      const quantity = quantities.get(item.id)!;

      // Convert the database decimal string to whole paisa.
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

    await client.query(
      `UPDATE cafe_order
   SET total = $1,
       order_type = $3,
       table_id = $4
   WHERE id = $2`,
      [total, orderId, tableId === null ? "pickup" : "dine_in", tableId],
    );

    if (paymentMethod === "khalti" && totalPaisa <= 0) {
      throw new OrderError("Invalid payment amount.");
    }

    if (totalPaisa > 0) {
      await client.query(
        `INSERT INTO payment
       (order_id, payment_method, payment_status, amount)
     VALUES ($1, $2, 'pending', $3)`,
        [orderId, paymentMethod, total],
      );
    }

    await client.query("COMMIT");

    client.release();
    client = undefined;

    return await finishCheckout(
      orderId,
      total,
      inserted.rows[0].tracking_token,
      paymentMethod,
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
        error instanceof OrderError
          ? error.message
          : "Could not confirm the order. Retry using the same request.",
      retryable: !(error instanceof OrderError),
    };
  } finally {
    client?.release(discardConnection);
  }
}
