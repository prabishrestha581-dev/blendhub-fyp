"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import Modal from "./modal";
import MenuItemForm from "./menu-item-form";

type Props = {
  cafeId: string;
};

export default function AddMenuItemButton({
  cafeId,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#a85520] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#8d4a11]"
      >
        <Plus size={19} />
        Add item
      </button>

      {isOpen && (
        <Modal
          title="Add menu item"
          onClose={() => setIsOpen(false)}
        >
          <MenuItemForm
            cafeId={cafeId}
            onSaved={() => setIsOpen(false)}
          />
        </Modal>
      )}
    </>
  );
}