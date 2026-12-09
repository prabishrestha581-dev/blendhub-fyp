import type { AnalyticsPeriod } from "./analytics";

type OrderActivity = {
  date: string;
  day: string;
  total_orders: number;
};

type Props = {
  data: OrderActivity[];
  period?: AnalyticsPeriod;
};

const descriptions: Record<AnalyticsPeriod, string> = {
  today: "Orders received by hour",
  week: "Orders received this week",
  month: "Orders received this month",
  year: "Orders received by month",
};

export default function OrderActivityChart({ data, period = "week" }: Props) {
  const maxOrders = Math.max(4, ...data.map((item) => item.total_orders));

  const maxValue = Math.ceil(maxOrders / 4) * 4;

  const totalOrders = data.reduce((sum, item) => sum + item.total_orders, 0);

  const gridColumns = `repeat(${Math.max(data.length, 1)}, minmax(0, 1fr))`;

  return (
    <section className="min-w-0 rounded-xl border border-[#e7dfd4] bg-white p-5">
      {/* Chart heading */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Order activity</h2>

          <p className="mt-1 text-sm text-stone-500">{descriptions[period]}</p>
        </div>

        <div className="text-right">
          <p className="text-xl font-semibold tabular-nums">
            {totalOrders.toLocaleString()}
          </p>

          <p className="text-xs text-stone-500">Total orders</p>
        </div>
      </div>

      {/* Chart */}
      <div className="mt-8 flex gap-3">
        {/* Y-axis */}
        <div className="mt-6 flex h-56 shrink-0 flex-col justify-between text-xs leading-none text-stone-500">
          {[4, 3, 2, 1, 0].map((step) => (
            <span key={step} className="-translate-y-1/2">
              {(maxValue / 4) * step}
            </span>
          ))}
        </div>

        {/* Scrollable chart area */}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div
            className="pt-6"
            style={{
              minWidth: data.length * 24,
            }}
          >
            <div className="relative h-56">
              {/* Horizontal grid lines */}
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                {[0, 1, 2, 3, 4].map((line) => (
                  <div
                    key={line}
                    className="border-t border-dashed border-[#e7dfd4]"
                  />
                ))}
              </div>

              {/* Dynamic bars */}
              <div
                className="relative grid h-full items-end gap-1.5 sm:gap-2"
                style={{
                  gridTemplateColumns: gridColumns,
                }}
              >
                {data.map((item, index) => (
                  <div
                    key={item.date}
                    className="group flex h-full min-w-0 items-end justify-center"
                  >
                    <div
                      tabIndex={0}
                      role="img"
                      title={`${item.date}: ${item.total_orders} orders`}
                      aria-label={`${item.date}: ${item.total_orders} orders`}
                      className={`relative w-full max-w-12 rounded-t-md transition-colors ${
                        index === data.length - 1
                          ? "bg-[#a85520]"
                          : "bg-[#dcb58e] hover:bg-[#a85520]"
                      }`}
                      style={{
                        height: `${(item.total_orders / maxValue) * 100}%`,
                      }}
                    >
                      <span
                        className={`absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-medium tabular-nums ${
                          data.length > 12
                            ? "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                            : ""
                        }`}
                      >
                        {item.total_orders}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* X-axis */}
            <div
              className="mt-3 grid gap-1.5 pb-2 sm:gap-2"
              style={{
                gridTemplateColumns: gridColumns,
              }}
            >
              {data.map((item, index) => (
                <span
                  key={item.date}
                  className="whitespace-nowrap text-center text-[10px] text-stone-500"
                >
                  {period === "today"
                    ? index % 2 === 0
                      ? item.day
                      : ""
                    : period === "month" && data.length > 15
                      ? index % 3 === 0
                        ? item.day
                        : ""
                      : item.day}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {totalOrders === 0 && (
        <p className="mt-4 text-center text-sm text-stone-500">
          No orders received during this period.
        </p>
      )}
    </section>
  );
}
