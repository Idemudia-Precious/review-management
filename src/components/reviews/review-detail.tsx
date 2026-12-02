import { CalendarPlus, Clock, ExternalLink, Lock, Presentation, Video } from "lucide-react";
import { ActionButton } from "@/components/client/action-button";
import { Badge } from "@/components/ui/badge";
import { ExternalButton, buttonClasses } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/panel";
import { Markdown } from "@/components/reviews/markdown";
import { AddAttendeeForm, CapForm, MinutesEditor, PptLinkForm, ReviewDetailsForm } from "@/components/reviews/review-forms";
import { adminRemoveAttendee, joinReview, leaveReview, markAllAttended, markAttendance } from "@/lib/actions/attendance";
import { releaseHostSlot } from "@/lib/actions/reviews";
import type { MonthWindow } from "@/lib/policy";
import type { ReviewDetailData } from "@/lib/queries";
import type { CurrentUser } from "@/lib/session";
import { cn } from "@/lib/cn";
import { formatDateLong, formatInstant, formatSessionWindow, sessionEnd, sessionStart } from "@/lib/time";
import { safeHref } from "@/lib/url";

type Props = {
  data: ReviewDetailData;
  viewer: CurrentUser;
  window: MonthWindow;
  members: { id: string; name: string }[];
  now: Date;
};

