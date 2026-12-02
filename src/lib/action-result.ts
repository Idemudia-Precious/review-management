export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
export const initialActionResult: ActionResult | null = null;

export class ActionError extends Error {}

export const ok = (message?: string): ActionResult => ({ ok: true, message });
export const fail = (error: string): ActionResult => ({ ok: false, error });
