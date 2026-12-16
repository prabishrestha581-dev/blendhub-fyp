"use client";

import { useState } from "react";
import { usePendingOrder } from "@/lib/use-pending-order";
import { isOnlineRequest } from "@/lib/order-recovery";
import CheckoutForm from "./checkout-form";
import Link from "next/link";
import CartModal from "./cart-modal";
import {
  Plus,
  Minus,
  UtensilsCrossed,
  ShoppingBag,
  Trash2,
} from "lucide-react";

type MenuItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  is_available: boolean;
  image_url: string | null;
};

export default function MenuWithCart({
  cafeId,
  items,
  table: currentTable = null,
  khaltiEnabled,
}: {
  cafeId: string;
  items: MenuItem[];
  table?: { id: string; table_number: number } | null;
  khaltiEnabled: boolean;
}) {
  const [draftQuantities, setQuantities] = useState<Record<string, number>>({});
  const savedOrder = usePendingOrder(
    `blendhub:pending:online:${cafeId}`,
    isOnlineRequest,
  );
  const [isSubmitting, setCheckoutLocked] = useState(false);
  const checkoutLocked =
    isSubmitting ||
    !savedOrder.ready ||
    Boolean(savedOrder.error) ||
    savedOrder.pending !== null;
  const quantities = savedOrder.pending
    ? Object.fromEntries(
        savedOrder.pending.items.map((item) => [item.id, item.quantity]),
      )
    : draftQuantities;
  const table = savedOrder.pending
    ? savedOrder.pending.tableId
      ? {
          id: savedOrder.pending.tableId,
          table_number: savedOrder.pending.tableNumber!,
        }
      : null
    : currentTable;
  const [orderMessage, setOrderMessage] = useState("");
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  function changeQuantity(itemId: string, change: number) {
    if (checkoutLocked) return;

    const item = items.find((item) => item.id === itemId);

    if (!item || (change > 0 && !item.is_available)) return;

    // Clear previous confirmation when starting a new order.
    if (change > 0 && (quantities[itemId] ?? 0) < 99) {
      setOrderMessage("");
    }

    setQuantities((current) => ({
      ...current,
      [itemId]: Math.max(0, Math.min(99, (current[itemId] ?? 0) + change)),
    }));
  }

  const cartItems = items.filter((item) => (quantities[item.id] ?? 0) > 0);

  // Calculate using whole paisa, then convert to rupees for display.
  const priceInPaisa = (price: string) => Math.round(Number(price) * 100);

  const total = cartItems.reduce(
    (sum, item) => sum + priceInPaisa(item.price) * quantities[item.id],
    0,
  );

  const itemCount = cartItems.reduce(
    (sum, item) => sum + quantities[item.id],
    0,
  );

  return (
    <div className="mt-8 w-full">
      {savedOrder.error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
          {savedOrder.error}
        </p>
      )}
      {savedOrder.pending && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-4">
          An order is waiting for confirmation.{" "}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="font-medium underline"
          >
            Resume order confirmation
          </button>
        </p>
      )}
      <section>
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-[#e7dfd4] bg-[#faf6ee]/95 py-4 backdrop-blur-md">
          <h2 className="text-2xl font-semibold text-[#2b1709]">Our menu</h2>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={cartOpen}
            className="flex items-center gap-2 rounded-xl bg-[#a85520] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#8d4a11]"
          >
            <ShoppingBag size={20} />

            <span>Cart</span>

            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-semibold text-[#a85520]">
              {itemCount}
            </span>
          </button>
        </div>

        {items.length === 0 ? (
          <p className="mt-4">This café hasn’t added any menu items yet.</p>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 2xl:grid-cols-5">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e7dfd4] bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Item image */}
                <div className="relative aspect-4/3 overflow-hidden bg-[#ede0cf]">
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
                      <UtensilsCrossed size={28} />

                      <span className="text-xs text-stone-500">
                        No photo available
                      </span>
                    </div>
                  )}
                </div>

                {/* Item details */}
                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  <p className="wrap-break-words text-[10px] font-medium uppercase tracking-wider text-stone-500 sm:text-xs">
                    {item.category}
                  </p>

                  <h3 className="mt-2 wrap-break-words text-sm font-semibold text-[#2b1709] sm:text-lg">
                    {item.name}
                  </h3>

                  <p className="mb-4 mt-2 text-sm font-semibold text-[#a85520] sm:text-lg">
                    NPR {Number(item.price).toFixed(2)}
                  </p>

                  {/* Cart controls */}
                  <div className="mt-auto">
                    {(quantities[item.id] ?? 0) > 0 ? (
                      <div className="flex h-10 items-center justify-between gap-1 rounded-lg bg-[#ede0cf] p-1">
                        <button
                          type="button"
                          onClick={() => changeQuantity(item.id, -1)}
                          disabled={checkoutLocked}
                          aria-label={`Decrease quantity of ${item.name}`}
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
                            checkoutLocked ||
                            !item.is_available ||
                            quantities[item.id] >= 99
                          }
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#a85520] text-white hover:bg-[#8d4a11] disabled:opacity-50"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => changeQuantity(item.id, 1)}
                        disabled={checkoutLocked || !item.is_available}
                        className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#a85520] px-2 py-2 text-xs font-medium text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:bg-[#ede0cf] disabled:text-stone-500 sm:text-sm"
                      >
                        {item.is_available && <Plus size={16} />}

                        {item.is_available ? "Add to cart" : "Unavailable"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <CartModal
        isOpen={cartOpen}
        locked={checkoutLocked}
        onClose={() => {
          if (!checkoutLocked) {
            setCartOpen(false);
          }
        }}
      >
        {orderMessage && cartItems.length === 0 && (
          <p
            role="status"
            className="mt-4 wrap-break-word rounded-md bg-green-50 p-3 text-sm text-green-800"
          >
            {orderMessage}
          </p>
        )}
        {trackingUrl && cartItems.length === 0 && (
          <Link
            href={trackingUrl}
            prefetch={false}
            className="mt-4 inline-block rounded-md bg-[#2b1709] px-4 py-2 text-white"
          >
            {orderMessage ? "Track your order" : "Track previous order"}
          </Link>
        )}

        {cartItems.length === 0 && !savedOrder.pending ? (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="mb-4 rounded-full bg-[#ede0cf] p-5">
              <ShoppingBag size={32} className="text-[#a85520]" />
            </div>

            <h3 className="text-lg font-semibold text-[#2b1709]">
              {orderMessage
                ? "Order placed successfully!"
                : "Your cart is empty"}
            </h3>

            <p className="mt-2 text-sm text-stone-500">
              {orderMessage
                ? "You can track your order or continue browsing."
                : "Add items from the menu to get started."}
            </p>

            <button
              type="button"
              onClick={() => setCartOpen(false)}
              className="mt-5 rounded-lg bg-[#a85520] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#8d4a11]"
            >
              Continue browsing
            </button>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-[#e7dfd4]">
              {cartItems.map((item) => (
                <li key={item.id} className="flex items-start gap-3 py-4">
                  {/* Product thumbnail */}
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#ede0cf]">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        width={80}
                        height={80}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[#a85520]">
                        <UtensilsCrossed size={24} />
                      </div>
                    )}
                  </div>

                  {/* Product details */}
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-sm font-semibold text-[#2b1709]">
                      {item.name}
                    </h3>

                    <p className="mt-1 text-xs text-stone-500">
                      NPR {Number(item.price).toFixed(2)} each
                    </p>

                    {/* Quantity controls */}
                    <div className="mt-3 inline-flex items-center gap-3 rounded-lg bg-[#faf6ee] p-1">
                      <button
                        type="button"
                        onClick={() => changeQuantity(item.id, -1)}
                        disabled={checkoutLocked}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#e7dfd4] bg-white text-[#a85520] hover:bg-[#ede0cf] disabled:opacity-50"
                      >
                        <Minus size={15} />
                      </button>

                      <span className="min-w-4 text-center text-sm font-semibold">
                        {quantities[item.id]}
                      </span>

                      <button
                        type="button"
                        onClick={() => changeQuantity(item.id, 1)}
                        disabled={
                          checkoutLocked ||
                          !item.is_available ||
                          quantities[item.id] >= 99
                        }
                        aria-label={`Increase quantity of ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md bg-[#a85520] text-white hover:bg-[#8d4a11] disabled:opacity-50"
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Item subtotal */}
                  <p className="shrink-0 text-right text-sm font-semibold text-[#a85520]">
                    NPR{" "}
                    {(
                      (priceInPaisa(item.price) * quantities[item.id]) /
                      100
                    ).toFixed(2)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-4 border-t border-[#e7dfd4] pt-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-stone-500">
                  {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
                </p>

                <button
                  type="button"
                  onClick={() => setQuantities({})}
                  disabled={checkoutLocked}
                  className="flex items-center gap-1.5 text-sm font-medium text-red-600 transition hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  Clear cart
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7dfd4] bg-[#faf6ee] p-4">
                <div>
                  <p className="font-semibold text-[#2b1709]">Order total</p>

                  <p className="mt-1 text-xs text-stone-500">
                    Select your payment method below
                  </p>
                </div>

                <p className="text-xl font-bold text-[#a85520]">
                  NPR {(total / 100).toFixed(2)}
                </p>
              </div>
            </div>

            <CheckoutForm
              savedOrder={savedOrder}
              khaltiEnabled={khaltiEnabled}
              cafeId={cafeId}
              table={table}
              items={cartItems.map((item) => ({
                id: item.id,
                quantity: quantities[item.id],
              }))}
              onLockChange={setCheckoutLocked}
              onOrdered={(orderId, total, trackingToken) => {
                setOrderMessage(
                  `Order placed! Reference: ${orderId}. Total: NPR ${total}. ${
                    table
                      ? `Your order is for Table ${table.table_number}. Pay at the café.`
                      : "Collect and pay at the café."
                  }`,
                );

                setTrackingUrl(
                  `/orders/${orderId}?token=${encodeURIComponent(trackingToken)}`,
                );

                setQuantities({});
              }}
            />
          </>
        )}
      </CartModal>
    </div>
  );
}
