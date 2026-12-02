"use client";

import { useActionState, useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { useToast } from "@/components/client/toaster";

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/**
 * Form wrapper for `(prev, formData) => ActionResult` server actions.
 * Shows errors inline and success as a toast; optionally resets on success.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();
  const handleResult = useEffectEvent((result: ActionResult) => {
    if (!result.ok) return;
    if (result.message) toast.success(result.message);
    if (resetOnSuccess) formRef.current?.reset();
    onSuccess?.();
  });

  useEffect(() => {
    if (state) handleResult(state);
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {state && !state.ok && (
        <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[12px] text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size,
  className,
  disabled,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} className={className} disabled={disabled || pending} aria-busy={pending}>
      {pending && <Loader2 className="size-3.5 animate-spin" />}
      {children}
    </Button>
  );
}
