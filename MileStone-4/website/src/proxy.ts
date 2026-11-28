// Runs before every request: nobody sees the website without signing in with Google.
// Pages, actions and API routes still check the session themselves before touching saved data.
import { NextResponse } from "next/server";
import { auth } from "@/auth";

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const signedIn = Boolean(req.auth?.user?.email);

  if (pathname === "/privacy" || pathname === "/terms") return NextResponse.next();
  if (pathname === "/signin") {
    return signedIn ? NextResponse.redirect(new URL("/", req.nextUrl.origin)) : NextResponse.next();
  }
  if (signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }
  const url = new URL("/signin", req.nextUrl.origin);
  if (pathname !== "/") url.searchParams.set("callbackUrl", pathname + search);
  return NextResponse.redirect(url);
});

export const config = {
  // Everything except Auth.js's own routes, static files, and local storage links.
  // Local storage is skipped because the proxy would hold whole video uploads in memory (and cap them at 10 MB);
  // those links carry their own signature instead (src/app/api/storage/local).
  matcher: ["/((?!api/auth|api/storage/local|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
