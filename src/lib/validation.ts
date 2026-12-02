import { z } from "zod";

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

export const hostSlotSchema = z.object({
  dateKey: z.string(),
  projectTitle: z.string().trim().min(3, "Project title is too short").max(140),
  focus: z.string().trim().min(10, "Describe the review focus in a sentence or two").max(500),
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
