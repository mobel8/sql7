// verify-content.mjs — LA preuve que la formation fonctionne :
//   1. chaque solution d'exercice s'exécute et valide son propre check ;
//   2. chaque exercice « select » renvoie un résultat NON VIDE (pédagogie) ;
//   3. chaque piège (starter) ÉCHOUE bien tel quel (sinon ce n'est pas un piège) ;
//   4. chaque exercice « plan » est significatif (contrainte violée sans la solution) ;
//   5. quiz, modules et références sont structurellement sains.
// Exécution : node tests/verify-content.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine } from '../public/engine.js';
import { JOURS, MODULES, MODULE_BY_ID, CARTES, EXOS, NOTIONS, NIVEAUX, DATASETS, EXAM_IDS, BOSS_IDS } from '../public/content/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const initSqlJs = require('../public/vendor/sql-wasm.js');

const engine = createEngine({
  initSqlJs,
  locateFile: (f) => path.join(ROOT, 'public', 'vendor', f),
  loadDataset: async (name) => fs.readFileSync(path.join(ROOT, 'public', 'data', name + '.sql'), 'utf8'),
});

let errors = 0, warns = 0, okCount = 0;
const fail = (msg) => { errors++; console.error('  ✗ ' + msg); };
const warn = (msg) => { warns++; console.warn('  ⚠ ' + msg); };
const ok = () => { okCount++; };

/* ============================== structure ============================== */
console.log('— structure du contenu —');

const moduleIds = new Set(MODULES.map((m) => m.id));
const seenExo = new Set();
for (const e of EXOS) {
  if (seenExo.has(e.id)) fail('exercice en double : ' + e.id);
  seenExo.add(e.id);
  if (e.module !== 'boss' && e.module !== 'examen' && !moduleIds.has(e.module)) fail(e.id + ' : module inconnu ' + e.module);
  if (!DATASETS[e.dataset]) fail(e.id + ' : dataset inconnu ' + e.dataset);
  if (!NIVEAUX[e.niveau]) fail(e.id + ' : niveau invalide ' + e.niveau);
  if (!e.notions || !e.notions.length) fail(e.id + ' : aucune notion');
  for (const n of e.notions || []) if (!NOTIONS[n]) fail(e.id + ' : notion inconnue ' + n);
  if (!e.consigne || !e.solution) fail(e.id + ' : consigne ou solution manquante');
  if (!e.exam && (!e.hints || e.hints.length < 1)) fail(e.id + ' : aucun indice (exercice hors examen)');
}

const seenCarte = new Set();
for (const c of CARTES) {
  if (seenCarte.has(c.id)) fail('carte en double : ' + c.id);
  seenCarte.add(c.id);
  if (c.type === 'qcm') {
    if (!Array.isArray(c.choices) || c.choices.length < 3) fail(c.id + ' : QCM avec moins de 3 choix');
    if (typeof c.answer !== 'number' || c.answer < 0 || c.answer >= c.choices.length) fail(c.id + ' : réponse hors bornes');
    if (!c.why) fail(c.id + ' : feedback « why » manquant');
  } else if (c.type === 'flash') {
    if (!c.a) fail(c.id + ' : réponse flash manquante');
  } else fail(c.id + ' : type inconnu ' + c.type);
}

for (const m of MODULES) {
  if (!m.lecon || m.lecon.length < 300) fail(m.id + ' : leçon trop courte');
  if (!m.examen) {
    const cartes = CARTES.filter((c) => c.module === m.id);
    if (cartes.length < 3) fail(m.id + ' : moins de 3 cartes de quiz');
    if (!cartes.some((c) => c.pre)) fail(m.id + ' : aucun pré-test');
    const exos = EXOS.filter((e) => e.module === m.id);
    if (!exos.length) fail(m.id + ' : aucun exercice rattaché');
  }
}
if (EXAM_IDS.length !== 8) fail('examen : ' + EXAM_IDS.length + ' exercices au lieu de 8');
console.log('  structure vérifiée (' + MODULES.length + ' modules, ' + CARTES.length + ' cartes, ' + EXOS.length + ' exercices)' + (errors ? '' : ' ✓'));

