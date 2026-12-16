"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, RefreshCw, Loader2 } from "lucide-react";
import {
  checkPaymentStatus,
  continueKhaltiPayment,
} from "./payment-actions";

type Props = {
  orderId: string;
  trackingToken: string;
};

export default function PaymentControls({
  orderId,
  trackingToken,
}: Props) {
  const router = useRouter();

  const [loading, setLoading] = useState<
    "continue" | "check" | null
  >(null);

  const [message, setMessage] = useState("");

  async function handleContinue() {
    if (loading) return;

    setLoading("continue");
    setMessage("");

    try {
      const result = await continueKhaltiPayment(
        orderId,
        trackingToken,
      );

      if (result.paymentUrl) {
        window.location.assign(result.paymentUrl);
        return;
      }

      if (result.error) {
        setMessage(result.error);
      }

      router.refresh();
    } catch {
      setMessage("Unable to continue payment. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  async function handleCheck() {
    if (loading) return;

    setLoading("check");
    setMessage("");

    try {
      const result = await checkPaymentStatus(
        orderId,
        trackingToken,
      );

      if (result.error) {
        setMessage(result.error);
      }

      router.refresh();
    } catch {
      setMessage("Unable to check payment status. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <button
        type="button"
        onClick={handleContinue}
        disabled={loading !== null}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#5c2d91] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#482373] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading === "continue" ? (
          <Loader2 size={18} className="animate-spin" />
        ) : (
          <ArrowRight size={18} />
        )}

        {loading === "continue"
          ? "Checking payment..."
          : "Continue payment"}
      </button>

      <button
        type="button"
        onClick={handleCheck}
        disabled={loading !== null}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#e7dfd4] px-4 py-3 text-sm font-medium text-[#a85520] transition hover:bg-[#faf6ee] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading === "check" ? (
          <Loader2 size={18} className="animate-spin" />
        ) : (
          <RefreshCw size={18} />
        )}

        {loading === "check"
          ? "Verifying payment..."
          : "Check payment status"}
      </button>

      {message && (
        <p
          role="status"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
        >
          {message}
        </p>
      )}
    </div>
  );
}