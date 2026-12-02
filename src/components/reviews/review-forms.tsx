"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/client/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/reviews/markdown";
import { saveMinutes, setReviewCap, updatePptLink, updateReviewDetails } from "@/lib/actions/reviews";
import { adminAddAttendee } from "@/lib/actions/attendance";
import { cn } from "@/lib/cn";

export function ReviewDetailsForm({
  reviewId,
  projectTitle,
  focus,
  pptUrl,
}: {
  reviewId: string;
  projectTitle: string;
  focus: string;
  pptUrl: string | null;
}) {
  return (
    <ActionForm action={updateReviewDetails} className="space-y-3">
      <input type="hidden" name="reviewId" value={reviewId} />
      <Field label="Project title" htmlFor="rd-title">
        <Input id="rd-title" name="projectTitle" defaultValue={projectTitle} maxLength={140} required />
      </Field>
      <Field label="Review focus" htmlFor="rd-focus">
        <Textarea id="rd-focus" name="focus" defaultValue={focus} rows={3} maxLength={500} required />
      </Field>
      <Field label="Presentation link" htmlFor="rd-ppt">
        <Input id="rd-ppt" name="pptUrl" type="url" defaultValue={pptUrl ?? ""} placeholder="https://" />
      </Field>
      <div className="flex justify-end">
        <SubmitButton size="sm">Save details</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PptLinkForm({ reviewId, pptUrl }: { reviewId: string; pptUrl: string | null }) {
  return (
    <ActionForm action={updatePptLink} className="flex gap-2">
      <input type="hidden" name="reviewId" value={reviewId} />
      <Input name="pptUrl" type="url" defaultValue={pptUrl ?? ""} placeholder="https://docs.google.com/presentation/…" aria-label="Presentation link" />
      <SubmitButton size="md" variant="secondary">
        Save
      </SubmitButton>
    </ActionForm>
  );
}

export function CapForm({ reviewId, current, defaultCap }: { reviewId: string; current: number | null; defaultCap: number }) {
  return (
    <ActionForm action={setReviewCap} className="flex items-end gap-2">
      <input type="hidden" name="reviewId" value={reviewId} />
      <Field label="Capacity for this session" htmlFor="cap" hint={`Leave blank to use the default (${defaultCap}).`} className="flex-1">
        <Input id="cap" name="attendeeCap" type="number" min={1} max={30} defaultValue={current ?? ""} placeholder={String(defaultCap)} />
      </Field>
      <SubmitButton size="md" variant="secondary" className="mb-[22px]">
        Update
      </SubmitButton>
    </ActionForm>
  );
}

export function AddAttendeeForm({ reviewId, members }: { reviewId: string; members: { id: string; name: string }[] }) {
  if (members.length === 0) return <p className="text-[12px] text-faint">Every active member is already on this review.</p>;
  return (
    <ActionForm action={adminAddAttendee} resetOnSuccess className="flex gap-2">
      <input type="hidden" name="reviewId" value={reviewId} />
      <Select name="userId" defaultValue="" aria-label="Member to add" required>
        <option value="" disabled>
          Add a member…
        </option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </Select>
      <SubmitButton size="md" variant="secondary">
        Add
      </SubmitButton>
    </ActionForm>
  );
}

const MINUTES_TEMPLATE = `## Key takeaways
- 

## Action items
- [ ] 

## Feedback
- `;

export function MinutesEditor({ reviewId, initial }: { reviewId: string; initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [tab, setTab] = useState<"write" | "preview">("write");
  // The server stores trimmed minutes, so compare trimmed values.
  const dirty = value.trim() !== (initial ?? "").trim();

  return (
    <ActionForm action={saveMinutes} className="overflow-hidden rounded-md border border-border">
      <input type="hidden" name="reviewId" value={reviewId} />
      <input type="hidden" name="minutes" value={value} />
      <div className="flex items-center justify-between border-b border-border bg-surface-2 px-1.5">
        <div className="flex">
          {(["write", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "-mb-px border-b-2 px-2.5 py-1.5 text-[12px] capitalize",
                tab === t ? "border-fg font-medium text-fg" : "border-transparent text-muted hover:text-fg",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        {!value.trim() && (
          <Button size="sm" variant="ghost" onClick={() => setValue(MINUTES_TEMPLATE)}>
            Use template
          </Button>
        )}
      </div>
      {tab === "write" ? (
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={12}
          maxLength={50_000}
          aria-label="Meeting minutes (markdown)"
          placeholder="Key takeaways, action items and feedback. Markdown supported."
          className="block w-full resize-y bg-surface px-3 py-2.5 font-mono text-[12.5px] leading-relaxed outline-none placeholder:text-faint"
        />
      ) : (
        <div className="min-h-[220px] bg-surface px-3 py-2.5">
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-[12px] text-faint">Nothing to preview.</p>}
        </div>
      )}
      <div className="flex items-center justify-between border-t border-border bg-surface-2 px-3 py-2">
        <span className="text-[11px] text-faint">{dirty ? "Unsaved changes" : "Markdown · visible to the whole team"}</span>
        <SubmitButton size="sm" disabled={!dirty}>
          Save minutes
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
