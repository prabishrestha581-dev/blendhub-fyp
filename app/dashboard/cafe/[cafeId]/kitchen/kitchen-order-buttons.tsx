"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatus } from "../orders/actions";

type Props = {
  cafeId: string;
  orderId: string;
  status: string;
};

export default function KitchenOrderButtons({
  cafeId,
  orderId,
  status,
}: Props) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const nextStatus =
    status === "accepted"
      ? "preparing"
      : status === "preparing"
        ? "ready"
        : null;

  async function handleUpdate() {
    if (!nextStatus || submitting.current) return;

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
      setMessage("Unable to confirm the update. Refresh to check the status.");
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  if (!nextStatus) return null;

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={handleUpdate}
        disabled={isLoading}
        className="flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-[#a85520] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading
          ? "Updating..."
          : status === "accepted"
            ? "Start preparing"
            : "Mark as ready"}
      </button>

      {message && (
        <p role="alert" className="mt-3 text-xs leading-relaxed text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
