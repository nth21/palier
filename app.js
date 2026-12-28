import { EX, PROGRAM } from './data.js';
import * as L from './logic.js';

const KEY = 'palier', $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet'), timerEl = $('#timer');
let st = L.emptyState(), broken = null;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { try { st = { ...st, ...JSON.parse(raw) }; } catch { broken = raw; localStorage.setItem(KEY + '-abime', raw); } }
} catch { /* stockage indisponible : signalé à la première sauvegarde */ }
let tab = 'seance', inSession = false, draft = null, summary = null, picked = {}, timer = null, tick, lock, audio, installEvt;

const f = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const day = (t, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('fr-FR', o);
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const isTime = ex => EX[ex].kind === 'temps';
const setTxt = (ex, s) => isTime(ex) ? `${s.r} s` : `${f(s.w)} kg × ${s.r}`;
const shortSets = (ex, sets) => !isTime(ex) && sets.every(s => s.w === sets[0].w) ? `${f(sets[0].w)} kg × ${sets.map(s => s.r).join(', ')}` : sets.map(s => setTxt(ex, s)).join(', ');
const range = ex => `${EX[ex].lo} à ${EX[ex].hi} ${isTime(ex) ? 's' : 'rép.'}`;
const recTxt = (ex, r) => isTime(ex) ? `${r.r} s` : `${f(r.w)} kg`;
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { seance: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12', programme: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', progres: 'M4 19V5M4 19h16M7 15l4-4 3 2 5-6', corps: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 12l4-4M8 7.5a6 6 0 0 1 8 0', back: 'M15 5l-7 7 7 7', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5M12 8h.01', x: 'M6 6l12 12M18 6L6 18' };

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch { toast('Enregistrement impossible : la mémoire du navigateur est pleine ou bloquée.'); return false; }
}
let toastT;
function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3500); }

/* ---------- écrans ---------- */
function home() {
  const a = st.active, type = a ? a.type : picked.type || L.nextType(st), n = L.thisWeek(st), items = a ? a.entries : L.plan(st, type);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const due = st.sessions.length - (st.backupCount || 0) >= 6;
  return `<div class="row"><h1>${a ? `Séance ${type} en cours` : `Séance ${type}`}</h1><button class="icon" data-act="settings" aria-label="Réglages">${icon(I.gear)}</button></div>
  <div class="week" role="img" aria-label="${n} séance${n > 1 ? 's' : ''} sur 3 cette semaine">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<span class="soft small">${n} sur 3 cette semaine</span></div>
  <button class="btn" data-act="${a ? 'resume' : 'start'}" data-v="${type}">${a ? 'Reprendre la séance' : 'Commencer la séance'}</button>
  <ul class="list" style="margin-top:20px">${items.map(e => { const r = L.recommend(st, e.ex); return `<li><button class="item" data-act="how" data-v="${e.ex}"><span><b>${EX[e.ex].name}</b><span class="soft small">${e.planned} × ${range(e.ex)}</span></span><span class="right num ${r.tag === 'plus' ? 'up' : ''}">${recTxt(e.ex, r)}</span></button></li>`; }).join('')}</ul>
  ${a ? '' : `<button class="link" data-act="other" data-v="${type === 'A' ? 'B' : 'A'}">Faire plutôt la séance ${type === 'A' ? 'B' : 'A'}</button>`}
  ${!standalone ? `<div class="note"><p>Installe Palier avant de commencer, pour garder tes données au même endroit.</p><button class="link" data-act="install">Voir comment installer</button></div>` : ''}
  ${due ? `<div class="note"><p>Pense à sauvegarder tes données.</p><button class="link" data-act="backup">Sauvegarder maintenant</button></div>` : ''}`;
}