export function ReviewDetail({ data, viewer, window: w, members, now }: Props) {
  const { review, dateKey, settings, cap, taken } = data;
  const isAdmin = viewer.role === "ADMIN";
  const isHost = review.hostId === viewer.id;
  const canManage = isHost || isAdmin;
  const start = sessionStart(dateKey);
  const started = start <= now;
  const ended = sessionEnd(dateKey) <= now;
  const full = taken >= cap;
  const mine = review.attendances.find((a) => a.userId === viewer.id) ?? null;
  const memberRsvpOpen = !started && (w.open || settings.allowLateRsvp);
  const rsvpOpen = isAdmin ? !started : memberRsvpOpen;

  const meetingHref = safeHref(settings.meetingLink);
  const pptHref = safeHref(review.pptUrl);
  const attendeeIds = new Set(review.attendances.map((a) => a.userId));
  const addable = members.filter((m) => m.id !== review.hostId && !attendeeIds.has(m.id));
  const counts = {
    attended: review.attendances.filter((a) => a.status === "ATTENDED").length,
    noShow: review.attendances.filter((a) => a.status === "NO_SHOW").length,
    pending: review.attendances.filter((a) => a.status === "BOOKED").length,
  };

  return (
    <div className="divide-y divide-border">
      {/* Header */}
      <div className="space-y-3 px-5 py-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={ended ? "neutral" : started ? "amber" : "blue"} dot>
            {ended ? "Completed" : started ? "In session" : "Upcoming"}
          </Badge>
          {isHost && <Badge tone="solid">You&apos;re hosting</Badge>}
          {mine?.status === "BOOKED" && <Badge tone="blue">Booked</Badge>}
          {mine?.status === "ATTENDED" && <Badge tone="green">Attended</Badge>}
          {mine?.status === "NO_SHOW" && <Badge tone="red">No-show</Badge>}
        </div>
        <div>
          {review.projects.length === 1 ? (
            <h2 className="text-[17px] leading-snug font-semibold tracking-[-0.01em]">{review.projects[0]}</h2>
          ) : (
            <>
              <h2 className="text-[17px] leading-snug font-semibold tracking-[-0.01em]">{review.projects.length} projects</h2>
              <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-[14px] font-medium marker:text-faint">
                {review.projects.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ol>
            </>
          )}
          <p className="mt-1.5 text-[13px] text-muted">Hosted by {review.host.name}</p>
        </div>
        <p className="flex items-center gap-1.5 text-[13px] text-muted">
          <Clock className="size-3.5" />
          {formatDateLong(dateKey)} · {formatSessionWindow()}
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {meetingHref ? (
            <ExternalButton href={meetingHref} variant="primary">
              <Video className="size-3.5" /> Join meeting
            </ExternalButton>
          ) : (
            <span className={buttonClasses("secondary", "md", "pointer-events-none opacity-50")}>
              <Video className="size-3.5" /> No meeting link yet
            </span>
          )}
          {pptHref ? (
            <ExternalButton href={pptHref}>
              <Presentation className="size-3.5" /> Open slides <ExternalLink className="size-3 text-faint" />
            </ExternalButton>
          ) : (
            <span className={buttonClasses("secondary", "md", "pointer-events-none opacity-50")}>
              <Presentation className="size-3.5" /> Slides not shared
            </span>
          )}
          <a href={`/api/reviews/${review.id}/ics`} className={buttonClasses("ghost", "md")}>
            <CalendarPlus className="size-3.5" /> .ics
          </a>
        </div>
      </div>

      {/* RSVP */}
      <Section title="Attendance" aside={`${taken} / ${cap} spots filled`}>
        <ProgressBar value={taken} max={cap} className="mb-3" />
        {!isHost && (
          <div className="flex flex-wrap items-center gap-2">
            {mine ? (
              mine.status === "BOOKED" && !started ? (
                <ActionButton
                  action={leaveReview.bind(null, review.id)}
                  variant="secondary"
                  disabled={!rsvpOpen}
                  title={rsvpOpen ? undefined : "Sign-ups are locked"}
                  confirm="Cancel your RSVP for this review?"
                >
                  Cancel RSVP
                </ActionButton>
              ) : null
            ) : started ? (
              <span className="text-[12px] text-muted">Sign-ups closed when the session started.</span>
            ) : full ? (
              <button disabled className={buttonClasses("secondary", "md")}>
                Session full
              </button>
            ) : (
              <ActionButton action={joinReview.bind(null, review.id)} variant="primary" disabled={!rsvpOpen}>
                Join review
              </ActionButton>
            )}
            {!started && !rsvpOpen && !mine && (
              <span className="flex items-center gap-1 text-[12px] text-muted">
                <Lock className="size-3" /> Sign-ups closed {formatInstant(w.deadline)}
              </span>
            )}
          </div>
        )}

        {canManage && started && review.attendances.length > 0 && (
          <div className="mt-4 flex items-center justify-between rounded-md border border-border bg-surface-2 px-3 py-2 text-[12px]">
            <span className="text-muted">
              {counts.attended} attended · {counts.noShow} no-show · {counts.pending} unchecked
            </span>
            {counts.pending > 0 && (
              <ActionButton action={markAllAttended.bind(null, review.id)} size="sm">
                Mark rest attended
              </ActionButton>
            )}
          </div>
        )}

        <ul className="mt-3 divide-y divide-border rounded-md border border-border">
          {review.attendances.length === 0 && <li className="px-3 py-4 text-center text-[12px] text-faint">No one has joined yet.</li>}
          {review.attendances.map((a) => (
            <li key={a.id} className="flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[13px]">
                {a.user.name}
                {a.userId === viewer.id && <span className="text-faint"> (you)</span>}
              </span>
              {canManage && started ? (
                <CheckInToggle attendanceId={a.id} status={a.status} />
              ) : (
                <StatusBadge status={a.status} />
              )}
              {isAdmin && (
                <ActionButton
                  action={adminRemoveAttendee.bind(null, a.id)}
                  variant="ghost"
                  size="sm"
                  confirm={`Remove ${a.user.name} from this review?`}
                >
                  Remove
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
        {canManage && !started && review.attendances.length > 0 && (
          <p className="mt-2 text-[12px] text-faint">Check-in opens at {formatInstant(start)}.</p>
        )}
        {isAdmin && (
          <div className="mt-3">
            <AddAttendeeForm reviewId={review.id} members={addable} />
          </div>
        )}
      </Section>

      {/* Minutes */}
      <Section
        title="Meeting minutes"
        aside={
          review.minutesUpdatedAt
            ? `Updated ${formatInstant(review.minutesUpdatedAt)}${review.minutesUpdatedBy ? ` by ${review.minutesUpdatedBy.name}` : ""}`
            : undefined
        }
      >
        {canManage && (started || isAdmin) ? (
          <MinutesEditor reviewId={review.id} initial={review.minutes} />
        ) : review.minutes?.trim() ? (
          <Markdown>{review.minutes}</Markdown>
        ) : (
          <p className="text-[12px] text-faint">
            {started ? "The host hasn't posted minutes yet." : "Minutes are recorded by the host after the session."}
          </p>
        )}
      </Section>

      {/* Host / admin tools */}
      {canManage && (
        <Section title={isHost ? "Host tools" : "Admin tools"}>
          <div className="space-y-5">
            {isAdmin || w.open ? (
              !started || isAdmin ? (
                <ReviewDetailsForm reviewId={review.id} projects={review.projects} pptUrl={review.pptUrl} />
              ) : null
            ) : !started ? (
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-muted">Presentation link</p>
                <PptLinkForm reviewId={review.id} pptUrl={review.pptUrl} />
                <p className="text-[12px] text-faint">Projects are locked for this month. The slides link stays editable until 11:00 WAT.</p>
              </div>
            ) : null}

            {isAdmin && <CapForm reviewId={review.id} current={review.attendeeCap} defaultCap={settings.attendeeCap} />}

            {(isAdmin || (w.open && !started)) && (
              <div className="flex items-center justify-between gap-3 rounded-md border border-red-200 px-3 py-2.5 dark:border-red-900/60">
                <div>
                  <p className="text-[12px] font-medium">Release this slot</p>
                  <p className="text-[12px] text-muted">Deletes the review and its RSVPs.</p>
                </div>
                <ActionButton
                  action={releaseHostSlot.bind(null, review.id)}
                  variant="danger"
                  size="sm"
                  confirm="Release this host slot? All RSVPs for it will be removed."
                >
                  Release
                </ActionButton>
              </div>
            )}
            {isHost && !isAdmin && started && <p className="text-[12px] text-faint">The session has started; details are now final.</p>}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[12px] font-semibold tracking-wide text-muted uppercase">{title}</h3>
        {aside && <span className="text-right text-[11px] text-faint tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function StatusBadge({ status }: { status: "BOOKED" | "ATTENDED" | "NO_SHOW" }) {
  if (status === "ATTENDED") return <Badge tone="green" dot>Attended</Badge>;
  if (status === "NO_SHOW") return <Badge tone="red" dot>No-show</Badge>;
  return <Badge dot>Booked</Badge>;
}

function CheckInToggle({ attendanceId, status }: { attendanceId: string; status: "BOOKED" | "ATTENDED" | "NO_SHOW" }) {
  const option = (value: "ATTENDED" | "NO_SHOW", label: string) => {
    const active = status === value;
    return (
      <ActionButton
        action={markAttendance.bind(null, attendanceId, active ? "BOOKED" : value)}
        size="sm"
        variant="ghost"
        quiet
        title={active ? "Click to clear" : undefined}
        className={cn(
          "h-6 rounded-none px-2 text-[11px]",
          active && value === "ATTENDED" && "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400",
          active && value === "NO_SHOW" && "bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-400",
        )}
      >
        {label}
      </ActionButton>
    );
  };
  return (
    <div className="flex overflow-hidden rounded-md border border-border">
      {option("ATTENDED", "Attended")}
      <span className="w-px bg-border" />
      {option("NO_SHOW", "No-show")}
    </div>
  );
}
