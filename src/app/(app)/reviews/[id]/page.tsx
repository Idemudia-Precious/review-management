import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/session";
import { getActiveMembers, getReviewDetail } from "@/lib/queries";
import { getMonthWindow } from "@/lib/policy";
import { ReviewDetail } from "@/components/reviews/review-detail";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage({ params }: PageProps<"/reviews/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const data = await getReviewDetail(id);
  if (!data) notFound();
  const now = new Date();
  const [window, members] = await Promise.all([
    getMonthWindow(data.review.monthKey, now),
    user.role === "ADMIN" ? getActiveMembers() : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-[680px]">
      <Link href={`/calendar?month=${data.review.monthKey}`} className="mb-4 inline-flex items-center gap-1 text-[12px] text-muted hover:text-fg">
        <ArrowLeft className="size-3.5" /> Calendar
      </Link>
      <div className="rounded-lg border border-border bg-surface">
        <ReviewDetail data={data} viewer={user} window={window} members={members} now={now} />
      </div>
    </div>
  );
}
