"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

type ModalProps = {
  children: ReactNode;
  title: string;
  onClose: () => void;
  drawer?: boolean;
  closeOnEscape?: boolean;
};

export default function Modal({
  children,
  title,
  onClose,
  drawer = false,
  closeOnEscape = true,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      dialog?.close();
    };
  }, []);

  useEffect(() => {
    if (!drawer) return;

    const media = window.matchMedia("(min-width: 1024px)");

    function handleResize() {
      if (media.matches) onClose();
    }

    media.addEventListener("change", handleResize);

    return () => {
      media.removeEventListener("change", handleResize);
    };
  }, [drawer, onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();

        if (closeOnEscape) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (drawer && event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={
        drawer
          ? "fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-hidden border-0 bg-transparent p-0 shadow-2xl backdrop:bg-black/50"
          : "fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-[#e7dfd4] bg-white p-6 text-[#2b1709] shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm sm:p-8"
      }
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close modal"
        className="absolute right-3 top-3 z-10 rounded-lg p-2 text-[#2b1709] transition hover:bg-black/5"
      >
        <X size={21} />
      </button>

      {children}
    </dialog>
  );
}
