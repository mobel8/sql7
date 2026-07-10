// views/lab.js — bac à sable : requêtes libres sur les 3 bases (multi-résultats).
import { h, clear, toast } from '../ui.js';
import { icon } from '../icons.js';
import { getState, apply, engine, suspendRender } from '../app.js';
import { DATASETS } from '../content/index.js';
import { sqlTable, schemaBox, sqlEditor } from '../widgets.js';

let dataset = 'boutique';

export function renderLab(root) {
  const s = getState();

  root.append(h('div', 'view-head',
    h('h1', null, 'Lab SQL'),
    h('div', 'sub', 'Requêtes libres sur une base fraîche à chaque exécution — casse tout, rien ne persiste'),
  ));

  /* choix de base */
  const dsRow = h('div', { class: 'chip-row', style: { marginBottom: '12px' } });
  for (const [key, d] of Object.entries(DATASETS)) {
    dsRow.append(h('button', {
      class: 'chip' + (dataset === key ? ' on' : ''),
      title: d.desc,
      onclick: async () => { dataset = key; schemaZone.classList.add('hidden'); clear(schemaZone); refreshChips(); },
    }, key));
  }
  const refreshChips = () => dsRow.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.textContent === dataset));
  root.append(dsRow);
  root.append(h('div', { class: 'muted', style: { fontSize: '12px', marginBottom: '12px' } }, DATASETS[dataset].desc));

  const schemaZone = h('div', { class: 'hidden', style: { marginBottom: '12px' } });
  root.append(h('button', {
    class: 'btn btn-ghost btn-sm', style: { marginBottom: '8px' }, onclick: async () => {
      if (!schemaZone.children.length) schemaZone.append(await schemaBox(engine, dataset));
      schemaZone.classList.toggle('hidden');
    },
  }, icon('table', 14), 'Schéma'), schemaZone);

  const resZone = h('div');
  const editor = sqlEditor({
    id: 'lab-editor',
    value: s.lab.code || 'SELECT nom, prix, stock\nFROM produits\nORDER BY prix DESC\nLIMIT 10;',
    onRun: run,
  });

  async function run() {
    const code = editor.value.trim();
    if (!code) return;
    suspendRender(() => apply({ type: 'lab.save', code }));
    const res = await engine.runFree(dataset, code);
    clear(resZone);
    if (!res.ok) {
      resZone.append(h('div', 'res-box res-err', icon('x', 15), h('div', null, 'Erreur SQL', h('div', 'res-detail', res.error))));
      return;
    }
    if (!res.resultats.length) {
      resZone.append(h('div', 'res-box res-ok', icon('check', 15), h('div', null, 'Exécuté (aucun jeu de résultats — DDL/DML ?) · ' + res.ms + ' ms')));
      return;
    }
    resZone.append(h('div', 'sql-note', res.resultats.length + ' jeu(x) de résultats · ' + res.ms + ' ms'));
    for (const r of res.resultats) resZone.append(sqlTable(r));
  }

  root.append(editor);
  root.append(h('div', 'run-bar',
    h('button', { class: 'btn btn-primary', onclick: run }, icon('play', 15), 'Exécuter'),
    h('span', 'run-hint', 'Ctrl+Entrée · plusieurs instructions possibles, chaque SELECT affiche sa table'),
  ));
  root.append(resZone);
}
