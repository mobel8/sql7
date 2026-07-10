// views/accueil.js — tableau de bord : reprendre, plan 7 jours, révisions, maîtrise, examen.
import { h } from '../ui.js';
import { icon } from '../icons.js';
import * as L from '../logic.js';
import { getState, apply, todayK, go, avancementJour } from '../app.js';
import { JOURS, CARTES, EXOS_ENTRAINEMENT, EXOS, NOTIONS, exosDuModule } from '../content/index.js';
import { ring } from '../widgets.js';

export function renderAccueil(root) {
  const s = getState();
  const tk = todayK();
  const jr = L.jourRecommande(s, tk);

  /* ---------- entête ---------- */
  const hello = new Date().getHours() < 12 ? 'Bonjour' : new Date().getHours() < 18 ? 'Bon après-midi' : 'Bonsoir';
  root.append(h('div', 'view-head',
    h('h1', null, hello + (s.settings.name ? ', ' + s.settings.name : '')),
    h('div', 'sub', 'Jour recommandé : ' + jr + '/7 · mode bootcamp, chaque exercice validé par exécution réelle'),
  ));

  /* ---------- reprendre ---------- */
  const next = prochainModule(s);
  if (next) {
    const { jour, module: m } = next;
    root.append(h('button', { class: 'cta-card', style: { width: '100%', textAlign: 'left', cursor: 'pointer' }, onclick: () => go('module/' + m.id) },
      h('div', { style: { flex: 1 } },
        h('div', 'cta-eyebrow', 'Continuer'),
        h('h2', null, 'Jour ' + jour.n + ' · ' + m.titre),
        h('div', 'cta-sub', jour.titre + ' — ~' + m.minutes + ' min · ' + exosDuModule(m.id).length + ' exercices')),
      ring(L.avancementModule(s, m, exosDuModule(m.id)), 46, 4),
      icon('chevronR', 20),
    ));
  } else {
    root.append(h('div', { class: 'cta-card' },
      h('div', { style: { flex: 1 } },
        h('div', 'cta-eyebrow', 'Programme bouclé'),
        h('h2', null, s.exam ? 'Tout est terminé' : 'Direction l’examen final'),
        h('div', 'cta-sub', s.exam ? 'Tu peux repasser l’examen ou refaire les boss pour le plaisir.' : 'Les 7 jours sont finis : prouve ton niveau.')),
      h('button', { class: 'btn btn-primary', onclick: () => go('examen') }, 'Examen'),
    ));
  }

  /* ---------- stats ---------- */
  const exosReussis = EXOS_ENTRAINEMENT.filter((e) => s.exos[e.id] && s.exos[e.id].statut === 'reussi').length;
  const maitrise = L.maitriseGlobale(s, EXOS_ENTRAINEMENT);
  const dues = L.cartesDues(s, CARTES, tk).length;
  const aRefaire = L.exosARefaire(s, EXOS_ENTRAINEMENT).length;
  root.append(h('div', { class: 'kpi-row', style: { marginBottom: '20px' } },
    h('span', 'kpi', h('b', null, exosReussis + ' / ' + EXOS_ENTRAINEMENT.length), ' exercices réussis'),
    h('span', 'kpi', h('b', null, Math.round(maitrise * 100) + ' %'), ' de maîtrise globale'),
    h('span', 'kpi', h('b', null, String(dues)), ' cartes à réviser'),
    aRefaire ? h('span', 'kpi', h('b', null, String(aRefaire)), ' exercices à refaire') : null,
  ));

  /* ---------- plan 7 jours ---------- */
  root.append(h('div', { class: 'card-title', style: { marginTop: '4px' } }, icon('calendar', 15), 'Le plan'));
  const grid = h('div', { class: 'day-grid', style: { marginBottom: '20px' } });
  for (const j of JOURS) {
    const pct = avancementJour(j.n);
    grid.append(h('button', {
      class: 'day-card' + (j.n === jr ? ' current' : ''),
      onclick: () => go('jour/' + j.n),
    },
      h('div', 'dc-top', ring(pct, 32, 3.5), h('span', 'dc-n', 'Jour ' + j.n)),
      h('h3', null, j.titre),
      h('div', 'dc-pitch', j.pitch),
    ));
  }
  root.append(grid);

  /* ---------- deux colonnes : révisions + maîtrise ---------- */
  const left = h('div', 'card');
  left.append(h('div', 'card-title', icon('repeat', 15), 'Révisions du jour', h('span', 'spacer'),
    h('button', { class: 'btn btn-subtle btn-sm', onclick: () => go('revisions') }, 'Ouvrir')));
  left.append(h('p', { class: 'muted', style: { fontSize: '13px', lineHeight: 1.6 } },
    dues || aRefaire
      ? dues + ' carte(s) arrivée(s) à échéance' + (aRefaire ? ' et ' + aRefaire + ' exercice(s) raté(s) à retenter.' : '.') + ' 10 minutes bien investies : c’est la répétition espacée qui verrouille les jours précédents.'
      : 'Rien à réviser pour l’instant : les échéances tomberont au fil des jours (intervalles 1, 2, 4, 7 jours).'));

  const right = h('div', 'card');
  right.append(h('div', 'card-title', icon('chart', 15), 'Carte de maîtrise', h('span', 'spacer'), h('span', 'card-sub', 'pondérée par difficulté')));
  const par = L.maitriseParNotion(s, EXOS_ENTRAINEMENT);
  const rows = Object.entries(par).sort((a, b) => a[1].pct - b[1].pct).slice(0, 6);
  if (exosReussis === 0) {
    right.append(h('p', { class: 'muted', style: { fontSize: '13px' } }, 'Ta carte se remplira à chaque exercice validé. Les notions les plus faibles remonteront ici.'));
  } else {
    for (const [notion, m] of rows) {
      right.append(h('div', 'mastery-row',
        h('span', 'm-name', NOTIONS[notion]),
        h('div', 'pbar' + (m.pct >= 1 ? ' done' : ''), h('i', { style: { width: Math.round(m.pct * 100) + '%' } })),
        h('span', 'm-pct', Math.round(m.pct * 100) + ' %')));
    }
  }
  root.append(h('div', 'grid-2', left, right));

  /* ---------- examen ---------- */
  const v = L.verdict(s, EXOS_ENTRAINEMENT);
  const exam = h('div', { class: 'card', style: { marginTop: '16px' } });
  exam.append(h('div', 'card-title', icon('target', 15), 'Objectif : niveau senior', h('span', 'spacer'),
    h('button', { class: 'btn ' + (s.exam ? 'btn-ghost' : 'btn-primary') + ' btn-sm', onclick: () => go('examen') }, s.exam ? 'Revoir' : 'Passer l’examen')));
  exam.append(h('p', { class: 'muted', style: { fontSize: '13px', lineHeight: 1.6 } },
    s.exam
      ? 'Dernier passage : ' + s.exam.score + '/' + s.exam.total + ' — ' + v.label + '.'
      : 'L’examen final : 8 exercices tirés de tout le programme, sans indice ni solution. Seuil senior : 80 % (+ maîtrise globale ≥ 65 %).'));
  root.append(exam);
}

export function prochainModule(s) {
  for (const jour of JOURS) {
    for (const m of jour.modules) {
      if (m.examen) continue;
      if (L.avancementModule(s, m, exosDuModule(m.id)) < 0.999) return { jour, module: m };
    }
  }
  return null;
}
