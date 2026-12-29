import { EX, PROGRAM } from './data.js';

export const DAY = 864e5;
export const RAMP = 6; // séances de reprise (2 séries par exercice)
const round = n => Math.round(n * 100) / 100;

export const emptyState = () => ({ v: 1, profile: null, sessions: [], body: [], swaps: {}, steps: {}, loads: {}, active: null, lastBackup: 0 });
export const stepOf = (st, ex) => st.steps[ex] || EX[ex].step;

export const LEVELS = {
  debutant: { name: 'Débutant', about: 'Moins d’un an de pratique régulière, ou tu reprends.', load: [1, 1], shift: [0, 0], main: 0, plank: 0 },
  intermediaire: { name: 'Intermédiaire', about: 'Un à trois ans de pratique régulière.', load: [1.5, 1.3], shift: [-2, -2], main: 3, plank: 15 },
  expert: { name: 'Expert', about: 'Plus de trois ans, technique bien maîtrisée.', load: [2, 1.6], shift: [-3, -4], main: 4, plank: 30 },
};
export const levelOf = st => LEVELS[st.profile?.level] || LEVELS.debutant;
const isMain = ex => EX[ex].rest >= 120; // gros exercices, qui font travailler plusieurs muscles

// Fourchette visée selon le niveau : plus lourd et moins de répétitions sur les gros exercices.
export function rangeOf(st, ex) {
  const d = EX[ex], L = levelOf(st);
  if (d.kind === 'temps') return { lo: d.lo + L.plank, hi: d.hi + L.plank };
  return isMain(ex) ? { lo: d.lo + L.shift[0], hi: d.hi + L.shift[1] } : { lo: d.lo, hi: d.hi };
}
export function setsOf(st, ex, sets) {
  const L = levelOf(st);
  if (!L.main) return st.sessions.length < RAMP ? Math.min(2, sets) : sets;
  return isMain(ex) ? L.main : 3;
}
// Charge de départ volontairement prudente, selon le poids du corps et le niveau.
export function startOf(st, ex) {
  const d = EX[ex], step = stepOf(st, ex), kg = st.body.at(-1)?.kg ?? 70;
  if (d.kind === 'temps') return 0;
  return Math.max(step, round(Math.round(d.start * Math.min(1.4, Math.max(0.75, kg / 70)) * levelOf(st).load[isMain(ex) ? 0 : 1] / step) * step));
}
const ORDER = Object.keys(PROGRAM);
export const nextType = st => ORDER[(ORDER.indexOf(st.sessions.at(-1)?.type) + 1) % ORDER.length];
export const nameOf = type => PROGRAM[type]?.name || `Séance ${type}`; // A et B : anciennes séances

// Exercices d'une séance avec les remplacements choisis, sans doublon.
export function lineup(st, type) {
  const bases = PROGRAM[type].list.map(([b]) => b), used = new Set();
  return PROGRAM[type].list.map(([base, sets]) => {
    const s = st.swaps[base], ex = s && !bases.includes(s) && !used.has(s) ? s : base;
    used.add(ex);
    return { ex, base, planned: setsOf(st, ex, sets) };
  });
}
export const plan = (st, type) => lineup(st, type).map(e => ({ ...e, sets: [] }));

// Autres exercices possibles : d'abord les plus proches, hors de ceux déjà dans la séance.
export function options(ex, taken) {
  const free = k => k !== ex && !taken.includes(k), near = [...new Set([...EX[ex].alt, ...Object.keys(EX).filter(k => EX[k].muscle === EX[ex].muscle)])].filter(free);
  return { near, others: Object.keys(EX).filter(k => free(k) && !near.includes(k)) };
}
// Échauffement avant un gros exercice, si son muscle n'a pas encore travaillé dans la séance : 50 % puis 75 % de la charge.
const BAR = { dcbarre: 20 }; // on ne descend pas sous la barre vide
export function warmup(st, active, i = active.i) {
  const e = active.entries[i], d = EX[e.ex];
  if (d.kind === 'temps' || !isMain(e.ex) || e.sets.length || active.entries.some((x, k) => k !== i && x.sets.length && EX[x.ex].muscle === d.muscle)) return [];
  const w = recommend(st, e.ex).w, step = stepOf(st, e.ex), at = p => Math.max(BAR[e.ex] || step, round(Math.floor(round(w * p / step)) * step));
  const a = { w: at(.5), r: 10 }, b = { w: at(.75), r: 5 };
  return [a, b].filter((x, k) => x.w < w && (!k || x.w > a.w));
}
// Ajoute un exercice à la fin de la séance en cours, pour aujourd'hui seulement. Renvoie sa position.
export function add(st, active, ex) {
  if (active.entries.some(e => e.ex === ex)) return -1;
  return active.entries.push({ ex, base: ex, planned: setsOf(st, ex, 3), sets: [], added: true }) - 1;
}

