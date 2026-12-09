"use client";

import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";

const periods = [
  { label: "Today", value: "today" },
  { label: "Week", value: "week" },
  { label: "Month", value: "month" },
  { label: "Year", value: "year" },
] as const;

export default function DateRangeFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentPeriod = searchParams.get("period");

  const selectedPeriod = periods.some(
    (period) => period.value === currentPeriod,
  )
    ? currentPeriod
    : "today";

  function changePeriod(period: string) {
    const params = new URLSearchParams(
      searchParams.toString(),
    );

    params.set("period", period);

    router.replace(`${pathname}?${params.toString()}`, {
      scroll: false,
    });
  }

  return (
    <div
      role="group"
      aria-label="Analytics date range"
      className="inline-flex overflow-hidden rounded-lg border border-[#e7dfd4] bg-white"
    >
      {periods.map((period) => (
        <button
          key={period.value}
          type="button"
          onClick={() => changePeriod(period.value)}
          aria-pressed={selectedPeriod === period.value}
          className={`cursor-pointer border-r border-[#e7dfd4] px-4 py-2.5 text-sm font-medium transition-colors last:border-r-0 sm:px-5 ${
            selectedPeriod === period.value
              ? "bg-[#a85520] text-white"
              : "text-[#a85520] hover:bg-[#faf6ee]"
          }`}
        >
          {period.label}
        </button>
      ))}
    </div>
  );
}