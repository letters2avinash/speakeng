import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { AuthForm } from "@/components/auth-form";
import { GoogleButton } from "@/components/auth/google-button";

export const metadata = { title: "Sign in", description: "Sign in to SpeakEng or create a free account to practise English speaking, grammar and vocabulary." };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const mode = sp.mode === "sign-up" ? "sign-up" : "sign-in";
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard";
  // Already signed in: go where they were heading instead of showing the form.
  if (await getCurrentProfile()) redirect(next);
  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <div className="mb-6 flex gap-2 rounded-xl bg-ink-100 p-1 text-sm" role="tablist">
        <Link href="/auth/sign-in" role="tab" aria-selected={mode === "sign-in"} className={`flex-1 rounded-lg px-3 py-2 text-center ${mode === "sign-in" ? "bg-white font-semibold shadow-sm" : ""}`}>
          Sign in
        </Link>
        <Link href="/auth/sign-in?mode=sign-up" role="tab" aria-selected={mode === "sign-up"} className={`flex-1 rounded-lg px-3 py-2 text-center ${mode === "sign-up" ? "bg-white font-semibold shadow-sm" : ""}`}>
          Create account
        </Link>
      </div>
      {sp.registered && <p role="status" className="mb-4 rounded-lg bg-success-100 p-3 text-sm">Account created. Check your email to confirm it.</p>}
      <AuthForm mode={mode} next={next} guardianNotice={sp.guardian === "1"} />
      <div className="mt-6"><GoogleButton next={next} /></div>
    </section>
  );
}
