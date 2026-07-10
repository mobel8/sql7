// views/examen.js — l'épreuve finale : 8 exercices sans aide, chrono, verdict senior.
import { h, clear, toast, confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import * as L from '../logic.js';
import { getState, apply, go, engine, suspendRender } from '../app.js';
import { EXAM_IDS, EXO_BY_ID, EXOS_ENTRAINEMENT, NOTIONS, DATASETS } from '../content/index.js';
import { sqlTable, schemaBox, sqlEditor, badgesExo } from '../widgets.js';

// Session d'examen en mémoire (persistée uniquement au rendu final).
let session = null; // { startTs, idx, answers: {id: {code, ok}} , chronoTimer }

export function renderExamen(root) {
  const s = getState();
  if (session) return renderEpreuve(root);
  if (s.exam) return renderResultat(root, s);
  renderIntro(root, s);
}

/* ============================== intro ============================== */

function renderIntro(root, s) {
  root.append(h('div', 'view-head',
    h('h1', null, 'Examen final'),
    h('div', 'sub', '8 exercices, tout le programme, zéro aide — comme en entretien'),
  ));

  const maitrise = L.maitriseGlobale(s, EXOS_ENTRAINEMENT);
  root.append(h('div', { class: 'card', style: { marginBottom: '16px' } },
    h('div', 'card-title', icon('target', 15), 'Les règles'),
    h('div', { class: 'lesson', style: { maxWidth: 'none' } },
      h('ul', null,
        h('li', null, '8 exercices type entreprise, plusieurs combinent 2-3 notions sans les nommer.'),
        h('li', null, 'Pas d’indices, pas de solution pendant l’épreuve. Le schéma reste disponible (comme au travail).'),
        h('li', null, 'Chaque réponse est validée par exécution réelle au moment où tu la soumets.'),
        h('li', null, 'Chrono indicatif : 2 h (un senior boucle en 60-90 min). Il tourne, mais rien ne se bloque.'),
        h('li', null, 'Seuil senior : 80 % (7/8 arrondi) ET maîtrise globale ≥ 65 % (actuelle : ' + Math.round(maitrise * 100) + ' %).'))),
  ));

  root.append(h('button', {
    class: 'btn btn-primary', style: { height: '40px', fontSize: '14px' }, onclick: () => {
      session = { startTs: Date.now(), idx: 0, answers: {} };
      renderExamen(clearParent(root));
    },
  }, icon('play', 16), 'Lancer l’examen'));
}

/* ============================== épreuve ============================== */

function renderEpreuve(root) {
  const ids = EXAM_IDS;
  const ex = EXO_BY_ID[ids[session.idx]];

  /* barre sticky : chrono + progression */
  const chrono = h('span', 'exam-chrono', '00:00');
  const tick = () => {
    const ms = Date.now() - session.startTs;
    const mn = Math.floor(ms / 60000), sec = Math.floor((ms % 60000) / 1000);
    chrono.textContent = String(mn).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  };
  tick();
  clearInterval(session.chronoTimer);
  session.chronoTimer = setInterval(() => {
    if (!document.body.contains(chrono)) { clearInterval(session.chronoTimer); return; }
    tick();
  }, 1000);

  const dots = h('div', 'exam-dots', ids.map((id, i) => h('span', {
    class: 'exam-dot' + (session.answers[id] ? ' done' : '') + (i === session.idx ? ' cur' : ''),
  })));

  root.append(h('div', 'exam-head',
    h('span', { class: 'badge exam' }, 'Examen'),
    h('b', null, 'Exercice ' + (session.idx + 1) + ' / ' + ids.length),
    dots,
    h('span', 'spacer'),
    chrono,
    h('button', {
      class: 'btn btn-subtle btn-sm', onclick: async () => {
        if (await confirmDialog({ title: 'Abandonner l’examen ?', text: 'La session en cours sera perdue (tu pourras relancer).', confirmLabel: 'Abandonner' })) {
          clearInterval(session.chronoTimer);
          session = null;
          go('accueil');
        }
      },
    }, 'Abandonner'),
  ));

  root.append(h('h2', { style: { fontSize: '17px', fontWeight: 680, marginBottom: '10px' } }, ex.titre));
  root.append(h('div', 'ticket', ex.contexte));
  root.append(h('div', 'consigne', ex.consigne));

  /* schéma autorisé */
  const schemaWrap = h('div', { class: 'hidden', style: { marginBottom: '12px' } });
  root.append(h('button', {
    class: 'btn btn-ghost btn-sm', style: { marginBottom: '6px' }, onclick: async (e) => {
      if (!schemaWrap.children.length) schemaWrap.append(await schemaBox(engine, ex.dataset));
      schemaWrap.classList.toggle('hidden');
    },
  }, icon('table', 14), 'Schéma (' + ex.dataset + ')'), schemaWrap);

  const prev = session.answers[ex.id];
  const resZone = h('div');
  const editor = sqlEditor({ id: 'exam-editor', value: prev ? prev.code : (ex.starter || ''), onRun: valider });

  async function valider() {
    const code = editor.value.trim();
    if (!code) { editor.focus(); return; }
    let res;
    try { res = await engine.runExercise(ex, code); }
    catch (err) { res = { ok: false, error: err.message }; }
    session.answers[ex.id] = { code, ok: !!res.ok && !res.error };
    clear(resZone);
    if (res.error) {
      resZone.append(h('div', 'res-box res-err', icon('x', 15), h('div', null, 'Erreur SQL', h('div', 'res-detail', res.error))));
    } else {
      resZone.append(h('div', 'res-box ' + (res.ok ? 'res-ok' : 'res-warn'), icon(res.ok ? 'check' : 'flame', 15),
        h('div', null, res.ok ? 'Réponse correcte, enregistrée.' : 'Réponse enregistrée — le résultat ne correspond pas encore.',
          !res.ok && res.reason ? h('div', 'res-detail', res.reason) : null)));
      if (res.got && res.got.cols.length) resZone.append(sqlTable(res.got, 30));
    }
    dots.children[session.idx].classList.add('done');
  }

  root.append(editor);
  root.append(h('div', 'run-bar',
    h('button', { class: 'btn btn-primary', onclick: valider }, icon('play', 15), 'Valider ma réponse'),
    h('span', 'run-hint', 'Ctrl+Entrée · tu peux revenir sur chaque exercice avant de rendre'),
  ));
  root.append(resZone);

  /* navigation */
  root.append(h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '22px' } },
    session.idx > 0
      ? h('button', { class: 'btn btn-ghost btn-sm', onclick: () => { session.idx--; rerender(root); } }, '← Précédent')
      : h('span'),
    session.idx < ids.length - 1
      ? h('button', { class: 'btn btn-ghost btn-sm', onclick: () => { session.idx++; rerender(root); } }, 'Suivant →')
      : h('button', {
        class: 'btn btn-primary', onclick: async () => {
          const manquants = ids.filter((id) => !session.answers[id]).length;
          const sur = await confirmDialog({
            title: 'Rendre la copie ?',
            text: manquants ? manquants + ' exercice(s) sans réponse compteront comme faux.' : 'Toutes les réponses sont enregistrées.',
            confirmLabel: 'Rendre', danger: false,
          });
          if (!sur) return;
          const parExo = {};
          let score = 0;
          for (const id of ids) {
            const ok = !!(session.answers[id] && session.answers[id].ok);
            parExo[id] = ok;
            if (ok) score++;
          }
          const dureeMs = Date.now() - session.startTs;
          clearInterval(session.chronoTimer);
          session = null;
          apply({ type: 'exam.submit', score, total: ids.length, parExo, ts: Date.now(), dureeMs });
          toast('Examen rendu');
        },
      }, icon('check', 15), 'Rendre la copie'),
  ));
}

