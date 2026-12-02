import "server-only";
import type { Prisma, Settings } from "@prisma/client";
import { db } from "@/lib/db";

export const SETTINGS_ID = "global";
export const DEFAULT_ATTENDEE_CAP = 8;
export const MIN_ATTENDEE_CAP = 1;
export const MAX_ATTENDEE_CAP = 30;

type Client = Prisma.TransactionClient | typeof db;

export async function getSettings(client: Client = db): Promise<Settings> {
  return client.settings.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: { id: SETTINGS_ID, attendeeCap: DEFAULT_ATTENDEE_CAP },
  });
}

export function effectiveCap(review: { attendeeCap: number | null }, settings: Pick<Settings, "attendeeCap">) {
  return review.attendeeCap ?? settings.attendeeCap;
}
