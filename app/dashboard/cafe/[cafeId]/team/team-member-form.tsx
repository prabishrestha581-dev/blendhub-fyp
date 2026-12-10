"use client";

import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { addTeamMember } from "./actions";

export default function TeamMemberForm({ cafeId }: { cafeId: string }) {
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
      const result = await addTeamMember(cafeId, formData);

      if (result.error) {
        setMessage(result.error);
        return;
      }

      form.reset();
      setMessage("Team member added.");
      router.refresh();
    } catch {
      setMessage("Unable to confirm the change. Refresh to check the team.");
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

    return (
    <section className="mt-6 rounded-xl border border-[#e7dfd4] bg-white p-5">
      <h2 className="text-lg font-semibold text-[#2b1709]">
        Add team member
      </h2>

      <p className="mt-1 text-sm text-stone-500">
        Enter the email of someone who already has a BlendHub account.
      </p>

      <form onSubmit={handleSubmit} className="mt-5">
        <fieldset
          disabled={isLoading}
          className="grid grid-cols-1 items-end gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]"
        >
          {/* Email address */}
          <div className="flex min-w-0 flex-col gap-2">
            <label
              htmlFor="member-email"
              className="text-sm font-medium"
            >
              Email address
            </label>

            <input
              id="member-email"
              name="email"
              type="email"
              placeholder="Enter email address"
              autoComplete="email"
              required
              maxLength={254}
              className="h-11 w-full rounded-lg border border-[#e7dfd4] bg-[#faf6ee] px-3 text-base outline-none transition-colors placeholder:text-stone-400 focus:border-[#a85520]"
            />
          </div>

          {/* Role selection */}
          <div className="flex min-w-0 flex-col gap-2">
            <label
              htmlFor="member-role"
              className="text-sm font-medium"
            >
              Role
            </label>

            <select
              id="member-role"
              name="role"
              defaultValue="staff"
              className="h-11 w-full cursor-pointer rounded-lg border border-[#e7dfd4] bg-[#faf6ee] px-3 text-base outline-none transition-colors focus:border-[#a85520]"
            >
              <option value="staff">Staff</option>
              <option value="kitchen">Kitchen</option>
            </select>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            className="h-11 cursor-pointer whitespace-nowrap rounded-lg bg-[#a85520] px-5 text-sm font-medium text-white transition-colors hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? "Adding..." : "Add member"}
          </button>
        </fieldset>

        {message && (
          <p
            role="status"
            className={`mt-4 rounded-md px-3 py-2.5 text-sm ${
              message === "Team member added."
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {message}
          </p>
        )}
      </form>
    </section>
  );
}