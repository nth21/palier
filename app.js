import { EX, PROGRAM, MUSCLES } from './data.js';
import { BODY } from './body.js';
import * as L from './logic.js';

const KEY = 'palier', $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet'), timerEl = $('#timer');
let st = L.emptyState(), broken = null;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { try { st = { ...st, ...JSON.parse(raw) }; } catch { broken = raw; localStorage.setItem(KEY + '-abime', raw); } }
} catch { /* stockage indisponible : signalé à la première sauvegarde */ }
let form = null, skipInstall = false, tab = 'seance', inSession = false, draft = null, summary = null, picked = {}, timer = null, tick, lock, audio, installEvt, intro = null;
// Après une mise à jour, la page se recharge seule : on ne rejoue pas l'ouverture.
let reloaded = null; try { reloaded = sessionStorage.getItem('reprise'); sessionStorage.removeItem('reprise'); } catch { /* sans importance */ }
if (reloaded != null) $('#splash').hidden = true;

const f = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const day = (t, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('fr-FR', o);
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const isTime = ex => EX[ex].kind === 'temps';
const setTxt = (ex, s) => isTime(ex) ? `${s.r} s` : `${f(s.w)} kg × ${s.r}`;
const shortSets = (ex, sets) => !isTime(ex) && sets.every(s => s.w === sets[0].w) ? `${f(sets[0].w)} kg × ${sets.map(s => s.r).join(', ')}` : sets.map(s => setTxt(ex, s)).join(', ');
const range = ex => `${L.rangeOf(st, ex).lo} à ${L.rangeOf(st, ex).hi} ${isTime(ex) ? 's' : 'rép.'}`;
const recTxt = (ex, r) => isTime(ex) ? `${r.r} s` : `${f(r.w)} kg`;
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// Silhouette : heat = { front: { zone: 0..1 }, back: { … } }
function fig(side, heat, box = side === 'front' ? '60 90 604 1300' : '784 90 604 1300', close = false) {
  const lit = heat[side] || {};
  return `<svg class="fig" viewBox="${box}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${Object.entries(BODY[side]).map(([k, d]) => `<path d="${d}"/>${lit[k] ? `<path class="lit" d="${d}" fill="url(#heat)" style="opacity:${lit[k]}"/>` : ''}`).join('')}</svg>`;
}
function heatOf(list) { // [[exercice, intensité]]
  const h = { front: {}, back: {} };
  for (const [ex, v] of list) for (const side of ['front', 'back']) for (const z of MUSCLES[EX[ex].muscle][side] || []) h[side][z] = Math.max(h[side][z] || 0, v);
  return h;
}
const duo = (list, cls = '') => { const h = heatOf(list); return `<div class="bodies ${cls}">${fig('front', h)}${fig('back', h)}</div>`; };
const I = { plus: 'M12 5v14M5 12h14', seance: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12', programme: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', progres: 'M4 19V5M4 19h16M7 15l4-4 3 2 5-6', corps: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 4-6 8-6s8 2 8 6', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5M12 8h.01', x: 'M6 6l12 12M18 6L6 18' };

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch { toast('Enregistrement impossible : la mémoire du navigateur est pleine ou bloquée.'); return false; }
}
let toastT;
function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
const hush = () => $('#toast').classList.remove('on');

/* ---------- ouverture ---------- */
const PATH = [[40, 440], [128, 398], [96, 352], [176, 318], [146, 268], [196, 232], [186, 196], [205, 134]];
function montagne() {
  const n = st.sessions.length, c = L.climb(n), [a, b] = [PATH[c.leg], PATH[c.leg + 1]], me = a.map((v, i) => Math.round(v + (b[i] - v) * c.part)), top = c.last && c.part === 1, line = p => p.map(x => x.join(' ')).join('L');
  const next = top ? 'Cent séances. La prochaine ouvre une nouvelle montagne.' : `${c.last ? 'Sommet' : 'Prochain camp'} dans ${c.left} séance${c.left > 1 ? 's' : ''}.${c.peak > 1 ? ` Montagne n° ${c.peak}.` : ''}`;
  return `<section class="intro ${$('#splash').hidden ? 'seen' : ''}"><h1 class="peak">${top ? 'Sommet atteint' : n ? `<span class="num">${n}</span><small>séance${n > 1 ? 's' : ''}</small>` : 'Au pied de la montagne'}</h1><p class="soft">${next}</p>
  <svg class="mont art" viewBox="0 100 390 380" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M-400 480V430L-60 420 0 400 60 330 100 350 205 130 250 200 285 165 390 340 470 400 800 430V480z" fill="#1b1b1f"/><path d="M205 130l-34 71 22-10 14 20 20-18 24 9z" fill="#d9d9de"/>
  <path d="M${line(PATH)}" fill="none" stroke="#66666e" stroke-width="4" stroke-dasharray="1 10" stroke-linecap="round"/>${PATH.slice(1, -1).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" fill="${i < c.leg ? '#fff' : '#1b1b1f'}" stroke="${i < c.leg ? '#fff' : '#77777f'}" stroke-width="2.5"/>`).join('')}
  ${n ? `<path class="route" pathLength="1" d="M${line([...PATH.slice(0, c.leg + 1), me])}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  <g class="ici"><circle cx="${me[0]}" cy="${me[1]}" r="19" fill="#fff" opacity=".2"/><circle cx="${me[0]}" cy="${me[1]}" r="9" fill="#fff" stroke="#000" stroke-width="2"/><text x="${me[0] + 27}" y="${me[1] + 13}">Tu es ici</text></g></svg>
  <button class="btn" data-act="intro" data-v="face">Voir ma séance</button></section>`;
}
function face() {
  const type = L.nextType(st), list = L.lineup(st, type), heat = heatOf(list.map(e => [e.ex, 1])), [side, box] = { push: ['front', '60 90 604 700'], pull: ['back', '784 90 604 700'], leg: ['front', '60 560 604 800'] }[type];
  return `<section class="intro face">${fig(side, heat, box)}<h1>${L.nameOf(type)}</h1><p class="soft">${PROGRAM[type].about}<br>${list.length} exercices, environ ${L.minutes(st, type)} min</p>
  <button class="btn" data-act="start" data-v="${type}">C’est parti</button><button class="link" data-act="intro">Voir le détail</button></section>`;
}
const opening = () => st.profile && !st.active && !broken ? 'montagne' : null;
let away = 0;
document.addEventListener('visibilitychange', () => { // rouverte après trois heures : comme une nouvelle ouverture
  if (document.hidden) { away = Date.now(); return; }
  if (!away || Date.now() - away < 108e5 || sheet.open || editing || summary || !opening()) return;
  const s = $('#splash'), c = s.cloneNode(true); c.hidden = false; s.replaceWith(c); splash(); intro = opening(); tab = 'seance'; picked = {}; render(); scrollTo(0, 0);
});
function splash() {
  const s = $('#splash'); if (s.hidden) return;
  if (opening()) s.querySelector('p').textContent = `Séance ${st.sessions.length + 1}, ${L.nameOf(L.nextType(st))}`;
  s.addEventListener('click', () => s.hidden = true); s.addEventListener('animationend', e => { if (e.target === s) s.hidden = true; });
}

