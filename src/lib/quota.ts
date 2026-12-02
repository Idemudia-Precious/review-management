import type { AttendanceStatus } from "@prisma/client";

export const ATTENDANCE_RATIO = 0.5;

export type QuotaStatus = "COMPLETED" | "ON_TRACK" | "BELOW_QUOTA" | "NO_REVIEWS";

export type Quota = {
  totalReviews: number;
  required: number;
  /** RSVPs that still count: BOOKED + ATTENDED (no-shows excluded). */
  booked: number;
  verified: number;
  noShows: number;
  remaining: number;
  /** Verified attendance as a share of all reviews in the month (0–100). */
  attendancePct: number;
  status: QuotaStatus;
};

export function requiredAttendance(totalReviews: number): number {
  return Math.ceil(totalReviews * ATTENDANCE_RATIO);
}

export function computeQuota(totalReviews: number, statuses: AttendanceStatus[]): Quota {
  const required = requiredAttendance(totalReviews);
  const verified = statuses.filter((s) => s === "ATTENDED").length;
  const noShows = statuses.filter((s) => s === "NO_SHOW").length;
  const booked = statuses.length - noShows;
  const remaining = Math.max(0, required - booked);
  const attendancePct = totalReviews === 0 ? 0 : Math.round((verified / totalReviews) * 100);

  let status: QuotaStatus;
  if (totalReviews === 0) status = "NO_REVIEWS";
  else if (verified >= required) status = "COMPLETED";
  else if (booked >= required) status = "ON_TRACK";
  else status = "BELOW_QUOTA";

  return { totalReviews, required, booked, verified, noShows, remaining, attendancePct, status };
}
