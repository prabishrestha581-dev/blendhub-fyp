"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2 } from "lucide-react";
import { deleteMenuItem } from "./actions";
import Modal from "./modal";

type Props = {
  cafeId: string;
  itemId: string;
  itemName: string;
};

export default function DeleteMenuItemButton({
  cafeId,
  itemId,
  itemName,
}: Props) {
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const isDeleting = useRef(false);

  function handleClose() {
    if (isDeleting.current) return;

    setIsOpen(false);
    setMessage("");
  }

  async function handleDelete() {
    if (isDeleting.current) return;

    isDeleting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result = await deleteMenuItem(cafeId, itemId);

      if (result.error) {
        setMessage(result.error);
        return;
      }

      setIsOpen(false);
      router.refresh();
    } catch {
      setMessage(
        "Unable to connect. Refresh to check whether it was deleted.",
      );
    } finally {
      isDeleting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMessage("");
          setIsOpen(true);
        }}
        title="Delete item"
        aria-label={`Delete ${itemName}`}
        aria-haspopup="dialog"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100 hover:text-red-700"
      >
        <Trash2 size={18} />
      </button>

      {isOpen && (
        <Modal
          title="Delete menu item"
          onClose={handleClose}
        >
          <div className="space-y-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
              <Trash2 size={23} />
            </div>

            <div>
              <h2 className="text-xl font-semibold text-[#2b1709]">
                Delete menu item?
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-stone-500">
                Are you sure you want to delete{" "}
                <span className="font-semibold text-[#2b1709]">
                  {itemName}
                </span>
                ? This action cannot be undone.
              </p>
            </div>

            {message && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {message}
              </p>
            )}

            <div className="flex justify-end gap-3 border-t border-[#e7dfd4] pt-5">
              <button
                type="button"
                onClick={handleClose}
                disabled={isLoading}
                className="rounded-lg border border-[#ded4c7] px-4 py-2.5 text-sm font-medium text-[#2b1709] transition hover:bg-[#faf6ee] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={isLoading}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                ) : (
                  <Trash2 size={16} />
                )}

                {isLoading ? "Deleting..." : "Delete item"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}