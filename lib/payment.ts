import "server-only";

import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { initiateKhaltiPayment } from "@/lib/khalti";


type PaymentResult =
  | { paymentUrl: string; error?: never }
  | { error: string; paymentUrl?: never };

export async function startKhaltiPayment(
  orderId: string,
  trackingToken: string,
): Promise<PaymentResult> {
  try {
    // Find the existing pending Khalti payment.
    const result = await db.query<{
      id: string;
      amount: string;
      payment_url: string | null;
      initiation_started_at: Date | null;
    }>(
      `SELECT p.id, p.amount, p.payment_url,
              p.initiation_started_at
       FROM payment AS p
       JOIN cafe_order AS o ON o.id = p.order_id
       WHERE o.id = $1
         AND o.tracking_token = $2
         AND o.status = 'awaiting_payment'
         AND p.payment_method = 'khalti'
         AND p.payment_status = 'pending'`,
      [orderId, trackingToken],
    );

    const payment = result.rows[0];

    if (!payment) {
      return { error: "No pending Khalti payment found." };
    }

    // Reuse an existing payment session.
    if (payment.payment_url) {
      return { paymentUrl: payment.payment_url };
    }

    // Prevent duplicate initiation.
    if (payment.initiation_started_at) {
      return {
        error: "Payment initiation has already started. Please check your payment status.",
      };
    }

    const amountPaisa = Math.round(
      Number(payment.amount) * 100,
    );

    if (
      !Number.isSafeInteger(amountPaisa) ||
      amountPaisa <= 0
    ) {
      return { error: "Invalid payment amount." };
    }

    // Generate a separate callback security token.
    const callbackToken = randomUUID();

    // Atomically claim this payment attempt.
    const claimed = await db.query(
      `UPDATE payment
       SET initiation_started_at = NOW(),
           callback_token = $2
       WHERE id = $1
         AND initiation_started_at IS NULL
         AND payment_status = 'pending'
       RETURNING id`,
      [payment.id, callbackToken],
    );

    if (claimed.rows.length === 0) {
      return {
        error: "Payment is already being initiated.",
      };
    }

    // Contact Khalti outside a database transaction.
    const khalti = await initiateKhaltiPayment({
      orderId: payment.id,
      amountPaisa,
      orderName: "BlendHub cafe order",
      callbackToken,
    });

    // Save Khalti's payment reference and checkout URL.
    const saved = await db.query(
      `UPDATE payment
       SET pidx = $1,
           payment_url = $2
       WHERE id = $3
         AND payment_status = 'pending'
       RETURNING id`,
      [
        khalti.pidx,
        khalti.payment_url,
        payment.id,
      ],
    );

    if (saved.rows.length === 0) {
      return {
        error: "Unable to confirm payment initiation.",
      };
    }

    return {
      paymentUrl: khalti.payment_url,
    };
  } catch {
    return {
      error:
        "Unable to confirm payment initiation. Please check your payment status before retrying.",
    };
  }
}
