"use client";

import { useRef, useState } from "react";
import { usePendingOrder } from "@/lib/use-pending-order";
import { isPosRequest } from "@/lib/order-recovery";
import { createPosOrder } from "./actions";
import { generateRequestId } from "@/lib/generate-request-id";

import {
  Plus,
  Minus,
  UtensilsCrossed,
  Search,
  X,
  SearchX,
  ShoppingBag,
  Armchair,
  Trash,
  Check,
  Loader2,
  CircleCheck,
  CircleAlert,
} from "lucide-react";

type MenuItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  is_available: boolean;
  image_url: string | null;
};

type CafeTable = {
  id: string;
  table_number: number;
};


export default function PosTerminal({
  cafeId,
  userId,
  items,
  tables,
}: {
  cafeId: string;
  userId: string;
  items: MenuItem[];
  tables: CafeTable[];
}) {
  const [draftQuantities, setQuantities] = useState<Record<string, number>>({});
  const [draftOrderType, setOrderType] = useState<"dine_in" | "takeaway">(
    "takeaway",
  );
  const [draftTableId, setSelectedTableId] = useState("");
  const savedOrder = usePendingOrder(`blendhub:pending:pos:${userId}:${cafeId}`, isPosRequest);
  const pendingOrder = savedOrder.pending;
  const quantities = pendingOrder
    ? Object.fromEntries(pendingOrder.items.map((item) => [item.id, item.quantity]))
    : draftQuantities;
  const orderType = pendingOrder?.orderType ?? draftOrderType;
  const selectedTableId = pendingOrder ? pendingOrder.tableId ?? "" : draftTableId;
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("error");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const submitting = useRef(false);

  const cartItems = items.filter((item) => (quantities[item.id] ?? 0) > 0);
  const locked = pendingOrder !== null || !savedOrder.ready || Boolean(savedOrder.error);
  const selectedTable = pendingOrder?.tableId
    ? { id: pendingOrder.tableId, table_number: pendingOrder.tableNumber! }
    : tables.find((table) => table.id === selectedTableId);

  const categories = [...new Set(items.map((item) => item.category))];

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());

    const matchesCategory =
      selectedCategory === "" || item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const totalPaisa = cartItems.reduce(
    (sum, item) =>
      sum + Math.round(Number(item.price) * 100) * quantities[item.id],
    0,
  );

  const itemCount = cartItems.reduce(
    (sum, item) => sum + quantities[item.id],
    0,
  );

  function changeQuantity(id: string, change: number) {
    if (locked || submitting.current) return;

    const item = items.find((item) => item.id === id);
    if (!item || (change > 0 && !item.is_available)) return;
    if (change > 0) {
      setMessage("");
    }

    if (change > 0 && !quantities[id] && cartItems.length >= 50) {
      setMessageType("error");
      setMessage("You can select up to 50 different items.");
      return;
    }

    setQuantities((current) => ({
      ...current,
      [id]: Math.max(0, Math.min(99, (current[id] ?? 0) + change)),
    }));
  }

  async function handleCreateOrder() {
    if (submitting.current || !savedOrder.ready || savedOrder.error || (!pendingOrder && cartItems.length === 0)) return;
    if (!pendingOrder && orderType === "dine_in" && !selectedTable) {
      setMessageType("error");
      setMessage("Please select a table for this dine-in order.");
      return;
    }

    const request = pendingOrder ?? {
      cafeId,
      requestId: generateRequestId(),
      orderType,
      tableId: orderType === "dine_in" ? selectedTableId : null,
      tableNumber: orderType === "dine_in" ? selectedTable!.table_number : null,
      items: cartItems.map((item) => ({
        id: item.id,
        quantity: quantities[item.id],
      })),
    };

    try {
      savedOrder.save(request);
    } catch (error) {
      setMessageType("error");
      setMessage(error instanceof Error ? error.message : "Could not save this order for safe retry. Enable browser storage before trying again.");
      return;
    }
    submitting.current = true;
    setIsLoading(true);
    setMessage("");

    try {
      const result = await createPosOrder(request);

      if (result.error !== undefined) {
        setMessageType("error");
        setMessage(result.error);

        if (result.retryable === false) {
          savedOrder.clear(request.requestId);
        }

        return;
      }

      setMessageType("success");

      setMessage(
        `Order created! Reference: ${result.orderId}. Total: NPR ${result.total}. Sent to the kitchen. Payment has not been recorded.`,
      );
      setQuantities({});
      setSelectedTableId("");
      savedOrder.clear(request.requestId);
    } catch {
      setMessageType("error");

      setMessage(
        "Connection interrupted. Retry this same order to confirm whether it was saved.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <div className="grid w-full items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Menu</h2>

          <span className="text-sm text-stone-500">
            {filteredItems.length} products
          </span>
        </div>

        {/* Search bar */}
        <div className="relative mt-4">
          <Search
            size={19}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a85520]"
          />

          <input
            type="text"
            aria-label="Search menu items"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search menu items..."
            className="w-full rounded-xl border border-[#e7dfd4] bg-white py-3 pl-11 pr-11 text-sm outline-none transition focus:border-[#a85520] focus:ring-2 focus:ring-[#a85520]/15"
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#a85520]"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Category filters */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            aria-pressed={selectedCategory === ""}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              selectedCategory === ""
                ? "bg-[#a85520] text-white"
                : "bg-[#ede0cf] text-[#2b1709] hover:bg-[#dda96f]"
            }`}
          >
            All
          </button>

          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              aria-pressed={selectedCategory === category}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                selectedCategory === category
                  ? "bg-[#a85520] text-white"
                  : "bg-[#ede0cf] text-[#2b1709] hover:bg-[#dda96f]"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <p className="mt-4">Add menu items before using POS.</p>
        ) : filteredItems.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-[#e7dfd4] bg-white px-4 py-12 text-center">
            <SearchX size={40} className="text-[#a85520]" />

            <h3 className="mt-4 font-semibold">No products found</h3>

            <p className="mt-2 text-sm text-stone-500">
              Try another search or select a different category.
            </p>

            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("");
              }}
              className="mt-4 rounded-lg bg-[#ede0cf] px-4 py-2 text-sm font-medium text-[#2b1709] hover:bg-[#dda96f]"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#e7dfd4] bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Product image */}
                <div className="relative aspect-[4/3] overflow-hidden bg-[#ede0cf]">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      width={400}
                      height={300}
                      loading="lazy"
                      className={`h-full w-full object-cover ${
                        !item.is_available ? "opacity-50" : ""
                      }`}
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-[#a85520]">
                      <UtensilsCrossed size={28} />

                      <span className="text-xs text-stone-500">No photo</span>
                    </div>
                  )}

                  {!item.is_available && (
                    <span className="absolute right-2 top-2 rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                      Unavailable
                    </span>
                  )}
                </div>

                {/* Product information */}
                <div className="flex flex-1 flex-col p-3">
                  <p className="break-words text-[10px] font-medium uppercase tracking-wider text-stone-500">
                    {item.category}
                  </p>

                  <h3 className="mt-1 break-words text-sm font-semibold text-[#2b1709]">
                    {item.name}
                  </h3>

                  <p className="mb-3 mt-2 text-sm font-semibold text-[#a85520]">
                    NPR {Number(item.price).toFixed(2)}
                  </p>

                  {/* Quantity controls */}
                  <div className="mt-auto">
                    {(quantities[item.id] ?? 0) > 0 ? (
                      <div className="flex items-center justify-between gap-1 rounded-lg bg-[#ede0cf] p-1">
                        <button
                          type="button"
                          onClick={() => changeQuantity(item.id, -1)}
                          disabled={locked}
                          aria-label={`Decrease ${item.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-[#a85520] hover:bg-[#faf6ee] disabled:opacity-50"
                        >
                          <Minus size={16} />
                        </button>

                        <span className="text-sm font-semibold">
                          {quantities[item.id]}
                        </span>

                        <button
                          type="button"
                          onClick={() => changeQuantity(item.id, 1)}
                          disabled={
                            locked ||
                            !item.is_available ||
                            quantities[item.id] >= 99
                          }
                          aria-label={`Increase ${item.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#a85520] text-white hover:bg-[#8d4a11] disabled:opacity-50"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => changeQuantity(item.id, 1)}
                        disabled={locked || !item.is_available}
                        className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#a85520] px-2 py-2 text-xs font-medium text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:bg-[#ede0cf] disabled:text-stone-500"
                      >
                        {item.is_available && <Plus size={16} />}

                        {item.is_available ? "Add to order" : "Unavailable"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <aside className="min-w-0 rounded-2xl border border-[#e7dfd4] bg-white p-5 shadow-sm xl:sticky xl:top-4">
        {savedOrder.error && <p role="alert" className="mb-4 text-red-700">{savedOrder.error}</p>}
        {pendingOrder && <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm">An order is waiting for confirmation. Retry the saved order below before creating another.</p>}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingBag size={22} className="text-[#a85520]" />

            <h2 className="text-lg font-semibold">Current order</h2>
          </div>

          <span className="rounded-full bg-[#ede0cf] px-3 py-1 text-xs font-medium text-[#8d4a11]">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </span>
        </div>

        <div className="mt-5 border-t border-[#e7dfd4] pt-4">
          <p className="mb-3 text-sm font-medium">Order type</p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setOrderType("dine_in")}
              disabled={locked}
              aria-pressed={orderType === "dine_in"}
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-sm font-medium transition disabled:opacity-50 ${
                orderType === "dine_in"
                  ? "border-[#a85520] bg-[#a85520] text-white"
                  : "border-[#e7dfd4] bg-[#faf6ee] text-[#2b1709] hover:bg-[#ede0cf]"
              }`}
            >
              <Armchair size={22} />
              Dine-in
            </button>

            <button
              type="button"
              onClick={() => {
                setOrderType("takeaway");
                setSelectedTableId("");
              }}
              disabled={locked}
              aria-pressed={orderType === "takeaway"}
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-sm font-medium transition disabled:opacity-50 ${
                orderType === "takeaway"
                  ? "border-[#a85520] bg-[#a85520] text-white"
                  : "border-[#e7dfd4] bg-[#faf6ee] text-[#2b1709] hover:bg-[#ede0cf]"
              }`}
            >
              <ShoppingBag size={22} />
              Takeaway
            </button>
          </div>
        </div>

        {/* Dine-in table selection */}
        {orderType === "dine_in" && (
          <div className="mt-5 border-t border-[#e7dfd4] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium">Select table</p>

              <span className="text-xs text-stone-500">Required</span>
            </div>

            {tables.length === 0 ? (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                No active tables. Ask the café owner to add or activate a table.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {tables.map((table) => (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => setSelectedTableId(table.id)}
                    disabled={locked}
                    aria-pressed={selectedTableId === table.id}
                    className={`flex flex-col items-center justify-center gap-2 rounded-lg border px-2 py-3 text-xs font-medium transition disabled:opacity-50 ${
                      selectedTableId === table.id
                        ? "border-[#a85520] bg-[#a85520] text-white"
                        : "border-[#e7dfd4] bg-[#faf6ee] text-[#2b1709] hover:bg-[#ede0cf]"
                    }`}
                  >
                    <Armchair size={20} />
                    Table {table.table_number}
                  </button>
                ))}
              </div>
            )}

            {selectedTable && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#ede0cf] p-3 text-xs font-medium text-[#8d4a11]">
                <CircleCheck size={16} />
                Table {selectedTable.table_number} selected
              </div>
            )}
          </div>
        )}

        {cartItems.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <div className="rounded-full bg-[#ede0cf] p-4 text-[#a85520]">
              <ShoppingBag size={30} />
            </div>

            <h3 className="mt-4 font-semibold">No items selected</h3>

            <p className="mt-2 text-xs text-stone-500">
              Select products from the menu to start an order.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[#e7dfd4]">
            {cartItems.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-4">
                {/* Product image */}
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#ede0cf]">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      width={56}
                      height={56}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#a85520]">
                      <UtensilsCrossed size={20} />
                    </div>
                  )}
                </div>

                {/* Product information */}
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold">
                    {item.name}
                  </p>

                  <p className="mt-1 text-xs text-stone-500">
                    NPR {Number(item.price).toFixed(2)} each
                  </p>

                  {/* Quantity controls */}
                  <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#faf6ee] p-1">
                    <button
                      type="button"
                      onClick={() => changeQuantity(item.id, -1)}
                      disabled={locked}
                      aria-label={`Decrease ${item.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#e7dfd4] bg-white text-[#a85520] hover:bg-[#ede0cf] disabled:opacity-50"
                    >
                      <Minus size={14} />
                    </button>

                    <span className="min-w-4 text-center text-sm font-medium">
                      {quantities[item.id]}
                    </span>

                    <button
                      type="button"
                      onClick={() => changeQuantity(item.id, 1)}
                      disabled={
                        locked ||
                        !item.is_available ||
                        quantities[item.id] >= 99
                      }
                      aria-label={`Increase ${item.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-[#a85520] text-white hover:bg-[#8d4a11] disabled:opacity-50"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Item subtotal */}
                <p className="shrink-0 text-right text-xs font-semibold text-[#a85520]">
                  NPR{" "}
                  {(
                    (Math.round(Number(item.price) * 100) *
                      quantities[item.id]) /
                    100
                  ).toFixed(2)}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 space-y-3 rounded-xl border border-[#e7dfd4] bg-[#faf6ee] p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-stone-500">Total items</span>

            <span className="font-medium">{itemCount}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dfd4] pt-3">
            <span className="font-semibold">Order total</span>

            <span className="text-xl font-bold text-[#a85520]">
              NPR {(totalPaisa / 100).toFixed(2)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCreateOrder}
          disabled={
            isLoading ||
            !savedOrder.ready || Boolean(savedOrder.error) || (!pendingOrder && cartItems.length === 0) ||
            (!pendingOrder && orderType === "dine_in" && !selectedTable)
          }
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a85520] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Check size={18} />
          )}

          {isLoading
            ? "Creating order..."
            : pendingOrder
              ? "Retry same order"
              : "Create order"}
        </button>

        <button
          type="button"
          onClick={() => setQuantities({})}
          disabled={locked || cartItems.length === 0}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash size={16} />
          Clear order
        </button>

        {message && (
          <div
            role={messageType === "error" ? "alert" : "status"}
            className={`mt-4 flex items-start gap-3 rounded-xl border p-3 text-sm ${
              messageType === "success"
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {messageType === "success" ? (
              <CircleCheck size={20} className="shrink-0" />
            ) : (
              <CircleAlert size={20} className="shrink-0" />
            )}

            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {messageType === "success"
                  ? "Order created successfully!"
                  : "Attention required"}
              </p>

              <p className="mt-1 wrap-break-word text-xs leading-relaxed">
                {message}
              </p>
            </div>

            {!locked && (
              <button
                type="button"
                onClick={() => setMessage("")}
                aria-label="Dismiss message"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