/* ============================== exécution ============================== */
console.log('— exécution des solutions (' + EXOS.length + ' exercices, moteur réel) —');
await engine.ready();

for (const e of EXOS) {
  const type = (e.check && e.check.type) || 'select';

  // Type « compare » (jour 8) : pas d'exécution BigQuery/dbt — on prouve la
  // structure (référence + checklist + indices) et que la requête d'ORIGINE
  // (sqliteRef), elle, s'exécute vraiment et renvoie des lignes.
  if (type === 'compare') {
    if (!e.solution || e.solution.length < 40) fail(e.id + ' : référence de comparaison trop courte');
    if (!Array.isArray(e.points) || e.points.length < 3) fail(e.id + ' : checklist « points » insuffisante (min 3)');
    if (e.sqliteRef) {
      const r = await engine.runFree(e.dataset, e.sqliteRef);
      if (!r.ok) { fail(e.id + ' : la requête d’origine (sqliteRef) échoue — ' + r.error); continue; }
      const last = r.resultats[r.resultats.length - 1];
      if (!last || !last.rows.length) { fail(e.id + ' : la requête d’origine renvoie un résultat vide'); continue; }
    }
    ok();
    continue;
  }

  try {
    const res = await engine.runExercise(e, e.solution);
    if (!res.ok) { fail(e.id + ' : la SOLUTION ne valide pas son check — ' + (res.error || res.reason)); continue; }
    if (type === 'select' && (!res.got.rows.length)) {
      fail(e.id + ' : solution correcte mais résultat VIDE (exercice sans feedback visuel)');
      continue;
    }
    ok();
  } catch (err) {
    fail(e.id + ' : exception — ' + err.message);
    continue;
  }

  // Un piège doit piéger : le starter tel quel ne doit PAS valider.
  if (e.piege && e.starter) {
    const res = await engine.runExercise(e, e.starter);
    if (res.ok) fail(e.id + ' : le starter « piégé » passe la validation — le piège est cassé');
    else ok();
  }

  // Un exercice de plan doit être significatif : sans la solution, la contrainte échoue.
  if (type === 'plan' && !e.check.userIsQuery) {
    const res = await engine.runExercise(e, '-- rien');
    if (res.ok) fail(e.id + ' : le check de plan passe SANS créer l’index — exercice sans objet');
    else ok();
  }
}

/* ============================== datasets ============================== */
console.log('— datasets —');
for (const name of Object.keys(DATASETS)) {
  const db = await engine.freshDb(name);
  const tables = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")[0].values.map((v) => v[0]);
  let total = 0;
  for (const t of tables) total += db.exec('SELECT COUNT(*) FROM "' + t + '"')[0].values[0][0];
  db.close();
  if (total < 100) fail(name + ' : dataset trop petit (' + total + ' lignes)');
  console.log('  ' + name + ' : ' + tables.length + ' tables, ' + total + ' lignes');
}

/* ============================== bilan ============================== */
const nbPieges = EXOS.filter((e) => e.piege).length;
const nbBoss = BOSS_IDS.length;
const parNiveau = { 2: 0, 3: 0, 4: 0 };
for (const e of EXOS) parNiveau[e.niveau]++;
console.log('\nContenu : ' + JOURS.length + ' jours, ' + MODULES.length + ' modules, ' + CARTES.length + ' cartes de quiz, '
  + EXOS.length + ' exercices (' + parNiveau[2] + ' inter / ' + parNiveau[3] + ' avancés / ' + parNiveau[4] + ' experts, dont '
  + nbPieges + ' pièges, ' + nbBoss + ' boss, ' + EXAM_IDS.length + ' examen).');
console.log(okCount + ' vérifications d’exécution OK, ' + warns + ' avertissement(s), ' + errors + ' erreur(s).');
if (errors) { console.error('\nÉCHEC : corriger les erreurs ci-dessus.'); process.exit(1); }
console.log('\nTOUT LE CONTENU EST PROUVÉ EXÉCUTABLE ✓');
