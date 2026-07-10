// content/index.js — agrégateur : tout le contenu de la formation en un import.
import { JOUR1 } from './jour1.js';
import { JOUR2 } from './jour2.js';
import { JOUR3 } from './jour3.js';
import { JOUR4 } from './jour4.js';
import { JOUR5 } from './jour5.js';
import { JOUR6 } from './jour6.js';
import { JOUR7 } from './jour7.js';
import { JOUR8 } from './jour8.js';
import { EXOS_J1 } from './exos-j1.js';
import { EXOS_J2 } from './exos-j2.js';
import { EXOS_J3 } from './exos-j3.js';
import { EXOS_J4 } from './exos-j4.js';
import { EXOS_J5 } from './exos-j5.js';
import { EXOS_J6 } from './exos-j6.js';
import { EXOS_J7 } from './exos-j7.js';
import { EXOS_J8 } from './exos-j8.js';
import { EXOS_BOSS, EXOS_EXAM } from './exos-boss.js';
import { METHODES } from './methodes.js';
import { RESSOURCES } from './ressources.js';

export const JOURS = [JOUR1, JOUR2, JOUR3, JOUR4, JOUR5, JOUR6, JOUR7, JOUR8];

export const MODULES = JOURS.flatMap((j) => j.modules.map((m) => ({ ...m, jour: j.n })));
export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));

export const CARTES = MODULES.flatMap((m) => (m.quiz || []).map((q) => ({ ...q, module: m.id, jour: m.jour })));
export const CARTE_BY_ID = Object.fromEntries(CARTES.map((c) => [c.id, c]));

const EXOS_PAR_JOUR = [EXOS_J1, EXOS_J2, EXOS_J3, EXOS_J4, EXOS_J5, EXOS_J6, EXOS_J7, EXOS_J8];
export const EXOS = [
  ...EXOS_PAR_JOUR.flatMap((list, i) => list.map((e) => ({ ...e, jour: i + 1 }))),
  ...EXOS_BOSS.map((e) => ({ ...e, jour: 0 })),   // boss : transverses
  ...EXOS_EXAM.map((e) => ({ ...e, jour: 7 })),
];
export const EXO_BY_ID = Object.fromEntries(EXOS.map((e) => [e.id, e]));
export const EXOS_ENTRAINEMENT = EXOS.filter((e) => !e.exam);
export const EXAM_IDS = EXOS_EXAM.map((e) => e.id);
export const BOSS_IDS = EXOS_BOSS.map((e) => e.id);

export const exosDuModule = (moduleId) => EXOS.filter((e) => e.module === moduleId);
export const exosDuJour = (n) => EXOS.filter((e) => e.jour === n && !e.exam && e.module !== 'boss');

// Boss recommandés par jour (interleaving : combine les notions vues jusque-là)
export const BOSS_DU_JOUR = { 2: ['b-10'], 3: ['b-08'], 4: ['b-01', 'b-07'], 5: ['b-02', 'b-04'], 6: ['b-03', 'b-06'], 7: ['b-05', 'b-09'] };

export const NOTIONS = {
  'agregations': 'Agrégations', 'having': 'HAVING', 'filter-case': 'Agrégats conditionnels',
  'null': 'Logique NULL', 'case': 'CASE', 'dates': 'Dates', 'texte': 'Texte',
  'inner-left': 'INNER / LEFT', 'on-vs-where': 'ON vs WHERE', 'right-full': 'FULL / CROSS',
  'self-join': 'Self join', 'anti-semi': 'Semi / anti-jointures', 'fan-out': 'Fan-out',
  'sous-requetes': 'Sous-requêtes', 'cte': 'CTE', 'cte-recursive': 'CTE récursives', 'division': 'Division relationnelle',
  'fenetres-rang': 'Fenêtres : rangs', 'lag-lead': 'LAG / LEAD', 'frames-cumuls': 'Frames & cumuls', 'gaps-islands': 'Gaps & islands',
  'ddl': 'DDL & contraintes', 'transactions': 'Transactions', 'upsert-dml': 'UPSERT & DML', 'vues-index': 'Vues',
  'plans': 'Plans d’exécution', 'index': 'Index', 'sargabilite': 'Sargabilité', 'patterns-acces': 'Patterns d’accès',
  'analytique': 'Analytique produit', 'pivot': 'Pivot', 'json': 'JSON',
  'bigquery': 'BigQuery', 'dbt': 'dbt',
};

export const NIVEAUX = { 2: 'Intermédiaire', 3: 'Avancé', 4: 'Expert' };
export const DATASETS = {
  boutique: { nom: 'boutique', desc: 'E-commerce : clients, commandes, lignes, paiements, produits, catégories, avis' },
  entreprise: { nom: 'entreprise', desc: 'RH : employés (hiérarchie manager), départements, salaires (historique), projets, affectations' },
  saas: { nom: 'saas', desc: 'SaaS : utilisateurs, abonnements (MRR), sessions, événements, factures' },
};

export { METHODES, RESSOURCES };
