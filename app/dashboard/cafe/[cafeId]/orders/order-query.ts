export const ORDER_PAGE_SIZE = 50;

export const orderFilters = [
  "active",
  "all",
  "pending",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "cancelled",
] as const;
export type OrderFilter = (typeof orderFilters)[number];
export type OrderListFilters = {
  status: OrderFilter;
  query: string;
  page: number;
};

export function parseOrderFilters(
  params: Record<string, string | string[] | undefined>,
): OrderListFilters {
  const status =
    orderFilters.find((value) => value === params.status) ?? "active";
  const requestedPage =
    typeof params.page === "string" && /^[1-9]\d*$/.test(params.page)
      ? Number(params.page)
      : 1;
  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / ORDER_PAGE_SIZE)
      ? requestedPage
      : 1;
  return {
    status,
    query: typeof params.q === "string" ? params.q.trim().slice(0, 200) : "",
    page,
  };
}

export function orderListHref(cafeId: string, filters: OrderListFilters) {
  const params = new URLSearchParams({ status: filters.status });
  if (filters.query) params.set("q", filters.query);
  if (filters.page > 1) params.set("page", String(filters.page));
  return `/dashboard/cafe/${encodeURIComponent(cafeId)}/orders?${params}`;
}

export function buildOrdersQuery(
  cafeId: string,
  userId: string,
  filters: OrderListFilters,
) {
  return {
    text: `SELECT orders.id, orders.customer_name, orders.customer_phone,
       orders.status, orders.total, orders.order_source, orders.order_type,
      orders.created_at, dining_table.table_number,
      order_payment.payment_method,
      order_payment.payment_status
     FROM cafe_order AS orders
JOIN cafe_member AS member ON member.cafe_id = orders.cafe_id
LEFT JOIN cafe_table AS dining_table
  ON dining_table.id = orders.table_id
  AND dining_table.cafe_id = orders.cafe_id
LEFT JOIN LATERAL (
      SELECT p.payment_method, p.payment_status
      FROM payment AS p
      WHERE p.order_id = orders.id
      ORDER BY
        CASE WHEN p.payment_status = 'paid' THEN 0 ELSE 1 END,
        p.created_at DESC,
        p.id DESC
      LIMIT 1
    ) AS order_payment ON true
     WHERE orders.cafe_id::text = $1
       AND member.user_id = $2
       AND member.role IN ('owner', 'staff')
       AND orders.status <> 'awaiting_payment'
       AND (
        NOT EXISTS (
          SELECT 1
          FROM payment AS p
          WHERE p.order_id = orders.id
            AND p.payment_method = 'khalti'
        )
        OR EXISTS (
          SELECT 1
          FROM payment AS p
          WHERE p.order_id = orders.id
            AND p.payment_method = 'khalti'
            AND p.payment_status = 'paid'
            AND p.amount = orders.total
        )
      )
       AND (
         $3 = 'all'
         OR ($3 = 'active' AND orders.status IN ('pending', 'accepted', 'preparing', 'ready'))
         OR orders.status = $3
       )
       AND STRPOS(LOWER(CONCAT_WS(' ',
         orders.id::text,
         COALESCE(orders.customer_name, 'Walk-in customer'),
         orders.customer_phone,
         CASE WHEN orders.order_type = 'dine_in'
           THEN COALESCE('Table ' || dining_table.table_number::text, 'Dine-in')
           WHEN orders.order_type = 'takeaway' THEN 'Takeaway' ELSE 'Pickup' END,
         CASE WHEN orders.order_source = 'pos' THEN 'Counter order' ELSE 'Online order' END
       )), LOWER($4)) > 0
     ORDER BY
       CASE WHEN $3 = 'active' THEN orders.created_at END ASC,
       orders.created_at DESC, orders.id DESC
     LIMIT $5 OFFSET $6`,
    values: [
      cafeId,
      userId,
      filters.status,
      filters.query,
      ORDER_PAGE_SIZE + 1,
      (filters.page - 1) * ORDER_PAGE_SIZE,
    ],
  };
}
