"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  ClipboardList,
  Calculator,
  ChefHat,
  UtensilsCrossed,
  Armchair,
  Users,
  ArrowLeft,
} from "lucide-react";

type SidebarProps = {
  cafeId: string;
  cafeName: string;
  role: "owner" | "staff" | "kitchen";
  onNavigate?: () => void;
};

export default function Sidebar({
  cafeId,
  cafeName,
  role,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();
  const basePath = `/dashboard/cafe/${cafeId}`;

  const navigation = [
    {
      name: "Dashboard",
      href: basePath,
      icon: LayoutDashboard,
      roles: ["owner", "staff"],
    },
    {
      name: "Orders",
      href: `${basePath}/orders`,
      icon: ClipboardList,
      roles: ["owner", "staff"],
    },
    {
      name: "Point of Sale",
      href: `${basePath}/pos`,
      icon: Calculator,
      roles: ["owner", "staff"],
    },
    {
      name: "Kitchen Display",
      href: `${basePath}/kitchen`,
      icon: ChefHat,
      roles: ["owner", "staff", "kitchen"],
    },
    {
      name: "Menu Management",
      href: `${basePath}/menu`,
      icon: UtensilsCrossed,
      roles: ["owner"],
    },
    {
      name: "Tables",
      href: `${basePath}/tables`,
      icon: Armchair,
      roles: ["owner"],
    },
    {
      name: "Team Members",
      href: `${basePath}/team`,
      icon: Users,
      roles: ["owner"],
    },
  ];

  return (
    <aside className="flex h-full w-full shrink-0 flex-col overflow-y-auto border-r border-[#eddbc3] bg-[#e9c99f] p-5 text-[#2b1709] lg:w-64">
      {/* Brand */}
      <div className="mb-8 flex items-center justify-center pb-2 pt-8 lg:py-2">
        <Image
          src="/blendhub-logo.svg"
          alt="BlendHub"
          width={160}
          height={40}
          className="h-auto w-50"
          priority
        />
      </div>

      {/* Cafe information */}
      <div className="mb-8 rounded-xl bg-[#c99e70] p-4">
        <p className="text-xs text-white/90">CURRENT WORKSPACE</p>

        <h2 className="mt-2 truncate font-semibold">{cafeName}</h2>

        <p className="mt-1 text-sm capitalize text-white/90">{role}</p>
      </div>

      {/* Navigation */}
      <p className="mb-3 px-3 text-xs font-medium tracking-wider text-white">
        WORKSPACE
      </p>

      <nav className="flex flex-col gap-2">
        {navigation
          .filter((item) => item.roles.includes(role))
          .map((item) => {
            const Icon = item.icon;

            const isActive =
              item.href === basePath
                ? pathname === basePath
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm transition-colors ${
                  isActive
                    ? "bg-[#c99e70] font-medium text-white"
                    : "text-[#2b1709] hover:bg-[#e0b98d]"
                }`}
              >
                <Icon size={19} />
                {item.name}
              </Link>
            );
          })}
      </nav>

      {/* Bottom navigation */}
      <div className="mt-auto border-t border-white/10 pt-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-white/70 hover:bg-white/10"
        >
          <ArrowLeft size={18} />
          All Cafés
        </Link>
      </div>
    </aside>
  );
}
