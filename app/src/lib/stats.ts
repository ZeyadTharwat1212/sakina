/**
 * Private, on-device activity summary: what was done each day (prayers logged, mushaf pages read, adhkar, tasbih),
 * the daily goals built on it, and the run of consecutive active days. Pure functions over UserData — nothing here
 * leaves the device, counts reward, or judges; it only mirrors what the user logged themselves.
 */
import type { UserData } from './store';

export const FARD = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export interface DayActivity { pages?: number[]; tasbih?: number }
export interface DayStats { key: string; prayers: number; pages: number; adhkar: number; tasbih: number; fast: boolean; wird: boolean; any: boolean; score: number }

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftDay = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const KEEP_DAYS = 400;

/** Add to today's activity; returns the new map (use inside updateUser). Old days beyond ~13 months are dropped. */
export function bumpActivity(u: Pick<UserData, 'activity'>, patch: { page?: number; tasbih?: number }, now = new Date()): NonNullable<UserData['activity']> {
  const key = dayKey(now);
  const all = { ...(u.activity || {}) };
  const cur: DayActivity = { ...(all[key] || {}) };
  if (patch.page && !(cur.pages || []).includes(patch.page)) cur.pages = [...(cur.pages || []), patch.page];
  if (patch.tasbih) cur.tasbih = Math.max(0, (cur.tasbih || 0) + patch.tasbih);
  all[key] = cur;
  const keys = Object.keys(all);
  if (keys.length > KEEP_DAYS + 30) { const cut = dayKey(shiftDay(now, -KEEP_DAYS)); for (const k of keys) if (k < cut) delete all[k]; }
  return all;
}
/** True when today's set already holds this page (lets callers skip a needless write). */
export const hasPageToday = (u: Pick<UserData, 'activity'>, page: number, now = new Date()) => !!u.activity?.[dayKey(now)]?.pages?.includes(page);

export function dayStats(u: UserData, key: string): DayStats {
  const tr = (u.tracker?.[key] || {}) as Record<string, unknown>;
  const lg = u.log?.[key] || {};
  const act = u.activity?.[key] || {};
  const prayers = FARD.filter((p) => tr[p] === true).length;
  const pages = act.pages?.length || 0;
  const adhkar = (lg.adhkarMorning ? 1 : 0) + (lg.adhkarEvening ? 1 : 0);
  const tasbih = act.tasbih || 0;
  const fast = tr.fast === true, wird = !!lg.wird;
  const any = prayers > 0 || pages > 0 || adhkar > 0 || tasbih > 0 || fast || wird || tr.duha === true || tr.witr === true || tr.qiyam === true;
  // 0..4 intensity for the heat map: how many of the three daily goals were touched, plus one when all prayers are logged
  const score = !any ? 0 : Math.min(4, (prayers > 0 ? 1 : 0) + (pages > 0 || wird ? 1 : 0) + (adhkar > 0 || tasbih > 0 ? 1 : 0) + (prayers === 5 ? 1 : 0) || 1);
  return { key, prayers, pages, adhkar, tasbih, fast, wird, any, score };
}

/** Consecutive active days ending today — or yesterday when nothing is logged yet today (the run is not broken until the day ends). */
export function currentStreak(u: UserData, now = new Date()): number {
  let n = 0, d = shiftDay(now, 0);
  if (!dayStats(u, dayKey(d)).any) d = shiftDay(d, -1);
  while (dayStats(u, dayKey(d)).any && n < 2000) { n++; d = shiftDay(d, -1); }
  return n;
}
export function bestStreak(u: UserData, now = new Date(), span = KEEP_DAYS): number {
  let best = 0, run = 0;
  for (let i = span; i >= 0; i--) { if (dayStats(u, dayKey(shiftDay(now, -i))).any) { run++; if (run > best) best = run; } else run = 0; }
  return best;
}
/** Oldest → newest. */
export function lastDays(u: UserData, n: number, now = new Date()): DayStats[] {
  return Array.from({ length: n }, (_, i) => dayStats(u, dayKey(shiftDay(now, -(n - 1 - i)))));
}
export function totals(days: DayStats[]) {
  return days.reduce((a, d) => ({ prayers: a.prayers + d.prayers, pages: a.pages + d.pages, adhkar: a.adhkar + d.adhkar, tasbih: a.tasbih + d.tasbih, fasts: a.fasts + (d.fast ? 1 : 0), active: a.active + (d.any ? 1 : 0), fullDays: a.fullDays + (d.prayers === 5 ? 1 : 0) }), { prayers: 0, pages: 0, adhkar: 0, tasbih: 0, fasts: 0, active: 0, fullDays: 0 });
}
/** Days in a row (ending today/yesterday) with all five prayers logged. */
export function prayerStreak(u: UserData, now = new Date()): number {
  let n = 0, d = shiftDay(now, 0);
  if (dayStats(u, dayKey(d)).prayers < 5) d = shiftDay(d, -1);
  while (dayStats(u, dayKey(d)).prayers === 5 && n < 2000) { n++; d = shiftDay(d, -1); }
  return n;
}
