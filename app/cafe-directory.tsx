"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Store, ArrowUpRight, X } from "lucide-react";

type Cafe = {
  id: string;
  name: string;
};

export default function CafeDirectoryBoard({
  cafes,
}: {
  cafes: Cafe[];
}) {
  const [search, setSearch] = useState("");

  const searchTerm = search
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  const filteredCafes = cafes.filter((cafe) =>
    cafe.name.toLowerCase().includes(searchTerm),
  );

  return (
    <div className="mt-6">
      {/* Search bar */}
      <div className="flex items-center gap-4">
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search cafés..."
            aria-label="Search cafés"
            className="h-12 w-full rounded-lg border border-[#e7dfd4] bg-white pl-11 pr-10 text-base outline-none transition-colors focus:border-[#a85520]"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-[#2b1709]"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <p className="shrink-0 text-sm text-stone-500">
          {filteredCafes.length}{" "}
          {filteredCafes.length === 1 ? "café" : "cafés"}
        </p>
      </div>

      {/* Café cards */}
      {filteredCafes.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#e7dfd4] bg-white p-10 text-center">
          <h3 className="font-medium">No cafés found</h3>

          <p className="mt-2 text-sm text-stone-500">
            Try searching for a different café.
          </p>

          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-4 cursor-pointer text-sm font-medium text-[#a85520] hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCafes.map((cafe) => (
            <Link
              key={cafe.id}
              href={`/menu/${cafe.id}`}
              className="group flex min-w-0 flex-col rounded-xl border border-[#e7dfd4] bg-white p-5 transition-colors hover:border-[#a85520]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#ede0cf]">
                <Store
                  size={23}
                  className="text-[#8d4a11]"
                />
              </div>

              <h3 className="mt-5 wrap-break-word text-lg font-semibold">
                {cafe.name}
              </h3>

              <p className="mt-1 text-sm text-stone-500">
                Food & drinks
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-[#e7dfd4] pt-4">
                <span className="text-sm font-medium text-[#a85520]">
                  View menu
                </span>

                <ArrowUpRight
                  size={18}
                  className="text-[#a85520] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}