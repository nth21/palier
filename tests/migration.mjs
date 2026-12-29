// Données de la toute première version (sans profil) : rien ne doit être perdu.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(import.meta.dirname, '..');
const srv = http.createServer((q, r) => { const p = q.url === '/' ? '/index.html' : q.url; try { const b = fs.readFileSync(root + p); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
const old = { v: 1, sessions: [{ t: Date.now() - 864e5, end: Date.now() - 86e6, type: 'A', entries: [{ ex: 'presse', base: 'presse', planned: 2, sets: [{ w: 50, r: 12 }, { w: 50, r: 12 }] }] }], body: [{ t: Date.now(), kg: 70 }], swaps: {}, steps: {}, active: { t: Date.now(), type: 'B', i: 0, entries: [{ ex: 'goblet', base: 'goblet', planned: 2, sets: [{ w: 8, r: 9 }] }] }, lastBackup: 0 };
await p.addInitScript(o => localStorage.palier ||= JSON.stringify(o), old);
await p.goto(`http://localhost:${srv.address().port}/`);
assert.equal(await p.getByLabel('Poids (kg)').inputValue(), '70'); await p.getByLabel('Taille').fill('180'); await p.getByRole('button', { name: 'Enregistrer' }).or(p.getByRole('button', { name: 'Créer mon programme' })).click();
await p.getByRole('button', { name: 'Reprendre' }).click(); assert.match(await p.locator('.set.done').innerText(), /8 kg × 9/);
const s = await p.evaluate(() => JSON.parse(localStorage.palier)); assert.equal(s.sessions[0].entries[0].sets[0].w, 50); assert.deepEqual(errs, []);
// nouvelle installation : restaurer dès le premier écran
const c2 = await b.newContext(), q = await c2.newPage(); await q.goto(`http://localhost:${srv.address().port}/`); assert.match(await q.locator('#app h1').innerText(), /MONS/);
await q.locator('#file').setInputFiles({ name: 'cran.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(s)) }); await q.getByRole('button', { name: 'Remplacer mes données' }).click();
assert.match(await q.locator('#app h1').innerText(), /Push/); assert.equal(await q.evaluate(() => JSON.parse(localStorage.palier).sessions.length), 1);
// deux séances d'affilée sans rien régler : les objectifs avancent seuls
const go = async () => { await q.getByRole('button', { name: 'Leg', exact: true }).click(); await q.getByRole('button', { name: 'Commencer', exact: true }).click(); await q.getByRole('button', { name: 'Passer l’échauffement' }).click(); const d = await q.locator('.dials').innerText(); for (const k of [1, 2]) await q.getByRole('button', { name: `Valider la série ${k}`, exact: true }).click(); await q.getByRole('button', { name: 'Retour à l’accueil' }).click(); await q.getByRole('button', { name: 'Reprendre', exact: true }).click(); await q.locator('.pips button').last().click(); await q.getByRole('button', { name: 'Terminer la séance', exact: true }).click(); await q.locator('dialog').getByRole('button', { name: 'Terminer la séance' }).click(); if (process.argv[2]) await q.screenshot({ path: process.argv[2], fullPage: true }); await q.getByRole('button', { name: 'Retour à l’accueil' }).click(); return d.match(/\d+/g).slice(0, 2).map(Number); };
await q.evaluate(() => { const s = JSON.parse(localStorage.palier); s.sessions = []; s.loads = {}; s.swaps = {}; localStorage.palier = JSON.stringify(s); }); await q.reload();
const w1 = await go(), w2 = await go(), w3 = await go(); assert.deepEqual([w2, w3], [[w1[0], w1[1] + 1], [w1[0], w1[1] + 2]]);
console.log('Migration, restauration et objectifs OK'); await b.close(); srv.close(); srv.closeAllConnections();
