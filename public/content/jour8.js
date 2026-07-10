// Jour 8 (bonus entreprise) — Data stack : BigQuery & dbt.
// Pas d'exécution locale ici : quiz validés + transpositions auto-évaluées contre référence.
export const JOUR8 = {
  n: 8,
  titre: 'Data stack : BigQuery & dbt',
  pitch: 'Le pont vers l\'entreprise : le dialecte BigQuery, son modèle de coûts, et dbt pour transformer ton SQL en projet pro.',
  bonus: true,
  modules: [
    {
      id: 'j8m1',
      titre: 'BigQuery : le dialecte GoogleSQL',
      notions: ['bigquery'],
      minutes: 55,
      lecon: `### Ce qui ne change PAS
Tout ce que tu as appris tient : SELECT, jointures, agrégations, CTE, fonctions fenêtres s'écrivent pareil. Un senior SQLite/PostgreSQL est opérationnel sur BigQuery en une journée : il ne lui manque que le dialecte et le modèle mental « colonne + cloud ».

### Nommage et types
\`\`\`sql
SELECT nom, prix
FROM \`mon-projet.boutique.produits\`   -- backticks : projet.dataset.table
WHERE prix > 100;
\`\`\`
- Types : \`INT64\`, \`FLOAT64\`, \`NUMERIC\` (exact, pour l'argent), \`STRING\`, \`BOOL\`, \`DATE\`, \`TIMESTAMP\` (instant UTC) vs \`DATETIME\` (horloge murale), et surtout \`ARRAY\` et \`STRUCT\`.
- Division : \`/\` est décimale ; \`SAFE_DIVIDE(a, b)\` renvoie NULL au lieu de planter sur zéro — le NULLIF(b,0) que tu connais, en fonction dédiée.

### Dates : tes réflexes, en syntaxe BigQuery
\`\`\`sql
FORMAT_DATE('%Y-%m', d)          -- ton strftime('%Y-%m', d)
DATE_TRUNC(d, MONTH)             -- tronquer au mois (renvoie une DATE)
DATE_DIFF(d2, d1, DAY)           -- ton julianday(d2) - julianday(d1)
DATE_ADD(d, INTERVAL 7 DAY)      -- ton date(d, '+7 day')
CURRENT_DATE()                   -- ton date('now')
\`\`\`
Les bornes demi-ouvertes restent LA bonne pratique, en plus elles activent l'élagage de partitions (module suivant).

### ARRAY, STRUCT, UNNEST : le relationnel imbriqué
BigQuery adore les tableaux de structures dans une colonne (une commande avec ses lignes DANS la ligne) :
\`\`\`sql
-- déplier un tableau : ton json_each, en natif et typé
SELECT o.id, l.produit_id, l.quantite
FROM \`shop.commandes\` o, UNNEST(o.lignes) AS l;   -- CROSS JOIN implicite par ligne

-- construire : agréger des lignes en tableau
SELECT client_id, ARRAY_AGG(STRUCT(id, date_commande) ORDER BY date_commande) AS commandes
FROM \`shop.commandes\` GROUP BY client_id;
\`\`\`
\`UNNEST\` = dépivot d'un tableau ; \`ARRAY_AGG(STRUCT(...))\` = l'inverse. C'est le même muscle que json_each/json_group_array du jour 7.

### QUALIFY : le filtre de fenêtre direct
Fini la CTE obligatoire pour filtrer un ROW_NUMBER :
\`\`\`sql
SELECT client_id, id, date_commande
FROM \`shop.commandes\`
QUALIFY ROW_NUMBER() OVER (PARTITION BY client_id ORDER BY date_commande) = 1;
\`\`\`
Ordre logique complet : FROM → WHERE → GROUP BY → HAVING → fenêtres → **QUALIFY** → SELECT (visuellement) → ORDER BY. Top-N par groupe et déduplication en une requête : le pattern du jour 4, en plus court.

### Confort de SELECT
\`\`\`sql
SELECT * EXCEPT (email, tel) FROM clients;         -- tout sauf…
SELECT * REPLACE (ROUND(prix, 2) AS prix) FROM p;  -- tout, en remplaçant une colonne
\`\`\`
> En entretien data : QUALIFY, UNNEST et SAFE_DIVIDE dans une réponse signalent immédiatement une vraie pratique BigQuery.`,
      quiz: [
        { id: 'q-j8m1-1', pre: true, type: 'qcm', q: 'En BigQuery, « le 1er achat de chaque client » s’écrit le plus idiomatiquement avec…', choices: ['Une CTE + WHERE rn = 1', 'QUALIFY ROW_NUMBER() OVER (…) = 1', 'GROUP BY client_id', 'LIMIT 1 par client'], answer: 1, why: 'QUALIFY filtre directement sur une fonction fenêtre, sans CTE intermédiaire. La CTE reste correcte (et portable), QUALIFY est le réflexe natif BigQuery.' },
        { id: 'q-j8m1-2', type: 'qcm', q: 'UNNEST(o.lignes) joue le rôle de quelle construction vue au jour 7 ?', choices: ['json_group_array', 'json_each (déplier un tableau en lignes)', 'GROUP_CONCAT', 'PIVOT'], answer: 1, why: 'UNNEST transforme un ARRAY en lignes jointes à leur ligne parente — exactement le rôle de json_each, mais typé et natif.' },
        { id: 'q-j8m1-3', type: 'flash', q: 'Traduis de tête : strftime(\'%Y-%m\', d), julianday(b) - julianday(a), date(d, \'+7 day\').', a: 'FORMAT_DATE(\'%Y-%m\', d) — DATE_DIFF(b, a, DAY) — DATE_ADD(d, INTERVAL 7 DAY). Les bornes demi-ouvertes restent la règle.' },
        { id: 'q-j8m1-4', type: 'qcm', q: 'Pour un montant monétaire exact en BigQuery, tu choisis…', choices: ['FLOAT64', 'STRING', 'NUMERIC', 'INT64 uniquement'], answer: 2, why: 'NUMERIC est décimal exact (38 chiffres, 9 décimales) : pas d’erreurs d’arrondi binaire. FLOAT64 reproduit le problème 0.1+0.2 vu au jour 5.' },
        { id: 'q-j8m1-5', type: 'flash', q: 'À quoi sert SAFE_DIVIDE et quel réflexe du programme remplace-t-il ?', a: 'SAFE_DIVIDE(a, b) renvoie NULL si b vaut 0 : c’est le a / NULLIF(b, 0) du jour 1, en fonction dédiée (famille SAFE_ : SAFE_CAST, etc.).' },
      ],
    },
    {
      id: 'j8m2',
      titre: 'BigQuery : partitions, clustering, coûts',
      notions: ['bigquery'],
      minutes: 50,
      lecon: `### Le modèle mental change : colonnes + scan facturé
BigQuery n'a **pas d'index**. C'est un moteur colonne massivement parallèle : il scanne, très vite, et facture (à la demande) **les octets scannés** — de l'ordre de 6 $ le TiB. Toute la « performance » du jour 6 se transpose en UNE question : *combien d'octets cette requête va-t-elle lire ?*

### Les trois règles d'or du coût
1. **Ne lis que les colonnes utiles.** Moteur colonne : \`SELECT *\` lit TOUTES les colonnes. \`SELECT client_id, montant\` lit deux colonnes. C'est LE réflexe n°1.
2. **\`LIMIT\` ne réduit PAS le coût.** Le scan a lieu avant la limite. Piège d'entretien classique.
3. **Vérifie avant d'exécuter** : l'éditeur affiche l'estimation d'octets (dry run) en haut à droite. Un senior la regarde systématiquement ; la preview de table (onglet Aperçu) est gratuite, un \`SELECT *\` « pour voir » ne l'est pas.

### Partitionnement : l'élagage qui remplace tes index de dates
\`\`\`sql
CREATE TABLE \`shop.commandes\`
PARTITION BY DATE(date_commande)   -- une partition physique par jour
CLUSTER BY client_id, canal        -- tri physique dans chaque partition (4 colonnes max)
AS SELECT …;
\`\`\`
- \`WHERE date_commande >= '2026-01-01' AND date_commande < '2026-02-01'\` ne scanne QUE 31 partitions : tes bornes demi-ouvertes du jour 1 deviennent des économies directes.
- Une fonction sur la colonne de partition désactive l'élagage — la sargabilité du jour 6, au tarif près.
- \`require_partition_filter = TRUE\` force chaque requête à filtrer sur la partition : garde-fou d'équipe contre le full scan à 300 €.

### Clustering : le « presque index »
Le clustering trie physiquement les blocs par les colonnes choisies : les filtres/égalités sur ces colonnes sautent les blocs inutiles (block pruning). Ordre des colonnes = des plus filtrées aux moins filtrées, comme tes index composites.

### Ce qui remplace quoi (jour 6 → BigQuery)
- Index B-tree → partitionnement (dates) + clustering (égalités fréquentes)
- EXPLAIN QUERY PLAN → estimation d'octets + « execution details » du job
- Table de synthèse → vues matérialisées BigQuery (rafraîchies automatiquement) ou modèles dbt (jour 8, suite)
- N+1 → inchangé : une requête ensembliste plutôt que cent petites (et cent petites requêtes = cent scans facturés !)

> Bac à sable gratuit : 10 Gio de stockage + 1 Tio de requêtes par mois, sans carte bancaire. Largement assez pour t'entraîner sérieusement.`,
      quiz: [
        { id: 'q-j8m2-1', pre: true, type: 'qcm', q: 'SELECT * FROM ventes LIMIT 10 sur une table de 2 Tio coûte environ…', choices: ['Presque rien : 10 lignes', 'Le scan des 2 Tio : LIMIT ne réduit pas les octets lus', 'Le prix de 10 partitions', 'C’est gratuit en sandbox au-delà du quota'], answer: 1, why: 'Le scan précède la limite : 2 Tio facturés (~12 $). Pour « voir » une table : l’onglet Aperçu, gratuit. Pour réduire le coût : colonnes ciblées + filtre de partition.' },
        { id: 'q-j8m2-2', type: 'qcm', q: 'Quelle habitude du programme devient une économie directe d’argent sur une table partitionnée par date ?', choices: ['COUNT(DISTINCT …)', 'Les bornes demi-ouvertes sur la colonne de partition', 'ORDER BY … LIMIT', 'COALESCE'], answer: 1, why: 'Le filtre borné sur la colonne de partition déclenche l’élagage : seules les partitions utiles sont scannées et facturées. Une fonction sur la colonne le désactive (sargabilité, version facturée).' },
        { id: 'q-j8m2-3', type: 'flash', q: 'Pourquoi SELECT * est-il doublement mauvais en BigQuery ?', a: 'Moteur colonne : chaque colonne listée est lue et facturée — * lit tout ; et le schéma peut évoluer (colonnes lourdes ajoutées demain). SELECT ciblé, ou * EXCEPT(...) au pire.' },
        { id: 'q-j8m2-4', type: 'qcm', q: 'require_partition_filter = TRUE sert à…', choices: ['Accélérer les INSERT', 'Refuser toute requête sans filtre sur la partition (anti full-scan)', 'Créer les partitions automatiquement', 'Limiter à 4 colonnes de clustering'], answer: 1, why: 'C’est le garde-fou d’équipe : une requête qui oublie le filtre de date est rejetée au lieu de scanner (et facturer) toute la table.' },
        { id: 'q-j8m2-5', type: 'flash', q: 'Tes index composites du jour 6 : quel duo les remplace en BigQuery et avec quelle logique d’ordre ?', a: 'PARTITION BY (la colonne de plage, souvent la date) + CLUSTER BY (jusqu’à 4 colonnes d’égalité, des plus filtrées aux moins filtrées) — même logique « égalités d’abord, plage gérée par la partition ».' },
      ],
    },
    {
      id: 'j8m3',
      titre: 'dbt : modèles, ref(), tests',
      notions: ['dbt'],
      minutes: 50,
      lecon: `### Le problème que dbt résout
En entreprise, tes requêtes ne vivent pas dans un éditeur : elles deviennent des TABLES que d'autres consomment (dashboards, ML, finance). Sans outil : des CREATE TABLE copiés-collés, sans ordre, sans tests, sans historique. **dbt transforme tes SELECT en projet logiciel** : versionné (git), testé, documenté, avec un graphe de dépendances.

### Un modèle = un fichier .sql qui contient UN SELECT
\`\`\`sql
-- models/marts/ca_par_commande.sql
SELECT o.id AS commande_id, o.client_id,
       SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100)) AS ca
FROM {{ ref('stg_commandes') }} o
JOIN {{ ref('stg_lignes_commande') }} l ON l.commande_id = o.id
GROUP BY o.id, o.client_id
\`\`\`
- Pas de CREATE TABLE : dbt le génère (\`dbt run\` matérialise chaque modèle dans l'entrepôt).
- \`{{ ref('...') }}\` remplace le nom en dur : dbt résout le vrai nom de table ET construit le DAG — il sait que ce modèle dépend de stg_commandes et exécute tout dans le bon ordre.
- \`{{ source('boutique', 'commandes') }}\` : même idée pour les tables BRUTES (déclarées dans un .yml), la frontière propre entre « ce qui arrive » et « ce qu'on construit ».
- Reconnais la structure : c'est exactement tes CTE chaînées du jour 3, mais chaque étage devient un modèle nommé, testé et réutilisable par toute l'équipe.

### Les tests : tes contraintes du jour 5, version entrepôt
Les entrepôts cloud ne vérifient pas les contraintes (pas de FK appliquées !). dbt les rend exécutables :
\`\`\`yaml
# models/marts/schema.yml
models:
  - name: ca_par_commande
    columns:
      - name: commande_id
        tests: [unique, not_null]
      - name: client_id
        tests:
          - relationships:            # ta FOREIGN KEY, en test
              to: ref('stg_clients')
              field: id
      - name: statut
        tests:
          - accepted_values:          # ta contrainte CHECK IN (...)
              values: ['livree', 'expediee', 'en_cours', 'annulee']
\`\`\`
\`dbt test\` exécute chaque test comme une requête qui cherche les lignes EN VIOLATION : 0 ligne = vert. Un test « singulier » = un fichier .sql à toi qui renvoie les lignes fautives (ex. ta réconciliation dû/payé du jour 2 devient un test de qualité en une ligne de plus).

### Le quotidien
\`\`\`
dbt run             # matérialise les modèles (dans l'ordre du DAG)
dbt test            # joue tous les tests
dbt build           # run + test, dans l'ordre des dépendances
dbt docs generate   # documentation + graphe navigable
\`\`\`
> Répète après moi : dbt n'écrit pas le SQL à ta place. Il rend TON SQL industrialisable. Tout le programme des jours 1-7 est la compétence ; dbt est l'emballage professionnel.`,
      quiz: [
        { id: 'q-j8m3-1', pre: true, type: 'qcm', q: 'Dans un modèle dbt, {{ ref(\'stg_commandes\') }} sert à…', choices: ['Documenter le modèle', 'Résoudre le nom réel de la table ET déclarer la dépendance dans le DAG', 'Créer un index', 'Importer un CSV'], answer: 1, why: 'ref() fait les deux : nom résolu selon l’environnement (dev/prod), et arête dans le graphe — dbt exécute les modèles dans le bon ordre grâce à ces refs.' },
        { id: 'q-j8m3-2', type: 'qcm', q: 'Le test « relationships » de dbt correspond à quelle notion du jour 5 ?', choices: ['CHECK', 'UNIQUE', 'FOREIGN KEY (intégrité référentielle)', 'DEFAULT'], answer: 2, why: 'Les entrepôts cloud n’appliquent pas les FK : le test relationships vérifie a posteriori que chaque valeur pointe vers une ligne existante — l’orphelin devient une alerte de CI.' },
        { id: 'q-j8m3-3', type: 'flash', q: 'Comment dbt exécute-t-il un test, concrètement ?', a: 'Chaque test est compilé en requête qui SÉLECTIONNE LES LIGNES EN VIOLATION (doublons, NULL, orphelins…) : zéro ligne = test vert. Un test singulier est un .sql maison sur le même principe.' },
        { id: 'q-j8m3-4', type: 'qcm', q: 'Quelle différence entre source() et ref() ?', choices: ['Aucune', 'source() pointe les tables BRUTES déclarées ; ref() pointe les MODÈLES construits par dbt', 'source() est déprécié', 'ref() est réservé aux tests'], answer: 1, why: 'La frontière propre : source() = ce qui arrive de l’extérieur (Fivetran, exports…), ref() = ce que le projet fabrique. Le graphe lit alors « sources → staging → marts ».' },
        { id: 'q-j8m3-5', type: 'flash', q: 'dbt build fait quoi de plus que dbt run ?', a: 'run matérialise seulement ; build enchaîne matérialisation ET tests, modèle par modèle dans l’ordre du DAG — un modèle dont les tests échouent bloque ses descendants.' },
      ],
    },
    {
      id: 'j8m4',
      titre: 'dbt : materializations et projet pro',
      notions: ['dbt'],
      minutes: 55,
      lecon: `### Materializations : QUE devient ton SELECT ?
\`\`\`sql
{{ config(materialized='table') }}   -- en tête de modèle (ou dans dbt_project.yml)
\`\`\`
- **view** (défaut) : une vue — toujours fraîche, coût à CHAQUE lecture. Ta « vue » du jour 5.
- **table** : reconstruite à chaque \`dbt run\` — lecture rapide, données figées entre deux runs. Ta « table de synthèse » du jour 6.
- **incremental** : n'ajoute que le NOUVEAU — indispensable sur les gros volumes événementiels :
\`\`\`sql
{{ config(materialized='incremental', unique_key='id') }}
SELECT * FROM {{ source('saas', 'evenements') }}
{% if is_incremental() %}
WHERE ts > (SELECT MAX(ts) FROM {{ this }})   -- ne relis que le delta
{% endif %}
\`\`\`
- **ephemeral** : pas d'objet en base, dbt l'injecte comme CTE chez ses consommateurs. Littéralement tes CTE du jour 3, partagées entre modèles.
Arbitrage = celui du jour 6 (fraîcheur vs coût de lecture vs coût de calcul), avec les mots de l'entreprise.

### La structure de projet que tu verras partout
\`\`\`
models/
  staging/        stg_boutique__commandes.sql   -- 1 source = 1 modèle : renommage,
                  stg_boutique__clients.sql     --   typage, rien d'autre
  intermediate/   int_commandes_valorisees.sql  -- logique métier réutilisable
  marts/          fct_ventes.sql                -- tables de FAITS (événements, montants)
                  dim_clients.sql               -- DIMENSIONS (référentiels)
\`\`\`
Conventions : \`stg_\` / \`int_\` / \`fct_\` / \`dim_\`, une responsabilité par couche, les marts seuls exposés aux dashboards. En entretien analytics engineer, cette arborescence EST la réponse attendue à « comment organises-tu un projet dbt ? ».

### Environnements, snapshots, CI
- \`profiles.yml\` : cibles \`dev\` (ton schéma de travail) et \`prod\` — le même code, résolu par ref() vers des schémas différents. Tu développes sans risque.
- **snapshots** : historiser une table qui s'écrase (le salaire du jour 3 !) en SCD2 : dbt ajoute valid_from/valid_to à chaque changement détecté.
- **CI** : sur chaque pull request, \`dbt build\` sur un schéma jetable — les tests du module précédent deviennent le garde-fou automatique de l'équipe.

### Pratiquer EN VRAI ce soir, gratuitement
1. **BigQuery sandbox** : console.cloud.google.com → projet gratuit sans carte (10 Gio + 1 Tio/mois). Charge un CSV, rejoue les requêtes du programme en dialecte BigQuery.
2. **dbt Core en local sur DuckDB** (léger, parfait pour ta machine) :
\`\`\`
pip install dbt-duckdb
dbt init mon_projet        # choisis duckdb
dbt run && dbt test        # ton premier DAG tourne en local
\`\`\`
DuckDB parle un SQL très proche de PostgreSQL : tout le programme s'y rejoue. C'est LE combo d'entraînement analytics engineer sans cloud.`,
      quiz: [
        { id: 'q-j8m4-1', pre: true, type: 'qcm', q: 'Une table d’événements de 2 milliards de lignes alimentée chaque nuit : quelle materialization ?', choices: ['view', 'table', 'incremental avec is_incremental()', 'ephemeral'], answer: 2, why: 'Reconstruire 2 Md de lignes chaque nuit (table) serait ruineux ; incremental ne lit et n’ajoute que le delta depuis MAX(ts) de {{ this }}. view recalculerait à chaque lecture de dashboard.' },
        { id: 'q-j8m4-2', type: 'qcm', q: 'Dans la structure standard, la couche staging sert à…', choices: ['Les agrégats métier', 'Renommer/typer chaque table source, une pour une, sans logique métier', 'Les dashboards', 'Les tests uniquement'], answer: 1, why: 'staging = adaptateur 1:1 des sources (noms propres, types, rien d’autre). La logique vit en intermediate, l’exposition en marts (fct_/dim_). Une responsabilité par couche.' },
        { id: 'q-j8m4-3', type: 'flash', q: 'À quel besoin du programme répond un snapshot dbt, et avec quelles colonnes ?', a: 'Historiser une table qui s’écrase (comme l’historique des salaires du jour 3) : SCD type 2, dbt gère valid_from/valid_to à chaque changement détecté sur la clé.' },
        { id: 'q-j8m4-4', type: 'qcm', q: 'Le duo d’entraînement local recommandé sans cloud ni carte bancaire :', choices: ['dbt Cloud + Snowflake', 'dbt Core + DuckDB', 'Excel + macros', 'SQLite seul'], answer: 1, why: 'dbt-duckdb s’installe en un pip install, tourne sur 7 Go de RAM, et DuckDB parle un SQL proche de PostgreSQL : tout le programme s’y rejoue, DAG et tests compris.' },
        { id: 'q-j8m4-5', type: 'flash', q: 'ephemeral : quel concept du programme, et quand l’éviter ?', a: 'Une CTE injectée chez les consommateurs (jour 3) : zéro objet en base. À éviter quand plusieurs modèles lourds la consomment (recalculée partout) ou pour déboguer (invisible en base).' },
      ],
    },
  ],
};
