// Jour 3 — Sous-requêtes, CTE, récursivité, division relationnelle.
export const JOUR3 = {
  n: 3,
  titre: 'Sous-requêtes & CTE',
  pitch: 'Structurer des requêtes complexes lisibles : dérivées, corrélées, récursives, et le pattern « qui a TOUT acheté ».',
  modules: [
    {
      id: 'j3m1',
      titre: 'Sous-requêtes scalaires et corrélées',
      notions: ['sous-requetes'],
      minutes: 45,
      lecon: `### Les quatre positions d'une sous-requête
1. **Scalaire** (1 valeur) : \`WHERE prix > (SELECT AVG(prix) FROM produits)\`
2. **Liste** : \`WHERE id IN (SELECT …)\`
3. **Table dérivée** : \`FROM (SELECT …) t\`
4. **Existentielle** : \`WHERE EXISTS (SELECT 1 …)\`

### Scalaire : contrat une-ligne-une-colonne
Si elle renvoie 2 lignes → erreur à l'exécution (pas à la compilation !). Sécurise avec un agrégat ou LIMIT 1 justifié.
\`\`\`sql
-- produits au-dessus du prix moyen de LEUR catégorie (corrélée) :
SELECT p.nom, p.prix
FROM produits p
WHERE p.prix > (SELECT AVG(p2.prix) FROM produits p2
                WHERE p2.categorie_id = p.categorie_id);
\`\`\`
« Corrélée » = elle référence la ligne extérieure ; elle s'évalue conceptuellement pour CHAQUE ligne. Les moteurs savent souvent l'optimiser, mais la version fenêtre (jour 4) sera plus élégante : compare-les.

### Sous-requête scalaire dans le SELECT
\`\`\`sql
SELECT c.nom,
       (SELECT MAX(o.date_commande) FROM commandes o WHERE o.client_id = c.id) AS derniere_commande
FROM clients c;
\`\`\`
Lisible pour UNE colonne d'appoint ; au-delà de deux, bascule en LEFT JOIN sur sous-requête agrégée (sinon N sous-requêtes par ligne).

! Piège d'entretien : une sous-requête scalaire sans résultat renvoie NULL (pas d'erreur) — pense au COALESCE.`,
      quiz: [
        { id: 'q-j3m1-1', pre: true, type: 'qcm', q: 'Une sous-requête scalaire dans un WHERE renvoie 3 lignes. Que se passe-t-il ?', choices: ['Le moteur prend la première', 'Erreur à l’exécution', 'Les 3 sont testées en OR', 'NULL'], answer: 1, why: 'Le contrat scalaire est 1 ligne max : sinon erreur au run (SQLite : « subquery returned more than 1 row » selon contexte). 0 ligne → NULL, silencieux.' },
        { id: 'q-j3m1-2', type: 'qcm', q: '« Prix supérieur à la moyenne DE SA catégorie » exige une sous-requête…', choices: ['Non corrélée', 'Corrélée sur categorie_id', 'Dans le FROM', 'Impossible sans fenêtre'], answer: 1, why: 'La moyenne dépend de la ligne courante (sa catégorie) : la sous-requête référence p.categorie_id, elle est corrélée. La fenêtre AVG() OVER (PARTITION BY) en est l’équivalent moderne.' },
        { id: 'q-j3m1-3', type: 'flash', q: 'Sous-requête scalaire vide dans un SELECT : que reçoit la colonne ?', a: 'NULL, sans erreur ni avertissement. COALESCE((SELECT …), 0) pour un rapport propre.' },
        { id: 'q-j3m1-4', type: 'flash', q: 'Quand basculer des sous-requêtes scalaires du SELECT vers un LEFT JOIN agrégé ?', a: 'Dès qu’il y en a plusieurs sur la même table ou que la volumétrie monte : une seule passe agrégée + jointure au lieu de N sous-requêtes par ligne.' },
      ],
    },
    {
      id: 'j3m2',
      titre: 'Tables dérivées et CTE',
      notions: ['cte'],
      minutes: 45,
      lecon: `### WITH : nommer les étapes
\`\`\`sql
WITH ca_commande AS (
  SELECT commande_id, SUM(quantite * prix_unitaire * (1 - remise_pct/100.0)) AS ca
  FROM lignes_commande GROUP BY commande_id
),
paye AS (
  SELECT commande_id, SUM(montant) AS total_paye
  FROM paiements WHERE statut = 'valide' GROUP BY commande_id
)
SELECT o.id, o.statut, cc.ca, COALESCE(p.total_paye, 0) AS paye
FROM commandes o
JOIN ca_commande cc ON cc.commande_id = o.id
LEFT JOIN paye p    ON p.commande_id = o.id;
\`\`\`
La CTE (Common Table Expression) est une table dérivée NOMMÉE : pipeline lisible étape par étape, testable morceau par morceau (exécute la CTE seule pendant le debug), réutilisable deux fois dans la même requête.

### CTE vs sous-requête dans le FROM
Sémantiquement identiques. La CTE gagne dès que : plusieurs niveaux, réutilisation, ou revue de code (on lit de haut en bas). En entreprise, une requête de rapport = une chaîne de CTE aux noms métier (\`ca_commande\`, \`clients_actifs\`, \`marge_par_produit\`).

### Matérialisation (culture perf, détail jour 6)
Le moteur peut « inliner » la CTE (la fondre dans la requête) ou la matérialiser (la calculer une fois). PostgreSQL ≥ 12 : inline par défaut, \`WITH x AS MATERIALIZED (…)\` pour forcer. SQLite décide seul. Conséquence : n'utilise pas la CTE comme « optimisation magique », c'est d'abord un outil de LISIBILITÉ.

### Enchaîner les agrégations (2 étages)
« Panier moyen par client, puis moyenne par segment » — impossible en un seul GROUP BY :
\`\`\`sql
WITH panier AS (
  SELECT o.client_id, AVG(cc.ca) AS panier_moyen
  FROM commandes o JOIN ca_commande cc ON cc.commande_id = o.id
  GROUP BY o.client_id
)
SELECT c.segment, AVG(p.panier_moyen) AS panier_moyen_segment
FROM panier p JOIN clients c ON c.id = p.client_id
GROUP BY c.segment;
\`\`\`
Agrégat d'agrégat = deux étages de CTE. Pattern omniprésent (moyenne des médianes, max des sommes…).`,
      quiz: [
        { id: 'q-j3m2-1', pre: true, type: 'qcm', q: '« La moyenne par segment du total dépensé par client » demande…', choices: ['AVG(SUM(montant)) directement', 'Deux étages : somme par client en CTE, puis AVG par segment', 'Un HAVING', 'Une fenêtre obligatoirement'], answer: 1, why: 'Les agrégats ne s’imbriquent pas (AVG(SUM(x)) est illégal) : on matérialise le 1er étage (somme par client) puis on agrège l’étage 2.' },
        { id: 'q-j3m2-2', type: 'flash', q: 'Trois raisons de préférer une CTE à une sous-requête FROM imbriquée.', a: 'Lisibilité haut→bas avec des noms métier ; réutilisation multiple sans duplication ; débogage par étape (SELECT * de la CTE). Sémantique identique sinon.' },
        { id: 'q-j3m2-3', type: 'qcm', q: 'Une CTE rend-elle la requête plus rapide par nature ?', choices: ['Oui, elle est toujours matérialisée', 'Non : c’est d’abord de la lisibilité ; le moteur peut inliner ou matérialiser', 'Oui sur SQLite', 'Non, elle est toujours plus lente'], answer: 1, why: 'PostgreSQL ≥12 inline par défaut (MATERIALIZED pour forcer), SQLite choisit. Bénéfice garanti = clarté ; la perf se mesure (jour 6).' },
        { id: 'q-j3m2-4', type: 'flash', q: 'Comment débogues-tu une requête de 4 CTE dont le résultat final est faux ?', a: 'Exécuter chaque CTE isolément de haut en bas (SELECT * FROM cte LIMIT …) jusqu’à trouver l’étape où les chiffres divergent — c’est l’avantage structurel du pipeline nommé.' },
      ],
    },
    {
      id: 'j3m3',
      titre: 'CTE récursives : hiérarchies et séries',
      notions: ['cte-recursive'],
      minutes: 50,
      lecon: `### Anatomie
\`\`\`sql
WITH RECURSIVE arbre AS (
  -- 1. ancre : le point de départ
  SELECT id, nom, manager_id, 0 AS niveau
  FROM employes WHERE manager_id IS NULL
  UNION ALL
  -- 2. pas récursif : joint le résultat précédent à la table
  SELECT e.id, e.nom, e.manager_id, a.niveau + 1
  FROM employes e
  JOIN arbre a ON e.manager_id = a.id
)
SELECT * FROM arbre ORDER BY niveau, nom;
\`\`\`
Le moteur répète le pas récursif sur les lignes NOUVELLES jusqu'à épuisement. UNION ALL garde tout ; UNION dédoublonne (utile pour les graphes avec cycles).

### Les trois usages en entreprise
1. **Hiérarchies** : organigramme, catégories imbriquées, comptes comptables. « Tous les subordonnés (directs et indirects) de Claire », « le chemin complet d'une catégorie ».
2. **Générer des séries** : calendrier sans trous pour les rapports :
\`\`\`sql
WITH RECURSIVE jours(j) AS (
  SELECT date('2026-01-01')
  UNION ALL SELECT date(j, '+1 day') FROM jours WHERE j < '2026-01-31'
)
SELECT j FROM jours;
\`\`\`
(PostgreSQL a \`generate_series\`, SQLite non : la CTE récursive est l'outil.)
3. **Graphes/chemins** : parcours de dépendances, plus court chemin simple.

### Garde-fous
- Toujours une condition d'arrêt DANS le pas récursif (\`WHERE j < …\`, ou l'épuisement naturel de la jointure).
- Accumuler le chemin : \`a.chemin || ' > ' || e.nom\` pour afficher « Direction > Ingénierie > Léa ».
- Profondeur : ajoute \`niveau\` et borne (\`WHERE niveau < 20\`) contre les cycles imprévus.

> En SQLite, \`LIMIT\` sur la requête finale interrompt aussi la récursion : pratique pour explorer sans risque.`,
      quiz: [
        { id: 'q-j3m3-1', pre: true, type: 'qcm', q: 'Dans une CTE récursive, l’« ancre » est…', choices: ['La condition d’arrêt', 'La requête de départ, exécutée une seule fois', 'La jointure', 'Le nom de la CTE'], answer: 1, why: 'Ancre = point de départ (ex. les racines manager_id IS NULL). Le pas récursif s’applique ensuite en boucle sur les lignes produites au tour précédent.' },
        { id: 'q-j3m3-2', type: 'qcm', q: 'Quand utiliser UNION plutôt qu’UNION ALL dans la récursive ?', choices: ['Jamais', 'Quand le graphe peut contenir des cycles : UNION stoppe les répétitions', 'UNION est plus rapide', 'Pour trier'], answer: 1, why: 'UNION dédoublonne : une ligne déjà vue n’est pas re-traitée, ce qui casse les boucles infinies d’un graphe cyclique. Sur un arbre pur, UNION ALL suffit et coûte moins.' },
        { id: 'q-j3m3-3', type: 'flash', q: 'Écris de tête la CTE récursive qui génère les dates de janvier 2026.', a: "WITH RECURSIVE jours(j) AS (SELECT date('2026-01-01') UNION ALL SELECT date(j,'+1 day') FROM jours WHERE j < '2026-01-31') SELECT j FROM jours;" },
        { id: 'q-j3m3-4', type: 'flash', q: 'À quoi sert la colonne « niveau » qu’on incrémente dans le pas récursif ?', a: 'Profondeur : filtrer (directs = niveau 1), trier, indenter l’affichage, et servir de garde-fou (WHERE niveau < N) contre les cycles.' },
      ],
    },
    {
      id: 'j3m4',
      titre: 'Division relationnelle : « qui a TOUT »',
      notions: ['division'],
      minutes: 40,
      lecon: `### Le problème
« Les clients qui ont acheté dans TOUTES les catégories racines », « les employés affectés à TOUS les projets du département », « les candidats qui ont TOUTES les compétences demandées ». Le mot-clé : **tous/toutes**. SQL n'a pas d'opérateur ∀ : on le fabrique.

### Méthode 1 : compter (la plus lisible)
\`\`\`sql
-- clients ayant commandé sur les 4 catégories racines
WITH cat_par_client AS (
  SELECT o.client_id, COUNT(DISTINCT cat.parent_id) AS nb_racines
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p        ON p.id = l.produit_id
  JOIN categories cat    ON cat.id = p.categorie_id
  WHERE cat.parent_id IS NOT NULL
  GROUP BY o.client_id
)
SELECT client_id FROM cat_par_client
WHERE nb_racines = (SELECT COUNT(*) FROM categories WHERE parent_id IS NULL);
\`\`\`
Compter les distincts atteints et comparer au total requis. COUNT(DISTINCT …) est crucial (multi-achats dans la même catégorie).

### Méthode 2 : double négation (la canonique)
« Il n'existe PAS de catégorie que ce client n'ait PAS achetée » :
\`\`\`sql
SELECT c.* FROM clients c
WHERE NOT EXISTS (
  SELECT 1 FROM categories cat WHERE cat.parent_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM commandes o
    JOIN lignes_commande l ON l.commande_id = o.id
    JOIN produits p ON p.id = l.produit_id AND p.categorie_id IN
        (SELECT id FROM categories c2 WHERE c2.parent_id = cat.id)
    WHERE o.client_id = c.id));
\`\`\`
Plus verbeuse mais s'adapte quand « l'ensemble requis » varie par ligne (TOUS les projets DE SON département). En entretien, la version COUNT est attendue ; connaître la double négation te met au-dessus du lot.

! Piège : oublier DISTINCT dans la version COUNT gonfle le compte et laisse passer des faux positifs… ou l'inverse avec des doublons.`,
      quiz: [
        { id: 'q-j3m4-1', pre: true, type: 'qcm', q: '« Employés affectés à TOUS les projets de leur département » : quel signal dans l’énoncé impose la division relationnelle ?', choices: ['« affectés »', '« TOUS »', '« département »', '« projets »'], answer: 1, why: 'Le quantificateur universel (« tous ») n’a pas d’opérateur SQL direct : COUNT(DISTINCT)=total requis, ou double NOT EXISTS.' },
        { id: 'q-j3m4-2', type: 'qcm', q: 'Dans la méthode par comptage, pourquoi COUNT(DISTINCT categorie) et pas COUNT(*) ?', choices: ['Pour la performance', 'Un client peut acheter 3 fois la même catégorie : COUNT(*) atteindrait le total sans couvrir toutes les catégories', 'DISTINCT trie', 'Aucune différence'], answer: 1, why: '4 achats dans 2 catégories donnent COUNT(*)=4 = total requis → faux positif. On compte les catégories distinctes couvertes.' },
        { id: 'q-j3m4-3', type: 'flash', q: 'Formule en français la double négation de « clients ayant acheté toutes les catégories ».', a: '« Clients pour lesquels il n’existe aucune catégorie sans achat de leur part » : NOT EXISTS (catégorie NOT EXISTS(achat du client dans cette catégorie)).' },
        { id: 'q-j3m4-4', type: 'flash', q: 'Quand la version double NOT EXISTS devient-elle obligatoire face au comptage ?', a: 'Quand l’ensemble exigé dépend de chaque ligne (TOUS les projets DE SON département) : le « total requis » n’est plus une constante, le comptage doit lui aussi devenir corrélé — la double négation reste directe.' },
      ],
    },
  ],
};
