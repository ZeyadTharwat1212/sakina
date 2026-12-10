// Private progress summary (lib/stats.ts): day stats, streaks, activity log — pure logic compiled on the fly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import fs from 'node:fs';
const out = new URL('./.stats.test.bundle.mjs', import.meta.url);
await build({ entryPoints: [new URL('../src/lib/stats.ts', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', outfile: out.pathname, logLevel: 'silent' });
const st = await import(out.href);
fs.unlinkSync(out.pathname);

const NOW = new Date(2026, 11, 10, 15); // Thu 10 Dec 2026
const key = (n) => st.dayKey(st.shiftDay(NOW, -n));
const empty = () => ({ tracker: {}, log: {}, activity: {} });

test('dayStats counts only the five obligatory prayers and unique pages', () => {
  const u = empty();
  u.tracker[key(0)] = { fajr: true, dhuhr: true, duha: true, witr: true, skipped: ['asr'] };
  u.activity[key(0)] = { pages: [1, 2, 3], tasbih: 33 };
  u.log[key(0)] = { adhkarMorning: true };
  const d = st.dayStats(u, key(0));
  assert.equal(d.prayers, 2); assert.equal(d.pages, 3); assert.equal(d.adhkar, 1); assert.equal(d.tasbih, 33); assert.equal(d.any, true);
  assert.ok(d.score >= 1 && d.score <= 4);
  assert.equal(st.dayStats(u, key(1)).any, false);
  assert.equal(st.dayStats(u, key(1)).score, 0);
});

test('a skipped-only day is not an active day', () => {
  const u = empty(); u.tracker[key(0)] = { skipped: ['fajr'] };
  assert.equal(st.dayStats(u, key(0)).any, false);
});

test('bumpActivity dedupes pages, adds tasbih, never goes negative, and prunes old days', () => {
  let u = empty();
  u.activity = st.bumpActivity(u, { page: 5 }, NOW);
  u.activity = st.bumpActivity(u, { page: 5 }, NOW);
  u.activity = st.bumpActivity(u, { page: 6, tasbih: 2 }, NOW);
  u.activity = st.bumpActivity(u, { tasbih: -5 }, NOW);
  assert.deepEqual(u.activity[key(0)].pages, [5, 6]);
  assert.equal(u.activity[key(0)].tasbih, 0);
  assert.equal(st.hasPageToday(u, 5, NOW), true); assert.equal(st.hasPageToday(u, 7, NOW), false);
  for (let i = 1; i <= 460; i++) u.activity[key(i)] = { tasbih: 1 };
  const pruned = st.bumpActivity(u, { tasbih: 1 }, NOW);
  assert.ok(Object.keys(pruned).length <= 402);
  assert.ok(pruned[key(399)] && !pruned[key(450)]);
});

test('current streak survives until the day ends, then breaks', () => {
  const u = empty();
  for (const n of [1, 2, 3]) u.tracker[key(n)] = { dhuhr: true };
  assert.equal(st.currentStreak(u, NOW), 3, 'nothing logged yet today: yesterday’s run still stands');
  u.activity[key(0)] = { pages: [10] };
  assert.equal(st.currentStreak(u, NOW), 4);
  delete u.tracker[key(1)];
  assert.equal(st.currentStreak(u, NOW), 1, 'a gap yesterday leaves only today');
  delete u.activity[key(0)];
  assert.equal(st.currentStreak(u, NOW), 0);
});

test('best streak, prayer streak and totals', () => {
  const u = empty();
  for (const n of [0, 1, 2]) u.tracker[key(n)] = { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true };
  for (const n of [10, 11, 12, 13, 14]) u.log[key(n)] = { adhkarEvening: true };
  u.tracker[key(20)] = { fast: true };
  assert.equal(st.bestStreak(u, NOW), 5);
  assert.equal(st.prayerStreak(u, NOW), 3);
  const tt = st.totals(st.lastDays(u, 30, NOW));
  assert.equal(tt.prayers, 15); assert.equal(tt.fullDays, 3); assert.equal(tt.adhkar, 5); assert.equal(tt.fasts, 1); assert.equal(tt.active, 9);
  const days = st.lastDays(u, 7, NOW);
  assert.equal(days.length, 7); assert.equal(days[6].key, key(0)); assert.equal(days[0].key, key(6));
});

test('month and year boundaries keep keys in order', () => {
  const jan1 = new Date(2027, 0, 1, 9);
  assert.equal(st.dayKey(st.shiftDay(jan1, -1)), '2026-12-31');
  assert.equal(st.dayKey(st.shiftDay(new Date(2028, 2, 1, 9), -1)), '2028-02-29');
});
