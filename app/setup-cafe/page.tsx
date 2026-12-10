import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import CafeForm from "./cafe-form";
import Link from "next/link";
import Image from "next/image";
import { Store, ArrowLeft } from "lucide-react";

export default function SetupCafePage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <SetupCafeContent />
    </Suspense>
  );
}

async function SetupCafeContent() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/auth/login");
  }

    return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf6ee] px-5 py-10 text-[#2b1709]">
      {/* BlendHub logo */}
      <Link href="/dashboard" className="mb-8">
        <Image
          src="/blendhub-logo.svg"
          alt="BlendHub"
          width={200}
          height={50}
          className="h-auto w-50"
          priority
        />
      </Link>

      {/* Café setup card */}
      <div className="w-full max-w-md rounded-2xl border border-[#e7dfd4] bg-white p-6 sm:p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#ede0cf]">
          <Store
            size={24}
            className="text-[#8d4a11]"
          />
        </div>

        <h1 className="text-2xl font-semibold">
          Create your café
        </h1>

        <p className="mb-6 mt-2 text-sm leading-relaxed text-stone-500">
          Set up your café workspace and start managing
          your business.
        </p>

        {/* Existing café creation form */}
        <CafeForm />

        {/* Back navigation */}
        <div className="mt-6 border-t border-[#e7dfd4] pt-5">
          <Link
            href="/dashboard"
            className="flex items-center justify-center gap-2 text-sm text-stone-500 transition-colors hover:text-[#a85520]"
          >
            <ArrowLeft size={16} />
            Back to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}