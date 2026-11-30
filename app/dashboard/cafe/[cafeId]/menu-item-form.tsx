"use client";

import { useId, useState } from "react";
import type { SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Plus, Save, Loader2 } from "lucide-react";
import { createMenuItem, updateMenuItem } from "./actions";

type MenuItem = {
  id: string;
  name: string;
  category: string;
  price: string;
};

type Props = {
  cafeId: string;
  item?: MenuItem;
  onSaved?: () => void;
};

export default function MenuItemForm({
  cafeId,
  item,
  onSaved,
}: Props) {
  const formId = useId();
  const isEditing = Boolean(item);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [fileName, setFileName] = useState("");

  async function handleSubmit(
    event: SubmitEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (isLoading) return;

    const form = event.currentTarget;
    const formData = new FormData(form);

    setIsLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const result = item
        ? await updateMenuItem(cafeId, item.id, formData)
        : await createMenuItem(cafeId, formData);

      if (result.error) {
        setIsError(true);
        setMessage(result.error);
        return;
      }

      if (!item) {
        form.reset();
        setFileName("");
      }

      setMessage(
        item ? "Menu item updated." : "Menu item added.",
      );

      router.refresh();
      onSaved?.();
    } catch {
      setIsError(true);
      setMessage("Unable to connect. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-[#ded4c7] bg-[#faf6ee]/40 px-3 py-3 text-sm text-[#2b1709] outline-none transition focus:border-[#a85520] focus:ring-2 focus:ring-[#a85520]/15 placeholder:text-gray-400";

  const labelClass =
    "text-sm font-medium text-[#2b1709]";

  return (
    <section className="text-[#2b1709]">
      {/* Form heading */}
      <div className="mb-6">
        <h2 className="text-xl font-semibold">
          {isEditing ? "Edit menu item" : "Add menu item"}
        </h2>

        <p className="mt-1 text-sm text-stone-500">
          {isEditing
            ? "Update your menu item's details."
            : "Add a new item to your café's menu."}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        {/* Item name */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor={`${formId}-name`}
            className={labelClass}
          >
            Item name
          </label>

          <input
            id={`${formId}-name`}
            name="name"
            defaultValue={item?.name ?? ""}
            required
            maxLength={100}
            placeholder="e.g. Cappuccino"
            className={inputClass}
          />
        </div>

        {/* Category and price */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${formId}-category`}
              className={labelClass}
            >
              Category
            </label>

            <input
              id={`${formId}-category`}
              name="category"
              defaultValue={item?.category ?? ""}
              required
              maxLength={50}
              placeholder="e.g. Coffee"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${formId}-price`}
              className={labelClass}
            >
              Price (NPR)
            </label>

            <input
              id={`${formId}-price`}
              name="price"
              type="number"
              defaultValue={item?.price ?? ""}
              required
              min="0"
              max="99999999.99"
              step="0.01"
              placeholder="250.00"
              className={inputClass}
            />
          </div>
        </div>

        {/* Image upload */}
        <div className="flex flex-col gap-2">
          <p className={labelClass}>
            {isEditing ? "Replace photo" : "Item photo"}

            <span className="ml-1 text-xs font-normal text-stone-500">
              (optional)
            </span>
          </p>

          <label
            htmlFor={`${formId}-image`}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#d9bda2] bg-[#faf6ee] px-4 py-6 text-center transition hover:border-[#a85520] hover:bg-[#f3e7d8] focus-within:ring-2 focus-within:ring-[#a85520]"
          >
            <div className="rounded-full bg-[#ede0cf] p-3">
              <ImagePlus
                size={24}
                className="text-[#a85520]"
              />
            </div>

            <span className="max-w-full break-all text-sm font-medium text-[#a85520]">
              {fileName || "Click to upload a photo"}
            </span>

            <span
              id={`${formId}-image-hint`}
              className="text-xs text-stone-500"
            >
              JPG, PNG or WebP. Maximum 2 MB.
            </span>

            <input
              id={`${formId}-image`}
              name="image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-describedby={`${formId}-image-hint`}
              className="sr-only"
              onChange={(event) =>
                setFileName(
                  event.target.files?.[0]?.name ?? "",
                )
              }
            />
          </label>

          {isEditing && (
            <p className="text-xs text-stone-500">
              Leave empty to keep the current photo.
            </p>
          )}
        </div>

        {/* Form message */}
        {message && (
          <p
            role="status"
            className={`rounded-lg px-3 py-2 text-sm ${
              isError
                ? "bg-red-50 text-red-700"
                : "bg-green-50 text-green-700"
            }`}
          >
            {message}
          </p>
        )}

        {/* Submit button */}
        <div className="flex justify-end border-t border-[#e7dfd4] pt-5">
          <button
            type="submit"
            disabled={isLoading}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#a85520] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 size={17} className="animate-spin" />
            ) : isEditing ? (
              <Save size={17} />
            ) : (
              <Plus size={17} />
            )}

            {isLoading
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : "Add item"}
          </button>
        </div>
      </form>
    </section>
  );
}