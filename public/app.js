// app.js — SQL7 : store optimiste + routeur + coquille + moteur SQL.
import * as L from './logic.js';
import { h, clear, toast, isModalOpen } from './ui.js';
import { icon, logo } from './icons.js';
import { createEngine } from './engine.js';
import { JOURS, MODULES, CARTES, EXOS, EXOS_ENTRAINEMENT, exosDuModule, exosDuJour } from './content/index.js';
import { renderAccueil } from './views/accueil.js';
import { renderJour } from './views/jour.js';
import { renderModule } from './views/module.js';
import { renderExercice } from './views/exercice.js';
import { renderBibliotheque } from './views/bibliotheque.js';
import { renderRevisions } from './views/revisions.js';
import { renderExamen } from './views/examen.js';
import { renderLab } from './views/lab.js';
import { renderMethodes } from './views/methodes.js';
import { renderRessources } from './views/ressources.js';
import { renderReglages } from './views/reglages.js';
import { renderOnboarding } from './views/onboarding.js';

/* ============================== Moteur SQL ============================== */

export const engine = createEngine({
  initSqlJs: window.initSqlJs,
  locateFile: (f) => '/vendor/' + f,
  loadDataset: (name) => fetch('/data/' + name + '.sql').then((r) => r.text()),
});

/* ============================== État & synchro ============================== */

let state = null;
let sendQueue = Promise.resolve();

export const getState = () => state;
export const todayK = () => L.todayKey();

async function fetchState() {
  const r = await fetch('/api/state');
  if (!r.ok) throw new Error('état illisible');
  state = (await r.json()).state;
}
async function resync() {
  try { await fetchState(); scheduleRender(); } catch {}
}

export function apply(op) {
  try {
    state = L.reduce(state, op);
  } catch (e) {
    toast(e.message || 'Action impossible', { ico: 'x' });
    return false;
  }
  const localRev = state.rev;
  scheduleRender();
  sendQueue = sendQueue.then(async () => {
    const r = await fetch('/api/op', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op }),
    });
    const res = await r.json().catch(() => ({}));
    if (!r.ok) { toast(res.error || 'Modification refusée', { ico: 'x' }); await resync(); }
    else if (res.rev !== localRev) await resync();
  }).catch(async () => {
    toast('Serveur injoignable, modification annulée', { ico: 'x' });
    await resync();
  });
  return true;
}

// Certaines vues (player, examen) gèrent leur propre rendu : apply() silencieux.
let renderSuspended = false;
export function suspendRender(fn) {
  renderSuspended = true;
  try { return fn(); } finally { renderSuspended = false; }
}

/* ============================== Routeur ============================== */

export function route() {
  const hash = location.hash.slice(2); // enlève '#/'
  const [name, arg] = hash.split('/');
  return { name: name || 'accueil', arg };
}
export function go(path) { location.hash = '#/' + path; }

const VIEWS = {
  accueil: () => renderAccueil,
  jour: () => renderJour,
  module: () => renderModule,
  exo: () => renderExercice,
  exos: () => renderBibliotheque,
  revisions: () => renderRevisions,
  examen: () => renderExamen,
  lab: () => renderLab,
  methodes: () => renderMethodes,
  ressources: () => renderRessources,
  reglages: () => renderReglages,
};

/* ============================== Rendu ============================== */

let appEl = null, sidebarEl = null, mainEl = null;
let renderQueued = false;

export function scheduleRender() {
  if (renderQueued || renderSuspended) return;
  renderQueued = true;
  // setTimeout plutôt que requestAnimationFrame : rAF est suspendu quand la
  // fenêtre est en arrière-plan (le rendu ne se ferait jamais).
  setTimeout(() => { renderQueued = false; render(); }, 0);
}

function applyTheme() {
  const s = state.settings;
  const dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.accent = s.accent || 'bleu';
}

function captureFocus() {
  const el = document.activeElement;
  if (!el || !el.id || !el.hasAttribute('data-keep')) return null;
  return { id: el.id, value: el.value, selStart: el.selectionStart, selEnd: el.selectionEnd };
}
function restoreFocus(snap) {
  if (!snap) return;
  const el = document.getElementById(snap.id);
  if (!el) return;
  el.value = snap.value;
  el.focus();
  try { el.setSelectionRange(snap.selStart, snap.selEnd); } catch {}
}