function ensureDraft() {
  const e = st.active.entries[st.active.i];
  if (draft && draft.key === e.ex + st.active.i) return draft;
  const r = L.recommend(st, e.ex), last = e.sets.at(-1), prev = L.logsOf(st, e.ex).at(-1);
  const same = prev && L.top(prev).w === r.w && prev.sets[e.sets.length];
  return draft = { key: e.ex + st.active.i, w: last ? last.w : r.w, r: isTime(e.ex) ? r.r : same ? same.r : r.r, edit: -1 };
}

function session() {
  const a = st.active, e = a.entries[a.i], d = EX[e.ex], rec = L.recommend(st, e.ex), dr = ensureDraft(), step = L.stepOf(st, e.ex);
  const prev = L.logsOf(st, e.ex).at(-1), done = e.sets.length >= e.planned && dr.edit < 0 && !dr.extra, last = a.i === a.entries.length - 1;
  const n = dr.edit < 0 ? e.sets.length + 1 : dr.edit + 1;
  const plates = [-2, -1, 0, 1, 2].map(k => { const w = Math.round((dr.w + k * step) * 100) / 100; return w <= 0 && k ? '<span class="plate none"></span>' : `<button class="plate num ${k ? '' : 'on'}" data-act="${k ? 'w' : 'type'}" data-v="${w}" aria-label="${k ? `Choisir ${f(w)} kg` : `${f(w)} kg, saisir une autre charge`}">${f(w)}${k ? '' : ' <small>kg</small>'}</button>`; }).join('');
  return `<div class="session"><div class="row"><button class="icon" data-act="leave" aria-label="Retour à l’accueil">${icon(I.back)}</button><span class="soft">Séance ${a.type}</span><button class="icon" data-act="how" data-v="${e.ex}" aria-label="Voir l’exercice">${icon(I.info)}</button></div>
  <div class="pips">${a.entries.map((x, i) => `<button class="${i === a.i ? 'now' : x.sets.length >= x.planned ? 'done' : ''}" data-act="go" data-v="${i}" aria-label="${EX[x.ex].name}" ${i === a.i ? 'aria-current="step"' : ''}></button>`).join('')}</div>
  <h1>${d.name}</h1><p class="soft why small">${prev ? `Dernière fois : ${shortSets(e.ex, prev.sets)}. ` : ''}${rec.why}</p>
  <div class="rig ${isTime(e.ex) ? 'wide' : ''}">${isTime(e.ex) ? '' : `<div class="stack">${plates}</div>`}
  <div class="reps"><button data-act="r" data-v="1" aria-label="Plus">+</button><div><strong class="num">${dr.r}</strong><span class="soft small">${isTime(e.ex) ? 'secondes' : 'répétitions'}<br>${range(e.ex).replace(/ (rép\.|s)$/, '')} visées</span></div><button data-act="r" data-v="-1" aria-label="Moins">−</button></div></div>
  ${d.each ? '<p class="soft small">Poids d’un seul haltère.</p>' : ''}
  <div class="sets">${e.sets.map((s, i) => `<button class="set num done ${dr.edit === i ? 'edit' : ''}" data-act="edit" data-v="${i}" aria-label="Modifier la série ${i + 1} : ${setTxt(e.ex, s)}">${setTxt(e.ex, s)}</button>`).join('')}${Array.from({ length: Math.max(0, e.planned - e.sets.length) }, (_, i) => `<button class="set num" disabled>Série ${e.sets.length + i + 1}</button>`).join('')}</div>
  ${done ? `<button class="btn" data-act="${last ? 'finish' : 'go'}" data-v="${a.i + 1}">${last ? 'Terminer la séance' : 'Exercice suivant'}</button><button class="link" data-act="extra">Ajouter une série</button>`
    : `<button class="btn" data-act="ok">${dr.edit < 0 ? `Valider la série ${n}` : `Corriger la série ${n}`}</button>
    <div class="row">${dr.edit >= 0 ? '<button class="link" data-act="delset">Supprimer cette série</button>' : isTime(e.ex) ? '<button class="link" data-act="chrono">Lancer le chrono</button>' : '<span></span>'}${last ? '<button class="link" data-act="finish">Terminer la séance</button>' : ''}</div>`}
  </div>`;
}

