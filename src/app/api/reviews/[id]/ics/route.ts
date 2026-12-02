import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { loadReviewInvite } from "@/lib/review-context";
import { buildReviewIcs, icsFilename } from "@/lib/ics";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: RouteContext<"/api/reviews/[id]/ics">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const invite = await loadReviewInvite(id);
  if (!invite) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return new NextResponse(buildReviewIcs(invite), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFilename(invite.dateKey)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
