import { z } from "zod";
import { MAX_PROJECTS } from "@/lib/projects";

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .url({ protocol: /^https?$/, error: "Enter a full http(s) link" })
      .nullable(),
  );

/** Blank rows are ignored; at least one project title is required. */
const projectsSchema = z
  .array(z.string().trim())
  .transform((list) => list.filter(Boolean))
  .pipe(
    z
      .array(z.string().min(3, "Each project title needs at least 3 characters").max(140, "Project titles are limited to 140 characters"))
      .min(1, "Add at least one project")
      .max(MAX_PROJECTS, `You can add up to ${MAX_PROJECTS} projects`),
  );

export const hostSlotSchema = z.object({
  dateKey: z.string(),
  projects: projectsSchema,
  pptUrl: optionalUrl,
});

export const reviewDetailsSchema = hostSlotSchema.omit({ dateKey: true }).extend({
  reviewId: z.string().min(1),
});

export const pptSchema = z.object({ reviewId: z.string().min(1), pptUrl: optionalUrl });

export const minutesSchema = z.object({
  reviewId: z.string().min(1),
  minutes: z.string().max(50_000, "Minutes are too long"),
});

export const settingsSchema = z.object({
  meetingLink: optionalUrl,
  attendeeCap: z.coerce.number().int().min(1).max(30),
  allowLateRsvp: z.boolean(),
});

export const memberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().transform((v) => v.toLowerCase().trim()),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  role: z.enum(["MEMBER", "ADMIN"]),
});

export const passwordChangeSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    next: z.string().min(8, "New password must be at least 8 characters").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}
