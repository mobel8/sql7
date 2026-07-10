// widgets.js — composants partagés : leçon, quiz, badges, tables SQL, schéma, éditeur.
import { h, sv, clear } from './ui.js';
import { icon } from './icons.js';
import { NIVEAUX } from './content/index.js';

/* ============================== Rendu de leçon ============================== */
// Markup maison : ### titre, - puce, ``` bloc code, ! avertissement, > astuce,
// `code` et **gras** en ligne. Construction DOM sûre (textContent).

function inline(text) {
  const frag = document.createDocumentFragment();
  const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) frag.append(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('`')) frag.append(h('code', null, tok.slice(1, -1)));
    else frag.append(h('b', null, tok.slice(2, -2)));
    last = m.index + tok.length;
  }
  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

export function renderLesson(md) {
  const root = h('div', 'lesson');
  const lines = md.split('\n');
  let i = 0, list = null;
  const flushList = () => { if (list) { root.append(list); list = null; } };
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      flushList();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i++;
      root.append(h('pre', null, h('code', null, buf.join('\n'))));
      continue;
    }
    if (line.startsWith('### ')) { flushList(); root.append(h('h3', null, line.slice(4))); }
    else if (line.startsWith('- ')) {
      if (!list) list = h('ul');
      list.append(h('li', null, inline(line.slice(2))));
    }
    else if (line.startsWith('! ')) { flushList(); root.append(h('div', 'callout warn', icon('flame', 15), h('span', null, inline(line.slice(2))))); }
    else if (line.startsWith('> ')) { flushList(); root.append(h('div', 'callout tip', icon('spark', 15), h('span', null, inline(line.slice(2))))); }
    else if (line.trim() === '') { flushList(); }
    else { flushList(); root.append(h('p', null, inline(line))); }
    i++;
  }
  flushList();
  return root;
}

/* ============================== Badges ============================== */

export function badgeNiveau(n) { return h('span', 'badge n' + n, NIVEAUX[n]); }
export function badgesExo(ex) {
  const out = [badgeNiveau(ex.niveau)];
  if (ex.piege) out.push(h('span', 'badge piege', icon('flame', 11), 'Piège'));
  if (ex.combine) out.push(h('span', 'badge boss', 'Boss'));
  if (ex.exam) out.push(h('span', 'badge exam', 'Examen'));
  return out;
}

/* ============================== Anneau de progression ============================== */

export function ring(pct, size = 34, stroke = 3.5) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const el = h('span', { class: 'ring', style: { width: size + 'px', height: size + 'px' } });
  el.append(sv('svg', { width: size, height: size },
    sv('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--surface-3)', 'stroke-width': stroke }),
    sv('circle', {
      cx: size / 2, cy: size / 2, r, fill: 'none',
      stroke: pct >= 1 ? 'var(--hue-vert)' : 'var(--accent)', 'stroke-width': stroke, 'stroke-linecap': 'round',
      'stroke-dasharray': c, 'stroke-dashoffset': c * (1 - Math.min(1, pct)),
    }),
  ));
  el.append(h('span', 'ring-txt', pct >= 1 ? '✓' : Math.round(pct * 100)));
  return el;
}

/* ============================== Table de résultats SQL ============================== */

export function sqlTable({ cols, rows }, maxRows = 100) {
  const shown = rows.slice(0, maxRows);
  const wrap = h('div', 'sql-table-wrap');
  wrap.append(h('table', 'sql-table',
    h('thead', null, h('tr', null, cols.map((c) => h('th', null, String(c))))),
    h('tbody', null, shown.map((r) => h('tr', null, r.map((v) =>
      v === null || v === undefined
        ? h('td', 'null', 'NULL')
        : h('td', null, String(v)))))),
  ));
  const box = h('div');
  box.append(wrap);
  box.append(h('div', 'sql-note',
    rows.length + ' ligne' + (rows.length > 1 ? 's' : '') + (rows.length > maxRows ? ' (' + maxRows + ' affichées)' : '')));
  return box;
}

