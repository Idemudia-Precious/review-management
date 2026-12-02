import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/panel";
import type { Quota } from "@/lib/quota";
import { formatInstant, formatMonth, type MonthKey } from "@/lib/time";

export function QuotaStatusBadge({ quota }: { quota: Quota }) {
  switch (quota.status) {
    case "COMPLETED":
      return <Badge tone="green" dot>Completed</Badge>;
    case "ON_TRACK":
      return <Badge tone="blue" dot>On track</Badge>;
    case "BELOW_QUOTA":
      return <Badge tone="amber" dot>Below quota</Badge>;
    default:
      return <Badge>No reviews</Badge>;
  }
}

export function QuotaTracker({
  quota,
  monthKey,
  deadline,
  signupsOpen,
}: {
  quota: Quota;
  monthKey: MonthKey;
  deadline: Date;
  signupsOpen: boolean;
}) {
  const below = quota.status === "BELOW_QUOTA";
  const tone = quota.status === "COMPLETED" ? "green" : below ? (signupsOpen ? "amber" : "red") : "neutral";

  return (
    <section className="rounded-lg border border-border bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-[13px] font-semibold">Your attendance</h2>
          <p className="text-[12px] text-muted">{formatMonth(monthKey)} · 50% minimum</p>
        </div>
        <QuotaStatusBadge quota={quota} />
      </div>

      <div className="space-y-3 px-4 py-3.5">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-[22px] leading-none font-semibold tabular-nums">
              {quota.booked}
              <span className="text-[14px] font-normal text-faint"> / {quota.required}</span>
            </span>
            <span className="text-[12px] text-muted">booked of required</span>
          </div>
          <ProgressBar value={quota.booked} max={Math.max(quota.required, 1)} tone={tone} />
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border text-[12px]">
          <Stat label="Scheduled" value={quota.totalReviews} />
          <Stat label="Required" value={quota.required} />
          <Stat label="Verified" value={quota.verified} />
          <Stat label="Still needed" value={quota.remaining} emphasise={quota.remaining > 0} />
        </dl>

        {quota.totalReviews === 0 ? (
          <p className="text-[12px] text-muted">No reviews scheduled yet. Your target appears once hosts claim days.</p>
        ) : below ? (
          <p className={`flex gap-1.5 text-[12px] ${signupsOpen ? "text-amber-700 dark:text-amber-400" : "text-red-700 dark:text-red-400"}`}>
            <AlertTriangle className="mt-px size-3.5 shrink-0" />
            {signupsOpen
              ? `Join ${quota.remaining} more ${quota.remaining === 1 ? "review" : "reviews"} before ${formatInstant(deadline)}.`
              : `Sign-ups are closed and you're ${quota.remaining} short. Talk to an admin.`}
          </p>
        ) : quota.status === "COMPLETED" ? (
          <p className="flex gap-1.5 text-[12px] text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="mt-px size-3.5 shrink-0" />
            Quota met with verified attendance.
          </p>
        ) : (
          <p className="text-[12px] text-muted">
            Enough bookings to meet quota. {quota.verified} of {quota.required} verified so far.
          </p>
        )}
        {quota.noShows > 0 && <p className="text-[12px] text-red-700 dark:text-red-400">{quota.noShows} no-show{quota.noShows > 1 ? "s" : ""} this month don&apos;t count.</p>}
      </div>
    </section>
  );
}

function Stat({ label, value, emphasise }: { label: string; value: number; emphasise?: boolean }) {
  return (
    <div className="bg-surface px-2.5 py-2">
      <dt className="text-faint">{label}</dt>
      <dd className={`mt-0.5 text-[14px] font-medium tabular-nums ${emphasise ? "text-amber-700 dark:text-amber-400" : ""}`}>{value}</dd>
    </div>
  );
}
