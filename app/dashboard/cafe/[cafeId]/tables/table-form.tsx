"use client";

import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { createCafeTable } from "./actions";

export default function TableForm({ cafeId }: { cafeId: string }) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting.current) return;

    const form = event.currentTarget;
    const formData = new FormData(form);

    submitting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result = await createCafeTable(cafeId, formData);

      if (result.error) {
        setMessage(result.error);
        return;
      }

      form.reset();
      setMessage("Table added.");
      router.refresh();
    } catch {
      setMessage("Unable to connect. Please try again.");
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-gray-200 p-5">
      <h2 className="text-xl font-semibold">Add a table</h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="table-number">Table number</label>

          <input
            id="table-number"
            name="tableNumber"
            type="text"
            inputMode="numeric"
            pattern="[1-9][0-9]{0,3}"
            maxLength={4}
            required
            disabled={isLoading}
            onChange={(event) => {
              event.currentTarget.value = event.currentTarget.value.replace(
                /[^0-9]/g,
                "",
              );
            }}
            placeholder="For example, 1"
            className="w-full rounded-md border border-gray-300 px-3 py-2"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="rounded-md bg-[#2b1709] px-4 py-2 text-white hover:bg-[#4a2b16] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Adding..." : "Add table"}
        </button>

        <p role="status" className="text-sm">
          {message}
        </p>
      </form>
    </section>
  );
}
