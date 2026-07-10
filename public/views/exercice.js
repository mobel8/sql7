// views/exercice.js — le player d'exercice : énoncé ticket, schéma, éditeur,
// validation par exécution réelle, indices progressifs, solution gardée.
import { h, clear, toast, burst, confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { getState, apply, go, engine, suspendRender } from '../app.js';
import { EXO_BY_ID, MODULE_BY_ID, exosDuModule, BOSS_IDS, DATASETS, JOURS } from '../content/index.js';
import { badgesExo, sqlTable, schemaBox, sqlEditor } from '../widgets.js';

export function renderExercice(root, exoId) {
  const ex = EXO_BY_ID[exoId];
  if (!ex) { go('accueil'); return; }
  const s = getState();
  const st = s.exos[ex.id];

  /* ---------- fil d'Ariane + entête ---------- */
  const parent = ex.module === 'boss' ? null : MODULE_BY_ID[ex.module];
  root.append(h('div', 'view-head-row',
    h('div', 'view-head',
      h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 600, marginBottom: '3px' } },
        parent
          ? h('a', { href: '#/module/' + parent.id, style: { color: 'var(--text-3)' } }, 'Jour ' + parent.jour + ' · ' + parent.titre)
          : (ex.exam ? h('a', { href: '#/examen', style: { color: 'var(--text-3)' } }, 'Examen final') : h('span', null, 'Boss combiné'))),
      h('h1', { style: { fontSize: '19px' } }, ex.titre),
      h('div', { class: 'chip-row', style: { marginTop: '8px' } },
        badgesExo(ex),
        h('span', 'badge ds', icon('book', 11), 'base ' + ex.dataset))),
  ));

  /* ---------- énoncé ---------- */
  root.append(h('div', 'ticket', ex.contexte));
  root.append(h('div', 'consigne', ex.consigne));

  /* ---------- schéma ---------- */
  const schemaWrap = h('div', { class: 'hidden', style: { marginBottom: '14px' } });
  const schemaBtn = h('button', {
    class: 'btn btn-ghost btn-sm', onclick: async () => {
      if (schemaWrap.classList.contains('hidden')) {
        if (!schemaWrap.children.length) schemaWrap.append(await schemaBox(engine, ex.dataset));
        schemaWrap.classList.remove('hidden');
        schemaBtn.textContent = 'Masquer le schéma';
      } else {
        schemaWrap.classList.add('hidden');
        schemaBtn.textContent = '';
        schemaBtn.append(icon('table', 14), 'Voir le schéma (' + DATASETS[ex.dataset].nom + ')');
      }
    },
  }, icon('table', 14), 'Voir le schéma (' + DATASETS[ex.dataset].nom + ')');
  root.append(h('div', { style: { marginBottom: '4px' } }, schemaBtn), schemaWrap);

  /* ---------- éditeur ---------- */
  const initial = (st && st.code) || ex.starter || '';
  const resZone = h('div');
  let running = false;

  const runBtn = h('button', { class: 'btn btn-primary', onclick: run }, icon('play', 15), 'Exécuter');
  const editor = sqlEditor({ id: 'exo-editor', value: initial, onRun: run });

  async function run() {
    if (running) return;
    running = true;
    runBtn.disabled = true;
    const code = editor.value.trim();
    if (!code) { running = false; runBtn.disabled = false; editor.focus(); return; }
    let res;
    try { res = await engine.runExercise(ex, code); }
    catch (err) { res = { ok: false, error: err.message }; }
    clear(resZone);

    if (res.error) {
      resZone.append(h('div', 'res-box res-err', icon('x', 15),
        h('div', null, 'Erreur SQL', h('div', 'res-detail', res.error))));
    } else if (res.ok) {
      const dejaReussi = st && st.statut === 'reussi';
      resZone.append(h('div', 'res-box res-ok', icon('check', 15),
        h('div', null, dejaReussi ? 'Correct (déjà validé)' : 'Correct — exercice validé !',
          res.plan ? h('div', 'res-detail', 'Plan : ' + res.plan) : null)));
      if (res.got && res.got.cols.length) resZone.append(sqlTable(res.got));
      burst(runBtn, 'var(--hue-vert)');
    } else {
      resZone.append(h('div', 'res-box res-warn', icon('flame', 15),
        h('div', null, 'Pas encore', h('div', 'res-detail', res.reason || 'Résultat différent de l’attendu.'))));
      if (res.got && res.got.cols.length) resZone.append(sqlTable(res.got));
      if (res.plan) resZone.append(h('div', 'sql-note', 'Plan : ' + res.plan));
    }

    // Enregistre la tentative sans re-render (le player gère son propre état visuel).
    suspendRender(() => apply({ type: 'exo.attempt', id: ex.id, ok: !!res.ok && !res.error, ts: Date.now(), code }));
    running = false;
    runBtn.disabled = false;
  }

  root.append(editor);
  root.append(h('div', 'run-bar',
    runBtn,
    h('button', {
      class: 'btn btn-ghost btn-sm', onclick: () => { editor.value = ex.starter || ''; editor.focus(); },
    }, 'Réinitialiser'),
    h('span', 'run-hint', 'Ctrl+Entrée pour exécuter'),
  ));
  root.append(resZone);

  /* ---------- indices ---------- */
  if (!ex.exam && ex.hints && ex.hints.length) {
    const hintsBox = h('div', 'hints');
    let revealed = 0;
    const revealBtn = h('button', {
      class: 'btn btn-ghost btn-sm', onclick: () => {
        if (revealed < ex.hints.length) {
          hintsBox.insertBefore(h('div', 'hint-reveal', 'Indice ' + (revealed + 1) + ' — ' + ex.hints[revealed]), actionsRow);
          revealed++;
          if (revealed === ex.hints.length) revealBtn.disabled = true;
          revealBtn.textContent = 'Indice suivant (' + revealed + '/' + ex.hints.length + ')';
        }
      },
    }, 'Un indice ? (' + ex.hints.length + ' disponibles)');

    const solBtn = h('button', {
      class: 'btn btn-subtle btn-sm', onclick: async () => {
        const sur = await confirmDialog({
          title: 'Voir la solution ?',
          text: 'Essaie encore un indice d’abord : chercher ancre bien mieux que lire. La solution restera marquée comme consultée.',
          confirmLabel: 'Voir la solution', danger: false,
        });
        if (!sur) return;
        suspendRender(() => apply({ type: 'exo.solutionVue', id: ex.id }));
        solBtn.replaceWith(h('div', { class: 'lesson', style: { maxWidth: 'none' } },
          h('pre', null, h('code', null, ex.solution))));
      },
    }, 'Voir la solution');

    const actionsRow = h('div', 'row', revealBtn, solBtn);
    hintsBox.append(actionsRow);
    root.append(hintsBox);
  }

  /* ---------- navigation exercices ---------- */
  const list = parent ? exosDuModule(parent.id) : (ex.module === 'boss' ? BOSS_IDS.map((id) => EXO_BY_ID[id]) : []);
  const idx = list.findIndex((e) => e.id === ex.id);
  if (idx >= 0) {
    root.append(h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '22px' } },
      idx > 0 ? h('button', { class: 'btn btn-ghost btn-sm', onclick: () => go('exo/' + list[idx - 1].id) }, '← Précédent') : h('span'),
      h('span', { class: 'muted', style: { fontSize: '12px' } }, (idx + 1) + ' / ' + list.length),
      idx < list.length - 1
        ? h('button', { class: 'btn btn-primary btn-sm', onclick: () => go('exo/' + list[idx + 1].id) }, 'Suivant →')
        : (parent ? h('button', { class: 'btn btn-primary btn-sm', onclick: () => go('module/' + parent.id) }, 'Retour au module') : h('span')),
    ));
  }
}
