import { currentUser, signOut } from "@/auth";
import { Avatar } from "./avatar";

/** The signed-in user's photo and a sign-out button (server component, shown in the nav bar). */
export async function UserMenu() {
  const user = await currentUser();
  if (!user) return null;
  return (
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
  );
}
