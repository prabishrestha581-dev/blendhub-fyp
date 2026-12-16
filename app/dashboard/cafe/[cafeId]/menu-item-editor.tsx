"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import Modal from "./modal";
import MenuItemForm from "./menu-item-form";

type Props = {
  cafeId: string;
  item: {
    id: string;
    name: string;
    category: string;
    price: string;
  };
};

export default function MenuItemEditor({ cafeId, item }: Props) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsEditing(true)}
        aria-haspopup="dialog"
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#ede0cf] px-4 py-2.5 text-sm font-medium text-[#8d4a11] transition hover:bg-[#e0cbb3]"
      >
        <Pencil size={16} />
        Edit item
      </button>

      {isEditing && (
        <Modal
          title="Edit menu item"
          onClose={() => setIsEditing(false)}
          closeOnEscape={false}
        >
          <MenuItemForm
            cafeId={cafeId}
            item={item}
            onSaved={() => setIsEditing(false)}
          />
        </Modal>
      )}
    </>
  );
}