function render() {
  if (!state) return;
  applyTheme();

  if (!state.onboarded) {
    clear(appEl);
    appEl.style.display = 'block';
    sidebarEl = null;
    renderOnboarding(appEl);
    return;
  }

  if (!sidebarEl || !appEl.contains(sidebarEl)) {
    clear(appEl);
    appEl.style.display = 'flex';
    sidebarEl = h('aside', 'sidebar');
    mainEl = h('main', { id: 'main' });
    appEl.append(sidebarEl, mainEl);
  }

  renderSidebar();
  const snap = captureFocus();
  const r = route();
  const renderView = (VIEWS[r.name] || VIEWS.accueil)();
  clear(mainEl);
  const view = h('div', { class: 'view', 'data-route': r.name });
  renderView(view, r.arg);
  mainEl.append(view);
  mainEl.scrollTop = 0;
  restoreFocus(snap);
}

/* ============================== Sidebar ============================== */

export function avancementJour(n) {
  const jour = JOURS[n - 1];
  let sum = 0;
  for (const m of jour.modules) sum += L.avancementModule(state, m, exosDuModule(m.id));
  return sum / jour.modules.length;
}

function renderSidebar() {
  const r = route();
  const tk = todayK();
  const jr = L.jourRecommande(state, tk);
  const dues = L.cartesDues(state, CARTES, tk).length + L.exosARefaire(state, EXOS_ENTRAINEMENT).length;
  const maitrise = L.maitriseGlobale(state, EXOS_ENTRAINEMENT);

  const navBtn = (path, ico, label, extra) => h('button', {
    class: 'nav-item' + (r.name === path.split('/')[0] && (path !== 'accueil' || r.name === 'accueil') ? ' active' : ''),
    onclick: () => go(path),
  }, icon(ico, 17), label, extra || null);

  clear(sidebarEl).append(
    h('div', 'brand', logo(26), 'SQL7'),
    navBtn('accueil', 'sun', 'Accueil'),
    h('div', 'side-group', 'Le plan'),
    ...JOURS.map((j) => {
      const pct = avancementJour(j.n);
      return h('button', {
        class: 'side-day' + (r.name === 'jour' && Number(r.arg) === j.n ? ' active' : '') + (pct >= 0.999 ? ' done' : ''),
        onclick: () => go('jour/' + j.n),
        title: j.bonus ? 'Bonus entreprise (après le jour 7)' : 'Jour ' + j.n,
      },
        h('span', 'sd-n', pct >= 0.999 ? '✓' : (j.bonus ? '+' : String(j.n))),
        h('span', 'sd-t', j.titre),
        h('span', 'sd-pct', j.n === jr && pct < 0.999 ? '●' : Math.round(pct * 100) + '%'),
      );
    }),
    h('div', 'side-group', 'Travail'),
    navBtn('exos', 'tasks', 'Exercices'),
    navBtn('revisions', 'repeat', 'Révisions', dues > 0 ? h('span', 'nav-count', String(dues)) : null),
    navBtn('lab', 'play', 'Lab SQL'),
    navBtn('examen', 'target', 'Examen final'),
    h('div', 'side-group', 'Savoir'),
    navBtn('methodes', 'spark', 'Méthodes'),
    navBtn('ressources', 'book', 'Ressources'),
    h('div', 'side-foot',
      h('div', 'side-stat', icon('chart', 14), h('span', null, 'Maîtrise · ', h('b', null, Math.round(maitrise * 100) + ' %'))),
      h('button', { class: 'nav-item', onclick: () => go('reglages') }, icon('sliders', 17), 'Réglages'),
    ),
  );
}

/* ============================== Global ============================== */

window.addEventListener('hashchange', scheduleRender);
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) resync(); });
window.addEventListener('focus', () => { if (state) resync(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (state && state.settings.theme === 'auto') scheduleRender();
});

document.addEventListener('keydown', (e) => {
  if (!state || !state.onboarded || isModalOpen()) return;
  const t = e.target;
  const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-8]$/.test(e.key)) go('jour/' + e.key);
  else if (e.key === 'a' || e.key === 'A') go('accueil');
  else if (e.key === 'r' || e.key === 'R') go('revisions');
  else if (e.key === 'l' || e.key === 'L') go('lab');
});

/* ============================== Démarrage ============================== */

async function boot() {
  appEl = document.getElementById('app');
  appEl.hidden = false;
  try {
    await Promise.all([fetchState(), engine.ready()]);
  } catch (e) {
    clear(appEl).append(h('div', 'boot-error',
      h('div', null,
        h('h2', { style: { marginBottom: '8px' } }, 'SQL7 ne répond pas'),
        h('p', { class: 'muted', style: { marginBottom: '16px' } }, 'Le serveur local semble arrêté (ou le moteur SQL n’a pas chargé). Relance puis réessaie.'),
        h('button', { class: 'btn btn-primary', onclick: () => location.reload() }, 'Réessayer'),
      )));
    return;
  }
  render();
}

boot();
