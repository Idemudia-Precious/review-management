import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { addMonths, currentMonthKey, formatMonth, type MonthKey } from "@/lib/time";

export function MonthNav({ monthKey, basePath }: { monthKey: MonthKey; basePath: string }) {
  const current = currentMonthKey();
  return (
    <div className="flex items-center gap-1">
      <Link href={`${basePath}?month=${addMonths(monthKey, -1)}`} className={buttonClasses("secondary", "md", "w-8 px-0")} aria-label="Previous month">
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-[132px] text-center text-[13px] font-medium tabular-nums">{formatMonth(monthKey)}</span>
      <Link href={`${basePath}?month=${addMonths(monthKey, 1)}`} className={buttonClasses("secondary", "md", "w-8 px-0")} aria-label="Next month">
        <ChevronRight className="size-4" />
      </Link>
      {monthKey !== current && (
        <Link href={`${basePath}?month=${current}`} className={buttonClasses("ghost", "md")}>
          Today
        </Link>
      )}
    </div>
  );
}
