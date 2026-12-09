import "server-only";
import { db } from "@/lib/db";
export type AnalyticsPeriod = "today" | "week" | "month" | "year";

const periodUnits: Record<AnalyticsPeriod, string> = {
  today: "day",
  week: "week",
  month: "month",
  year: "year",
};

const activitySettings = {
  today: {
    unit: "hour",
    step: "1 hour",
    format: "HH24:MI",
  },
  week: {
    unit: "day",
    step: "1 day",
    format: "Dy",
  },
  month: {
    unit: "day",
    step: "1 day",
    format: "DD",
  },
  year: {
    unit: "month",
    step: "1 month",
    format: "Mon",
  },
} as const;

export async function getCafeOverview(
  cafeId: string,
  userId: string,
  period: AnalyticsPeriod = "today",
) {
  const result = await db.query<{
    total_orders: number;
    completed_orders: number;
    active_orders: number;
    completed_order_value: string;
    average_order_value: string;
  }>(
    `WITH period_range AS (
       SELECT
         date_trunc(
           $3::text,
           NOW() AT TIME ZONE 'Asia/Kathmandu'
         ) AT TIME ZONE 'Asia/Kathmandu' AS start_at,

         NOW() AS end_at
     )

     SELECT
       COUNT(*) FILTER (
         WHERE orders.created_at >= period_range.start_at
           AND orders.created_at <= period_range.end_at
       )::int AS total_orders,

       COUNT(*) FILTER (
         WHERE orders.status = 'completed'
           AND orders.created_at >= period_range.start_at
           AND orders.created_at <= period_range.end_at
       )::int AS completed_orders,

       COUNT(*) FILTER (
         WHERE orders.status IN (
           'pending', 'accepted', 'preparing', 'ready'
         )
       )::int AS active_orders,

       COALESCE(
         SUM(orders.total) FILTER (
           WHERE orders.status = 'completed'
             AND orders.created_at >= period_range.start_at
             AND orders.created_at <= period_range.end_at
         ), 0
       ) AS completed_order_value,

       COALESCE(
         AVG(orders.total) FILTER (
           WHERE orders.status = 'completed'
             AND orders.created_at >= period_range.start_at
             AND orders.created_at <= period_range.end_at
         ), 0
       ) AS average_order_value

     FROM cafe_order AS orders
     CROSS JOIN period_range

     WHERE orders.cafe_id::text = $1
       AND EXISTS (
         SELECT 1
         FROM cafe_member
         WHERE cafe_member.cafe_id = orders.cafe_id
           AND cafe_member.user_id = $2
           AND cafe_member.role = 'owner'
       )`,
    [cafeId, userId, periodUnits[period]],
  );

  return result.rows[0];
}

export async function getStaffOverview(cafeId: string, userId: string) {
  const result = await db.query<{
    total_orders: number;
    pending_orders: number;
    preparing_orders: number;
    ready_orders: number;
  }>(
    `SELECT
       COUNT(*) FILTER (
         WHERE orders.created_at >=
           date_trunc('day', NOW() AT TIME ZONE 'Asia/Kathmandu')
           AT TIME ZONE 'Asia/Kathmandu'
       )::int AS total_orders,

       COUNT(*) FILTER (
         WHERE orders.status = 'pending'
       )::int AS pending_orders,

       COUNT(*) FILTER (
         WHERE orders.status = 'preparing'
       )::int AS preparing_orders,

       COUNT(*) FILTER (
         WHERE orders.status = 'ready'
       )::int AS ready_orders

     FROM cafe_order AS orders
     WHERE orders.cafe_id::text = $1
       AND EXISTS (
         SELECT 1
         FROM cafe_member
         WHERE cafe_member.cafe_id = orders.cafe_id
           AND cafe_member.user_id = $2
           AND cafe_member.role = 'staff'
       )`,
    [cafeId, userId],
  );

  return result.rows[0];
}

