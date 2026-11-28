import type { Metadata } from "next";
import { Ext, LEGAL, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what Sentify collects, why, where it is kept, and how you can delete it. Sentify is a
          university project, not a commercial service. We keep only what we need to store your product files and publish your
          videos to YouTube at the times you choose. We never sell your data or use it for advertising.
        </p>
      }
      sections={[
        {
          id: "who", title: "Who we are",
          body: (
            <p>
              Sentify is built and run by {LEGAL.owner} for the Big Data Analytics Project course, supervised by Dr. Raja Noshad Jamil.
            </p>
          ),
        },
        {
          id: "collect", title: "What we collect",
          body: (
            <>
              <p><strong className="text-ink">Your Google account basics.</strong> When you sign in with Google we receive your name, email address and profile photo.</p>
              <p><strong className="text-ink">Your uploads.</strong> Product details, the product photos and videos you upload, and any custom thumbnails.</p>
              <p><strong className="text-ink">Your schedules.</strong> Titles, descriptions, tags, privacy settings and publishing times, plus the result of each upload (the YouTube video ID and link, or the error).</p>
              <p><strong className="text-ink">Your YouTube connection.</strong> If you connect a channel, we store its ID, name and picture, and a refresh token from Google. The token is encrypted (AES-256-GCM) before it is saved.</p>
              <p><strong className="text-ink">Technical data.</strong> A sign-in cookie (up to 7 days), a short-lived cookie used while connecting YouTube, and your theme choice stored only in your browser. No analytics or advertising cookies.</p>
            </>
          ),
        },
        {
          id: "youtube", title: "How we use YouTube and Google data",
          body: (
            <>
              <p>
                Sentify uses the YouTube API Services. With your permission it asks Google for two things: to upload videos to your
                channel (<code>youtube.upload</code>) and to read your channel&apos;s name and picture (<code>youtube.readonly</code>), so we can
                show which channel is connected. We use them only to upload the videos you scheduled, with the details you entered, at
                the time you chose. We do not read, change or delete any other videos, comments or data on your channel.
              </p>
              <p>
                By connecting a channel you also agree to the <Ext href="https://www.youtube.com/t/terms">YouTube Terms of Service</Ext>, and
                Google&apos;s handling of your data is described in the <Ext href="https://policies.google.com/privacy">Google Privacy Policy</Ext>.
                Sentify&apos;s use of information received from Google APIs follows the{" "}
                <Ext href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</Ext>,
                including the Limited Use requirements.
              </p>
            </>
          ),
        },
        {
          id: "where", title: "Where it is stored",
          body: (
            <p>
              Records are kept in a TiDB Cloud database. Photos and videos are kept in a private Backblaze B2 storage bucket (in the demo
              setup, a folder on the project computer) and are shown to you only through links that expire. Nobody else using
              Sentify can see your files, schedules or channel.
            </p>
          ),
        },
        {
          id: "delete", title: "Deleting your data and revoking access",
          body: (
            <>
              <p>Deleting a product, photo, video or scheduled post removes it from our database and storage straight away. Videos already published stay on YouTube; manage them in YouTube Studio.</p>
              <p>
                <strong className="text-ink">Disconnect</strong> on the Channel page deletes the stored token and asks Google to revoke it.
                You can also revoke Sentify at any time from your Google account&apos;s{" "}
                <Ext href="https://myaccount.google.com/permissions">third-party access page</Ext>.
              </p>
            </>
          ),
        },
        {
          id: "contact", title: "Contact",
          body: <p>Questions or deletion requests: open an issue at <Ext href={LEGAL.contact}>the project&apos;s GitHub page</Ext>.</p>,
        },
      ]}
    />
  );
}
