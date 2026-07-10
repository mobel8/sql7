// views/ressources.js — la synthèse des recherches web : où pratiquer/approfondir après SQL7.
import { h } from '../ui.js';
import { icon } from '../icons.js';
import { RESSOURCES } from '../content/index.js';

export function renderRessources(root) {
  root.append(h('div', 'view-head',
    h('h1', null, 'Ressources'),
    h('div', 'sub', 'La synthèse des meilleures ressources SQL du web (vérifiées en juillet 2026), avec quand les utiliser dans ton plan'),
  ));

  for (const cat of RESSOURCES) {
    const card = h('div', { class: 'card', style: { marginBottom: '14px' } });
    card.append(h('div', 'card-title', icon('book', 15), cat.cat));
    for (const r of cat.items) {
      card.append(h('div', { style: { padding: '9px 0', borderBottom: '1px solid var(--border)' } },
        h('div', 'row',
          h('a', { href: r.url, target: '_blank', rel: 'noopener', style: { fontSize: '13.5px', fontWeight: 620 } }, r.nom),
          h('span', 'badge', r.niveau)),
        h('div', { class: 'muted', style: { fontSize: '12.5px', lineHeight: 1.6, marginTop: '3px' } }, r.desc),
      ));
    }
    const last = card.lastChild;
    if (last && last.style) last.style.borderBottom = 'none';
    root.append(card);
  }
}
