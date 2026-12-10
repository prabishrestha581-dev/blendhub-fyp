"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import KitchenOrderButtons from "./kitchen-order-buttons";
import Link from "next/link";
import { kitchenPageHref, type KitchenPages, type KitchenStatus } from "./kitchen-query";

type KitchenOrder = {
  id: string;
  status: string;
  order_source: string;
  order_type: string;
  table_number: number | null;
  created_at: string;
};

type KitchenItem = {
  id: string;
  order_id: string;
  item_name: string;
  quantity: number;
};

type Props = {
  cafeId: string;
  orders: KitchenOrder[];
  items: KitchenItem[];
  pages: KitchenPages;
  hasNextPage: Record<KitchenStatus, boolean>;
};

type Filter = "all" | "accepted" | "preparing" | "ready";

const columns = [
  { label: "Accepted", value: "accepted" },
  { label: "Preparing", value: "preparing" },
  { label: "Ready", value: "ready" },
] as const;
export default function KitchenBoard({ cafeId, orders, items, pages, hasNextPage }: Props) {
  const [filter, setFilter] = useState<Filter>("all");

  const router = useRouter();

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [router]);

  const visibleColumns = columns.filter(
    (column) => filter === "all" || column.value === filter,
  );

  function getOrderType(order: KitchenOrder) {
    if (order.order_type === "dine_in") {
      return order.table_number !== null
        ? `Table ${order.table_number}`
        : "Table not assigned";
    }

    return order.order_type === "takeaway" ? "Takeaway" : "Pickup";
  }

  function formatTime(date: string) {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kathmandu",
    }).format(new Date(date));
  }

  return (
    <div className="w-full text-[#2b1709]">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Kitchen</h1>

          <p className="mt-1 text-sm text-stone-500">
            {orders.length} orders displayed · up to 50 per status
          </p>
        </div>

        <span className="text-xs text-stone-500">Oldest first per status</span>
      </div>

      {/* Status filters */}
      <div className="mt-6 grid max-w-lg grid-cols-4 gap-1 rounded-lg bg-[#ede0cf] p-1">
        <button
          type="button"
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
          className={`rounded-md px-2 py-2 text-xs transition sm:text-sm ${
            filter === "all"
              ? "bg-white font-medium shadow-sm"
              : "text-[#2b1709]/70 hover:bg-white/40"
          }`}
        >
          All
        </button>

        {columns.map((column) => (
          <button
            key={column.value}
            type="button"
            onClick={() => setFilter(column.value)}
            aria-pressed={filter === column.value}
            className={`rounded-md px-2 py-2 text-xs transition sm:text-sm ${
              filter === column.value
                ? "bg-white font-medium shadow-sm"
                : "text-[#2b1709]/70 hover:bg-white/40"
            }`}
          >
            {column.label}
          </button>
        ))}
      </div>

      {/* Order columns */}
      <div
        className={`mt-8 grid items-start gap-6 ${
          filter === "all" ? "grid-cols-1 lg:grid-cols-3" : "grid-cols-1"
        }`}
      >
        {visibleColumns.map((column) => {
          const columnOrders = orders.filter(
            (order) => order.status === column.value,
          );

          return (
            <section key={column.value} className="min-w-0">
              {/* Column heading */}
              <div className="flex items-center justify-between border-b border-[#ded4c7] pb-3">
                <h2 className="text-sm font-semibold">{column.label}</h2>

                <span className="text-sm tabular-nums text-stone-500">
                  {columnOrders.length} on this page
                </span>
              </div>

              <nav aria-label={`${column.label} order pages`} className="mt-3 flex items-center justify-between gap-3 text-sm">
                {pages[column.value] > 1 ? (
                  <Link
                    href={kitchenPageHref(cafeId, pages, column.value, pages[column.value] - 1)}
                    prefetch={false}
                    scroll={false}
                    className="text-[#a85520] underline"
                  >Previous</Link>
                ) : <span />}
                <span className="text-xs text-stone-500">Page {pages[column.value]}</span>
                {hasNextPage[column.value] ? (
                  <Link
                    href={kitchenPageHref(cafeId, pages, column.value, pages[column.value] + 1)}
                    prefetch={false}
                    scroll={false}
                    className="text-[#a85520] underline"
                  >Next</Link>
                ) : <span />}
              </nav>

              {/* Empty column */}
              {columnOrders.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-[#ded4c7] py-10 text-center">
                  <p className="text-sm text-stone-500">{pages[column.value] > 1 ? "No orders on this page. Use Previous to see earlier orders." : "No orders"}</p>
                </div>
              ) : (
                <div
                  className={`mt-4 grid gap-4 ${
                    filter !== "all" ? "sm:grid-cols-2 xl:grid-cols-3" : ""
                  }`}
                >
                  {columnOrders.map((order) => (
                    <article
                      key={order.id}
                      className="min-w-0 rounded-lg border border-[#e7dfd4] bg-white p-4"
                    >
                      {/* Order reference and time */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <span title={order.id}>
                          #{order.id.slice(0, 8).toUpperCase()}
                        </span>

                        <span>{formatTime(order.created_at)}</span>
                      </div>

                      {/* Order information */}
                      <div className="mt-4">
                        <h3 className="text-xl font-semibold">
                          {getOrderType(order)}
                        </h3>

                        <p className="mt-1 text-xs text-stone-500">
                          {order.order_source === "pos"
                            ? "Counter order"
                            : "Online order"}
                        </p>
                      </div>

                      {/* Ordered items */}
                      <ul className="mt-4 space-y-3 border-y border-[#e7dfd4] py-4">
                        {items
                          .filter((item) => item.order_id === order.id)
                          .map((item) => (
                            <li
                              key={item.id}
                              className="flex items-start gap-3 text-sm"
                            >
                              <span className="min-w-8 font-semibold tabular-nums">
                                {item.quantity}×
                              </span>

                              <span className="min-w-0 break-words">
                                {item.item_name}
                              </span>
                            </li>
                          ))}
                      </ul>

                      {/* Status controls */}
                      {order.status === "ready" ? (
                        <p className="pt-4 text-center text-sm text-stone-500">
                          Ready to serve or collect
                        </p>
                      ) : (
                        <KitchenOrderButtons
                          cafeId={cafeId}
                          orderId={order.id}
                          status={order.status}
                        />
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
