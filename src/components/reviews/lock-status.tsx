import { Lock, LockOpen, Unlock } from "lucide-react";
import type { MonthWindow } from "@/lib/policy";
import { formatInstant, formatMonth } from "@/lib/time";

export function LockStatus({ window: w }: { window: MonthWindow }) {
  if (w.tooFarAhead) {
    return (
      <Banner icon={<Lock className="size-3.5" />} tone="neutral">
        {formatMonth(w.monthKey)} isn&apos;t open for planning yet.
      </Banner>
    );
  }
  if (w.overrideUntil) {
    return (
      <Banner icon={<Unlock className="size-3.5" />} tone="blue">
        Re-opened by an admin until <strong className="font-medium">{formatInstant(w.overrideUntil)}</strong>. Host slots and sign-ups can be changed.
      </Banner>
    );
  }
  if (w.open) {
    return (
      <Banner icon={<LockOpen className="size-3.5" />} tone="green">
        Host slots and sign-ups for {formatMonth(w.monthKey)} lock at <strong className="font-medium">{formatInstant(w.deadline)}</strong>.
      </Banner>
    );
  }
  return (
    <Banner icon={<Lock className="size-3.5" />} tone="neutral">
      Locked since {formatInstant(w.deadline)}. Hosts can still update slides links; changes to slots go through an admin.
    </Banner>
  );
}

function Banner({ icon, tone, children }: { icon: React.ReactNode; tone: "neutral" | "green" | "blue"; children: React.ReactNode }) {
  const tones = {
    neutral: "text-muted",
    green: "text-emerald-700 dark:text-emerald-400",
    blue: "text-sky-700 dark:text-sky-400",
  } as const;
  return (
    <div className="flex items-start gap-2 rounded-md border border-border bg-surface px-3 py-2 text-[12px] text-muted">
      <span className={`mt-px ${tones[tone]}`}>{icon}</span>
      <p>{children}</p>
    </div>
  );
}
