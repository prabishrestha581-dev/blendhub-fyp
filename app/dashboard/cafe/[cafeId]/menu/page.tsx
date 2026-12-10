import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { UtensilsCrossed } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import AddMenuItemButton from "../add-menu-item-button";
import MenuBoard from "./menu-board";

type Props = {
  params: Promise<{ cafeId: string }>;
};

type MenuItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  is_available: boolean;
  image_url: string | null;
};

export default function MenuPage({ params }: Props) {
  return (
    <Suspense fallback={<p>Loading menu...</p>}>
      <MenuContent params={params} />
    </Suspense>
  );
}

async function MenuContent({ params }: Props) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/auth/login");

  const { cafeId } = await params;

  const { rows } = await db.query<{ name: string }>(
    `SELECT cafe.name
     FROM cafe
     JOIN cafe_member ON cafe_member.cafe_id = cafe.id
     WHERE cafe.id::text = $1
       AND cafe_member.user_id = $2
       AND cafe_member.role = 'owner'`,
    [cafeId, session.user.id],
  );

  const cafe = rows[0];

  if (!cafe) notFound();

  const menuResult = await db.query<MenuItem>(
    `SELECT id, name, category, price, is_available, image_url
     FROM menu_item
     WHERE cafe_id::text = $1
     ORDER BY created_at, id`,
    [cafeId],
  );

  const items = menuResult.rows;

    return (
    <div className="w-full space-y-6 text-[#2b1709]">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">
            Menu Management
          </h1>

          <p className="mt-1 text-sm text-stone-500">
            Manage your menu, prices and availability.
          </p>
        </div>

        <AddMenuItemButton cafeId={cafeId} />
      </div>

      {/* Menu content */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-[#d8c9b9] bg-white px-6 py-16 text-center">
          <div className="mb-4 rounded-full bg-[#ede0cf] p-5">
            <UtensilsCrossed
              size={30}
              className="text-[#a85520]"
            />
          </div>

          <h2 className="text-lg font-semibold">
            Your menu is empty
          </h2>

          <p className="mt-2 text-sm text-stone-500">
            Add your first menu item to get started.
          </p>
        </div>
      ) : (
        <MenuBoard
          key={cafeId}
          cafeId={cafeId}
          items={items}
        />
      )}
    </div>
  );
}