"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { LogOut } from "lucide-react";

export default function LogoutButton() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  async function handleLogout() {
    setMessage("");

    try {
      const { error } = await authClient.signOut();

      if (error) {
        setMessage("Could not log out. Please try again.");
        return;
      }

      router.replace("/auth/login");
      router.refresh();
    } catch {
      setMessage("Unable to connect. Please try again.");
    }
  }

    return (
    <div className="relative">
      <button
        type="button"
        onClick={handleLogout}
        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#e7dfd4] bg-white px-4 text-sm font-medium text-[#2b1709] transition-colors hover:bg-[#faf6ee]"
      >
        <LogOut size={16} />
        Logout
      </button>

      {message && (
        <p
          role="status"
          className="absolute right-0 top-full z-10 mt-2 w-64 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          {message}
        </p>
      )}
    </div>
  );
}