"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import OrderStatusButtons from "./order-status-buttons";
import PaymentIndicator from "./payment-indicator";
import CashPaymentButton from "./cash-payment-button";

type Order = {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  total: string;
  order_source: string;
  order_type: string;
  table_number: number | null;
  created_at: string;
  payment_method: string | null;
  payment_status: string | null;
};

type OrderItem = {
  id: string;
  order_id: string;
  item_name: string;
  unit_price: string;
  quantity: number;
};

type Props = {
  cafeId: string;
  order: Order;
  items: OrderItem[];
  onClose: () => void;
};

export default function OrderDetailsModal({
  cafeId,
  order,
  items,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => dialog?.close();
  }, []);

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kathmandu",
  }).format(new Date(order.created_at));

  const orderType =
    order.order_type === "dine_in"
      ? order.table_number !== null
        ? `Dine-in · Table ${order.table_number}`
        : "Dine-in · Table not assigned"
      : order.order_type === "takeaway"
        ? "Takeaway"
        : "Pickup";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="order-details-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-[#e7dfd4] bg-white p-0 text-[#2b1709] shadow-xl backdrop:bg-black/40"
    >
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#e7dfd4] bg-white p-5">
        <div>
          <h2 id="order-details-title" className="text-xl font-semibold">
            Order details
          </h2>

          <p className="mt-1 text-xs text-stone-500">
            #{order.id.slice(0, 8).toUpperCase()}
            {" · "}
            {formattedDate}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close order details"
          className="rounded-md p-2 text-stone-500 transition hover:bg-[#faf6ee]"
        >
          <X size={20} />
        </button>
      </header>

      <div className="space-y-5 p-5">
        {/* Order information */}
        <div className="grid grid-cols-2 gap-5">
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Customer</p>

            <p className="mt-1 break-words text-sm font-medium">
              {order.customer_name ?? "Walk-in customer"}
            </p>

            {order.customer_phone && (
              <p className="mt-1 break-words text-xs text-stone-500">
                {order.customer_phone}
              </p>
            )}
          </div>

          <div>
            <p className="text-xs text-stone-500">Status</p>

            <div className="mt-1 flex items-center gap-2">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  order.status === "completed"
                    ? "bg-green-600"
                    : order.status === "cancelled"
                      ? "bg-red-500"
                      : order.status === "pending"
                        ? "bg-stone-400"
                        : "bg-[#a85520]"
                }`}
              />

              <span className="text-sm font-medium capitalize">
                {order.status}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs text-stone-500">Order type</p>

            <p className="mt-1 text-sm font-medium">{orderType}</p>
          </div>

          <div>
            <p className="text-xs text-stone-500">Source</p>

            <p className="mt-1 text-sm font-medium">
              {order.order_source === "pos" ? "Counter order" : "Online order"}
            </p>
          </div>
        </div>

        {/* Payment information */}
        {/* Payment information */}
        <section className="rounded-xl border border-[#e7dfd4] bg-[#faf6ee] p-4">
          <h3 className="mb-3 text-xs font-medium text-stone-500">
            Payment information
          </h3>

          <PaymentIndicator
            method={order.payment_method}
            status={order.payment_status}
          />

          {order.payment_method === "cash" &&
            order.payment_status === "pending" &&
            order.status !== "cancelled" && (
              <CashPaymentButton
                cafeId={cafeId}
                orderId={order.id}
                total={order.total}
              />
            )}
        </section>

        {/* Ordered items */}
        <section className="border-t border-[#e7dfd4] pt-5">
          <h3 className="text-sm font-semibold">Items</h3>

          <ul className="mt-3 divide-y divide-[#e7dfd4]">
            {items.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-3 text-sm">
                <span className="min-w-7 font-semibold tabular-nums">
                  {item.quantity}×
                </span>

                <div className="min-w-0 flex-1">
                  <p className="break-words">{item.item_name}</p>

                  <p className="mt-1 text-xs text-stone-500">
                    NPR {Number(item.unit_price).toFixed(2)} each
                  </p>
                </div>

                <span className="shrink-0 font-medium tabular-nums">
                  {(Number(item.unit_price) * item.quantity).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Total */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e7dfd4] pt-4">
          <p className="text-sm font-semibold">Order total</p>

          <p className="text-xl font-semibold tabular-nums">
            NPR {Number(order.total).toFixed(2)}
          </p>
        </div>

        {/* Existing status controls */}
        <OrderStatusButtons
          cafeId={cafeId}
          orderId={order.id}
          total={order.total}
          status={order.status}
          paymentMethod={order.payment_method}
          paymentStatus={order.payment_status}
        />

        {/* Full reference */}
        <div className="border-t border-[#e7dfd4] pt-4">
          <p className="text-xs text-stone-500">Full order reference</p>

          <p className="mt-1 break-all text-xs text-stone-500">{order.id}</p>
        </div>
      </div>
    </dialog>
  );
}
