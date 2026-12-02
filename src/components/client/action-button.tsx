"use client";

import { useTransition, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { useToast } from "@/components/client/toaster";

type Props = {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  disabled?: boolean;
  title?: string;
  confirm?: string;
  /** Hide the success toast (e.g. for frequent check-in clicks). */
  quiet?: boolean;
};

export function ActionButton({ action, children, variant, size, className, disabled, title, confirm, quiet }: Props) {
  const [pending, start] = useTransition();
  const toast = useToast();

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || pending}
      title={title}
      aria-busy={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const result = await action();
          if (!result.ok) toast.error(result.error);
          else if (!quiet && result.message) toast.success(result.message);
        });
      }}
    >
      {pending && <Loader2 className="size-3.5 animate-spin" />}
      {children}
    </Button>
  );
}
