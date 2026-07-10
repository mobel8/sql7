// views/bibliotheque.js — tous les exercices, filtrables (jour, niveau, statut, notion).
import { h } from '../ui.js';
import { icon } from '../icons.js';
import { getState, go, scheduleRender } from '../app.js';
import { EXOS, NOTIONS, NIVEAUX, MODULE_BY_ID } from '../content/index.js';
import { badgesExo } from '../widgets.js';

let fJour = null, fNiveau = null, fStatut = null, fNotion = '';

export function renderBibliotheque(root) {
  const s = getState();

  root.append(h('div', 'view-head',
    h('h1', null, 'Exercices'),
    h('div', 'sub', EXOS.length + ' exercices type entreprise, du niveau intermédiaire à expert'),
  ));

  /* ---------- filtres ---------- */
  const chip = (label, active, onclick) => h('button', { class: 'chip' + (active ? ' on' : ''), onclick }, label);
  const row1 = h('div', { class: 'chip-row', style: { marginBottom: '8px' } });
  row1.append(chip('Tous', fJour === null, () => { fJour = null; scheduleRender(); }));
  for (let n = 1; n <= 7; n++) row1.append(chip('J' + n, fJour === n, () => { fJour = fJour === n ? null : n; scheduleRender(); }));
  row1.append(chip('Boss', fJour === 0, () => { fJour = fJour === 0 ? null : 0; scheduleRender(); }));

  const row2 = h('div', { class: 'chip-row', style: { marginBottom: '8px' } });
  for (const [n, label] of Object.entries(NIVEAUX)) {
    row2.append(chip(label, fNiveau === Number(n), () => { fNiveau = fNiveau === Number(n) ? null : Number(n); scheduleRender(); }));
  }
  row2.append(chip('Pièges', fStatut === 'piege', () => { fStatut = fStatut === 'piege' ? null : 'piege'; scheduleRender(); }));
  row2.append(chip('À faire', fStatut === 'afaire', () => { fStatut = fStatut === 'afaire' ? null : 'afaire'; scheduleRender(); }));
  row2.append(chip('Ratés', fStatut === 'rate', () => { fStatut = fStatut === 'rate' ? null : 'rate'; scheduleRender(); }));
  row2.append(chip('Réussis', fStatut === 'reussi', () => { fStatut = fStatut === 'reussi' ? null : 'reussi'; scheduleRender(); }));

  const notionSel = h('select', { class: 'input', style: { width: '230px', marginBottom: '16px' } },
    h('option', { value: '' }, 'Toutes les notions'),
    Object.entries(NOTIONS).map(([k, v]) => {
      const o = h('option', { value: k }, v);
      if (k === fNotion) o.setAttribute('selected', '');
      return o;
    }));
  notionSel.addEventListener('change', () => { fNotion = notionSel.value; scheduleRender(); });

  root.append(row1, row2, notionSel);

  /* ---------- liste ---------- */
  let list = EXOS.filter((e) => !e.exam);
  if (fJour !== null) list = list.filter((e) => e.jour === fJour);
  if (fNiveau) list = list.filter((e) => e.niveau === fNiveau);
  if (fStatut === 'piege') list = list.filter((e) => e.piege);
  if (fStatut === 'afaire') list = list.filter((e) => !s.exos[e.id] || s.exos[e.id].statut !== 'reussi');
  if (fStatut === 'rate') list = list.filter((e) => s.exos[e.id] && s.exos[e.id].statut === 'echoue');
  if (fStatut === 'reussi') list = list.filter((e) => s.exos[e.id] && s.exos[e.id].statut === 'reussi');
  if (fNotion) list = list.filter((e) => e.notions.includes(fNotion));

  const done = list.filter((e) => s.exos[e.id] && s.exos[e.id].statut === 'reussi').length;
  const card = h('div', 'card');
  card.append(h('div', 'card-title', icon('tasks', 15), list.length + ' exercice' + (list.length > 1 ? 's' : ''),
    h('span', 'spacer'), h('span', 'card-sub', done + ' réussis')));
  if (!list.length) {
    card.append(h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Aucun exercice ne correspond à ces filtres.'));
  }
  for (const e of list) {
    const st = s.exos[e.id];
    const parent = e.module === 'boss' ? null : MODULE_BY_ID[e.module];
    card.append(h('button', { class: 'exo-row', onclick: () => go('exo/' + e.id) },
      h('span', { class: 'exo-status' + (st ? (st.statut === 'reussi' ? ' ok' : ' ko') : '') },
        icon(st ? (st.statut === 'reussi' ? 'check' : 'x') : 'chevronR', 12)),
      h('span', 'e-title', (parent ? 'J' + e.jour + ' · ' : '') + e.titre),
      h('span', 'e-badges', badgesExo(e)),
    ));
  }
  root.append(card);
}