function rerender(root) {
  const parent = clearParent(root);
  renderExamen(parent);
}
function clearParent(root) {
  clear(root);
  return root;
}

/* ============================== résultat ============================== */

function renderResultat(root, s) {
  const v = L.verdict(s, EXOS_ENTRAINEMENT);
  const pct = Math.round(100 * s.exam.score / s.exam.total);

  root.append(h('div', 'view-head', h('h1', null, 'Résultat de l’examen')));

  root.append(h('div', { class: 'card verdict-card verdict-' + (v.code === 'senior' ? 'senior' : v.code === 'proche' ? 'proche' : 'encore'), style: { marginBottom: '16px' } },
    h('div', 'v-score', s.exam.score + '/' + s.exam.total),
    h('div', 'v-label', v.label),
    h('div', { class: 'muted', style: { fontSize: '12.5px' } },
      pct + ' % · ' + L.fmtDuration(s.exam.dureeMs) + ' · maîtrise globale ' + Math.round(L.maitriseGlobale(s, EXOS_ENTRAINEMENT) * 100) + ' %'),
    v.code === 'senior'
      ? h('div', { class: 'all-done', style: { marginTop: '6px' } }, icon('spark', 15), 'Objectif atteint : profil senior validé par l’épreuve.')
      : h('div', { class: 'muted', style: { fontSize: '13px', maxWidth: '52ch' } },
        'Refais les exercices ratés (Révisions), consolide les notions faibles de ta carte de maîtrise, puis retente.'),
  ));

  /* détail par exercice */
  const det = h('div', { class: 'card', style: { marginBottom: '16px' } });
  det.append(h('div', 'card-title', icon('tasks', 15), 'Détail', h('span', 'spacer'),
    h('span', 'card-sub', 'les solutions sont maintenant consultables')));
  for (const id of EXAM_IDS) {
    const ex = EXO_BY_ID[id];
    const ok = s.exam.parExo[id];
    det.append(h('button', { class: 'exo-row', onclick: () => go('exo/' + id) },
      h('span', { class: 'exo-status ' + (ok ? 'ok' : 'ko') }, icon(ok ? 'check' : 'x', 12)),
      h('span', 'e-title', ex.titre),
      h('span', 'e-badges', ex.notions.slice(0, 2).map((n) => h('span', 'badge', NOTIONS[n]))),
    ));
  }
  root.append(det);

  root.append(h('div', 'row',
    h('button', {
      class: 'btn btn-ghost', onclick: async () => {
        if (await confirmDialog({ title: 'Repasser l’examen ?', text: 'Le résultat actuel sera remplacé par le nouveau.', confirmLabel: 'Repasser', danger: false })) {
          apply({ type: 'exam.reset' });
          session = { startTs: Date.now(), idx: 0, answers: {} };
          go('examen');
        }
      },
    }, icon('restore', 15), 'Repasser l’examen'),
    h('button', { class: 'btn btn-subtle', onclick: () => go('accueil') }, 'Retour à l’accueil'),
  ));
}
