"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateTableStatus } from "./actions";

type Props = {
  cafeId: string;
  tableId: string;
  tableNumber: number;
  isActive: boolean;
};

export default function TableStatusButton({
  cafeId,
  tableId,
  tableNumber,
  isActive,
}: Props) {
  const router = useRouter();
  const submitting = useRef(false);

  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleUpdate() {
    if (submitting.current) return;

    if (
      isActive &&
      !window.confirm(
        `Deactivate Table ${tableNumber}? New orders will not be allowed for this table.`,
      )
    ) {
      return;
    }

    submitting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result = await updateTableStatus(
        cafeId,
        tableId,
        !isActive,
      );

      if (result.error) {
        setMessage(result.error);
      }

      router.refresh();
    } catch {
      setMessage(
        "Unable to confirm the update. Refresh to check the table status.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <div className="mt-4 border-t border-[#e7dfd4] pt-3">
      <button
        type="button"
        onClick={handleUpdate}
        disabled={isLoading}
        className={`w-full rounded-md px-3 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          isActive
            ? "bg-[#faf6ee] text-[#2b1709] hover:bg-[#ede0cf]"
            : "bg-[#a85520] text-white hover:bg-[#8d4a11]"
        }`}
      >
        {isLoading
          ? "Updating..."
          : isActive
            ? "Deactivate"
            : "Activate"}
      </button>

      {message && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}