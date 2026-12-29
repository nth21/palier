import test from 'node:test';
import assert from 'node:assert/strict';
import { EX, PROGRAM, MUSCLES } from '../data.js';
import * as L from '../logic.js';

const now = Date.UTC(2027, 0, 20, 12);
const st = (ex, ...runs) => ({ ...L.emptyState(), sessions: runs.map((sets, i) => ({ t: now - (runs.length - i) * 3 * L.DAY, type: 'A', entries: [{ ex, base: ex, planned: 3, sets: sets.map(([w, r]) => ({ w, r })) }] })) });
const three = (w, ...r) => r.map(x => [w, x]);

test('catalogue cohérent', () => {
  for (const [k, e] of Object.entries(EX)) { assert.ok(e.lo < e.hi && e.how.length === 3 && MUSCLES[e.muscle], k); for (const a of e.alt) assert.ok(EX[a] && a !== k, `${k}→${a}`); }
  for (const p of Object.values(PROGRAM)) for (const [k] of p.list) assert.ok(EX[k]);
});
test('ordre Push, Pull, Leg, y compris après d’anciennes séances A/B', () => {
  const after = x => L.nextType({ sessions: x ? [{ type: x }] : [] });
  assert.deepEqual([after(), after('B'), after('push'), after('pull'), after('leg')], ['push', 'push', 'pull', 'leg', 'push']); assert.equal(L.nameOf('A'), 'Séance A');
});
test('reprise à 2 séries puis volume complet', () => {
  const s = L.emptyState(); assert.ok(L.plan(s, 'push').every(e => e.planned === 2));
  s.sessions = Array(6).fill({ type: 'A', entries: [] }); assert.deepEqual(L.plan(s, 'pull').map(e => e.planned), [3, 3, 3, 3, 3, 2]);
});
test('jamais deux fois le même exercice dans une séance', () => {
  const s = { ...L.emptyState(), swaps: { dchalt: 'incline', ecarte: 'devmachine', triceps: 'devmachine' } }, ex = L.plan(s, 'push').map(e => e.ex);
  assert.equal(new Set(ex).size, ex.length); assert.ok(ex.includes('dchalt') && ex.includes('devmachine'));
  for (const t of Object.keys(PROGRAM)) { const l = L.plan(L.emptyState(), t).map(e => e.ex); for (const e of l) { const o = L.options(e, l); assert.ok(o.near.length, e); assert.ok(![...o.near, ...o.others].some(x => l.includes(x))); } }
});
test('changer d’exercice en cours de séance', () => {
  const a = { i: 0, entries: L.plan({ ...L.emptyState(), sessions: Array(6).fill({ type: 'leg', entries: [] }) }, 'push') };
  L.change(a, 'dcbarre'); assert.equal(a.entries[0].ex, 'dcbarre'); assert.equal(a.entries.length, 6);
  a.entries[0].sets.push({ w: 20, r: 12 }); L.change(a, 'devmachine');
  assert.deepEqual(a.entries.slice(0, 2).map(e => [e.ex, e.planned, e.sets.length]), [['dcbarre', 1, 1], ['devmachine', 2, 0]]); assert.equal(a.i, 1);
});
test('monte quand tout est au maximum', () => assert.deepEqual([L.recommend(st('presse', three(40, 12, 12, 12)), 'presse', now)].map(r => [r.w, r.r, r.tag]), [[45, 8, 'plus']]));
test('ne monte pas si une série manque ou est plus courte', () => {
  assert.equal(L.recommend(st('presse', three(40, 12, 12)), 'presse', now).w, 40);
  assert.equal(L.recommend(st('presse', three(40, 12, 12, 11)), 'presse', now).w, 40);
});
test('-10 % après trois séances bloquées, pas avant', () => {
  const r = three(50, 9, 9, 8);
  assert.equal(L.recommend(st('presse', r, r), 'presse', now).w, 50);
  assert.equal(L.recommend(st('presse', r, r, r), 'presse', now).w, 45);
  assert.equal(L.recommend(st('presse', r, r, three(50, 10, 9, 8)), 'presse', now).w, 50);
});
test('allège si trop lourd, jamais sous un palier', () => {
  assert.equal(L.recommend(st('presse', three(60, 6, 5, 5)), 'presse', now).w, 50);
  assert.equal(L.recommend(st('elevlat', three(1, 5, 5, 5)), 'elevlat', now).w, 1);
});
test('reprend plus léger après une longue pause', () => assert.equal(L.recommend(st('presse', three(50, 12, 12, 12)), 'presse', now + 30 * L.DAY).w, 45));
test('gainage en secondes', () => { assert.equal(L.recommend(st('planche', three(0, 40, 35, 35)), 'planche', now).r, 40); assert.equal(L.recommend(st('planche', three(0, 60, 60, 60)), 'planche', now).r, 60); });
test('décimales propres et palier personnalisé', () => {
  const s = st('elevpoulie', three(3.75, 19, 19, 19)); assert.equal(L.recommend(s, 'elevpoulie', now).w, 5);
  s.steps.elevpoulie = 2.5; assert.equal(L.recommend(s, 'elevpoulie', now).w, 6.25);
});
test('records', () => {
  const s = st('presse', three(40, 10, 10, 10), three(40, 11, 10, 10)); assert.deepEqual(L.newRecords(s, s.sessions[1]), ['presse']); assert.deepEqual(L.newRecords(s, s.sessions[0]), []);
});
test('poids du corps', () => {
  const b = [0, 7, 14, 21].map((d, i) => ({ t: now + d * L.DAY, kg: 70 + i * 0.25 })), r = L.bodyStats(b);
  assert.equal(r.rate, 250); assert.deepEqual(L.bodyStats([{ t: now, kg: 70 }]), { kg: 70, protein: [112, 154], target: [175, 350], rate: null });
});
test('sauvegarde : aller-retour et refus', () => {
  const s = st('presse', three(40, 12, 12, 12)); s.body = [{ t: now, kg: 70 }]; s.swaps = { presse: 'goblet' };
  const r = L.parseBackup(JSON.stringify(s)); assert.equal(r.sessions[0].entries[0].sets.length, 3); assert.deepEqual(r.swaps, s.swaps);
  for (const x of ['', '{}', 'null', '{"v":1}', JSON.stringify({ ...s, body: [{ t: 1, kg: '<img>' }] }), JSON.stringify({ ...s, swaps: { constructor: 'presse' } })]) assert.throws(() => L.parseBackup(x));
});

