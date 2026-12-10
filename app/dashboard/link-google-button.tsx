"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function LinkGoogleButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLink() {
    if (isLoading) return;

    setIsLoading(true);
    setMessage("");

    try {
      const { error } = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/dashboard",
      });

      if (error) {
        setMessage(error.message ?? "Could not link Google.");
        setIsLoading(false);
      }
    } catch {
      setMessage("Unable to connect. Please try again.");
      setIsLoading(false);
    }
  }

    return (
    <div>
      <button
        type="button"
        onClick={handleLink}
        disabled={isLoading}
        className="inline-flex h-11 cursor-pointer items-center justify-center gap-3 rounded-lg border border-[#e7dfd4] bg-white px-4 text-sm font-medium text-[#2b1709] transition-colors hover:bg-[#faf6ee] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#4285F4"
            d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5.14h6.62c3.88-3.58 6.07-8.85 6.07-14.81z"
          />
          <path
            fill="#34A853"
            d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.62-5.14c-1.83 1.23-4.17 1.96-6.89 1.96-5.33 0-9.84-3.6-11.45-8.44H5.72v5.3A20 20 0 0 0 24 44z"
          />
          <path
            fill="#FBBC05"
            d="M12.55 27.42a12.02 12.02 0 0 1 0-6.84v-5.3H5.72a20 20 0 0 0 0 17.44z"
          />
          <path
            fill="#EA4335"
            d="M24 12.14c3 0 5.69 1.03 7.81 3.05l5.86-5.86C34.12 6.03 29.5 4 24 4A20 20 0 0 0 5.72 15.28l6.83 5.3C14.16 15.74 18.67 12.14 24 12.14z"
          />
        </svg>

        {isLoading ? "Connecting..." : "Connect Google account"}
      </button>

      {message && (
        <p
          role="status"
          className="mt-2 text-sm text-red-700"
        >
          {message}
        </p>
      )}
    </div>
  );
}