import type { Metadata } from "next";
import { Google_Sans, Google_Sans_Code } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Nav, NavFallback } from "@/components/nav";
import { UserMenu } from "@/components/user-menu";
import { DATA_SOURCE } from "@/lib/data";
import "./globals.css";

const googleSans = Google_Sans({ variable: "--font-google-sans", subsets: ["latin"] });
const googleSansCode = Google_Sans_Code({ variable: "--font-google-sans-code", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Sentify", template: "%s · Sentify" },
  description: "Sentify: paste a YouTube video, get AI comment insights and a plan for promoting it. A Big Data Analytics project.",
};

// Apply a saved theme before the first paint, so there is no flash of the wrong colours.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${googleSans.variable} ${googleSansCode.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<NavFallback />}>
          <Nav user={<Suspense fallback={null}><UserMenu /></Suspense>} />
        </Suspense>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-muted sm:flex-row sm:justify-between sm:px-6">
            <span>Sentify · Big Data Analytics Project · Abdul Basit (F2024376266) · Dr. Raja Noshad Jamil</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/terms" className="hover:text-ink hover:underline">Terms &amp; Conditions</Link>
              <Link href="/privacy" className="hover:text-ink hover:underline">Privacy Policy</Link>
              <span>{DATA_SOURCE === "tidb" ? "Live data from TiDB Cloud" : "Sample data"}</span>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
