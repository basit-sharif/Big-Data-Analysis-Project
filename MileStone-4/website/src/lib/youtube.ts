// Connecting a YouTube channel with Google OAuth 2.0 (separate from signing in to this website).
// We ask for upload permission plus read-only access (to show which channel is connected),
// with access_type=offline so Google returns a refresh token the worker can use later, when nobody is online.
import "server-only";

// The same Google OAuth client as sign-in, unless separate YouTube credentials are set
export const CLIENT_ID = process.env.YOUTUBE_CLIENT_ID || process.env.AUTH_GOOGLE_ID || "";
const CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || "";
export const youtubeConfigured = Boolean(CLIENT_ID && CLIENT_SECRET);

export const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"];

// www.googleapis.com serves the YouTube API too, and resolves on networks where youtube.googleapis.com doesn't
const API = process.env.YOUTUBE_API_BASE || "https://www.googleapis.com/youtube/v3";

export function redirectUri(origin: string) {
  return `${process.env.APP_URL?.replace(/\/$/, "") || origin}/api/youtube/callback`;
}

export function authUrl(origin: string, state: string, loginHint?: string) {
  const p = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent", // always return a refresh token, even if the user connected before
    include_granted_scopes: "true",
    state,
  });
  if (loginHint) p.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function exchangeCode(origin: string, code: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: redirectUri(origin),
      grant_type: "authorization_code",
    }),
  });
  const body = (await res.json()) as { access_token?: string; refresh_token?: string; scope?: string; error?: string; error_description?: string };
  if (!res.ok || !body.access_token) throw new Error(body.error_description || body.error || "Google did not accept the sign-in code");
  return body;
}

export async function myChannel(accessToken: string) {
  const res = await fetch(`${API}/channels?part=snippet&mine=true`, { headers: { Authorization: `Bearer ${accessToken}` } });
  const body = (await res.json()) as {
    items?: { id: string; snippet: { title: string; thumbnails?: { default?: { url: string } } } }[];
    error?: { message: string; errors?: { reason: string }[] };
  };
  if (!res.ok) {
    const reason = body.error?.errors?.[0]?.reason;
    if (reason === "accessNotConfigured" || /has not been used|is disabled/i.test(body.error?.message ?? "")) {
      throw new Error("The YouTube Data API v3 is not enabled for this Google Cloud project. Enable it in the Google Cloud console, wait a minute, then try again.");
    }
    throw new Error(body.error?.message || "Could not read your YouTube channel");
  }
  const ch = body.items?.[0];
  if (!ch) throw new Error("This Google account has no YouTube channel yet. Create one at youtube.com, then connect again.");
  return { id: ch.id, title: ch.snippet.title, thumb: ch.snippet.thumbnails?.default?.url ?? null };
}

/** Undo the permission at Google too when the user disconnects (best effort). */
export async function revoke(token: string) {
  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    });
  } catch {
    // already revoked or offline: the stored token is deleted either way
  }
}
