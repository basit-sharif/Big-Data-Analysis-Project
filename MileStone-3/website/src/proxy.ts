// Runs before every request: nobody sees the website without signing in with Google.
// Pages and API routes still check the session themselves before touching saved data.
import { NextResponse } from "next/server";
import { auth } from "@/auth";

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const signedIn = Boolean(req.auth?.user?.email);

  // The legal pages are public: Google and visitors must be able to read them before signing in.
  if (pathname === "/privacy" || pathname === "/terms") return NextResponse.next();

  if (pathname === "/signin") {
    return signedIn ? NextResponse.redirect(new URL("/", req.nextUrl.origin)) : NextResponse.next();
  }
  if (signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }
  const url = new URL("/signin", req.nextUrl.origin);
  if (pathname !== "/" || search) url.searchParams.set("callbackUrl", pathname + search); // keep ?url= links through sign-in
  return NextResponse.redirect(url);
});

export const config = {
  // Everything except Auth.js's own routes and static files
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