/* ---------- écrans ---------- */
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const mobile = () => /iPhone|iPad|iPod|Android/.test(navigator.userAgent);
const pick = (name, v, cur, t, sub = '') => `<label class="pick"><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span><b>${t}</b>${sub ? `<span class="soft small">${sub}</span>` : ''}</span></label>`;
function profil() {
  const p = st.profile, kg = st.body.at(-1)?.kg, v = form || { h: p?.h ?? '', kg: kg ? f(kg) : '', level: p?.level ?? 'debutant', goal: p?.goal ?? 'masse' };
  return `<h1>${p ? 'Ton profil' : 'Bienvenue sur MONS'}</h1><p class="soft" style="margin-top:8px">${p ? 'Les prochaines charges conseillées suivront ces réglages. Ton historique est conservé.' : 'Quelques infos pour adapter tes charges et tes répétitions. Elles restent sur ton téléphone.'}</p>
  <form data-form="profile"><div class="duo"><label>Taille (cm)<input name="h" inputmode="numeric" autocomplete="off" value="${v.h}" placeholder="175"></label><label>Poids (kg)<input name="kg" inputmode="decimal" autocomplete="off" value="${v.kg}" placeholder="70"></label></div>
  <fieldset><legend>Ton niveau</legend>${Object.entries(L.LEVELS).map(([k, l]) => pick('level', k, v.level, l.name, l.about)).join('')}</fieldset>
  <fieldset><legend>Ton objectif</legend>${pick('goal', 'masse', v.goal, 'Prendre de la masse')}${pick('goal', 'stable', v.goal, 'Me muscler en gardant mon poids')}</fieldset>
  <button class="btn">${p ? 'Enregistrer' : 'Créer mon programme'}</button></form>${p ? '<button class="link" data-act="cancelProfile">Annuler</button>' : '<button class="link mid" data-act="restore">J’ai déjà une sauvegarde</button>'}`;
}
let editing = false;
const welcome = () => `<h1>Installe MONS sur ton téléphone</h1><p class="soft" style="margin-top:8px">Fais-le avant de commencer, pour garder tes séances au même endroit.</p>${steps()}<button class="link" data-act="skipInstall">Continuer dans le navigateur</button>`;

function home() {
  const a = st.active, type = a ? a.type : picked.type || L.nextType(st), n = L.thisWeek(st), items = a ? a.entries : L.plan(st, type);
  const due = st.sessions.length - (st.backupCount || 0) >= 6;
  return `<header class="row"><h1>${L.nameOf(type)}</h1><p class="soft">${a ? 'en cours' : n ? `${n} sur 3 cette semaine` : 'Nouvelle semaine'}</p></header>
  <p class="soft" style="margin-top:4px">${PROGRAM[type]?.about || ''}</p>
  ${a ? '' : `<div class="seg" role="group" aria-label="Choisir la séance">${Object.keys(PROGRAM).map(k => `<button data-act="other" data-v="${k}" aria-pressed="${k === type}">${PROGRAM[k].name}</button>`).join('')}</div>`}
  ${duo(items.map(e => [e.ex, a ? .35 + .65 * Math.min(1, e.sets.length / e.planned) : 1]))}
  ${!standalone() ? `<div class="panel note"><p>Installe MONS avant de commencer, pour garder tes données au même endroit.</p><button class="link" data-act="install">Voir comment installer</button></div>` : ''}
  <ul class="panel list">${items.map(e => { const r = L.recommend(st, e.ex); return `<li><button class="item" data-act="how" data-v="${e.ex}"><span><b>${EX[e.ex].name}</b><span class="soft small">${e.planned} × ${range(e.ex)}</span></span><span class="right num ${r.tag === 'plus' ? 'up' : ''}">${r.tag === 'plus' ? '<span class="arrow" aria-label="en hausse">↑</span>' : ''}${big(e.ex, r)}</span></button></li>`; }).join('')}</ul>
  ${due ? `<div class="panel note"><p>Six séances sans sauvegarde. Garde une copie de tes données.</p><button class="link" data-act="backup">Sauvegarder maintenant</button></div>` : ''}`;
}
const big = (ex, r) => isTime(ex) ? `${r.r}<small> s</small>` : `${f(r.w)}<small> kg</small>`;

function ensureDraft() {
  const e = st.active.entries[st.active.i];
  const warm = L.warmup(st, st.active)[e.warm || 0], key = e.ex + st.active.i + (warm ? `w${e.warm || 0}` : '');
  if (draft && draft.key === key) return draft;
  if (warm) return draft = { key, ...warm, edit: -1, warm: true };
  const r = L.recommend(st, e.ex), last = e.sets.at(-1), goal = last && last.w !== r.w ? last.r : r.goals?.[e.sets.length] ?? r.goals?.at(-1) ?? r.r;
  return draft = { key, w: last && !st.loads[e.ex] ? last.w : r.w, r: isTime(e.ex) ? r.r : goal, edit: -1 };
}

