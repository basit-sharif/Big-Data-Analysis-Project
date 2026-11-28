// Google sign-in for the whole website (Auth.js v5), same setup as Milestone 3.
// Needs in .env: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET.
// Optional: ALLOWED_EMAILS=a@gmail.com,b@gmail.com to let only those accounts in.
import { connection } from "next/server";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

const allowed = (process.env.ALLOWED_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const googleConfigured = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    signIn({ user }) {
      if (!user.email) return false;
      return allowed.length === 0 || allowed.includes(user.email.toLowerCase());
    },
  },
});

/** The signed-in user, or null. Use in pages and route handlers (the secure check). */
export async function currentUser() {
  await connection(); // per-request data: tell Next before Auth.js reads the cookie (it uses crypto)
  const session = await auth();
  const email = session?.user?.email;
  return email ? { email, name: session.user?.name ?? null, image: session.user?.image ?? null } : null;
}
