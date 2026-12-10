"use client";

import { useActionState } from "react";
import { createCafe } from "./actions";

export default function CafeForm() {
  const [state, formAction, isPending] = useActionState(createCafe, {
    error: "",
  });

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {/* Café name */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="cafe-name"
          className="text-sm font-medium text-[#2b1709]"
        >
          Café name
        </label>

        <input
          id="cafe-name"
          name="name"
          type="text"
          required
          maxLength={100}
          placeholder="Enter your café's name"
          className="h-12 w-full rounded-lg border border-[#e7dfd4] bg-[#faf6ee] px-4 text-base text-[#2b1709] outline-none transition-colors placeholder:text-stone-400 focus:border-[#a85520]"
        />
      </div>

      {/* Create café button */}
      <button
        type="submit"
        disabled={isPending}
        className="h-12 w-full cursor-pointer rounded-lg bg-[#a85520] text-sm font-medium text-white transition-colors hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Creating café..." : "Create café"}
      </button>

      {/* Error message */}
      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
        >
          {state.error}
        </p>
      )}
    </form>
  );
}