function dial(o) {
  const t = String(o.txt);
  return `<div class="dial"><${o.type ? 'button data-act="type" aria-label="' + t + ' kg, saisir une autre charge"' : 'div'} class="val num ${t.length > 3 ? 'long' : ''}">${t}<small>${o.unit}</small></${o.type ? 'button' : 'div'}>
  <div class="pm"><button data-act="${o.act}" data-k="${o.act}-" data-v="${o.minus}" aria-label="${o.l[0]}" ${o.off ? 'disabled' : ''}>−</button><button data-act="${o.act}" data-k="${o.act}+" data-v="${o.plus}" aria-label="${o.l[1]}">+</button></div></div>`;
}
let warmed = .5;
function session() {
  const a = st.active, e = a.entries[a.i], d = EX[e.ex], m = MUSCLES[d.muscle], rec = L.recommend(st, e.ex), dr = ensureDraft(), step = L.stepOf(st, e.ex), time = isTime(e.ex);
  const prev = L.logsOf(st, e.ex).at(-1), done = e.sets.length >= e.planned && dr.edit < 0 && !dr.extra, last = a.i === a.entries.length - 1;
  const wu = dr.warm ? L.warmup(st, a) : [], wi = e.warm || 0, n = dr.edit < 0 ? e.sets.length + 1 : dr.edit + 1, r2 = x => Math.round(x * 100) / 100, warm = Math.min(1, .5 + .5 * e.sets.length / e.planned), was = warmed; warmed = warm;
  return `<div class="session"><header class="row"><button class="icon" data-act="leave" aria-label="Retour à l’accueil">${icon(I.back)}</button>
  <div class="pips">${a.entries.map((x, i) => `<button class="${i === a.i ? 'now' : ''}" data-act="go" data-v="${i}" aria-label="${EX[x.ex].name}, ${x.sets.length} sur ${x.planned}" ${i === a.i ? 'aria-current="step"' : ''}><i style="--p:${Math.min(1, x.sets.length / x.planned)}"></i></button>`).join('')}</div>
  <button class="icon" data-act="addSheet" aria-label="Ajouter un exercice">${icon(I.plus)}</button>
  <button class="icon" data-act="how" data-v="${e.ex}" aria-label="Voir l’exercice">${icon(I.info)}</button></header>
  <div class="stage" style="--was:${was};--warm:${warm}">${fig(m.view, heatOf([[e.ex, 1]]), m.box)}</div>
  <div class="row title"><h1>${d.name}</h1><button class="chip" data-act="change">Changer</button></div><p class="soft why">${dr.warm ? `Échauffement ${wi + 1} sur ${wu.length} : léger, sans forcer. Il ne compte pas dans tes progrès.` : `${prev ? `Dernière fois : ${shortSets(e.ex, prev.sets)}. ` : ''}${rec.why}`}</p>
  <div class="dials">${time ? '' : dial({ txt: f(dr.w), unit: d.each ? 'kg par haltère' : 'kg', type: true, act: 'w', minus: r2(dr.w - step), plus: r2(dr.w + step), off: dr.w - step <= 0, l: ['Moins lourd', 'Plus lourd'] })}
  ${dial({ txt: dr.r, unit: `${time ? 'secondes' : 'rép.'}${dr.warm ? ' faciles' : `, vise ${L.rangeOf(st, e.ex).lo} à ${L.ceiling(st, e.ex, dr.w)}`}`, act: 'r', minus: -1, plus: 1, l: time ? ['5 secondes de moins', '5 secondes de plus'] : ['Une répétition de moins', 'Une répétition de plus'] })}</div>
  <div class="sets">${dr.warm ? wu.map((s, i) => `<span class="set num ${i < wi ? 'done' : ''} ${i === wi ? 'edit' : ''}">${setTxt(e.ex, s)}</span>`).join('') : e.sets.map((s, i) => `<button class="set num done ${dr.edit === i ? 'edit' : ''}" data-act="edit" data-v="${i}" aria-label="Modifier la série ${i + 1} : ${setTxt(e.ex, s)}">${setTxt(e.ex, s)}</button>`).join('')}${dr.warm ? '' : Array.from({ length: Math.max(0, e.planned - e.sets.length) }, (_, i) => `<span class="set">Série ${e.sets.length + i + 1}</span>`).join('')}</div>
  ${done ? `<button class="btn" data-act="${last ? 'finish' : 'go'}" data-v="${a.i + 1}">${last ? 'Terminer la séance' : 'Exercice suivant'}</button><div class="row under"><button class="link" data-act="extra">Ajouter une série</button>${last ? '<button class="link" data-act="addSheet">Ajouter un exercice</button>' : ''}</div>`
    : `<button class="btn" data-act="ok">${dr.warm ? 'Échauffement fait' : dr.edit < 0 ? `Valider la série ${n}` : `Corriger la série ${n}`}</button>
    <div class="row under">${dr.edit >= 0 ? '<button class="link" data-act="delset">Supprimer cette série</button>' : time ? '<button class="link" data-act="chrono">Lancer le chrono</button>' : dr.warm ? '<button class="link" data-act="noWarm">Passer l’échauffement</button>' : e.added && !e.sets.length ? '<button class="link" data-act="unadd">Retirer cet exercice</button>' : '<span></span>'}${last ? '<button class="link" data-act="finish">Terminer la séance</button>' : ''}</div>`}
  </div>`;
}

function bilan() {
  const s = summary, done = s.entries.filter(e => e.sets.length), sets = done.reduce((n, e) => n + e.sets.length, 0), recs = L.newRecords(st, s), min = Math.max(1, Math.round((s.end - s.t) / 6e4));
  return `<h1>${L.nameOf(s.type)} : séance terminée</h1>${duo(done.map(e => [e.ex, 1]), 'ignite')}
  <div class="stats"><div><b class="num">${min}</b><span class="soft">min</span></div><div><b class="num">${sets}</b><span class="soft">série${sets > 1 ? 's' : ''}</span></div><div><b class="num">${recs.length}</b><span class="soft">record${recs.length > 1 ? 's' : ''}</span></div></div>
  ${recs.length ? `<h2>Nouveaux records</h2><ul class="panel list">${recs.map(x => { const r = L.record(L.logsOf(st, x)); return `<li class="item"><b>${EX[x].name}</b><span class="num up right">${setTxt(x, r)}</span></li>`; }).join('')}</ul>` : ''}
  <h2>Tes prochains objectifs</h2><p class="soft" style="margin:-8px 8px 12px">Enregistrés, tu n’as rien à régler.</p><ul class="panel list">${done.map(e => { const r = L.recommend(st, e.ex); return `<li class="item"><span><b>${EX[e.ex].name}</b><span class="soft small">${r.why}</span></span><span class="num right ${r.tag === 'plus' ? 'up' : ''}">${big(e.ex, r)}</span></li>`; }).join('')}</ul>
  <p class="soft" style="margin:20px 4px">Prochaine séance : ${L.nameOf(L.nextType(st))}.</p><button class="btn" data-act="closeSummary">Retour à l’accueil</button>`;
}

