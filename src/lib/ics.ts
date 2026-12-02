import "server-only";
import { createEvent } from "ics";
import { SESSION_DURATION_MIN, sessionStart, type DateKey } from "@/lib/time";
import { projectsLabel } from "@/lib/projects";
import { appUrl } from "@/lib/url";

export type InviteInput = {
  reviewId: string;
  dateKey: DateKey;
  projects: string[];
  hostName: string;
  pptUrl: string | null;
  meetingLink: string | null;
  updatedAt: Date;
};

/**
 * Builds an .ics for a review session (11:00–12:00 Africa/Lagos).
 * Times are emitted in UTC (10:00Z) which every calendar client converts to the
 * viewer's zone; the UID is stable per review so re-sent invites update in place.
 */
export function buildReviewIcs(input: InviteInput): string {
  const description = [
    `Host: ${input.hostName}`,
    ...(input.projects.length > 1 ? [`Projects:\n${input.projects.map((p, i) => `  ${i + 1}. ${p}`).join("\n")}`] : []),
    input.pptUrl ? `Presentation: ${input.pptUrl}` : "Presentation: not shared yet",
    input.meetingLink ? `Join: ${input.meetingLink}` : "Meeting link: to be shared by the admin",
    `Details: ${appUrl(`/reviews/${input.reviewId}`)}`,
  ].join("\n");

  const { error, value } = createEvent({
    uid: `review-${input.reviewId}@peer-reviews`,
    method: "PUBLISH",
    sequence: Math.floor(input.updatedAt.getTime() / 1000) % 2_000_000_000,
    title: `Peer review: ${projectsLabel(input.projects)} (${input.hostName})`,
    description,
    location: input.meetingLink ?? "Online",
    url: input.meetingLink ?? appUrl(`/reviews/${input.reviewId}`),
    start: sessionStart(input.dateKey).getTime(),
    startInputType: "utc",
    startOutputType: "utc",
    duration: { minutes: SESSION_DURATION_MIN },
    status: "CONFIRMED",
    busyStatus: "BUSY",
    productId: "peer-reviews/ics",
    alarms: [{ action: "display", description: "Peer review starts in 15 minutes", trigger: { minutes: 15, before: true } }],
  });
  if (error || !value) throw error ?? new Error("Failed to build calendar invite");
  return value;
}

export function icsFilename(dateKey: DateKey): string {
  return `peer-review-${dateKey}.ics`;
}
