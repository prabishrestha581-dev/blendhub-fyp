import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import RefreshOrderButton from "./refresh-order-button";
import Image from "next/image";
import {
  ReceiptText,
  Check,
  ChefHat,
  ShoppingBag,
  CheckCheck,
  ArrowLeft,
  XCircle,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Track your order | BlendHub",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const statusMessages: Record<string, string> = {
  pending: "Your order is waiting for the café to accept it.",
  accepted: "The café has accepted your order.",
  preparing: "Your order is being prepared.",
  ready: "Your order is ready! Please collect it at the café.",
  completed: "Your order has been collected. Thank you!",
  cancelled: "This order has been cancelled.",
};

const orderStages = [
  {
    status: "pending",
    label: "Order placed",
    icon: ReceiptText,
  },
  {
    status: "accepted",
    label: "Accepted",
    icon: Check,
  },
  {
    status: "preparing",
    label: "Preparing",
    icon: ChefHat,
  },
  {
    status: "ready",
    label: "Ready",
    icon: ShoppingBag,
  },
  {
    status: "completed",
    label: "Completed",
    icon: CheckCheck,
  },
];

export default function TrackingPage(props: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading your order...</p>}>
      <TrackingContent {...props} />
    </Suspense>
  );
}

async function TrackingContent({ params, searchParams }: Props) {
  await connection();

  const { orderId } = await params;
  const { token } = await searchParams;

  if (
    !uuidPattern.test(orderId) ||
    typeof token !== "string" ||
    !uuidPattern.test(token)
  ) {
    notFound();
  }

  const result = await db.query<{
    id: string;
    cafe_id: string;
    cafe_name: string;
    status: string;
    total: string;
    order_type: string;
    table_id: string | null;
    table_number: number | null;
  }>(
    `SELECT orders.id, orders.cafe_id, cafe.name AS cafe_name,
       orders.status, orders.total, orders.order_type,
       orders.table_id, tables.table_number
  FROM cafe_order AS orders
  JOIN cafe ON cafe.id = orders.cafe_id
  LEFT JOIN cafe_table AS tables
    ON tables.id = orders.table_id
    AND tables.cafe_id = orders.cafe_id
  WHERE orders.id = $1 AND orders.tracking_token = $2`,
    [orderId, token],
  );

  const order = result.rows[0];
  if (!order) notFound();

  const itemsResult = await db.query<{
    id: string;
    item_name: string;
    unit_price: string;
    quantity: number;
  }>(
    `SELECT item.id, item.item_name, item.unit_price, item.quantity
     FROM order_item AS item
     JOIN cafe_order AS orders ON orders.id = item.order_id
     WHERE orders.id = $1 AND orders.tracking_token = $2
     ORDER BY item.id`,
    [orderId, token],
  );

  const currentStage = orderStages.findIndex(
    (stage) => stage.status === order.status,
  );

  const isCancelled = order.status === "cancelled";

  const StatusIcon = isCancelled
    ? XCircle
    : (orderStages[currentStage]?.icon ?? ReceiptText);

  const shortReference = order.id.slice(0, 8).toUpperCase();

  const isDineIn = order.order_type === "dine_in";

  const orderTypeLabel = isDineIn
    ? order.table_number !== null
      ? `Dine-in · Table ${order.table_number}`
      : "Dine-in"
    : "Pickup order";

  const statusMessage =
    isDineIn && order.status === "ready"
      ? "Your order is ready. Please follow the café's serving instructions."
      : isDineIn && order.status === "completed"
        ? "Your order is complete. Thank you!"
        : (statusMessages[order.status] ??
          "Check with the café for your order status.");

  const menuUrl =
    isDineIn && order.table_id
      ? `/menu/${order.cafe_id}?table=${order.table_id}`
      : `/menu/${order.cafe_id}`;

  return (
    <main className="min-h-screen bg-[#faf6ee] px-4 py-8 text-[#2b1709] sm:py-12">
      <div className="mx-auto max-w-xl">
        {/* BlendHub branding */}
        <div className="mb-8 flex justify-center">
          <Image
            src="/blendhub-logo.svg"
            alt="BlendHub"
            width={180}
            height={45}
            className="h-auto w-45"
            priority
          />
        </div>

        {/* Order tracking card */}
        <section className="rounded-2xl border border-[#e7dfd4] bg-white p-5 sm:p-6">
          <p className="text-sm font-medium text-[#a85520]">
            {order.cafe_name}
          </p>

          <h1 className="mt-2 text-2xl font-semibold">Track your order</h1>

          <p title={order.id} className="mt-2 text-sm text-stone-500">
            Order #{shortReference}
          </p>

          <p className="mt-1 text-xs text-stone-500">{orderTypeLabel}</p>

          {/* Current order status */}
          <div
            className={`mt-6 rounded-xl p-4 ${
              isCancelled ? "bg-red-50" : "bg-[#faf6ee]"
            }`}
          >
            <div className="flex items-center gap-3">
              <StatusIcon
                size={26}
                className={isCancelled ? "text-red-600" : "text-[#a85520]"}
              />

              <h2
                className={`text-lg font-semibold capitalize ${
                  isCancelled ? "text-red-700" : "text-[#2b1709]"
                }`}
              >
                {order.status}
              </h2>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              {statusMessage}
            </p>
          </div>

          {/* Order progress tracker */}
          {!isCancelled && currentStage >= 0 && (
            <ol aria-label="Order progress" className="mt-7 grid grid-cols-5">
              {orderStages.map((stage, index) => {
                const StageIcon = stage.icon;
                const reached = index <= currentStage;
                const completed = index < currentStage;

                return (
                  <li
                    key={stage.status}
                    aria-current={index === currentStage ? "step" : undefined}
                    className="relative flex min-w-0 flex-col items-center"
                  >
                    {/* Connecting line */}
                    {index < orderStages.length - 1 && (
                      <div
                        className={`absolute left-1/2 top-5 h-0.5 w-full ${
                          index < currentStage ? "bg-[#a85520]" : "bg-[#e7dfd4]"
                        }`}
                      />
                    )}

                    {/* Stage icon */}
                    <div
                      className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full ${
                        reached
                          ? "bg-[#a85520] text-white"
                          : "bg-[#ede0cf] text-stone-500"
                      }`}
                    >
                      {completed ? (
                        <Check size={18} />
                      ) : (
                        <StageIcon size={18} />
                      )}
                    </div>

                    {/* Stage label */}
                    <span
                      className={`mt-2 px-1 text-center text-[10px] sm:text-xs ${
                        index === currentStage
                          ? "font-semibold text-[#a85520]"
                          : reached
                            ? "text-[#2b1709]"
                            : "text-stone-500"
                      }`}
                    >
                      {stage.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Refresh order status */}
          <div className="mt-6">
            <RefreshOrderButton />
          </div>
        </section>

        {/* Order summary */}
        <section className="mt-4 rounded-2xl border border-[#e7dfd4] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Order summary</h2>

          <ul className="mt-4 divide-y divide-[#e7dfd4]">
            {itemsResult.rows.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md bg-[#faf6ee] px-2 text-xs font-medium">
                    {item.quantity}×
                  </span>

                  <span className="min-w-0 wrap-break-word text-sm">
                    {item.item_name}
                  </span>
                </div>

                <span className="shrink-0 text-sm font-medium">
                  NPR {(Number(item.unit_price) * item.quantity).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>

          {/* Total */}
          <div className="mt-3 flex items-center justify-between border-t border-[#e7dfd4] pt-4">
            <span className="font-semibold">Total</span>

            <span className="text-xl font-semibold text-[#a85520]">
              NPR {Number(order.total).toFixed(2)}
            </span>
          </div>

          <p className="mt-2 text-xs text-stone-500">Payment at the café</p>
        </section>

        {/* Order reference and information */}
        <div className="mt-5 text-center">
          <p className="text-xs leading-relaxed text-stone-500">
            Bookmark this private link to check your order later. Only share it
            with people you trust.
          </p>

          <details className="mt-3 text-xs text-stone-500">
            <summary className="cursor-pointer">Full order reference</summary>

            <p className="mt-2 break-all">{order.id}</p>
          </details>

          <Link
            href={menuUrl}
            className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#a85520] hover:underline"
          >
            <ArrowLeft size={16} />
            Back to menu
          </Link>
        </div>
      </div>
    </main>
  );
}
