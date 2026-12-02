"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, type CurrentUser } from "@/lib/session";
import { getMonthWindow } from "@/lib/policy";
import { ActionError, fail, ok, type ActionResult } from "@/lib/action-result";
import { firstError, hostSlotSchema, minutesSchema, pptSchema, reviewDetailsSchema } from "@/lib/validation";
import { isNotFound, isUniqueViolation } from "@/lib/prisma-errors";
import { MAX_ATTENDEE_CAP, MIN_ATTENDEE_CAP } from "@/lib/settings";
import {
  dateKeyFromDbDate,
  dbDateFromDateKey,
  formatDateLong,
  formatInstant,
  isDateKey,
  isWeekday,
  monthKeyOf,
  sessionStart,
  todayDateKey,
} from "@/lib/time";

async function actor(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("Your session has expired. Sign in again.");
  return user;
}

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

function handle(err: unknown): ActionResult {
  if (err instanceof ActionError) return fail(err.message);
  if (isNotFound(err)) return fail("That review no longer exists.");
  console.error(err);
  return fail("Something went wrong. Try again.");
}

function refresh() {
  revalidatePath("/", "layout");
}

// ── Claim a host slot ─────────────────────────────────────────────────────────

export async function claimHostSlot(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await actor();
    const parsed = hostSlotSchema.safeParse({
      dateKey: str(formData, "dateKey"),
      projectTitle: str(formData, "projectTitle"),
      focus: str(formData, "focus"),
      pptUrl: str(formData, "pptUrl"),
    });
    if (!parsed.success) return fail(firstError(parsed.error));
    const { dateKey, projectTitle, focus, pptUrl } = parsed.data;

    if (!isDateKey(dateKey) || !isWeekday(dateKey)) return fail("Reviews run Monday to Friday only.");

    const isAdmin = user.role === "ADMIN";
    const requestedHostId = str(formData, "hostId");
    const hostId = isAdmin && requestedHostId ? requestedHostId : user.id;
    const monthKey = monthKeyOf(dateKey);
    const now = new Date();

    if (!isAdmin) {
      if (dateKey < todayDateKey(now) || sessionStart(dateKey) <= now) return fail("That date has already passed.");
      const window = await getMonthWindow(monthKey, now);
      if (window.tooFarAhead) return fail("That month isn't open for planning yet.");
      if (!window.open) return fail(`Host selection for this month closed on ${formatInstant(window.deadline)}. Ask an admin to make changes.`);
    }

    await db.$transaction(async (tx) => {
      const host = await tx.user.findUnique({ where: { id: hostId }, select: { id: true, active: true } });
      if (!host || !host.active) throw new ActionError("That member doesn't exist or is deactivated.");

      const [taken, existing] = await Promise.all([
        tx.review.findUnique({ where: { date: dbDateFromDateKey(dateKey) }, select: { id: true } }),
        tx.review.findUnique({ where: { hostId_monthKey: { hostId, monthKey } }, select: { date: true } }),
      ]);
      if (taken) throw new ActionError("Someone just claimed that day. Pick another.");
      if (existing) {
        throw new ActionError(
          `${hostId === user.id ? "You're" : "That member is"} already hosting on ${formatDateLong(dateKeyFromDbDate(existing.date))}.`,
        );
      }

      await tx.review.create({
        data: { date: dbDateFromDateKey(dateKey), monthKey, hostId, projectTitle, focus, pptUrl },
      });
    });

    refresh();
    return ok("Host slot booked.");
  } catch (err) {
    if (isUniqueViolation(err, "date")) return fail("Someone just claimed that day. Pick another.");
    if (isUniqueViolation(err, "hostId")) return fail("You already host a review this month.");
    return handle(err);
  }
}

// ── Edit details (title / focus / slides) ─────────────────────────────────────

async function loadReviewForHostOrAdmin(reviewId: string, user: CurrentUser) {
  const review = await db.review.findUnique({ where: { id: reviewId } });
  if (!review) throw new ActionError("That review no longer exists.");
  const isHost = review.hostId === user.id;
  if (!isHost && user.role !== "ADMIN") throw new ActionError("Only the host or an admin can do that.");
  return { review, isHost, isAdmin: user.role === "ADMIN" };
}

