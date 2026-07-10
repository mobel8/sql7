// Exercices du jour 8 — transpositions BigQuery + rédaction dbt.
// Type « compare » : pas d'exécution BigQuery locale ; tu écris, tu compares à la
// référence point par point, tu t'auto-évalues (le geste de la revue de code).
// La requête d'origine (sqliteRef) est, elle, exécutable et vérifiée par le harnais.
export const EXOS_J8 = [
  {
    id: 'e-j8-01', module: 'j8m1', niveau: 3, notions: ['bigquery', 'fenetres-rang'], dataset: 'boutique',
    titre: 'Transposer : premier achat par client',
    contexte: 'Ta requête du jour 4 part en prod BigQuery. Le lead data attend la version idiomatique, pas un copier-coller.',
    sqliteRef: `WITH numerotees AS (
  SELECT client_id, id, date_commande,
         ROW_NUMBER() OVER (PARTITION BY client_id ORDER BY date_commande, id) AS rn
  FROM commandes
)
SELECT client_id, id, date_commande
FROM numerotees
WHERE rn = 1`,
    consigne: 'Réécris cette requête en BigQuery idiomatique : table `shop.commandes` (avec backticks), et remplace la CTE + WHERE rn = 1 par QUALIFY. Colonnes identiques.',
    hints: [
      'QUALIFY se place après le FROM/WHERE et filtre directement la fenêtre.',
      'Plus besoin de nommer rn : QUALIFY ROW_NUMBER() OVER (…) = 1.',
    ],
    solution: `SELECT client_id, id, date_commande
FROM \`shop.commandes\`
QUALIFY ROW_NUMBER() OVER (PARTITION BY client_id ORDER BY date_commande, id) = 1`,
    points: [
      'Le nom de table est entre backticks (projet.dataset.table).',
      'QUALIFY remplace la CTE + WHERE rn = 1 (pas de sous-requête).',
      'La fenêtre est identique : PARTITION BY client_id, ORDER BY date_commande puis id (départage conservé).',
      'Les colonnes de sortie sont inchangées.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-02', module: 'j8m1', niveau: 3, notions: ['bigquery', 'dates'], dataset: 'boutique',
    titre: 'Transposer : CA mensuel 2026',
    contexte: 'Le rapport mensuel du board migre sur BigQuery. Les fonctions de dates changent, la logique non.',
    sqliteRef: `SELECT strftime('%Y-%m', o.date_commande) AS mois,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
WHERE o.statut = 'livree'
  AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
GROUP BY mois
ORDER BY mois`,
    consigne: 'Version BigQuery : tables `shop.commandes` et `shop.lignes_commande`, strftime remplacé par la fonction de date BigQuery adaptée, bornes en littéraux DATE. Même logique, mêmes colonnes.',
    hints: [
      'FORMAT_DATE(\'%Y-%m\', d) donne la chaîne AAAA-MM (ou DATE_TRUNC(d, MONTH) si tu préfères une DATE).',
      'Les littéraux de date s’écrivent DATE \'2026-01-01\'.',
    ],
    solution: `SELECT FORMAT_DATE('%Y-%m', o.date_commande) AS mois,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100)), 2) AS ca
FROM \`shop.commandes\` o
JOIN \`shop.lignes_commande\` l ON l.commande_id = o.id
WHERE o.statut = 'livree'
  AND o.date_commande >= DATE '2026-01-01' AND o.date_commande < DATE '2027-01-01'
GROUP BY mois
ORDER BY mois`,
    points: [
      'FORMAT_DATE(\'%Y-%m\', …) (ou DATE_TRUNC(…, MONTH)) remplace strftime.',
      'Bornes demi-ouvertes conservées, en littéraux DATE \'…\' : elles activeraient l’élagage de partitions.',
      'La division /100 est décimale en BigQuery (le .0 de SQLite n’est plus nécessaire, le garder ne gêne pas).',
      'GROUP BY sur l’alias mois fonctionne en BigQuery, comme en SQLite.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-03', module: 'j8m1', niveau: 4, notions: ['bigquery', 'lag-lead'], dataset: 'saas',
    titre: 'Transposer : écart entre sessions',
    contexte: 'L’analyse de rétention passe en prod : julianday n’existe pas en BigQuery.',
    sqliteRef: `WITH jours AS (
  SELECT DISTINCT utilisateur_id, jour FROM sessions
)
SELECT utilisateur_id, jour,
       CAST(julianday(jour) - julianday(LAG(jour) OVER (
         PARTITION BY utilisateur_id ORDER BY jour)) AS INTEGER) AS ecart_jours
FROM jours`,
    consigne: 'Version BigQuery : table `app.sessions`, colonne jour de type DATE, écart calculé avec la fonction dédiée. Mêmes colonnes.',
    hints: [
      'DATE_DIFF(date_recente, date_ancienne, DAY) — l’ordre des arguments compte.',
      'Le LAG et sa partition ne changent pas d’un iota.',
    ],
    solution: `WITH jours AS (
  SELECT DISTINCT utilisateur_id, jour FROM \`app.sessions\`
)
SELECT utilisateur_id, jour,
       DATE_DIFF(jour, LAG(jour) OVER (
         PARTITION BY utilisateur_id ORDER BY jour), DAY) AS ecart_jours
FROM jours`,
    points: [
      'DATE_DIFF(jour, LAG(...), DAY) remplace la soustraction de julianday (et le CAST devient inutile : résultat INT64).',
      'L’ordre des arguments est (récent, ancien, unité) : inversés, tous les écarts seraient négatifs.',
      'La fenêtre LAG + PARTITION BY est strictement inchangée : les fenêtres sont portables.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-04', module: 'j8m1', niveau: 4, notions: ['bigquery', 'json'], dataset: 'boutique',
    titre: 'Transposer : déplier un panier',
    contexte: 'Le panier n’est plus un blob JSON : en BigQuery c’est un ARRAY<STRUCT<produit_id INT64, qte INT64>> natif dans la table paniers.',
    sqliteRef: `SELECT p.id AS produit_id, p.nom,
       CAST(je.value ->> '$.qte' AS INTEGER) AS qte,
       ROUND(CAST(je.value ->> '$.qte' AS INTEGER) * p.prix, 2) AS valeur
FROM json_each('[{"produit_id": 3, "qte": 2}, {"produit_id": 15, "qte": 1}, {"produit_id": 27, "qte": 4}]') je
JOIN produits p ON p.id = CAST(je.value ->> '$.produit_id' AS INTEGER)
ORDER BY p.id`,
    consigne: 'Version BigQuery : la table `shop.paniers` a une colonne contenu ARRAY<STRUCT<produit_id INT64, qte INT64>>. Déplie-la avec UNNEST, joins `shop.produits`, mêmes colonnes de sortie (pour le panier id = 42).',
    hints: [
      'FROM `shop.paniers` pa, UNNEST(pa.contenu) AS ligne — le CROSS JOIN implicite déplie le tableau.',
      'Plus aucun CAST : la STRUCT est typée, ligne.qte est déjà un INT64.',
    ],
    solution: `SELECT p.id AS produit_id, p.nom,
       ligne.qte,
       ROUND(ligne.qte * p.prix, 2) AS valeur
FROM \`shop.paniers\` pa,
     UNNEST(pa.contenu) AS ligne
JOIN \`shop.produits\` p ON p.id = ligne.produit_id
WHERE pa.id = 42
ORDER BY p.id`,
    points: [
      'UNNEST(pa.contenu) AS ligne remplace json_each : une ligne SQL par élément du tableau.',
      'Zéro json_extract, zéro CAST : les champs de la STRUCT sont typés (ligne.produit_id, ligne.qte).',
      'La virgule après `shop.paniers` pa est un CROSS JOIN implicite ligne-à-tableau : chaque panier est joint à SES éléments.',
      'La jointure produits et le calcul restent identiques.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-05', module: 'j8m2', niveau: 4, notions: ['bigquery', 'patterns-acces'], dataset: 'boutique',
    titre: 'Transposer : la requête à 300 €',
    contexte: 'Audit de coûts : cette requête tourne 50 fois par jour sur une table partitionnée par DATE(date_commande) et scanne TOUT à chaque fois. Le CFO veut la facture divisée par 100.',
    sqliteRef: `SELECT *
FROM commandes
WHERE strftime('%Y-%m', date_commande) = '2026-06'`,
    consigne: 'Réécris-la pour BigQuery (`shop.commandes`, partitionnée par DATE(date_commande)) en appliquant les deux règles d’or : ne lire que id, client_id, statut, et déclencher l’élagage de partitions sur juin 2026.',
    hints: [
      'La fonction sur la colonne de partition désactive l’élagage : bornes demi-ouvertes en littéraux DATE.',
      'SELECT ciblé : chaque colonne listée est facturée, * les facture toutes.',
    ],
    solution: `SELECT id, client_id, statut
FROM \`shop.commandes\`
WHERE date_commande >= DATE '2026-06-01'
  AND date_commande < DATE '2026-07-01'`,
    points: [
      'SELECT id, client_id, statut au lieu de * : seules 3 colonnes sont scannées et facturées.',
      'Le strftime sur la colonne a disparu : bornes demi-ouvertes DIRECTEMENT sur date_commande.',
      'Ces bornes tombent sur la colonne de partition : seules ~30 partitions sont lues (élagage), pas toute la table.',
      'Bonus senior : l’estimation d’octets de l’éditeur confirme la division du coût AVANT d’exécuter.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-06', module: 'j8m1', niveau: 3, notions: ['bigquery', 'agregations'], dataset: 'entreprise',
    titre: 'Transposer : la liste agrégée',
    contexte: 'La fiche département doit afficher ses projets en une cellule, triés par date. group_concat ne voyage pas tel quel.',
    sqliteRef: `SELECT d.nom AS departement,
       GROUP_CONCAT(p.nom, ', ') AS projets
FROM departements d
JOIN projets p ON p.departement_id = d.id
GROUP BY d.nom
ORDER BY d.nom`,
    consigne: 'Version BigQuery : tables `rh.departements` et `rh.projets`, agrégation de chaîne AVEC tri des projets par date_debut croissante à l’intérieur de la liste (chose que GROUP_CONCAT SQLite ne garantit pas). Mêmes colonnes.',
    hints: [
      'STRING_AGG(expression, séparateur ORDER BY …) — le tri interne se met DANS l’agrégat.',
    ],
    solution: `SELECT d.nom AS departement,
       STRING_AGG(p.nom, ', ' ORDER BY p.date_debut) AS projets
FROM \`rh.departements\` d
JOIN \`rh.projets\` p ON p.departement_id = d.id
GROUP BY d.nom
ORDER BY d.nom`,
    points: [
      'STRING_AGG remplace GROUP_CONCAT (même duo expression + séparateur).',
      'ORDER BY p.date_debut DANS l’agrégat : l’ordre des éléments de la liste est garanti — l’avantage BigQuery sur SQLite ici.',
      'Le GROUP BY et le tri final ne changent pas.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-07', module: 'j8m3', niveau: 3, notions: ['dbt', 'cte'], dataset: 'boutique',
    titre: 'Écrire ton premier modèle dbt',
    contexte: 'Onboarding analytics engineering : « transforme ta vue ca_par_commande (jour 5) en modèle dbt marts/ca_par_commande.sql. Les staging stg_commandes et stg_lignes_commande existent déjà. »',
    sqliteRef: `SELECT o.id AS commande_id, o.client_id, o.statut,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
GROUP BY o.id, o.client_id, o.statut`,
    consigne: 'Écris le contenu du fichier models/marts/ca_par_commande.sql : matérialisé en table (config en tête), UN SELECT, et les deux tables référencées via ref() au lieu des noms en dur.',
    hints: [
      '{{ config(materialized=\'table\') }} en première ligne.',
      'FROM {{ ref(\'stg_commandes\') }} o JOIN {{ ref(\'stg_lignes_commande\') }} l …',
      'Pas de CREATE TABLE, pas de point-virgule final nécessaire : dbt enveloppe ton SELECT.',
    ],
    solution: `{{ config(materialized='table') }}

SELECT o.id AS commande_id, o.client_id, o.statut,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100)), 2) AS ca
FROM {{ ref('stg_commandes') }} o
JOIN {{ ref('stg_lignes_commande') }} l ON l.commande_id = o.id
GROUP BY o.id, o.client_id, o.statut`,
    points: [
      'Le fichier ne contient QU’un SELECT (pas de CREATE TABLE : dbt matérialise).',
      '{{ config(materialized=\'table\') }} en tête : reconstruite à chaque dbt run.',
      'Les deux sources passent par {{ ref(\'…\') }} : noms résolus par environnement + dépendances déclarées dans le DAG.',
      'La logique SQL (jointure, agrégat, GROUP BY) est strictement celle du jour 5 : dbt n’a rien changé au SQL.',
    ],
    check: { type: 'compare' },
  },
  {
    id: 'e-j8-08', module: 'j8m4', niveau: 4, notions: ['dbt', 'ddl'], dataset: 'saas',
    titre: 'Blinder un mart avec des tests dbt',
    contexte: 'Revue d’équipe : le modèle fct_abonnements (id, utilisateur_id, plan, mrr, date_debut, date_fin) part en prod sans tests. Inacceptable : écris son schema.yml. Vérification bonus : le test « singulier » ci-contre (exécutable) montre qu’aujourd’hui aucune ligne ne viole la règle d’or mrr > 0.',
    sqliteRef: `SELECT COUNT(*) AS violations_mrr
FROM abonnements
WHERE mrr <= 0`,
    consigne: 'Écris le bloc schema.yml du modèle fct_abonnements : id unique et non nul ; utilisateur_id non nul et en intégrité référentielle vers ref(\'dim_utilisateurs\') (champ id) ; plan restreint aux valeurs starter, pro, business ; mrr non nul.',
    hints: [
      'Structure : models: → - name: fct_abonnements → columns: → - name: … → tests: [...].',
      'FK version dbt : relationships avec to: ref(\'dim_utilisateurs\') et field: id.',
      'Enum version dbt : accepted_values avec la liste values.',
    ],
    solution: `models:
  - name: fct_abonnements
    description: "Un abonnement par ligne, historique des upgrades conservé."
    columns:
      - name: id
        tests: [unique, not_null]
      - name: utilisateur_id
        tests:
          - not_null
          - relationships:
              to: ref('dim_utilisateurs')
              field: id
      - name: plan
        tests:
          - accepted_values:
              values: ['starter', 'pro', 'business']
      - name: mrr
        tests: [not_null]`,
    points: [
      'unique + not_null sur id : la clé primaire, version entrepôt (jour 5).',
      'relationships vers ref(\'dim_utilisateurs\') / field id : la FOREIGN KEY devient un test exécutable (les entrepôts ne l’appliquent pas).',
      'accepted_values sur plan : la contrainte CHECK IN (…), version dbt.',
      'Chaque test compile en requête qui cherche les VIOLATIONS : 0 ligne = vert, et ça tourne en CI à chaque pull request.',
    ],
    check: { type: 'compare' },
  },
];
