import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import TableForm from "./table-form";
import TableStatusButton from "./table-status-button";
import TableQRButton from "./table-qr-button";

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
    <div className="w-full text-[#2b1709]">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">Tables</h1>

        <p className="mt-1 text-sm text-stone-500">
          Manage dining tables for {cafe.name}.
        </p>
      </div>

      {/* Add table form */}
      <TableForm cafeId={cafeId} />

      {/* Table list */}
      <section className="mt-8">
        <div className="flex items-center justify-between border-b border-[#e7dfd4] pb-3">
          <h2 className="text-lg font-medium">Your tables</h2>

          <span className="text-sm text-stone-500">
            {tablesResult.rows.length} tables
          </span>
        </div>

        {tablesResult.rows.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-[#ded4c7] py-12 text-center">
            <p className="text-sm text-stone-500">No tables added yet.</p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-4">
            {tablesResult.rows.map((table) => (
              <article
                key={table.id}
                className="min-w-0 rounded-lg border border-[#e7dfd4] bg-white p-4"
              >
                <h3 className="text-lg font-semibold">
                  Table {table.table_number}
                </h3>

                <div className="mt-2 flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      table.is_active ? "bg-green-600" : "bg-stone-400"
                    }`}
                  />

                  <span className="text-sm text-stone-500">
                    {table.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                {table.is_active && (
                  <TableQRButton
                    cafeId={cafeId}
                    tableId={table.id}
                    tableNumber={table.table_number}
                  />
                )}

                <TableStatusButton
                  cafeId={cafeId}
                  tableId={table.id}
                  tableNumber={table.table_number}
                  isActive={table.is_active}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