export async function updateReviewDetails(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await actor();
    const parsed = reviewDetailsSchema.safeParse({
      reviewId: str(formData, "reviewId"),
      projectTitle: str(formData, "projectTitle"),
      focus: str(formData, "focus"),
      pptUrl: str(formData, "pptUrl"),
    });
    if (!parsed.success) return fail(firstError(parsed.error));
    const { reviewId, projectTitle, focus, pptUrl } = parsed.data;
    const { review, isAdmin } = await loadReviewForHostOrAdmin(reviewId, user);

    if (!isAdmin) {
      const window = await getMonthWindow(review.monthKey);
      if (!window.open) {
        // After the lock, hosts may still change the slides link before the session.
        if (projectTitle !== review.projectTitle || focus !== review.focus) {
          return fail("Title and focus are locked for this month. You can still update the slides link.");
        }
      }
      if (sessionStart(dateKeyFromDbDate(review.date)) <= new Date() && pptUrl !== review.pptUrl) {
        return fail("The session has started; the slides link can no longer be changed.");
      }
    }

    await db.review.update({ where: { id: reviewId }, data: { projectTitle, focus, pptUrl } });
    refresh();
    return ok("Saved.");
  } catch (err) {
    return handle(err);
  }
}

export async function updatePptLink(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await actor();
    const parsed = pptSchema.safeParse({ reviewId: str(formData, "reviewId"), pptUrl: str(formData, "pptUrl") });
    if (!parsed.success) return fail(firstError(parsed.error));
    const { review, isAdmin } = await loadReviewForHostOrAdmin(parsed.data.reviewId, user);
    if (!isAdmin && sessionStart(dateKeyFromDbDate(review.date)) <= new Date()) {
      return fail("The session has started; the slides link can no longer be changed.");
    }
    await db.review.update({ where: { id: review.id }, data: { pptUrl: parsed.data.pptUrl } });
    refresh();
    return ok(parsed.data.pptUrl ? "Slides link saved." : "Slides link removed.");
  } catch (err) {
    return handle(err);
  }
}

// ── Release a host slot ───────────────────────────────────────────────────────

export async function releaseHostSlot(reviewId: string): Promise<ActionResult> {
  try {
    const user = await actor();
    const { review, isAdmin } = await loadReviewForHostOrAdmin(reviewId, user);
    const dateKey = dateKeyFromDbDate(review.date);

    if (!isAdmin) {
      const window = await getMonthWindow(review.monthKey);
      if (!window.open) return fail("This month is locked. Ask an admin to release your slot.");
      if (sessionStart(dateKey) <= new Date()) return fail("This session has already started.");
    }

    await db.review.delete({ where: { id: reviewId } });

    refresh();
    return ok("Host slot released.");
  } catch (err) {
    return handle(err);
  }
}

// ── Per-session attendee cap (admin) ──────────────────────────────────────────

export async function setReviewCap(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await actor();
    if (user.role !== "ADMIN") return fail("Only admins can change capacity.");
    const reviewId = str(formData, "reviewId");
    const raw = str(formData, "attendeeCap").trim();
    const cap = raw === "" ? null : z.coerce.number().int().min(MIN_ATTENDEE_CAP).max(MAX_ATTENDEE_CAP).safeParse(raw);
    if (cap && !cap.success) return fail(`Capacity must be between ${MIN_ATTENDEE_CAP} and ${MAX_ATTENDEE_CAP}.`);

    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Review" WHERE id = ${reviewId} FOR UPDATE`;
      const booked = await tx.attendance.count({ where: { reviewId, status: { not: "NO_SHOW" } } });
      if (cap && cap.data < booked) throw new ActionError(`${booked} people are already booked; capacity can't go below that.`);
      await tx.review.update({ where: { id: reviewId }, data: { attendeeCap: cap ? cap.data : null } });
    });
    refresh();
    return ok(cap ? `Capacity set to ${cap.data}.` : "Capacity reset to the default.");
  } catch (err) {
    return handle(err);
  }
}

// ── Meeting minutes ───────────────────────────────────────────────────────────

export async function saveMinutes(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await actor();
    const parsed = minutesSchema.safeParse({ reviewId: str(formData, "reviewId"), minutes: str(formData, "minutes") });
    if (!parsed.success) return fail(firstError(parsed.error));
    const { review, isAdmin } = await loadReviewForHostOrAdmin(parsed.data.reviewId, user);
    if (!isAdmin && sessionStart(dateKeyFromDbDate(review.date)) > new Date()) {
      return fail("Minutes open once the session starts at 11:00 WAT.");
    }
    const minutes = parsed.data.minutes.trim();
    await db.review.update({
      where: { id: review.id },
      data: { minutes: minutes || null, minutesUpdatedAt: new Date(), minutesUpdatedById: user.id },
    });
    refresh();
    return ok("Minutes saved.");
  } catch (err) {
    return handle(err);
  }
}
