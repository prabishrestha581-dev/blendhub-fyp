import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import KitchenBoard from "./kitchen-board";

type Props = {
  params: Promise<{ cafeId: string }>;
};

type KitchenOrder = {
  id: string;
  status: string;
  order_source: string;
  order_type: string;
  table_number: number | null;
  created_at: Date;
};

type KitchenItem = {
  id: string;
  order_id: string;
  item_name: string;
  quantity: number;
};

export default function KitchenPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading kitchen orders...</p>}>
      <KitchenContent params={params} />
    </Suspense>
  );
}

async function KitchenContent({ params }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;

  const cafeResult = await db.query<{ name: string }>(
    `SELECT cafe.name
     FROM cafe
     JOIN cafe_member AS member ON member.cafe_id = cafe.id
     WHERE cafe.id::text = $1
       AND member.user_id = $2
       AND member.role IN ('owner', 'staff', 'kitchen')`,
    [cafeId, session.user.id],
  );

  const cafe = cafeResult.rows[0];
  if (!cafe) notFound();

  const ordersResult = await db.query<KitchenOrder>(
    `SELECT orders.id, orders.status,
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
     AND orders.status IN ('accepted', 'preparing', 'ready')
   ORDER BY
    CASE WHEN orders.status = 'ready' THEN 1 ELSE 0 END,
    orders.created_at ASC,
    orders.id ASC
   LIMIT 50`,
    [cafeId, session.user.id],
  );

  const orderIds = ordersResult.rows.map((order) => order.id);

  const itemsResult = await db.query<KitchenItem>(
    `SELECT item.id, item.order_id, item.item_name, item.quantity
     FROM order_item AS item
     JOIN cafe_order AS orders ON orders.id = item.order_id
     JOIN cafe_member AS member ON member.cafe_id = orders.cafe_id
     WHERE item.order_id = ANY($1::uuid[])
       AND orders.cafe_id::text = $2
       AND member.user_id = $3
       AND member.role IN ('owner', 'staff', 'kitchen')
     ORDER BY item.id`,
    [orderIds, cafeId, session.user.id],
  );

    return (
    <KitchenBoard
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