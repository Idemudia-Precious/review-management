import { currentMonthKey, isMonthKey, type MonthKey } from "@/lib/time";

export type SearchParams = Record<string, string | string[] | undefined>;

export function param(sp: SearchParams, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

export function monthParam(sp: SearchParams): MonthKey {
  const m = param(sp, "month");
  return isMonthKey(m) ? m : currentMonthKey();
}
