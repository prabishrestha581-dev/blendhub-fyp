"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X, ShoppingBag } from "lucide-react";

type Props = {
  children: ReactNode;
  isOpen: boolean;
  onClose: () => void;
  locked?: boolean;
};

export default function CartModal({
  children,
  isOpen,
  onClose,
  locked = false,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cart-modal-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!locked) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-[#e7dfd4] bg-white p-0 text-[#2b1709] shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e7dfd4] bg-white px-5 py-4">
        <div className="flex items-center gap-3">
          <ShoppingBag
            size={23}
            className="text-[#a85520]"
          />

          <h2
            id="cart-modal-title"
            className="text-xl font-semibold"
          >
            Your cart
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={locked}
          aria-label="Close cart"
          className="rounded-lg p-2 text-stone-500 transition hover:bg-[#faf6ee] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <X size={22} />
        </button>
      </header>

      <div className="p-5 sm:p-6">
        {children}
      </div>
    </dialog>
  );
}