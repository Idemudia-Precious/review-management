import Link from "next/link";
import { cn } from "@/lib/cn";

export function AdminTabs({ active }: { active: "settings" | "members" }) {
  const tab = (key: "settings" | "members", href: string, label: string) => (
    <Link
      href={href}
      className={cn(
        "-mb-px border-b-2 px-1 pb-2 text-[13px]",
        active === key ? "border-fg font-medium text-fg" : "border-transparent text-muted hover:text-fg",
      )}
    >
      {label}
    </Link>
  );
  return (
    <div className="mb-5 flex gap-5 border-b border-border">
      {tab("settings", "/admin", "Settings & locks")}
      {tab("members", "/admin/members", "Members")}
    </div>
  );
}
