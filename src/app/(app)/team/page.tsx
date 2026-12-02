import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { getTeamStats } from "@/lib/queries";
import { requiredAttendance } from "@/lib/quota";
import { monthParam, type SearchParams } from "@/lib/search-params";
import { formatDateShort, formatMonth } from "@/lib/time";
import { PageHeader } from "@/components/ui/panel";
import { MonthNav } from "@/components/reviews/month-nav";
import { TeamTable, type TeamTableRow } from "@/components/client/team-table";
import { projectsLabel } from "@/lib/projects";

export const metadata: Metadata = { title: "Team attendance" };

export default async function TeamPage({ searchParams }: PageProps<"/team">) {
  const user = await requireUser();
  const monthKey = monthParam((await searchParams) as SearchParams);
  const { rows, totalReviews } = await getTeamStats(monthKey);

  const tableRows: TeamTableRow[] = rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    email: r.email,
    hostDateKey: r.hostDateKey,
    hostDateLabel: r.hostDateKey ? formatDateShort(r.hostDateKey) : null,
    hostReviewId: r.hostReviewId,
    projectTitle: r.projects ? projectsLabel(r.projects) : null,
    booked: r.quota.booked,
    verified: r.quota.verified,
    required: r.quota.required,
    pct: r.quota.attendancePct,
    status: r.quota.status,
  }));

  const hosting = rows.filter((r) => r.hostDateKey).length;
  const below = rows.filter((r) => r.quota.status === "BELOW_QUOTA").length;

  return (
    <>
      <PageHeader
        title="Team attendance"
        description={`${formatMonth(monthKey)} · attendance % is verified check-ins out of all scheduled reviews.`}
        actions={<MonthNav monthKey={monthKey} basePath="/team" />}
      />
      <dl className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        <Metric label="Reviews scheduled" value={totalReviews} />
        <Metric label="Required per person" value={requiredAttendance(totalReviews)} />
        <Metric label="Members hosting" value={`${hosting} / ${rows.length}`} />
        <Metric label="Below quota" value={below} warn={below > 0} />
      </dl>
      <TeamTable rows={tableRows} monthKey={monthKey} currentUserId={user.id} />
    </>
  );
}

function Metric({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div className="bg-surface px-4 py-3">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className={`mt-1 text-[18px] font-semibold tabular-nums ${warn ? "text-amber-700 dark:text-amber-400" : ""}`}>{value}</dd>
    </div>
  );
}
