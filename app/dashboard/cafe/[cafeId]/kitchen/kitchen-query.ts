export const KITCHEN_PAGE_SIZE = 50;
export const kitchenStatuses = ["accepted", "preparing", "ready"] as const;
export type KitchenStatus = (typeof kitchenStatuses)[number];
export type KitchenPages = Record<KitchenStatus, number>;

export function parseKitchenPages(params: Record<string, string | string[] | undefined>): KitchenPages {
  function pageFor(status: KitchenStatus) {
    const raw = params[`${status}Page`];
    const page = typeof raw === "string" && /^[1-9]\d*$/.test(raw) ? Number(raw) : 1;
    return Number.isSafeInteger(page) && page <= Math.floor(Number.MAX_SAFE_INTEGER / KITCHEN_PAGE_SIZE)
      ? page : 1;
  }
  return { accepted: pageFor("accepted"), preparing: pageFor("preparing"), ready: pageFor("ready") };
}

export function kitchenPageHref(cafeId: string, pages: KitchenPages, status: KitchenStatus, page: number) {
  const next = { ...pages, [status]: page };
  const params = new URLSearchParams();
  for (const value of kitchenStatuses) {
    if (next[value] > 1) params.set(`${value}Page`, String(next[value]));
  }
  const query = params.toString();
  return `/dashboard/cafe/${encodeURIComponent(cafeId)}/kitchen${query ? `?${query}` : ""}`;
}

export function buildKitchenOrdersQuery(cafeId: string, userId: string, status: KitchenStatus, page: number) {
  return {
    text: `SELECT orders.id, orders.status,
       orders.order_source, orders.order_type,
       orders.created_at, dining_table.table_number
     FROM cafe_order AS orders
     JOIN cafe_member AS member ON member.cafe_id = orders.cafe_id
     LEFT JOIN cafe_table AS dining_table
       ON dining_table.id = orders.table_id
      AND dining_table.cafe_id = orders.cafe_id
     WHERE orders.cafe_id::text = $1
       AND member.user_id = $2
       AND member.role IN ('owner', 'staff', 'kitchen')
       AND orders.status = $3
     ORDER BY orders.created_at ASC, orders.id ASC
     LIMIT $4 OFFSET $5`,
    values: [cafeId, userId, status, KITCHEN_PAGE_SIZE + 1, (page - 1) * KITCHEN_PAGE_SIZE],
  };
}
