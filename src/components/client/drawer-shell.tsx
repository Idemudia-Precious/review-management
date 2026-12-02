"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

/** Right-hand drawer driven by a URL search param; Escape or backdrop closes it. */
export function DrawerShell({ closeHref, title, children }: { closeHref: string; title: string; children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push(closeHref, { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [closeHref, router]);

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={title}>
      <Link href={closeHref} scroll={false} aria-label="Close" className="absolute inset-0 bg-black/20 dark:bg-black/50" />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col border-l border-border bg-surface shadow-2xl shadow-black/10">
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-4">
          <span className="text-[12px] font-medium text-muted">{title}</span>
          <Link href={closeHref} scroll={false} className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
