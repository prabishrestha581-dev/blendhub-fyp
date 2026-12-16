"use server";

import { headers } from "next/headers";
import type { PoolClient } from "pg";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

class OrderActionError extends Error {}

export async function updateOrderStatus(
  cafeId: string,
  orderId: string,
  nextStatus: string,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  let allowedCurrentStatuses: string[];
  let allowedRoles: string[];

  switch (nextStatus) {
    case "accepted":
      allowedCurrentStatuses = ["pending"];
      allowedRoles = ["owner", "staff"];
      break;

    case "preparing":
      allowedCurrentStatuses = ["accepted"];
      allowedRoles = ["owner", "staff", "kitchen"];
      break;

    case "ready":
      allowedCurrentStatuses = ["preparing"];
      allowedRoles = ["owner", "staff", "kitchen"];
      break;

    case "completed":
      allowedCurrentStatuses = ["ready"];
      allowedRoles = ["owner", "staff"];
      break;

    case "cancelled":
      allowedCurrentStatuses = ["pending", "accepted"];
      allowedRoles = ["owner", "staff"];
      break;

    default:
      return { error: "Invalid order status." };
  }

  let client: PoolClient | undefined;
  let discardConnection = false;

  try {
    client = await db.connect();

    await client.query("BEGIN");

    // Lock the order before checking or changing payment status.
    const orderResult = await client.query<{
      id: string;
      status: string;
      total: string;
    }>(
      `SELECT o.id, o.status, o.total
       FROM cafe_order AS o
       JOIN cafe_member AS m
         ON m.cafe_id = o.cafe_id
       WHERE o.id::text = $1
         AND o.cafe_id::text = $2
         AND m.user_id = $3
         AND m.role = ANY($4::text[])
       FOR UPDATE OF o
       FOR SHARE OF m`,
      [orderId, cafeId, session.user.id, allowedRoles],
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new OrderActionError(
        "Order not found or access denied.",
      );
    }

    if (!allowedCurrentStatuses.includes(order.status)) {
      throw new OrderActionError(
        "The order status has changed. Refresh the page.",
      );
    }

    // Check the latest payment records.
    const paymentResult = await client.query<{
      payment_method: string;
      payment_status: string;
      amount: string;
    }>(
      `SELECT payment_method, payment_status, amount
       FROM payment
       WHERE order_id = $1`,
      [order.id],
    );

    const payments = paymentResult.rows;

    const hasKhaltiPayment = payments.some(
      (payment) => payment.payment_method === "khalti",
    );

    const hasPaidPayment = payments.some(
      (payment) => payment.payment_status === "paid",
    );

    const orderTotalPaisa = Math.round(
      Number(order.total) * 100,
    );

    const hasFullPayment = payments.some(
      (payment) =>
        payment.payment_status === "paid" &&
        Math.round(Number(payment.amount) * 100) ===
          orderTotalPaisa,
    );

    const hasPaidKhaltiPayment = payments.some(
      (payment) =>
        payment.payment_method === "khalti" &&
        payment.payment_status === "paid" &&
        Math.round(Number(payment.amount) * 100) ===
          orderTotalPaisa,
    );

    // Paid orders require a separate refund workflow.
    if (nextStatus === "cancelled" && hasPaidPayment) {
      throw new OrderActionError(
        "Paid orders cannot be cancelled without a refund.",
      );
    }

    // Never process an unverified Khalti order.
    if (hasKhaltiPayment && !hasPaidKhaltiPayment) {
      throw new OrderActionError(
        "Khalti payment must be verified first.",
      );
    }

    // Payment is required before completing an order.
    if (
      nextStatus === "completed" &&
      orderTotalPaisa > 0 &&
      !hasFullPayment
    ) {
      throw new OrderActionError(
        "Collect payment before completing this order.",
      );
    }

    await client.query(
      `UPDATE cafe_order
       SET status = $1
       WHERE id = $2`,
      [nextStatus, order.id],
    );

    // Cancel outstanding cash payments with the order.
    if (nextStatus === "cancelled") {
      await client.query(
        `UPDATE payment
         SET payment_status = 'cancelled'
         WHERE order_id = $1
           AND payment_method = 'cash'
           AND payment_status = 'pending'`,
        [order.id],
      );
    }

    await client.query("COMMIT");

    return { success: true };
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
        error instanceof OrderActionError
          ? error.message
          : "Could not update the order. Please try again.",
    };
  } finally {
    client?.release(discardConnection);
  }
}

export async function markCashAsPaid(
  cafeId: string,
  orderId: string,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  let client: PoolClient | undefined;
  let discardConnection = false;

  try {
    client = await db.connect();

    await client.query("BEGIN");

    // Lock the same order record used by updateOrderStatus.
    const orderResult = await client.query<{
      id: string;
      status: string;
      total: string;
    }>(
      `SELECT o.id, o.status, o.total
       FROM cafe_order AS o
       JOIN cafe_member AS m
         ON m.cafe_id = o.cafe_id
       WHERE o.id::text = $1
         AND o.cafe_id::text = $2
         AND m.user_id = $3
         AND m.role IN ('owner', 'staff')
       FOR UPDATE OF o
       FOR SHARE OF m`,
      [orderId, cafeId, session.user.id],
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new OrderActionError(
        "Order not found or access denied.",
      );
    }

    if (
      order.status === "cancelled" ||
      order.status === "awaiting_payment"
    ) {
      throw new OrderActionError(
        "Cash payment cannot be recorded for this order.",
      );
    }

    const result = await client.query(
      `UPDATE payment AS p
       SET payment_status = 'paid',
           paid_at = NOW()
       WHERE p.order_id = $1
         AND p.payment_method = 'cash'
         AND p.payment_status = 'pending'
         AND p.amount = $2::numeric
         AND NOT EXISTS (
           SELECT 1
           FROM payment AS existing
           WHERE existing.order_id = p.order_id
             AND (
               existing.payment_status = 'paid'
               OR existing.payment_method = 'khalti'
             )
         )
       RETURNING p.id`,
      [order.id, order.total],
    );

    if (result.rows.length === 0) {
      throw new OrderActionError(
        "Payment is already recorded or unavailable.",
      );
    }

    await client.query("COMMIT");

    return { success: true };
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
        error instanceof OrderActionError
          ? error.message
          : "Could not record cash payment. Please try again.",
    };
  } finally {
    client?.release(discardConnection);
  }
}