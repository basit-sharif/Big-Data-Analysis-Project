import type { Metadata } from "next";
import Link from "next/link";
import { Ext, LEGAL, LegalPage } from "@/components/legal";
import { RETENTION_DAYS } from "@/lib/retention";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      intro={
        <p>
          These terms apply when you use Sentify. By signing in, you agree to them and to our{" "}
          <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link>. Please read them; they are short.
        </p>
      }
      sections={[
        {
          id: "about", title: "About Sentify",
          body: (
            <p>
              Sentify is a university project by {LEGAL.owner} for the Big Data Analytics Project course. It analyses the public comments on
              YouTube videos with AI and suggests how to promote a video. It is offered free of charge, for learning and demonstration.
            </p>
          ),
        },
        {
          id: "account", title: "Your account",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>You need a Google account to sign in, and you must be at least 13 years old.</li>
              <li>You are responsible for what happens while you are signed in. Sign out on shared computers.</li>
              <li>Access may be limited to invited Google accounts.</li>
            </ul>
          ),
        },
        {
          id: "use", title: "Acceptable use",
          body: (
            <>
              <p>You may use Sentify to analyse public YouTube videos. You must not:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>use it to harass, target or identify the people who wrote comments;</li>
                <li>send automated or excessive requests, try to get around the limits, or attempt to break or overload the service;</li>
                <li>try to access other users&apos; analyses or the systems behind Sentify;</li>
                <li>use it for anything unlawful.</li>
              </ul>
            </>
          ),
        },
        {
          id: "youtube", title: "YouTube",
          body: (
            <p>
              Sentify uses YouTube API Services. By using Sentify you agree to be bound by the{" "}
              <Ext href="https://www.youtube.com/t/terms">YouTube Terms of Service</Ext>. YouTube content belongs to its owners. Sentify only
              reads public data and does not post, comment or change anything on YouTube.
            </p>
          ),
        },
        {
          id: "results", title: "About the results",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>Sentiment labels come from an AI model and can be wrong, especially for sarcasm and Roman Urdu.</li>
              <li>The promotion plan uses advertising data that was <strong className="text-ink">simulated</strong> for the project, not real ad results.</li>
              <li>Results are estimates for learning and discussion. They are not financial, marketing or professional advice, and you use them at your own risk.</li>
            </ul>
          ),
        },
        {
          id: "content", title: "Your data",
          body: (
            <p>
              You keep any rights you have in what you submit. You let Sentify store and process it only to provide the service, as described
              in the Privacy Policy. Saved analyses are deleted after {RETENTION_DAYS} days, or sooner if you delete them.
            </p>
          ),
        },
        {
          id: "availability", title: "Availability and changes",
          body: (
            <p>
              Sentify is a student project. It may be slow, unavailable, limited by daily API quotas, or changed or shut down at any time, without
              notice. We may update these terms; the date at the top shows the latest version, and continuing to use Sentify means you accept it.
            </p>
          ),
        },
        {
          id: "ending", title: "Ending access",
          body: <p>You can stop using Sentify and delete your data at any time. We may suspend access for anyone who breaks these terms.</p>,
        },
        {
          id: "liability", title: "No warranty and limitation of liability",
          body: (
            <p>
              Sentify is provided &ldquo;as is&rdquo;, without warranties of any kind. As far as the law allows, the project owner is not liable for
              any loss or damage from using Sentify or relying on its results.
            </p>
          ),
        },
        {
          id: "law", title: "Governing law and contact",
          body: (
            <p>
              These terms are governed by the laws of Pakistan. For questions, contact the project owner through the{" "}
              <Ext href={LEGAL.contact}>project&apos;s GitHub page</Ext>.
            </p>
          ),
        },
      ]}
    />
  );
}
