import { EX, PROGRAM } from './data.js';

export const DAY = 864e5;
export const RAMP = 6; // séances de reprise (2 séries par exercice)
const round = n => Math.round(n * 100) / 100;

export const emptyState = () => ({ v: 1, sessions: [], body: [], swaps: {}, steps: {}, active: null, lastBackup: 0 });
export const stepOf = (st, ex) => st.steps[ex] || EX[ex].step;
export const nextType = st => st.sessions.length && st.sessions.at(-1).type === 'A' ? 'B' : 'A';

export function plan(st, type) {
  return PROGRAM[type].map(([base, sets]) => ({ ex: st.swaps[base] || base, base, planned: st.sessions.length < RAMP ? Math.min(2, sets) : sets, sets: [] }));
}

export function logsOf(st, ex) {
  return st.sessions.flatMap(s => s.entries.filter(e => e.ex === ex && e.sets.length).map(e => ({ t: s.t, planned: e.planned, sets: e.sets })));
}

// Résumé d'un passage : séries faites à la charge la plus lourde.
export function top(log) {
  const w = Math.max(...log.sets.map(s => s.w));
  const reps = log.sets.filter(s => s.w === w).map(s => s.r);
  const total = reps.reduce((a, b) => a + b, 0);
  return { w, reps, total, mean: total / reps.length, best: Math.max(...reps) };
}

function lighter(w, step) {
  const x = round(Math.floor(round(w * 0.9 / step)) * step);
  return x >= step ? x : w;
}

export function recommend(st, ex, now = Date.now()) {
  const d = EX[ex], step = stepOf(st, ex), logs = logsOf(st, ex);
  if (!logs.length) {
    return { w: d.start, r: d.lo, tag: 'debut', why: d.kind === 'temps' ? 'Première fois : arrête-toi avant que la position se dégrade.' : 'Première fois : commence léger. Ajuste pour finir avec 1 ou 2 répétitions en réserve.' };
  }
  const last = logs.at(-1), l = top(last);
  if (d.kind === 'temps') {
    const min = Math.min(...l.reps);
    if (min >= d.hi) return { w: 0, r: d.hi, tag: 'pareil', why: `${d.hi} s tenues partout. Garde ce temps en soignant la position.` };
    const r = Math.min(d.hi, min + 5);
    return { w: 0, r, tag: 'plus', why: `Vise ${r} s à chaque série.` };
  }
  if (now - last.t > 21 * DAY) {
    const w = lighter(l.w, step);
    if (w < l.w) return { w, r: d.lo, tag: 'moins', why: 'Plus de trois semaines sans cet exercice : on reprend un peu plus léger.' };
  }
  if (l.reps.length >= last.planned && l.reps.every(r => r >= d.hi)) {
    return { w: round(l.w + step), r: d.lo, tag: 'plus', why: `${d.hi} répétitions partout : tu peux monter.` };
  }
  if (l.reps.every(r => r < d.lo)) {
    const w = lighter(l.w, step);
    if (w < l.w) return { w, r: d.lo, tag: 'moins', why: `Moins de ${d.lo} répétitions : allège un peu.` };
  }
  const three = logs.slice(-3).map(top);
  if (three.length === 3 && three.every(x => x.w === l.w)) {
    const [a, b, c] = three, better = x => x.total > a.total || x.mean > a.mean;
    const w = lighter(l.w, step);
    if (!better(b) && !better(c) && w < l.w) return { w, r: d.hi, tag: 'moins', why: 'Trois séances sans progrès : baisse de 10 % pour mieux repartir.' };
  }
  return { w: l.w, r: Math.min(d.hi, Math.max(d.lo, l.reps[0])), tag: 'pareil', why: `Même charge. Essaie d’ajouter une répétition, jusqu’à ${d.hi}.` };
}

// Record : charge plus lourde, ou plus de répétitions à la charge record.
export function record(logs) {
  let r = null;
  for (const g of logs) { const x = top(g); if (!r || x.w > r.w || (x.w === r.w && x.best > r.r)) r = { w: x.w, r: x.best, t: g.t }; }
  return r;
}
export function newRecords(st, session) {
  return session.entries.filter(e => e.sets.length).filter(e => {
    const before = record(logsOf({ sessions: st.sessions.filter(s => s.t < session.t) }, e.ex)), x = top(e);
    return before && (x.w > before.w || (x.w === before.w && x.best > before.r));
  }).map(e => e.ex);
}

export function weekStart(now = Date.now()) {
  const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime();
}
export const thisWeek = (st, now = Date.now()) => st.sessions.filter(s => s.t >= weekStart(now)).length;

export function bodyStats(body) {
  if (!body.length) return null;
  const kg = body.at(-1).kg, end = body.at(-1).t, pts = body.filter(b => end - b.t <= 35 * DAY);
  const out = { kg, protein: [Math.round(kg * 1.6), Math.round(kg * 2.2)], target: [Math.round(kg * 2.5), Math.round(kg * 5)], rate: null };
  if (pts.length >= 3 && end - pts[0].t >= 13 * DAY) {
    const x = pts.map(b => (b.t - end) / (7 * DAY)), y = pts.map(b => b.kg);
    const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
    out.rate = Math.round(1000 * x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0));
  }
  return out;
}

// Contrôle strict d'une sauvegarde : tout ce qui n'est pas attendu est refusé.
export function parseBackup(text) {
  const bad = () => { throw new Error('Ce fichier n’est pas une sauvegarde Palier.'); };
  let o; try { o = JSON.parse(text); } catch { bad(); }
  const num = (n, max = 1e4) => typeof n === 'number' && n >= 0 && n <= max ? n : bad();
  const time = n => num(n, 8e15), arr = a => Array.isArray(a) ? a : bad(), ex = k => Object.hasOwn(EX, k) ? k : bad();
  if (!o || o.v !== 1) bad();
  const entries = a => arr(a).map(e => ({ ex: ex(e?.ex), base: ex(e.base), planned: num(e.planned, 20), sets: arr(e.sets).map(s => ({ w: num(s?.w), r: num(s.r) })) }));
  const sess = s => ({ t: time(s?.t), end: time(s.end ?? s.t), type: ['A', 'B'].includes(s.type) ? s.type : bad(), entries: entries(s.entries) });
  return {
    ...emptyState(),
    sessions: arr(o.sessions).map(sess).sort((a, b) => a.t - b.t),
    body: arr(o.body).map(b => ({ t: time(b?.t), kg: num(b.kg, 400) || bad() })).sort((a, b) => a.t - b.t),
    swaps: Object.fromEntries(Object.entries(o.swaps || {}).map(([k, v]) => [ex(k), ex(v)])),
    steps: Object.fromEntries(Object.entries(o.steps || {}).map(([k, v]) => [ex(k), num(v, 50) || bad()])),
  };
}
