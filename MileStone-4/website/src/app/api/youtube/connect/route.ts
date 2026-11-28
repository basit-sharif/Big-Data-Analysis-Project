// Step 1 of connecting YouTube: send the user to Google's consent screen.
import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/auth";
import { authUrl, youtubeConfigured } from "@/lib/youtube";

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/signin", req.nextUrl.origin));
  if (!youtubeConfigured) return NextResponse.redirect(new URL("/channel?error=not-configured", req.nextUrl.origin));

  // A random value Google sends back, so the callback knows this browser started the flow (CSRF protection)
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(req.nextUrl.origin, state, user.email));
  res.cookies.set("yt_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.nextUrl.protocol === "https:",
    path: "/api/youtube",
    maxAge: 10 * 60,
  });
  return res;
}
