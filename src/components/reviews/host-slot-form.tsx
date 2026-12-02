"use client";

import { useRouter } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/client/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { ProjectsField } from "@/components/reviews/projects-field";
import { claimHostSlot } from "@/lib/actions/reviews";

export function HostSlotForm({
  dateKey,
  doneHref,
  members,
  defaultHostId,
}: {
  dateKey: string;
  doneHref: string;
  /** Present for admins: lets them assign any member as host. */
  members?: { id: string; name: string; hosting: boolean }[];
  defaultHostId?: string;
}) {
  const router = useRouter();
  return (
    <ActionForm action={claimHostSlot} onSuccess={() => router.push(doneHref, { scroll: false })} className="space-y-4">
      <input type="hidden" name="dateKey" value={dateKey} />
      {members && (
        <Field label="Host" htmlFor="hostId" hint="Members already hosting this month are disabled.">
          <Select id="hostId" name="hostId" defaultValue={defaultHostId} required>
            {members.map((m) => (
              <option key={m.id} value={m.id} disabled={m.hosting}>
                {m.name}
                {m.hosting ? " — already hosting" : ""}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <ProjectsField />
      <Field label="Presentation link" htmlFor="pptUrl" hint="Optional. Google Slides, PowerPoint, Canva or PDF. You can add it later.">
        <Input id="pptUrl" name="pptUrl" type="url" inputMode="url" placeholder="https://" />
      </Field>
      <div className="flex justify-end">
        <SubmitButton>{members ? "Assign host" : "Claim this day"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
