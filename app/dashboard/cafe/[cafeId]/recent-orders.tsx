type RecentOrder = {
  id: string;
  customer_name: string | null;
  order_type: string;
  order_source: string;
  table_number: number | null;
  total: string;
  status: string;
  created_at: Date;
};

type Props = {
  orders: RecentOrder[];
};

const statusColors: Record<string, string> = {
  pending: "bg-amber-500",
  accepted: "bg-blue-500",
  preparing: "bg-orange-500",
  ready: "bg-emerald-500",
  completed: "bg-green-600",
  cancelled: "bg-red-500",
};

export default function RecentOrders({ orders }: Props) {
  return (
    <section className="min-w-0 rounded-xl border border-[#e7dfd4] bg-white p-5">
      <h2 className="text-lg font-semibold">
        Recent orders
      </h2>

      <p className="mt-1 text-sm text-stone-500">
        Latest orders in the selected period
      </p>

      {orders.length === 0 ? (
        <div className="py-12 text-center text-sm text-stone-500">
          No orders received during this period.
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-[#faf6ee] text-xs font-medium text-stone-500">
              <tr>
                <th className="rounded-l-md px-4 py-3">
                  Order ID
                </th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Order type</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="rounded-r-md px-4 py-3">
                  Time
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#e7dfd4]">
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="transition-colors hover:bg-[#faf6ee]/50"
                >
                  <td
                    title={order.id}
                    className="whitespace-nowrap px-4 py-4 font-medium"
                  >
                    #{order.id.slice(0, 8).toUpperCase()}
                  </td>

                  <td className="px-4 py-4">
                    {order.customer_name || "Walk-in"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4">
                    {order.order_type === "dine_in"
                      ? order.table_number !== null
                        ? `Table ${order.table_number}`
                        : "Dine-in"
                      : "Takeaway"}
                  </td>

                  <td className="px-4 py-4">
                    {order.order_source === "pos"
                      ? "POS"
                      : "Online"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 font-medium tabular-nums">
                    NPR{" "}
                    {Number(order.total).toLocaleString("en-NP", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          statusColors[order.status] ??
                          "bg-stone-400"
                        }`}
                      />

                      <span className="capitalize text-stone-600">
                        {order.status}
                      </span>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-xs text-stone-500">
                    {new Intl.DateTimeFormat("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                      timeZone: "Asia/Kathmandu",
                    }).format(order.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}