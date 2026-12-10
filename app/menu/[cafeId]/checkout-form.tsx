"use client";

import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { placeOrder } from "./actions";
import { validateCustomerDetails } from "@/lib/customer-validation";
import { generateRequestId } from "@/lib/generate-request-id";
import { UserRound, Phone, ShoppingBag, Armchair, ArrowRight, Loader2, ShieldCheck, AlertCircle,} from "lucide-react";

import type { PendingOrderState } from "@/lib/use-pending-order";
import type { OnlineRequest } from "@/lib/order-recovery";

type Props = {
  savedOrder: PendingOrderState<OnlineRequest>;
  cafeId: string;
  table?: { id: string; table_number: number } | null;
  items: { id: string; quantity: number }[];
  onLockChange: (locked: boolean) => void;
  onOrdered: (orderId: string, total: string, trackingToken: string) => void;
};

export default function CheckoutForm({
  savedOrder,
  cafeId,
  table = null,
  items,
  onLockChange,
  onOrdered,
}: Props) {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const pendingOrder = savedOrder.pending;
  const submitting = useRef(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !savedOrder.ready || savedOrder.error) return;

    const formData = new FormData(event.currentTarget);

    const customer = validateCustomerDetails(
      pendingOrder?.customerName ?? String(formData.get("customerName") ?? ""),
      pendingOrder?.customerPhone ??
        String(formData.get("customerPhone") ?? ""),
    );

    if (customer.error !== undefined) {
      setMessage(customer.error);
      return;
    }

    // Retry the exact same request after an uncertain result.
    const order = pendingOrder ?? {
      cafeId,
      tableId: table?.id ?? null,
      tableNumber: table?.table_number ?? null,
      requestId: generateRequestId(),
      customerName: customer.name,
      customerPhone: customer.phone,
      items: items.map((item) => ({ ...item })),
    };

    try {
      savedOrder.save(order);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this order for safe retry. Enable browser storage before trying again.");
      return;
    }
    submitting.current = true;
    setIsLoading(true);
    setMessage("");
    onLockChange(true);

    try {
      const result = await placeOrder(order);

      if (result.error !== undefined) {
        setMessage(result.error);

        if (result.retryable === false) {
          savedOrder.clear(order.requestId);
          onLockChange(false);
        }

        return;
      }

      savedOrder.clear(order.requestId);
      onLockChange(false);
      onOrdered(result.orderId, result.total, result.trackingToken);
    } catch {
      setMessage(
        "The connection was interrupted. Retry to check or complete this same order.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-[#ded4c7] bg-[#faf6ee]/40 py-3 pl-11 pr-3 text-base text-[#2b1709] outline-none transition placeholder:text-stone-400 focus:border-[#a85520] focus:ring-2 focus:ring-[#a85520]/15 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 space-y-5 border-t border-[#e7dfd4] pt-6"
    >
      {/* Customer details heading */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-[#ede0cf] p-3 text-[#a85520]">
          <UserRound size={22} />
        </div>

        <div>
          <h3 className="text-lg font-semibold text-[#2b1709]">
            Customer details
          </h3>

          <p className="mt-1 text-xs text-stone-500">
            Enter your details to complete your order.
          </p>
        </div>
      </div>

      {/* Customer name */}
      <div className="space-y-2">
        <label
          htmlFor="customer-name"
          className="text-base font-medium"
        >
          Full name
        </label>

        <div className="relative">
          <UserRound
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a85520]"
          />

          <input
            id="customer-name"
            name="customerName"
            autoComplete="name"
            required={!pendingOrder}
            defaultValue={pendingOrder?.customerName}
            maxLength={100}
            disabled={pendingOrder !== null}
            placeholder="Enter your full name"
            className={inputClass}
          />
        </div>
      </div>

      {/* Phone number */}
      <div className="space-y-2">
        <label
          htmlFor="customer-phone"
          className="text-base font-medium"
        >
          Phone number
        </label>

        <div className="relative">
          <Phone
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a85520]"
          />

          <input
            id="customer-phone"
            name="customerPhone"
            type="tel"
            autoComplete="tel"
            required={!pendingOrder}
            defaultValue={pendingOrder?.customerPhone}
            minLength={7}
            maxLength={20}
            disabled={pendingOrder !== null}
            placeholder="98XXXXXXXX"
            className={inputClass}
          />
        </div>
      </div>

      {/* Order type information */}
      <div className="flex items-start gap-3 rounded-xl border border-[#e7dfd4] bg-[#faf6ee] p-4">
        <div className="shrink-0 rounded-lg bg-[#ede0cf] p-2 text-[#a85520]">
          {table ? (
            <Armchair size={20} />
          ) : (
            <ShoppingBag size={20} />
          )}
        </div>

        <div>
          <p className="text-base font-semibold text-[#2b1709]">
            {table
              ? `Dine-in · Table ${table.table_number}`
              : "Pickup order"}
          </p>

          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            {table
              ? `Your order is for Table ${table.table_number}. Pay at the café.`
              : "Collect and pay at the café."}
          </p>
        </div>
      </div>

      {/* Retry information */}
      {pendingOrder && !isLoading && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-base text-amber-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <p>
            Your cart is held while we confirm this order.
            Retry below to check or complete the same order.
          </p>
        </div>
      )}

      {/* Validation or connection errors */}
      {message && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-base text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <p>{message}</p>
        </div>
      )}

      {/* Submit order */}
      <button
        type="submit"
        disabled={isLoading || !savedOrder.ready || Boolean(savedOrder.error) || (!pendingOrder && items.length === 0)}
        className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#a85520] px-4 py-4 text-base font-medium text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading && (
          <Loader2 size={18} className="animate-spin" />
        )}

        {isLoading
          ? "Placing order..."
          : pendingOrder
            ? "Retry same order"
            : table
              ? "Place dine-in order"
              : "Place pickup order"}

        {!isLoading && <ArrowRight size={18} />}
      </button>

      {/* Payment information */}
      <div className="space-y-1 text-center">
        <div className="flex items-center justify-center gap-1.5 text-xs text-stone-500">
          <ShieldCheck size={15} />
          No online payment required
        </div>

        <p className="text-xs text-stone-500">
          The final total uses current menu prices.
        </p>
      </div>
    </form>
  );
}