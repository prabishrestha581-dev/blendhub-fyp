"use client";

import { useRef, useState } from "react";
import { createPosOrder } from "./actions";

type MenuItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  is_available: boolean;
};

type PosRequest = Parameters<typeof createPosOrder>[0];

export default function PosTerminal({
  cafeId,
  items,
}: {
  cafeId: string;
  items: MenuItem[];
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("takeaway");
  const [pendingOrder, setPendingOrder] = useState<PosRequest | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  const cartItems = items.filter((item) => (quantities[item.id] ?? 0) > 0);
  const locked = pendingOrder !== null;

  const totalPaisa = cartItems.reduce(
    (sum, item) =>
      sum + Math.round(Number(item.price) * 100) * quantities[item.id],
    0,
  );

  function changeQuantity(id: string, change: number) {
    if (locked || submitting.current) return;

    const item = items.find((item) => item.id === id);
    if (!item || (change > 0 && !item.is_available)) return;

    if (change > 0 && !quantities[id] && cartItems.length >= 50) {
      setMessage("You can select up to 50 different items.");
      return;
    }

    setQuantities((current) => ({
      ...current,
      [id]: Math.max(0, Math.min(99, (current[id] ?? 0) + change)),
    }));
  }

  async function handleCreateOrder() {
    if (submitting.current || cartItems.length === 0) return;

    const request = pendingOrder ?? {
      cafeId,
      requestId: crypto.randomUUID(),
      orderType,
      items: cartItems.map((item) => ({
        id: item.id,
        quantity: quantities[item.id],
      })),
    };

    submitting.current = true;
    setIsLoading(true);
    setMessage("");
    setPendingOrder(request);

    try {
      const result = await createPosOrder(request);

      if (result.error !== undefined) {
        setMessage(result.error);

        if (!result.retryable) {
          setPendingOrder(null);
        }

        return;
      }

      setMessage(
        `Order created! Reference: ${result.orderId}. Total: NPR ${result.total}. Sent to the kitchen. Payment has not been recorded.`,
      );
      setQuantities({});
      setPendingOrder(null);
    } catch {
      setMessage(
        "Connection interrupted. Retry this same order to confirm whether it was saved.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
      <section>
        <h2 className="text-xl font-semibold">Menu</h2>

        {items.length === 0 ? (
          <p className="mt-4">Add menu items before using POS.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeQuantity(item.id, 1)}
                disabled={
                  locked ||
                  !item.is_available ||
                  (quantities[item.id] ?? 0) >= 99
                }
                className="rounded-xl border bg-white p-5 text-left hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="block text-sm text-gray-600">
                  {item.category}
                </span>
                <span className="mt-1 block font-semibold">{item.name}</span>
                <span className="mt-2 block">
                  NPR {Number(item.price).toFixed(2)}
                </span>
                {!item.is_available && (
                  <span className="mt-2 block text-sm text-red-700">
                    Unavailable
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      <aside className="rounded-xl border bg-white p-5">
        <h2 className="text-xl font-semibold">Current order</h2>

        <label htmlFor="pos-order-type" className="mt-4 block text-sm">
          Order type
        </label>
        <select
          id="pos-order-type"
          value={orderType}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "dine_in" || value === "takeaway") {
              setOrderType(value);
            }
          }}
          disabled={locked}
          className="mt-1 w-full rounded-md border px-3 py-2"
        >
          <option value="takeaway">Takeaway</option>
          <option value="dine_in">Dine-in</option>
        </select>

        {cartItems.length === 0 ? (
          <p className="mt-5 text-sm text-gray-600">
            Select items from the menu.
          </p>
        ) : (
          <ul className="mt-5 space-y-4">
            {cartItems.map((item) => (
              <li key={item.id} className="border-b pb-4">
                <p className="font-medium">{item.name}</p>

                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => changeQuantity(item.id, -1)}
                    disabled={locked}
                    aria-label={`Decrease ${item.name}`}
                    className="rounded border px-3 py-1 disabled:opacity-50"
                  >
                    −
                  </button>
                  <span>{quantities[item.id]}</span>
                  <button
                    type="button"
                    onClick={() => changeQuantity(item.id, 1)}
                    disabled={
                      locked ||
                      !item.is_available ||
                      quantities[item.id] >= 99
                    }
                    aria-label={`Increase ${item.name}`}
                    className="rounded border px-3 py-1 disabled:opacity-50"
                  >
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-5 font-semibold">
          Total: NPR {(totalPaisa / 100).toFixed(2)}
        </p>

        <button
          type="button"
          onClick={handleCreateOrder}
          disabled={isLoading || cartItems.length === 0}
          className="mt-4 w-full rounded-md bg-[#2b1709] px-4 py-3 text-white disabled:opacity-50"
        >
          {isLoading
            ? "Creating..."
            : pendingOrder
              ? "Retry same order"
              : "Create order"}
        </button>

        <button
          type="button"
          onClick={() => setQuantities({})}
          disabled={locked || cartItems.length === 0}
          className="mt-3 text-sm text-red-700 disabled:opacity-50"
        >
          Clear order
        </button>

        <p role="status" className="mt-4 wrap-break-word text-sm">
          {message}
        </p>
      </aside>
    </div>
  );
}