// Jour 6 — Performance : plans, index, sargabilité, patterns d'accès.
export const JOUR6 = {
  n: 6,
  titre: 'Performance',
  pitch: 'Lire un plan, concevoir les bons index, réécrire les requêtes qui les sabotent : le jour qui fait la différence en prod.',
  modules: [
    {
      id: 'j6m1',
      titre: 'Lire un plan d\'exécution',
      notions: ['plans'],
      minutes: 45,
      lecon: `### Le réflexe n°1
Une requête lente ne se devine pas, elle se LIT :
\`\`\`sql
EXPLAIN QUERY PLAN
SELECT * FROM commandes WHERE client_id = 42;
-- → SEARCH commandes USING INDEX idx_commandes_client (client_id=?)
--   ou : SCAN commandes        ← lecture complète de la table
\`\`\`
Vocabulaire SQLite : \`SCAN t\` = parcours complet ; \`SEARCH t USING INDEX i\` = accès ciblé ; \`USING COVERING INDEX\` = l'index seul suffit (pas de retour à la table) ; \`USE TEMP B-TREE FOR ORDER BY\` = tri en mémoire faute d'index dans le bon ordre.
PostgreSQL : \`EXPLAIN (ANALYZE, BUFFERS)\` donne en plus les temps réels et lignes réelles vs estimées — les mêmes concepts s'appliquent (Seq Scan / Index Scan / Sort).

### Comment lire
1. Repère les SCAN sur les GROSSES tables : c'est là que ça se joue (un scan d'une table de 50 lignes est parfait).
2. Vérifie l'ordre des jointures : la table la plus filtrante d'abord, les suivantes accédées par index sur la clé de jointure.
3. Traque les tris temporaires (TEMP B-TREE) sur gros volumes : un index dans l'ordre du ORDER BY peut les éliminer.

### Estimations et statistiques
L'optimiseur choisit selon des STATISTIQUES (\`ANALYZE\` les met à jour). Stats périmées → plans absurdes. En entretien : « une requête devenue lente du jour au lendemain sans changement de code » → stats/volume/plan qui bascule.

### Mesurer avant, mesurer après
Toute optimisation se prouve : plan avant, plan après, temps avant/après. Optimiser sans mesurer, c'est de la superstition — et ça se voit en revue.`,
      quiz: [
        { id: 'q-j6m1-1', pre: true, type: 'qcm', q: 'EXPLAIN QUERY PLAN affiche « SCAN commandes » sur une table d’1 M de lignes filtrée par client_id. Diagnostic ?', choices: ['Tout va bien', 'Il manque (ou il est inutilisable) un index sur client_id : lecture complète', 'La table est corrompue', 'Le SELECT est trop large'], answer: 1, why: 'SCAN = parcours intégral. Avec un filtre d’égalité sur une colonne indexable, on attend SEARCH … USING INDEX. Créer l’index ou vérifier pourquoi il est ignoré (fonction sur la colonne ?).' },
        { id: 'q-j6m1-2', type: 'qcm', q: '« USING COVERING INDEX » signifie…', choices: ['L’index couvre plusieurs tables', 'Toutes les colonnes requises sont DANS l’index : aucun aller-retour vers la table', 'L’index est corrompu', 'Le plan est estimé'], answer: 1, why: 'L’index contient tout ce que la requête lit : accès le plus rapide possible. C’est l’objectif des index « couvrants » conçus pour une requête chaude.' },
        { id: 'q-j6m1-3', type: 'flash', q: 'Que signale « USE TEMP B-TREE FOR ORDER BY », et comment l’éliminer ?', a: 'Le moteur trie en structure temporaire faute d’ordre existant. Un index sur les colonnes du ORDER BY (dans le même sens), souvent combiné au WHERE, permet de lire déjà-trié.' },
        { id: 'q-j6m1-4', type: 'flash', q: 'Une requête stable devient lente sans déploiement récent : trois pistes senior.', a: 'Volume qui a franchi un seuil (le plan bascule), statistiques périmées (ANALYZE), données/paramètres atypiques (skew). On confronte le plan actuel à l’ancien au lieu de deviner.' },
      ],
    },
    {
      id: 'j6m2',
      titre: 'Concevoir les bons index',
      notions: ['index'],
      minutes: 50,
      lecon: `### Index composite : l'ordre des colonnes est TOUT
Un index \`(a, b)\` est un annuaire trié par a PUIS b :
- \`WHERE a = ? AND b = ?\` → parfait.
- \`WHERE a = ?\` → parfait (préfixe).
- \`WHERE b = ?\` seul → l'index est presque inutile (pas un préfixe).
Règle de conception : **égalités d'abord, plage ensuite** — pour \`WHERE client_id = ? AND date_commande >= ?\`, l'index \`(client_id, date_commande)\` sert l'égalité PUIS parcourt la plage triée. L'inverse \`(date_commande, client_id)\` éparpille les clients dans la plage.

### Couvrant, partiel, expression
\`\`\`sql
-- couvrant : la requête chaude ne touche plus la table
CREATE INDEX idx_cmd_client_date ON commandes(client_id, date_commande, statut);
-- partiel : n'indexe que le sous-ensemble utile (petit, rapide, ciblé)
CREATE INDEX idx_cmd_encours ON commandes(date_commande) WHERE statut = 'en_cours';
-- d'expression : indexe le résultat d'une fonction
CREATE INDEX idx_clients_email_lower ON clients(LOWER(email));
\`\`\`
L'index d'expression n'est utilisé que si la requête écrit EXACTEMENT la même expression (\`WHERE LOWER(email) = …\`).

### Ce que les index coûtent
Chaque INSERT/UPDATE/DELETE met à jour TOUS les index de la table. Table très écrite + 12 index = écritures qui rampent. Un senior justifie chaque index par une requête réelle, et supprime les orphelins (aucun plan ne les utilise).

### Pourquoi l'optimiseur ignore ton index
- Fonction/calcul sur la colonne (module suivant).
- Type mal assorti (comparer TEXT à INTEGER).
- Filtre trop peu sélectif : ramener 80 % de la table ? le SCAN est MOINS cher que l'aller-retour index→table. Ce n'est pas un bug, c'est un arbitrage.
- Stats périmées (ANALYZE).`,
      quiz: [
        { id: 'q-j6m2-1', pre: true, type: 'qcm', q: 'Index (client_id, date_commande). Laquelle de ces requêtes n’en profite pratiquement pas ?', choices: ['WHERE client_id = 4', 'WHERE client_id = 4 AND date_commande >= \'2026-01-01\'', 'WHERE date_commande >= \'2026-01-01\' (seule)', 'Toutes en profitent'], answer: 2, why: 'Sans le préfixe client_id, l’annuaire trié par client d’abord ne localise pas une plage de dates : au mieux un scan de l’index entier. L’ordre des colonnes suit tes WHERE réels.' },
        { id: 'q-j6m2-2', type: 'qcm', q: 'Requête chaude filtrant statut=\'en_cours\' (2 % des lignes) triée par date. L’index le plus rentable ?', choices: ['(statut)', '(date_commande)', 'Partiel : (date_commande) WHERE statut = \'en_cours\'', '(id)'], answer: 2, why: 'L’index partiel ne contient QUE les 2 % utiles, déjà triés par date : minuscule, toujours frais, imbattable pour la file de traitement. Pattern favori des files d’attente.' },
        { id: 'q-j6m2-3', type: 'flash', q: 'Règle d’or de l’ordre des colonnes d’un index composite.', a: 'Colonnes d’ÉGALITÉ d’abord (dans n’importe quel ordre entre elles), puis LA colonne de plage/tri. La plage doit arriver en dernier pour rester un parcours contigu.' },
        { id: 'q-j6m2-4', type: 'flash', q: 'Pourquoi ne pas indexer « toutes les colonnes, dans le doute » ?', a: 'Chaque écriture paie tous les index (latence + verrous + espace), l’optimiseur ne les utilisera pas tous, et les index redondants compliquent les plans. Un index se justifie par une requête mesurée.' },
      ],
    },
    {
      id: 'j6m3',
      titre: 'Sargabilité : les requêtes qui sabotent leurs index',
      notions: ['sargabilite'],
      minutes: 45,
      lecon: `### SARGable = Search ARGument able
Une condition est sargable si l'index peut s'en servir. La règle tient en une phrase : **ne transforme jamais la COLONNE, transforme la CONSTANTE.**
\`\`\`sql
-- ❌ non sargable                     -- ✅ sargable
WHERE strftime('%Y', d) = '2026'       WHERE d >= '2026-01-01' AND d < '2027-01-01'
WHERE LOWER(email) = 'a@b.fr'          WHERE email = 'a@b.fr' COLLATE NOCASE (ou index d'expression)
WHERE prix * 1.2 > 100                 WHERE prix > 100 / 1.2
WHERE substr(code,1,3) = 'FRA'         WHERE code LIKE 'FRA%'
\`\`\`
\`LIKE 'FRA%'\` (préfixe) est sargable ; \`LIKE '%FRA'\` ne l'est pas (il faudrait lire l'annuaire à l'envers de chaque entrée).

### OR, IN, et les réécritures
- \`IN (1,2,3)\` : sargable (plusieurs recherches ciblées).
- \`OR\` entre DEUX COLONNES différentes : souvent non optimisable en un seul parcours → réécriture \`UNION\` de deux requêtes sargables, chacune sur son index.
- \`NOT IN\`/\`<>\` : par nature peu sélectifs (tout sauf…), rarement aidés par un index.

### EXISTS vs IN vs JOIN, version perf
Sur des moteurs modernes, EXISTS/IN corrélés se transforment en semi-jointures équivalentes : choisis d'abord la SÉMANTIQUE juste (jour 2), mesure ensuite. La vraie différence de perf vient des index sur les clés de corrélation.

### Le tueur silencieux : conversion implicite
Comparer une colonne TEXT à un nombre (\`WHERE code = 123\`) force une conversion par ligne → index ignoré. Toujours matcher les types (\`= '123'\`). En audit de requête lente, cherche : fonctions sur colonnes, types mélangés, %préfixe, OR multi-colonnes.`,
      quiz: [
        { id: 'q-j6m3-1', pre: true, type: 'qcm', q: 'WHERE strftime(\'%Y\', date_commande) = \'2026\' est lent malgré un index sur date_commande. Réécriture correcte ?', choices: ['Ajouter DISTINCT', 'WHERE date_commande >= \'2026-01-01\' AND date_commande < \'2027-01-01\'', 'Indexer strftime', 'Passer en HAVING'], answer: 1, why: 'La fonction sur la COLONNE rend la condition non sargable. Les bornes demi-ouvertes expriment la même chose en laissant l’index balayer une plage contiguë. (Un index d’expression serait l’alternative.)' },
        { id: 'q-j6m3-2', type: 'qcm', q: 'Lequel est sargable ?', choices: ['LIKE \'%@gmail.com\'', 'LIKE \'FRA%\'', 'LOWER(nom) = \'martin\'', 'prix * 2 > 50'], answer: 1, why: 'Le préfixe fixe permet de se positionner dans l’annuaire trié. Suffixe (%...), fonction sur colonne et arithmétique sur colonne cassent l’usage direct de l’index.' },
        { id: 'q-j6m3-3', type: 'flash', q: 'WHERE (email = ?) OR (telephone = ?) n’utilise aucun index correctement : réécriture ?', a: 'UNION de deux requêtes sargables : SELECT … WHERE email = ? UNION SELECT … WHERE telephone = ? — chacune sur son index (UNION ALL + dédup selon les besoins).' },
        { id: 'q-j6m3-4', type: 'flash', q: 'Pourquoi WHERE code_postal = 75001 (colonne TEXT) ignore-t-il l’index ?', a: 'Conversion implicite TEXT↔nombre appliquée aux valeurs de la colonne : l’index (trié en texte) devient inutilisable. Comparer à \'75001\' avec le bon type.' },
      ],
    },
    {
      id: 'j6m4',
      titre: 'Patterns d\'accès : pagination, N+1, agrégats',
      notions: ['patterns-acces'],
      minutes: 45,
      lecon: `### Pagination : OFFSET ment
\`LIMIT 20 OFFSET 100000\` lit et JETTE 100 000 lignes : la page 5 000 coûte 5 000 fois la page 1, et les lignes bougent entre deux pages (doublons/trous). La pagination **keyset** (seek) :
\`\`\`sql
-- page suivante après la dernière ligne vue (date, id) :
SELECT * FROM commandes
WHERE (date_commande, id) < ('2026-03-14', 8123)   -- comparaison de tuple
ORDER BY date_commande DESC, id DESC
LIMIT 20;
\`\`\`
Le WHERE saute DIRECTEMENT au bon endroit de l'index \`(date_commande, id)\`. Coût constant, stable sous écriture. La clé de tri doit être UNIQUE (d'où le id en départage).

### N+1 : le tueur d'ORM
1 requête pour 100 commandes, puis 100 requêtes « ses lignes » : 101 allers-retours. En SQL : UNE requête jointure/agrégée ; côté appli : chargement en lot (\`WHERE commande_id IN (…)\`). Symptôme : latence qui grandit linéairement avec la taille de la liste affichée.

### Agréger tôt, joindre petit
Déjà vu au jour 2 (fan-out) : agréger chaque branche AVANT la jointure réduit aussi le TRAVAIL (on joint 400 lignes agrégées, pas 1 100 lignes détail). Le bon plan et la bonne sémantique convergent.

### Tables de synthèse
Le dashboard qui refait \`SUM(2 ans de lignes)\` à chaque affichage → pré-agréger par jour dans une table de synthèse (job quotidien ou trigger), lire 730 lignes au lieu de 500 000. Arbitrage assumé : fraîcheur contre coût. C'est l'esquisse du data warehouse.

> Checklist perf senior avant de rendre une requête : plan lu ? index des FK ? conditions sargables ? pas de fan-out ? pagination keyset si liste longue ? mesures avant/après notées ?`,
      quiz: [
        { id: 'q-j6m4-1', pre: true, type: 'qcm', q: 'Pourquoi LIMIT 20 OFFSET 100000 est-il lent même avec un bon index ?', choices: ['LIMIT désactive l’index', 'Le moteur doit produire et jeter 100 000 lignes avant les 20 utiles', 'OFFSET verrouille la table', 'Les index ne servent qu’au WHERE'], answer: 1, why: 'OFFSET = compter en avançant : coût proportionnel à la profondeur. Keyset : WHERE (clé) < (dernière vue) + LIMIT = saut direct, coût constant.' },
        { id: 'q-j6m4-2', type: 'qcm', q: 'Pourquoi la clé de pagination keyset doit-elle être unique (date + id) ?', choices: ['Pour la beauté', 'Sans départage unique, des lignes à date égale peuvent être sautées ou dupliquées entre pages', 'SQLite l’exige', 'Pour trier plus vite'], answer: 1, why: 'La reprise se fait « strictement après la dernière ligne vue » : si plusieurs lignes partagent la clé, la frontière est ambiguë. On ajoute id pour rendre l’ordre total.' },
        { id: 'q-j6m4-3', type: 'flash', q: 'Symptôme et remède du N+1.', a: 'Symptôme : latence proportionnelle au nombre d’éléments affichés (100 items = 101 requêtes). Remède : une jointure/agrégation unique, ou un chargement en lot WHERE id IN (…) côté application.' },
        { id: 'q-j6m4-4', type: 'flash', q: 'Quand une table de synthèse se justifie-t-elle, et que sacrifie-t-on ?', a: 'Quand un agrégat lourd est lu bien plus souvent que les données ne changent (dashboards). On sacrifie la fraîcheur immédiate (rafraîchie par job/trigger) contre un coût de lecture minuscule.' },
      ],
    },
  ],
};
