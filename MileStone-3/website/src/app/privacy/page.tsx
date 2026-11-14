import type { Metadata } from "next";
import { Ext, LEGAL, LegalPage } from "@/components/legal";
import { RETENTION_DAYS } from "@/lib/retention";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what Sentify collects when you use it, why, where it is kept, and how you can delete it.
          Sentify is a university project, not a commercial service. In short: we keep only what we need to run your analyses,
          we never sell it or use it for advertising, and your saved analyses are deleted automatically after {RETENTION_DAYS} days.
        </p>
      }
      sections={[
        {
          id: "who", title: "Who we are",
          body: (
            <p>
              Sentify is built and run by {LEGAL.owner} as part of the Big Data Analytics Project course, supervised by
              Dr. Raja Noshad Jamil. It analyses the public comments on YouTube videos and suggests how to promote them.
            </p>
          ),
        },
        {
          id: "collect", title: "What we collect",
          body: (
            <>
              <p><strong className="text-ink">Your Google account basics.</strong> When you sign in with Google, we receive your name, email address and profile photo. We do not receive your password or any other data from your Google account.</p>
              <p><strong className="text-ink">The links you analyse.</strong> The YouTube video links you paste into Sentify.</p>
              <p><strong className="text-ink">Public YouTube data.</strong> For each video you analyse, we fetch its public details (title, channel name, thumbnail, view, like and comment counts) and up to 2,000 of its public comments (the text, like count, reply count and date). We do <em>not</em> store the names or channel IDs of the people who wrote the comments.</p>
              <p><strong className="text-ink">The results.</strong> The AI sentiment label of each comment, the topics, the video&apos;s score and the promotion plan.</p>
              <p><strong className="text-ink">Technical data.</strong> A sign-in cookie that keeps you signed in for up to 7 days, and your light/dark theme choice, which is stored only in your browser. We do not use analytics, advertising or tracking cookies.</p>
            </>
          ),
        },
        {
          id: "use", title: "How we use it",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>To sign you in and show you only your own analyses.</li>
              <li>To fetch a video&apos;s comments, label them with AI, and build the results and promotion plan you asked for.</li>
              <li>To keep your history so you can reopen an analysis.</li>
            </ul>
          ),
        },
        {
          id: "not", title: "What we never do",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>We do not sell, rent or trade your data.</li>
              <li>We do not use your data for advertising or profiling.</li>
              <li>We do not use your data or the comments to train AI models. The sentiment model is a ready-made public model (XLM-RoBERTa) that runs on our own server, so comments are not sent to any outside AI service.</li>
            </ul>
          ),
        },
        {
          id: "where", title: "Where your data is processed and stored",
          body: (
            <>
              <p>Sentify relies on these service providers:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li><strong className="text-ink">Google</strong>: sign-in, and the YouTube Data API for public video and comment data.</li>
                <li><strong className="text-ink">TiDB Cloud (PingCAP)</strong>: the database that stores your analyses, hosted on Amazon Web Services in Singapore. Connections to it are encrypted.</li>
              </ul>
              <p>The comment analysis itself runs on Sentify&apos;s own server.</p>
            </>
          ),
        },
        {
          id: "youtube", title: "YouTube API Services",
          body: (
            <>
              <p>
                Sentify uses YouTube API Services to read public video and comment data. By using Sentify you also agree to the{" "}
                <Ext href="https://www.youtube.com/t/terms">YouTube Terms of Service</Ext>. Google&apos;s handling of data is described in the{" "}
                <Ext href="https://policies.google.com/privacy">Google Privacy Policy</Ext>.
              </p>
              <p>
                Sentify does not ask for access to your own YouTube account. You can review or remove Sentify&apos;s access to your Google
                account at any time on the <Ext href="https://myaccount.google.com/connections">Google security settings page</Ext>.
              </p>
            </>
          ),
        },
        {
          id: "retention", title: "How long we keep it, and how to delete it",
          body: (
            <>
              <p>
                Each analysis, with its stored comments and video details, is <strong className="text-ink">deleted automatically {RETENTION_DAYS} days after you create it</strong>.
              </p>
              <p>You can delete earlier at any time:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>To delete one analysis, open it and use <strong className="text-ink">Delete this analysis</strong>.</li>
                <li>To delete everything we hold about you, go to <strong className="text-ink">History</strong> and use <strong className="text-ink">Delete all my data</strong>.</li>
                <li>Signing out removes the sign-in cookie from your browser.</li>
              </ul>
              <p>Deleted data is removed from the database straight away and cannot be recovered.</p>
            </>
          ),
        },
        {
          id: "sharing", title: "Sharing",
          body: <p>Your analyses are visible only to you. We share data only with the service providers above, so they can run Sentify, or where the law requires it.</p>,
        },
        {
          id: "security", title: "Security",
          body: <p>Access to every page needs a Google sign-in, and each account can open only its own analyses. Secrets such as database passwords and API keys stay on the server and are never sent to your browser. No system is perfectly secure, so please don&apos;t paste anything private into Sentify.</p>,
        },
        {
          id: "children", title: "Children",
          body: <p>Sentify is not meant for children under 13, and we do not knowingly collect their data.</p>,
        },
        {
          id: "changes", title: "Changes and contact",
          body: (
            <p>
              If this policy changes, we will update it here and change the date at the top. For questions or deletion requests, contact the
              project owner through the <Ext href={LEGAL.contact}>project&apos;s GitHub page</Ext>.
            </p>
          ),
        },
      ]}
    />
  );
}
