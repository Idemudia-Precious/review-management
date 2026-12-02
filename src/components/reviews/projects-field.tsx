"use client";

import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { MAX_PROJECTS } from "@/lib/projects";

type Row = { key: number; value: string };

/** Editable list of project titles, submitted as repeated `projects` fields. */
export function ProjectsField({ initial = [] }: { initial?: readonly string[] }) {
  const baseId = useId();
  const nextKey = useRef(Math.max(initial.length, 1));
  const [rows, setRows] = useState<Row[]>(() =>
    initial.length ? initial.map((value, key) => ({ key, value })) : [{ key: 0, value: "" }],
  );

  const add = () => {
    const key = nextKey.current++;
    setRows((r) => [...r, { key, value: "" }]);
    // Focus the new row once it has rendered.
    requestAnimationFrame(() => document.getElementById(`${baseId}-${key}`)?.focus());
  };
  const remove = (key: number) => setRows((r) => r.filter((row) => row.key !== key));
  const update = (key: number, value: string) => setRows((r) => r.map((row) => (row.key === key ? { ...row, value } : row)));

  return (
    <div className="space-y-1.5">
      <label htmlFor={`${baseId}-${rows[0].key}`} className="block text-[12px] font-medium text-muted">
        {rows.length > 1 ? "Projects" : "Project"}
      </label>
      {rows.map((row, i) => (
        <div key={row.key} className="flex gap-1.5">
          <Input
            id={`${baseId}-${row.key}`}
            name="projects"
            value={row.value}
            onChange={(e) => update(row.key, e.target.value)}
            maxLength={140}
            required={i === 0}
            placeholder={i === 0 ? "e.g. Payments retry service" : "Another project"}
            aria-label={`Project ${i + 1}`}
          />
          {rows.length > 1 && (
            <Button variant="ghost" className="w-8 shrink-0 px-0" onClick={() => remove(row.key)} aria-label={`Remove project ${i + 1}`}>
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      ))}
      {rows.length < MAX_PROJECTS ? (
        <Button variant="ghost" size="sm" className="-ml-1.5" onClick={add}>
          <Plus className="size-3.5" /> Add another project
        </Button>
      ) : (
        <p className="text-[12px] text-faint">Up to {MAX_PROJECTS} projects per session.</p>
      )}
    </div>
  );
}
