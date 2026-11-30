import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { UtensilsCrossed } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import AddMenuItemButton from "../add-menu-item-button";
import MenuItemEditor from "../menu-item-editor";
import AvailabilityButton from "../availability-button";
import DeleteMenuItemButton from "../delete-menu-item-button";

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
    <div className="space-y-8 text-[#2b1709]">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Menu Management
          </h1>

          <p className="mt-2 text-sm text-stone-500">
            Manage your menu, prices and availability.
          </p>
        </div>

        <AddMenuItemButton cafeId={cafeId} />
      </div>

      {/* Menu items */}
      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold">
            Your Menu
          </h2>

          <p className="text-sm text-stone-500">
            {items.length} {items.length === 1 ? "item" : "items"}
          </p>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#d8c9b9] bg-white px-6 py-16 text-center">
            <div className="mb-4 rounded-full bg-[#ede0cf] p-5">
              <UtensilsCrossed
                size={30}
                className="text-[#a85520]"
              />
            </div>

            <h3 className="text-lg font-semibold">
              Your menu is empty
            </h3>

            <p className="mb-5 mt-2 text-sm text-stone-500">
              Add your first menu item to get started.
            </p>

            <AddMenuItemButton cafeId={cafeId} />
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex min-w-0 flex-col rounded-2xl border border-[#e7dfd4] bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Item image */}
                <div className="relative aspect-[4/3] overflow-hidden rounded-t-2xl bg-[#ede0cf]">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      width={600}
                      height={450}
                      loading="lazy"
                      className={`h-full w-full object-cover ${
                        !item.is_available ? "opacity-60" : ""
                      }`}
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-[#a85520]">
                      <UtensilsCrossed size={32} />

                      <span className="text-xs text-stone-500">
                        No photo available
                      </span>
                    </div>
                  )}
                </div>

                {/* Item information */}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="break-all text-xs font-medium uppercase tracking-wider text-stone-500">
                      {item.category}
                    </span>

                    <span
                      className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                        item.is_available
                          ? "bg-green-50 text-green-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.is_available
                            ? "bg-green-600"
                            : "bg-red-500"
                        }`}
                      />

                      {item.is_available
                        ? "Available"
                        : "Unavailable"}
                    </span>
                  </div>

                  <h3 className="mt-3 break-words text-lg font-semibold">
                    {item.name}
                  </h3>

                  <p className="mb-4 mt-2 text-xl font-semibold text-[#a85520]">
                    NPR {Number(item.price).toFixed(2)}
                  </p>

                  {/* Card actions */}
                  <div className="mt-auto flex items-center gap-2 border-t border-[#e7dfd4] pt-4">
                    <div className="min-w-0 flex-1">
                      <MenuItemEditor
                        cafeId={cafeId}
                        item={{
                          id: item.id,
                          name: item.name,
                          category: item.category,
                          price: item.price,
                        }}
                      />
                    </div>

                    <AvailabilityButton
                      cafeId={cafeId}
                      itemId={item.id}
                      isAvailable={item.is_available}
                    />

                    <DeleteMenuItemButton
                      cafeId={cafeId}
                      itemId={item.id}
                      itemName={item.name}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}