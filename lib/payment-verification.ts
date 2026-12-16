import "server-only";

import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { lookupKhaltiPayment } from "@/lib/khalti";

type VerificationResult =
  | {
      success: true;
      orderId: string;
      trackingToken: string;
    }
  | {
      success: false;
      error: string;
      status: number;
      pending?: boolean;
    };

export async function verifyKhaltiPayment(
  pidx: string,
  callbackToken: string,
): Promise<VerificationResult> {
  let client: PoolClient | undefined;
  let discardConnection = false;

  try {
    // Validate the payment reference and security token.
    const existing = await db.query(
      `SELECT id
       FROM payment
       WHERE pidx = $1
         AND callback_token = $2
         AND payment_method = 'khalti'`,
      [pidx, callbackToken],
    );

    if (existing.rows.length === 0) {
      return {
        success: false,
        error: "Payment not found.",
        status: 404,
      };
    }

    // Verify the actual payment directly with Khalti.
    const verification = await lookupKhaltiPayment(pidx);

    client = await db.connect();
    await client.query("BEGIN");

    // Lock the order first to maintain consistent lock ordering.
    const lockedOrder = await client.query(
      `SELECT o.id
   FROM cafe_order AS o
   JOIN payment AS p
     ON p.order_id = o.id
   WHERE p.pidx = $1
     AND p.callback_token = $2
     AND p.payment_method = 'khalti'
   FOR UPDATE OF o`,
      [pidx, callbackToken],
    );

    if (lockedOrder.rows.length === 0) {
      await client.query("ROLLBACK");

      return {
        success: false,
        error: "Payment not found.",
        status: 404,
      };
    }

    // Lock the payment and order records.
    const result = await client.query<{
      payment_id: string;
      order_id: string;
      amount: string;
      order_total: string;
      payment_status: string;
      order_status: string;
      tracking_token: string;
      transaction_id: string | null;
    }>(
      `SELECT p.id AS payment_id,
              p.order_id,
              p.amount,
              p.payment_status,
              p.transaction_id,
              o.total AS order_total,
              o.status AS order_status,
              o.tracking_token
       FROM payment AS p
       JOIN cafe_order AS o ON o.id = p.order_id
       WHERE p.pidx = $1
         AND p.callback_token = $2
         AND p.payment_method = 'khalti'
       FOR UPDATE OF p`,
      [pidx, callbackToken],
    );

    const payment = result.rows[0];

    if (!payment) {
      await client.query("ROLLBACK");

      return {
        success: false,
        error: "Payment not found.",
        status: 404,
      };
    }

    const expectedAmount = Math.round(Number(payment.amount) * 100);

    const orderAmount = Math.round(Number(payment.order_total) * 100);

    if (
      verification.total_amount !== expectedAmount ||
      expectedAmount !== orderAmount
    ) {
      await client.query("ROLLBACK");

      return {
        success: false,
        error: "Payment amount does not match the order.",
        status: 409,
      };
    }

    // Recognise an existing pending payment.
    if (
      ["Initiated", "Pending"].includes(verification.status) &&
      verification.refunded === false &&
      payment.payment_status === "pending" &&
      payment.order_status === "awaiting_payment"
    ) {
      await client.query("ROLLBACK");

      return {
        success: false,
        error: "Your payment is still pending.",
        status: 409,
        pending: true,
      };
    }

    if (verification.status === "Completed") {
      if (
        verification.refunded !== false ||
        typeof verification.transaction_id !== "string" ||
        !verification.transaction_id
      ) {
        await client.query("ROLLBACK");

        return {
          success: false,
          error: "Payment requires further verification.",
          status: 409,
        };
      }

      if (
        payment.payment_status === "pending" &&
        payment.order_status === "awaiting_payment"
      ) {
        await client.query(
          `UPDATE payment
           SET payment_status = 'paid',
               transaction_id = $1,
               paid_at = NOW()
           WHERE id = $2`,
          [verification.transaction_id, payment.payment_id],
        );

        await client.query(
          `UPDATE cafe_order
           SET status = CASE
             WHEN order_source = 'pos' THEN 'accepted'
             ELSE 'pending'
           END
           WHERE id = $1
             AND status = 'awaiting_payment'`,
          [payment.order_id],
        );
      } else if (
        payment.payment_status !== "paid" ||
        payment.transaction_id !== verification.transaction_id ||
        payment.order_status === "awaiting_payment"
      ) {
        await client.query("ROLLBACK");

        return {
          success: false,
          error: "Payment requires manual review.",
          status: 409,
        };
      }
    } else {
      const terminalStatus =
        verification.status === "Expired"
          ? "expired"
          : verification.status === "User canceled"
            ? "cancelled"
            : verification.status === "Failed"
              ? "failed"
              : null;

      if (
        terminalStatus &&
        payment.payment_status === "pending" &&
        payment.order_status === "awaiting_payment"
      ) {
        await client.query(
          `UPDATE payment
           SET payment_status = $1
           WHERE id = $2`,
          [terminalStatus, payment.payment_id],
        );

        await client.query(
          `UPDATE cafe_order
           SET status = 'cancelled'
           WHERE id = $1
             AND status = 'awaiting_payment'`,
          [payment.order_id],
        );
      } else if (
        !terminalStatus ||
        payment.payment_status !== terminalStatus ||
        payment.order_status !== "cancelled"
      ) {
        await client.query("ROLLBACK");

        return {
          success: false,
          error: "Payment is not confirmed or requires manual review.",
          status: 409,
        };
      }
    }

    await client.query("COMMIT");

    return {
      success: true,
      orderId: payment.order_id,
      trackingToken: payment.tracking_token,
    };
  } catch (error) {
    console.error(
      "[Khalti verification]",
      error instanceof Error ? error.message : "Unknown error",
    );

    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discardConnection = true;
      }
    }

    return {
      success: false,
      error: "Unable to verify payment. Please try again.",
      status: 503,
    };
  } finally {
    client?.release(discardConnection);
  }
}
