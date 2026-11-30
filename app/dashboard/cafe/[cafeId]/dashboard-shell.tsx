"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Menu, ExternalLink } from "lucide-react";
import Sidebar from "./sidebar";
import Modal from "./modal";

type Props = {
  children: ReactNode;
  cafeId: string;
  cafeName: string;
  role: "owner" | "staff" | "kitchen";
};

export default function DashboardShell({
  children,
  cafeId,
  cafeName,
  role,
}: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden bg-[#faf6ee]">
      {/* Desktop sidebar */}
      <div className="hidden shrink-0 lg:block">
        <Sidebar
          cafeId={cafeId}
          cafeName={cafeName}
          role={role}
        />
      </div>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <Modal
          title="Workspace navigation"
          onClose={() => setSidebarOpen(false)}
          drawer
        >
          <Sidebar
            cafeId={cafeId}
            cafeName={cafeName}
            role={role}
            onNavigate={() => setSidebarOpen(false)}
          />
        </Modal>
      )}

      {/* Main workspace */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#e7dfd4] bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              aria-haspopup="dialog"
              aria-expanded={sidebarOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e7dfd4] text-[#2b1709] hover:bg-[#faf6ee] lg:hidden"
            >
              <Menu size={22} />
            </button>

            {/* Cafe information */}
            <div className="min-w-0">
              <h2 className="truncate font-semibold text-[#2b1709]">
                {cafeName}
              </h2>

              <p className="text-xs capitalize text-stone-500">
                {role} workspace
              </p>
            </div>
          </div>

          {/* Public menu */}
          <Link
            href={`/menu/${cafeId}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View public menu"
            className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#e7dfd4] px-3 text-sm text-[#2b1709] hover:bg-[#faf6ee]"
          >
            <span className="hidden sm:inline">
              View Public Menu
            </span>

            <ExternalLink size={17} />
          </Link>
        </header>

        {/* Scrollable page content */}
        <main className="min-h-0 min-w-0 flex-1 overflow-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}