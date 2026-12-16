"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Wallet, Loader2 } from "lucide-react";
import { markCashAsPaid } from "./actions";

type Props = {
  cafeId: string;
  orderId: string;
  total: string;
};

export default function CashPaymentButton({
  cafeId,
  orderId,
  total,
}: Props) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handlePayment() {
    if (submitting.current) return;

    const confirmed = window.confirm(
      `Confirm that you have received NPR ${Number(total).toFixed(2)} in cash?`,
    );

    if (!confirmed) return;

    submitting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result = await markCashAsPaid(cafeId, orderId);

      if (result.error) {
        setMessage(result.error);
      }

      router.refresh();
    } catch {
      setMessage(
        "Unable to confirm payment. Refresh to check the payment status.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <div className="mt-4 space-y-2">
      <button
        type="button"
        onClick={handlePayment}
        disabled={isLoading}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#a85520] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? (
          <Loader2 size={18} className="animate-spin" />
        ) : (
          <Wallet size={18} />
        )}

        {isLoading ? "Recording payment..." : "Mark as paid"}
      </button>

      <p className="text-center text-xs text-stone-500">
        Confirm only after receiving cash from the customer.
      </p>

      {message && (
        <p role="alert" className="text-xs text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}