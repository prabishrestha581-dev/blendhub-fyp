"use client";

import { useState } from "react";
import { Search, X, UtensilsCrossed } from "lucide-react";
import MenuItemEditor from "../menu-item-editor";
import AvailabilityButton from "../availability-button";
import DeleteMenuItemButton from "../delete-menu-item-button";

type MenuItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  is_available: boolean;
  image_url: string | null;
};

type Props = {
  cafeId: string;
  items: MenuItem[];
};

export default function MenuBoard({ cafeId, items }: Props) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);

  const categories = Array.from(
    new Set(items.map((item) => item.category)),
  ).sort((a, b) => a.localeCompare(b));

  const searchTerm = search.trim().toLowerCase().replace(/\s+/g, " ");

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm) ||
      item.category.toLowerCase().includes(searchTerm);

    const matchesCategory = category === null || item.category === category;

    return matchesSearch && matchesCategory;
  });

  return (
    <section>
      {/* Search and item count */}
      <div className="flex items-center gap-4">
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
          />

          <input
            type="text"
            aria-label="Search menu items"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search menu items..."
            className="h-11 w-full rounded-lg border border-[#e7dfd4] bg-white pl-10 pr-10 text-base outline-none transition-colors focus:border-[#a85520]"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#2b1709]"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <p className="shrink-0 whitespace-nowrap text-sm text-stone-500">
          {filteredItems.length} of {items.length} items
        </p>
      </div>

      {/* Category filters */}
      <div className="mt-4 flex flex-wrap gap-2">
        {[null, ...categories].map((value) => (
          <button
            key={value === null ? "all-categories" : `category-${value}`}
            type="button"
            onClick={() => setCategory(value)}
            aria-pressed={category === value}
            className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
              category === value
                ? "border-[#a85520] bg-[#a85520] text-white"
                : "border-[#e7dfd4] bg-white text-[#2b1709] hover:bg-[#ede0cf]"
            }`}
          >
            {value ?? "All"}
          </button>
        ))}
      </div>

      {/* Filtered menu cards */}
      {filteredItems.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-[#e7dfd4] bg-white px-6 py-12 text-center">
          <Search size={28} className="text-stone-400" />

          <h3 className="mt-4 font-medium">No matching menu items</h3>

          <p className="mt-2 text-sm text-stone-500">
            Try a different search or category.
          </p>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory(null);
            }}
            className="mt-4 cursor-pointer text-sm font-medium text-[#a85520] hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="flex min-w-0 flex-col rounded-2xl border border-[#e7dfd4] bg-white shadow-sm transition-shadow hover:shadow-md"
            >
              {/* Item image */}
              <div className="relative aspect-4/3 overflow-hidden rounded-t-2xl bg-[#ede0cf]">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    width={600}
                    height={450}
                    loading="lazy"
                    className={`h-full w-full object-cover ${
                      !item.is_available ? "opacity-60" : ""
                    }`}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-[#a85520]">
                    <UtensilsCrossed size={32} />

                    <span className="text-xs text-stone-500">
                      No photo available
                    </span>
                  </div>
                )}
              </div>

              {/* Item information */}
              <div className="flex flex-1 flex-col p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="wrap-break-word text-xs font-medium uppercase tracking-wider text-stone-500">
                    {item.category}
                  </span>

                  <span
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      item.is_available
                        ? "bg-green-50 text-green-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        item.is_available ? "bg-green-600" : "bg-red-500"
                      }`}
                    />

                    {item.is_available ? "Available" : "Unavailable"}
                  </span>
                </div>

                <h3 className="mt-3 wrap-break-word text-lg font-semibold">
                  {item.name}
                </h3>

                <p className="mb-4 mt-2 text-xl font-semibold text-[#a85520]">
                  NPR {Number(item.price).toFixed(2)}
                </p>

                {/* Card actions */}
                <div className="mt-auto flex items-center gap-2 border-t border-[#e7dfd4] pt-4">
                  <div className="min-w-0 flex-1">
                    <MenuItemEditor
                      cafeId={cafeId}
                      item={{
                        id: item.id,
                        name: item.name,
                        category: item.category,
                        price: item.price,
                      }}
                    />
                  </div>

                  <AvailabilityButton
                    cafeId={cafeId}
                    itemId={item.id}
                    isAvailable={item.is_available}
                  />

                  <DeleteMenuItemButton
                    cafeId={cafeId}
                    itemId={item.id}
                    itemName={item.name}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
