"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export default function RefreshOrderButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={isPending}
      className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#e7dfd4] bg-white text-sm font-medium text-[#a85520] transition-colors hover:border-[#a85520] hover:bg-[#faf6ee] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <RefreshCw
        size={16}
        className={isPending ? "animate-spin" : ""}
      />

      {isPending ? "Checking status..." : "Refresh order status"}
    </button>
  );
}