function programme() {
  return `<h1>Ton programme</h1><p class="soft" style="margin-top:8px">Push, Pull, Leg : une fois chacune par semaine, dans cet ordre.${!L.levelOf(st).main && st.sessions.length < L.RAMP ? ` Encore ${L.RAMP - st.sessions.length} séance${L.RAMP - st.sessions.length > 1 ? 's' : ''} à 2 séries par exercice, puis on passe au volume complet.` : ''}</p>
  ${Object.keys(PROGRAM).map(k => `<h2>${PROGRAM[k].name}</h2><p class="soft" style="margin:-8px 8px 12px">${PROGRAM[k].about}</p>${duo(L.lineup(st, k).map(e => [e.ex, 1]), 'mini')}<ul class="panel list">${L.lineup(st, k).map(({ ex, base, planned }) => `<li><button class="item" data-act="how" data-v="${ex}" data-base="${base}"><span><b>${EX[ex].name}</b><span class="soft small">${EX[ex].muscle}</span></span><span class="right small soft">${planned} × ${range(ex)}</span></button></li>`).join('')}</ul>`).join('')}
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
  ${[lo, hi].map(v => `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="#34343a"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${f(Math.round(v * 10) / 10)}</text>`).join('')}
  <polyline points="${pts.map(p => `${x(p).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')}" fill="none" stroke="url(#line)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${x(q)}" cy="${y(q.v)}" r="6" fill="#ffffff" stroke="#141416" stroke-width="2"/>
  <text x="${sx}" y="12" text-anchor="middle" style="fill:#fff;font-weight:650;font-size:13px">${f(q.v)} ${unit}, ${day(q.t, { day: 'numeric', month: 'short' })}</text>
  <text x="${l}" y="${H - 4}">${day(t0, { day: 'numeric', month: 'short' })}</text><text x="${W - r}" y="${H - 4}" text-anchor="end">${day(t1, { day: 'numeric', month: 'short' })}</text>
  ${pts.map((p, i) => `<circle class="hit" cx="${x(p)}" cy="${y(p.v)}" r="16" data-act="pt" data-id="${id}" data-v="${i}"/>`).join('')}</svg>`;
}

function progres() {
  const seen = Object.keys(EX).filter(k => L.logsOf(st, k).length);
  if (!seen.length) return `<h1>Tes progrès</h1>${duo([])}<p class="soft" style="margin:12px 0 24px">Termine ta première séance pour voir ici l’évolution de tes charges, exercice par exercice.</p><button class="btn quiet" data-act="tab" data-v="seance">Voir la séance du jour</button>`;
  const week = {}; let nSets = 0;
  for (const x of st.sessions.filter(x => Date.now() - x.t < 7 * L.DAY)) for (const e of x.entries) { const m = EX[e.ex].muscle; week[m] = (week[m] || 0) + e.sets.length; nSets += e.sets.length; }
  const heat = Object.keys(EX).filter(k => week[EX[k].muscle]).map(k => [k, Math.min(1, .3 + .7 * week[EX[k].muscle] / 9)]);
  return `<h1>Tes progrès</h1>${duo(heat)}<p class="soft mid">${nSets ? `${nSets} séries ces 7 derniers jours. Plus un muscle brille, plus tu l’as travaillé.` : 'Rien ces 7 derniers jours : tes muscles s’allumeront à la prochaine séance.'}</p><h2>Charges</h2><ul class="panel list">${seen.map(k => { const g = L.logsOf(st, k), time = isTime(k), v = x => time ? L.top(x).best : L.top(x).w, a = v(g[0]), b = v(g.at(-1)), u = time ? 's' : 'kg', d = Math.round((b - a) * 100) / 100; return `<li><button class="item" data-act="detail" data-v="${k}"><span><b>${EX[k].name}</b><span class="soft small">${EX[k].muscle}</span></span><span class="right"><span class="num">${f(b)} ${u}</span><br><span class="small ${d > 0 ? 'up' : 'soft'}">${d ? `${d > 0 ? '+' : '−'}${f(Math.abs(d))} ${u}` : g.length > 1 ? 'stable' : 'départ'}</span></span></button></li>`; }).join('')}</ul>
  <h2>Séances (${st.sessions.length})</h2><ul class="panel list">${st.sessions.map((s, i) => `<li><button class="item" data-act="past" data-v="${i}"><b>${day(s.t)}</b><span class="right soft small">${L.nameOf(s.type)}, ${s.entries.reduce((n, e) => n + e.sets.length, 0)} séries</span></button></li>`).reverse().join('')}</ul>`;
}

function corps() {
  const b = L.bodyStats(st.body, st.profile), stable = st.profile?.goal === 'stable';
  const verdict = b && (b.rate == null ? 'Pèse-toi une ou deux fois par semaine, le matin à jeun. Après deux semaines et trois pesées, je te dirai si tu manges assez.'
    : stable ? (b.rate < b.target[0] ? `Tu perds ${-b.rate} g par semaine. Mange un peu plus, environ 150 kcal par jour.` : b.rate > b.target[1] ? `Tu prends ${b.rate} g par semaine. Pour rester stable, enlève environ 150 kcal par jour.` : 'Ton poids est stable : c’est ce que tu vises. Ne change rien.')
    : b.rate < b.target[0] ? `Tu prends ${b.rate > 0 ? `${b.rate} g` : 'peu ou pas de poids'} par semaine : c’est lent. Ajoute environ 200 kcal par jour, par exemple un grand verre de lait et une banane.`
    : b.rate > b.target[1] ? `Tu prends ${b.rate} g par semaine : c’est un peu rapide. Enlève environ 150 kcal par jour pour limiter le gras.`
    : `Tu prends ${b.rate} g par semaine : c’est le bon rythme. Ne change rien.`);
  const p = st.profile, row = (act, t, sub = '') => `<li><button class="item" data-act="${act}"><span><b>${t}</b>${sub ? `<span class="soft small">${sub}</span>` : ''}</span><span class="soft">${icon(I.next)}</span></button></li>`;
  return `<header class="row"><h1>${b ? `${f(b.kg)} kg` : 'Ton poids'}</h1></header>
  <form class="field" data-form="body"><input name="kg" inputmode="decimal" autocomplete="off" placeholder="Poids du jour" aria-label="Poids du jour en kilos"><button class="btn">Ajouter</button></form>
  ${b ? `<div class="panel">${chart('body', st.body.map(x => ({ t: x.t, v: x.kg })), 'kg')}<p style="padding-bottom:14px">${verdict}</p></div>
  <h2>Tes repères</h2><ul class="panel list">${stable ? '' : `<li class="item"><span>Prise de poids par semaine</span><b class="num right">${b.target[0]} à ${b.target[1]} g</b></li>`}<li class="item"><span>Protéines par jour<span class="soft small" style="display:block">100 g de poulet cuit : 30 g. 3 œufs : 19 g. 200 g de skyr : 20 g.</span></span><b class="num right">${b.protein[0]} à ${b.protein[1]} g</b></li></ul>` : ''}
  <h2>Réglages</h2><ul class="panel list">${row('profile', 'Ton profil', `${p.h} cm, ${L.levelOf(st).name.toLowerCase()}, ${p.goal === 'stable' ? 'garder ton poids' : 'prise de masse'}`)}${row('share', 'Partager l’app avec un ami')}${row('backup', 'Sauvegarder mes données', 'Elles sont uniquement sur ce téléphone.')}${row('restore', 'Restaurer une sauvegarde')}${standalone() ? '' : row('install', 'Installer l’app')}</ul>
  ${b ? `<h2>Pesées</h2><ul class="panel list">${st.body.map((x, i) => `<li class="row"><span class="item">${day(x.t)}</span><span class="num" style="margin-left:auto">${f(x.kg)} kg</span><button class="icon soft" data-act="delBody" data-v="${i}" aria-label="Supprimer la pesée du ${day(x.t)}">${icon(I.x)}</button></li>`).reverse().slice(0, 12).join('')}</ul>` : ''}
  <p class="soft small" style="margin:24px 4px 0">MONS donne des repères généraux, pas un avis médical.</p><button class="link" data-act="wipe">Effacer toutes mes données</button>`;
}

const VIEWS = { seance: home, programme, progres, corps };
function render(focus) {
  const live = inSession && st.active;
  app.innerHTML = !st.profile && !st.sessions.length && !standalone() && mobile() && !skipInstall ? welcome() : !st.profile || editing ? profil() : summary ? bilan() : live ? session() : intro ? (intro === 'face' ? face() : montagne()) : VIEWS[tab]();
  $('#nav').hidden = !!(live || summary || !st.profile || editing || intro);
  if (live) { $('.stage').append(timerEl); } else document.body.append(timerEl);
  const onHome = tab === 'seance', type = st.active?.type || picked.type || L.nextType(st);
  $('#nav').className = onHome ? 'home' : '';
  $('#nav').innerHTML = `${onHome ? `<button class="btn" data-act="${st.active ? 'resume' : 'start'}" data-v="${type}">${st.active ? 'Reprendre' : 'Commencer'}</button>` : ''}<div class="tabs">${[['seance', 'Séance'], ['programme', 'Programme'], ['progres', 'Progrès'], ['corps', 'Toi']].map(([k, n]) => `<button data-act="tab" data-v="${k}" aria-label="${n}" ${k === tab ? 'aria-current="page"' : ''}>${icon(I[k])}${onHome ? '' : `<span>${n}</span>`}</button>`).join('')}</div>`;
  if (focus) [...document.querySelectorAll(`[data-act="${focus.act}"]`)].find(e => focus.k ? e.dataset.k === focus.k : e.dataset.v === focus.v)?.focus({ preventScroll: true });
}

/* ---------- feuilles ---------- */
function open(html) { sheet.innerHTML = `<div class="sheet"><div class="row" style="align-items:start"><div>${html[0]}</div><button class="icon" data-act="close" aria-label="Fermer">${icon(I.x)}</button></div>${html[1]}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function how(ex, base) {
  const d = EX[ex], live = inSession && st.active, step = L.stepOf(st, ex);
  open([`<h1>${d.name}</h1><p class="soft">${d.muscle}, ${range(ex)}, repos ${clock(d.rest)}</p>`, `<ol class="how">${d.how.map(x => `<li>${x}</li>`).join('')}</ol>
  <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(d.name + ' technique musculation')}" target="_blank" rel="noopener noreferrer">Chercher une vidéo</a>
  ${isTime(ex) ? '' : `<h2>Ta charge</h2><div class="load"><button data-act="load" data-ex="${ex}" data-base="${base || ''}" data-v="${-step}" data-k="load-" aria-label="Moins lourd">−</button><label><input id="load" data-ex="${ex}" data-base="${base || ''}" inputmode="decimal" autocomplete="off" aria-label="Ta charge en kilos" value="${String(L.recommend(st, ex).w).replace('.', ',')}"><span class="soft">${d.each ? 'kg par haltère' : 'kg'}</span></label><button data-act="load" data-ex="${ex}" data-base="${base || ''}" data-v="${step}" data-k="load+" aria-label="Plus lourd">+</button></div>
  <p class="soft small" style="margin-top:10px">${st.loads[ex] ? 'C’est ta charge pour la prochaine fois. L’app progressera à partir de là.' : 'Point fort ou point faible ? Change la charge conseillée, l’app progressera à partir de la tienne.'}</p>${st.loads[ex] ? `<button class="link" data-act="unload" data-ex="${ex}" data-base="${base || ''}">Revenir à la charge conseillée</button>` : ''}`}
  ${live || base ? `<button class="btn quiet" data-act="change" data-v="${ex}" data-base="${base || ''}" style="margin-top:18px">Changer d’exercice</button>` : ''}
  ${isTime(ex) ? '' : `<h2>Écart entre deux charges dans ta salle</h2><div class="choices">${[...new Set([1, 1.25, 2, 2.5, 5, d.step])].sort((a, b) => a - b).map(x => `<button data-act="step" data-ex="${ex}" data-base="${base || ''}" data-v="${x}" aria-pressed="${x === step}">${f(x)} kg</button>`).join('')}</div>`}`]);
}
// En séance : pour aujourd'hui seulement. Depuis le programme (base) : pour toutes les séances.
function changeSheet(ex, base) {
  const live = inSession && st.active, e = live && st.active.entries[st.active.i], cur = live ? e.ex : ex;
  const type = Object.keys(PROGRAM).find(k => PROGRAM[k].list.some(([b]) => b === base));
  const o = L.options(cur, live ? st.active.entries.map(x => x.ex) : [...L.lineup(st, type).map(x => x.ex), ...PROGRAM[type].list.map(([b]) => b).filter(b => b !== base)]);
  if (!live && base !== cur) o.near = [base, ...o.near.filter(x => x !== base)];
  const li = x => `<li><button class="item" data-act="swap" data-v="${x}" data-base="${base || ''}"><span><b>${EX[x].name}</b><span class="soft small">${!live && x === base ? 'Exercice d’origine' : EX[x].muscle}</span></span><span class="num right">${recTxt(x, L.recommend(st, x))}</span></button></li>`;
  open(['<h1>Changer d’exercice</h1>', `<p class="soft" style="margin-top:6px">${live ? `À la place de ${EX[cur].name}, pour aujourd’hui seulement.${e.sets.length ? ` ${e.sets.length > 1 ? `Tes ${e.sets.length} séries déjà faites sont gardées` : 'Ta série déjà faite est gardée'}.` : ''}` : `À la place de ${EX[cur].name}, pour toutes tes prochaines séances.`}</p>
  <h2>Les plus proches</h2><ul class="list">${o.near.map(li).join('')}</ul>${live ? `<h2>Tous les autres</h2><ul class="list">${o.others.map(li).join('')}</ul>` : ''}`]);
}
// Exercice en plus, choisi par muscle. Au départ : un muscle de la séance du jour.
const GROUPS = [...new Set(Object.values(EX).map(x => x.muscle))];
function addSheet(m) {
  const taken = st.active.entries.map(e => e.ex), free = g => Object.keys(EX).filter(k => EX[k].muscle === g && !taken.includes(k)), groups = GROUPS.filter(g => free(g).length);
  if (!groups.includes(m)) m = groups.find(g => g === EX[st.active.entries.at(-1).ex].muscle) || groups[0];
  open(['<h1>Ajouter un exercice</h1>', `<p class="soft" style="margin-top:6px">En plus du programme, pour aujourd’hui seulement.</p>
  <div class="choices" role="group" aria-label="Muscle" style="margin-top:16px">${groups.map(g => `<button data-act="addSheet" data-v="${g}" aria-pressed="${g === m}">${g}</button>`).join('')}</div>
  <ul class="list" style="margin-top:14px">${free(m).map(x => `<li><button class="item" data-act="add" data-v="${x}"><span><b>${EX[x].name}</b><span class="soft small">${L.setsOf(st, x, 3)} × ${range(x)}</span></span><span class="num right">${recTxt(x, L.recommend(st, x))}</span></button></li>`).join('')}</ul>`]);
  sheet.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
}
function setLoad(ex, base, w, k) {
  if (!(w > 0 && w <= 500)) return toast('Entre une charge entre 0 et 500 kg.');
  st.loads[ex] = w; afterLoad(ex, base, k);
}
function afterLoad(ex, base, k) {
  if (inSession && st.active?.entries[st.active.i].ex === ex) draft = null; // la série en préparation suit
  save(); render(); const y = sheet.scrollTop; how(ex, base); sheet.scrollTop = y;
  if (k) sheet.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}
sheet.addEventListener('change', e => { if (e.target.id === 'load') setLoad(e.target.dataset.ex, e.target.dataset.base, Math.round(parseFloat(e.target.value.replace(',', '.')) * 100) / 100); });
function detail(ex) {
  const g = L.logsOf(st, ex), r = L.record(g), u = isTime(ex) ? 's' : 'kg';
  open([`<h1>${EX[ex].name}</h1><p class="soft">Record : ${setTxt(ex, r)}</p>`, `${chart('ex', g.map(x => ({ t: x.t, v: isTime(ex) ? L.top(x).best : L.top(x).w })), u)}<ul class="list">${[...g].reverse().map(x => `<li class="item"><span class="soft">${day(x.t)}</span><span class="right num" style="white-space:normal">${x.sets.map(s => setTxt(ex, s)).join('<br>')}</span></li>`).join('')}</ul>`]);
  sheet.dataset.ex = ex;
}
function past(i) {
  const s = st.sessions[i];
  open([`<h1>${L.nameOf(s.type)}</h1><p class="soft">${day(s.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>`, `<ul class="list">${s.entries.filter(e => e.sets.length).map(e => `<li class="item"><b>${EX[e.ex].name}</b><span class="right num">${e.sets.map(x => setTxt(e.ex, x)).join('<br>')}</span></li>`).join('')}</ul><button class="link" data-act="delSession" data-v="${i}">Supprimer cette séance</button>`]);
}
function steps() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), and = /Android/.test(navigator.userAgent);
  const A = `<h2>Sur iPhone</h2><ol class="how"><li>Ouvre cette page dans Safari.</li><li>Touche le bouton Partager (un carré avec une flèche vers le haut). S’il n’apparaît pas, touche d’abord les trois points.</li><li>Fais défiler et choisis « Sur l’écran d’accueil », puis « Ajouter ».</li></ol>`;
  const B = `<h2>Sur Android</h2>${installEvt ? '<button class="btn" data-act="doInstall">Installer MONS</button>' : '<ol class="how"><li>Ouvre cette page dans Chrome.</li><li>Touche les trois points en haut à droite.</li><li>Choisis « Ajouter à l’écran d’accueil », puis « Installer ».</li></ol>'}`;
  return `${ios ? A : and ? B : A + B}<p class="soft">Ouvre ensuite MONS depuis son icône : c’est là que tes données seront gardées.</p>`;
}
const install = () => open(['<h1>Installer MONS</h1>', steps()]);
function confirmSheet(title, text, act, label, v = '') { open([`<h1>${title}</h1>`, `<p class="soft" style="margin:12px 0 20px">${text}</p><button class="btn" data-act="${act}" data-v="${v}">${label}</button><button class="btn quiet" data-act="close" style="margin-top:10px">Annuler</button>`]); }

