import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { ArrowRight } from "lucide-react";
import CafeDirectoryBoard from "./cafe-directory";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#faf6ee] text-[#2b1709]">
      <header className="border-b border-[#e7dfd4] bg-[#faf6ee]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/">
            <Image
              src="/blendhub-logo.svg"
              alt="BlendHub"
              width={160}
              height={40}
              className="h-auto w-40 sm:w-50"
              priority
            />
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              href="/auth/login"
              className="text-sm font-medium transition-colors hover:text-[#a85520]"
            >
              Sign in
            </Link>

            <Link
              href="/auth/register"
              className="rounded-lg bg-[#a85520] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8d4a11]"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-20">
        {/* Hero content */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#a85520]">
            Discover local cafés
          </p>

          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl xl:text-6xl">
            Good coffee.
            <br />
            Great food.
            <br />
            <span className="text-[#a85520]">One place.</span>
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-stone-600 sm:text-lg">
            Discover cafés, explore their menus and order your favourite food
            and drinks with BlendHub.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#cafes"
              className="inline-flex items-center gap-3 rounded-lg bg-[#a85520] px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#8d4a11]"
            >
              Explore cafés
              <ArrowRight size={18} />
            </a>
          </div>

          <p className="mt-5 text-xs text-stone-500">
            No account needed to browse or order.
          </p>
        </div>

        {/* Hero photograph */}
        <div className="relative aspect-[5/4] w-full overflow-hidden rounded-2xl bg-[#ede0cf]">
          <Image
            src="/home-hero.jpeg"
            alt="Coffee and café experience"
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
      </section>

      <section
        id="cafes"
        className="mx-auto max-w-7xl scroll-mt-6 px-5 pb-16 sm:px-8"
      >
        <h2 className="text-2xl font-semibold">Find your café</h2>
        <p className="mt-2 text-[#2b1709]/70">
          Choose a café to view its menu. No account needed to browse.
        </p>

        <Suspense fallback={<p className="mt-6">Loading cafés...</p>}>
          <CafeDirectory />
        </Suspense>
      </section>
      {/* Café owner section */}
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <div className="flex flex-col justify-between gap-6 rounded-2xl bg-[#ede0cf] p-6 sm:p-10 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#a85520]">
              For café businesses
            </p>

            <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">
              Run your café with BlendHub.
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-600">
              Manage your menus, orders, point of sale, kitchen and team members
              — all from one workspace.
            </p>
          </div>

          <Link
            href="/auth/register"
            className="inline-flex shrink-0 items-center justify-center gap-3 rounded-lg bg-[#2b1709] px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#4a2b16]"
          >
            Create your workspace
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#e7dfd4]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <Image
            src="/blendhub-logo.svg"
            alt="BlendHub"
            width={120}
            height={30}
            className="h-auto w-30"
          />

          <p className="text-xs text-stone-500">
            © 2026 BlendHub. All rights reserved.
          </p>
        </div>
      </footer>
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
      <div className="mt-6 rounded-xl border border-dashed border-[#e7dfd4] bg-white p-10 text-center">
        <h3 className="font-medium">No cafés listed yet</h3>

        <p className="mt-2 text-sm text-stone-500">Please check back soon.</p>
      </div>
    );
  }

  return <CafeDirectoryBoard cafes={rows} />;
}
