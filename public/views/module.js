// views/module.js — un module : pré-test → leçon → quiz → exercices → Feynman.
import { h, toast, plur } from '../ui.js';
import { icon } from '../icons.js';
import * as L from '../logic.js';
import { getState, apply, todayK, go, suspendRender } from '../app.js';
import { MODULES, MODULE_BY_ID, CARTES, exosDuModule, NOTIONS, JOURS } from '../content/index.js';
import { renderLesson, quizCard, badgesExo, ring } from '../widgets.js';

export function renderModule(root, moduleId) {
  const m = MODULE_BY_ID[moduleId];
  if (!m) { go('accueil'); return; }
  if (m.examen) { go('examen'); return; }
  const s = getState();
  const tk = todayK();
  const exos = exosDuModule(m.id);
  const cartes = CARTES.filter((c) => c.module === m.id);
  const pretests = cartes.filter((c) => c.pre);
  const quiz = cartes.filter((c) => !c.pre);

  /* ---------- entête ---------- */
  root.append(h('div', 'view-head-row',
    h('div', 'view-head',
      h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 600, marginBottom: '3px' } },
        h('a', { href: '#/jour/' + m.jour, style: { color: 'var(--text-3)' } }, 'Jour ' + m.jour + ' · ' + JOURS[m.jour - 1].titre)),
      h('h1', null, m.titre),
      h('div', { class: 'chip-row', style: { marginTop: '8px' } },
        m.notions.map((n) => h('span', 'chip', NOTIONS[n])),
        h('span', 'chip', '~' + m.minutes + ' min'))),
    ring(L.avancementModule(s, m, exos), 44, 4),
  ));

  /* ---------- pré-test ---------- */
  const preNonVus = pretests.filter((c) => !s.quiz[c.id]);
  if (preNonVus.length) {
    const box = h('div', { class: 'card', style: { marginBottom: '16px' } });
    box.append(h('div', 'card-title', icon('spark', 15), 'Pré-test', h('span', 'spacer'),
      h('span', 'card-sub', 'réponds à l’instinct : se tromper ICI accélère l’apprentissage')));
    const stack = h('div', 'stack');
    for (const c of preNonVus) {
      stack.append(quizCard(c, s, (correct) => {
        suspendRender(() => apply({ type: 'quiz.answer', cardId: c.id, correct, today: tk }));
      }));
    }
    box.append(stack);
    root.append(box);
  }

  /* ---------- leçon ---------- */
  const lu = !!s.lecons[m.id];
  const lessonCard = h('div', { class: 'card', style: { marginBottom: '16px' } });
  lessonCard.append(h('div', 'card-title', icon('book', 15), 'Leçon', h('span', 'spacer'),
    lu ? h('span', 'badge pre', icon('check', 11), 'Lue') : null));
  lessonCard.append(renderLesson(m.lecon));
  if (!lu) {
    lessonCard.append(h('div', { style: { marginTop: '18px' } },
      h('button', {
        class: 'btn btn-primary', onclick: () => {
          apply({ type: 'lecon.lue', moduleId: m.id, ts: Date.now() });
          toast('Leçon validée — place au quiz');
        },
      }, icon('check', 15), 'J’ai lu et compris')));
  }
  root.append(lessonCard);

  /* ---------- quiz ---------- */
  if (quiz.length) {
    const box = h('div', { class: 'card', style: { marginBottom: '16px' } });
    const answered = quiz.filter((c) => s.quiz[c.id]).length;
    box.append(h('div', 'card-title', icon('repeat', 15), 'Quiz de rappel', h('span', 'spacer'),
      h('span', 'card-sub', answered + ' / ' + quiz.length + ' répondues · elles reviendront en révision espacée')));
    const stack = h('div', 'stack');
    for (const c of quiz) {
      stack.append(quizCard(c, s, (correct) => {
        suspendRender(() => apply({ type: 'quiz.answer', cardId: c.id, correct, today: tk }));
      }));
    }
    box.append(stack);
    root.append(box);
  }

  /* ---------- exercices ---------- */
  const exBox = h('div', { class: 'card', style: { marginBottom: '16px' } });
  const done = exos.filter((e) => s.exos[e.id] && s.exos[e.id].statut === 'reussi').length;
  exBox.append(h('div', 'card-title', icon('tasks', 15), 'Exercices', h('span', 'spacer'),
    h('span', 'card-sub', done + ' / ' + exos.length + ' · difficulté croissante')));
  for (const e of exos) {
    const st = s.exos[e.id];
    exBox.append(h('button', { class: 'exo-row', onclick: () => go('exo/' + e.id) },
      h('span', { class: 'exo-status' + (st ? (st.statut === 'reussi' ? ' ok' : ' ko') : '') },
        icon(st ? (st.statut === 'reussi' ? 'check' : 'x') : 'chevronR', 12)),
      h('span', 'e-title', e.titre),
      h('span', 'e-badges', badgesExo(e)),
    ));
  }
  root.append(exBox);

  /* ---------- Feynman ---------- */
  const fey = s.feynman[m.id];
  const feyBox = h('div', { class: 'card', style: { marginBottom: '16px' } });
  feyBox.append(h('div', 'card-title', icon('note', 15), 'Explique-le (Feynman)', h('span', 'spacer'),
    h('span', 'card-sub', 'en 2-3 phrases, comme à un junior')));
  const ta = h('textarea', { class: 'textarea', id: 'feynman-' + m.id, 'data-keep': '', maxlength: 4000, placeholder: 'Ce que je retiens : …' });
  if (fey) ta.value = fey.texte;
  feyBox.append(h('div', 'feynman-box', ta,
    h('div', 'row',
      h('button', {
        class: 'btn btn-ghost btn-sm', onclick: () => {
          const texte = ta.value.trim();
          if (!texte) { ta.focus(); return; }
          apply({ type: 'feynman.save', moduleId: m.id, texte, ts: Date.now() });
          toast('Note enregistrée', { ico: 'note' });
        },
      }, 'Enregistrer'),
    )));
  root.append(feyBox);

  /* ---------- navigation ---------- */
  const idx = MODULES.findIndex((x) => x.id === m.id);
  const prev = idx > 0 ? MODULES[idx - 1] : null;
  const nxt = idx < MODULES.length - 1 ? MODULES[idx + 1] : null;
  root.append(h('div', { class: 'row', style: { justifyContent: 'space-between' } },
    prev && !prev.examen ? h('button', { class: 'btn btn-ghost', onclick: () => go('module/' + prev.id) }, '← ' + prev.titre) : h('span'),
    nxt ? h('button', { class: 'btn btn-primary', onclick: () => go(nxt.examen ? 'examen' : 'module/' + nxt.id) }, (nxt.examen ? 'Examen final' : nxt.titre) + ' →') : h('span'),
  ));
}
