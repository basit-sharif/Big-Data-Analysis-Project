import Link from "next/link";
import { currentUser, signOut } from "@/auth";
import { Avatar } from "./avatar";
import { Nav } from "./nav";

/**
 * The nav bar with the visitor's sign-in state (server component).
 * Signed-out visitors can only open the public pages (Terms, Privacy), so they get the logo,
 * the theme switch and a "Sign in" button, not app links that would only bounce to sign-in.
 */
export async function SiteNav() {
  const user = await currentUser();
  if (!user) {
    return (
      <Nav
        signedIn={false}
        user={
          <Link href="/signin" className="shrink-0 whitespace-nowrap rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90">
            Sign in
          </Link>
        }
      />
    );
  }
  return (
    <Nav
      signedIn
      user={
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/signin" });
          }}
          className="flex shrink-0 items-center gap-2"
        >
          <Avatar src={user.image} name={user.name} email={user.email} />
          <button type="submit" className="whitespace-nowrap rounded-full border border-line px-2.5 py-1.5 text-sm text-ink-2 hover:text-ink" title={`Signed in as ${user.email}`}>
            Sign out
          </button>
        </form>
      }
    />
  );
}
