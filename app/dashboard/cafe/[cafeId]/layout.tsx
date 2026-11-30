import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import DashboardShell from "./dashboard-shell";

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ cafeId: string }>;
};

type CafeWorkspace = {
  id: string;
  name: string;
  role: "owner" | "staff" | "kitchen";
};

export default function CafeLayout({
  children,
  params,
}: LayoutProps) {
  return (
    <Suspense
      fallback={<p className="p-6">Loading workspace...</p>}
    >
      <CafeLayoutContent params={params}>
        {children}
      </CafeLayoutContent>
    </Suspense>
  );
}

async function CafeLayoutContent({
  children,
  params,
}: LayoutProps) {
  const { cafeId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/auth/login");
  }

  const result = await db.query<CafeWorkspace>(
    `SELECT cafe.id, cafe.name, cafe_member.role
     FROM cafe
     JOIN cafe_member
       ON cafe.id = cafe_member.cafe_id
     WHERE cafe.id::text = $1
       AND cafe_member.user_id = $2`,
    [cafeId, session.user.id],
  );

  const cafe = result.rows[0];

  if (!cafe) {
    notFound();
  }

  return (
    <DashboardShell
      cafeId={cafe.id}
      cafeName={cafe.name}
      role={cafe.role}
    >
      {children}
    </DashboardShell>
  );
}