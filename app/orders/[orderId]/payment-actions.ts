"use server";

import { db } from "@/lib/db";
import { verifyKhaltiPayment } from "@/lib/payment-verification";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function checkPaymentStatus(
  orderId: string,
  trackingToken: string,
) {
  if (
    typeof orderId !== "string" ||
    typeof trackingToken !== "string" ||
    !uuidPattern.test(orderId) ||
    !uuidPattern.test(trackingToken)
  ) {
    return { error: "Invalid order reference." };
  }

  try {
    const result = await db.query<{
      pidx: string | null;
      callback_token: string | null;
      payment_status: string;
    }>(
      `SELECT p.pidx,
              p.callback_token,
              p.payment_status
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

    const payment = result.rows[0];

    if (!payment) {
      return { error: "Payment not found." };
    }

    if (payment.payment_status !== "pending") {
      return { success: true };
    }

    if (!payment.pidx || !payment.callback_token) {
      return {
        error:
          "Payment initiation could not be confirmed. Contact the café before paying again.",
      };
    }

    const verification = await verifyKhaltiPayment(
      payment.pidx,
      payment.callback_token,
    );

    if (!verification.success) {
      return {
        error: verification.error,
        pending: verification.pending === true,
      };
    }

    return { success: true };
  } catch {
    return {
      error: "Unable to check payment status. Please try again.",
    };
  }
}

export async function continueKhaltiPayment(
  orderId: string,
  trackingToken: string,
) {
  if (
    typeof orderId !== "string" ||
    typeof trackingToken !== "string" ||
    !uuidPattern.test(orderId) ||
    !uuidPattern.test(trackingToken)
  ) {
    return { error: "Invalid order reference." };
  }

  try {
    // Check the latest payment status first.
    const verification = await checkPaymentStatus(orderId, trackingToken);

    if (!verification.error) {
      return { refresh: true };
    }

    if (!verification.pending) {
      return { error: verification.error };
    }

    // Retrieve the existing payment session.
    const result = await db.query<{
      payment_url: string | null;
    }>(
      `SELECT p.payment_url
       FROM payment AS p
       JOIN cafe_order AS o ON o.id = p.order_id
       WHERE o.id = $1
         AND o.tracking_token = $2
         AND o.status = 'awaiting_payment'
         AND p.payment_method = 'khalti'
         AND p.payment_status = 'pending'
       LIMIT 1`,
      [orderId, trackingToken],
    );

    const payment = result.rows[0];

    if (!payment?.payment_url) {
      return {
        error:
          "No resumable payment session found. Check your payment status or contact the café.",
      };
    }

    const paymentUrl = new URL(payment.payment_url);

    if (
      paymentUrl.protocol !== "https:" ||
      paymentUrl.hostname !== "test-pay.khalti.com"
    ) {
      return { error: "Invalid payment URL." };
    }

    // Resume the confirmed pending payment session.
    return {
      paymentUrl: paymentUrl.toString(),
    };
  } catch {
    return {
      error: "Unable to resume payment. Please try again.",
    };
  }
}
