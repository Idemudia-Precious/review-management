"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { QuotaStatus } from "@/lib/quota";

export type TeamTableRow = {
  userId: string;
  name: string;
  email: string;
  hostDateLabel: string | null;
  hostDateKey: string | null;
  hostReviewId: string | null;
  projectTitle: string | null;
  booked: number;
  verified: number;
  required: number;
  pct: number;
  status: QuotaStatus;
};

type SortKey = "name" | "host" | "booked" | "verified" | "pct" | "status";
const STATUS_ORDER: Record<QuotaStatus, number> = { BELOW_QUOTA: 0, ON_TRACK: 1, COMPLETED: 2, NO_REVIEWS: 3 };
const FILTERS: { value: QuotaStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "BELOW_QUOTA", label: "Below quota" },
  { value: "ON_TRACK", label: "On track" },
  { value: "COMPLETED", label: "Completed" },
];

export function TeamTable({ rows, monthKey, currentUserId }: { rows: TeamTableRow[]; monthKey: string; currentUserId: string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "status", dir: 1 });
  const [filter, setFilter] = useState<QuotaStatus | "ALL">("ALL");

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);

  const sorted = useMemo(() => {
    const list = filter === "ALL" ? [...rows] : rows.filter((r) => r.status === filter);
    const cmp = (a: TeamTableRow, b: TeamTableRow): number => {
      switch (sort.key) {
        case "name":
          return a.name.localeCompare(b.name);
        case "host":
          return (a.hostDateKey ?? "9999").localeCompare(b.hostDateKey ?? "9999");
        case "booked":
          return a.booked - b.booked;
        case "verified":
          return a.verified - b.verified;
        case "pct":
          return a.pct - b.pct;
        case "status":
          return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.booked - b.booked;
      }
    };
    return list.sort((a, b) => cmp(a, b) * sort.dir || a.name.localeCompare(b.name));
  }, [rows, sort, filter]);

  const header = (key: SortKey, label: string, align: "left" | "right" = "left") => {
    const active = sort.key === key;
    const Icon = !active ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown;
    return (
      <th className={cn("px-3 py-2 font-medium", align === "right" && "text-right")} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button
          onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))}
          className={cn("inline-flex items-center gap-1 hover:text-fg", active && "text-fg", align === "right" && "flex-row-reverse")}
        >
          {label}
          <Icon className={cn("size-3", !active && "opacity-40")} />
        </button>
      </th>
    );
  };

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              "h-7 rounded-md px-2.5 text-[12px]",
              filter === f.value ? "bg-surface-3 font-medium text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            {f.label}
            <span className="ml-1.5 text-faint tabular-nums">{counts[f.value] ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-[13px]">
          <thead className="border-b border-border bg-surface-2 text-left text-[12px] text-muted">
            <tr>
              {header("name", "Member")}
              {header("host", "Host date")}
              <th className="px-3 py-2 font-medium">Project</th>
              {header("booked", "Booked", "right")}
              {header("verified", "Verified", "right")}
              {header("pct", "Attendance", "right")}
              {header("status", "Status")}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sorted.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-[12px] text-faint">
                  No members match this filter.
                </td>
              </tr>
            )}
            {sorted.map((r) => (
              <tr key={r.userId} className={cn("hover:bg-surface-2/60", r.userId === currentUserId && "bg-surface-2/40")}>
                <td className="px-3 py-2">
                  <p className="font-medium">
                    {r.name}
                    {r.userId === currentUserId && <span className="font-normal text-faint"> (you)</span>}
                  </p>
                  <p className="text-[11px] text-faint">{r.email}</p>
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-muted tabular-nums">{r.hostDateLabel ?? <span className="text-faint">—</span>}</td>
                <td className="max-w-[240px] px-3 py-2">
                  {r.hostReviewId ? (
                    <Link href={`/calendar?month=${monthKey}&review=${r.hostReviewId}`} className="block truncate hover:underline">
                      {r.projectTitle}
                    </Link>
                  ) : (
                    <span className="text-faint">Not hosting</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {r.booked}
                  <span className="text-faint"> / {r.required}</span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.verified}</td>
                <td className="px-3 py-2 text-right">
                  <div className="ml-auto flex w-[110px] items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className={cn("h-full rounded-full", r.status === "COMPLETED" ? "bg-emerald-500" : r.status === "BELOW_QUOTA" ? "bg-amber-500" : "bg-fg/60")}
                        style={{ width: `${Math.min(100, r.pct)}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-[12px] tabular-nums">{r.pct}%</span>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: QuotaStatus }) {
  if (status === "COMPLETED") return <Badge tone="green" dot>Completed</Badge>;
  if (status === "ON_TRACK") return <Badge tone="blue" dot>On track</Badge>;
  if (status === "BELOW_QUOTA") return <Badge tone="amber" dot>Below quota</Badge>;
  return <Badge>—</Badge>;
}