function bilan() {
  const s = summary, sets = s.entries.reduce((n, e) => n + e.sets.length, 0), recs = L.newRecords(st, s), min = Math.max(1, Math.round((s.end - s.t) / 6e4));
  return `<h1>Séance ${s.type} terminée</h1><p class="soft" style="margin-top:8px">${sets} série${sets > 1 ? 's' : ''} en ${min} min. Laisse passer au moins un jour avant la prochaine.</p>
  ${recs.length ? `<h2>Nouveaux records</h2><ul class="list">${recs.map(x => { const r = L.record(L.logsOf(st, x)); return `<li class="item"><b>${EX[x].name}</b><span class="num up right">${setTxt(x, r)}</span></li>`; }).join('')}</ul>` : ''}
  <h2>La prochaine fois</h2><ul class="list">${s.entries.filter(e => e.sets.length).map(e => { const r = L.recommend(st, e.ex); return `<li class="item"><span><b>${EX[e.ex].name}</b><span class="soft small">${r.why}</span></span><span class="num right ${r.tag === 'plus' ? 'up' : ''}">${recTxt(e.ex, r)}</span></li>`; }).join('')}</ul>
  <button class="btn" data-act="closeSummary" style="margin-top:24px">Retour à l’accueil</button>`;
}

function programme() {
  return `<h1>Ton programme</h1><p class="soft" style="margin-top:8px">Trois séances par semaine en alternant A et B, avec un jour de repos entre chaque.${st.sessions.length < L.RAMP ? ` Encore ${L.RAMP - st.sessions.length} séance${L.RAMP - st.sessions.length > 1 ? 's' : ''} à 2 séries par exercice, puis on passe au volume complet.` : ''}</p>
  ${['A', 'B'].map(k => `<h2>Séance ${k}</h2><ul class="list">${PROGRAM[k].map(([base, n]) => { const ex = st.swaps[base] || base; return `<li><button class="item" data-act="how" data-v="${ex}" data-base="${base}"><span><b>${EX[ex].name}</b><span class="soft small">${EX[ex].muscle}</span></span><span class="right small soft">${n} × ${range(ex)}</span></button></li>`; }).join('')}</ul>`).join('')}
  <h2>Avant chaque séance</h2><p class="soft">Cinq minutes de vélo ou de rameur, puis une série légère de 10 répétitions avant les trois premiers exercices.</p>
  <h2>Pendant les séries</h2><p class="soft">Garde 1 ou 2 répétitions en réserve. Une douleur vive n’est pas normale : arrête l’exercice et remplace-le.</p>`;
}