/* ---------- minuteur ---------- */
function beep() {
  try { [0, .25, .5].forEach(d => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .14); }); } catch { /* son indisponible */ }
  navigator.vibrate?.([200, 100, 200]);
}
function wakeAudio() { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* son indisponible */ } }
function startTimer(sec, mode = 'rest') { timer = { end: Date.now() + sec * 1e3, total: sec, mode }; clearInterval(tick); tick = setInterval(drawTimer, 250); drawTimer(true); }
function stopTimer() { clearInterval(tick); timer = null; timerEl.hidden = true; document.body.classList.remove('resting'); }
function drawTimer(full) {
  if (!timer) return;
  const left = Math.ceil((timer.end - Date.now()) / 1e3);
  if (left <= 0) {
    const m = timer.mode, late = left < -5; stopTimer(); if (!late) beep();
    if (m === 'work' && st.active) validate(); else toast('Repos terminé, à toi !');
    return;
  }
  if (full === true) { timerEl.hidden = false; const rest = timer.mode === 'rest'; document.body.classList.add('resting'); timerEl.innerHTML = `<strong class="num" role="timer"></strong><span class="soft">${rest ? 'Repos' : 'Tiens la position'}</span><div class="acts">${rest ? '<button data-act="more">+30 s</button>' : ''}<button data-act="skip">${rest ? 'Passer' : 'Arrêter'}</button></div>`; }
  timerEl.querySelector('strong').textContent = clock(left);
}
async function keepAwake(on) { try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } else if (!on) await lock?.release(); } catch { lock = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (inSession) keepAwake(true); drawTimer(); if (!inSession && !sheet.open && !document.activeElement?.matches('input')) render(); } });