test('niveaux : mêmes exercices, charges et répétitions différentes', () => {
  const mk = (level, kg) => ({ ...L.emptyState(), profile: { h: 180, level, goal: 'masse' }, body: [{ t: now, kg }] });
  const d = mk('debutant', 70), i = mk('intermediaire', 70), e = mk('expert', 90);
  for (const t of Object.keys(PROGRAM)) assert.deepEqual(L.plan(d, t).map(x => x.ex), L.plan(e, t).map(x => x.ex));
  assert.deepEqual([d, i, e].map(s => L.rangeOf(s, 'presse')), [{ lo: 8, hi: 12 }, { lo: 6, hi: 10 }, { lo: 5, hi: 8 }]);
  assert.deepEqual([d, i, e].map(s => L.startOf(s, 'presse')), [40, 60, 105]);
  assert.deepEqual(L.plan(e, 'push').map(x => x.planned), [4, 4, 3, 3, 3, 3]);
  for (const s of [d, i, e, mk('debutant', 40)]) for (const k of Object.keys(EX)) { const r = L.recommend(s, k, now), g = L.rangeOf(s, k); assert.ok(g.lo < g.hi && r.w >= (EX[k].kind === 'temps' ? 0 : L.stepOf(s, k)), k); }
});
test('objectif et taille', () => {
  const b = [{ t: now, kg: 110 }]; assert.deepEqual(L.bodyStats(b, { h: 180, goal: 'stable' }).protein, [130, 178]); assert.deepEqual(L.bodyStats(b, { h: 180, goal: 'stable' }).target, [-275, 275]);
});
test('profil dans la sauvegarde', () => {
  const s = { ...L.emptyState(), profile: { h: 180, level: 'expert', goal: 'masse' } }; assert.deepEqual(L.parseBackup(JSON.stringify(s)).profile, s.profile);
  assert.throws(() => L.parseBackup(JSON.stringify({ ...s, profile: { h: 180, level: '__proto__', goal: 'masse' } })));
});

test('charge fixée à la main', () => {
  const s = st('presse', three(40, 12, 12, 12)); s.loads = { presse: 80 }; assert.equal(L.recommend(s, 'presse', now).w, 80);
  assert.deepEqual(L.parseBackup(JSON.stringify(s)).loads, { presse: 80 }); assert.throws(() => L.parseBackup(JSON.stringify({ ...s, loads: { presse: 'x' } })));
  s.loads = {}; s.sessions.push({ t: now, type: 'leg', entries: [{ ex: 'presse', base: 'presse', planned: 3, sets: three(80, 12, 12, 12).map(([w, r]) => ({ w, r })) }] }); assert.equal(L.recommend(s, 'presse', now).w, 85);
});

