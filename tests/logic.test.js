import test from 'node:test';
import assert from 'node:assert/strict';
import { EX, PROGRAM } from '../data.js';
import * as L from '../logic.js';

const now = Date.UTC(2027, 0, 20, 12);
const st = (ex, ...runs) => ({ ...L.emptyState(), sessions: runs.map((sets, i) => ({ t: now - (runs.length - i) * 3 * L.DAY, type: 'A', entries: [{ ex, base: ex, planned: 3, sets: sets.map(([w, r]) => ({ w, r })) }] })) });
const three = (w, ...r) => r.map(x => [w, x]);

test('catalogue cohérent', () => {
  for (const [k, e] of Object.entries(EX)) { assert.ok(e.lo < e.hi && e.how.length === 3, k); for (const a of e.alt) assert.ok(EX[a] && a !== k, `${k}→${a}`); }
  for (const p of Object.values(PROGRAM)) for (const [k] of p) assert.ok(EX[k]);
});
test('alternance A/B', () => { const s = L.emptyState(); assert.equal(L.nextType(s), 'A'); s.sessions.push({ type: 'A' }); assert.equal(L.nextType(s), 'B'); s.sessions.push({ type: 'B' }); assert.equal(L.nextType(s), 'A'); });
test('reprise à 2 séries puis volume complet', () => {
  const s = L.emptyState(); assert.ok(L.plan(s, 'A').every(e => e.planned === 2));
  s.sessions = Array(6).fill({ type: 'A', entries: [] }); assert.deepEqual(L.plan(s, 'A').map(e => e.planned), [3, 3, 3, 3, 2, 2]);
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
  const s = st('elevpoulie', three(3.75, 15, 15, 15)); assert.equal(L.recommend(s, 'elevpoulie', now).w, 5);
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
  for (const t of ['A', 'B']) assert.deepEqual(L.plan(d, t).map(x => x.ex), L.plan(e, t).map(x => x.ex));
  assert.deepEqual([d, i, e].map(s => L.rangeOf(s, 'presse')), [{ lo: 8, hi: 12 }, { lo: 6, hi: 10 }, { lo: 5, hi: 8 }]);
  assert.deepEqual([d, i, e].map(s => L.startOf(s, 'presse')), [40, 60, 105]);
  assert.deepEqual(L.plan(e, 'A').map(x => x.planned), [4, 4, 4, 3, 3, 3]);
  for (const s of [d, i, e, mk('debutant', 40)]) for (const k of Object.keys(EX)) { const r = L.recommend(s, k, now), g = L.rangeOf(s, k); assert.ok(g.lo < g.hi && r.w >= (EX[k].kind === 'temps' ? 0 : L.stepOf(s, k)), k); }
});
test('objectif et taille', () => {
  const b = [{ t: now, kg: 110 }]; assert.deepEqual(L.bodyStats(b, { h: 180, goal: 'stable' }).protein, [130, 178]); assert.deepEqual(L.bodyStats(b, { h: 180, goal: 'stable' }).target, [-275, 275]);
});
test('profil dans la sauvegarde', () => {
  const s = { ...L.emptyState(), profile: { h: 180, level: 'expert', goal: 'masse' } }; assert.deepEqual(L.parseBackup(JSON.stringify(s)).profile, s.profile);
  assert.throws(() => L.parseBackup(JSON.stringify({ ...s, profile: { h: 180, level: '__proto__', goal: 'masse' } })));
});
