import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { googleConfigured, signIn } from "@/auth";
import { Mark } from "@/components/mark";
import { ANALYSER_URL } from "@/lib/constants";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-[0_1px_2px_var(--ring)]">
      <div className="flex justify-center"><Mark size={52} /></div>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink">Sentify</h1>
      <p className="mt-2 text-sm leading-6 text-ink-2">
        Upload your product videos, pick a date and time, and they publish to your YouTube channel automatically. Sign in to continue.
      </p>
      <Suspense fallback={<div className="mt-6 h-11" />}>
        <SignInButton searchParams={searchParams} />
      </Suspense>
      <p className="mt-5 text-xs leading-5 text-ink-2">
        By continuing, you agree to the <Link href="/terms" className="text-accent hover:underline">Terms &amp; Conditions</Link> and{" "}
        <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link>.
      </p>
      <p className="mt-4 text-sm text-ink-2">
        Want to analyse a video&apos;s comments instead?{" "}
        <a href={ANALYSER_URL} className="font-medium text-accent hover:underline">Open Sentify Analysis ↗</a>
      </p>
      <p className="mt-4 text-xs text-muted">Big Data Analytics Project · Abdul Basit · Project 4</p>
    </div>
  );
}

async function SignInButton({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const params = await searchParams;
  const raw = typeof params.callbackUrl === "string" ? params.callbackUrl : "/";
  const redirectTo = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/"; // only same-site paths
  const error = typeof params.error === "string" ? params.error : null;

  if (!googleConfigured) {
    return (
      <p role="alert" className="mt-6 rounded-xl border border-line bg-surface-2 px-4 py-3 text-left text-sm text-ink">
        Google sign-in isn&apos;t set up yet. Add <code>AUTH_GOOGLE_ID</code> and <code>AUTH_GOOGLE_SECRET</code> to
        <code> MileStone-4/website/.env</code> (see the README), then restart the website.
      </p>
    );
  }
  return (
    <>
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink">
          {error === "AccessDenied" ? "This Google account isn't allowed to use this website." : "Sign-in didn't work. Please try again."}
        </p>
      )}
      <form
        className="mt-6"
        action={async () => {
          "use server";
          await signIn("google", { redirectTo });
        }}
      >
        <button type="submit" className="flex w-full items-center justify-center gap-3 rounded-full border border-line bg-page px-4 py-3 text-sm font-medium text-ink hover:bg-surface-2">
          <svg aria-hidden width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          Continue with Google
        </button>
      </form>
    </>
  );
}
