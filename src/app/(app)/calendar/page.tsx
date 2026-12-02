import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { requireUser } from "@/lib/session";
import { getMonthWindow } from "@/lib/policy";
import { getSettings } from "@/lib/settings";
import { getActiveMembers, getMonthReviews, getReviewDetail, getUserHostSlot, getUserQuota } from "@/lib/queries";
import { monthParam, param, type SearchParams } from "@/lib/search-params";
import { db } from "@/lib/db";
import {
  dbDateFromDateKey,
  formatDateLong,
  formatDateShort,
  formatMonth,
  formatSessionWindow,
  isDateKey,
  isWeekday,
  monthKeyOf,
  sessionStart,
} from "@/lib/time";
import { PageHeader } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { CalendarGrid } from "@/components/reviews/calendar-grid";
import { LockStatus } from "@/components/reviews/lock-status";
import { MonthNav } from "@/components/reviews/month-nav";
import { QuotaTracker } from "@/components/reviews/quota-tracker";
import { ReviewDetail } from "@/components/reviews/review-detail";
import { HostSlotForm } from "@/components/reviews/host-slot-form";
import { DrawerShell } from "@/components/client/drawer-shell";
import { projectsLabel } from "@/lib/projects";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const sp = (await searchParams) as SearchParams;
  const user = await requireUser();
  const monthKey = monthParam(sp);
  const now = new Date();
  const isAdmin = user.role === "ADMIN";

  const [reviews, window, quota, hostSlot, settings] = await Promise.all([
    getMonthReviews(monthKey, user.id, now),
    getMonthWindow(monthKey, now),
    getUserQuota(monthKey, user.id),
    getUserHostSlot(monthKey, user.id),
    getSettings(),
  ]);

  const closeHref = `/calendar?month=${monthKey}`;
  const reviewId = param(sp, "review");
  const claimDate = param(sp, "claim");
  const myBookings = reviews.filter((r) => r.myStatus && r.myStatus !== "NO_SHOW");

  return (
    <>
      <PageHeader
        title="Review calendar"
        description={`Weekdays, ${formatSessionWindow()}. One host per day; one hosting slot per person each month.`}
        actions={<MonthNav monthKey={monthKey} basePath="/calendar" />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-3">
          <LockStatus window={window} />
          <CalendarGrid
            monthKey={monthKey}
            reviews={reviews}
            now={now}
            viewer={{
              isAdmin,
              canClaim: window.open && !hostSlot,
              rsvpOpen: window.open || settings.allowLateRsvp,
            }}
          />
          <p className="text-[12px] text-faint">
            {reviews.length} of the month&apos;s weekdays have a host. Capacity is {settings.attendeeCap} per session unless an admin changed it.
          </p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <QuotaTracker quota={quota} monthKey={monthKey} deadline={window.deadline} signupsOpen={window.open || settings.allowLateRsvp} />

          <section className="rounded-lg border border-border bg-surface">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-[13px] font-semibold">Your host slot</h2>
            </div>
            <div className="px-4 py-3 text-[13px]">
              {hostSlot ? (
                <Link href={`${closeHref}&review=${hostSlot.id}`} scroll={false} className="block rounded-md hover:underline">
                  <p className="font-medium">{projectsLabel(hostSlot.projects)}</p>
                  <p className="text-[12px] text-muted">{formatDateLong(hostSlot.dateKey)}</p>
                </Link>
              ) : window.open ? (
                <p className="text-[12px] text-muted">Not claimed yet. Pick an open weekday on the calendar.</p>
              ) : (
                <p className="text-[12px] text-muted">You&apos;re not hosting in {formatMonth(monthKey)}.</p>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-[13px] font-semibold">Your sign-ups</h2>
              <span className="text-[12px] text-faint tabular-nums">{myBookings.length}</span>
            </div>
            {myBookings.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-6 text-center">
                <CalendarCheck className="mb-2 size-5 text-faint" />
                <p className="text-[12px] text-muted">No sign-ups this month.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {myBookings.map((r) => (
                  <li key={r.id}>
                    <Link href={`${closeHref}&review=${r.id}`} scroll={false} className="flex items-center gap-2 px-4 py-2 hover:bg-surface-2">
                      <span className="w-[72px] shrink-0 text-[12px] text-muted tabular-nums">{formatDateShort(r.dateKey)}</span>
                      <span className="min-w-0 flex-1 truncate text-[12px]">{projectsLabel(r.projects)}</span>
                      {r.myStatus === "ATTENDED" && <Badge tone="green">✓</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {reviewId && <ReviewDrawer reviewId={reviewId} closeHref={closeHref} />}
      {!reviewId && claimDate && <ClaimDrawer dateKey={claimDate} closeHref={closeHref} />}
    </>
  );
}

async function ReviewDrawer({ reviewId, closeHref }: { reviewId: string; closeHref: string }) {
  const user = await requireUser();
  const data = await getReviewDetail(reviewId);
  if (!data) {
    return (
      <DrawerShell closeHref={closeHref} title="Review">
        <p className="px-5 py-8 text-center text-[13px] text-muted">This review no longer exists.</p>
      </DrawerShell>
    );
  }
  const now = new Date();
  const [window, members] = await Promise.all([
    getMonthWindow(data.review.monthKey, now),
    user.role === "ADMIN" ? getActiveMembers() : Promise.resolve([]),
  ]);
  return (
    <DrawerShell closeHref={closeHref} title={formatDateLong(data.dateKey)}>
      <ReviewDetail data={data} viewer={user} window={window} members={members} now={now} />
    </DrawerShell>
  );
}

async function ClaimDrawer({ dateKey, closeHref }: { dateKey: string; closeHref: string }) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const now = new Date();

  let problem: string | null = null;
  let members: { id: string; name: string; hosting: boolean }[] | undefined;

  if (!isDateKey(dateKey) || !isWeekday(dateKey)) problem = "Reviews only run on weekdays.";
  else {
    const monthKey = monthKeyOf(dateKey);
    const [window, taken, hosting] = await Promise.all([
      getMonthWindow(monthKey, now),
      db.review.findUnique({ where: { date: dbDateFromDateKey(dateKey) }, select: { id: true } }),
      getUserHostSlot(monthKey, user.id),
    ]);
    if (taken) problem = "This day already has a host.";
    else if (isAdmin) {
      const [all, hosts] = await Promise.all([
        getActiveMembers(),
        db.review.findMany({ where: { monthKey }, select: { hostId: true } }),
      ]);
      const hostIds = new Set(hosts.map((h) => h.hostId));
      members = all.map((m) => ({ ...m, hosting: hostIds.has(m.id) }));
    } else if (sessionStart(dateKey) <= now) problem = "That date has already passed.";
    else if (!window.open) problem = "Host selection for this month is locked.";
    else if (hosting) problem = `You're already hosting on ${formatDateLong(hosting.dateKey)}. Release that slot first to switch days.`;
  }

  const firstFree = members?.find((m) => !m.hosting)?.id;

  return (
    <DrawerShell closeHref={closeHref} title={isAdmin ? "Assign host" : "Claim host slot"}>
      <div className="px-5 py-5">
        <h2 className="text-[16px] font-semibold">{isDateKey(dateKey) ? formatDateLong(dateKey) : "Invalid date"}</h2>
        <p className="mt-1 mb-5 text-[13px] text-muted">
          {formatSessionWindow()}. Download the .ics from the review to add it to your calendar.
        </p>
        {problem ? (
          <p className="rounded-md border border-border bg-surface-2 px-3 py-2.5 text-[13px] text-muted">{problem}</p>
        ) : (
          <HostSlotForm dateKey={dateKey} doneHref={closeHref} members={members} defaultHostId={firstFree} />
        )}
      </div>
    </DrawerShell>
  );
}
