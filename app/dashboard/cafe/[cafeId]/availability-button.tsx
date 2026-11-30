"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { setMenuItemAvailability } from "./actions";

type Props = {
  cafeId: string;
  itemId: string;
  isAvailable: boolean;
};

export default function AvailabilityButton({
  cafeId,
  itemId,
  isAvailable,
}: Props) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleClick() {
    if (isLoading) return;

    setIsLoading(true);
    setMessage("");

    try {
      const result = await setMenuItemAvailability(
        cafeId,
        itemId,
        !isAvailable,
      );

      if (result.error) {
        setMessage(result.error);
        return;
      }

      router.refresh();
    } catch {
      setMessage("Unable to connect. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const buttonLabel = isAvailable
    ? "Mark unavailable"
    : "Mark available";

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={handleClick}
        disabled={isLoading}
        title={buttonLabel}
        aria-label={buttonLabel}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#ded4c7] text-[#8d4a11] transition hover:bg-[#ede0cf] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? (
          <Loader2 size={18} className="animate-spin" />
        ) : isAvailable ? (
          <EyeOff size={18} />
        ) : (
          <Eye size={18} />
        )}
      </button>

      {message && (
        <p
          role="alert"
          className="absolute right-0 top-full z-10 mt-2 w-48 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 shadow-sm"
        >
          {message}
        </p>
      )}
    </div>
  );
}