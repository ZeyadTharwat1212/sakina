/** Sections 20–21: adhkar library, counted session (resumable), source sheet, favourites, tasbih. */
import { useState } from 'preact/hooks';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { getAdhkar, type Dhikr } from '../lib/content';
import { useStore, updateUser, todayKey } from '../lib/store';
import { t, num, isAr, frac } from '../lib/i18n';
import { navigate } from '../lib/router';
import { TopBar, Sheet, Icon, useAsync, Loading, shareText, Toggle, Seg } from '../components/ui';
import { bumpActivity } from '../lib/stats';

const tap = () => { Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); };

export function AdhkarHome() {
  const { user, settings } = useStore();
  const pack = useAsync(getAdhkar, []);
  const [q, setQ] = useState('');
  const [showFav, setShowFav] = useState(false);
  if (!pack.data) return <main class="screen"><TopBar title={t('adhkar')} /><Loading error={pack.error} /></main>;
  const cats = pack.data.categories;
  const PINNED = ['أذكار الصباح', 'أذكار المساء', 'الأذكار بعد السلام من الصلاة', 'أذكار النوم', 'أذكار الاستيقاظ من النوم'];
  const pinned = PINNED.map((n) => cats.find((c) => c.name === n)).filter((c): c is NonNullable<typeof c> => !!c);
  const filtered = cats.filter((c) => !q || c.name.includes(q) || c.items.some((i) => i.text.includes(q)));
  // today's saved session for a category → how much of it is done (sessions are kept per day)
  const statusOf = (c: typeof cats[number]) => { const ses = user.sessions[`${c.id}:${todayKey()}`]; const total = c.items.reduce((a, i) => a + i.count, 0); const done = ses ? c.items.reduce((a, i) => a + Math.min(ses.progress[i.id] || 0, i.count), 0) : 0; return { total, done, complete: total > 0 && done >= total }; };
  const hr = new Date().getHours();
  const nowName = hr >= 4 && hr < 12 ? 'أذكار الصباح' : hr >= 15 && hr < 20 ? 'أذكار المساء' : hr >= 21 || hr < 3 ? 'أذكار النوم' : '';
  const favItems = cats.flatMap((c) => c.items.filter((i) => user.favAdhkar.includes(i.id)).map((i) => ({ ...i, cat: c })));
  return (
    <main class="screen">
      <TopBar title={t('adhkar')} right={<button class="icon-btn" aria-label={t('tasbih')} onClick={() => navigate('/adhkar/tasbih')}><Icon name="adhkar" /></button>} />
      <div class="grid-2" style="margin-bottom:12px">
        {pinned.map((c) => { const st = statusOf(c); const now = c.name === nowName; return (
          <button key={c.id} class={`card dhikr-card ${now ? 'now' : ''}`} onClick={() => navigate(`/adhkar/session/${c.id}`)}>
            <span class="row between" style="gap:6px;align-items:flex-start"><strong>{c.name}</strong>{st.complete ? <span class="badge ok">✓</span> : now ? <span class="badge ok">{isAr() ? 'الآن' : 'now'}</span> : null}</span>
            <small class="muted">{st.complete ? (isAr() ? 'اكتملت اليوم' : 'done today') : st.done ? `${frac(st.done, st.total)} ${isAr() ? 'اليوم' : 'today'}` : `${num(c.items.length)} ${isAr() ? 'ذكرًا' : 'items'}`}</small>
            {settings.showProgress && <span class="progress" aria-hidden="true"><span style={`display:block;height:100%;background:var(--primary);width:${st.total ? (st.done / st.total) * 100 : 0}%`} /></span>}
          </button>); })}
        <button class="card dhikr-card" onClick={() => navigate('/adhkar/tasbih')}>
          <span class="row between"><strong>{t('tasbih')}</strong><Icon name="adhkar" /></span>
          <small class="muted">{isAr() ? `اليوم: ${num(user.activity?.[todayKey()]?.tasbih || 0)} · تسبيح بعد الصلاة` : `Today: ${user.activity?.[todayKey()]?.tasbih || 0} · after-prayer tasbih`}</small>
        </button>
      </div>
      <div class="row" style="margin-bottom:12px">
        <input class="input" placeholder={t('search')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        <button class="chip" aria-pressed={showFav} onClick={() => setShowFav(!showFav)}><Icon name="star" />{num(user.favAdhkar.length)}</button>
      </div>
      {showFav ? (
        favItems.length ? <div class="list">{favItems.map((i) => <button key={i.id} class="list-item" onClick={() => navigate(`/adhkar/session/${i.cat.id}`)}><span class="grow"><span class="dhikr-text" style="font-size:1em;text-align:start;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">{i.text}</span><span class="sub">{i.cat.name}</span></span></button>)}</div>
          : <p class="muted" style="text-align:center;padding:24px">{isAr() ? 'لا مفضلة بعد.' : 'No favourites yet.'}</p>
      ) : (
        <div class="list">
          {filtered.map((c) => (
            <button key={c.id} class="list-item" onClick={() => navigate(`/adhkar/session/${c.id}`)}>
              <span class="grow"><span class="title">{c.name}</span><br /><span class="sub">{num(c.items.length)} · {c.items.filter((i) => i.ref).length === c.items.length ? (isAr() ? 'كل الأذكار بمرجع' : 'all referenced') : `${frac(c.items.filter((i) => i.ref).length, c.items.length)} ${isAr() ? 'بمرجع' : 'referenced'}`}</span></span>
            </button>
          ))}
        </div>
      )}
      <p class="muted small" style="margin-top:16px;text-align:center">{isAr() ? 'المصدر: مجموعة azkar-db المستندة إلى حصن المسلم · التخريج قيد المراجعة' : 'Source: azkar-db (Hisn al-Muslim based) · takhrij under review'} · <a href="#/library/sources">{t('sources')}</a></p>
    </main>
  );
}

export function DhikrSession({ catId }: { catId: number }) {
  const { user, settings } = useStore();
  const pack = useAsync(getAdhkar, []);
  const [idx, setIdx] = useState(0);
  const [src, setSrc] = useState<Dhikr | null>(null);
  const [listMode, setListMode] = useState(false);
  if (!pack.data) return <main class="screen"><TopBar title={t('adhkar')} onBack /><Loading error={pack.error} /></main>;
  const cat = pack.data.categories.find((c) => c.id === catId);
  if (!cat) return <main class="screen"><TopBar title={t('adhkar')} onBack /><p class="muted">—</p></main>;
  const key = `${catId}:${todayKey()}`;
  const session = user.sessions[key] || { catId, progress: {}, startedAt: Date.now() };
  const item = cat.items[idx];
  const done = session.progress[item.id] || 0;
  const total = cat.items.reduce((a, i) => a + i.count, 0);
  const doneTotal = cat.items.reduce((a, i) => a + Math.min(session.progress[i.id] || 0, i.count), 0);
  const allDone = cat.items.every((i) => (session.progress[i.id] || 0) >= i.count);
  const save = (progress: Record<number, number>) => {
    const complete = cat.items.every((i) => (progress[i.id] || 0) >= i.count);
    updateUser((u) => ({
      sessions: { ...u.sessions, [key]: { ...session, progress, completedAt: complete ? Date.now() : session.completedAt } },
      log: complete && /الصباح|المساء/.test(cat.name) ? { ...u.log, [todayKey()]: { ...(u.log[todayKey()] || {}), [cat.name.includes('الصباح') ? 'adhkarMorning' : 'adhkarEvening']: true } } : u.log,
    }));
  };
  const inc = () => {
    tap();
    const next = Math.min(done + 1, item.count);
    const progress = { ...session.progress, [item.id]: next };
    save(progress);
    if (next >= item.count && idx < cat.items.length - 1) setTimeout(() => setIdx(idx + 1), 250);
  };
  const dec = () => save({ ...session.progress, [item.id]: Math.max(0, done - 1) });
  const isFav = user.favAdhkar.includes(item.id);
  const toggleFav = () => updateUser((u) => ({ favAdhkar: isFav ? u.favAdhkar.filter((x) => x !== item.id) : [...u.favAdhkar, item.id] }));

  return (
    <main class="screen">
      <TopBar title={cat.name} onBack right={<button class="chip" aria-pressed={listMode} onClick={() => setListMode(!listMode)}>{listMode ? t('counter') : (isAr() ? 'قائمة' : 'List')}</button>} />
      {settings.showProgress && <div class="progress" style="margin-bottom:12px" role="progressbar" aria-valuenow={doneTotal} aria-valuemax={total}><div style={`width:${(doneTotal / total) * 100}%`} /></div>}
      {listMode ? (
        <div class="stack">
          {cat.items.map((i) => (
            <section key={i.id} class="card">
              <p class="dhikr-text" style="text-align:start">{i.text}</p>
              <div class="row between" style="margin-top:8px"><small class="muted">{t('count')}: {num(i.count)}{i.ref ? ` · ${i.ref}` : ''}</small><button class="btn ghost sm" onClick={() => setSrc(i)}>{t('source')}</button></div>
            </section>
          ))}
        </div>
      ) : (
        <>
          <section class="card" style="text-align:center">
            <small class="muted num">{frac(idx + 1, cat.items.length)}</small>
            <p class="dhikr-text" style="margin:12px 0">{item.text}</p>
            <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
              <span class="badge">{t('count')}: {num(item.count)}</span>
              {item.ref ? <span class="badge ok">{item.ref}</span> : <span class="badge warn">{isAr() ? 'المرجع قيد المراجعة' : 'reference pending'}</span>}
            </div>
          </section>
          <button class="counter-btn" style={`--pct:${Math.min(1, done / Math.max(1, item.count))}`} onClick={inc} aria-label={`${t('counter')} ${done} / ${item.count}`}><span>{num(done)}<span style="font-size:.38em;opacity:.85;display:block;margin-top:-.2em">{isAr() ? `من ${num(item.count)}` : `of ${item.count}`}</span></span></button>
          <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
            <button class="btn secondary sm" disabled={!done} onClick={dec}><Icon name="undo" />{t('undo')}</button>
            <button class="btn secondary sm" onClick={() => setSrc(item)}><Icon name="info" />{t('source')}</button>
            <button class="btn secondary sm" aria-pressed={isFav} onClick={toggleFav}><Icon name="star" />{isFav ? '★' : '☆'}</button>
            <button class="btn secondary sm" onClick={() => shareText(`${item.text}\n${item.ref ? `[${item.ref}]` : ''}`)}><Icon name="share" />{t('share')}</button>
          </div>
          <div class="row between" style="margin-top:16px">
            <button class="btn ghost sm" disabled={idx >= cat.items.length - 1} onClick={() => setIdx(idx + 1)}>{isAr() ? 'التالي' : 'Next'} ›</button>
            <button class="btn ghost sm" disabled={idx <= 0} onClick={() => setIdx(idx - 1)}>‹ {isAr() ? 'السابق' : 'Previous'}</button>
          </div>
          {allDone && <p class="card soft" style="text-align:center;margin-top:16px">{t('complete')} ✓ <br /><small class="muted">{isAr() ? 'الجلسة محفوظة محليًا لهذا اليوم فقط.' : 'Saved locally for today only.'}</small></p>}
          <p class="muted small" style="margin-top:16px;text-align:center">{isAr() ? 'العدد الوارد من المصدر؛ أي هدف شخصي يختلف عنه ليس سُنّة. يُستكمل العدّاد إذا خرجت وعدت اليوم.' : 'Counts come from the source; a different personal target is not a sunnah. The counter resumes if you leave and return today.'}</p>
        </>
      )}
      <Sheet open={!!src} onClose={() => setSrc(null)} title={t('source')}>
        {src && (
          <>
            <p class="dhikr-text" style="text-align:start;font-size:1.05em">{src.text}</p>
            <hr />
            <dl class="kv">
              <dt>{t('count')}</dt><dd>{num(src.count)}</dd>
              <dt>{isAr() ? 'التخريج' : 'Reference'}</dt><dd>{src.ref || <span class="badge warn">{isAr() ? 'غير مُسجَّل في المصدر الرقمي — يحتاج مراجعة' : 'not recorded in the digital source — needs review'}</span>}</dd>
              {src.note && <><dt>{isAr() ? 'ملاحظة' : 'Note'}</dt><dd class="body-text" style="font-size:1em">{src.note}</dd></>}
              <dt>{isAr() ? 'المجموعة' : 'Pack'}</dt><dd>azkar-db ← حصن المسلم (القحطاني) · <span class="badge warn">{t('notReviewed')}</span></dd>
            </dl>
            <p class="muted small" style="margin-top:12px">{isAr() ? 'الفضل المذكور في الملاحظة منقول من المصدر الرقمي ولم تُراجع نسبته بعد.' : 'Any virtue in the note is quoted from the digital source and not yet verified.'}</p>
          </>
        )}
      </Sheet>
    </main>
  );
}

/** After-prayer tasbih: 33 + 33 + 33, then the tahlil that completes the hundred (Sahih Muslim 597). */
const AFTER_PRAYER = [
  { text: 'سبحان الله', n: 33 }, { text: 'الحمد لله', n: 33 }, { text: 'الله أكبر', n: 33 },
  { text: 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير', n: 1 },
];

export function Tasbih() {
  const { user } = useStore();
  const { count, target } = user.tasbih;
  const label = user.tasbih.label || '';
  const [hapt, setHapt] = useState(() => { try { return localStorage.getItem('sakina.tasbih.haptics') !== '0'; } catch { return true; } });
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<'free' | 'salah'>('free');
  const [step, setStep] = useState(0);   // after-prayer sequence: which phrase
  const [sc, setSc] = useState(0);       // …and how many of it
  const PRESETS = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'لا حول ولا قوة إلا بالله', 'سبحان الله وبحمده', 'اللهم صلِّ على محمد'];
  const set = (p: Partial<typeof user.tasbih>) => updateUser((u) => ({ tasbih: { ...u.tasbih, ...p } }));
  const today = user.activity?.[todayKey()]?.tasbih || 0;
  const bump = (n: number, p: Partial<typeof user.tasbih> = {}) => updateUser((u) => ({ tasbih: { ...u.tasbih, ...p, total: Math.max(0, (u.tasbih.total || 0) + n) }, activity: bumpActivity(u, { tasbih: n }) }));
  const setHaptics = (v: boolean) => { setHapt(v); try { localStorage.setItem('sakina.tasbih.haptics', v ? '1' : '0'); } catch { /* not stored */ } };
  const seqDone = step >= AFTER_PRAYER.length;
  const cur = AFTER_PRAYER[Math.min(step, AFTER_PRAYER.length - 1)];
  const tapSeq = () => {
    if (seqDone) return;
    if (hapt) tap();
    bump(1);
    if (sc + 1 >= cur.n) { if (hapt) setTimeout(tap, 120); setStep(step + 1); setSc(0); } else setSc(sc + 1);
  };
  const seqTotal = AFTER_PRAYER.slice(0, step).reduce((a, x) => a + x.n, 0) + (seqDone ? 0 : sc);
  return (
    <main class="screen">
      <TopBar title={t('tasbih')} onBack />
      <div style="margin-bottom:12px"><Seg value={mode} options={[{ v: 'free', label: isAr() ? 'تسبيح حر' : 'Free count' }, { v: 'salah', label: isAr() ? 'بعد الصلاة' : 'After prayer' }]} onChange={setMode} /></div>
      {mode === 'salah' ? (
        <section class="card" style="text-align:center">
          <div class="chips" style="justify-content:center;margin-bottom:8px">{AFTER_PRAYER.map((x, i) => <span key={i} class={`chip ${i === step ? 'on' : ''}`} style={i < step ? 'opacity:.55' : ''}>{i < step ? '✓ ' : ''}{num(x.n)}</span>)}</div>
          {seqDone ? <p class="card soft" style="margin:12px 0">{isAr() ? 'تمّت المئة ✓' : 'The hundred is complete ✓'}</p> : <p class="dhikr-text" style="margin:8px 0 0;font-size:1.25em">{cur.text}</p>}
          <button class="counter-btn" disabled={seqDone} style={`--pct:${seqDone ? 1 : sc / cur.n}`} onClick={tapSeq} aria-label={`${cur.text} ${sc} / ${cur.n}`}><span>{num(seqDone ? 100 : sc)}<span style="font-size:.38em;opacity:.85;display:block;margin-top:-.2em">{seqDone ? '' : isAr() ? `من ${num(cur.n)}` : `of ${cur.n}`}</span></span></button>
          <small class="muted">{frac(seqTotal, 100)}</small>
          <div class="row" style="justify-content:center;gap:8px;margin-top:8px"><button class="btn secondary sm" onClick={() => { setStep(0); setSc(0); }}>{isAr() ? 'ابدأ من جديد' : 'Start again'}</button></div>
          <p class="muted small" style="margin-top:12px">{isAr() ? 'سبحان الله ٣٣، الحمد لله ٣٣، الله أكبر ٣٣، ثم تمام المئة بالتهليل — صحيح مسلم (٥٩٧).' : 'Subhan Allah 33, al-hamdu lillah 33, Allahu akbar 33, then the tahlil completes the hundred — Sahih Muslim (597).'} <span class="badge warn">{t('notReviewed')}</span></p>
        </section>
      ) : (
      <section class="card" style="text-align:center">
        <div class="chips" style="justify-content:center;margin-bottom:8px">{[33, 99, 100, 1000].map((x) => <button key={x} class="chip" aria-pressed={target === x} onClick={() => set({ target: x })}>{num(x)}</button>)}</div>
        <small class="muted">{t('target')} — {isAr() ? 'اختيار شخصي، ليس عددًا مسنونًا بذاته' : 'your own choice, not a prescribed count'}</small>
        {label && <p class="dhikr-text" style="margin:8px 0 0;font-size:1.3em">{label}</p>}
        <button class="counter-btn" style={`--pct:${count / Math.max(1, target)}`} onClick={() => { if (hapt) tap(); bump(1, { count: count + 1 >= target ? 0 : count + 1 }); if (count + 1 >= target && hapt) setTimeout(tap, 120); }}><span>{num(count)}<span style="font-size:.38em;opacity:.85;display:block;margin-top:-.2em">{isAr() ? `من ${num(target)}` : `of ${target}`}</span></span></button>
        <small class="muted">{isAr() ? `اليوم: ${num(today)} · الإجمالي: ${num(user.tasbih.total || 0)}` : `Today: ${today} · Total: ${user.tasbih.total || 0}`}</small>
        <div class="row" style="justify-content:center;gap:8px">
          <button class="btn secondary sm" disabled={!count} onClick={() => bump(-1, { count: count - 1 })}><Icon name="undo" />{t('undo')}</button>
          <button class="btn secondary sm" onClick={() => set({ count: 0 })}>{t('reset')}</button>
        </div>
      </section>
      )}
      <section class="card" style="margin-top:12px"><Toggle label={isAr() ? 'اهتزاز' : 'Haptics'} checked={hapt} onChange={setHaptics} /></section>
      {mode === 'free' && (
      <section class="card" style="margin-top:12px">
        <div class="row between"><h3>{isAr() ? 'الذكر' : 'Dhikr'}</h3><button class="btn ghost sm" onClick={() => setEditing(!editing)}>{isAr() ? 'إضافة ذكر' : 'Custom'}</button></div>
        <div class="chips scroll" style="margin-top:8px">{PRESETS.map((x) => <button key={x} class="chip" aria-pressed={label === x} onClick={() => set({ label: x, count: 0 })}>{x}</button>)}<button class="chip" aria-pressed={!label} onClick={() => set({ label: '', count: 0 })}>{isAr() ? 'بدون' : 'None'}</button></div>
        {editing && <input class="input" style="margin-top:8px" placeholder={isAr() ? 'اكتب ذكرًا خاصًا' : 'Custom dhikr'} value={label} onInput={(e) => set({ label: (e.target as HTMLInputElement).value })} />}
      </section>
      )}
    </main>
  );
}
