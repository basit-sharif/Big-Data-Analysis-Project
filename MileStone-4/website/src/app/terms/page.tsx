import type { Metadata } from "next";
import Link from "next/link";
import { Ext, LEGAL, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      intro={<p>These terms apply when you use Sentify, a university project by {LEGAL.owner}. Please read them with the <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link>.</p>}
      sections={[
        {
          id: "service", title: "What Sentify does",
          body: <p>Sentify stores your product photos and videos and, at the times you choose, uploads your videos to the YouTube channel you connected. It does not make videos: you create them with any tool you like and upload the finished files.</p>,
        },
        {
          id: "content", title: "Your content",
          body: (
            <>
              <p>You keep all rights to what you upload. You confirm you have the rights to publish it, and that it follows the <Ext href="https://www.youtube.com/t/terms">YouTube Terms of Service</Ext> and <Ext href="https://www.youtube.com/howyoutubeworks/policies/community-guidelines/">Community Guidelines</Ext>.</p>
              <p>You give Sentify permission to store your files and send them to YouTube only as you instruct.</p>
            </>
          ),
        },
        {
          id: "timing", title: "Publishing times",
          body: <p>Videos are usually published within about a minute of the chosen time, but this is a student project with no guarantee. Uploads can be delayed or fail, for example if the scheduler is offline, YouTube&apos;s daily upload limit is reached, or your channel access is revoked. Check the dashboard for the status of each post.</p>,
        },
        {
          id: "limits", title: "Limits",
          body: <p>Uploads have size limits (shown on each upload form). We may remove files or accounts that misuse the service. Sentify is provided &ldquo;as is&rdquo;, without warranties, for educational use.</p>,
        },
        {
          id: "contact", title: "Contact",
          body: <p>Questions: open an issue at <Ext href={LEGAL.contact}>the project&apos;s GitHub page</Ext>.</p>,
        },
      ]}
    />
  );
}
