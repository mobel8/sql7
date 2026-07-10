// views/revisions.js — répétition espacée : cartes dues + exercices ratés (interleaving).
import { h, plur } from '../ui.js';
import { icon } from '../icons.js';
import * as L from '../logic.js';
import { getState, apply, todayK, go, suspendRender } from '../app.js';
import { CARTES, EXOS_ENTRAINEMENT, MODULE_BY_ID } from '../content/index.js';
import { quizCard, badgesExo } from '../widgets.js';

export function renderRevisions(root) {
  const s = getState();
  const tk = todayK();
  const dues = L.cartesDues(s, CARTES, tk);
  const exos = L.exosARefaire(s, EXOS_ENTRAINEMENT);

  root.append(h('div', 'view-head',
    h('h1', null, 'Révisions'),
    h('div', 'sub', 'La répétition espacée en action : ce qui arrive à échéance aujourd’hui, mélangé (interleaving)'),
  ));

  if (!dues.length && !exos.length) {
    root.append(h('div', 'card',
      h('div', 'empty',
        h('div', 'empty-ico', icon('check', 20)),
        h('h4', null, 'Rien à réviser pour l’instant'),
        h('p', null, 'Les cartes reviennent à J+1, J+2, J+4 puis J+7 après chaque bonne réponse. Continue le plan !'))));
    return;
  }

  root.append(h('div', { class: 'kpi-row', style: { marginBottom: '16px' } },
    h('span', 'kpi', h('b', null, String(dues.length)), ' cartes dues'),
    h('span', 'kpi', h('b', null, String(exos.length)), ' exercices à retenter'),
  ));

  /* ---------- cartes dues (mélange des modules = interleaving) ---------- */
  if (dues.length) {
    const box = h('div', { class: 'card', style: { marginBottom: '16px' } });
    box.append(h('div', 'card-title', icon('repeat', 15), 'Cartes à échéance', h('span', 'spacer'),
      h('span', 'card-sub', 'réponds avant de dérouler')));
    const stack = h('div', 'stack');
    for (const c of dues.slice(0, 20)) {
      const m = MODULE_BY_ID[c.module];
      const wrap = h('div');
      wrap.append(h('div', { class: 'muted', style: { fontSize: '11.5px', marginBottom: '5px', fontWeight: 600 } },
        'J' + c.jour + ' · ' + (m ? m.titre : '')));
      wrap.append(quizCard(c, s, (correct) => {
        suspendRender(() => apply({ type: 'quiz.answer', cardId: c.id, correct, today: tk }));
      }));
      stack.append(wrap);
    }
    if (dues.length > 20) stack.append(h('div', 'chart-note', dues.length - 20 + ' autres cartes attendront ta prochaine session.'));
    box.append(stack);
    root.append(box);
  }

  /* ---------- exercices ratés ---------- */
  if (exos.length) {
    const box = h('div', 'card');
    box.append(h('div', 'card-title', icon('flame', 15), 'À retenter', h('span', 'spacer'),
      h('span', 'card-sub', 'un exercice raté puis réussi vaut double en mémoire')));
    for (const e of exos) {
      box.append(h('button', { class: 'exo-row', onclick: () => go('exo/' + e.id) },
        h('span', 'exo-status ko', icon('x', 12)),
        h('span', 'e-title', 'J' + e.jour + ' · ' + e.titre),
        h('span', 'e-badges', badgesExo(e)),
      ));
    }
    root.append(box);
  }
}
