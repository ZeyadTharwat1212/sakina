/** Daily goals card (Today) + "My progress" screen: private streak, 12-week activity map and totals.
 *  Everything is derived from what the user logged on this device (lib/stats.ts) — no reward counting, no ranking. */
import { useState } from 'preact/hooks';
import { useStore, updateSettings, todayKey } from '../lib/store';
import { num, isAr, frac, fmtNum, daysWord } from '../lib/i18n';
import { navigate } from '../lib/router';
import { TopBar, Icon, Ring, Seg } from '../components/ui';
import { dayStats, currentStreak, bestStreak, lastDays, totals, prayerStreak, type DayStats } from '../lib/stats';

const WD_AR = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'], WD_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const dateOf = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export { daysWord };

/** Compact card for the home screen: three rings (prayers, Quran pages, adhkar), the week at a glance and the current run. */
export function GoalsCard({ prayerDay }: { prayerDay?: string }) {
  const { user, settings } = useStore();
  // prayers follow the city's calendar day (as on the prayer screen); pages and adhkar follow the device day
  const today = { ...dayStats(user, todayKey()), prayers: dayStats(user, prayerDay || todayKey()).prayers };
  const goal = settings.dailyPages;
  const streak = currentStreak(user);
  const week = lastDays(user, 7);
  const lr = user.lastRead;
  return (
    <section class="card goals" style="margin-top:12px">
      <div class="row between">
        <h2 style="margin:0">{isAr() ? 'هدف اليوم' : 'Today’s goals'}</h2>
        <button class="btn ghost sm" onClick={() => navigate('/library/stats')} aria-label={`${isAr() ? 'تقدّمي' : 'My progress'}${streak > 0 ? ` — ${daysWord(streak)} ${isAr() ? 'متتالية' : 'in a row'}` : ''}`}>
          {streak > 0 && <span class="streak-chip"><Icon name="flame" />{daysWord(streak)}</span>}
          <Icon name="chart" />
        </button>
      </div>
      <div class="rings">
        <Ring value={today.prayers} max={5} center={num(today.prayers)} label={isAr() ? 'الصلوات' : 'Prayers'} sub={frac(today.prayers, 5)} onClick={() => navigate('/library/tracker')} />
        <Ring value={today.pages} max={goal} center={num(today.pages)} label={isAr() ? 'صفحات القرآن' : 'Quran pages'} sub={goal ? frac(today.pages, goal) : (isAr() ? 'بلا هدف' : 'no goal')} onClick={() => navigate(lr ? `/quran/page/${lr.page}` : '/quran/page/1')} />
        <Ring value={today.adhkar} max={2} center={num(today.adhkar)} label={isAr() ? 'أذكار الصباح والمساء' : 'Morning & evening'} sub={frac(today.adhkar, 2)} onClick={() => navigate('/adhkar')} />
      </div>
      <div class="week-dots" aria-label={isAr() ? 'آخر سبعة أيام' : 'Last seven days'}>
        {week.map((d) => { const dt = dateOf(d.key); return <span key={d.key} class={`wd s${d.score} ${d.key === todayKey() ? 'now' : ''}`}><i />{(isAr() ? WD_AR : WD_EN)[dt.getDay()]}</span>; })}
      </div>
    </section>
  );
}

function Heat({ days }: { days: DayStats[] }) {
  // columns = weeks (oldest first), rows = Sat..Fri; pad the first column so today lands on its weekday row
  const first = dateOf(days[0].key); const pad = (first.getDay() + 1) % 7;
  const cells: (DayStats | null)[] = [...Array(pad).fill(null), ...days];
  return (
    <div class="heat" role="img" aria-label={isAr() ? 'خريطة النشاط لآخر ١٢ أسبوعًا' : 'Activity map, last 12 weeks'}>
      {cells.map((d, i) => d ? <i key={d.key} class={`s${d.score} ${d.key === todayKey() ? 'now' : ''}`} title={`${d.key}`} /> : <i key={'p' + i} class="pad" />)}
    </div>
  );
}