// Change l'exercice en cours. Les séries déjà faites sont gardées ; le nouveau prend celles qui restent.
export function change(active, ex) {
  const e = active.entries[active.i];
  if (!e.sets.length) { if (EX[ex].muscle !== EX[e.ex].muscle) delete e.warm; e.ex = ex; return; }
  active.entries.splice(active.i + 1, 0, { ex, base: e.base, planned: Math.max(1, e.planned - e.sets.length), sets: [] });
  e.planned = e.sets.length; active.i++;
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

// Répétitions à atteindre avant d'ajouter n crans, pour en refaire environ lo - 1 à la nouvelle charge (formule d'Epley).
const repsFor = (w, step, lo, n = 1) => Math.ceil(round(30 * ((w + n * step) / w * (1 + (lo - 1) / 30) - 1)));
// Haut de la fourchette, repoussé de 4 répétitions au plus quand le cran suivant est gros (petits haltères surtout).
export function ceiling(st, ex, w) {
  const { lo, hi } = rangeOf(st, ex);
  return EX[ex].kind === 'temps' || !w ? hi : Math.min(hi + 4, Math.max(hi, repsFor(w, stepOf(st, ex), lo)));
}

export function recommend(st, ex, now = Date.now()) {
  const d = { ...EX[ex], ...rangeOf(st, ex) }, step = stepOf(st, ex), logs = logsOf(st, ex);
  // Charge fixée à la main : elle passe avant le conseil, jusqu'à la prochaine séance faite avec.
  const own = st.loads?.[ex];
  if (own && d.kind !== 'temps') return { w: own, r: d.lo, tag: 'choisi', why: 'Charge que tu as choisie. La suite partira de là.' };
  if (!logs.length) {
    return { w: startOf(st, ex), r: d.lo, tag: 'debut', why: d.kind === 'temps' ? 'Première fois : arrête-toi avant que la position se dégrade.' : 'Première fois : commence léger. Ajuste pour finir avec 1 ou 2 répétitions en réserve.' };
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
  const goal = ceiling(st, ex, l.w), low = Math.min(...l.reps), full = l.reps.length >= Math.max(2, last.planned);
  if (full && low >= Math.max(d.hi + 3, repsFor(l.w, step, d.lo, 2))) return { w: round(l.w + 2 * step), r: d.lo, tag: 'plus', why: 'Objectif largement dépassé : tu montes de deux crans.' };
  if (full && low >= goal) return { w: round(l.w + step), r: d.lo, tag: 'plus', why: `Objectif atteint : tu peux monter.` };
  // Juste après un gros cran, quelques répétitions de moins sont normales : on garde la charge.
  const slack = step > 0.15 * (l.w - step) ? 3 : 0;
  if (l.reps.every(r => r < d.lo - slack)) {
    const w = lighter(l.w, step);
    if (w < l.w) return { w, r: d.lo, tag: 'moins', why: `Moins de ${d.lo} répétitions : allège un peu.` };
  }
  const three = logs.slice(-3).map(top);
  if (three.length === 3 && three.every(x => x.w === l.w)) {
    const [a, b, c] = three, better = x => x.total > a.total || x.mean > a.mean;
    const w = lighter(l.w, step);
    if (full && !better(b) && !better(c) && low >= d.hi) return { w: round(l.w + step), r: d.lo, tag: 'plus', why: 'Tu es en haut de la fourchette depuis trois séances : on tente la charge suivante.' };
    if (!better(b) && !better(c) && w < l.w) return { w, r: d.hi, tag: 'moins', why: 'Trois séances sans progrès : baisse de 10 % pour mieux repartir.' };
  }
  // Objectif de chaque série : une répétition de plus que la dernière fois, sans dépasser le haut de la fourchette.
  const goals = l.reps.map(r => Math.min(goal, r + 1)), same = goals.every(g => g === goals[0]);
  return { w: l.w, r: goals[0], goals, tag: 'pareil', why: `Même charge, objectif ${same ? `${goals[0]} à chaque série` : goals.join(', ')}.${low >= d.hi && goal > d.hi ? ' Le cran suivant est gros, on le prépare.' : ''}` };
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
// Ascension : cent séances pour un sommet, avec un camp à chaque virage du chemin.
export const CAMPS = [0, 3, 10, 20, 35, 50, 75, 100];
export function climb(n) {
  const k = n && n % 100 === 0 ? 100 : n % 100, i = Math.min(CAMPS.length - 2, CAMPS.findLastIndex(c => c <= k));
  return { peak: Math.ceil(Math.max(1, n) / 100), leg: i, part: (k - CAMPS[i]) / (CAMPS[i + 1] - CAMPS[i]), left: CAMPS[i + 1] - k, last: i === CAMPS.length - 2 };
}
// Durée estimée : 40 s par série, le repos prévu, et 5 minutes pour l'échauffement et les changements de machine.
export const minutes = (st, type) => Math.round((lineup(st, type).reduce((n, e) => n + e.planned * (EX[e.ex].rest + 40), 0) / 60 + 5) / 5) * 5;
export const thisWeek = (st, now = Date.now()) => st.sessions.filter(s => s.t >= weekStart(now)).length;

export function bodyStats(body, profile) {
  if (!body.length) return null;
  const kg = body.at(-1).kg, end = body.at(-1).t, pts = body.filter(b => end - b.t <= 35 * DAY);
  const ref = profile?.h ? Math.min(kg, 25 * (profile.h / 100) ** 2) : kg; // évite de surestimer les protéines
  const out = { kg, protein: [Math.round(ref * 1.6), Math.round(ref * 2.2)], target: profile?.goal === 'stable' ? [-Math.round(kg * 2.5), Math.round(kg * 2.5)] : [Math.round(kg * 2.5), Math.round(kg * 5)], rate: null };
  if (pts.length >= 3 && end - pts[0].t >= 13 * DAY) {
    const x = pts.map(b => (b.t - end) / (7 * DAY)), y = pts.map(b => b.kg);
    const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
    out.rate = Math.round(1000 * x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0));
  }
  return out;
}

// Contrôle strict d'une sauvegarde : tout ce qui n'est pas attendu est refusé.
export function parseBackup(text) {
  const bad = () => { throw new Error('Ce fichier n’est pas une sauvegarde MONS.'); };
  let o; try { o = JSON.parse(text); } catch { bad(); }
  const num = (n, max = 1e4) => typeof n === 'number' && n >= 0 && n <= max ? n : bad();
  const time = n => num(n, 8e15), arr = a => Array.isArray(a) ? a : bad(), ex = k => Object.hasOwn(EX, k) ? k : bad();
  if (!o || o.v !== 1) bad();
  const entries = a => arr(a).map(e => ({ ex: ex(e?.ex), base: ex(e.base), planned: num(e.planned, 20), sets: arr(e.sets).map(s => ({ w: num(s?.w), r: num(s.r) })) }));
  const sess = s => ({ t: time(s?.t), end: time(s.end ?? s.t), type: (['A', 'B'].includes(s.type) || Object.hasOwn(PROGRAM, s.type)) ? s.type : bad(), entries: entries(s.entries) });
  const prof = p => p ? { h: num(p.h, 250) || bad(), level: Object.hasOwn(LEVELS, p.level) ? p.level : bad(), goal: ['masse', 'stable'].includes(p.goal) ? p.goal : bad() } : null;
  return {
    ...emptyState(),
    profile: prof(o.profile),
    sessions: arr(o.sessions).map(sess).sort((a, b) => a.t - b.t),
    body: arr(o.body).map(b => ({ t: time(b?.t), kg: num(b.kg, 400) || bad() })).sort((a, b) => a.t - b.t),
    swaps: Object.fromEntries(Object.entries(o.swaps || {}).map(([k, v]) => [ex(k), ex(v)])),
    loads: Object.fromEntries(Object.entries(o.loads || {}).map(([k, v]) => [ex(k), num(v, 500) || bad()])),
    steps: Object.fromEntries(Object.entries(o.steps || {}).map(([k, v]) => [ex(k), num(v, 50) || bad()])),
  };
}
