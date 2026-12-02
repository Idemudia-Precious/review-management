"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { SETTINGS_ID, getSettings } from "@/lib/settings";
import { ActionError, fail, ok, type ActionResult } from "@/lib/action-result";
import { firstError, memberSchema, settingsSchema } from "@/lib/validation";
import { isNotFound, isUniqueViolation } from "@/lib/prisma-errors";
import { formatInstant, isMonthKey, lockInstant } from "@/lib/time";

async function requireAdminActor() {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("Your session has expired. Sign in again.");
  if (user.role !== "ADMIN") throw new ActionError("Admins only.");
  return user;
}

function handle(err: unknown): ActionResult {
  if (err instanceof ActionError) return fail(err.message);
  if (isNotFound(err)) return fail("Record not found.");
  console.error(err);
  return fail("Something went wrong. Try again.");
}

export async function updateSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdminActor();
    const parsed = settingsSchema.safeParse({
      meetingLink: String(formData.get("meetingLink") ?? ""),
      attendeeCap: formData.get("attendeeCap"),
      allowLateRsvp: formData.get("allowLateRsvp") === "on",
    });
    if (!parsed.success) return fail(firstError(parsed.error));
    await getSettings();
    await db.settings.update({ where: { id: SETTINGS_ID }, data: parsed.data });
    revalidatePath("/", "layout");
    return ok("Settings saved.");
  } catch (err) {
    return handle(err);
  }
}

/** Re-open a locked month until a given number of hours from now. */
export async function setMonthOverride(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdminActor();
    const monthKey = String(formData.get("monthKey") ?? "");
    const hours = Number(formData.get("hours"));
    if (!isMonthKey(monthKey)) return fail("Pick a month.");
    if (!Number.isInteger(hours) || hours < 1 || hours > 24 * 14) return fail("Choose between 1 hour and 14 days.");
    const now = new Date();
    if (now < lockInstant(monthKey)) return fail("That month isn't locked yet; no override needed.");
    const unlockedUntil = new Date(now.getTime() + hours * 3_600_000);
    await db.monthOverride.upsert({
      where: { monthKey },
      update: { unlockedUntil, createdById: admin.id },
      create: { monthKey, unlockedUntil, createdById: admin.id },
    });
    revalidatePath("/", "layout");
    return ok(`Re-opened until ${formatInstant(unlockedUntil)}.`);
  } catch (err) {
    return handle(err);
  }
}

export async function clearMonthOverride(monthKey: string): Promise<ActionResult> {
  try {
    await requireAdminActor();
    await db.monthOverride.deleteMany({ where: { monthKey } });
    revalidatePath("/", "layout");
    return ok("Override removed.");
  } catch (err) {
    return handle(err);
  }
}

// ── Members ───────────────────────────────────────────────────────────────────

export async function createMember(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdminActor();
    const parsed = memberSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      role: String(formData.get("role") ?? "MEMBER"),
    });
    if (!parsed.success) return fail(firstError(parsed.error));
    const { password, ...rest } = parsed.data;
    await db.user.create({ data: { ...rest, passwordHash: await bcrypt.hash(password, 12) } });
    revalidatePath("/", "layout");
    return ok(`${rest.name} added. Share the temporary password with them directly.`);
  } catch (err) {
    if (isUniqueViolation(err, "email")) return fail("A member with that email already exists.");
    return handle(err);
  }
}

async function assertNotLastAdmin(userId: string) {
  const target = await db.user.findUnique({ where: { id: userId }, select: { role: true, active: true } });
  if (!target) throw new ActionError("Member not found.");
  if (target.role !== "ADMIN" || !target.active) return;
  const admins = await db.user.count({ where: { role: "ADMIN", active: true } });
  if (admins <= 1) throw new ActionError("There must be at least one active admin.");
}

export async function setMemberRole(userId: string, role: Role): Promise<ActionResult> {
  try {
    const admin = await requireAdminActor();
    if (role !== "ADMIN" && role !== "MEMBER") return fail("Unknown role.");
    if (role === "MEMBER") {
      if (userId === admin.id) return fail("You can't remove your own admin role.");
      await assertNotLastAdmin(userId);
    }
    await db.user.update({ where: { id: userId }, data: { role } });
    revalidatePath("/", "layout");
    return ok("Role updated.");
  } catch (err) {
    return handle(err);
  }
}

export async function setMemberActive(userId: string, active: boolean): Promise<ActionResult> {
  try {
    const admin = await requireAdminActor();
    if (!active) {
      if (userId === admin.id) return fail("You can't deactivate yourself.");
      await assertNotLastAdmin(userId);
    }
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { active } });
      if (!active) {
        // Free their upcoming RSVPs so capacity goes back to the team.
        await tx.attendance.deleteMany({ where: { userId, status: "BOOKED", review: { date: { gte: new Date() } } } });
      }
    });
    revalidatePath("/", "layout");
    return ok(active ? "Member reactivated." : "Member deactivated; their upcoming RSVPs were released.");
  } catch (err) {
    return handle(err);
  }
}

export async function resetMemberPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdminActor();
    const userId = String(formData.get("userId") ?? "");
    const password = String(formData.get("password") ?? "");
    if (password.length < 8) return fail("Password must be at least 8 characters.");
    await db.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(password, 12) } });
    return ok("Password reset. Share it with them directly.");
  } catch (err) {
    return handle(err);
  }
}
