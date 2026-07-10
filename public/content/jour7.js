// Jour 7 — Synthèse expert : analytique produit, pivots, JSON, examen final.
export const JOUR7 = {
  n: 7,
  titre: 'Synthèse expert',
  pitch: 'Funnels, cohortes, pivots, JSON : les requêtes qu\'on attend d\'un senior — puis l\'examen final.',
  modules: [
    {
      id: 'j7m1',
      titre: 'Analytique produit : funnel, rétention, cohortes',
      notions: ['analytique'],
      minutes: 55,
      lecon: `### Funnel de conversion
« Sur les inscrits, combien créent un projet, combien exportent, combien paient ? » — un LEFT JOIN par étape sur l'événement MINIMAL de chaque utilisateur, ou plus simple : des agrégats conditionnels sur un GROUP BY utilisateur :
\`\`\`sql
WITH parcours AS (
  SELECT utilisateur_id,
         MIN(CASE WHEN type = 'projet_cree' THEN ts END) AS t_projet,
         MIN(CASE WHEN type = 'export'      THEN ts END) AS t_export,
         MIN(CASE WHEN type = 'paiement'    THEN ts END) AS t_paiement
  FROM evenements GROUP BY utilisateur_id
)
SELECT COUNT(*)                                        AS inscrits,
       COUNT(t_projet)                                 AS ont_cree,
       COUNT(CASE WHEN t_export  > t_projet THEN 1 END) AS ont_exporte_apres,
       COUNT(CASE WHEN t_paiement > t_export THEN 1 END) AS ont_paye_apres
FROM parcours;
\`\`\`
MIN(CASE …) = « premier événement de ce type » ; l'ordre temporel (\`t_export > t_projet\`) impose un VRAI funnel séquentiel, pas juste des compteurs.

### Rétention (J+7)
« Quelle part des inscrits d'un mois revient la semaine suivante ? » : EXISTS d'une session dans [signup+1, signup+7] :
\`\`\`sql
SELECT strftime('%Y-%m', u.date_signup) AS cohorte,
       COUNT(*) AS inscrits,
       COUNT(CASE WHEN EXISTS (
         SELECT 1 FROM sessions s
         WHERE s.utilisateur_id = u.id
           AND s.jour >  u.date_signup
           AND s.jour <= date(u.date_signup, '+7 day')) THEN 1 END) AS retenus_j7
FROM utilisateurs u GROUP BY cohorte;
\`\`\`

### Cohortes d'activité
La matrice classique « cohorte × mois relatif » = GROUP BY (mois d'inscription, mois d'activité) avec un écart calculé. En SQL pur, on la produit en format long (une ligne par cohorte × offset) puis on pivote (module suivant) si on veut le tableau.

> Ces trois requêtes sont les épreuves types des entretiens data/backend senior : entraîne-toi à les REDÉRIVER, pas à les réciter.`,
      quiz: [
        { id: 'q-j7m1-1', pre: true, type: 'qcm', q: 'Dans le funnel, pourquoi MIN(CASE WHEN type=\'export\' THEN ts END) plutôt que COUNT ?', choices: ['Plus rapide', 'On veut LA date du premier export pour vérifier l’ordre des étapes', 'COUNT est interdit avec CASE', 'Pour éviter les NULL'], answer: 1, why: 'Le funnel séquentiel compare des INSTANTS (export après création). MIN(CASE…) extrait le premier ts de chaque type ; COUNT ne permettrait pas d’ordonner les étapes.' },
        { id: 'q-j7m1-2', type: 'qcm', q: 'Rétention J+7 : pourquoi s.jour > u.date_signup (strict) ?', choices: ['Erreur, il faut >=', 'La session du jour d’inscription ne prouve pas un RETOUR', 'Pour la performance', 'À cause des NULL'], answer: 1, why: 'Revenir = se reconnecter APRÈS le jour zéro. Inclure le jour d’inscription gonflerait artificiellement la rétention (visite d’onboarding).' },
        { id: 'q-j7m1-3', type: 'flash', q: 'Définis « cohorte » en une phrase et donne la clé de regroupement type.', a: 'Groupe d’utilisateurs partageant une date de départ commune (mois d’inscription) qu’on suit dans le temps relatif ; clé : strftime(\'%Y-%m\', date_signup) × offset de période.' },
        { id: 'q-j7m1-4', type: 'flash', q: 'Pourquoi produire les cohortes en format LONG avant tout pivot ?', a: 'Le long (cohorte, offset, valeur) est agrégeable, testable et stable ; le pivot n’est qu’une mise en forme finale. On sépare calcul et présentation.' },
      ],
    },
    {
      id: 'j7m2',
      titre: 'Pivot, dépivot, rapports',
      notions: ['pivot'],
      minutes: 40,
      lecon: `### Pivot : lignes → colonnes
Le SQL standard n'a pas d'opérateur PIVOT portable : on pivote avec des agrégats conditionnels (revois j1m3, c'est le même muscle) :
\`\`\`sql
SELECT strftime('%Y-%m', o.date_commande) AS mois,
       ROUND(SUM(CASE WHEN c.segment = 'pro'   THEN l.quantite * l.prix_unitaire END), 2) AS ca_pro,
       ROUND(SUM(CASE WHEN c.segment = 'perso' THEN l.quantite * l.prix_unitaire END), 2) AS ca_perso,
       ROUND(SUM(CASE WHEN c.segment IS NULL   THEN l.quantite * l.prix_unitaire END), 2) AS ca_inconnu
FROM commandes o
JOIN clients c ON c.id = o.client_id
JOIN lignes_commande l ON l.commande_id = o.id
GROUP BY mois ORDER BY mois;
\`\`\`
Une colonne = un CASE. Les colonnes doivent être CONNUES à l'écriture (SQL est statiquement typé en colonnes) ; un pivot « dynamique » se génère côté application ou via du SQL généré.

### Dépivot : colonnes → lignes
L'inverse (des colonnes q1, q2, q3, q4 vers des lignes trimestre/valeur) : UNION ALL de N SELECT, un par colonne :
\`\`\`sql
SELECT id, 'q1' AS trimestre, q1 AS valeur FROM budget
UNION ALL SELECT id, 'q2', q2 FROM budget
UNION ALL SELECT id, 'q3', q3 FROM budget
UNION ALL SELECT id, 'q4', q4 FROM budget;
\`\`\`
(PostgreSQL : LATERAL + VALUES rend ça plus élégant ; le UNION ALL reste l'outil portable.)

### Totaux et sous-totaux
Ligne « Total » : UNION ALL d'une requête d'ensemble, ou GROUPING SETS/ROLLUP (PostgreSQL, non SQLite). Portable : deux requêtes unies, avec une colonne de tri pour garder le total en bas.

> Règle des rapports : calcule en LONG, pivote au DERNIER moment, documente les colonnes fantômes (segment NULL → « inconnu » explicite).`,
      quiz: [
        { id: 'q-j7m2-1', pre: true, type: 'qcm', q: 'Pourquoi n’existe-t-il pas de pivot « automatique » portable où les colonnes sortent des données ?', choices: ['Personne n’y a pensé', 'SQL exige des colonnes connues à la compilation de la requête', 'C’est réservé à Oracle', 'Question de performance'], answer: 1, why: 'Le schéma de sortie d’une requête SQL est statique. Un pivot dont les colonnes dépendent des valeurs demande du SQL GÉNÉRÉ (application, procédure) ou l’opérateur propriétaire du moteur.' },
        { id: 'q-j7m2-2', type: 'flash', q: 'Le squelette du dépivot portable de 3 colonnes ?', a: 'SELECT clé, \'col1\' AS nom, col1 AS valeur FROM t UNION ALL SELECT clé, \'col2\', col2 FROM t UNION ALL SELECT clé, \'col3\', col3 FROM t.' },
        { id: 'q-j7m2-3', type: 'qcm', q: 'Dans le pivot par CASE, que contient ca_pro pour un mois sans aucune vente pro ?', choices: ['0', 'NULL', 'La ligne disparaît', 'Erreur'], answer: 1, why: 'SUM d’un ensemble vide (tous les CASE à NULL) = NULL. Pour un rapport propre : COALESCE(SUM(CASE…), 0).' },
        { id: 'q-j7m2-4', type: 'flash', q: 'Pourquoi « calculer en long, pivoter en dernier » ?', a: 'Le format long reste agrégeable/filtrable/testable et alimente n’importe quelle présentation ; le pivot fige des colonnes. On sépare la logique (stable) de la mise en page (volatile).' },
      ],
    },
    {
      id: 'j7m3',
      titre: 'JSON et données semi-structurées',
      notions: ['json'],
      minutes: 40,
      lecon: `### Pourquoi du JSON en base
Attributs variables (options produit), payloads d'événements, intégrations : une colonne JSON évite 40 colonnes NULL. Contrat senior : le RELATIONNEL pour ce qu'on filtre/joint/contraint, le JSON pour le VARIABLE.

### SQLite : json_extract et l'opérateur ->>
\`\`\`sql
SELECT json_extract(meta, '$.navigateur')      AS navigateur,
       meta ->> '$.version'                     AS version   -- ->> extrait en texte (3.38+)
FROM evenements_bruts
WHERE json_extract(meta, '$.pays') = 'FR';
\`\`\`
PostgreSQL : \`meta ->> 'navigateur'\` (jsonb), \`@>\` pour le containment, index GIN pour chercher DANS le JSON. Concepts identiques : extraire, filtrer, typer.

### Déplier un tableau JSON : json_each
\`\`\`sql
-- panier stocké en JSON : [{"produit_id":3,"qte":2}, …]
SELECT p.id, je.value ->> '$.produit_id' AS produit_id,
       CAST(je.value ->> '$.qte' AS INTEGER) AS qte
FROM paniers p, json_each(p.contenu) je;   -- 1 ligne JSON → N lignes SQL
\`\`\`
\`json_each\` est une table-valued function : c'est le « dépivot » du JSON. Une fois déplié, tout le SQL classique s'applique (jointures, agrégats, fenêtres).

### Construire du JSON en sortie
\`json_object('id', id, 'nom', nom)\`, \`json_group_array(…)\` (SQLite) / \`json_agg\` (PostgreSQL) : produire une API-ready payload directement en SQL — pratique pour les endpoints en lecture.

! Les valeurs extraites sortent en TEXTE : CAST avant tri/calcul numérique, sinon '10' < '9'.`,
      quiz: [
        { id: 'q-j7m3-1', pre: true, type: 'qcm', q: 'Quand choisir une colonne JSON plutôt que des colonnes classiques ?', choices: ['Toujours, c’est moderne', 'Pour des attributs variables/rares qu’on ne filtre ni ne contraint au cœur du modèle', 'Pour les clés étrangères', 'Pour les montants'], answer: 1, why: 'Le relationnel garde ce qui est structurant (filtres, jointures, contraintes) ; le JSON absorbe la variabilité. Inverser les deux mène soit à 40 colonnes NULL, soit à un modèle infiltrable.' },
        { id: 'q-j7m3-2', type: 'flash', q: 'À quoi sert json_each et quel est son équivalent conceptuel relationnel ?', a: 'Déplier un tableau JSON en lignes (table-valued function) : l’équivalent du dépivot — après lui, jointures/agrégats/fenêtres classiques.' },
        { id: 'q-j7m3-3', type: 'qcm', q: 'ORDER BY meta ->> \'$.score\' trie 9 avant 10. Pourquoi ?', choices: ['Bug SQLite', 'L’extraction renvoie du TEXTE : tri lexicographique. CAST en entier requis', 'Le JSON est corrompu', 'Il faut un index'], answer: 1, why: '\'10\' < \'9\' en texte. CAST(meta ->> \'$.score\' AS INTEGER) rétablit l’ordre numérique. Piège récurrent des exports JSON.' },
        { id: 'q-j7m3-4', type: 'flash', q: 'Comment PostgreSQL rend-il les recherches dans le JSON rapides ?', a: 'Type jsonb + index GIN (containment @>, existence de clés). En SQLite : index d’expression sur json_extract(col, \'$.champ\') pour un chemin précis.' },
      ],
    },
    {
      id: 'j7m4',
      titre: 'Examen final',
      notions: ['analytique', 'fenetres-rang', 'anti-semi', 'cte'],
      minutes: 120,
      examen: true,
      lecon: `### Les règles
- **8 exercices**, tirés de TOUT le programme, orientés cas d'entreprise. Plusieurs combinent 2 à 3 notions.
- **Sans aide** : pas d'indices, pas de solution visible pendant l'épreuve.
- **Chrono indicatif : 2 h.** Le temps est enregistré à titre de comparaison senior (un senior boucle en 60-90 min).
- Chaque exercice se valide par exécution réelle : résultat juste = point.
- **Seuil senior : 80 %** (et une maîtrise globale ≥ 65 % sur la carte des notions).

### Conseils de passage
1. Lis l'énoncé DEUX fois ; identifie les notions cachées (« tous » → division ; « par groupe » → fenêtre ou GROUP BY ; « consécutif » → gaps & islands).
2. Écris le squelette (FROM/JOIN) avant les colonnes.
3. Vérifie les pièges rituels : NULL, fan-out, ON vs WHERE, COUNT(*) vs COUNT(col), RANGE vs ROWS.
4. Un résultat vide ou énorme = suspect : contrôle avec un COUNT intermédiaire.

Quand tu es prêt, lance l'examen depuis cette page. Tu peux le repasser (nouvel essai écrase l'ancien) — vise le sans-faute.`,
      quiz: [],
    },
  ],
};
