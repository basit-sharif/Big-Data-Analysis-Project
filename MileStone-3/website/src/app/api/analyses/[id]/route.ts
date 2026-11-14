// DELETE /api/analyses/:id -> delete one of the signed-in user's analyses (and its comments).
import { NextResponse } from "next/server";
import { currentUser } from "@/auth";
import { deleteAnalysis } from "@/lib/analyses";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/analyses/[id]">) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const { id } = await ctx.params;
  const ok = await deleteAnalysis(id, user.email);
  return ok ? NextResponse.json({ deleted: 1 }) : NextResponse.json({ error: "Not found." }, { status: 404 });
}