function chart(id, pts, unit) {
  if (pts.length < 2) return `<p class="soft small" style="margin:12px 0">La courbe apparaîtra à partir de deux mesures.</p>`;
  const W = 340, H = 170, l = 38, r = 14, t = 26, b = 24, vs = pts.map(p => p.v), t0 = pts[0].t, t1 = pts.at(-1).t;
  let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 1) { lo -= 1; hi += 1; }
  const x = p => l + (W - l - r) * (t1 > t0 ? (p.t - t0) / (t1 - t0) : 1), y = v => H - b - (H - t - b) * (v - lo) / (hi - lo);
  const s = picked[id] != null && pts[picked[id]] ? picked[id] : pts.length - 1, q = pts[s], sx = Math.min(Math.max(x(q), l + 34), W - 60);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="De ${f(vs[0])} à ${f(vs.at(-1))} ${unit}">
  ${[lo, hi].map(v => `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="#334a75"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${f(Math.round(v * 10) / 10)}</text>`).join('')}
  <polyline points="${pts.map(p => `${x(p).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')}" fill="none" stroke="#ff7d61" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${x(q)}" cy="${y(q.v)}" r="6" fill="#ff7d61" stroke="#14233f" stroke-width="2"/>
  <text x="${sx}" y="12" text-anchor="middle" style="fill:#eaf0fa;font-weight:650;font-size:13px">${f(q.v)} ${unit}, ${day(q.t, { day: 'numeric', month: 'short' })}</text>
  <text x="${l}" y="${H - 4}">${day(t0, { day: 'numeric', month: 'short' })}</text><text x="${W - r}" y="${H - 4}" text-anchor="end">${day(t1, { day: 'numeric', month: 'short' })}</text>
  ${pts.map((p, i) => `<circle class="hit" cx="${x(p)}" cy="${y(p.v)}" r="16" data-act="pt" data-id="${id}" data-v="${i}"/>`).join('')}</svg>`;
}

function progres() {
  const seen = Object.keys(EX).filter(k => L.logsOf(st, k).length);
  if (!seen.length) return `<h1>Tes progrès</h1><p class="soft" style="margin:12px 0 24px">Termine ta première séance pour voir ici l’évolution de tes charges, exercice par exercice.</p><button class="btn quiet" data-act="tab" data-v="seance">Voir la séance du jour</button>`;
  return `<h1>Tes progrès</h1><h2>Charges</h2><ul class="list">${seen.map(k => { const g = L.logsOf(st, k), time = isTime(k), v = x => time ? L.top(x).best : L.top(x).w, a = v(g[0]), b = v(g.at(-1)), u = time ? 's' : 'kg', d = Math.round((b - a) * 100) / 100; return `<li><button class="item" data-act="detail" data-v="${k}"><span><b>${EX[k].name}</b><span class="soft small">${EX[k].muscle}</span></span><span class="right"><span class="num">${f(b)} ${u}</span><br><span class="small ${d > 0 ? 'up' : 'soft'}">${d ? `${d > 0 ? '+' : '−'}${f(Math.abs(d))} ${u}` : g.length > 1 ? 'stable' : 'départ'}</span></span></button></li>`; }).join('')}</ul>
  <h2>Séances (${st.sessions.length})</h2><ul class="list">${st.sessions.map((s, i) => `<li><button class="item" data-act="past" data-v="${i}"><b>${day(s.t)}</b><span class="right soft small">Séance ${s.type}, ${s.entries.reduce((n, e) => n + e.sets.length, 0)} séries</span></button></li>`).reverse().join('')}</ul>`;
}

function corps() {
  const b = L.bodyStats(st.body);
  const verdict = b && (b.rate == null ? 'Pèse-toi une ou deux fois par semaine, le matin à jeun. Après deux semaines et trois pesées, je te dirai si tu manges assez.'
    : b.rate < b.target[0] ? `Tu prends ${b.rate > 0 ? `${b.rate} g` : 'peu ou pas de poids'} par semaine : c’est lent. Ajoute environ 200 kcal par jour, par exemple un grand verre de lait et une banane.`
    : b.rate > b.target[1] ? `Tu prends ${b.rate} g par semaine : c’est un peu rapide. Enlève environ 150 kcal par jour pour limiter le gras.`
    : `Tu prends ${b.rate} g par semaine : c’est le bon rythme. Ne change rien.`);
  return `<h1>${b ? `${f(b.kg)} kg` : 'Ton poids'}</h1>
  <form class="field" data-form="body"><input name="kg" inputmode="decimal" autocomplete="off" placeholder="Poids du jour" aria-label="Poids du jour en kilos"><button class="btn">Ajouter</button></form>
  ${b ? `${chart('body', st.body.map(x => ({ t: x.t, v: x.kg })), 'kg')}<p class="note">${verdict}</p>
  <h2>Repères pour prendre de la masse</h2><ul class="list"><li class="item"><span>Prise de poids par semaine</span><b class="num right">${b.target[0]} à ${b.target[1]} g</b></li><li class="item"><span>Protéines par jour</span><b class="num right">${b.protein[0]} à ${b.protein[1]} g</b></li></ul>
  <p class="soft small" style="margin-top:8px">100 g de poulet cuit apportent environ 30 g de protéines, 3 œufs environ 19 g, 200 g de skyr environ 20 g.</p>
  <h2>Pesées</h2><ul class="list">${st.body.map((x, i) => `<li class="row"><span class="item">${day(x.t)}</span><span class="num">${f(x.kg)} kg</span><button class="icon soft" data-act="delBody" data-v="${i}" aria-label="Supprimer la pesée du ${day(x.t)}">${icon(I.x)}</button></li>`).reverse().slice(0, 12).join('')}</ul>` : '<p class="soft" style="margin-top:16px">Note ton poids pour obtenir ton objectif de protéines et savoir si tu prends de la masse au bon rythme.</p>'}`;
}

const VIEWS = { seance: home, programme, progres, corps };
function render(focus) {
  const live = inSession && st.active;
  app.innerHTML = summary ? bilan() : live ? session() : VIEWS[tab]();
  $('#nav').hidden = !!(live || summary);
  $('#nav').innerHTML = [['seance', 'Séance'], ['programme', 'Programme'], ['progres', 'Progrès'], ['corps', 'Poids']].map(([k, n]) => `<button data-act="tab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(I[k])}${n}</button>`).join('');
  if (focus) [...document.querySelectorAll(`[data-act="${focus.act}"]`)].find(e => e.dataset.v === focus.v || focus.act === 'ok')?.focus({ preventScroll: true });
}

