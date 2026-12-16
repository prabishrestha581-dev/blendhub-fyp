import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import PosTerminal from "./pos-terminal";

type Props = {
  params: Promise<{ cafeId: string }>;
};

export default function PosPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading POS...</p>}>
      <PosContent params={params} />
    </Suspense>
  );
}

async function PosContent({ params }: Props) {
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
       AND member.role IN ('owner', 'staff')`,
    [cafeId, session.user.id],
  );

  const cafe = cafeResult.rows[0];
  if (!cafe) notFound();

  const menuResult = await db.query<{
    id: string;
    name: string;
    category: string;
    price: string;
    is_available: boolean;
    image_url: string | null;
  }>(
    `SELECT item.id, item.name, item.category,
            item.price, item.is_available, item.image_url
     FROM menu_item AS item
     JOIN cafe_member AS member ON member.cafe_id = item.cafe_id
     WHERE item.cafe_id::text = $1
       AND member.user_id = $2
       AND member.role IN ('owner', 'staff')
     ORDER BY item.category, item.name, item.id`,
    [cafeId, session.user.id],
  );

  const tableResult = await db.query<{
    id: string;
    table_number: number;
  }>(
    `SELECT id, table_number
   FROM cafe_table
   WHERE cafe_id = $1
     AND is_active = true
   ORDER BY table_number`,
    [cafeId],
  );

  return (
    <div className="w-full text-[#2b1709]">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#a85520]">
          Point of sale
        </p>

        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">POS Terminal</h1>

        <p className="mt-2 text-sm text-stone-500">
          Create and manage walk-in orders for {cafe.name}.
        </p>
      </div>

      <PosTerminal
        key={`${cafeId}:${session.user.id}`}
        cafeId={cafeId}
        userId={session.user.id}
        items={menuResult.rows}
        tables={tableResult.rows}
        khaltiEnabled={process.env.KHALTI_ENABLED === "true"}
      />
    </div>
  );
}
