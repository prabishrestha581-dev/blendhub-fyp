"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  orderFilters,
  orderListHref,
  type OrderListFilters,
  type OrderFilter,
} from "./order-query";
import { Search, X, ChevronRight } from "lucide-react";
import OrderDetailsModal from "./order-details-modal";
import PaymentIndicator from "./payment-indicator";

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
  orders: Order[];
  items: OrderItem[];
  filters: OrderListFilters;
  hasNextPage: boolean;
};

export default function OrdersBoard({
  cafeId,
  orders,
  items,
  filters,
  hasNextPage,
}: Props) {
  const [searchQuery, setSearchQuery] = useState(filters.query);
  const filter = filters.status;
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const router = useRouter();

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [router]);

  const selectedOrder = orders.find((order) => order.id === selectedOrderId);

  function getOrderType(order: Order) {
    if (order.order_type === "dine_in") {
      return order.table_number !== null
        ? `Table ${order.table_number}`
        : "Dine-in";
    }

    return order.order_type === "takeaway" ? "Takeaway" : "Pickup";
  }

  function formatDate(value: string | Date) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Invalid date";
    }

    const parts = new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kathmandu",
    }).formatToParts(date);

    const getPart = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";

    return `${getPart("day")} ${getPart("month")}, ${getPart("hour")}:${getPart("minute")} ${getPart("dayPeriod").toLowerCase()}`;
  }

  function changeFilters(status: OrderFilter, query = searchQuery) {
    router.replace(
      orderListHref(cafeId, { status, query: query.trim(), page: 1 }),
      { scroll: false },
    );
  }

  return (
    <div className="w-full text-[#2b1709]">
      {/* Page heading */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Orders</h1>

          <p className="mt-1 text-sm text-stone-500">
            {orders.length} orders on this page
          </p>
        </div>

        <span className="text-xs text-stone-500">
          {filter === "active" ? "Oldest active first" : "Newest first"}
        </span>
      </div>

      {/* Search */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          changeFilters(filter);
        }}
        className="relative mt-6 flex gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500"
          />

          <input
            type="text"
            value={searchQuery}
            maxLength={200}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label="Search orders"
            placeholder="Search by reference, customer, phone or table..."
            className="w-full rounded-lg border border-[#e7dfd4] bg-white py-3 pl-10 pr-10 text-sm outline-none transition focus:border-[#a85520]"
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                changeFilters(filter, "");
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#2b1709]"
            >
              <X size={17} />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[#a85520] px-4 py-2 text-sm font-medium text-white"
        >
          Search
        </button>
      </form>

      {/* Status filters */}
      <div className="mt-4 overflow-x-auto">
        <div className="inline-flex min-w-max gap-1 rounded-lg bg-[#ede0cf] p-1">
          {orderFilters.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => changeFilters(status)}
              aria-pressed={filter === status}
              className={`rounded-md px-4 py-2 text-sm capitalize transition ${
                filter === status
                  ? "bg-white font-medium shadow-sm"
                  : "text-[#2b1709]/70 hover:bg-white/40"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Order table */}
      <div className="mt-6 overflow-hidden rounded-lg border border-[#e7dfd4] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="border-b border-[#e7dfd4] bg-[#faf6ee] text-xs font-medium text-stone-500">
              <tr>
                <th scope="col" className="px-4 py-4">
                  Order
                </th>
                <th scope="col" className="px-4 py-4">
                  Customer
                </th>
                <th scope="col" className="px-4 py-4">
                  Type
                </th>
                <th scope="col" className="px-4 py-4">
                  Status
                </th>
                <th scope="col" className="px-4 py-4">
                  Payment
                </th>
                <th scope="col" className="px-4 py-4 text-right">
                  Total
                </th>
                <th scope="col" className="px-4 py-4">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#e7dfd4]">
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="transition-colors hover:bg-[#faf6ee]/70"
                >
                  {/* Order reference */}
                  <td className="px-4 py-4">
                    <p className="font-medium">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </p>

                    <p className="mt-1 text-xs text-stone-500">
                      {formatDate(order.created_at)}
                    </p>
                  </td>

                  {/* Customer */}
                  <td className="px-4 py-4">
                    <p className="max-w-48 break-words font-medium">
                      {order.customer_name ?? "Walk-in customer"}
                    </p>

                    {order.customer_phone && (
                      <p className="mt-1 text-xs text-stone-500">
                        {order.customer_phone}
                      </p>
                    )}
                  </td>

                  {/* Order type */}
                  <td className="px-4 py-4">
                    <p>{getOrderType(order)}</p>

                    <p className="mt-1 text-xs text-stone-500">
                      {order.order_source === "pos" ? "Counter" : "Online"}
                    </p>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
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

                      <span className="capitalize">{order.status}</span>
                    </div>
                  </td>

                  {/* Payment */}
                  <td className="px-4 py-4">
                    <PaymentIndicator
                      method={order.payment_method}
                      status={order.payment_status}
                    />
                  </td>

                  {/* Total */}
                  <td className="whitespace-nowrap px-4 py-4 text-right font-medium tabular-nums">
                    NPR {Number(order.total).toFixed(2)}
                  </td>

                  {/* Details button */}
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      aria-label={`View order ${order.id}`}
                      className="rounded-md p-2 text-stone-500 transition hover:bg-[#ede0cf] hover:text-[#2b1709]"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </td>
                </tr>
              ))}

              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-14 text-center">
                    <p className="font-medium">No orders found</p>

                    <p className="mt-2 text-xs text-stone-500">
                      Try a different search or status filter.
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        changeFilters("active", "");
                      }}
                      className="mt-4 text-sm font-medium text-[#a85520] hover:underline"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table footer */}
        <nav
          aria-label="Order pages"
          className="flex items-center justify-between gap-4 border-t border-[#e7dfd4] px-4 py-3 text-sm"
        >
          {filters.page > 1 ? (
            <Link
              prefetch={false}
              scroll={false}
              href={orderListHref(cafeId, {
                ...filters,
                page: filters.page - 1,
              })}
              className="text-[#a85520] underline"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-stone-500">
            Page {filters.page} · {orders.length} orders
          </span>
          {hasNextPage ? (
            <Link
              prefetch={false}
              scroll={false}
              href={orderListHref(cafeId, {
                ...filters,
                page: filters.page + 1,
              })}
              className="text-[#a85520] underline"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </div>

      {/* Order details popup */}
      {selectedOrder && (
        <OrderDetailsModal
          key={selectedOrder.id}
          cafeId={cafeId}
          order={selectedOrder}
          items={items.filter((item) => item.order_id === selectedOrder.id)}
          onClose={() => setSelectedOrderId(null)}
        />
      )}
    </div>
  );
}