export function StatsScreen() {
  const { user, settings } = useStore();
  const [span, setSpan] = useState<'7' | '30' | '84'>('30');
  const streak = currentStreak(user), best = bestStreak(user), pStreak = prayerStreak(user);
  const heat = lastDays(user, 84);
  const days = lastDays(user, Number(span));
  const tt = totals(days);
  const goal = settings.dailyPages;
  const Stat = ({ v, l, s }: { v: string; l: string; s?: string }) => <div class="stat"><strong class="num">{v}</strong><span>{l}</span>{s && <small class="muted">{s}</small>}</div>;
  const empty = !heat.some((d) => d.any);
  return (
    <main class="screen">
      <TopBar title={isAr() ? 'تقدّمي' : 'My progress'} onBack />
      {!settings.showProgress && <p class="notice" style="margin-bottom:12px">{isAr() ? 'إظهار التقدم متوقف من الإعدادات؛ هذه الصفحة تبقى متاحة عند الطلب فقط.' : 'Progress display is turned off in Settings; this page stays available on request only.'}</p>}
      <section class="card">
        <div class="stats-3">
          <Stat v={num(streak)} l={isAr() ? 'أيام متتالية الآن' : 'Current run (days)'} />
          <Stat v={num(best)} l={isAr() ? 'أطول سلسلة' : 'Longest run'} />
          <Stat v={num(pStreak)} l={isAr() ? 'أيام بخمس صلوات' : 'Days with all 5'} s={isAr() ? 'متتالية' : 'in a row'} />
        </div>
        <hr />
        <h3 style="margin-bottom:8px">{isAr() ? `آخر ${num(12)} أسبوعًا` : 'Last 12 weeks'}</h3>
        <Heat days={heat} />
        <div class="row" style="gap:6px;margin-top:8px;justify-content:flex-end;align-items:center"><small class="muted">{isAr() ? 'أقل' : 'less'}</small><span class="heat legend"><i class="s0" /><i class="s1" /><i class="s2" /><i class="s3" /><i class="s4" /></span><small class="muted">{isAr() ? 'أكثر' : 'more'}</small></div>
        {empty && <p class="muted small" style="margin-top:8px">{isAr() ? 'تمتلئ الخريطة عندما تسجّل صلاة، أو تقرأ صفحة من المصحف، أو تُتمّ أذكار الصباح أو المساء، أو تسبّح.' : 'The map fills in when you log a prayer, read a mushaf page, finish morning or evening adhkar, or use the tasbih.'}</p>}
      </section>

      <div style="margin:12px 0"><Seg value={span} options={[{ v: '7', label: isAr() ? `${num(7)} أيام` : '7 days' }, { v: '30', label: isAr() ? `${num(30)} يومًا` : '30 days' }, { v: '84', label: isAr() ? `${num(12)} أسبوعًا` : '12 weeks' }]} onChange={setSpan} /></div>
      <section class="card">
        <div class="stats-3">
          <Stat v={num(tt.prayers)} l={isAr() ? 'صلاة مسجّلة' : 'Prayers logged'} s={frac(tt.prayers, days.length * 5)} />
          <Stat v={num(tt.pages)} l={isAr() ? 'صفحة من المصحف' : 'Mushaf pages'} s={goal ? (isAr() ? `الهدف ${num(goal)} يوميًا` : `goal ${goal}/day`) : undefined} />
          <Stat v={num(tt.adhkar)} l={isAr() ? 'جلسة أذكار' : 'Adhkar sessions'} s={isAr() ? 'صباح ومساء' : 'morning & evening'} />
          <Stat v={fmtNum(tt.tasbih)} l={isAr() ? 'تسبيحة' : 'Tasbih taps'} />
          <Stat v={num(tt.fasts)} l={isAr() ? 'يوم صيام' : 'Fasting days'} />
          <Stat v={num(tt.active)} l={isAr() ? 'يوم نشاط' : 'Active days'} s={frac(tt.active, days.length)} />
        </div>
        <div class="grid-2" style="margin-top:12px">
          <button class="btn secondary sm" onClick={() => navigate('/library/tracker')}>{isAr() ? 'متتبع الصلوات' : 'Prayer tracker'}</button>
          <button class="btn secondary sm" onClick={() => navigate('/library/khatma')}>{isAr() ? 'خطة الختمة' : 'Khatma plan'}</button>
        </div>
      </section>

      <section class="card" style="margin-top:12px">
        <h3>{isAr() ? 'هدف القراءة اليومي' : 'Daily reading goal'}</h3>
        <p class="text-2 small" style="margin:6px 0 10px">{isAr() ? 'عدد صفحات المصحف في اليوم. تُحتسب الصفحة حين تفتحها في المصحف أو تمرّ عليها في وضع الآيات.' : 'Mushaf pages per day. A page counts when you open it in the mushaf or pass it in ayah view.'}</p>
        <div class="chips">{[0, 1, 2, 4, 5, 10, 20].map((n) => <button key={n} class="chip" aria-pressed={goal === n} onClick={() => updateSettings({ dailyPages: n })}>{n === 0 ? (isAr() ? 'بلا هدف' : 'None') : num(n)}</button>)}</div>
        {goal > 0 && <p class="muted small" style="margin-top:8px">{isAr() ? `بهذا المعدّل يُختم المصحف (${num(604)} صفحات) في نحو ${daysWord(Math.ceil(604 / goal))}.` : `At this pace the mushaf (604 pages) takes about ${Math.ceil(604 / goal)} days.`}</p>}
      </section>
      <p class="muted small" style="margin-top:12px;text-align:center">{isAr() ? 'سجل خاص على جهازك فقط — لا حساب ولا ترتيب ولا مقارنة بأحد. لا يُحسب ثواب ولا يُقيَّم إيمان.' : 'A private log on your device only — no account, no ranking, no comparison. No reward counting or judgement.'}</p>
    </main>
  );
}
