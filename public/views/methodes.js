// views/methodes.js — les méthodes d'apprentissage : la science + où SQL7 l'applique.
import { h } from '../ui.js';
import { icon } from '../icons.js';
import { METHODES } from '../content/index.js';

export function renderMethodes(root) {
  root.append(h('div', 'view-head',
    h('h1', null, 'Méthodes d’apprentissage'),
    h('div', 'sub', 'La synthèse des techniques à plus forte rétention — et comment cette app te les APPLIQUE, pas juste te les raconte'),
  ));

  for (const m of METHODES) {
    root.append(h('div', { class: 'card', style: { marginBottom: '14px' } },
      h('div', 'card-title', icon('spark', 15), m.nom),
      h('p', { style: { fontSize: '13.5px', lineHeight: 1.65, marginBottom: '10px' } }, m.resume),
      h('div', { class: 'callout tip', style: { margin: 0 } }, icon('check', 15),
        h('span', null, h('b', null, 'Dans SQL7 : '), m.application)),
    ));
  }

  root.append(h('div', 'chart-note',
    'Références : Roediger & Karpicke 2006 (testing effect) · Dunlosky et al. 2013 (revue des techniques) · Cepeda et al. 2006 (espacement) · Rohrer & Taylor 2007 (interleaving) · Kornell, Hays & Bjork 2009 (pretesting) · Chi et al. 1994 (auto-explication) · Ericsson (pratique délibérée).'));
}
