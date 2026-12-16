"use client";

import { useEffect, useRef } from "react";
import {
  clearPendingOrder,
  decodePendingOrder,
} from "@/lib/pending-order-storage";
import { isOnlineRequest } from "@/lib/order-recovery";

type Props = {
  cafeId: string;
  requestId: string;
};

export default function PaymentRecovery({
  cafeId,
  requestId,
}: Props) {
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (errorRef.current) {
      errorRef.current.hidden = true;
    }

    try {
      const key = `blendhub:pending:online:${cafeId}`;

      const saved = decodePendingOrder(
        window.sessionStorage.getItem(key),
        isOnlineRequest,
      );

      if (
        saved &&
        saved.cafeId === cafeId &&
        saved.requestId === requestId &&
        saved.paymentMethod === "khalti"
      ) {
        clearPendingOrder(
          window.sessionStorage,
          key,
          requestId,
        );

        window.dispatchEvent(
          new Event("blendhub:pending-order-changed"),
        );
      }
    } catch {
      if (errorRef.current) {
        errorRef.current.hidden = false;
      }
    }
  }, [cafeId, requestId]);

  return (
    <p
      ref={errorRef}
      hidden
      role="alert"
      className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
    >
      Your payment status is available, but the saved
      checkout could not be cleared.
    </p>
  );
}
