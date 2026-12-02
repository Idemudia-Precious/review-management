import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { getMonthWindow } from "@/lib/policy";
import { db } from "@/lib/db";
import { clearMonthOverride } from "@/lib/actions/admin";
import { addMonths, currentMonthKey, formatInstant, formatMonth, weekdaysInMonth } from "@/lib/time";
import { PageHeader, Panel, PanelHeader } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/client/action-button";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { OverrideForm, SettingsForm } from "@/components/admin/admin-forms";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireAdmin();
  const now = new Date();
  const current = currentMonthKey(now);
  const months = [addMonths(current, -1), current, addMonths(current, 1), addMonths(current, 2)];

  const [settings, windows, counts] = await Promise.all([
    getSettings(),
    Promise.all(months.map((m) => getMonthWindow(m, now))),
    db.review.groupBy({ by: ["monthKey"], where: { monthKey: { in: months } }, _count: { _all: true } }),
  ]);
  const countFor = (m: string) => counts.find((c) => c.monthKey === m)?._count._all ?? 0;

  return (
    <>
      <PageHeader title="Admin" description="Meeting link, capacity and booking-lock overrides." />
      <AdminTabs active="settings" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel className="self-start">
          <PanelHeader title="Session settings" description="Applies to every review session." />
          <SettingsForm meetingLink={settings.meetingLink} attendeeCap={settings.attendeeCap} allowLateRsvp={settings.allowLateRsvp} />
        </Panel>

        <Panel className="self-start">
          <PanelHeader
            title="Monthly booking locks"
            description="Each month locks at 23:59 WAT on the last day of the month before. Re-open a locked month to let members change host slots and sign-ups."
          />
          <ul className="divide-y divide-border">
            {windows.map((w) => {
              const locked = now >= w.lockAt;
              return (
                <li key={w.monthKey} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-[150px] flex-1">
                    <p className="text-[13px] font-medium">{formatMonth(w.monthKey)}</p>
                    <p className="text-[12px] text-muted tabular-nums">
                      {countFor(w.monthKey)} / {weekdaysInMonth(w.monthKey).length} days hosted · {locked ? "locked" : "locks"} {formatInstant(w.deadline)}
                    </p>
                  </div>
                  {w.overrideUntil ? (
                    <>
                      <Badge tone="blue" dot>Re-opened until {formatInstant(w.overrideUntil)}</Badge>
                      <ActionButton action={clearMonthOverride.bind(null, w.monthKey)} size="sm" variant="ghost">
                        Lock now
                      </ActionButton>
                    </>
                  ) : w.tooFarAhead ? (
                    <Badge>Not open yet</Badge>
                  ) : locked ? (
                    <>
                      <Badge dot>Locked</Badge>
                      <OverrideForm monthKey={w.monthKey} />
                    </>
                  ) : (
                    <Badge tone="green" dot>Open</Badge>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="border-t border-border px-4 py-3 text-[12px] text-muted">
            Admins can always assign hosts, add attendees and edit sessions from the calendar, regardless of locks.
          </p>
        </Panel>
      </div>
    </>
  );
}
