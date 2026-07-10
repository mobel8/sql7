// Jour 1 — Fondations niveau pro. Départ intermédiaire assumé : zéro "SELECT étoile".
export const JOUR1 = {
  n: 1,
  titre: 'Fondations niveau pro',
  pitch: 'Agrégations fines, NULL sans pièges, CASE et dates : le socle que 80 % des candidats ratent en entretien.',
  modules: [
    {
      id: 'j1m1',
      titre: 'Agrégations maîtrisées',
      notions: ['agregations', 'having', 'filter-case'],
      minutes: 50,
      lecon: `### Le modèle mental
GROUP BY partitionne les lignes en groupes, puis chaque agrégat (\`COUNT\`, \`SUM\`, \`AVG\`, \`MIN\`, \`MAX\`) résume UN groupe en UNE valeur. Tout ce qui est dans le SELECT doit être soit dans le GROUP BY, soit agrégé. SQLite est laxiste là-dessus, PostgreSQL refuse : prends l'habitude stricte.

### Ordre logique d'exécution
\`FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT\`
- **WHERE** filtre des LIGNES, avant regroupement. Il ne voit jamais un agrégat.
- **HAVING** filtre des GROUPES, après regroupement. C'est le seul endroit pour \`HAVING SUM(...) > 1000\`.
! Mettre en HAVING ce qui pourrait être en WHERE est un vrai malus de perf : on regroupe des lignes qu'on va jeter.

### COUNT, les trois visages
\`\`\`sql
COUNT(*)          -- toutes les lignes du groupe
COUNT(col)        -- lignes où col n'est PAS NULL
COUNT(DISTINCT col) -- valeurs distinctes non NULL
\`\`\`
En entretien : « combien de clients ont commandé ? » = \`COUNT(DISTINCT client_id)\` sur commandes, pas \`COUNT(*)\`.

### Agrégats conditionnels : le pivot du quotidien
Deux écritures équivalentes pour compter selon une condition, sans multiplier les requêtes :
\`\`\`sql
SELECT canal,
       COUNT(*) FILTER (WHERE statut = 'annulee')            AS annulees,
       SUM(CASE WHEN statut = 'livree' THEN 1 ELSE 0 END)    AS livrees
FROM commandes
GROUP BY canal;
\`\`\`
\`FILTER (WHERE …)\` est le standard moderne (PostgreSQL, SQLite ≥ 3.30). \`CASE\` marche partout. Les deux te servent dix fois par semaine en entreprise : répartitions, taux, tableaux de bord.

> Taux = agrégat conditionnel ÷ agrégat total : \`AVG(CASE WHEN livree THEN 1.0 ELSE 0 END)\` donne directement une proportion.

### Pièges classiques
- \`AVG\` ignore les NULL : la « moyenne des notes » ne compte pas les sans-avis. C'est souvent ce qu'on veut, parfois non : \`AVG(COALESCE(note, 0))\` change le sens.
- Division entière : \`SUM(a)/SUM(b)\` peut tronquer selon le moteur. Multiplie par \`1.0\` ou \`CAST\`.
- \`HAVING\` sans GROUP BY agit sur le groupe unique de toute la table : légal, rare, à connaître.`,
      quiz: [
        { id: 'q-j1m1-1', pre: true, type: 'qcm', q: 'Le DAF veut les canaux ayant généré plus de 50 commandes livrées. Où va la condition « livrée » et où va « plus de 50 » ?', choices: ['Les deux en WHERE', 'Les deux en HAVING', '« livrée » en WHERE, « > 50 » en HAVING', '« livrée » en HAVING, « > 50 » en WHERE'], answer: 2, why: 'On filtre les LIGNES livrées avant regroupement (WHERE), puis on garde les GROUPES à COUNT(*) > 50 (HAVING). Tout mettre en HAVING marcherait mais regrouperait pour rien.' },
        { id: 'q-j1m1-2', type: 'qcm', q: 'COUNT(commentaire) sur la table avis renvoie quoi ?', choices: ['Le nombre total d’avis', 'Le nombre d’avis avec un commentaire non NULL', 'Le nombre de commentaires distincts', 'Une erreur si des NULL existent'], answer: 1, why: 'COUNT(col) ignore les NULL. Pour tous les avis : COUNT(*). Pour les distincts : COUNT(DISTINCT commentaire).' },
        { id: 'q-j1m1-3', type: 'flash', q: 'Récite l’ordre logique d’exécution d’une requête (7 étapes).', a: 'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT. Conséquence : WHERE ne voit pas les agrégats ni les alias du SELECT (sauf tolérance du moteur).' },
        { id: 'q-j1m1-4', type: 'qcm', q: 'Quelle expression donne le TAUX de commandes annulées par canal ?', choices: ['COUNT(statut = \'annulee\') / COUNT(*)', 'AVG(CASE WHEN statut = \'annulee\' THEN 1.0 ELSE 0 END)', 'SUM(statut = \'annulee\')', 'HAVING statut = \'annulee\''], answer: 1, why: 'AVG d’un indicateur 0/1 = proportion. Le 1.0 force le calcul décimal. La forme FILTER : COUNT(*) FILTER (WHERE statut=\'annulee\') * 1.0 / COUNT(*).' },
        { id: 'q-j1m1-5', type: 'flash', q: 'Pourquoi préférer WHERE à HAVING quand la condition ne porte pas sur un agrégat ?', a: 'WHERE élimine les lignes AVANT le regroupement : moins de travail, index utilisables. HAVING filtre après coup des groupes déjà calculés.' },
      ],
    },
    {
      id: 'j1m2',
      titre: 'NULL sans pièges',
      notions: ['null'],
      minutes: 40,
      lecon: `### NULL n'est pas une valeur
NULL = « inconnu ». Toute comparaison avec NULL donne... NULL (ni vrai ni faux). C'est la logique à trois valeurs (3VL) : VRAI, FAUX, INCONNU. Un WHERE ne garde que le VRAI : les lignes « inconnues » sont jetées silencieusement.
\`\`\`sql
segment = NULL      -- toujours inconnu : ne matche RIEN, jamais
segment IS NULL     -- le seul test correct
segment IS NOT NULL
\`\`\`

### Le piège n°1 des entretiens : NOT IN + NULL
\`\`\`sql
-- « clients qui n'ont jamais commandé » — version PIÉGÉE :
SELECT * FROM clients
WHERE id NOT IN (SELECT client_id FROM commandes);  -- OK ici…
-- mais si la sous-requête peut contenir un NULL :
WHERE segment NOT IN ('pro', NULL)  -- ne renvoie JAMAIS rien !
\`\`\`
\`x NOT IN (a, b, NULL)\` = \`x<>a AND x<>b AND x<>NULL\` = au mieux INCONNU. Résultat vide, zéro erreur, bug invisible en prod. Antidote : \`NOT EXISTS\` (jour 2) ou filtrer les NULL de la sous-requête.

### Outils du quotidien
\`\`\`sql
COALESCE(a, b, c)      -- premier non-NULL ; COALESCE(segment, 'inconnu')
NULLIF(a, b)           -- NULL si a=b ; parade anti division par zéro :
montant / NULLIF(nb, 0)
\`\`\`

### NULL et le reste du langage
- Agrégats : ignorent NULL (sauf COUNT(*)). \`SUM\` d'un groupe tout-NULL = NULL, pas 0.
- \`ORDER BY\` : position des NULL selon le moteur (SQLite : d'abord en ASC). Standard : \`NULLS FIRST/LAST\` ; SQLite 3.30+ le supporte.
- \`DISTINCT\` et \`GROUP BY\` traitent tous les NULL comme UN même groupe.
- Unicité : plusieurs NULL ne violent pas un UNIQUE (chaque NULL est « différent »).
- Égalité NULL-sûre : standard \`IS NOT DISTINCT FROM\`, SQLite \`IS\` : \`a IS b\` est vrai si les deux sont NULL.

! En entreprise, la moitié des « chiffres faux » des dashboards viennent d'un NULL avalé par un WHERE ou un agrégat. Réflexe : à chaque colonne nullable, demande-toi ce que devient la ligne.`,
      quiz: [
        { id: 'q-j1m2-1', pre: true, type: 'qcm', q: 'WHERE segment <> \'pro\' sur des clients dont certains ont segment NULL : que deviennent ces clients NULL ?', choices: ['Ils sont renvoyés (NULL ≠ pro)', 'Ils sont exclus du résultat', 'Erreur SQL', 'Ils sortent en dernier'], answer: 1, why: 'NULL <> \'pro\' vaut INCONNU, pas VRAI : la ligne est jetée. Pour les inclure : WHERE segment <> \'pro\' OR segment IS NULL.' },
        { id: 'q-j1m2-2', type: 'qcm', q: 'SELECT 5 NOT IN (1, 2, NULL) renvoie…', choices: ['1 (vrai)', '0 (faux)', 'NULL', 'Erreur'], answer: 2, why: '5<>1 AND 5<>2 AND 5<>NULL → VRAI AND VRAI AND INCONNU → INCONNU. C’est pour ça que NOT IN sur une colonne nullable est dangereux.' },
        { id: 'q-j1m2-3', type: 'flash', q: 'Division par zéro élégante : quelle écriture ?', a: 'montant / NULLIF(diviseur, 0) — si le diviseur vaut 0, NULLIF renvoie NULL et la division donne NULL au lieu de planter (à COALESCE ensuite si besoin).' },
        { id: 'q-j1m2-4', type: 'qcm', q: 'SUM(montant) sur un groupe où tous les montants sont NULL renvoie…', choices: ['0', 'NULL', 'Erreur', 'Dépend de l’index'], answer: 1, why: 'Les agrégats ignorent les NULL ; s’il ne reste rien, SUM renvoie NULL (COUNT, lui, renvoie 0). D’où COALESCE(SUM(x), 0) dans les rapports.' },
        { id: 'q-j1m2-5', type: 'flash', q: 'Comment tester « a égal b » en comptant deux NULL comme égaux ?', a: 'Standard : a IS NOT DISTINCT FROM b. SQLite : a IS b. Un simple = renverrait NULL si l’un des deux est NULL.' },
      ],
    },
    {
      id: 'j1m3',
      titre: 'CASE, tris et bucketing',
      notions: ['case'],
      minutes: 35,
      lecon: `### CASE : l'expression, pas l'instruction
\`CASE\` renvoie une VALEUR : il se glisse dans un SELECT, un WHERE, un ORDER BY, un GROUP BY, un agrégat.
\`\`\`sql
CASE WHEN prix < 20 THEN 'entrée de gamme'
     WHEN prix < 100 THEN 'standard'
     ELSE 'premium' END
\`\`\`
Les WHEN s'évaluent DANS L'ORDRE, premier vrai gagne : ordonne du plus spécifique au plus général. Sans ELSE → NULL.

### Bucketing (segmentation)
Demande type PM : « répartis les clients par ancienneté : <6 mois, 6-24 mois, plus ». Un CASE dans une sous-requête/CTE, puis GROUP BY sur le bucket. On peut GROUP BY sur l'alias en SQLite/PostgreSQL, sinon on répète le CASE.

### Tri conditionnel
« Les commandes en_cours d'abord, puis les expédiées, puis le reste, chacune par date récente » :
\`\`\`sql
ORDER BY CASE statut WHEN 'en_cours' THEN 0 WHEN 'expediee' THEN 1 ELSE 2 END,
         date_commande DESC;
\`\`\`
C'est LE réflexe pour tout tri métier qui ne suit pas l'ordre alphabétique.

### Pivot manuel (avant le jour 7)
Une colonne par catégorie = un agrégat conditionnel par colonne :
\`\`\`sql
SELECT strftime('%Y-%m', date_commande) AS mois,
       SUM(CASE WHEN canal='web'      THEN 1 ELSE 0 END) AS web,
       SUM(CASE WHEN canal='mobile'   THEN 1 ELSE 0 END) AS mobile,
       SUM(CASE WHEN canal='boutique' THEN 1 ELSE 0 END) AS boutique
FROM commandes GROUP BY mois;
\`\`\`
> Forme courte quand on compare une seule expression : \`CASE canal WHEN 'web' THEN … WHEN 'mobile' THEN … END\`.`,
      quiz: [
        { id: 'q-j1m3-1', pre: true, type: 'qcm', q: 'Dans un CASE avec WHEN prix < 100 puis WHEN prix < 20, que reçoivent les produits à 15 € ?', choices: ['« moins de 20 »', '« moins de 100 »', 'NULL', 'Erreur : chevauchement'], answer: 1, why: 'Premier WHEN vrai gagne : 15 < 100 matche d’abord. Toujours ordonner du plus restrictif au plus large.' },
        { id: 'q-j1m3-2', type: 'flash', q: 'Que renvoie un CASE dont aucun WHEN ne matche et sans ELSE ?', a: 'NULL. Dans un rapport ça devient une catégorie fantôme : mets un ELSE explicite (« autre », 0…).' },
        { id: 'q-j1m3-3', type: 'qcm', q: 'Tri métier : livrées en dernier, le reste par date. Quelle clause ?', choices: ['ORDER BY statut, date_commande', 'ORDER BY CASE WHEN statut=\'livree\' THEN 1 ELSE 0 END, date_commande', 'WHERE statut <> \'livree\' ORDER BY date_commande', 'ORDER BY date_commande DESC LIMIT 1'], answer: 1, why: 'Le CASE fabrique une clé de tri 0/1 : non-livrées (0) d’abord, livrées (1) ensuite, puis date. Trier sur statut brut donnerait l’ordre alphabétique, dénué de sens métier.' },
        { id: 'q-j1m3-4', type: 'flash', q: 'Écris de tête le squelette d’un pivot « une colonne par canal » .', a: 'SUM(CASE WHEN canal=\'X\' THEN 1 ELSE 0 END) AS x, répété par canal, avec GROUP BY sur la dimension ligne (ex. mois). Variante moderne : COUNT(*) FILTER (WHERE canal=\'X\').' },
      ],
    },
    {
      id: 'j1m4',
      titre: 'Dates et texte au quotidien',
      notions: ['dates', 'texte'],
      minutes: 40,
      lecon: `### Dates : stocke ISO, manipule avec les fonctions du moteur
Nos datasets stockent \`TEXT\` ISO (\`2026-03-14\`, \`2026-03-14 09:30:00\`) : comparable lexicographiquement, portable. SQLite :
\`\`\`sql
date('now')                       -- aujourd'hui (UTC)
date(d, '+7 day')                 -- arithmétique
strftime('%Y-%m', d)              -- tronquer au mois → '2026-03'
strftime('%w', d)                 -- jour de semaine 0=dimanche
julianday(d2) - julianday(d1)     -- écart en jours (fractionnaire)
\`\`\`
PostgreSQL : \`date_trunc('month', d)\`, \`d + interval '7 days'\`, \`EXTRACT(dow FROM d)\`. Les concepts sont identiques, seule la syntaxe change : en entretien, annonce le dialecte et reste cohérent.

### Le piège des bornes
« Commandes de mars » — trois écritures, une seule vraiment saine :
\`\`\`sql
WHERE strftime('%Y-%m', date_commande) = '2026-03'   -- OK mais tue les index (jour 6)
WHERE date_commande BETWEEN '2026-03-01' AND '2026-03-31'  -- rate le 31 si timestamps !
WHERE date_commande >= '2026-03-01' AND date_commande < '2026-04-01'  -- ✅ demi-ouvert
\`\`\`
L'intervalle demi-ouvert \`[début, fin+1[\` marche pour dates ET timestamps, sans cas limite. Adopte-le définitivement.

### Texte : l'essentiel utile
\`\`\`sql
LOWER(x), UPPER(x), TRIM(x), LENGTH(x)
SUBSTR(x, 1, 3)                  -- 1-indexé !
INSTR(x, '@')                    -- position, 0 si absent
REPLACE(x, 'a', 'b')
x LIKE 'A%'                      -- % = toute suite, _ = un caractère
x || ' ' || y                    -- concaténation standard (SQL Server : +)
\`\`\`
- LIKE est sensible à la casse selon moteur/collation (SQLite : insensible pour l'ASCII). En pratique : \`LOWER(col) LIKE 'a%'\` pour être explicite.
- Extraire le domaine d'un email : \`SUBSTR(email, INSTR(email, '@') + 1)\` — grand classique d'entretien.

> GROUP_CONCAT (SQLite/MySQL) / STRING_AGG (PostgreSQL/SQL Server) agrège des textes : « liste des produits par commande » en une requête.`,
      quiz: [
        { id: 'q-j1m4-1', pre: true, type: 'qcm', q: 'Pour « toutes les commandes de mars 2026 », l’écriture la plus robuste est…', choices: ['BETWEEN \'2026-03-01\' AND \'2026-03-31\'', 'strftime(\'%Y-%m\', d) = \'2026-03\'', 'd >= \'2026-03-01\' AND d < \'2026-04-01\'', 'LIKE \'2026-03%\''], answer: 2, why: 'L’intervalle demi-ouvert couvre dates et timestamps sans rater le 31 mars 23:59, et reste indexable. BETWEEN rate les timestamps du dernier jour ; strftime sur la colonne bloque l’index.' },
        { id: 'q-j1m4-2', type: 'flash', q: 'Écart en jours entre deux dates en SQLite ?', a: 'julianday(d2) - julianday(d1) — résultat éventuellement fractionnaire avec des timestamps ; CAST/ROUND selon le besoin. (PostgreSQL : d2 - d1 sur des dates.)' },
        { id: 'q-j1m4-3', type: 'qcm', q: 'SUBSTR(email, INSTR(email, \'@\') + 1) renvoie…', choices: ['Le pseudo avant le @', 'Le domaine après le @', 'Le @ inclus', 'NULL si plusieurs @'], answer: 1, why: 'INSTR donne la position du @, SUBSTR démarre juste après. C’est le combo extraction le plus demandé en nettoyage de données.' },
        { id: 'q-j1m4-4', type: 'flash', q: 'Pourquoi éviter strftime(...) sur la COLONNE dans un WHERE de prod ?', a: 'Appliquer une fonction à la colonne rend la condition non « sargable » : l’index sur la colonne devient inutilisable, scan complet. On transforme la CONSTANTE, pas la colonne (bornes demi-ouvertes).' },
      ],
    },
  ],
};