test('objectifs automatiques : une répétition de plus, puis la charge monte', () => {
  const r = L.recommend(st('presse', three(40, 12, 10, 9)), 'presse', now); assert.deepEqual([r.w, r.goals], [40, [12, 11, 10]]);
  // un trimestre où chaque objectif est atteint, sans aucun réglage
  const s = L.emptyState(), seen = []; s.sessions = Array(6).fill({ t: 1, type: 'pull', entries: [] });
  for (let i = 0; i < 12; i++) {
    const t = now + i * 7 * L.DAY, g = L.recommend(s, 'presse', t), reps = [0, 1, 2].map(k => g.goals?.[k] ?? g.r); seen.push([g.w, reps[0]]);
    s.sessions = [...s.sessions, { t, type: 'leg', entries: [{ ex: 'presse', base: 'presse', planned: 3, sets: reps.map(x => ({ w: g.w, r: x })) }] }];
  }
  assert.deepEqual(seen, [40, 45, 50].flatMap(w => [8, 9, 10, 11, 12].map(x => [w, x])).slice(0, 12));
});

test('deux crans si c’est largement dépassé', () => {
  const w = (...r) => L.recommend(st('presse', three(40, ...r)), 'presse', now).w;
  assert.deepEqual([w(12, 12, 12), w(16, 16, 16), w(17, 17, 17), w(20, 20, 12), w(20, 20)], [45, 45, 50, 45, 40]);
});
test('gros cran d’haltères : plus de répétitions avant de monter, et pas de retour en arrière aussitôt', () => {
  const go = (w, ...r) => L.recommend(st('incline', three(w, ...r)), 'incline', now);
  assert.deepEqual([L.ceiling(L.emptyState(), 'incline', 8), L.ceiling(L.emptyState(), 'incline', 30)], [16, 12]);
  assert.deepEqual([go(8, 12, 12, 12).w, go(8, 12, 12, 12).goals, go(8, 16, 16, 16).w], [8, [13, 13, 13], 10]);
  assert.deepEqual([go(10, 6, 6, 5).w, go(10, 6, 6, 5).goals, go(10, 4, 4, 4).w], [10, [7, 7, 6], 8]);
  const s = three(8, 13, 13, 13); assert.equal(L.recommend(st('incline', s, s, s), 'incline', now).w, 10);
});

test('échauffement : gros exercices, une fois par muscle, jamais sous la barre', () => {
  const s = { ...L.emptyState(), loads: { tirage: 60, dcbarre: 50 } }, a = t => ({ i: 0, entries: L.plan(s, t) }), leg = a('leg'), pull = a('pull'), push = a('push');
  assert.deepEqual(L.warmup(s, leg), [{ w: 20, r: 10 }, { w: 30, r: 5 }]); assert.deepEqual(L.warmup(s, leg, 2), []); assert.deepEqual(L.warmup(s, leg, 5), []);
  pull.entries[0].sets.push({ w: 60, r: 8 }); assert.deepEqual([L.warmup(s, pull), L.warmup(s, pull, 1)], [[], []]);
  L.change(push, 'dcbarre'); assert.deepEqual(L.warmup(s, push), [{ w: 25, r: 10 }, { w: 37.5, r: 5 }]); s.loads.dcbarre = 25; assert.deepEqual(L.warmup(s, push), [{ w: 20, r: 10 }]); s.loads.dcbarre = 20; assert.deepEqual(L.warmup(s, push), []);
});
test('exercice ajouté en plus, sans doublon', () => {
  const s = L.emptyState(), a = { i: 0, entries: L.plan(s, 'push') }; assert.equal(L.add(s, a, 'tricepscorde'), 6); assert.equal(L.add(s, a, 'tricepscorde'), -1); assert.equal(a.entries.length, 7); assert.equal(L.plan(s, 'push').length, 6);
});

test('ascension', () => {
  const c = n => { const x = L.climb(n); return [x.peak, x.leg, x.part, x.left]; };
  assert.deepEqual([0, 3, 15, 99, 100, 101].map(c), [[1, 0, 0, 3], [1, 1, 0, 7], [1, 2, .5, 5], [1, 6, .96, 1], [1, 6, 1, 0], [2, 0, 1 / 3, 2]]);
  const s = L.emptyState(); assert.ok(L.minutes(s, 'push') >= 25 && L.minutes(s, 'push') < 45); s.sessions = Array(6).fill({ type: 'leg', entries: [] }); assert.ok(L.minutes(s, 'push') > 40 && L.minutes(s, 'push') <= 60);
});
