import { Suspense } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Armchair, ShoppingBag } from "lucide-react";
import MenuWithCart from "./menu-with-cart";

type Props = {
  params: Promise<{ cafeId: string }>;
  searchParams: Promise<{
    table?: string | string[];
  }>;
};

export default function PublicMenuPage({
  params,
  searchParams,
}: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading menu...</p>}>
      <PublicMenuContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}

async function PublicMenuContent({
  params,
  searchParams,
}: Props) {
  const { cafeId } = await params;
  const { table: tableId } = await searchParams;
  const khaltiEnabled = process.env.KHALTI_ENABLED === "true";

  const cafeResult = await db.query<{ name: string }>(
    `SELECT name FROM cafe WHERE id::text = $1`,
    [cafeId],
  );

  const cafe = cafeResult.rows[0];
  if (!cafe) notFound();

  let selectedTable: {
    id: string;
    table_number: number;
  } | null = null;

  if (tableId !== undefined) {
    if (typeof tableId !== "string") {
      notFound();
    }

    const tableResult = await db.query<{
      id: string;
      table_number: number;
    }>(
      `SELECT id, table_number
       FROM cafe_table
       WHERE id::text = $1
         AND cafe_id::text = $2
         AND is_active = true`,
      [tableId, cafeId],
    );

    selectedTable = tableResult.rows[0] ?? null;

    if (!selectedTable) notFound();
  }

  const menuResult = await db.query<{
    id: string;
    name: string;
    category: string;
    price: string;
    is_available: boolean;
    image_url: string | null;
  }>(
    `SELECT id, name, category, price, is_available, image_url
     FROM menu_item
     WHERE cafe_id::text = $1
     ORDER BY category, name, id`,
    [cafeId],
  );

    return (
    <main className="min-h-dvh bg-[#faf6ee] text-[#2b1709]">
      {/* Navigation bar */}
      <header className="border-b border-[#e7dfd4] bg-[#faf6ee]">
        <div className="flex w-full items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/">
            <Image
              src="/blendhub-logo.svg"
              alt="BlendHub"
              width={160}
              height={40}
              className="h-auto w-36 sm:w-44"
              priority
            />
          </Link>

          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-medium text-[#a85520] transition hover:text-[#8d4a11]"
          >
            <ArrowLeft size={17} />
            <span className="hidden sm:inline">
              Explore cafés
            </span>
            <span className="sm:hidden">Cafés</span>
          </Link>
        </div>
      </header>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Cafe introduction */}
        <section className="relative overflow-hidden rounded-2xl border border-[#e0cbb3] bg-[#ede0cf] px-6 py-8 sm:px-10 sm:py-12">
          {/* Decorative circles */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#dda96f]/20"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 right-20 h-64 w-64 rounded-full bg-[#dda96f]/20"
          />

          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a85520]">
              Welcome to
            </p>

            <h1 className="mt-3 break-words text-3xl font-bold tracking-tight sm:text-5xl">
              {cafe.name}
            </h1>

            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#2b1709]/70 sm:text-base">
              Explore our menu and order your favourite
              food and drinks.
            </p>

            <div className="mt-6">
              {selectedTable ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#8d4a11]">
                  <Armchair size={17} />
                  Dine-in · Table {selectedTable.table_number}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#8d4a11]">
                  <ShoppingBag size={17} />
                  Pickup order
                </span>
              )}
            </div>
          </div>
        </section>

        <MenuWithCart
          key={`${cafeId}:${selectedTable?.id ?? "pickup"}`}
          cafeId={cafeId}
          items={menuResult.rows}
          table={selectedTable}
          khaltiEnabled={khaltiEnabled}
        />
      </div>
    </main>
  );
}

