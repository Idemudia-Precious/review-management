import type { Metadata } from "next";
import { ThemeToggle } from "@/components/client/theme-toggle";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-[340px]">
        <div className="mb-6 flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded bg-accent text-[10px] font-bold text-accent-fg">PR</span>
          <span className="flex-1 text-[14px] font-semibold">Peer Reviews</span>
          <ThemeToggle />
        </div>
        <div className="rounded-lg border border-border bg-surface p-5">
          <h1 className="text-[15px] font-semibold">Sign in</h1>
          <p className="mt-1 mb-5 text-[13px] text-muted">Use the account your admin created for you.</p>
          <LoginForm />
        </div>
        <p className="mt-4 text-center text-[12px] text-faint">Weekdays · 11:00–12:00 WAT</p>
      </div>
    </div>
  );
}
