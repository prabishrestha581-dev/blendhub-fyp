import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import TableForm from "./table-form";

type Props = {
  params: Promise<{ cafeId: string }>;
};

export default function TablesPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-6">Loading tables...</p>}>
      <TablesContent params={params} />
    </Suspense>
  );
}

async function TablesContent({ params }: Props) {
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
       AND cafe_member.role = 'owner'`,
    [cafeId, session.user.id],
  );

  const cafe = cafeResult.rows[0];

  if (!cafe) notFound();

  const tablesResult = await db.query<{
    id: string;
    table_number: number;
    is_active: boolean;
  }>(
    `SELECT tables.id, tables.table_number, tables.is_active
     FROM cafe_table AS tables
     JOIN cafe_member AS member ON member.cafe_id = tables.cafe_id
     WHERE tables.cafe_id::text = $1
       AND member.user_id = $2
       AND member.role = 'owner'
     ORDER BY tables.table_number`,
    [cafeId, session.user.id],
  );

  return (
    <main className="mx-auto max-w-4xl p-6">
      <Link
        href={`/dashboard/cafe/${cafeId}`}
        className="text-sm text-blue-700 hover:underline"
      >
        Back to café
      </Link>

      <h1 className="mt-4 text-2xl font-semibold">
        Tables — {cafe.name}
      </h1>

      <p className="mt-2 text-sm text-gray-600">
        Add the tables customers will order from.
      </p>

      <TableForm cafeId={cafeId} />

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Your tables</h2>

        {tablesResult.rows.length === 0 ? (
          <p className="mt-3 text-gray-600">No tables added yet.</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tablesResult.rows.map((table) => (
              <article
                key={table.id}
                className="rounded-xl border border-gray-200 p-5"
              >
                <h3 className="text-lg font-semibold">
                  Table {table.table_number}
                </h3>

                <p className="mt-2 text-sm text-gray-600">
                  {table.is_active ? "Active" : "Inactive"}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}