import "server-only";
import type { AttendanceStatus, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { effectiveCap, getSettings } from "@/lib/settings";
import { computeQuota, type Quota } from "@/lib/quota";
import { dateKeyFromDbDate, sessionStart, type DateKey, type MonthKey } from "@/lib/time";

export type CalendarReview = {
  id: string;
  dateKey: DateKey;
  projectTitle: string;
  focus: string;
  pptUrl: string | null;
  host: { id: string; name: string };
  cap: number;
  taken: number;
  myStatus: AttendanceStatus | null;
  isMine: boolean;
  started: boolean;
  hasMinutes: boolean;
};

export async function getMonthReviews(monthKey: MonthKey, userId: string, now = new Date()): Promise<CalendarReview[]> {
  const [reviews, settings] = await Promise.all([
    db.review.findMany({
      where: { monthKey },
      orderBy: { date: "asc" },
      select: {
        id: true,
        date: true,
        projectTitle: true,
        focus: true,
        pptUrl: true,
        attendeeCap: true,
        minutes: true,
        host: { select: { id: true, name: true } },
        attendances: { select: { userId: true, status: true } },
      },
    }),
    getSettings(),
  ]);

  return reviews.map((r) => {
    const dateKey = dateKeyFromDbDate(r.date);
    const mine = r.attendances.find((a) => a.userId === userId);
    return {
      id: r.id,
      dateKey,
      projectTitle: r.projectTitle,
      focus: r.focus,
      pptUrl: r.pptUrl,
      host: r.host,
      cap: effectiveCap(r, settings),
      taken: r.attendances.filter((a) => a.status !== "NO_SHOW").length,
      myStatus: mine?.status ?? null,
      isMine: r.host.id === userId,
      started: sessionStart(dateKey) <= now,
      hasMinutes: Boolean(r.minutes?.trim()),
    };
  });
}

export async function getUserQuota(monthKey: MonthKey, userId: string): Promise<Quota> {
  const [totalReviews, attendances] = await Promise.all([
    db.review.count({ where: { monthKey } }),
    db.attendance.findMany({ where: { userId, review: { monthKey } }, select: { status: true } }),
  ]);
  return computeQuota(totalReviews, attendances.map((a) => a.status));
}

export async function getUserHostSlot(monthKey: MonthKey, userId: string) {
  const review = await db.review.findUnique({
    where: { hostId_monthKey: { hostId: userId, monthKey } },
    select: { id: true, date: true, projectTitle: true },
  });
  return review ? { id: review.id, dateKey: dateKeyFromDbDate(review.date), projectTitle: review.projectTitle } : null;
}

export type TeamRow = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  hostDateKey: DateKey | null;
  hostReviewId: string | null;
  projectTitle: string | null;
  quota: Quota;
};

export async function getTeamStats(monthKey: MonthKey): Promise<{ rows: TeamRow[]; totalReviews: number }> {
  const [users, reviews] = await Promise.all([
    db.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, role: true } }),
    db.review.findMany({
      where: { monthKey },
      select: { id: true, date: true, hostId: true, projectTitle: true, attendances: { select: { userId: true, status: true } } },
    }),
  ]);

  const statusesByUser = new Map<string, AttendanceStatus[]>();
  const hostByUser = new Map<string, (typeof reviews)[number]>();
  for (const r of reviews) {
    hostByUser.set(r.hostId, r);
    for (const a of r.attendances) {
      const list = statusesByUser.get(a.userId) ?? [];
      list.push(a.status);
      statusesByUser.set(a.userId, list);
    }
  }

  const rows = users.map<TeamRow>((u) => {
    const hosted = hostByUser.get(u.id);
    return {
      userId: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      hostDateKey: hosted ? dateKeyFromDbDate(hosted.date) : null,
      hostReviewId: hosted?.id ?? null,
      projectTitle: hosted?.projectTitle ?? null,
      quota: computeQuota(reviews.length, statusesByUser.get(u.id) ?? []),
    };
  });

  return { rows, totalReviews: reviews.length };
}

export async function getReviewDetail(reviewId: string) {
  const [review, settings] = await Promise.all([
    db.review.findUnique({
      where: { id: reviewId },
      include: {
        host: { select: { id: true, name: true, email: true } },
        minutesUpdatedBy: { select: { name: true } },
        attendances: {
          orderBy: { createdAt: "asc" },
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    }),
    getSettings(),
  ]);
  if (!review) return null;
  const dateKey = dateKeyFromDbDate(review.date);
  return {
    review,
    dateKey,
    settings,
    cap: effectiveCap(review, settings),
    taken: review.attendances.filter((a) => a.status !== "NO_SHOW").length,
  };
}

export type ReviewDetailData = NonNullable<Awaited<ReturnType<typeof getReviewDetail>>>;

export async function getActiveMembers() {
  return db.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}
