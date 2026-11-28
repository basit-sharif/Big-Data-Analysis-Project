// Step 2 of connecting YouTube: Google sends the user back here with a one-time code.
// We swap it for tokens, check upload permission was granted, find the channel,
// and store the refresh token encrypted, so the worker can upload later without the user.
import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/auth";
import { execute, toDbTime } from "@/lib/db";
import { encrypt } from "@/lib/secrets";
import { exchangeCode, myChannel, revoke, SCOPES } from "@/lib/youtube";

function back(req: NextRequest, params: Record<string, string>) {
  const res = NextResponse.redirect(new URL(`/channel?${new URLSearchParams(params)}`, req.nextUrl.origin));
  res.cookies.delete({ name: "yt_oauth_state", path: "/api/youtube" });
  return res;
}

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/signin", req.nextUrl.origin));

  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return back(req, { error: sp.get("error") === "access_denied" ? "denied" : "google" });
  const code = sp.get("code");
  const state = sp.get("state");
  if (!code || !state || state !== req.cookies.get("yt_oauth_state")?.value) return back(req, { error: "state" });

  try {
    const tokens = await exchangeCode(req.nextUrl.origin, code);
    const granted = (tokens.scope ?? "").split(" ");
    if (!granted.includes(SCOPES[0])) {
      await revoke(tokens.access_token!);
      return back(req, { error: "scope" });
    }
    if (!tokens.refresh_token) return back(req, { error: "no-refresh" });
    const channel = await myChannel(tokens.access_token!);
    await execute(
      `INSERT INTO youtube_accounts (owner, channel_id, channel_title, channel_thumb, refresh_token_enc, scopes, is_demo, connected_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)
       ON DUPLICATE KEY UPDATE channel_id = VALUES(channel_id), channel_title = VALUES(channel_title),
         channel_thumb = VALUES(channel_thumb), refresh_token_enc = VALUES(refresh_token_enc), scopes = VALUES(scopes),
         is_demo = 0, connected_at = VALUES(connected_at)`,
      [user.email, channel.id, channel.title, channel.thumb, encrypt(tokens.refresh_token), granted.join(" "), toDbTime(new Date())],
    );
    return back(req, { connected: "1" });
  } catch (e) {
    return back(req, { error: "other", message: (e instanceof Error ? e.message : String(e)).slice(0, 300) });
  }
}
