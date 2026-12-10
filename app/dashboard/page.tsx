import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import LogoutButton from "./logout-button";
import { db } from "@/lib/db";
import Link from "next/link";
import LinkGoogleButton from "./link-google-button";
import { Store, Plus, ArrowUpRight } from "lucide-react";
import Image from "next/image";

export default function DashboardPage() {
  return (
    <Suspense fallback={<p>Loading dashboard...</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/auth/login");
  }

  const result = await db.query<{
    id: string;
    name: string;
    role: string;
  }>(
    `SELECT cafe.id, cafe.name, cafe_member.role
   FROM cafe
   JOIN cafe_member ON cafe_member.cafe_id = cafe.id
   WHERE cafe_member.user_id = $1
   ORDER BY cafe.created_at, cafe.id`,
    [session.user.id],
  );

  return (
    <main className="min-h-screen bg-[#faf6ee] text-[#2b1709]">
      {/* Header */}
      <header className="border-b border-[#e7dfd4] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          {/* Branding */}
          <Link href="/dashboard" className="flex items-center">
            <Image
              src="/blendhub-logo.svg"
              alt="BlendHub"
              width={160}
              height={40}
              className="h-auto w-40 sm:w-50"
              priority
            />
          </Link>

          {/* User account */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ede0cf] text-sm font-medium text-[#8d4a11]">
              {session.user.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => word.charAt(0))
                .join("")
                .toUpperCase() || "?"}
            </div>

            <span className="hidden text-sm font-medium sm:block">
              {session.user.name}
            </span>

            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        {/* Welcome section */}
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-stone-500">
            Your workspace
          </p>

          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
            Welcome, {session.user.name.trim().split(/\s+/)[0]}.
          </h1>

          <p className="mt-2 text-sm text-stone-500">
            Select a café to manage your workspace.
          </p>
        </div>

        {/* Café section */}
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Your cafés</h2>

              <p className="mt-1 text-sm text-stone-500">
                {result.rows.length}{" "}
                {result.rows.length === 1 ? "workspace" : "workspaces"}
              </p>
            </div>

            <Link
              href="/setup-cafe"
              className="inline-flex items-center gap-2 rounded-lg bg-[#a85520] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8d4a11]"
            >
              <Plus size={17} />
              Create café
            </Link>
          </div>

          {/* Empty state */}
          {result.rows.length === 0 ? (
            <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-[#d8c9b9] bg-white px-6 py-16 text-center">
              <div className="rounded-full bg-[#ede0cf] p-5">
                <Store size={30} className="text-[#a85520]" />
              </div>

              <h3 className="mt-5 text-lg font-semibold">
                No café workspaces yet
              </h3>

              <p className="mt-2 max-w-sm text-sm text-stone-500">
                Create your first café or ask a café owner to add you to their
                team.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {result.rows.map((cafe) => (
                <Link
                  key={cafe.id}
                  href={`/dashboard/cafe/${cafe.id}`}
                  className="group flex min-w-0 flex-col rounded-xl border border-[#e7dfd4] bg-white p-5 transition-colors hover:border-[#a85520]"
                >
                  {/* Café icon and role */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#ede0cf]">
                      <Store size={23} className="text-[#8d4a11]" />
                    </div>

                    <span className="rounded-md bg-[#faf6ee] px-3 py-1.5 text-xs font-medium capitalize text-[#8d4a11]">
                      {cafe.role}
                    </span>
                  </div>

                  {/* Café information */}
                  <h3 className="mt-5 wrap-break-word text-lg font-semibold">
                    {cafe.name}
                  </h3>

                  <p className="mt-1 text-sm text-stone-500">Café workspace</p>

                  {/* Open workspace */}
                  <div className="mt-5 flex items-center justify-between border-t border-[#e7dfd4] pt-4">
                    <span className="text-sm font-medium text-[#a85520]">
                      Open workspace
                    </span>

                    <ArrowUpRight
                      size={18}
                      className="text-[#a85520] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Account settings */}
        <section className="mt-10 border-t border-[#e7dfd4] pt-6">
          <h2 className="text-sm font-semibold">Account settings</h2>

          <p className="mb-4 mt-1 text-sm text-stone-500">
            Manage your connected sign-in methods.
          </p>

          <LinkGoogleButton />
        </section>
      </div>
    </main>
  );
}