/* ---------- feuilles ---------- */
function open(html) { sheet.innerHTML = `<div class="sheet"><div class="row" style="align-items:start"><div>${html[0]}</div><button class="icon" data-act="close" aria-label="Fermer">${icon(I.x)}</button></div>${html[1]}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function how(ex, base) {
  const d = EX[ex], live = inSession && st.active, started = live && st.active.entries[st.active.i].sets.length, step = L.stepOf(st, ex);
  const opts = base && base !== ex ? [base, ...d.alt.filter(x => x !== base)] : d.alt;
  open([`<h1>${d.name}</h1><p class="soft">${d.muscle}, ${range(ex)}, repos ${clock(d.rest)}</p>`, `<ol class="how">${d.how.map(x => `<li>${x}</li>`).join('')}</ol>
  <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(d.name + ' technique musculation')}" target="_blank" rel="noopener noreferrer">Chercher une vidéo</a>
  ${live || base ? `<h2>${live ? 'Machine prise ? Remplace pour aujourd’hui' : 'Remplacer dans ton programme'}</h2>${started ? '<p class="soft small">Tu as déjà fait des séries sur cet exercice.</p>' : `<div class="choices">${opts.map(x => `<button data-act="swap" data-v="${x}" data-base="${base || ''}">${EX[x].name}</button>`).join('')}</div>`}` : ''}
  ${isTime(ex) ? '' : `<h2>Écart entre deux charges dans ta salle</h2><div class="choices">${[...new Set([1, 1.25, 2, 2.5, 5, d.step])].sort((a, b) => a - b).map(x => `<button data-act="step" data-ex="${ex}" data-base="${base || ''}" data-v="${x}" aria-pressed="${x === step}">${f(x)} kg</button>`).join('')}</div>`}`]);
}
function detail(ex) {
  const g = L.logsOf(st, ex), r = L.record(g), u = isTime(ex) ? 's' : 'kg';
  open([`<h1>${EX[ex].name}</h1><p class="soft">Record : ${setTxt(ex, r)}</p>`, `${chart('ex', g.map(x => ({ t: x.t, v: isTime(ex) ? L.top(x).best : L.top(x).w })), u)}<ul class="list">${[...g].reverse().map(x => `<li class="item"><span class="soft">${day(x.t)}</span><span class="right num" style="white-space:normal">${x.sets.map(s => setTxt(ex, s)).join('<br>')}</span></li>`).join('')}</ul>`]);
  sheet.dataset.ex = ex;
}
function past(i) {
  const s = st.sessions[i];
  open([`<h1>Séance ${s.type}</h1><p class="soft">${day(s.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>`, `<ul class="list">${s.entries.filter(e => e.sets.length).map(e => `<li class="item"><b>${EX[e.ex].name}</b><span class="right num">${e.sets.map(x => setTxt(e.ex, x)).join('<br>')}</span></li>`).join('')}</ul><button class="link" data-act="delSession" data-v="${i}">Supprimer cette séance</button>`]);
}
function settings() {
  open(['<h1>Réglages</h1>', `<p class="soft" style="margin:12px 0">Tes données sont uniquement sur ce téléphone. Sauvegarde-les de temps en temps dans Fichiers, Drive ou par mail.</p><button class="btn quiet" data-act="backup">Sauvegarder mes données</button><button class="btn quiet" data-act="restore" style="margin-top:10px">Restaurer une sauvegarde</button><button class="btn quiet" data-act="install" style="margin-top:10px">Installer l’app</button>
  <p class="soft small" style="margin-top:20px">Palier donne des repères généraux, pas un avis médical.</p><button class="link" data-act="wipe">Effacer toutes mes données</button>`]);
}
function install() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), and = /Android/.test(navigator.userAgent);
  const A = `<h2>Sur iPhone</h2><ol class="how"><li>Ouvre cette page dans Safari.</li><li>Touche le bouton Partager (un carré avec une flèche vers le haut). S’il n’apparaît pas, touche d’abord les trois points.</li><li>Fais défiler et choisis « Sur l’écran d’accueil », puis « Ajouter ».</li></ol>`;
  const B = `<h2>Sur Android</h2>${installEvt ? '<button class="btn" data-act="doInstall">Installer Palier</button>' : '<ol class="how"><li>Ouvre cette page dans Chrome.</li><li>Touche les trois points en haut à droite.</li><li>Choisis « Ajouter à l’écran d’accueil », puis « Installer ».</li></ol>'}`;
  open(['<h1>Installer Palier</h1>', `${ios ? A : and ? B : A + B}<p class="soft">Ouvre ensuite Palier depuis son icône : c’est là que tes données seront gardées.</p>`]);
}
function confirmSheet(title, text, act, label, v = '') { open([`<h1>${title}</h1>`, `<p class="soft" style="margin:12px 0 20px">${text}</p><button class="btn" data-act="${act}" data-v="${v}">${label}</button><button class="btn quiet" data-act="close" style="margin-top:10px">Annuler</button>`]); }

/* ---------- minuteur ---------- */
function beep() {
  try { [0, .25, .5].forEach(d => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .14); }); } catch { /* son indisponible */ }
  navigator.vibrate?.([200, 100, 200]);
}
function wakeAudio() { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* son indisponible */ } }
function startTimer(sec, mode = 'rest') { timer = { end: Date.now() + sec * 1e3, total: sec, mode }; clearInterval(tick); tick = setInterval(drawTimer, 250); drawTimer(true); }
function stopTimer() { clearInterval(tick); timer = null; timerEl.hidden = true; }
function drawTimer(full) {
  if (!timer) return;
  const left = Math.ceil((timer.end - Date.now()) / 1e3);
  if (left <= 0) {
    const m = timer.mode, late = left < -5; stopTimer(); if (!late) beep();
    if (m === 'work' && st.active) validate(); else toast('Repos terminé, à toi !');
    return;
  }
  if (full === true) { timerEl.hidden = false; timerEl.innerHTML = `<div class="bar"></div><div class="in"><strong class="num" role="timer"></strong><span class="soft grow">${timer.mode === 'rest' ? 'Repos' : 'Tiens bon'}</span>${timer.mode === 'rest' ? '<button data-act="more">+30 s</button>' : ''}<button data-act="skip">${timer.mode === 'rest' ? 'Passer' : 'Arrêter'}</button></div>`; }
  timerEl.querySelector('strong').textContent = clock(left);
  timerEl.querySelector('.bar').style.transform = `scaleX(${Math.min(1, left / timer.total)})`;
}
async function keepAwake(on) { try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } else if (!on) await lock?.release(); } catch { lock = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (inSession) keepAwake(true); drawTimer(); if (!inSession && !sheet.open && !document.activeElement?.matches('input')) render(); } });

/* ---------- actions ---------- */
function validate() {
  const e = st.active.entries[st.active.i], s = { w: isTime(e.ex) ? 0 : draft.w, r: draft.r };
  if (draft.edit >= 0) { e.sets[draft.edit] = s; draft = null; save(); render(); return; }
  e.sets.push(s); draft = null; save(); render();
  const finished = st.active.i === st.active.entries.length - 1 && e.sets.length >= e.planned;
  if (finished) stopTimer(); else startTimer(EX[e.ex].rest);
}
async function backup() {
  const { active, ...data } = st, name = `palier-${new Date().toLocaleDateString('sv-SE')}.json`, file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  const mobile = navigator.maxTouchPoints > 0;
  if (mobile && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; dl(file); } } else dl(file);
  st.backupCount = st.sessions.length; save(); toast('Sauvegarde créée'); render();
}
function dl(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
let incoming;
$('#file').addEventListener('change', async e => {
  const x = e.target.files[0]; e.target.value = ''; if (!x) return;
  try { incoming = L.parseBackup(await x.text()); confirmSheet('Restaurer cette sauvegarde ?', `Elle contient ${incoming.sessions.length} séances et ${incoming.body.length} pesées. Elle remplacera les données actuelles.`, 'doRestore', 'Remplacer mes données'); } catch (err) { sheet.close(); toast(err.message); }
});
const go = i => { st.active.i = i; draft = null; save(); render(); scrollTo(0, 0); };

const ACT = {
  tab: v => { tab = v; picked = {}; render(); scrollTo(0, 0); },
  other: v => { picked.type = v; render(); },
  start: v => { st.active = { t: Date.now(), type: v, i: 0, entries: L.plan(st, v) }; draft = null; inSession = true; if (!save()) { /* on continue, l'alerte est affichée */ } navigator.storage?.persist?.(); keepAwake(true); render(); scrollTo(0, 0); },
  resume: () => { inSession = true; keepAwake(true); render(); scrollTo(0, 0); },
  leave: () => { inSession = false; if (timer?.mode === 'work') stopTimer(); keepAwake(false); render(); scrollTo(0, 0); },
  go: v => { if (timer?.mode === 'work') stopTimer(); go(+v); },
  w: v => { draft.w = +v; render({ act: 'type', v }); },
  type: () => { open(['<h1>Quelle charge ?</h1>', `<form class="field" data-form="weight"><input name="kg" inputmode="decimal" autocomplete="off" aria-label="Charge en kilos" value="${String(draft.w).replace('.', ',')}"><button class="btn">Choisir</button></form>`]); sheet.querySelector('input').select(); },
  r: v => { const s = isTime(st.active.entries[st.active.i].ex) ? 5 : 1; draft.r = Math.min(600, Math.max(s, draft.r + v * s)); render({ act: 'r', v }); },
  ok: () => { validate(); },
  edit: v => { const s = st.active.entries[st.active.i].sets[v]; if (draft.edit === +v) draft = null; else draft = { ...draft, w: s.w, r: s.r, edit: +v }; render(); },
  delset: () => { st.active.entries[st.active.i].sets.splice(draft.edit, 1); draft = null; save(); render(); },
  extra: () => { draft.extra = true; render(); },
  chrono: () => startTimer(draft.r, 'work'),
  more: () => { timer.end += 3e4; timer.total += 30; drawTimer(); },
  skip: () => stopTimer(),
  finish: () => {
    const a = st.active, sets = a.entries.reduce((n, e) => n + e.sets.length, 0), miss = a.entries.filter(e => e.sets.length < e.planned).length;
    if (!sets) confirmSheet('Aucune série notée', 'Cette séance ne sera pas enregistrée.', 'abandon', 'Quitter la séance');
    else if (miss) confirmSheet('Terminer maintenant ?', `${miss} exercice${miss > 1 ? 's ne sont pas complets' : ' n’est pas complet'}. Ce que tu as fait sera enregistré.`, 'doFinish', 'Terminer la séance');
    else ACT.doFinish();
  },
  doFinish: () => { const { t, type, entries } = st.active; summary = { t, end: Date.now(), type, entries }; st.sessions.push(summary); st.active = null; inSession = false; draft = null; picked = {}; stopTimer(); keepAwake(false); save(); sheet.close(); render(); scrollTo(0, 0); },
  abandon: () => { st.active = null; inSession = false; draft = null; stopTimer(); keepAwake(false); save(); sheet.close(); render(); },
  closeSummary: () => { summary = null; tab = 'seance'; render(); scrollTo(0, 0); },
  how: (v, d) => how(v, d.base),
  swap: (v, d) => {
    if (inSession && st.active) { st.active.entries[st.active.i].ex = v; draft = null; } else { if (v === d.base) delete st.swaps[d.base]; else st.swaps[d.base] = v; }
    save(); sheet.close(); render(); toast(`${EX[v].name} choisi`);
  },
  step: (v, d) => { st.steps[d.ex] = +v; save(); draft = draft && !draft.extra && draft.edit < 0 ? null : draft; render(); how(d.ex, d.base); },
  detail: v => { delete picked.ex; detail(v); },
  past: v => past(+v),
  delSession: v => confirmSheet('Supprimer cette séance ?', 'Ses charges ne compteront plus dans tes progrès.', 'doDelSession', 'Supprimer la séance', v),
  doDelSession: v => { st.sessions.splice(+v, 1); save(); sheet.close(); render(); toast('Séance supprimée'); },
  delBody: v => { st.body.splice(+v, 1); picked = {}; save(); render(); toast('Pesée supprimée'); },
  pt: (v, d) => { picked[d.id] = +v; d.id === 'ex' ? detail(sheet.dataset.ex) : render(); },
  settings, install, backup,
  doInstall: async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; sheet.close(); },
  restore: () => $('#file').click(),
  doRestore: () => { stopTimer(); st = { ...incoming, active: null, backupCount: incoming.sessions.length }; inSession = false; draft = null; save(); sheet.close(); render(); toast('Sauvegarde restaurée'); },
  wipe: () => confirmSheet('Tout effacer ?', 'Tes séances et tes pesées seront supprimées définitivement de ce téléphone.', 'doWipe', 'Tout effacer'),
  doWipe: () => { stopTimer(); st = L.emptyState(); inSession = false; draft = null; save(); sheet.close(); tab = 'seance'; render(); toast('Données effacées'); },
  close: () => sheet.close(),
};
sheet.addEventListener('close', () => { sheet.innerHTML = ''; });
document.addEventListener('click', e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest('[data-act]'); if (!b) return;
  wakeAudio(); ACT[b.dataset.act](b.dataset.v, b.dataset);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const kg = Math.round(parseFloat(e.target.kg.value.replace(',', '.')) * 100) / 100, kind = e.target.dataset.form;
  if (kind === 'body') {
    if (!(kg >= 30 && kg <= 300)) return toast('Entre un poids entre 30 et 300 kg.');
    const today = new Date().toDateString(); st.body = st.body.filter(b => new Date(b.t).toDateString() !== today); st.body.push({ t: Date.now(), kg }); picked = {}; if (save()) toast('Poids ajouté'); render();
  } else {
    if (!(kg > 0 && kg <= 500)) return toast('Entre une charge entre 0 et 500 kg.');
    draft.w = kg; sheet.close(); render();
  }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
if (broken) toast('Données illisibles : une copie a été mise de côté. Restaure une sauvegarde depuis les réglages.');
