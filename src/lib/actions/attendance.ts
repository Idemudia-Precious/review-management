"use server";

import { revalidatePath } from "next/cache";
import type { AttendanceStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser, type CurrentUser } from "@/lib/session";
import { getMonthWindow } from "@/lib/policy";
import { effectiveCap, getSettings } from "@/lib/settings";
import { ActionError, fail, ok, type ActionResult } from "@/lib/action-result";
import { isNotFound, isUniqueViolation } from "@/lib/prisma-errors";
import { dateKeyFromDbDate, formatInstant, sessionStart } from "@/lib/time";

async function actor(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("Your session has expired. Sign in again.");
  return user;
}

function handle(err: unknown): ActionResult {
  if (err instanceof ActionError) return fail(err.message);
  if (isNotFound(err)) return fail("That review no longer exists.");
  console.error(err);
  return fail("Something went wrong. Try again.");
}

/**
 * Whether a member (not admin) may add/remove their own RSVP right now.
 * Before the monthly lock (or during an admin override) anyone can; after the
 * lock, only if the admin enabled late RSVPs, and never once the session started.
 */
async function assertMemberRsvpOpen(review: { monthKey: string; date: Date }, now: Date) {
  if (sessionStart(dateKeyFromDbDate(review.date)) <= now) {
    throw new ActionError("This session has already started.");
  }
  const window = await getMonthWindow(review.monthKey, now);
  if (window.open) return;
  const settings = await getSettings();
  if (!settings.allowLateRsvp) {
    throw new ActionError(`Sign-ups for this month closed on ${formatInstant(window.deadline)}.`);
  }
}

/**
 * Adds an RSVP inside an interactive transaction. The review row is locked with
 * SELECT … FOR UPDATE so concurrent joins serialise and the cap can't be exceeded.
 */
async function addAttendee(reviewId: string, userId: string): Promise<void> {
  await db.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Review" WHERE id = ${reviewId} FOR UPDATE`;
      if (locked.length === 0) throw new ActionError("That review no longer exists.");

      const review = await tx.review.findUniqueOrThrow({ where: { id: reviewId }, select: { hostId: true, attendeeCap: true } });
      if (review.hostId === userId) throw new ActionError("Hosts don't RSVP to their own review.");

      const existing = await tx.attendance.findUnique({ where: { reviewId_userId: { reviewId, userId } } });
      if (existing) throw new ActionError("Already on the attendee list.");

      const settings = await getSettings(tx);
      const cap = effectiveCap(review, settings);
      const taken = await tx.attendance.count({ where: { reviewId, status: { not: "NO_SHOW" } } });
      if (taken >= cap) throw new ActionError(`This session is full (${taken} / ${cap}).`);

      await tx.attendance.create({ data: { reviewId, userId } });
    },
    { maxWait: 5_000, timeout: 10_000 },
  );
}

export async function joinReview(reviewId: string): Promise<ActionResult> {
  try {
    const user = await actor();
    const review = await db.review.findUnique({ where: { id: reviewId }, select: { monthKey: true, date: true } });
    if (!review) return fail("That review no longer exists.");
    if (user.role !== "ADMIN") await assertMemberRsvpOpen(review, new Date());
    else if (sessionStart(dateKeyFromDbDate(review.date)) <= new Date()) return fail("This session has already started.");

    await addAttendee(reviewId, user.id);
    revalidatePath("/", "layout");
    return ok("You're in.");
  } catch (err) {
    if (isUniqueViolation(err)) return fail("Already on the attendee list.");
    return handle(err);
  }
}

export async function leaveReview(reviewId: string): Promise<ActionResult> {
  try {
    const user = await actor();
    const review = await db.review.findUnique({ where: { id: reviewId }, select: { monthKey: true, date: true } });
    if (!review) return fail("That review no longer exists.");
    if (user.role !== "ADMIN") await assertMemberRsvpOpen(review, new Date());

    const { count } = await db.attendance.deleteMany({ where: { reviewId, userId: user.id, status: "BOOKED" } });
    if (count === 0) return fail("You're not booked on this review.");
    revalidatePath("/", "layout");
    return ok("RSVP cancelled.");
  } catch (err) {
    return handle(err);
  }
}

// ── Admin: manage attendees on someone's behalf ───────────────────────────────

export async function adminAddAttendee(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await actor();
    if (user.role !== "ADMIN") return fail("Only admins can add attendees.");
    const reviewId = String(formData.get("reviewId") ?? "");
    const userId = String(formData.get("userId") ?? "");
    if (!userId) return fail("Pick a member.");
    const member = await db.user.findUnique({ where: { id: userId }, select: { active: true } });
    if (!member?.active) return fail("That member doesn't exist or is deactivated.");

    await addAttendee(reviewId, userId);
    revalidatePath("/", "layout");
    return ok("Attendee added.");
  } catch (err) {
    if (isUniqueViolation(err)) return fail("Already on the attendee list.");
    return handle(err);
  }
}

export async function adminRemoveAttendee(attendanceId: string): Promise<ActionResult> {
  try {
    const user = await actor();
    if (user.role !== "ADMIN") return fail("Only admins can remove attendees.");
    await db.attendance.delete({ where: { id: attendanceId } });
    revalidatePath("/", "layout");
    return ok("Attendee removed.");
  } catch (err) {
    return handle(err);
  }
}

// ── Host check-in ─────────────────────────────────────────────────────────────

const CHECK_IN_STATUSES: AttendanceStatus[] = ["BOOKED", "ATTENDED", "NO_SHOW"];

export async function markAttendance(attendanceId: string, status: AttendanceStatus): Promise<ActionResult> {
  try {
    const user = await actor();
    if (!CHECK_IN_STATUSES.includes(status)) return fail("Unknown status.");
    const attendance = await db.attendance.findUnique({
      where: { id: attendanceId },
      include: { review: { select: { hostId: true, date: true } } },
    });
    if (!attendance) return fail("That RSVP no longer exists.");
    const isHost = attendance.review.hostId === user.id;
    if (!isHost && user.role !== "ADMIN") return fail("Only the host or an admin can take attendance.");
    if (sessionStart(dateKeyFromDbDate(attendance.review.date)) > new Date()) {
      return fail("Check-in opens when the session starts at 11:00 WAT.");
    }

    await db.attendance.update({
      where: { id: attendanceId },
      data:
        status === "BOOKED"
          ? { status, checkedInAt: null, checkedInById: null }
          : { status, checkedInAt: new Date(), checkedInById: user.id },
    });
    revalidatePath("/", "layout");
    return ok();
  } catch (err) {
    return handle(err);
  }
}

export async function markAllAttended(reviewId: string): Promise<ActionResult> {
  try {
    const user = await actor();
    const review = await db.review.findUnique({ where: { id: reviewId }, select: { hostId: true, date: true } });
    if (!review) return fail("That review no longer exists.");
    if (review.hostId !== user.id && user.role !== "ADMIN") return fail("Only the host or an admin can take attendance.");
    if (sessionStart(dateKeyFromDbDate(review.date)) > new Date()) return fail("Check-in opens when the session starts at 11:00 WAT.");
    const { count } = await db.attendance.updateMany({
      where: { reviewId, status: "BOOKED" },
      data: { status: "ATTENDED", checkedInAt: new Date(), checkedInById: user.id },
    });
    revalidatePath("/", "layout");
    return ok(count ? `Marked ${count} as attended.` : "Everyone is already checked in.");
  } catch (err) {
    return handle(err);
  }
}
