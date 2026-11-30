import { Suspense } from "react";
import Link from "next/link";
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
  }>(
    `SELECT item.id, item.name, item.category,
            item.price, item.is_available
     FROM menu_item AS item
     JOIN cafe_member AS member ON member.cafe_id = item.cafe_id
     WHERE item.cafe_id::text = $1
       AND member.user_id = $2
       AND member.role IN ('owner', 'staff')
     ORDER BY item.category, item.name, item.id`,
    [cafeId, session.user.id],
  );

  return (
    <main className="min-h-screen bg-[#faf6ee] p-6 text-[#2b1709]">
      <div className="mx-auto max-w-6xl">
        <Link
          href={`/dashboard/cafe/${cafeId}`}
          className="text-sm text-blue-700 hover:underline"
        >
          Back to café
        </Link>

        <h1 className="mt-4 text-2xl font-bold">POS — {cafe.name}</h1>
        <p className="mt-2 text-sm text-gray-600">
          Create walk-in orders. Payment recording will be added next.
        </p>

        <PosTerminal
          key={cafeId}
          cafeId={cafeId}
          items={menuResult.rows}
        />
      </div>
    </main>
  );
}