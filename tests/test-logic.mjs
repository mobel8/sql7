// Tests unitaires de public/logic.js (SQL7) — node tests/test-logic.mjs
import assert from 'node:assert/strict';
import {
  defaultState, reduce, jourRecommande, cartesDues, exosARefaire,
  maitriseParNotion, maitriseGlobale, avancementModule, verdict, addDays,
} from '../public/logic.js';

let passed = 0;
function ok(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name); console.error(e); process.exit(1); }
}
function throws(fn) {
  let t = false;
  try { fn(); } catch (e) { t = true; assert.equal(e.badOp, true); }
  assert.ok(t, 'aurait dû lever');
}

const T = '2026-07-10';

ok('onboarding pose nom + plan', () => {
  let s = defaultState();
  s = reduce(s, { type: 'onboard.complete', name: 'Léo', today: T });
  assert.equal(s.onboarded, true);
  assert.equal(s.plan.startDay, T);
  assert.equal(s.rev, 1);
});

ok('jourRecommande borne 1..7', () => {
  const s = reduce(defaultState(), { type: 'onboard.complete', name: 'x', today: T });
  assert.equal(jourRecommande(s, T), 1);
  assert.equal(jourRecommande(s, addDays(T, 3)), 4);
  assert.equal(jourRecommande(s, addDays(T, 40)), 7);
  assert.equal(jourRecommande({ ...s, plan: null }, T), 1);
});

ok('SRS : intervalles 1/2/4/7 et reset sur échec', () => {
  let s = defaultState();
  s = reduce(s, { type: 'quiz.answer', cardId: 'c1', correct: true, today: T });
  assert.equal(s.quiz.c1.due, addDays(T, 1));
  s = reduce(s, { type: 'quiz.answer', cardId: 'c1', correct: true, today: addDays(T, 1) });
  assert.equal(s.quiz.c1.due, addDays(T, 3)); // +2
  s = reduce(s, { type: 'quiz.answer', cardId: 'c1', correct: true, today: addDays(T, 3) });
  assert.equal(s.quiz.c1.due, addDays(T, 7)); // +4
  s = reduce(s, { type: 'quiz.answer', cardId: 'c1', correct: false, today: addDays(T, 7) });
  assert.equal(s.quiz.c1.reps, 0);
  assert.equal(s.quiz.c1.due, addDays(T, 8)); // +1 après échec
  assert.equal(s.quiz.c1.ko, 1);
});

ok('cartesDues filtre et trie par échéance', () => {
  let s = defaultState();
  s = reduce(s, { type: 'quiz.answer', cardId: 'a', correct: true, today: '2026-07-01' }); // due 07-02
  s = reduce(s, { type: 'quiz.answer', cardId: 'b', correct: true, today: '2026-07-05' }); // due 07-06
  s = reduce(s, { type: 'quiz.answer', cardId: 'c', correct: true, today: T });            // due 07-11
  const all = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'jamais-vue' }];
  const dues = cartesDues(s, all, T);
  assert.deepEqual(dues.map((c) => c.id), ['a', 'b']);
});

ok('exo.attempt : réussi colle, échec ne dégrade pas un réussi', () => {
  let s = defaultState();
  s = reduce(s, { type: 'exo.attempt', id: 'e1', ok: false, ts: 1, code: 'SELECT 1' });
  assert.equal(s.exos.e1.statut, 'echoue');
  s = reduce(s, { type: 'exo.attempt', id: 'e1', ok: true, ts: 2 });
  assert.equal(s.exos.e1.statut, 'reussi');
  assert.equal(s.exos.e1.essais, 2);
  s = reduce(s, { type: 'exo.attempt', id: 'e1', ok: false, ts: 3 });
  assert.equal(s.exos.e1.statut, 'reussi'); // un acquis reste acquis
  assert.equal(s.exos.e1.reussiAt, 2);
});

ok('exosARefaire = échoués uniquement', () => {
  let s = defaultState();
  s = reduce(s, { type: 'exo.attempt', id: 'e1', ok: false, ts: 1 });
  s = reduce(s, { type: 'exo.attempt', id: 'e2', ok: true, ts: 1 });
  const list = exosARefaire(s, [{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }]);
  assert.deepEqual(list.map((e) => e.id), ['e1']);
});

ok('maîtrise pondérée par niveau', () => {
  let s = defaultState();
  const exos = [
    { id: 'a', niveau: 2, notions: ['x'] },   // poids 1
    { id: 'b', niveau: 4, notions: ['x'] },   // poids 3
    { id: 'c', niveau: 3, notions: ['y'] },   // poids 2
  ];
  s = reduce(s, { type: 'exo.attempt', id: 'b', ok: true, ts: 1 });
  const par = maitriseParNotion(s, exos);
  assert.equal(par.x.pct, 0.75);   // 3/4
  assert.equal(par.y.pct, 0);
  assert.equal(maitriseGlobale(s, exos), 0.5); // 3/6
});

ok('avancementModule : 30 % leçon + 70 % exos', () => {
  let s = defaultState();
  const m = { id: 'm1' };
  const exos = [{ id: 'a' }, { id: 'b' }];
  assert.equal(avancementModule(s, m, exos), 0);
  s = reduce(s, { type: 'lecon.lue', moduleId: 'm1', ts: 1 });
  assert.equal(avancementModule(s, m, exos), 0.3);
  s = reduce(s, { type: 'exo.attempt', id: 'a', ok: true, ts: 1 });
  assert.equal(avancementModule(s, m, exos), 0.3 + 0.35);
});

ok('verdict senior : examen ≥ 80 % ET maîtrise ≥ 65 %', () => {
  let s = defaultState();
  const exos = [{ id: 'a', niveau: 2, notions: ['x'] }];
  assert.equal(verdict(s, exos).code, 'pas_passe');
  s = reduce(s, { type: 'exam.submit', score: 7, total: 8, parExo: {}, ts: 1, dureeMs: 60000 });
  // maîtrise 0 → pas senior malgré 87 %
  assert.equal(verdict(s, exos).code, 'proche');
  s = reduce(s, { type: 'exo.attempt', id: 'a', ok: true, ts: 1 });
  assert.equal(verdict(s, exos).code, 'senior');
  s = reduce(s, { type: 'exam.submit', score: 4, total: 8, parExo: {}, ts: 1, dureeMs: 60000 });
  assert.equal(verdict(s, exos).code, 'encore');
});

ok('ops invalides rejetées', () => {
  throws(() => reduce(defaultState(), { type: 'nimporte' }));
  throws(() => reduce(defaultState(), { type: 'quiz.answer', cardId: 'x', correct: 'oui', today: T }));
  throws(() => reduce(defaultState(), { type: 'exam.submit', score: 1, total: 0, parExo: {}, ts: 1, dureeMs: 1 }));
});

ok('feynman + lab + settings', () => {
  let s = defaultState();
  s = reduce(s, { type: 'feynman.save', moduleId: 'm1', texte: 'Le HAVING filtre les groupes.', ts: 1 });
  assert.ok(s.feynman.m1);
  s = reduce(s, { type: 'lab.save', code: 'SELECT 1' });
  assert.equal(s.lab.code, 'SELECT 1');
  s = reduce(s, { type: 'settings.update', patch: { theme: 'light', accent: 'cyan' } });
  assert.equal(s.settings.theme, 'light');
  throws(() => reduce(s, { type: 'settings.update', patch: { accent: 'magenta' } }));
});

console.log('\n' + passed + ' tests logique OK');