/* ============================== Explorateur de schéma ============================== */

const schemaCache = {};
export async function schemaBox(engine, dataset) {
  if (!schemaCache[dataset]) {
    const db = await engine.freshDb(dataset);
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0].values.map((v) => v[0]);
    schemaCache[dataset] = tables.map((t) => {
      const info = db.exec('PRAGMA table_info("' + t + '")')[0].values;
      const nb = db.exec('SELECT COUNT(*) FROM "' + t + '"')[0].values[0][0];
      return { table: t, nb, cols: info.map((c) => ({ name: c[1], type: c[2], pk: c[5] > 0 })) };
    });
    db.close();
  }
  const box = h('div', 'schema-box');
  for (const t of schemaCache[dataset]) {
    const colsEl = h('div', { class: 'schema-cols hidden' },
      t.cols.map((c) => h('span', 'schema-col',
        h('b', c.pk ? 'pk' : '', c.name), ' ', h('span', 'muted', (c.type || '').toLowerCase()))));
    const head = h('button', { class: 'schema-head', onclick: () => colsEl.classList.toggle('hidden') },
      icon('chevronR', 13), t.table, h('span', 'muted', t.nb + ' lignes'));
    box.append(h('div', 'schema-table', head, colsEl));
  }
  return box;
}

/* ============================== Éditeur SQL ============================== */

export function sqlEditor({ id, value = '', placeholder = '-- Écris ta requête ici', onRun }) {
  const ta = h('textarea', {
    class: 'editor', id, spellcheck: 'false', placeholder,
    'data-keep': '',
  });
  ta.value = value;
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: en } = ta;
      ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(en);
      ta.selectionStart = ta.selectionEnd = s + 2;
    } else if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      onRun && onRun();
    }
  });
  return ta;
}

/* ============================== Carte de quiz ============================== */
// onAnswer(correct: bool) appelé UNE fois par carte.

export function quizCard(carte, state, onAnswer) {
  const card = h('div', 'quiz-card');
  const head = h('div', 'row');
  if (carte.pre) head.append(h('span', 'badge pre', 'Pré-test'));
  const st = state.quiz[carte.id];
  if (st) head.append(h('span', 'badge', st.ok + ' ✓ · ' + st.ko + ' ✗'));
  if (head.children.length) card.append(head);
  card.append(h('div', 'quiz-q', carte.q));

  if (carte.type === 'qcm') {
    let done = false;
    const choices = h('div', 'quiz-choices');
    carte.choices.forEach((c, i) => {
      const btn = h('button', { class: 'quiz-choice', onclick: () => {
        if (done) return;
        done = true;
        const correct = i === carte.answer;
        choices.querySelectorAll('.quiz-choice').forEach((b, j) => {
          b.disabled = true;
          if (j === carte.answer) b.classList.add('correct');
          else if (j === i && !correct) b.classList.add('wrong');
        });
        card.append(h('div', 'quiz-why', carte.why));
        onAnswer(correct);
      } }, c);
      choices.append(btn);
    });
    card.append(choices);
  } else {
    let revealed = false;
    const zone = h('div');
    const btn = h('button', { class: 'btn btn-ghost btn-sm', onclick: () => {
      if (revealed) return;
      revealed = true;
      btn.remove();
      zone.append(
        h('div', 'quiz-flash-a', carte.a),
        h('div', { class: 'row', style: { marginTop: '10px' } },
          h('button', { class: 'btn btn-primary btn-sm', onclick: (e) => { lockFlash(zone); onAnswer(true); } }, icon('check', 13), 'Je savais'),
          h('button', { class: 'btn btn-ghost btn-sm', onclick: (e) => { lockFlash(zone); onAnswer(false); } }, 'À revoir'),
        ),
      );
    } }, 'Voir la réponse');
    zone.append(btn);
    card.append(zone);
  }
  return card;
}
function lockFlash(zone) {
  zone.querySelectorAll('.btn').forEach((b) => { b.disabled = true; });
}
