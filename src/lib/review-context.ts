import "server-only";
import { db } from "@/lib/db";
import type { InviteInput } from "@/lib/ics";
import { getSettings } from "@/lib/settings";
import { dateKeyFromDbDate } from "@/lib/time";

/** Loads what the .ics calendar file needs for a review. */
export async function loadReviewInvite(reviewId: string): Promise<InviteInput | null> {
  const [review, settings] = await Promise.all([
    db.review.findUnique({ where: { id: reviewId }, include: { host: { select: { name: true } } } }),
    getSettings(),
  ]);
  if (!review) return null;
  return {
    reviewId: review.id,
    dateKey: dateKeyFromDbDate(review.date),
    projectTitle: review.projectTitle,
    hostName: review.host.name,
    focus: review.focus,
    pptUrl: review.pptUrl,
    meetingLink: settings.meetingLink,
    updatedAt: review.updatedAt,
  };
}
