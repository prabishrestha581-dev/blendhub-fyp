"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { changeTeamMemberRole, removeTeamMember } from "./actions";

type Props = {
  cafeId: string;
  memberUserId: string;
  memberName: string;
  currentRole: string;
};

export default function TeamMemberControls({
  cafeId,
  memberUserId,
  memberName,
  currentRole,
}: Props) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleAction(action: "change" | "remove") {
    if (submitting.current) return;

    if (
      action === "remove" &&
      !window.confirm(`Remove ${memberName}'s access to this café?`)
    ) {
      return;
    }

    submitting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result =
        action === "remove"
          ? await removeTeamMember(cafeId, memberUserId)
          : await changeTeamMemberRole(
              cafeId,
              memberUserId,
              currentRole === "staff" ? "kitchen" : "staff",
            );

      if (result.error) {
        setMessage(result.error);
      } else {
        setMessage(
          action === "remove" ? "Member removed." : "Role updated.",
        );
      }

      router.refresh();
    } catch {
      setMessage("Unable to confirm the change. Refresh to check the team.");
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  if (currentRole !== "staff" && currentRole !== "kitchen") {
    return null;
  }

    return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {/* Change role */}
        <button
          type="button"
          onClick={() => handleAction("change")}
          disabled={isLoading}
          className="cursor-pointer whitespace-nowrap rounded-md border border-[#e7dfd4] px-3 py-2 text-xs font-medium text-[#2b1709] transition-colors hover:border-[#a85520] hover:bg-[#faf6ee] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading
            ? "Updating..."
            : currentRole === "staff"
              ? "Change to kitchen"
              : "Change to staff"}
        </button>

        {/* Remove member */}
        <button
          type="button"
          onClick={() => handleAction("remove")}
          disabled={isLoading}
          className="cursor-pointer rounded-md px-2 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Remove
        </button>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-2 text-xs ${
            message === "Role updated." ||
            message === "Member removed."
              ? "text-green-700"
              : "text-red-700"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}