/* ---------- actions ---------- */
function validate() {
  const e = st.active.entries[st.active.i], s = { w: isTime(e.ex) ? 0 : draft.w, r: draft.r };
  if (draft.warm) { e.warm = (e.warm || 0) + 1; draft = null; save(); render(); startTimer(60); return; }
  if (draft.edit >= 0) { e.sets[draft.edit] = s; draft = null; save(); render(); return; }
  e.sets.push(s); draft = null; save(); render();
  const finished = st.active.i === st.active.entries.length - 1 && e.sets.length >= e.planned;
  if (finished) stopTimer(); else startTimer(EX[e.ex].rest);
}
async function backup() {
  const { active, ...data } = st, name = `mons-${new Date().toLocaleDateString('sv-SE')}.json`, file = new File([JSON.stringify(data)], name, { type: 'application/json' });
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
  intro: v => { intro = v || null; render(); scrollTo(0, 0); },
  tab: v => { tab = v; picked = {}; render(); scrollTo(0, 0); },
  other: v => { picked.type = v; render(); },
  start: v => { intro = null; st.active = { t: Date.now(), type: v, i: 0, entries: L.plan(st, v) }; draft = null; inSession = true; if (!save()) { /* on continue, l'alerte est affichée */ } navigator.storage?.persist?.(); keepAwake(true); render(); scrollTo(0, 0); },
  resume: () => { inSession = true; keepAwake(true); render(); scrollTo(0, 0); },
  leave: () => { inSession = false; if (timer?.mode === 'work') stopTimer(); keepAwake(false); render(); scrollTo(0, 0); },
  go: v => { if (timer?.mode === 'work') stopTimer(); go(+v); },
  w: (v, d) => { draft.w = +v; render({ act: 'w', k: d.k }); },
  type: () => { open(['<h1>Quelle charge ?</h1>', `<form class="field" data-form="weight"><input name="kg" inputmode="decimal" autocomplete="off" aria-label="Charge en kilos" value="${String(draft.w).replace('.', ',')}"><button class="btn">Choisir</button></form>`]); sheet.querySelector('input').select(); },
  r: (v, d) => { const s = isTime(st.active.entries[st.active.i].ex) ? 5 : 1; draft.r = Math.min(600, Math.max(s, draft.r + v * s)); render({ act: 'r', k: d.k }); },
  ok: () => { validate(); },
  edit: v => { const s = st.active.entries[st.active.i].sets[v]; if (draft.edit === +v) draft = null; else draft = { ...draft, w: s.w, r: s.r, edit: +v }; render(); },
  delset: () => { st.active.entries[st.active.i].sets.splice(draft.edit, 1); draft = null; save(); render(); },
  extra: () => { draft.extra = true; render(); },
  noWarm: () => { const a = st.active; a.entries[a.i].warm = 9; draft = null; stopTimer(); save(); render(); },
  addSheet: v => addSheet(v),
  add: v => {
    const a = st.active, i = L.add(st, a, v), all = a.entries.slice(0, -1).every(e => e.sets.length >= e.planned);
    sheet.close(); if (i < 0) return;
    if (all) go(i); else { save(); render(); }
    toast(all ? `${EX[v].name} ajouté` : `${EX[v].name} ajouté à la fin`);
  },
  unadd: () => { const a = st.active; if (timer?.mode === 'work') stopTimer(); a.entries.splice(a.i, 1); go(Math.max(0, a.i - 1)); toast('Exercice retiré'); },
  chrono: () => startTimer(draft.r, 'work'),
  more: () => { timer.end += 3e4; timer.total += 30; drawTimer(); },
  skip: () => stopTimer(),
  finish: () => {
    const a = st.active, sets = a.entries.reduce((n, e) => n + e.sets.length, 0), miss = a.entries.filter(e => e.sets.length < e.planned).length;
    if (!sets) confirmSheet('Aucune série notée', 'Cette séance ne sera pas enregistrée.', 'abandon', 'Quitter la séance');
    else if (miss) confirmSheet('Terminer maintenant ?', `${miss} exercice${miss > 1 ? 's ne sont pas complets' : ' n’est pas complet'}. Ce que tu as fait sera enregistré.`, 'doFinish', 'Terminer la séance');
    else ACT.doFinish();
  },
  doFinish: () => { const { t, type, entries } = st.active; for (const e of entries) { if (e.sets.length) delete st.loads[e.ex]; delete e.warm; delete e.added; } summary = { t, end: Date.now(), type, entries }; st.sessions.push(summary); st.active = null; inSession = false; draft = null; picked = {}; stopTimer(); keepAwake(false); save(); sheet.close(); render(); scrollTo(0, 0); },
  abandon: () => { st.active = null; inSession = false; draft = null; stopTimer(); keepAwake(false); save(); sheet.close(); render(); },
  closeSummary: () => { summary = null; tab = 'seance'; render(); scrollTo(0, 0); },
  how: (v, d) => how(v, d.base),
  change: (v, d) => changeSheet(v, d.base),
  swap: (v, d) => {
    if (inSession && st.active) { if (timer?.mode === 'work') stopTimer(); L.change(st.active, v); draft = null; warmed = .5; } else { if (v === d.base) delete st.swaps[d.base]; else st.swaps[d.base] = v; }
    save(); sheet.close(); render(); toast(`${EX[v].name} choisi`);
  },
  load: (v, d) => { setLoad(d.ex, d.base, Math.round((L.recommend(st, d.ex).w + +v) * 100) / 100, d.k); },
  unload: (v, d) => { delete st.loads[d.ex]; afterLoad(d.ex, d.base); },
  step: (v, d) => { st.steps[d.ex] = +v; save(); draft = draft && !draft.extra && draft.edit < 0 ? null : draft; render(); how(d.ex, d.base); },
  detail: v => { delete picked.ex; detail(v); },
  past: v => past(+v),
  delSession: v => confirmSheet('Supprimer cette séance ?', 'Ses charges ne compteront plus dans tes progrès.', 'doDelSession', 'Supprimer la séance', v),
  doDelSession: v => { st.sessions.splice(+v, 1); save(); sheet.close(); render(); toast('Séance supprimée'); },
  delBody: v => { st.body.splice(+v, 1); picked = {}; save(); render(); toast('Pesée supprimée'); },
  pt: (v, d) => { picked[d.id] = +v; d.id === 'ex' ? detail(sheet.dataset.ex) : render(); },
  install, backup,
  skipInstall: () => { skipInstall = true; render(); scrollTo(0, 0); },
  profile: () => { editing = true; sheet.close(); render(); scrollTo(0, 0); },
  cancelProfile: () => { editing = false; form = null; render(); },
  share: async () => {
    const url = new URL('./', location.href).href;
    if (navigator.share) { try { await navigator.share({ title: 'MONS', text: 'On s’entraîne avec la même app : ouvre le lien, installe-la et entre ton profil.', url }); } catch { /* partage annulé */ } }
    else try { await navigator.clipboard.writeText(url); sheet.close(); toast('Lien copié'); } catch { toast(url); }
  },
  doInstall: async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; sheet.close(); render(); },
  restore: () => $('#file').click(),
  doRestore: () => { stopTimer(); intro = null; st = { ...incoming, active: null, backupCount: incoming.sessions.length }; inSession = false; draft = null; save(); sheet.close(); render(); toast('Sauvegarde restaurée'); },
  wipe: () => confirmSheet('Tout effacer ?', 'Tes séances et tes pesées seront supprimées définitivement de ce téléphone.', 'doWipe', 'Tout effacer'),
  doWipe: () => { stopTimer(); st = L.emptyState(); inSession = false; draft = null; save(); sheet.close(); tab = 'seance'; editing = false; render(); toast('Données effacées'); },
  close: () => sheet.close(),
};
sheet.addEventListener('close', () => { sheet.innerHTML = ''; });
document.addEventListener('click', e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest('[data-act]'); if (!b) return;
  wakeAudio(); ACT[b.dataset.act](b.dataset.v, b.dataset);
});
function addBody(kg) { const today = new Date().toDateString(); st.body = st.body.filter(b => new Date(b.t).toDateString() !== today); st.body.push({ t: Date.now(), kg }); }
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'profile') {
    const v = form = Object.fromEntries(new FormData(e.target)), h = Math.round(parseFloat(v.h.replace(',', '.')) * (/^[12][.,]/.test(v.h) ? 100 : 1)), w = Math.round(parseFloat(v.kg.replace(',', '.')) * 100) / 100;
    if (!(h >= 120 && h <= 230)) return toast('Entre une taille entre 120 et 230 cm.');
    if (!(w >= 30 && w <= 300)) return toast('Entre un poids entre 30 et 300 kg.');
    st.profile = { h, level: v.level, goal: v.goal };
    if (st.body.at(-1)?.kg !== w) addBody(w);
    form = null; editing = false; draft = null; hush(); save(); tab = 'seance'; render(); scrollTo(0, 0); return;
  }
  const kg = Math.round(parseFloat(e.target.kg.value.replace(',', '.')) * 100) / 100, kind = e.target.dataset.form;
  if (kind === 'body') {
    if (!(kg >= 30 && kg <= 300)) return toast('Entre un poids entre 30 et 300 kg.');
    addBody(kg); picked = {}; if (save()) toast('Poids ajouté'); render();
  } else {
    if (!(kg > 0 && kg <= 500)) return toast('Entre une charge entre 0 et 500 kg.');
    draft.w = kg; sheet.close(); render();
  }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (!st.profile && !form) render(); });
if ('serviceWorker' in navigator) {
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!inSession && !summary && !editing && st.profile) { try { sessionStorage.setItem('reprise', intro || ''); } catch { /* sans importance */ } location.reload(); } }, { once: true });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
intro = reloaded == null ? opening() : st.profile && !st.active && reloaded || null;
splash(); render();
if (broken) toast('Données illisibles : une copie a été mise de côté. Restaure une sauvegarde depuis les réglages.');
