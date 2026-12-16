"use client";

import { useRef, useState } from "react";
import { usePendingOrder } from "@/lib/use-pending-order";
import { isPosRequest } from "@/lib/order-recovery";
import {
  createPosOrder,
  getPendingPosPayments,
  recoverPosPayment,
} from "./actions";
import { generateRequestId } from "@/lib/generate-request-id";
import QRCode from "qrcode";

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
  Wallet,
  Smartphone,
  Clock,
  QrCode,
  RefreshCw,
  ExternalLink,
  History,
  PauseCircle,
} from "lucide-react";

type PosPaymentOption = "cash" | "khalti" | "pay_later";

type PendingPosPayment = {
  order_id: string;
  request_id: string;
  total: string;
  created_at: string | Date;
};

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
  khaltiEnabled,
}: {
  cafeId: string;
  userId: string;
  items: MenuItem[];
  tables: CafeTable[];
  khaltiEnabled: boolean;
}) {
  const [draftQuantities, setQuantities] = useState<Record<string, number>>({});
  const [draftOrderType, setOrderType] = useState<"dine_in" | "takeaway">(
    "takeaway",
  );
  const [draftTableId, setSelectedTableId] = useState("");
  const [paymentOption, setPaymentOption] =
    useState<PosPaymentOption>("pay_later");
  const savedOrder = usePendingOrder(
    `blendhub:pending:pos:${userId}:${cafeId}`,
    isPosRequest,
  );
  const pendingOrder = savedOrder.pending;
  const selectedPaymentOption = pendingOrder
    ? pendingOrder.paymentMethod === "khalti"
      ? "khalti"
      : pendingOrder.cashReceived === true
        ? "cash"
        : "pay_later"
    : paymentOption;
  const quantities = pendingOrder
    ? Object.fromEntries(
        pendingOrder.items.map((item) => [item.id, item.quantity]),
      )
    : draftQuantities;
  const orderType = pendingOrder?.orderType ?? draftOrderType;
  const selectedTableId = pendingOrder
    ? (pendingOrder.tableId ?? "")
    : draftTableId;
  const [isLoading, setIsLoading] = useState(false);
  const [khaltiCheckout, setKhaltiCheckout] = useState<{
    orderId: string;
    total: string;
    paymentUrl: string;
    qrCode: string;
  } | null>(null);
  const [pendingPayments, setPendingPayments] = useState<PendingPosPayment[]>(
    [],
  );
  const [showPendingPayments, setShowPendingPayments] = useState(false);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [pendingPaymentsError, setPendingPaymentsError] = useState("");
  const [recoveringOrderId, setRecoveringOrderId] = useState<string | null>(
    null,
  );
  const [heldCheckout, setHeldCheckout] = useState<{
    orderId: string;
    total: string;
    paymentUrl: string;
    qrCode: string;
  } | null>(null);
  const recoveringPayment = useRef(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("error");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const submitting = useRef(false);

  const cartItems = items.filter((item) => (quantities[item.id] ?? 0) > 0);
  const locked =
    pendingOrder !== null || !savedOrder.ready || Boolean(savedOrder.error);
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

  async function loadPendingPayments() {
    if (loadingPayments) return;

    setShowPendingPayments(true);
    setLoadingPayments(true);
    setPendingPaymentsError("");

    try {
      const result = await getPendingPosPayments(cafeId);

      if ("error" in result && result.error) {
        setPendingPaymentsError(result.error);
        return;
      }

      setPendingPayments(result.payments ?? []);
    } catch {
      setPendingPaymentsError(
        "Could not load pending payments. Please try again.",
      );
    } finally {
      setLoadingPayments(false);
    }
  }

  async function handleRecoverPayment(orderId: string) {
    if (recoveringPayment.current || submitting.current) return;

    recoveringPayment.current = true;
    setRecoveringOrderId(orderId);
    setPendingPaymentsError("");

    try {
      const result = await recoverPosPayment(cafeId, orderId);

      if (result.error !== undefined) {
        setPendingPaymentsError(result.error);
        return;
      }

      if (result.paymentStatus === "pending" && result.paymentUrl) {
        const qrCode = await QRCode.toDataURL(result.paymentUrl, {
          width: 240,
          margin: 4,
          errorCorrectionLevel: "M",
          color: {
            dark: "#2b1709",
            light: "#ffffff",
          },
        });

        setHeldCheckout({
          orderId: result.orderId,
          total: result.total,
          paymentUrl: result.paymentUrl,
          qrCode,
        });

        return;
      }

      if (
        result.paymentStatus === "paid" ||
        result.paymentStatus === "expired" ||
        result.paymentStatus === "cancelled" ||
        result.paymentStatus === "failed"
      ) {
        setHeldCheckout(null);

        setMessageType(result.paymentStatus === "paid" ? "success" : "error");
        setMessage(
          result.paymentStatus === "paid"
            ? "Khalti payment verified successfully."
            : `Payment ${result.paymentStatus}.`,
        );

        await loadPendingPayments();
        return;
      }

      setPendingPaymentsError(
        "Payment is awaiting confirmation. Please try again.",
      );
    } catch {
      setPendingPaymentsError("Could not recover payment. Please try again.");
    } finally {
      recoveringPayment.current = false;
      setRecoveringOrderId(null);
    }
  }

  async function handleHoldPayment() {
    if (
      !pendingOrder ||
      pendingOrder.paymentMethod !== "khalti" ||
      submitting.current ||
      recoveringPayment.current
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Hold this payment and start a new order?",
    );

    if (!confirmed) return;

    submitting.current = true;
    setIsLoading(true);

    try {
      const result = await getPendingPosPayments(cafeId);

      if (!result.payments) {
        throw new Error("Could not confirm the saved payment.");
      }

      const existingPayment = result.payments.find(
        (payment) => payment.request_id === pendingOrder.requestId,
      );

      if (!existingPayment) {
        throw new Error(
          "Pending payment not found. Retry the original order first.",
        );
      }

      savedOrder.clear(pendingOrder.requestId);

      setKhaltiCheckout(null);
      setQuantities({});
      setSelectedTableId("");
      setPaymentOption("pay_later");

      setMessageType("success");
      setMessage(
        "Payment held successfully. Recover it from Pending payments.",
      );

      await loadPendingPayments();
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Could not hold payment.",
      );
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  async function handleCreateOrder() {
    if (
      submitting.current ||
      !savedOrder.ready ||
      savedOrder.error ||
      (!pendingOrder && cartItems.length === 0)
    )
      return;
    if (!pendingOrder && orderType === "dine_in" && !selectedTable) {
      setMessageType("error");
      setMessage("Please select a table for this dine-in order.");
      return;
    }

    if (!pendingOrder && selectedPaymentOption === "cash") {
      const confirmed = window.confirm(
        `Confirm that you have received NPR ${(totalPaisa / 100).toFixed(2)} in cash?`,
      );

      if (!confirmed) return;
    }

    const request = pendingOrder ?? {
      cafeId,
      requestId: generateRequestId(),
      orderType,
      paymentMethod:
        selectedPaymentOption === "khalti"
          ? ("khalti" as const)
          : ("cash" as const),
      cashReceived: selectedPaymentOption === "cash",
      confirmedAmountPaisa:
        selectedPaymentOption === "cash" ? totalPaisa : undefined,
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
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save this order for safe retry. Enable browser storage before trying again.",
      );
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

      if (result.paymentMethod === "khalti") {
        if (result.paymentStatus === "pending") {
          if (result.paymentUrl) {
            const qrCode = await QRCode.toDataURL(result.paymentUrl, {
              width: 240,
              margin: 2,
              errorCorrectionLevel: "M",
              color: {
                dark: "#2b1709",
                light: "#ffffff",
              },
            });

            setKhaltiCheckout({
              orderId: result.orderId,
              total: result.total,
              paymentUrl: result.paymentUrl,
              qrCode,
            });

            setMessage("");
          } else {
            setMessageType("error");
            setMessage(
              "Payment is awaiting confirmation. Retry the same order.",
            );
          }

          return;
        }

        if (result.paymentStatus !== "paid") {
          setKhaltiCheckout(null);
          setMessageType("error");
          setMessage(
            `Khalti payment status: ${result.paymentStatus ?? "unknown"}.`,
          );

          if (
            result.paymentStatus === "expired" ||
            result.paymentStatus === "cancelled" ||
            result.paymentStatus === "failed"
          ) {
            savedOrder.clear(request.requestId);
            setPaymentOption("pay_later");
          }

          return;
        }

        setKhaltiCheckout(null);
      }

      setMessageType("success");

      const paymentMessage =
        result.paymentStatus === "paid"
          ? result.paymentMethod === "khalti"
            ? "Khalti payment verified."
            : "Cash payment received."
          : result.paymentStatus === "pending"
            ? "Cash payment is outstanding."
            : Number(result.total) === 0
              ? "No payment required."
              : "Payment has not been recorded.";

      setMessage(
        `Order confirmed! Reference: ${result.orderId}. Total: NPR ${result.total}. ${paymentMessage}`,
      );
      setQuantities({});
      setSelectedTableId("");
      setPaymentOption("pay_later");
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
        <div className="mb-5">
          <button
            type="button"
            onClick={() => {
              if (showPendingPayments) {
                setShowPendingPayments(false);
              } else {
                void loadPendingPayments();
              }
            }}
            disabled={loadingPayments || isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#e7dfd4] bg-[#faf6ee] px-3 py-3 text-sm font-medium text-[#a85520] transition hover:bg-[#ede0cf] disabled:opacity-50"
          >
            <History size={18} />
            {showPendingPayments ? "Hide pending payments" : "Pending payments"}
          </button>

          {showPendingPayments && (
            <div className="mt-3 space-y-3 rounded-xl border border-[#e7dfd4] p-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Awaiting payment</h3>

                <button
                  type="button"
                  onClick={loadPendingPayments}
                  disabled={loadingPayments}
                  aria-label="Refresh pending payments"
                  className="text-[#a85520] disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={loadingPayments ? "animate-spin" : ""}
                  />
                </button>
              </div>

              {pendingPaymentsError ? (
                <p className="text-xs text-red-600">{pendingPaymentsError}</p>
              ) : loadingPayments ? (
                <p className="text-xs text-stone-500">Loading payments...</p>
              ) : pendingPayments.length === 0 ? (
                <p className="py-3 text-center text-xs text-stone-500">
                  No pending payments.
                </p>
              ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {pendingPayments.map((payment) => (
                    <div
                      key={payment.order_id}
                      className="rounded-lg border border-[#e7dfd4] bg-[#faf6ee] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold">
                          #{payment.order_id.slice(0, 8).toUpperCase()}
                        </p>

                        <p className="text-sm font-bold text-[#a85520]">
                          NPR {Number(payment.total).toFixed(2)}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
                        <Clock size={13} />
                        Awaiting Khalti payment
                      </div>

                      <p className="mt-2 text-[10px] text-stone-500">
                        {new Date(payment.created_at).toLocaleString()}
                      </p>

                      <button
                        type="button"
                        onClick={() => handleRecoverPayment(payment.order_id)}
                        disabled={
                          recoveringOrderId !== null ||
                          isLoading ||
                          locked ||
                          heldCheckout !== null
                        }
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#a85520] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#8d4a11] disabled:opacity-50"
                      >
                        {recoveringOrderId === payment.order_id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <QrCode size={15} />
                        )}

                        {recoveringOrderId === payment.order_id
                          ? "Recovering..."
                          : "Recover payment"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {savedOrder.error && (
          <p role="alert" className="mb-4 text-red-700">
            {savedOrder.error}
          </p>
        )}
        {pendingOrder && (
          <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm">
            {pendingOrder.paymentMethod === "khalti"
              ? "A Khalti payment is awaiting confirmation. Check the payment status before creating another order."
              : "An order is waiting for confirmation. Retry the saved order below before creating another."}
          </p>
        )}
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

        {/* Payment method selection */}
        <div className="mt-5 border-t border-[#e7dfd4] pt-4">
          <p className="mb-3 text-sm font-medium">Payment method</p>

          <div className="grid grid-cols-3 gap-2">
            {[
              {
                value: "cash" as const,
                label: "Cash",
                icon: Wallet,
              },
              {
                value: "khalti" as const,
                label: "Khalti",
                icon: Smartphone,
              },
              {
                value: "pay_later" as const,
                label: "Pay later",
                icon: Clock,
              },
            ].map((option) => {
              const PaymentIcon = option.icon;
              const selected = selectedPaymentOption === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={
                    locked ||
                    isLoading ||
                    (option.value === "khalti" && !khaltiEnabled)
                  }
                  onClick={() => setPaymentOption(option.value)}
                  aria-pressed={selected}
                  className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-2 py-4 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    selected
                      ? "border-[#a85520] bg-[#a85520] text-white"
                      : "border-[#e7dfd4] bg-[#faf6ee] text-[#2b1709] hover:bg-[#ede0cf]"
                  }`}
                >
                  <PaymentIcon size={22} />
                  {option.label}
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs text-stone-500">
            {selectedPaymentOption === "cash"
              ? "Confirm that cash has been received before creating the order."
              : selectedPaymentOption === "khalti"
                ? "Generate a payment QR for the customer to scan."
                : "Payment can be collected later from the Orders dashboard."}
          </p>
        </div>

        {heldCheckout && (
          <div className="mb-5 rounded-xl border border-purple-200 bg-purple-50 p-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#5c2d91]">
                Recovered payment
              </h3>

              <button
                type="button"
                onClick={() => setHeldCheckout(null)}
                disabled={recoveringOrderId !== null}
                aria-label="Close recovered payment"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-2 text-xs text-stone-500">
              #{heldCheckout.orderId.slice(0, 8).toUpperCase()}
            </p>

            <div className="mx-auto mt-4 w-fit rounded-xl bg-white p-3">
              <img
                src={heldCheckout.qrCode}
                alt="Recovered Khalti payment QR"
                width={200}
                height={200}
              />
            </div>

            <p className="mt-3 text-xl font-bold text-[#5c2d91]">
              NPR {Number(heldCheckout.total).toFixed(2)}
            </p>

            <a
              href={heldCheckout.paymentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center justify-center gap-2 text-xs text-[#5c2d91] hover:underline"
            >
              <ExternalLink size={14} />
              Open payment page
            </a>

            <button
              type="button"
              onClick={() => handleRecoverPayment(heldCheckout.orderId)}
              disabled={recoveringOrderId !== null || isLoading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#5c2d91] px-3 py-3 text-sm font-medium text-white disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={recoveringOrderId ? "animate-spin" : ""}
              />
              Check payment status
            </button>

            <p className="mt-3 text-xs text-stone-500">
              Closing this panel does not cancel the payment.
            </p>
          </div>
        )}

        {khaltiCheckout && (
          <div className="mt-5 rounded-2xl border border-purple-200 bg-purple-50 p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-[#5c2d91]">
              <QrCode size={22} />
              <h3 className="font-semibold">Khalti payment</h3>
            </div>

            <p className="mt-2 text-xs text-stone-500">
              Ask the customer to scan using their phone camera.
            </p>

            <div className="mx-auto mt-4 w-fit rounded-xl bg-white p-3">
              <img
                src={khaltiCheckout.qrCode}
                alt="Scan to open Khalti checkout"
                width={200}
                height={200}
                className="h-auto w-full"
              />
            </div>

            <p className="mt-4 text-xs text-stone-500">Amount payable</p>

            <p className="mt-1 text-2xl font-bold text-[#5c2d91]">
              NPR {Number(khaltiCheckout.total).toFixed(2)}
            </p>

            <div className="mt-3 flex items-center justify-center gap-2 text-xs font-medium text-amber-700">
              <Clock size={16} />
              Waiting for payment
            </div>

            <a
              href={khaltiCheckout.paymentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-[#5c2d91] hover:underline"
            >
              <ExternalLink size={14} />
              Open payment page
            </a>

            <button
              type="button"
              onClick={handleHoldPayment}
              disabled={isLoading || recoveringOrderId !== null}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-purple-200 bg-white px-3 py-3 text-sm font-medium text-[#5c2d91] transition hover:bg-purple-100 disabled:opacity-50"
            >
              <PauseCircle size={18} />
              Hold payment
            </button>

            <p className="mt-2 text-xs text-stone-500">
              Hold this payment to serve another customer. You can recover it
              later from Pending payments.
            </p>

            <p className="mt-4 border-t border-purple-200 pt-3 text-xs leading-relaxed text-stone-500">
              The order will be sent to the kitchen after successful payment
              verification.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleCreateOrder}
          disabled={
            isLoading ||
            !savedOrder.ready ||
            Boolean(savedOrder.error) ||
            (!pendingOrder && cartItems.length === 0) ||
            (!pendingOrder && orderType === "dine_in" && !selectedTable)
          }
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a85520] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#8d4a11] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 size={18} className="animate-spin" />
          ) : khaltiCheckout ? (
            <RefreshCw size={18} />
          ) : selectedPaymentOption === "khalti" ? (
            <QrCode size={18} />
          ) : (
            <Check size={18} />
          )}

          {isLoading
            ? "Processing..."
            : pendingOrder?.paymentMethod === "khalti"
              ? khaltiCheckout
                ? "Check payment status"
                : "Recover Khalti payment"
              : pendingOrder
                ? "Retry same order"
                : selectedPaymentOption === "khalti"
                  ? "Generate payment QR"
                  : selectedPaymentOption === "cash"
                    ? "Confirm cash & place order"
                    : "Place order — Pay later"}
        </button>

        {pendingOrder?.paymentMethod === "khalti" &&
          !khaltiCheckout && (
            <button
              type="button"
              onClick={handleHoldPayment}
              disabled={isLoading || recoveringOrderId !== null}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-3 py-3 text-sm font-medium text-[#5c2d91] transition hover:bg-purple-100 disabled:opacity-50"
            >
              <PauseCircle size={18} />
              Hold unfinished payment
            </button>
          )}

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
