import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  getCafeOverview,
  getStaffOverview,
  getOrderActivity,
  getTrendingItems,
  getRecentOrders,
} from "./analytics";
import TrendingItems from "./trending-items";
import OrderActivityChart from "./order-activity-chart";
import DateRangeFilter from "./date-range-filter";
import type { AnalyticsPeriod } from "./analytics";
import RecentOrders from "./recent-orders";

type Props = {
  params: Promise<{ cafeId: string }>;
  searchParams: Promise<{
    period?: string | string[];
  }>;
};

export default function CafePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading overview...</p>}>
      <CafeContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CafeContent({ params, searchParams }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;

  const { period: requestedPeriod } = await searchParams;

  const period: AnalyticsPeriod =
    requestedPeriod === "week" ||
    requestedPeriod === "month" ||
    requestedPeriod === "year"
      ? requestedPeriod
      : "today";

  const { rows } = await db.query<{
    name: string;
    role: string;
  }>(
    `SELECT cafe.name, cafe_member.role
     FROM cafe
     JOIN cafe_member ON cafe_member.cafe_id = cafe.id
     WHERE cafe.id::text = $1
       AND cafe_member.user_id = $2`,
    [cafeId, session.user.id],
  );

  const cafe = rows[0];

  if (!cafe) notFound();

  if (cafe.role === "kitchen") {
    redirect(`/dashboard/cafe/${cafeId}/kitchen`);
  }

  if (cafe.role !== "owner" && cafe.role !== "staff") {
    notFound();
  }

  const isOwner = cafe.role === "owner";

  const overview = isOwner
    ? await getCafeOverview(cafeId, session.user.id, period)
    : null;

  const staffOverview = !isOwner
    ? await getStaffOverview(cafeId, session.user.id)
    : null;

  const orderActivity = isOwner
    ? await getOrderActivity(cafeId, session.user.id, period)
    : [];

  const trendingItems = isOwner
    ? await getTrendingItems(cafeId, session.user.id, period)
    : [];

  const recentOrders = isOwner
    ? await getRecentOrders(cafeId, session.user.id, period)
    : [];

  const formatCurrency = (value: string | number) =>
    new Intl.NumberFormat("en-NP", {
      style: "currency",
      currency: "NPR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(value));

  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kathmandu",
  }).format(new Date());

  const statistics = overview
    ? [
        {
          label: "Completed order value",
          value: formatCurrency(overview.completed_order_value),
          description: "Completed orders in selected period",
        },
        {
          label: "Total orders",
          value: overview.total_orders,
          description: "Orders placed in selected period",
        },
        {
          label: "Active orders",
          value: overview.active_orders,
          description: "Currently in progress",
        },
        {
          label: "Average order value",
          value: formatCurrency(overview.average_order_value),
          description: "Completed orders in selected period",
        },
      ]
    : [
        {
          label: "Today's orders",
          value: staffOverview?.total_orders ?? 0,
          description: "Orders placed today",
        },
        {
          label: "Pending orders",
          value: staffOverview?.pending_orders ?? 0,
          description: "Awaiting acceptance",
        },
        {
          label: "Preparing orders",
          value: staffOverview?.preparing_orders ?? 0,
          description: "Currently in preparation",
        },
        {
          label: "Ready orders",
          value: staffOverview?.ready_orders ?? 0,
          description: "Ready for collection",
        },
      ];

  return (
    <div className="w-full text-[#2b1709]">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">{today}</p>

          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Overview</h1>

          <p className="mt-1 text-sm text-stone-500">
            Here&apos;s what&apos;s happening at {cafe.name}.
          </p>
        </div>

        {isOwner && <DateRangeFilter />}
      </div>

      {/* Summary statistics */}
      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((stat) => (
          <article
            key={stat.label}
            className="min-w-0 rounded-xl border border-[#e7dfd4] bg-white p-5"
          >
            <p className="text-sm font-medium text-stone-500">{stat.label}</p>

            <p className="mt-3 break-words text-2xl font-semibold tracking-tight tabular-nums">
              {stat.value}
            </p>

            <p className="mt-2 text-xs text-stone-500">{stat.description}</p>
          </article>
        ))}
      </section>
      {isOwner && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
            <OrderActivityChart data={orderActivity} period={period} />

            <TrendingItems items={trendingItems} />
          </div>

          <div className="mt-6">
            <RecentOrders orders={recentOrders} />
          </div>
        </>
      )}
    </div>
  );
}
