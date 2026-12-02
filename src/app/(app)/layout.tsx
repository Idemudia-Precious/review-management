import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/session";
import { logout } from "@/lib/actions/account";
import { NavLinks } from "@/components/client/nav-links";
import { ThemeToggle } from "@/components/client/theme-toggle";
import { Badge } from "@/components/ui/badge";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-border bg-surface md:flex">
        <div className="flex h-12 items-center gap-2 border-b border-border px-4">
          <span className="grid size-5 place-items-center rounded bg-accent text-[10px] font-bold text-accent-fg">PR</span>
          <span className="text-[13px] font-semibold">Peer Reviews</span>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <NavLinks isAdmin={isAdmin} />
        </div>
        <div className="border-t border-border p-2">
          <ThemeToggle className="mb-2" />
          <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-[10px] font-semibold text-muted">{initials}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium">{user.name}</p>
              <p className="truncate text-[11px] text-faint">{user.email}</p>
            </div>
            {isAdmin && <Badge>Admin</Badge>}
          </div>
          <form action={logout}>
            <button className="mt-0.5 flex h-8 w-full items-center gap-2 rounded-md px-2 text-[13px] text-muted hover:bg-surface-2 hover:text-fg">
              <LogOut className="size-4" strokeWidth={1.75} />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur md:hidden">
          <div className="flex h-11 items-center justify-between px-4">
            <span className="text-[13px] font-semibold">Peer Reviews</span>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <form action={logout}>
                <button className="text-[12px] text-muted hover:text-fg">Sign out</button>
              </form>
            </div>
          </div>
          <div className="px-2 pb-2">
            <NavLinks isAdmin={isAdmin} orientation="horizontal" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
