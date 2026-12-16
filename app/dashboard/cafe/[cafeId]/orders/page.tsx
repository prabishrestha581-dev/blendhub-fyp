import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import OrdersBoard from "./orders-board";
import {
  buildOrdersQuery,
  ORDER_PAGE_SIZE,
  parseOrderFilters,
} from "./order-query";

type Props = {
  params: Promise<{ cafeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Order = {
  id: string;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  total: string;
  order_source: string;
  order_type: string;
  table_number: number | null;
  created_at: Date;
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

export default function OrdersPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading orders...</p>}>
      <OrdersContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersContent({ params, searchParams }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;
  const filters = parseOrderFilters(await searchParams);

  const cafeResult = await db.query<{ name: string }>(
    `SELECT cafe.name
     FROM cafe
     JOIN cafe_member ON cafe_member.cafe_id = cafe.id
     WHERE cafe.id::text = $1 
      AND cafe_member.user_id = $2 
      AND cafe_member.role IN ('owner', 'staff')`,
    [cafeId, session.user.id],
  );

  const cafe = cafeResult.rows[0];
  if (!cafe) notFound();

  const ordersResult = await db.query<Order>(
    buildOrdersQuery(cafeId, session.user.id, filters),
  );
  const hasNextPage = ordersResult.rows.length > ORDER_PAGE_SIZE;
  const orders = ordersResult.rows.slice(0, ORDER_PAGE_SIZE);
  const orderIds = orders.map((order) => order.id);

  const itemsResult = await db.query<OrderItem>(
    `SELECT item.id, item.order_id, item.item_name,
          item.unit_price, item.quantity
   FROM order_item AS item
   JOIN cafe_order AS orders ON orders.id = item.order_id
   JOIN cafe_member AS member ON member.cafe_id = orders.cafe_id
   WHERE item.order_id = ANY($1::uuid[])
     AND orders.cafe_id::text = $2
     AND member.user_id = $3
     AND member.role IN ('owner', 'staff')
   ORDER BY item.id`,
    [orderIds, cafeId, session.user.id],
  );

  return (
    <OrdersBoard
      key={`${cafeId}:${filters.status}:${filters.query}:${filters.page}`}
      cafeId={cafeId}
      filters={filters}
      hasNextPage={hasNextPage}
      orders={orders.map((order) => ({
        ...order,
        created_at: order.created_at.toISOString(),
      }))}
      items={itemsResult.rows}
    />
  );
}
