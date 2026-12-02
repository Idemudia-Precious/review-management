"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { firstError, passwordChangeSchema } from "@/lib/validation";

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await signIn("credentials", {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirectTo: "/calendar",
    });
    return ok();
  } catch (err) {
    if (err instanceof AuthError) {
      return fail(err.type === "CredentialsSignin" ? "Email or password is incorrect." : "Couldn't sign you in. Try again.");
    }
    throw err; // NEXT_REDIRECT on success
  }
}

export async function logout(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

export async function changePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Your session has expired. Sign in again.");
  const parsed = passwordChangeSchema.safeParse({
    current: String(formData.get("current") ?? ""),
    next: String(formData.get("next") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return fail(firstError(parsed.error));
  const record = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(parsed.data.current, record.passwordHash))) return fail("Current password is incorrect.");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(parsed.data.next, 12) } });
  return ok("Password updated.");
}
