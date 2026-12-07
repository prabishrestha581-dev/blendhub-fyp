import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import OrdersBoard from "./orders-board";

type Props = {
  params: Promise<{ cafeId: string }>;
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
};

type OrderItem = {
  id: string;
  order_id: string;
  item_name: string;
  unit_price: string;
  quantity: number;
};

export default function OrdersPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading orders...</p>}>
      <OrdersContent params={params} />
    </Suspense>
  );
}

async function OrdersContent({ params }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;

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
    `SELECT orders.id, orders.customer_name, orders.customer_phone,
       orders.status, orders.total,
       orders.order_source, orders.order_type,
       orders.created_at, dining_table.table_number
   FROM cafe_order AS orders
   JOIN cafe_member AS member ON member.cafe_id = orders.cafe_id
   LEFT JOIN cafe_table AS dining_table
     ON dining_table.id = orders.table_id
    AND dining_table.cafe_id = orders.cafe_id
   WHERE orders.cafe_id::text = $1
     AND member.user_id = $2
     AND member.role IN ('owner', 'staff')
   ORDER BY orders.created_at DESC, orders.id DESC
   LIMIT 50`,
    [cafeId, session.user.id],
  );

  const orderIds = ordersResult.rows.map((order) => order.id);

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
      key={cafeId}
      cafeId={cafeId}
      orders={ordersResult.rows.map((order) => ({
        ...order,
        created_at: order.created_at.toISOString(),
      }))}
      items={itemsResult.rows}
    />
  );
}