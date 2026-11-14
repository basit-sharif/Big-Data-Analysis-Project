// DELETE /api/analyses -> delete everything Sentify has stored for the signed-in user.
import { NextResponse } from "next/server";
import { currentUser } from "@/auth";
import { deleteAllAnalyses } from "@/lib/analyses";

export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const deleted = await deleteAllAnalyses(user.email);
  return NextResponse.json({ deleted });
}
