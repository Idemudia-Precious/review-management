"use client";

import { ActionForm, SubmitButton } from "@/components/client/action-form";
import { Field, Input } from "@/components/ui/field";
import { changePassword } from "@/lib/actions/account";

export function PasswordForm() {
  return (
    <ActionForm action={changePassword} resetOnSuccess className="space-y-3 px-4 py-4">
      <Field label="Current password" htmlFor="pw-current">
        <Input id="pw-current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="pw-next" hint="At least 8 characters.">
        <Input id="pw-next" name="next" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Confirm new password" htmlFor="pw-confirm">
        <Input id="pw-confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <div className="flex justify-end">
        <SubmitButton>Update password</SubmitButton>
      </div>
    </ActionForm>
  );
}
