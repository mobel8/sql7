// Exercices du jour 5 — DDL, transactions, UPSERT, vues. Types script/plan inclus.
export const EXOS_J5 = [
  {
    id: 'e-j5-01', module: 'j5m1', niveau: 3, notions: ['ddl'], dataset: 'boutique',
    titre: 'La table avoirs, blindée',
    contexte: 'Compta : « il nous faut une table d’avoirs (remboursements partiels) impossible à corrompre. »',
    consigne: 'Crée la table avoirs : id INTEGER clé primaire, commande_id INTEGER NOT NULL référenceant commandes(id), montant REAL NOT NULL strictement positif (CHECK), motif TEXT, date_avoir TEXT NOT NULL. Puis insère deux avoirs : (1, 3, 25.5, \'geste commercial\', \'2026-06-01\') et (2, 7, 12.0, NULL, \'2026-06-02\').',
    hints: [
      'CREATE TABLE avoirs (…, montant REAL NOT NULL CHECK (montant > 0), commande_id INTEGER NOT NULL REFERENCES commandes(id), …).',
      'Puis un INSERT multi-lignes avec les deux tuples donnés.',
    ],
    solution: `CREATE TABLE avoirs (
  id INTEGER PRIMARY KEY,
  commande_id INTEGER NOT NULL REFERENCES commandes(id),
  montant REAL NOT NULL CHECK (montant > 0),
  motif TEXT,
  date_avoir TEXT NOT NULL
);
INSERT INTO avoirs (id, commande_id, montant, motif, date_avoir) VALUES
(1, 3, 25.5, 'geste commercial', '2026-06-01'),
(2, 7, 12.0, NULL, '2026-06-02');`,
    check: {
      type: 'script',
      checkQuery: `SELECT (SELECT COUNT(*) FROM pragma_table_info('avoirs')) AS nb_colonnes,
       (SELECT COUNT(*) FROM pragma_table_info('avoirs') WHERE "notnull" = 1) AS nb_not_null,
       (SELECT CASE WHEN sql LIKE '%CHECK%' THEN 1 ELSE 0 END FROM sqlite_master WHERE name = 'avoirs') AS a_check,
       (SELECT CASE WHEN sql LIKE '%REFERENCES%' THEN 1 ELSE 0 END FROM sqlite_master WHERE name = 'avoirs') AS a_fk,
       (SELECT COUNT(*) FROM avoirs) AS nb_lignes,
       (SELECT ROUND(SUM(montant), 2) FROM avoirs) AS total`,
    },
  },
  {
    id: 'e-j5-02', module: 'j5m1', niveau: 2, notions: ['ddl'], dataset: 'saas',
    titre: 'Unicité métier',
    contexte: 'Facturation : « on a eu deux factures pour la même période sur un abonnement. Plus jamais. »',
    consigne: 'Crée la table factures_v2 : id INTEGER clé primaire, abonnement_id INTEGER NOT NULL, periode TEXT NOT NULL, montant REAL NOT NULL, avec l’unicité (abonnement_id, periode). Insère (1, 1, \'2026-01\', 49) et (2, 1, \'2026-02\', 49).',
    hints: ['UNIQUE (abonnement_id, periode) en contrainte de table.'],
    solution: `CREATE TABLE factures_v2 (
  id INTEGER PRIMARY KEY,
  abonnement_id INTEGER NOT NULL,
  periode TEXT NOT NULL,
  montant REAL NOT NULL,
  UNIQUE (abonnement_id, periode)
);
INSERT INTO factures_v2 (id, abonnement_id, periode, montant) VALUES
(1, 1, '2026-01', 49),
(2, 1, '2026-02', 49);`,
    check: {
      type: 'script',
      checkQuery: `SELECT (SELECT COUNT(*) FROM factures_v2) AS nb,
       (SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND tbl_name = 'factures_v2') AS nb_index_unicite`,
    },
  },
  {
    id: 'e-j5-03', module: 'j5m2', niveau: 3, notions: ['transactions', 'upsert-dml'], dataset: 'boutique',
    titre: 'Transfert de stock atomique',
    contexte: 'Logistique : « bascule 5 unités du produit 1 vers le produit 2, et que ce soit tout ou rien. »',
    consigne: 'Dans UNE transaction : retire 5 au stock du produit 1, ajoute 5 au stock du produit 2, puis valide.',
    hints: [
      'BEGIN; UPDATE …; UPDATE …; COMMIT;',
      'Deux UPDATE ciblés par id.',
    ],
    solution: `BEGIN;
UPDATE produits SET stock = stock - 5 WHERE id = 1;
UPDATE produits SET stock = stock + 5 WHERE id = 2;
COMMIT;`,
    check: {
      type: 'script',
      checkQuery: `SELECT id, stock FROM produits WHERE id IN (1, 2) ORDER BY id`,
    },
  },
  {
    id: 'e-j5-04', module: 'j5m2', niveau: 4, notions: ['transactions'], dataset: 'boutique',
    titre: 'Archivage tout-ou-rien',
    contexte: 'Ops data : « archive les commandes 2025 ANNULÉES : copie dans commandes_archive puis suppression, en une transaction. » Attention : lignes_commande référence commandes (FK) — l’ordre de suppression compte.',
    consigne: 'Crée la table commandes_archive (mêmes colonnes que commandes), puis dans une transaction : copies-y toutes les commandes annulées de 2025 (INSERT … SELECT), supprime d’abord LES LIGNES de ces commandes, puis les commandes elles-mêmes, et valide.',
    hints: [
      'CREATE TABLE commandes_archive AS SELECT * FROM commandes WHERE 0 — copie la structure vide (astuce), ou liste les colonnes.',
      'La FK lignes_commande → commandes bloque le DELETE des parents : supprime les enfants d’abord (DELETE … WHERE commande_id IN (SELECT id FROM commandes WHERE …)).',
      'Le même WHERE (statut annulee + bornes 2025) partout.',
    ],
    solution: `CREATE TABLE commandes_archive AS SELECT * FROM commandes WHERE 0;
BEGIN;
INSERT INTO commandes_archive
SELECT * FROM commandes
WHERE statut = 'annulee' AND date_commande >= '2025-01-01' AND date_commande < '2026-01-01';
DELETE FROM lignes_commande
WHERE commande_id IN (SELECT id FROM commandes
  WHERE statut = 'annulee' AND date_commande >= '2025-01-01' AND date_commande < '2026-01-01');
DELETE FROM commandes
WHERE statut = 'annulee' AND date_commande >= '2025-01-01' AND date_commande < '2026-01-01';
COMMIT;`,
    check: {
      type: 'script',
      checkQuery: `SELECT (SELECT COUNT(*) FROM commandes_archive) AS archivees,
       (SELECT COUNT(*) FROM commandes WHERE statut = 'annulee'
         AND date_commande >= '2025-01-01' AND date_commande < '2026-01-01') AS restantes,
       (SELECT COUNT(*) FROM commandes) AS total_commandes,
       (SELECT COUNT(*) FROM lignes_commande lc
         WHERE NOT EXISTS (SELECT 1 FROM commandes o WHERE o.id = lc.commande_id)) AS lignes_orphelines`,
    },
  },
  {
    id: 'e-j5-05', module: 'j5m3', niveau: 3, notions: ['upsert-dml'], dataset: 'boutique',
    titre: 'Arrivage fournisseur',
    contexte: 'Réception d’un arrivage : « +10 sur le produit 3, +4 sur le produit 999 (nouveau, “Chargeur solaire”, catégorie 7, prix 39.99, coût 20, actif). » La table produits a déjà le 3, pas le 999.',
    consigne: 'En UNE instruction INSERT … ON CONFLICT : insère les deux lignes (id, nom, categorie_id, prix, cout, stock, actif) — (3, \'Écran 27" QHD\', 5, 0, 0, 10, 1) et (999, \'Chargeur solaire\', 7, 39.99, 20, 4, 1) — de sorte qu’un conflit d’id AJOUTE la quantité au stock existant sans toucher au reste.',
    hints: [
      'ON CONFLICT (id) DO UPDATE SET stock = stock + excluded.stock.',
      'Pour la ligne existante, seules les colonnes du DO UPDATE changent : le nom/prix envoyés sont ignorés.',
    ],
    solution: `INSERT INTO produits (id, nom, categorie_id, prix, cout, stock, actif) VALUES
(3, 'Écran 27" QHD', 5, 0, 0, 10, 1),
(999, 'Chargeur solaire', 7, 39.99, 20, 4, 1)
ON CONFLICT (id) DO UPDATE SET stock = stock + excluded.stock;`,
    check: {
      type: 'script',
      checkQuery: `SELECT id, nom, ROUND(prix, 2) AS prix, stock FROM produits WHERE id IN (3, 999) ORDER BY id`,
    },
  },
  {
    id: 'e-j5-06', module: 'j5m3', niveau: 3, notions: ['upsert-dml'], dataset: 'saas',
    titre: 'Import relançable',
    contexte: 'Le job d’import des utilisateurs plante parfois à moitié : « rends-le relançable sans doublon ni erreur. »',
    consigne: 'Insère ces trois utilisateurs (id, pseudo, pays, date_signup, source) : (1, \'lea_martin1\', \'France\', \'2025-07-01\', \'seo\'), (500, \'nvx_user500\', \'France\', \'2026-06-01\', \'ads\'), (501, \'nvx_user501\', \'Suisse\', \'2026-06-02\', NULL) — en ignorant silencieusement ceux qui existent déjà (l’id 1 existe).',
    hints: ['ON CONFLICT (id) DO NOTHING (ou ON CONFLICT DO NOTHING).'],
    solution: `INSERT INTO utilisateurs (id, pseudo, pays, date_signup, source) VALUES
(1, 'lea_martin1', 'France', '2025-07-01', 'seo'),
(500, 'nvx_user500', 'France', '2026-06-01', 'ads'),
(501, 'nvx_user501', 'Suisse', '2026-06-02', NULL)
ON CONFLICT (id) DO NOTHING;`,
    check: {
      type: 'script',
      checkQuery: `SELECT (SELECT COUNT(*) FROM utilisateurs) AS total,
       (SELECT COUNT(*) FROM utilisateurs WHERE id IN (500, 501)) AS nouveaux,
       (SELECT pseudo FROM utilisateurs WHERE id = 1) AS pseudo_intact`,
    },
  },
  {
    id: 'e-j5-07', module: 'j5m3', niveau: 4, notions: ['upsert-dml', 'anti-semi'], dataset: 'boutique',
    titre: 'Grand ménage du catalogue',
    contexte: 'Décision produit : « désactive tous les produits jamais vendus ET sans stock — mais montre-moi d’abord ce que tu désactives. »',
    consigne: 'Désactive (actif = 0) les produits actifs jamais présents dans lignes_commande ET dont le stock vaut 0.',
    hints: [
      'UPDATE produits SET actif = 0 WHERE actif = 1 AND stock = 0 AND NOT EXISTS (…).',
      'Le « montre-moi d’abord » : joue le SELECT jumeau avant (même WHERE) — ici, la validation le fait pour toi.',
    ],
    solution: `UPDATE produits SET actif = 0
WHERE actif = 1
  AND stock = 0
  AND NOT EXISTS (SELECT 1 FROM lignes_commande l WHERE l.produit_id = produits.id);`,
    check: {
      type: 'script',
      checkQuery: `SELECT id, nom, stock, actif FROM produits
WHERE stock = 0 AND NOT EXISTS (SELECT 1 FROM lignes_commande l WHERE l.produit_id = produits.id)
ORDER BY id`,
    },
  },
  {
    id: 'e-j5-08', module: 'j5m4', niveau: 3, notions: ['vues-index', 'cte'], dataset: 'boutique',
    titre: 'La vue CA officielle',
    contexte: 'Fini les 4 formules de CA différentes selon l’analyste : « une vue de référence, et tout le monde la requête. »',
    consigne: 'Crée la vue ca_par_commande (commande_id, client_id, date_commande, statut, ca) où ca = total remisé arrondi à 2, puis sélectionne depuis la vue les commandes livrées de juin 2026 (commande_id, ca).',
    hints: [
      'CREATE VIEW … AS SELECT o.id AS commande_id, …, ROUND(SUM(…), 2) AS ca … GROUP BY o.id, …;',
      'Puis un SELECT simple sur la vue avec bornes demi-ouvertes de juin.',
    ],
    solution: `CREATE VIEW ca_par_commande AS
SELECT o.id AS commande_id, o.client_id, o.date_commande, o.statut,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
GROUP BY o.id, o.client_id, o.date_commande, o.statut;
SELECT commande_id, ca FROM ca_par_commande
WHERE statut = 'livree' AND date_commande >= '2026-06-01' AND date_commande < '2026-07-01';`,
    check: {
      type: 'script',
      checkQuery: `SELECT commande_id, ca FROM ca_par_commande
WHERE statut = 'livree' AND date_commande >= '2026-06-01' AND date_commande < '2026-07-01'
ORDER BY commande_id`,
    },
  },
  {
    id: 'e-j5-09', module: 'j5m4', niveau: 3, notions: ['vues-index', 'index'], dataset: 'boutique',
    titre: 'Premier index utile',
    contexte: 'La page produit rame : la requête des avis d’un produit scanne toute la table avis.',
    consigne: 'Crée l’index qui permet à « SELECT note, commentaire FROM avis WHERE produit_id = 12 » d’utiliser une recherche indexée (SEARCH … USING INDEX).',
    hints: ['CREATE INDEX sur avis(produit_id).'],
    solution: `CREATE INDEX idx_avis_produit ON avis(produit_id);`,
    check: {
      type: 'plan',
      query: 'SELECT note, commentaire FROM avis WHERE produit_id = 12',
      mustMatch: 'USING INDEX',
      mustNotMatch: 'SCAN avis',
    },
  },
  {
    id: 'e-j5-10', module: 'j5m2', niveau: 2, notions: ['transactions', 'upsert-dml'], dataset: 'entreprise',
    titre: 'Augmentation encadrée',
    contexte: 'RH : « applique l’augmentation du 2026-07-01 : +2000 pour l’employé 13 (nouvelle ligne d’historique, pas un UPDATE !) — sous transaction. »',
    consigne: 'Dans une transaction : insère dans salaires une ligne pour l’employé 13 datée 2026-07-01 dont le montant = son dernier montant + 2000, puis valide.',
    hints: [
      'Le nouveau montant se calcule en SELECT : montant du MAX(date_effet) de l’employé 13 + 2000.',
      'INSERT INTO salaires (employe_id, montant, date_effet) SELECT 13, montant + 2000, \'2026-07-01\' FROM salaires WHERE employe_id = 13 ORDER BY date_effet DESC LIMIT 1.',
    ],
    solution: `BEGIN;
INSERT INTO salaires (employe_id, montant, date_effet)
SELECT 13, montant + 2000, '2026-07-01'
FROM salaires
WHERE employe_id = 13
ORDER BY date_effet DESC
LIMIT 1;
COMMIT;`,
    check: {
      type: 'script',
      checkQuery: `SELECT employe_id, montant, date_effet FROM salaires WHERE employe_id = 13 ORDER BY date_effet`,
    },
  },
];
