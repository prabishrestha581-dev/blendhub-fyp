type TrendingItem = {
  item_name: string;
  quantity_sold: number;
};

type Props = {
  items: TrendingItem[];
};

export default function TrendingItems({ items }: Props) {
  const maxQuantity = Math.max(
    1,
    ...items.map((item) => item.quantity_sold),
  );

  return (
    <section className="min-w-0 rounded-xl border border-[#e7dfd4] bg-white p-5">
      <h2 className="text-lg font-semibold">
        Trending items
      </h2>

      <p className="mt-1 text-sm text-stone-500">
        Best-selling items by quantity
      </p>

      {items.length === 0 ? (
        <div className="flex min-h-48 items-center justify-center">
          <p className="text-center text-sm text-stone-500">
            No completed orders during this period.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {items.map((item, index) => (
            <div key={item.item_name}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 text-xs text-stone-400">
                    {index + 1}.
                  </span>

                  <span className="break-words text-sm font-medium">
                    {item.item_name}
                  </span>
                </div>

                <span className="shrink-0 text-sm tabular-nums text-stone-500">
                  {item.quantity_sold} sold
                </span>
              </div>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f3ede5]">
                <div
                  className="h-full rounded-full bg-[#b77942]"
                  style={{
                    width: `${
                      (item.quantity_sold / maxQuantity) * 100
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}