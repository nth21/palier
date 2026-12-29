// node tests/ui.mjs <dossier de captures> — parcours complet dans un vrai navigateur
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = new URL(q.url, 'http://x').pathname.replace(/^\/palier/, ''); if (p === '/') p = '/index.html'; try { const b = fs.readFileSync(root + p); r.writeHead(200, { 'content-type': mime[path.extname(p)] || 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const url = `http://localhost:${srv.address().port}/palier/`;
const br = await chromium.launch(), errs = [];
const ctx = await br.newContext({ ...devices['iPhone 13'], locale: 'fr-FR', timezoneId: 'Europe/Paris' }), p = await ctx.newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
const shot = async n => { await p.evaluate(() => document.querySelector('#toast').style.transition = 'none'); return p.screenshot({ path: `${out}/${n}.png` }); }, btn = n => p.getByRole('button', { name: n, exact: true });
const pass = async () => { if (await btn('Passer l’échauffement').count()) await btn('Passer l’échauffement').click(); };
const noOverflow = async n => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'débordement ' + n);
await p.goto(url); await shot('0-installer'); await btn('Continuer dans le navigateur').click(); await btn('Créer mon programme').click(); await p.getByText('Entre une taille').waitFor();
await p.getByLabel('Taille').fill('1,80'); await p.getByLabel('Poids (kg)').fill('70'); await shot('0-profil'); await noOverflow('profil'); await btn('Créer mon programme').click(); await shot('1-accueil'); await noOverflow('accueil');
// charge fixée à l'avance depuis l'accueil, puis retour au conseil
await btn('Leg').click(); await p.getByRole('button', { name: /Leg extension/ }).click(); await btn('Plus lourd').click(); assert.equal(await p.locator('#load').inputValue(), '20'); await p.locator('#load').fill('37,5'); await p.locator('#load').blur(); await p.waitForTimeout(250); await shot('4-charge'); await btn('Fermer').click(); assert.match(await p.getByRole('button', { name: /Leg extension/ }).innerText(), /37,5/);
await p.getByRole('button', { name: /Leg extension/ }).click(); await btn('Revenir à la charge conseillée').click(); assert.equal(await p.locator('#load').inputValue(), '15'); await btn('Fermer').click();
await btn('Commencer').click(); await p.getByText('Échauffement 1 sur 2').waitFor(); await shot('2-echauffement'); await btn('Échauffement fait').click(); await p.getByText('Échauffement 2 sur 2').waitFor(); assert.ok(await p.locator('#timer').isVisible()); await btn('Échauffement fait').click(); await btn('Passer').click(); assert.equal(await p.locator('.set.done').count(), 0); await shot('2-serie');
// exercice en plus : ajouté à la fin, retiré, puis remis et fait
await btn('Ajouter un exercice').click(); await btn('Triceps').click(); await p.waitForTimeout(300); await shot('2-ajouter'); await p.locator('dialog').getByRole('button', { name: /corde/ }).click(); assert.equal(await p.locator('.pips button').count(), 7); await p.locator('.pips button').last().click(); await btn('Retirer cet exercice').click(); assert.equal(await p.locator('.pips button').count(), 6); await p.locator('.pips button').first().click();
await btn('Plus lourd').click(); await btn('Une répétition de plus').click(); await btn('Valider la série 1').click();
assert.match(await p.locator('.set.done').innerText(), /45 kg × 9/); assert.ok(await p.locator('#timer').isVisible()); await shot('3-repos');
await p.reload(); await btn('Reprendre').click(); assert.equal(await p.locator('.set.done').count(), 1);
await p.locator('.set.done').click(); await btn('Une répétition de moins').click(); await btn('Corriger la série 1').click(); assert.match(await p.locator('.set.done').innerText(), /× 8/);
await btn('Valider la série 2').click(); await btn('Exercice suivant').click(); await pass();
await btn('Voir l’exercice').click(); await p.waitForTimeout(300); await shot('4-exercice'); await btn('Fermer').click();
await btn('Changer').click(); await p.waitForTimeout(300); await shot('4-changer'); await p.locator('dialog').getByRole('button', { name: /Hip thrust/ }).click(); assert.match(await p.locator('#app h1').innerText(), /Hip thrust/); await pass();
await p.locator('[data-act=type]').click(); await p.locator('dialog input').fill('22,5'); await btn('Choisir').click(); assert.match(await p.locator('[data-act=type]').innerText(), /22,5/);
// changement après une série : la série faite reste, l'autre exercice prend la suite
await btn('Valider la série 1').click(); await btn('Changer').click(); await p.locator('dialog').getByRole('button', { name: /Goblet/ }).click(); assert.equal(await p.locator('.pips button').count(), 7); await btn('Valider la série 1').click(); await btn('Exercice suivant').click();
for (let i = 2; i < 6; i++) { for (let k = 1; k < 3; k++) await btn(`Valider la série ${k}`).click(); if (i < 5) await btn('Exercice suivant').click(); }
await p.getByRole('button', { name: 'Ajouter un exercice' }).last().click(); await btn('Triceps').click(); await p.locator('dialog').getByRole('button', { name: /corde/ }).click(); assert.match(await p.locator('#app h1').innerText(), /corde/); for (const k of [1, 2]) await btn(`Valider la série ${k}`).click();
await btn('Terminer la séance').click(); assert.match(await p.locator('#app h1').innerText(), /terminée/); assert.match(await p.locator('#app').innerText(), /triceps corde/); assert.equal(await p.evaluate(() => /"(warm|added)"/.test(localStorage.palier)), false); await shot('5-bilan');
await btn('Retour à l’accueil').click(); assert.equal((await p.locator('#app h1').innerText()).trim(), 'Push');
// gainage : chrono qui valide la série
await btn('Leg').click(); await btn('Commencer').click(); await p.locator('.pips button').last().click(); await btn('Lancer le chrono').click(); await p.evaluate(() => { const d = Date.now; Date.now = () => d() + 33e3; }); await p.locator('.set.done').waitFor({ timeout: 5000 }); await shot('6-gainage');
await btn('Retour à l’accueil').click(); await btn('Reprendre').click(); await btn('Terminer la séance').click(); await btn('Terminer la séance').last().click(); await btn('Retour à l’accueil').click();
// historique fourni par restauration
await btn('Toi').click(); await p.getByRole('button', { name: /Ton profil/ }).click(); assert.equal(await p.getByLabel('Taille').inputValue(), '180'); await p.getByText('Expert').click(); await btn('Enregistrer').click(); assert.match(await p.locator('#app').innerText(), /4 × 5 à 8/);
const D = 864e5, now = Date.now(), S = { v: 1, profile: { h: 180, level: 'debutant', goal: 'masse' }, sessions: [], body: [0, 1, 2, 3, 4, 5, 6].map(i => ({ t: now - (6 - i) * 5 * D, kg: 70 + i * .2 })) };
for (let i = 0; i < 14; i++) S.sessions.push({ t: now - (14 - i) * 2.3 * D, type: i % 2 ? 'B' : 'A', entries: (i % 2 ? ['goblet', 'devmachine', 'rowing'] : ['presse', 'dchalt', 'incline', 'ecarte']).map(ex => ({ ex, base: ex, planned: 3, sets: [12, 12, 12].map(r => ({ w: 20 + Math.floor(i / 3) * 5, r })) })) });
await btn('Toi').click(); await shot('7-toi'); await p.locator('#file').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(S)) }); await btn('Remplacer mes données').click();
await p.getByRole('button', { name: 'Progrès' }).click(); await p.evaluate(() => document.querySelector('#toast').classList.remove('on')); await p.waitForTimeout(400); await shot('8-progres'); await noOverflow('progrès');
await p.getByRole('button', { name: /Presse à cuisses/ }).click(); await p.waitForTimeout(300); await shot('9-courbe'); await p.locator('.hit').first().click({ force: true }); await btn('Fermer').click();
await btn('Toi').click(); await p.locator('input[name=kg]').fill('71,4'); await btn('Ajouter').click(); assert.match(await p.locator('#app h1').innerText(), /71,4/); await p.evaluate(() => document.querySelector('#toast').classList.remove('on')); await p.waitForTimeout(400); await shot('10-poids'); await noOverflow('poids');
await p.getByRole('button', { name: 'Programme' }).click(); await shot('11-programme'); await noOverflow('programme');
// hors connexion
await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500); srv.closeAllConnections(); srv.close(); await ctx.setOffline(true); await p.reload(); assert.match(await p.locator('#app h1').innerText(), /Push/); assert.ok(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px Instrument'))));
// petit téléphone
await p.setViewportSize({ width: 320, height: 568 }); await btn('Commencer').click(); await noOverflow('320'); await shot('12-petit-ech'); const b0 = await p.locator('.btn[data-act=ok]').boundingBox(); assert.ok(b0.y + b0.height <= 568, 'échauffement hors écran'); await pass(); await shot('12-petit'); const bb = await p.locator('.btn[data-act=ok]').boundingBox(); assert.ok(bb.y + bb.height <= 568, 'bouton hors écran');
// taille réelle d'un iPhone, app installée
await p.setViewportSize({ width: 390, height: 844 }); await btn('Valider la série 1').click(); await p.waitForTimeout(800); await shot('13-repos'); await btn('Passer').click(); await btn('Valider la série 2').click(); await btn('Passer').click(); await p.waitForTimeout(800); await shot('14-chaud'); await p.locator('.pips button').nth(1).click(); await p.waitForTimeout(800); await shot('15-pecs'); await p.locator('.pips button').nth(2).click(); await p.waitForTimeout(800); await shot('16-dos'); await btn('Retour à l’accueil').click(); await shot('17-accueil');
assert.deepEqual(errs.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e)), []); console.log('Parcours complet OK'); await br.close(); 
