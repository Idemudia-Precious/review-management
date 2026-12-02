import Link from "next/link";
import { FileText, Plus, Presentation } from "lucide-react";
import { ActionButton } from "@/components/client/action-button";
import { Badge } from "@/components/ui/badge";
import { joinReview } from "@/lib/actions/attendance";
import { cn } from "@/lib/cn";
import { projectsLabel } from "@/lib/projects";
import type { CalendarReview } from "@/lib/queries";
import { dayOfMonth, formatDateShort, todayDateKey, weekdayIndex, weekdaysInMonth, type DateKey, type MonthKey } from "@/lib/time";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export type CalendarViewer = {
  isAdmin: boolean;
  /** Members may claim a day (month open, not already hosting). */
  canClaim: boolean;
  /** Members may RSVP in this month right now (lock / late-RSVP rules). */
  rsvpOpen: boolean;
};

export function CalendarGrid({
  monthKey,
  reviews,
  viewer,
  now,
}: {
  monthKey: MonthKey;
  reviews: CalendarReview[];
  viewer: CalendarViewer;
  now: Date;
}) {
  const days = weekdaysInMonth(monthKey);
  const byDate = new Map(reviews.map((r) => [r.dateKey, r]));
  const leading = days.length ? weekdayIndex(days[0]) - 1 : 0;
  const today = todayDateKey(now);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="hidden grid-cols-5 border-b border-border bg-surface-2 md:grid">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-3 py-1.5 text-[11px] font-medium tracking-wide text-faint uppercase">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-px bg-border md:grid-cols-5">
        {Array.from({ length: leading }, (_, i) => (
          <div key={`pad-${i}`} className="hidden bg-surface-2/60 md:block" />
        ))}
        {days.map((dateKey) => (
          <DayCell
            key={dateKey}
            monthKey={monthKey}
            dateKey={dateKey}
            review={byDate.get(dateKey) ?? null}
            viewer={viewer}
            isToday={dateKey === today}
            isPast={dateKey < today}
          />
        ))}
        {Array.from({ length: (5 - ((leading + days.length) % 5)) % 5 }, (_, i) => (
          <div key={`trail-${i}`} className="hidden bg-surface-2/60 md:block" />
        ))}
      </div>
    </div>
  );
}

function DayCell({
  monthKey,
  dateKey,
  review,
  viewer,
  isToday,
  isPast,
}: {
  monthKey: MonthKey;
  dateKey: DateKey;
  review: CalendarReview | null;
  viewer: CalendarViewer;
  isToday: boolean;
  isPast: boolean;
}) {
  return (
    <div className={cn("flex min-h-[132px] flex-col bg-surface p-2.5", isPast && !review && "bg-surface-2/50")}>
      <div className="mb-2 flex items-center justify-between">
        <span
          className={cn(
            "grid h-5 min-w-5 place-items-center rounded px-1 text-[12px] font-medium tabular-nums",
            isToday ? "bg-accent text-accent-fg" : isPast ? "text-faint" : "text-muted",
          )}
        >
          <span className="md:hidden">{formatDateShort(dateKey)}</span>
          <span className="hidden md:inline">{dayOfMonth(dateKey)}</span>
        </span>
        {review?.started && review.hasMinutes && (
          <span title="Minutes recorded" className="text-faint">
            <FileText className="size-3.5" />
          </span>
        )}
      </div>

      {review ? (
        <ReviewCell monthKey={monthKey} review={review} viewer={viewer} />
      ) : viewer.isAdmin ? (
        isPast ? (
          <EmptyDay label="No review" />
        ) : (
          <ClaimLink monthKey={monthKey} dateKey={dateKey} label="Assign host" />
        )
      ) : viewer.canClaim && !isPast ? (
        <ClaimLink monthKey={monthKey} dateKey={dateKey} label="Host this day" />
      ) : (
        <EmptyDay label={isPast ? "No review" : "No host"} />
      )}
    </div>
  );
}

function EmptyDay({ label }: { label: string }) {
  return <p className="text-[12px] text-faint">{label}</p>;
}

function ClaimLink({ monthKey, dateKey, label }: { monthKey: MonthKey; dateKey: DateKey; label: string }) {
  return (
    <Link
      href={`/calendar?month=${monthKey}&claim=${dateKey}`}
      scroll={false}
      className="group flex flex-1 items-center justify-center gap-1 rounded-md border border-dashed border-border-strong text-[12px] text-muted transition-colors hover:border-fg/40 hover:bg-surface-2 hover:text-fg"
    >
      <Plus className="size-3.5" />
      {label}
    </Link>
  );
}

function ReviewCell({ monthKey, review, viewer }: { monthKey: MonthKey; review: CalendarReview; viewer: CalendarViewer }) {
  const full = review.taken >= review.cap;
  const pct = Math.min(100, Math.round((review.taken / review.cap) * 100));

  return (
    <div className="flex flex-1 flex-col">
      <Link href={`/calendar?month=${monthKey}&review=${review.id}`} scroll={false} className="group -m-1 flex-1 rounded p-1 hover:bg-surface-2">
        <p className="line-clamp-2 text-[13px] leading-snug font-medium group-hover:underline group-hover:underline-offset-2">{projectsLabel(review.projects)}</p>
        <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-muted">
          {review.host.name}
          {review.pptUrl && <Presentation className="size-3 shrink-0 text-faint" aria-label="Slides shared" />}
        </p>
      </Link>

      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] tabular-nums">
          <span className={cn(full ? "text-fg" : "text-muted")}>
            {review.taken} / {review.cap} spots filled
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-surface-3">
          <div className={cn("h-full rounded-full", full ? "bg-fg" : "bg-fg/50")} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center gap-1.5">
          <CellAction review={review} viewer={viewer} full={full} />
        </div>
      </div>
    </div>
  );
}

function CellAction({ review, viewer, full }: { review: CalendarReview; viewer: CalendarViewer; full: boolean }) {
  if (review.isMine) return <Badge tone="solid">Hosting</Badge>;
  if (review.myStatus === "ATTENDED") return <Badge tone="green" dot>Attended</Badge>;
  if (review.myStatus === "NO_SHOW") return <Badge tone="red" dot>No-show</Badge>;
  if (review.myStatus === "BOOKED") return <Badge tone="blue" dot>{review.started ? "Booked" : "Joined"}</Badge>;
  if (review.started) return <span className="text-[11px] text-faint">Session closed</span>;
  if (full) {
    return (
      <button disabled className="h-6 rounded border border-border px-2 text-[11px] text-faint">
        Full
      </button>
    );
  }
  const canJoin = viewer.isAdmin || viewer.rsvpOpen;
  return (
    <ActionButton
      action={joinReview.bind(null, review.id)}
      size="sm"
      variant="secondary"
      className="h-6 px-2 text-[11px]"
      disabled={!canJoin}
      title={canJoin ? undefined : "Sign-ups for this month are locked"}
    >
      {canJoin ? "Join review" : "Locked"}
    </ActionButton>
  );
}
