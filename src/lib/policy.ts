import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  addMonths,
  compareMonthKeys,
  currentMonthKey,
  displayDeadline,
  lockInstant,
  type MonthKey,
} from "@/lib/time";

type Client = Prisma.TransactionClient | typeof db;

/** How far ahead members may plan (current month + next N). */
export const MAX_MONTHS_AHEAD = 2;

export type MonthWindow = {
  monthKey: MonthKey;
  /** Instant the month locks (00:00 WAT on the 1st). */
  lockAt: Date;
  /** Shown to users as the deadline (23:59 WAT on the last day of the prior month). */
  deadline: Date;
  /** True when a member may claim/change host slots and RSVP. */
  open: boolean;
  /** Present when an admin re-opened the month after its lock. */
  overrideUntil: Date | null;
  /** True when the month is further out than members may plan. */
  tooFarAhead: boolean;
};

export async function getMonthWindow(
  monthKey: MonthKey,
  now: Date = new Date(),
  client: Client = db,
): Promise<MonthWindow> {
  const lockAt = lockInstant(monthKey);
  const tooFarAhead = compareMonthKeys(monthKey, addMonths(currentMonthKey(now), MAX_MONTHS_AHEAD)) > 0;
  const override = await client.monthOverride.findUnique({ where: { monthKey } });
  const overrideActive = override !== null && override.unlockedUntil.getTime() > now.getTime();
  const beforeLock = now.getTime() < lockAt.getTime();
  return {
    monthKey,
    lockAt,
    deadline: displayDeadline(monthKey),
    open: !tooFarAhead && (beforeLock || overrideActive),
    overrideUntil: overrideActive ? override.unlockedUntil : null,
    tooFarAhead,
  };
}
