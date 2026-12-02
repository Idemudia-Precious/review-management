"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CircleUser, Gauge, Settings2, Users } from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/me", label: "My reviews", icon: Gauge },
  { href: "/team", label: "Team attendance", icon: Users },
  { href: "/admin", label: "Admin", icon: Settings2, admin: true },
  { href: "/account", label: "Account", icon: CircleUser },
] as const;

export function NavLinks({ isAdmin, orientation = "vertical" }: { isAdmin: boolean; orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  return (
    <nav className={cn(orientation === "vertical" ? "flex flex-col gap-0.5" : "flex gap-1 overflow-x-auto")}>
      {items
        .filter((i) => !("admin" in i) || isAdmin)
        .map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex h-8 items-center gap-2 rounded-md px-2 text-[13px] whitespace-nowrap transition-colors",
                active ? "bg-surface-3 font-medium text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.75} />
              {label}
            </Link>
          );
        })}
    </nav>
  );
}
