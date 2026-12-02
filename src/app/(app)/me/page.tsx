import type { Metadata } from "next";
import Link from "next/link";
import { CalendarX } from "lucide-react";
import { requireUser } from "@/lib/session";
import { db } from "@/lib/db";
import { getMonthWindow } from "@/lib/policy";
import { getSettings } from "@/lib/settings";
import { getUserHostSlot, getUserQuota } from "@/lib/queries";
import { monthParam, type SearchParams } from "@/lib/search-params";
import { dateKeyFromDbDate, formatDateShort, formatMonth, sessionStart } from "@/lib/time";
import { EmptyState, PageHeader, Panel, PanelHeader } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { MonthNav } from "@/components/reviews/month-nav";
import { QuotaTracker } from "@/components/reviews/quota-tracker";
import { projectsLabel } from "@/lib/projects";

export const metadata: Metadata = { title: "My reviews" };

export default async function MePage({ searchParams }: PageProps<"/me">) {
  const user = await requireUser();
  const monthKey = monthParam((await searchParams) as SearchParams);
  const now = new Date();

  const [quota, window, settings, hostSlot, attendances] = await Promise.all([
    getUserQuota(monthKey, user.id),
    getMonthWindow(monthKey, now),
    getSettings(),
    getUserHostSlot(monthKey, user.id),
    db.attendance.findMany({
      where: { userId: user.id, review: { monthKey } },
      orderBy: { review: { date: "asc" } },
      include: { review: { select: { id: true, date: true, projects: true, host: { select: { name: true } } } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="My reviews" description={formatMonth(monthKey)} actions={<MonthNav monthKey={monthKey} basePath="/me" />} />
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-4">
          <QuotaTracker quota={quota} monthKey={monthKey} deadline={window.deadline} signupsOpen={window.open || settings.allowLateRsvp} />
          <Panel>
            <PanelHeader title="Hosting" />
            <div className="px-4 py-3 text-[13px]">
              {hostSlot ? (
                <Link href={`/reviews/${hostSlot.id}`} className="hover:underline">
                  <p className="font-medium">{projectsLabel(hostSlot.projects)}</p>
                  <p className="text-[12px] text-muted">{formatDateShort(hostSlot.dateKey)} · 11:00 WAT</p>
                </Link>
              ) : (
                <p className="text-[12px] text-muted">No host slot in {formatMonth(monthKey)}.</p>
              )}
            </div>
          </Panel>
        </div>

        <Panel className="self-start">
          <PanelHeader title="Sign-ups" description="Reviews you've joined this month and their verification status." />
          {attendances.length === 0 ? (
            <EmptyState icon={<CalendarX className="size-5" />} title="No sign-ups yet">
              <p>Pick sessions from the calendar to meet the 50% target.</p>
              <LinkButton href={`/calendar?month=${monthKey}`} size="sm" className="mt-3">
                Open calendar
              </LinkButton>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {attendances.map((a) => {
                const dk = dateKeyFromDbDate(a.review.date);
                const past = sessionStart(dk) <= now;
                return (
                  <li key={a.id}>
                    <Link href={`/reviews/${a.review.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2">
                      <span className="w-[84px] shrink-0 text-[12px] text-muted tabular-nums">{formatDateShort(dk)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{projectsLabel(a.review.projects)}</span>
                        <span className="block truncate text-[12px] text-muted">{a.review.host.name}</span>
                      </span>
                      {a.status === "ATTENDED" ? (
                        <Badge tone="green" dot>Attended</Badge>
                      ) : a.status === "NO_SHOW" ? (
                        <Badge tone="red" dot>No-show</Badge>
                      ) : past ? (
                        <Badge tone="amber" dot>Awaiting check-in</Badge>
                      ) : (
                        <Badge tone="blue" dot>Upcoming</Badge>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
