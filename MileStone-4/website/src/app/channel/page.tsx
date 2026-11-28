import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { ActionButton, LocalTime } from "@/components/client";
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, Card, Notice, PageHeader, Section } from "@/components/ui";
import { connectDemo, disconnectYoutube } from "@/lib/actions";
import { getAccount } from "@/lib/data";
import { youtubeConfigured } from "@/lib/youtube";

export const metadata: Metadata = { title: "YouTube channel" };

const ERRORS: Record<string, string> = {
  denied: "You cancelled on Google's screen, so nothing was connected.",
  state: "The connection request expired or came from another tab. Please try again.",
  scope: "Upload permission wasn't granted. Connect again and tick “Manage your YouTube videos”.",
  "no-refresh": "Google didn't give us a long-term token. Remove Sentify at myaccount.google.com/permissions, then connect again.",
  "not-configured": "YouTube connecting isn't set up on this server yet (no Google OAuth client). Use the demo channel for now.",
  google: "Google returned an error. Please try again.",
};

export default async function ChannelPage({ searchParams }: PageProps<"/channel">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const account = await getAccount(user.email);
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? (sp.error === "other" && typeof sp.message === "string" ? sp.message : ERRORS[sp.error] ?? ERRORS.google) : null;

  return (
    <>
      <PageHeader title="YouTube channel">
        Connect the channel your product videos should be published to. Sentify can only upload videos; it can&apos;t delete or change anything else on your channel.
      </PageHeader>
      <div className="max-w-3xl space-y-6">
        {error && <Notice tone="bad">{error}</Notice>}
        {sp.connected === "1" && <Notice tone="good">YouTube channel connected. Scheduled videos will be uploaded to it.</Notice>}
        {sp.connected === "demo" && <Notice tone="good">Demo channel connected. Scheduling works end to end, but uploads are simulated.</Notice>}
        {sp.disconnected && <Notice>Disconnected. The stored token was deleted and revoked at Google.</Notice>}

        <Card>
          {account ? (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {account.channel_thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={account.channel_thumb} alt="" referrerPolicy="no-referrer" className="h-14 w-14 rounded-full" />
                ) : (
                  <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-xl text-ink-2">▶</span>
                )}
                <div>
                  <p className="text-lg font-semibold text-ink">{account.channel_title}</p>
                  <p className="text-sm text-ink-2">
                    {account.is_demo ? "Demo channel: uploads are simulated" : (
                      <a href={`https://www.youtube.com/channel/${account.channel_id}`} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">View on YouTube ↗</a>
                    )}
                  </p>
                  <p className="text-xs text-muted">Connected <LocalTime iso={account.connected_at} /></p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {youtubeConfigured && <a href="/api/youtube/connect" className={BTN_SECONDARY}>{account.is_demo ? "Connect real channel" : "Reconnect"}</a>}
                <ActionButton
                  action={disconnectYoutube}
                  confirm="Disconnect this channel? Scheduled posts will fail until you connect a channel again."
                  className={BTN_DANGER}
                  pendingText="Disconnecting…"
                >
                  Disconnect
                </ActionButton>
              </div>
            </div>
          ) : (
            <div>
              <p className="font-medium text-ink">No channel connected</p>
              <p className="mt-1 text-sm leading-6 text-ink-2">
                You&apos;ll sign in with Google and allow Sentify to upload videos. Use the Google account that owns (or manages) the channel.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {youtubeConfigured ? <a href="/api/youtube/connect" className={BTN_PRIMARY}>Connect YouTube</a> : null}
                <ActionButton action={connectDemo} className={youtubeConfigured ? BTN_SECONDARY : BTN_PRIMARY} pendingText="Connecting…">
                  Use a demo channel
                </ActionButton>
              </div>
            </div>
          )}
        </Card>

        <Section title="How it works">
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-ink-2">
            <li>Google asks you to allow two things: upload videos, and see your channel&apos;s name.</li>
            <li>Google gives Sentify a long-term token. It is encrypted (AES-256-GCM) before it is saved.</li>
            <li>At each scheduled time, the scheduler uses the token to upload the video with your title, description, tags, thumbnail and visibility.</li>
            <li>Disconnect any time here, or at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Google account permissions</a>.</li>
          </ol>
          <p className="mt-4 text-sm leading-6 text-ink-2">
            The <strong className="text-ink">demo channel</strong> lets you try the whole flow before YouTube is set up: the scheduler reads the video from storage and marks the post published, but nothing goes to YouTube.
          </p>
        </Section>
      </div>
    </>
  );
}
