import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#faf6ee] text-[#2b1709]">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
        <Image
          src="/blendhub-logo.svg"
          alt="BlendHub"
          width={160}
          height={40}
          className="h-auto w-50"
        />

        <Link
          href="/auth/login"
          className="rounded-md border border-[#2b1709]/30 px-4 py-2 text-sm font-medium hover:bg-[#2b1709]/5"
        >
          Café team sign in
        </Link>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-12 pt-12 sm:pt-20">
        <p className="font-medium text-[#a85520]">Discover BlendHub cafés</p>

        <h1 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight sm:text-6xl">
          Your next coffee starts here.
        </h1>

        <p className="mt-5 max-w-xl text-lg text-[#2b1709]/70">
          Find a café, explore its menu, and choose your favourite food and
          drinks.
        </p>

        <a
          href="#cafes"
          className="mt-7 inline-block rounded-md bg-[#2b1709] px-6 py-3 font-medium text-white hover:bg-[#4a2b16]"
        >
          Explore cafés
        </a>
      </section>

      <section id="cafes" className="mx-auto max-w-6xl scroll-mt-6 px-6 pb-16">
        <h2 className="text-2xl font-semibold">Find your café</h2>
        <p className="mt-2 text-[#2b1709]/70">
          Choose a café to view its menu. No account needed to browse.
        </p>

        <Suspense fallback={<p className="mt-6">Loading cafés...</p>}>
          <CafeDirectory />
        </Suspense>
      </section>
    </main>
  );
}

async function CafeDirectory() {
  const { rows } = await db.query<{
    id: string;
    name: string;
  }>(
    `SELECT id, name
     FROM cafe
     ORDER BY name, id`,
  );

  if (rows.length === 0) {
    return (
      <p className="mt-6 rounded-xl border border-[#2b1709]/15 p-6">
        No cafés are listed yet. Please check back soon.
      </p>
    );
  }

  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((cafe) => (
        <article
          key={cafe.id}
          className="flex flex-col rounded-xl border border-[#2b1709]/15 bg-white p-6"
        >
          <p className="text-sm font-medium text-[#a85520]">BlendHub café</p>

          <h3 className="mt-2 break-words text-xl font-semibold">
            {cafe.name}
          </h3>

          <Link
            href={`/menu/${cafe.id}`}
            className="mt-6 rounded-md bg-[#2b1709] px-4 py-3 text-center font-medium text-white hover:bg-[#4a2b16]"
          >
            View menu
          </Link>
        </article>
      ))}
    </div>
  );
}
