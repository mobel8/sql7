// Jour 4 — Fonctions fenêtres : l'outil signature du niveau senior.
export const JOUR4 = {
  n: 4,
  titre: 'Fonctions fenêtres',
  pitch: 'Classements, top-N par groupe, cumuls, deltas, streaks : 90 % des questions d\'entretien senior passent par OVER().',
  modules: [
    {
      id: 'j4m1',
      titre: 'OVER, PARTITION BY, classements',
      notions: ['fenetres-rang'],
      minutes: 55,
      lecon: `### L'idée fondatrice
Un agrégat GROUP BY ÉCRASE les lignes (1 groupe → 1 ligne). Une fonction fenêtre CALCULE sur un groupe mais GARDE chaque ligne :
\`\`\`sql
SELECT nom, departement_id, montant,
       AVG(montant) OVER (PARTITION BY departement_id) AS moyenne_dep
FROM   dernier_salaire;   -- chaque employé + la moyenne de SON département
\`\`\`
\`PARTITION BY\` = « GROUP BY local » de la fenêtre. Sans lui, la fenêtre = toute la table.

### La famille des rangs
\`\`\`sql
ROW_NUMBER() OVER (ORDER BY montant DESC)  -- 1,2,3,4 (arbitraire en cas d'égalité)
RANK()       OVER (ORDER BY montant DESC)  -- 1,2,2,4 (trous)
DENSE_RANK() OVER (ORDER BY montant DESC)  -- 1,2,2,3 (sans trou)
NTILE(4)     OVER (ORDER BY montant)       -- quartiles 1..4
\`\`\`
Choisis selon la question métier : « le 2e plus haut salaire » avec égalités → DENSE_RANK ; « une seule ligne par groupe » → ROW_NUMBER.

### LE pattern : top-N par groupe
« Les 3 produits les plus vendus PAR catégorie » :
\`\`\`sql
WITH ventes AS (
  SELECT p.categorie_id, p.nom, SUM(l.quantite) AS qte,
         ROW_NUMBER() OVER (PARTITION BY p.categorie_id ORDER BY SUM(l.quantite) DESC) AS rn
  FROM lignes_commande l JOIN produits p ON p.id = l.produit_id
  GROUP BY p.categorie_id, p.nom
)
SELECT * FROM ventes WHERE rn <= 3;
\`\`\`
Deux subtilités senior : (1) la fenêtre s'évalue APRÈS le GROUP BY — elle peut fenêtrer des agrégats ; (2) on ne peut PAS filtrer sur une fenêtre dans le même SELECT (\`WHERE rn <= 3\` direct est illégal : WHERE précède le calcul de la fenêtre) → CTE ou sous-requête.

### Dédupliquer proprement
« Garde la dernière ligne de salaire par employé » :
\`ROW_NUMBER() OVER (PARTITION BY employe_id ORDER BY date_effet DESC)\` puis \`WHERE rn = 1\`. C'est LA méthode propre, déterministe si l'ORDER BY est complet (ajoute une clé de départage).`,
      quiz: [
        { id: 'q-j4m1-1', pre: true, type: 'qcm', q: 'Salaires : 90k, 80k, 80k, 70k. RANK() et DENSE_RANK() du 70k ?', choices: ['4 et 4', '4 et 3', '3 et 3', '3 et 4'], answer: 1, why: 'RANK saute après les ex æquo (1,2,2,→4) ; DENSE_RANK ne saute pas (1,2,2,→3).' },
        { id: 'q-j4m1-2', type: 'qcm', q: 'Pourquoi WHERE rn <= 3 ne peut-il pas vivre dans le même SELECT que le ROW_NUMBER ?', choices: ['Question de style', 'WHERE s’exécute avant le calcul des fenêtres : rn n’existe pas encore', 'rn est réservé', 'Il faut HAVING'], answer: 1, why: 'Ordre logique : WHERE → GROUP BY → fenêtres → ORDER BY. On matérialise la fenêtre dans une CTE puis on filtre au niveau supérieur.' },
        { id: 'q-j4m1-3', type: 'flash', q: 'Schéma mental : GROUP BY vs fenêtre, en une phrase chacun.', a: 'GROUP BY compresse (n lignes → 1 par groupe). La fenêtre annote (chaque ligne conserve son identité + une valeur calculée sur sa partition).' },
        { id: 'q-j4m1-4', type: 'qcm', q: '« Le dernier salaire de chaque employé » de façon déterministe :', choices: ['MAX(date_effet) puis re-jointure', 'ROW_NUMBER() OVER (PARTITION BY employe_id ORDER BY date_effet DESC, montant DESC) = 1', 'GROUP BY employe_id', 'DISTINCT employe_id'], answer: 1, why: 'ROW_NUMBER + partition/tri est le pattern canonique de déduplication ; la clé de départage (montant, id…) rend le choix déterministe si deux lignes partagent la date. GROUP BY seul mélangerait les colonnes.' },
        { id: 'q-j4m1-5', type: 'flash', q: 'Peut-on écrire ROW_NUMBER() OVER (… ORDER BY SUM(qte) DESC) dans une requête à GROUP BY ? Pourquoi ?', a: 'Oui : les fenêtres s’évaluent APRÈS le GROUP BY, elles voient donc les agrégats. C’est la base du top-N par groupe sur des ventes agrégées.' },
      ],
    },
    {
      id: 'j4m2',
      titre: 'LAG, LEAD et les deltas',
      notions: ['lag-lead'],
      minutes: 45,
      lecon: `### Regarder la ligne d'avant / d'après
\`\`\`sql
LAG(montant)        OVER (PARTITION BY employe_id ORDER BY date_effet)  -- précédente
LAG(montant, 2)     OVER (...)          -- 2 crans avant
LAG(montant, 1, 0)  OVER (...)          -- défaut 0 au lieu de NULL sur la 1re
LEAD(jour)          OVER (...)          -- suivante
\`\`\`
La PREMIÈRE ligne de chaque partition n'a pas de précédente → NULL (ou le défaut). Toujours te demander : « que doit valoir la première ligne dans mon rapport ? ».

### Cas d'usage entreprise
- **Croissance** : CA du mois vs mois précédent : \`ca - LAG(ca) OVER (ORDER BY mois)\`, taux : \`1.0 * ca / NULLIF(LAG(ca) OVER (ORDER BY mois), 0) - 1\`.
- **Augmentations** : dernier montant vs précédent par employé (partition par employé !).
- **Délai entre événements** : \`julianday(jour) - julianday(LAG(jour) OVER (PARTITION BY utilisateur_id ORDER BY jour))\` → jours d'écart entre deux sessions. C'est la brique des analyses de rétention et des streaks (j4m4).
- **Détection de changement** : \`CASE WHEN plan <> LAG(plan) OVER (…) THEN 1 END\` → lignes où un abonné a changé de plan.

### FIRST_VALUE / LAST_VALUE
\`FIRST_VALUE(x) OVER (PARTITION BY … ORDER BY …)\` : la valeur de la première ligne de la partition (ex. « premier canal utilisé par ce client »).
! LAST_VALUE piège : avec le frame par défaut (jusqu'à la ligne courante), il renvoie… la ligne courante. Il faut étendre le frame (\`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\`) — détail au module suivant. En attendant, préfère FIRST_VALUE avec ORDER BY inversé.

> PARTITION oubliée = le bug classique : LAG(salaire) sans PARTITION BY employe_id compare le salaire de Léa à celui de Hugo. Relis toujours la partition en premier.`,
      quiz: [
        { id: 'q-j4m2-1', pre: true, type: 'qcm', q: 'LAG(ca) OVER (ORDER BY mois) sur la première ligne renvoie…', choices: ['0', 'Le ca du dernier mois', 'NULL (sauf défaut fourni)', 'Erreur'], answer: 2, why: 'Pas de ligne précédente → NULL, ou le 3e argument par défaut : LAG(ca, 1, 0). La croissance du 1er mois doit être traitée explicitement (NULL ou 0 selon le métier).' },
        { id: 'q-j4m2-2', type: 'qcm', q: 'Suivi des augmentations : LAG(montant) sans PARTITION BY employe_id produit…', choices: ['Le bon résultat', 'Une comparaison au salaire d’un AUTRE employé aux frontières', 'NULL partout', 'Une erreur'], answer: 1, why: 'Sans partition, la fenêtre traverse tous les employés triés ensemble : la 1re ligne de Hugo se compare à la dernière de Léa. Bug silencieux typique de revue de code.' },
        { id: 'q-j4m2-3', type: 'flash', q: 'Formule du taux de croissance mensuel robuste à la division par zéro.', a: '1.0 * ca / NULLIF(LAG(ca) OVER (ORDER BY mois), 0) - 1 — NULLIF évite l’explosion, le 1.0 force le décimal, le résultat est NULL quand il n’y a pas de référence.' },
        { id: 'q-j4m2-4', type: 'flash', q: 'Pourquoi LAST_VALUE surprend-il avec le frame par défaut, et par quoi le remplacer ?', a: 'Frame par défaut = début de partition → ligne COURANTE : LAST_VALUE renvoie la ligne courante. Étendre le frame à UNBOUNDED FOLLOWING, ou utiliser FIRST_VALUE avec l’ORDER BY inversé.' },
      ],
    },
    {
      id: 'j4m3',
      titre: 'Agrégats fenêtrés, frames, cumuls',
      notions: ['frames-cumuls'],
      minutes: 50,
      lecon: `### Agrégat + ORDER BY dans la fenêtre = cumul
\`\`\`sql
SUM(ca)  OVER (ORDER BY mois)                          -- cumul depuis le début
SUM(ca)  OVER (PARTITION BY canal ORDER BY mois)       -- cumul par canal
AVG(ca)  OVER (ORDER BY mois ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) -- moyenne mobile 3 mois
\`\`\`
Dès qu'un agrégat fenêtré a un ORDER BY, il devient « courant » (running) : chaque ligne voit le calcul du début de la partition jusqu'à elle.

### Le frame : la fenêtre dans la fenêtre
\`ROWS BETWEEN a AND b\` découpe précisément :
- \`UNBOUNDED PRECEDING AND CURRENT ROW\` : défaut avec ORDER BY (cumul).
- \`2 PRECEDING AND CURRENT ROW\` : glissante de 3 lignes.
- \`UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\` : toute la partition (utile pour LAST_VALUE, parts du total).
! Subtilité d'expert : le défaut est \`RANGE\`, pas \`ROWS\`. RANGE regroupe les ÉGALITÉS de l'ORDER BY : deux lignes au même mois entrent ENSEMBLE dans le cumul (paliers). Pour un cumul ligne à ligne strict : écris \`ROWS\` explicitement. Question piège d'entretien senior.

### Part du total (percent of total)
\`\`\`sql
SELECT canal, ca,
       1.0 * ca / SUM(ca) OVER () AS part_globale,
       1.0 * ca / SUM(ca) OVER (PARTITION BY mois) AS part_du_mois
FROM ca_par_canal_mois;
\`\`\`
\`SUM() OVER ()\` sans rien = total général répété sur chaque ligne : ratios sans re-jointure.

### Fenêtres nommées (propreté)
\`\`\`sql
SELECT …, SUM(ca) OVER w, AVG(ca) OVER w
FROM t WINDOW w AS (PARTITION BY canal ORDER BY mois);
\`\`\`
Une définition, plusieurs usages : moins d'erreurs de copier-coller (supporté SQLite/PostgreSQL).`,
      quiz: [
        { id: 'q-j4m3-1', pre: true, type: 'qcm', q: 'SUM(ca) OVER (ORDER BY mois) avec DEUX lignes sur le même mois : que fait le frame par défaut ?', choices: ['Cumule ligne à ligne', 'Les deux lignes reçoivent le MÊME cumul (RANGE groupe les égalités)', 'Erreur', 'Ignore la seconde'], answer: 1, why: 'Défaut = RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW : « current row » inclut ses pairs (même valeur d’ORDER BY). Pour un cumul strict ligne à ligne : ROWS.' },
        { id: 'q-j4m3-2', type: 'flash', q: 'Écris la fenêtre d’une moyenne mobile sur 7 lignes.', a: 'AVG(x) OVER (ORDER BY jour ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) — 6 précédentes + courante = 7. Partition d’abord si c’est par entité.' },
        { id: 'q-j4m3-3', type: 'qcm', q: 'La part de chaque canal dans le CA total, sans sous-requête :', choices: ['ca / SUM(ca)', '1.0 * ca / SUM(ca) OVER ()', 'ca / SUM(ca) GROUP BY canal', 'RATIO(ca)'], answer: 1, why: 'SUM(ca) OVER () répète le total général sur chaque ligne. Le 1.0 évite la division entière. Version par groupe : PARTITION BY dans le OVER.' },
        { id: 'q-j4m3-4', type: 'flash', q: 'À quoi sert la clause WINDOW w AS (…) ?', a: 'Nommer une fenêtre réutilisée par plusieurs fonctions du même SELECT : une seule définition de partition/tri, zéro divergence de copier-coller.' },
      ],
    },
    {
      id: 'j4m4',
      titre: 'Gaps & islands : séquences et streaks',
      notions: ['gaps-islands'],
      minutes: 55,
      lecon: `### Le problème
« Plus longue série de jours consécutifs d'activité d'un utilisateur », « périodes ininterrompues d'abonnement », « trous dans les numéros de facture ». Détecter des BLOCS consécutifs (îles) et des TROUS (gaps) dans une séquence. Question d'entretien data/senior par excellence.

### L'astuce fondatrice : la différence de rangs
Pour des jours consécutifs, \`jour - ROW_NUMBER()\` est CONSTANT à l'intérieur d'une île :
\`\`\`sql
WITH s AS (
  SELECT DISTINCT utilisateur_id, jour FROM sessions
),
marque AS (
  SELECT utilisateur_id, jour,
         date(jour, '-' || ROW_NUMBER() OVER (PARTITION BY utilisateur_id ORDER BY jour) || ' day') AS grp
  FROM s
)
SELECT utilisateur_id, MIN(jour) AS debut, MAX(jour) AS fin, COUNT(*) AS longueur
FROM marque
GROUP BY utilisateur_id, grp;
\`\`\`
Jour qui avance de 1 + rang qui avance de 1 → la différence ne bouge pas ; un trou décale la différence → nouveau groupe. Le DISTINCT initial est vital (deux sessions le même jour casseraient la magie).

### Variante moderne : le compteur de ruptures
\`\`\`sql
WITH d AS (
  SELECT utilisateur_id, jour,
         CASE WHEN julianday(jour) - julianday(LAG(jour) OVER (PARTITION BY utilisateur_id ORDER BY jour)) = 1
              THEN 0 ELSE 1 END AS rupture
  FROM (SELECT DISTINCT utilisateur_id, jour FROM sessions)
),
g AS (
  SELECT *, SUM(rupture) OVER (PARTITION BY utilisateur_id ORDER BY jour) AS ile
  FROM d
)
SELECT utilisateur_id, MIN(jour), MAX(jour), COUNT(*) FROM g GROUP BY utilisateur_id, ile;
\`\`\`
LAG détecte chaque rupture (écart ≠ 1 jour), le SUM cumulé numérote les îles. Plus verbeux, mais généralisable à N'IMPORTE quelle définition de rupture (écart > 30 min, changement de statut, nouveau plan…). C'est la version à maîtriser.

### Trous (gaps)
Les trous sont les intervalles entre la fin d'une île et le début de la suivante : \`LEAD(debut) OVER (…) \` sur les îles agrégées, ou directement LAG sur les valeurs pour lister « après X, il manque X+1 ».

> Même famille : sessionisation (grouper des événements séparés de < 30 min en « sessions ») — remplace « = 1 jour » par « < 30 minutes » dans la condition de rupture.`,
      quiz: [
        { id: 'q-j4m4-1', pre: true, type: 'qcm', q: 'Pourquoi jour - ROW_NUMBER() est-il constant dans une suite de jours consécutifs ?', choices: ['Hasard arithmétique exploitable', 'Les deux progressent de 1 à chaque ligne : leur différence est invariante ; un trou la décale', 'Parce que ROW_NUMBER repart à 1', 'Ce n’est vrai qu’en SQLite'], answer: 1, why: 'Suite consécutive : jour +1 et rang +1 → différence stable = identifiant d’île. Trou : jour saute de k>1, le rang de 1 → nouvelle constante.' },
        { id: 'q-j4m4-2', type: 'qcm', q: 'Dans la version LAG + SUM(rupture), que représente le SUM cumulé ?', choices: ['La longueur de l’île', 'Le numéro d’île (il s’incrémente à chaque rupture)', 'Le nombre de trous', 'Le rang dans l’île'], answer: 1, why: 'Chaque rupture ajoute 1 : toutes les lignes d’une même île partagent le même total cumulé → clé de GROUP BY des îles.' },
        { id: 'q-j4m4-3', type: 'flash', q: 'Pourquoi dédupliquer (DISTINCT utilisateur_id, jour) avant un gaps & islands sur les jours ?', a: 'Deux sessions le même jour créeraient deux lignes : ROW_NUMBER avancerait sans que le jour avance, cassant la constance de la différence (fausses ruptures).' },
        { id: 'q-j4m4-4', type: 'flash', q: 'Adapte le pattern à la sessionisation d’événements (coupure 30 min).', a: 'rupture = CASE WHEN ts - LAG(ts) ≤ 30 min THEN 0 ELSE 1 END (par utilisateur, trié par ts) ; SUM(rupture) OVER (…) numérote les sessions ; GROUP BY pour début/fin/durée/nb événements.' },
      ],
    },
  ],
};
