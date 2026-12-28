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
console.log('Migration OK'); await b.close(); srv.close(); srv.closeAllConnections();