export async function getOrderActivity(
  cafeId: string,
  userId: string,
  period: AnalyticsPeriod = "week",
) {
  const settings = activitySettings[period];

  const result = await db.query<{
    date: string;
    day: string;
    total_orders: number;
  }>(
    `WITH period_range AS (
       SELECT
         date_trunc(
           $3::text,
           NOW() AT TIME ZONE 'Asia/Kathmandu'
         ) AS start_at,

         NOW() AT TIME ZONE 'Asia/Kathmandu' AS end_at
     ),

     buckets AS (
       SELECT generate_series(
         start_at,
         date_trunc($4::text, end_at),
         $5::interval
       ) AS bucket
       FROM period_range
     )

     SELECT
       TO_CHAR(buckets.bucket, 'YYYY-MM-DD HH24:MI') AS date,
       TO_CHAR(buckets.bucket, $6::text) AS day,
       COUNT(orders.id)::int AS total_orders

     FROM buckets

     LEFT JOIN cafe_order AS orders
       ON orders.cafe_id::text = $1
       AND orders.created_at >=
         (buckets.bucket AT TIME ZONE 'Asia/Kathmandu')
       AND orders.created_at <
         (
           (buckets.bucket + $5::interval)
           AT TIME ZONE 'Asia/Kathmandu'
         )
       AND orders.created_at <= NOW()

     WHERE EXISTS (
       SELECT 1
       FROM cafe_member
       WHERE cafe_member.cafe_id::text = $1
         AND cafe_member.user_id = $2
         AND cafe_member.role = 'owner'
     )

     GROUP BY buckets.bucket
     ORDER BY buckets.bucket`,
    [
      cafeId,
      userId,
      periodUnits[period],
      settings.unit,
      settings.step,
      settings.format,
    ],
  );

  return result.rows;
}

export async function getTrendingItems(
  cafeId: string,
  userId: string,
  period: AnalyticsPeriod = "today",
) {
  const result = await db.query<{
    item_name: string;
    quantity_sold: number;
  }>(
    `SELECT
       items.item_name,
       SUM(items.quantity)::int AS quantity_sold

     FROM order_item AS items

     JOIN cafe_order AS orders
       ON orders.id = items.order_id

     WHERE orders.cafe_id::text = $1
       AND orders.status = 'completed'

       AND orders.created_at >= (
         date_trunc(
           $3::text,
           NOW() AT TIME ZONE 'Asia/Kathmandu'
         ) AT TIME ZONE 'Asia/Kathmandu'
       )

       AND orders.created_at <= NOW()

       AND EXISTS (
         SELECT 1
         FROM cafe_member
         WHERE cafe_member.cafe_id = orders.cafe_id
           AND cafe_member.user_id = $2
           AND cafe_member.role = 'owner'
       )

     GROUP BY items.item_name
     ORDER BY quantity_sold DESC, items.item_name ASC
     LIMIT 5`,
    [cafeId, userId, periodUnits[period]],
  );

  return result.rows;
}

export async function getRecentOrders(
  cafeId: string,
  userId: string,
  period: AnalyticsPeriod = "today",
) {
  const result = await db.query<{
    id: string;
    customer_name: string | null;
    order_type: string;
    order_source: string;
    table_number: number | null;
    total: string;
    status: string;
    created_at: Date;
  }>(
    `SELECT
       orders.id,
       orders.customer_name,
       orders.order_type,
       orders.order_source,
       tables.table_number,
       orders.total,
       orders.status,
       orders.created_at

     FROM cafe_order AS orders

     LEFT JOIN cafe_table AS tables
       ON tables.id = orders.table_id
       AND tables.cafe_id = orders.cafe_id

     WHERE orders.cafe_id::text = $1

       AND orders.created_at >= (
         date_trunc(
           $3::text,
           NOW() AT TIME ZONE 'Asia/Kathmandu'
         ) AT TIME ZONE 'Asia/Kathmandu'
       )

       AND orders.created_at <= NOW()

       AND EXISTS (
         SELECT 1
         FROM cafe_member
         WHERE cafe_member.cafe_id = orders.cafe_id
           AND cafe_member.user_id = $2
           AND cafe_member.role = 'owner'
       )

     ORDER BY orders.created_at DESC, orders.id DESC
     LIMIT 5`,
    [cafeId, userId, periodUnits[period]],
  );

  return result.rows;
}
