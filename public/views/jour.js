// views/jour.js — vue d'un jour : modules, exercices du jour, boss recommandés.
import { h, plur } from '../ui.js';
import { icon } from '../icons.js';
import * as L from '../logic.js';
import { getState, go } from '../app.js';
import { JOURS, exosDuModule, BOSS_DU_JOUR, EXO_BY_ID } from '../content/index.js';
import { ring, badgesExo } from '../widgets.js';

export function renderJour(root, arg) {
  const n = Math.max(1, Math.min(JOURS.length, Number(arg) || 1));
  const jour = JOURS[n - 1];
  const s = getState();

  const totalMin = jour.modules.reduce((t, m) => t + m.minutes, 0);
  const nbExos = jour.modules.reduce((t, m) => t + exosDuModule(m.id).length, 0);

  root.append(h('div', 'view-head-row',
    h('div', 'view-head',
      h('h1', null, 'Jour ' + n + ' · ' + jour.titre),
      h('div', 'sub', jour.pitch)),
    h('div', 'row',
      n > 1 ? h('button', { class: 'btn btn-ghost btn-sm', onclick: () => go('jour/' + (n - 1)) }, '← Jour ' + (n - 1)) : null,
      n < JOURS.length ? h('button', { class: 'btn btn-ghost btn-sm', onclick: () => go('jour/' + (n + 1)) }, 'Jour ' + (n + 1), icon('chevronR', 14)) : null,
    ),
  ));

  root.append(h('div', { class: 'kpi-row', style: { marginBottom: '18px' } },
    h('span', 'kpi', h('b', null, String(jour.modules.length)), ' modules'),
    h('span', 'kpi', h('b', null, '~' + Math.round(totalMin / 60 * 10) / 10 + ' h'), ' de cours'),
    h('span', 'kpi', h('b', null, String(nbExos)), ' exercices'),
    jour.bonus
      ? h('span', 'kpi', h('b', null, 'bonus entreprise'), ' : quiz validés + transpositions auto-évaluées')
      : h('span', 'kpi', 'bootcamp : compte ', h('b', null, '6 à 9 h'), ' avec les exercices'),
  ));

  /* ---------- modules ---------- */
  const card = h('div', 'card');
  card.append(h('div', 'card-title', icon('book', 15), 'Modules'));
  for (const m of jour.modules) {
    const exos = exosDuModule(m.id);
    const pct = L.avancementModule(s, m, exos);
    const done = exos.filter((e) => s.exos[e.id] && s.exos[e.id].statut === 'reussi').length;
    card.append(h('button', { class: 'module-row', onclick: () => go('module/' + m.id) },
      ring(pct, 34, 3.5),
      h('div', null,
        h('div', 'm-title', m.titre),
        h('div', 'm-meta', m.examen
          ? 'L’épreuve finale : 8 exercices, sans aide'
          : '~' + m.minutes + ' min · ' + (s.lecons[m.id] ? 'leçon lue' : 'leçon à lire') + ' · ' + done + '/' + exos.length + ' exercices')),
      h('span', 'm-right', icon('chevronR', 15)),
    ));
  }
  root.append(card);

  /* ---------- boss du jour ---------- */
  const bossIds = BOSS_DU_JOUR[n] || [];
  if (bossIds.length) {
    const boss = h('div', { class: 'card', style: { marginTop: '16px' } });
    boss.append(h('div', 'card-title', icon('flame', 15), 'Boss du jour', h('span', 'spacer'),
      h('span', 'card-sub', 'combine les notions vues jusqu’ici')));
    for (const id of bossIds) {
      const e = EXO_BY_ID[id];
      const st = s.exos[e.id];
      boss.append(h('button', { class: 'exo-row', onclick: () => go('exo/' + e.id) },
        h('span', { class: 'exo-status' + (st ? (st.statut === 'reussi' ? ' ok' : ' ko') : '') },
          icon(st ? (st.statut === 'reussi' ? 'check' : 'x') : 'chevronR', 12)),
        h('span', 'e-title', e.titre),
        h('span', 'e-badges', badgesExo(e)),
      ));
    }
    root.append(boss);
  }

  /* ---------- conseils bootcamp ---------- */
  root.append(h('div', { class: 'chart-note', style: { marginTop: '14px' } },
    'Rythme conseillé : pré-test → leçon → quiz → exercices dans l’ordre (ils montent en difficulté) → boss. Termine par 10 min de Révisions.'));
}
