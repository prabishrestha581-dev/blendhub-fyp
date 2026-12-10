import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import KitchenBoard from "./kitchen-board";
import { buildKitchenOrdersQuery, kitchenStatuses, KITCHEN_PAGE_SIZE, parseKitchenPages } from "./kitchen-query";

type Props = {
  params: Promise<{ cafeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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

export default function KitchenPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading kitchen orders...</p>}>
      <KitchenContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function KitchenContent({ params, searchParams }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;
  const pages = parseKitchenPages(await searchParams);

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

  // Each status gets its own limit and overflow row, so one queue cannot hide another.
  const results = await Promise.all(kitchenStatuses.map((status) =>
    db.query<KitchenOrder>(buildKitchenOrdersQuery(cafeId, session.user.id, status, pages[status])),
  ));
  const hasNextPage = {
    accepted: results[0].rows.length > KITCHEN_PAGE_SIZE,
    preparing: results[1].rows.length > KITCHEN_PAGE_SIZE,
    ready: results[2].rows.length > KITCHEN_PAGE_SIZE,
  };
  const orders = results.flatMap((result) => result.rows.slice(0, KITCHEN_PAGE_SIZE));
  const orderIds = orders.map((order) => order.id);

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
      pages={pages}
      hasNextPage={hasNextPage}
      orders={orders.map((order) => ({
        ...order,
        created_at: order.created_at.toISOString(),
      }))}
      items={itemsResult.rows}
    />
  );
}