"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/client/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { createMember, resetMemberPassword, setMonthOverride, updateSettings } from "@/lib/actions/admin";

export function SettingsForm({
  meetingLink,
  attendeeCap,
  allowLateRsvp,
}: {
  meetingLink: string | null;
  attendeeCap: number;
  allowLateRsvp: boolean;
}) {
  return (
    <ActionForm action={updateSettings} className="space-y-4 px-4 py-4">
      <Field label="Meeting link" htmlFor="meetingLink" hint="Recurring Google Meet / Zoom / Teams URL shown on every review and in its calendar file.">
        <Input id="meetingLink" name="meetingLink" type="url" defaultValue={meetingLink ?? ""} placeholder="https://meet.google.com/abc-defg-hij" />
      </Field>
      <Field label="Default attendee cap" htmlFor="attendeeCap" hint="Per session. Keep it around 8–10 so sign-ups spread across the month.">
        <Input id="attendeeCap" name="attendeeCap" type="number" min={1} max={30} required defaultValue={attendeeCap} className="w-28" />
      </Field>
      <label className="flex items-start gap-2.5 text-[13px]">
        <input type="checkbox" name="allowLateRsvp" defaultChecked={allowLateRsvp} className="mt-0.5 size-4 accent-current" />
        <span>
          <span className="font-medium">Allow late sign-ups</span>
          <span className="block text-[12px] text-muted">
            After the monthly lock, members can still join or leave sessions until each one starts. Host slots stay locked.
          </span>
        </span>
      </label>
      <div className="flex justify-end">
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function OverrideForm({ monthKey }: { monthKey: string }) {
  return (
    <ActionForm action={setMonthOverride} className="flex items-center gap-2">
      <input type="hidden" name="monthKey" value={monthKey} />
      <Select name="hours" defaultValue="24" aria-label="Re-open for" className="w-auto">
        <option value="2">2 hours</option>
        <option value="12">12 hours</option>
        <option value="24">24 hours</option>
        <option value="72">3 days</option>
        <option value="168">7 days</option>
      </Select>
      <SubmitButton size="md" variant="secondary">
        Re-open
      </SubmitButton>
    </ActionForm>
  );
}

function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function CreateMemberForm() {
  const [password, setPassword] = useState("");
  return (
    <ActionForm action={createMember} resetOnSuccess onSuccess={() => setPassword("")} className="grid gap-3 px-4 py-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor="m-name">
        <Input id="m-name" name="name" required maxLength={80} />
      </Field>
      <Field label="Email" htmlFor="m-email">
        <Input id="m-email" name="email" type="email" required />
      </Field>
      <Field label="Temporary password" htmlFor="m-password" hint="Share it privately; they can change it under Account.">
        <div className="flex gap-2">
          <Input id="m-password" name="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="font-mono" />
          <Button onClick={() => setPassword(generatePassword())}>Generate</Button>
        </div>
      </Field>
      <Field label="Role" htmlFor="m-role">
        <Select id="m-role" name="role" defaultValue="MEMBER">
          <option value="MEMBER">Member</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <SubmitButton>Add member</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function ResetPasswordForm({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  if (!open) {
    return (
      <Button size="sm" variant="ghost" onClick={() => { setPassword(generatePassword()); setOpen(true); }}>
        Reset password
      </Button>
    );
  }
  return (
    <ActionForm action={resetMemberPassword} onSuccess={() => setOpen(false)} className="flex items-center gap-1.5">
      <input type="hidden" name="userId" value={userId} />
      <Input name="password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label={`New password for ${name}`} className="h-7 w-40 font-mono text-[12px]" minLength={8} required />
      <SubmitButton size="sm" variant="secondary">Set</SubmitButton>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
    </ActionForm>
  );
}
