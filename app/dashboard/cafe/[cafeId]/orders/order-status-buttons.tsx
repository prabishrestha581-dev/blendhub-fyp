"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatus } from "./actions";

type Props = {
  cafeId: string;
  orderId: string;
  status: string;
};

const nextSteps: Record<string, { status: string; label: string }> = {
  pending: { status: "accepted", label: "Accept order" },
  accepted: { status: "preparing", label: "Start preparing" },
  preparing: { status: "ready", label: "Mark as ready" },
  ready: { status: "completed", label: "Mark collected" },
};

export default function OrderStatusButtons({ cafeId, orderId, status }: Props) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const nextStep = Object.hasOwn(nextSteps, status)
    ? nextSteps[status]
    : undefined;

  const canCancel = status === "pending" || status === "accepted";

  async function handleUpdate(nextStatus: string) {
    if (submitting.current) return;

    if (
      nextStatus === "cancelled" &&
      !window.confirm("Cancel this order? This cannot be undone.")
    ) {
      return;
    }

    submitting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result = await updateOrderStatus(cafeId, orderId, nextStatus);

      if (result.error) {
        setMessage(result.error);
      }

      router.refresh();
    } catch {
      setMessage(
        "Unable to confirm the update. Refresh to check the current status.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  if (!nextStep && !canCancel) return null;

  return (
    <div className="space-y-3 border-t border-[#e7dfd4] pt-4">
      {nextStep && (
        <button
          type="button"
          onClick={() => handleUpdate(nextStep.status)}
          disabled={isLoading}
          className="flex min-h-11 w-full items-center justify-center rounded-md bg-[#a85520] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Updating..." : nextStep.label}
        </button>
      )}

      {canCancel && (
        <button
          type="button"
          onClick={() => handleUpdate("cancelled")}
          disabled={isLoading}
          className="w-full rounded-md px-4 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel order
        </button>
      )}

      {message && (
        <p role="alert" className="text-xs leading-relaxed text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
