// views/onboarding.js — premier lancement : prénom + départ du bootcamp.
import { h } from '../ui.js';
import { logo } from '../icons.js';
import { apply, todayK } from '../app.js';
import { JOURS, EXOS, CARTES } from '../content/index.js';

export function renderOnboarding(root) {
  const nameInput = h('input', { class: 'input', placeholder: 'Ton prénom', maxlength: 40, style: { height: '40px' } });
  const start = () => {
    apply({ type: 'onboard.complete', name: nameInput.value.trim(), today: todayK() });
  };
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); });

  const nbExos = EXOS.filter((e) => !e.exam).length;

  root.append(h('div', 'onboard',
    h('div', { class: 'onboard-card', style: { maxWidth: '520px' } },
      h('div', null,
        h('span', 'logo', logo(56)),
        h('h1', { style: { marginTop: '14px' } }, 'SQL7'),
        h('p', 'lead', '7 jours de bootcamp intensif : d’intermédiaire à niveau senior, prouvé par un examen final.')),
      h('div', { class: 'onboard-form', style: { gap: '16px' } },
        h('div', 'chip-row',
          h('span', 'chip', '7 jours + bonus entreprise'),
          h('span', 'chip', JOURS.reduce((n, j) => n + j.modules.length, 0) + ' modules'),
          h('span', 'chip', nbExos + ' exercices réels'),
          h('span', 'chip', CARTES.length + ' cartes de rappel'),
          h('span', 'chip', 'examen final')),
        h('p', { class: 'muted', style: { fontSize: '12.5px', lineHeight: 1.6 } },
          'Tout s’exécute dans un vrai moteur SQL, en local. Chaque réponse est validée par exécution, ',
          'les notions ratées reviennent en révision, et l’examen final tranche : senior ou pas encore.'),
        h('label', 'field', 'Comment tu t’appelles ?', nameInput),
        h('button', { class: 'btn btn-primary', style: { height: '40px', fontSize: '14px' }, onclick: start }, 'Démarrer le jour 1'),
      ),
    ),
  ));
}
