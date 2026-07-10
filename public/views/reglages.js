// views/reglages.js — profil, apparence, données, à propos.
import { h, toast, confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { defaultState } from '../logic.js';
import { getState, apply, todayK } from '../app.js';

const ACCENTS = ['bleu', 'violet', 'cyan', 'vert', 'ambre', 'rose'];

export function renderReglages(root) {
  const s = getState();

  root.append(h('div', 'view-head',
    h('h1', null, 'Réglages'),
    h('div', 'sub', 'SQL7, à ta façon')));

  const nameInput = h('input', { class: 'input', value: s.settings.name, maxlength: 40, placeholder: 'Ton prénom' });
  nameInput.addEventListener('blur', () => {
    if (nameInput.value.trim() !== s.settings.name) apply({ type: 'settings.update', patch: { name: nameInput.value } });
  });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameInput.blur(); });

  const themeSeg = seg([['dark', 'Sombre'], ['light', 'Clair'], ['auto', 'Auto']], s.settings.theme,
    (v) => apply({ type: 'settings.update', patch: { theme: v } }));

  const accentRow = h('div', 'swatches');
  for (const a of ACCENTS) {
    accentRow.append(h('button', {
      class: 'swatch' + (s.settings.accent === a ? ' on' : ''),
      style: { '--sw': 'var(--hue-' + (a === 'ambre' ? 'jaune' : a) + ')' },
      'aria-label': 'Accent ' + a,
      onclick: () => apply({ type: 'settings.update', patch: { accent: a } }),
    }));
  }

  root.append(card('Apparence', [
    row('Prénom', 'Pour le bonjour du matin', nameInput),
    row('Thème', 'Sombre, clair, ou selon le système', themeSeg),
    row('Couleur d’accent', 'Boutons, anneaux, progression', accentRow),
  ]));

  /* données */
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0];
    if (!f) return;
    let parsed;
    try { parsed = JSON.parse(await f.text()); }
    catch { toast('Fichier illisible', { ico: 'x' }); return; }
    const okGo = await confirmDialog({
      title: 'Importer cette progression ?',
      text: 'La progression actuelle sera remplacée par « ' + f.name + ' » (copie de sécurité conservée côté serveur).',
      confirmLabel: 'Importer', danger: false,
    });
    if (!okGo) { fileInput.value = ''; return; }
    const r = await fetch('/api/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: parsed }) });
    if (r.ok) location.reload();
    else { toast((await r.json().catch(() => ({}))).error || 'Import refusé', { ico: 'x' }); fileInput.value = ''; }
  });

  root.append(card('Données', [
    row('Exporter', 'Ta progression complète en JSON',
      h('a', { class: 'btn btn-ghost', href: '/api/export', download: '' }, icon('download', 15), 'Exporter')),
    row('Importer', 'Restaurer un export SQL7',
      h('button', { class: 'btn btn-ghost', onclick: () => fileInput.click() }, icon('upload', 15), 'Importer', fileInput)),
    row('Tout remettre à zéro', 'Progression, quiz, examen : retour au jour 1',
      h('button', {
        class: 'btn btn-danger', onclick: async () => {
          const sure = await confirmDialog({
            title: 'Repartir de zéro ?',
            text: 'Toute la progression sera effacée (une sauvegarde quotidienne reste dans data/backups).',
            confirmLabel: 'Tout effacer',
          });
          if (!sure) return;
          const r = await fetch('/api/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: defaultState() }) });
          if (r.ok) location.reload();
        },
      }, icon('trash', 15), 'Effacer')),
  ]));

  const aboutBox = h('div', { class: 'muted', style: { fontSize: '12.5px', lineHeight: 1.7 } }, 'SQL7');
  fetch('/api/ping').then((r) => r.json()).then((p) => {
    aboutBox.textContent = '';
    aboutBox.append(
      'SQL7 v' + p.version, h('br'),
      'Données : ' + p.dataDir, h('br'),
      'Serveur local : http://127.0.0.1:' + p.port + ' · moteur SQLite ' + '3.49 (WASM) · tout reste sur cette machine.');
  }).catch(() => {});
  root.append(card('À propos', [aboutBox]));
}

function card(title, children) {
  return h('div', { class: 'card', style: { marginBottom: '16px' } }, h('div', 'card-title', title), ...children);
}
function row(lbl, desc, ctl) {
  return h('div', 'settings-row',
    h('div', null, h('div', 'lbl', lbl), h('div', 'desc', desc)),
    h('div', 'ctl', ctl));
}
function seg(options, value, onPick) {
  const el = h('div', 'seg');
  for (const [val, label] of options) {
    el.append(h('button', { class: val === value ? 'on' : '', onclick: () => onPick(val) }, label));
  }
  return el;
}
