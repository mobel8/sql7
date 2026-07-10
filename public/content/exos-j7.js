// Exercices du jour 7 — Analytique produit, pivot, JSON.
export const EXOS_J7 = [
  {
    id: 'e-j7-01', module: 'j7m1', niveau: 4, notions: ['analytique', 'case'], dataset: 'saas',
    titre: 'Le funnel d’activation',
    contexte: 'Réunion produit : « sur tous les inscrits, combien ont créé un projet, combien ont exporté APRÈS leur premier projet, combien ont payé APRÈS leur premier export ? »',
    consigne: 'En une ligne : inscrits (tous les utilisateurs), ont_cree (au moins un projet_cree), ont_exporte (premier export postérieur au premier projet_cree), ont_paye (premier paiement postérieur au premier export). Colonnes : inscrits, ont_cree, ont_exporte, ont_paye.',
    hints: [
      'CTE parcours : par utilisateur, MIN(CASE WHEN type=… THEN ts END) pour chaque étape.',
      'Étape séquentielle = comparaison de timestamps : t_export > t_projet.',
      'COUNT(colonne) ne compte que les non-NULL : COUNT(t_projet) = « ont créé ».',
    ],
    solution: `WITH parcours AS (
  SELECT u.id,
         MIN(CASE WHEN e.type = 'projet_cree' THEN e.ts END) AS t_projet,
         MIN(CASE WHEN e.type = 'export'      THEN e.ts END) AS t_export,
         MIN(CASE WHEN e.type = 'paiement'    THEN e.ts END) AS t_paiement
  FROM utilisateurs u
  LEFT JOIN evenements e ON e.utilisateur_id = u.id
  GROUP BY u.id
)
SELECT COUNT(*) AS inscrits,
       COUNT(t_projet) AS ont_cree,
       COUNT(CASE WHEN t_export > t_projet THEN 1 END) AS ont_exporte,
       COUNT(CASE WHEN t_paiement > t_export THEN 1 END) AS ont_paye
FROM parcours`,
    check: { type: 'select' },
  },
  {
    id: 'e-j7-02', module: 'j7m1', niveau: 4, notions: ['analytique', 'anti-semi', 'dates'], dataset: 'saas',
    titre: 'Rétention J+7 par cohorte',
    contexte: 'Le board suit UNE métrique produit : « pour chaque mois d’inscription, quelle part des inscrits est revenue dans les 7 jours ? »',
    consigne: 'Par mois d’inscription (AAAA-MM) : le nombre d’inscrits, le nombre de retenus (au moins une session STRICTEMENT après le jour d’inscription et au plus à J+7), et le taux arrondi à 1 décimale. Colonnes : cohorte, inscrits, retenus, taux_pct. Ordre chronologique (l’ordre compte).',
    orderMatters: true,
    hints: [
      'EXISTS d’une session s : s.jour > u.date_signup AND s.jour <= date(u.date_signup, \'+7 day\').',
      'retenus = COUNT(CASE WHEN EXISTS(…) THEN 1 END) ; taux = ROUND(100.0 * retenus / inscrits, 1).',
    ],
    solution: `SELECT strftime('%Y-%m', u.date_signup) AS cohorte,
       COUNT(*) AS inscrits,
       COUNT(CASE WHEN EXISTS (
         SELECT 1 FROM sessions s
         WHERE s.utilisateur_id = u.id
           AND s.jour > u.date_signup
           AND s.jour <= date(u.date_signup, '+7 day')) THEN 1 END) AS retenus,
       ROUND(100.0 * COUNT(CASE WHEN EXISTS (
         SELECT 1 FROM sessions s
         WHERE s.utilisateur_id = u.id
           AND s.jour > u.date_signup
           AND s.jour <= date(u.date_signup, '+7 day')) THEN 1 END) / COUNT(*), 1) AS taux_pct
FROM utilisateurs u
GROUP BY cohorte
ORDER BY cohorte`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j7-03', module: 'j7m1', niveau: 4, notions: ['analytique', 'dates', 'cte'], dataset: 'saas',
    titre: 'Matrice de cohortes (format long)',
    contexte: 'Data viz : « produis la matrice cohorte × mois relatif en format long, le front fera le tableau. »',
    consigne: 'Pour chaque cohorte d’inscription (mois AAAA-MM) et chaque offset de mois (0 = mois d’inscription) : le nombre d’utilisateurs DISTINCTS de la cohorte actifs (au moins une session) ce mois-là. Limite aux offsets 0 à 3. Colonnes : cohorte, offset_mois, actifs. Ordre (cohorte, offset_mois) — l’ordre compte.',
    orderMatters: true,
    hints: [
      'offset = (année(session) - année(signup)) * 12 + (mois(session) - mois(signup)) via strftime %Y et %m castés.',
      'JOIN sessions sur l’utilisateur, GROUP BY cohorte + offset, COUNT(DISTINCT utilisateur_id).',
    ],
    solution: `SELECT strftime('%Y-%m', u.date_signup) AS cohorte,
       (CAST(strftime('%Y', s.jour) AS INTEGER) - CAST(strftime('%Y', u.date_signup) AS INTEGER)) * 12
       + (CAST(strftime('%m', s.jour) AS INTEGER) - CAST(strftime('%m', u.date_signup) AS INTEGER)) AS offset_mois,
       COUNT(DISTINCT u.id) AS actifs
FROM utilisateurs u
JOIN sessions s ON s.utilisateur_id = u.id
WHERE (CAST(strftime('%Y', s.jour) AS INTEGER) - CAST(strftime('%Y', u.date_signup) AS INTEGER)) * 12
      + (CAST(strftime('%m', s.jour) AS INTEGER) - CAST(strftime('%m', u.date_signup) AS INTEGER)) BETWEEN 0 AND 3
GROUP BY cohorte, offset_mois
ORDER BY cohorte, offset_mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j7-04', module: 'j7m2', niveau: 3, notions: ['pivot', 'case'], dataset: 'boutique',
    titre: 'CA par segment, en colonnes',
    contexte: 'Le DAF veut SA présentation : « une ligne par mois 2026, une colonne par segment client (pro, perso, inconnu). »',
    consigne: 'Par mois 2026 (commandes livrées) : le CA remisé pivoté en 3 colonnes de segments, chaque montant arrondi à 2 et 0 si vide. Colonnes : mois, ca_pro, ca_perso, ca_inconnu. Ordre chronologique (l’ordre compte).',
    orderMatters: true,
    hints: [
      'JOIN clients pour le segment ; pivot = SUM(CASE WHEN segment = \'pro\' THEN montant END).',
      'segment NULL → colonne ca_inconnu (CASE WHEN segment IS NULL).',
      'COALESCE(ROUND(SUM(...), 2), 0) pour éviter les NULL de mois sans segment.',
    ],
    solution: `SELECT strftime('%Y-%m', o.date_commande) AS mois,
       COALESCE(ROUND(SUM(CASE WHEN c.segment = 'pro'   THEN l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0) END), 2), 0) AS ca_pro,
       COALESCE(ROUND(SUM(CASE WHEN c.segment = 'perso' THEN l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0) END), 2), 0) AS ca_perso,
       COALESCE(ROUND(SUM(CASE WHEN c.segment IS NULL   THEN l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0) END), 2), 0) AS ca_inconnu
FROM commandes o
JOIN clients c ON c.id = o.client_id
JOIN lignes_commande l ON l.commande_id = o.id
WHERE o.statut = 'livree'
  AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
GROUP BY mois
ORDER BY mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j7-05', module: 'j7m2', niveau: 3, notions: ['pivot'], dataset: 'boutique',
    titre: 'Dépivot budget',
    contexte: 'Le contrôleur reçoit un budget en colonnes trimestrielles et doit l’injecter dans l’outil BI qui n’accepte que le format long.',
    consigne: 'À partir de la CTE fournie ci-dessous (garde-la telle quelle), produis le format long : une ligne par (departement, trimestre, montant), trimestres \'T1\'..\'T4\', ordre (departement, trimestre) — l’ordre compte.\n\nWITH budget(departement, t1, t2, t3, t4) AS (VALUES (\'Ingénierie\', 600, 620, 640, 660), (\'Ventes\', 300, 310, 320, 330), (\'Marketing\', 175, 175, 180, 170))',
    orderMatters: true,
    hints: [
      'UNION ALL de 4 SELECT, un par colonne, chacun étiquetant son trimestre.',
      'Garde la CTE budget en tête de requête, puis les UNION ALL en dessous.',
    ],
    solution: `WITH budget(departement, t1, t2, t3, t4) AS (
  VALUES ('Ingénierie', 600, 620, 640, 660), ('Ventes', 300, 310, 320, 330), ('Marketing', 175, 175, 180, 170)
)
SELECT departement, 'T1' AS trimestre, t1 AS montant FROM budget
UNION ALL SELECT departement, 'T2', t2 FROM budget
UNION ALL SELECT departement, 'T3', t3 FROM budget
UNION ALL SELECT departement, 'T4', t4 FROM budget
ORDER BY departement, trimestre`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j7-06', module: 'j7m3', niveau: 4, notions: ['json'], dataset: 'boutique',
    titre: 'Déplier un panier JSON',
    contexte: 'L’app mobile envoie les paniers abandonnés en JSON. Le merchandising veut les valoriser : « croise ce panier avec le catalogue. »',
    consigne: 'Déplie ce panier JSON — \'[{"produit_id": 3, "qte": 2}, {"produit_id": 15, "qte": 1}, {"produit_id": 27, "qte": 4}]\' — avec json_each, joins produits, et calcule la valeur de chaque ligne (qte × prix, arrondie à 2). Colonnes : produit_id, nom, qte, valeur. Ordre produit_id croissant (l’ordre compte).',
    orderMatters: true,
    hints: [
      'FROM json_each(\'[…]\') je JOIN produits p ON p.id = je.value ->> \'$.produit_id\'.',
      'CAST les extractions en INTEGER avant le calcul.',
    ],
    solution: `SELECT p.id AS produit_id, p.nom,
       CAST(je.value ->> '$.qte' AS INTEGER) AS qte,
       ROUND(CAST(je.value ->> '$.qte' AS INTEGER) * p.prix, 2) AS valeur
FROM json_each('[{"produit_id": 3, "qte": 2}, {"produit_id": 15, "qte": 1}, {"produit_id": 27, "qte": 4}]') je
JOIN produits p ON p.id = CAST(je.value ->> '$.produit_id' AS INTEGER)
ORDER BY p.id`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j7-07', module: 'j7m3', niveau: 3, notions: ['json', 'fenetres-rang'], dataset: 'boutique',
    titre: 'Payload API en SQL',
    contexte: 'L’endpoint « top ventes » veut recevoir directement un JSON : « le top 3 des produits par quantité vendue (livré), en tableau JSON ordonné. »',
    consigne: 'Une seule ligne, une seule colonne top3 : un tableau JSON de 3 objets {"nom": …, "qte": …} ordonné par quantité décroissante (départage nom croissant). Utilise json_group_array + json_object.',
    hints: [
      'CTE top : SUM(quantite) par produit, ORDER BY qte DESC, nom LIMIT 3.',
      'SELECT json_group_array(json_object(\'nom\', nom, \'qte\', qte)) FROM top — l’ordre de la CTE est préservé.',
    ],
    solution: `WITH top AS (
  SELECT p.nom, SUM(l.quantite) AS qte
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p ON p.id = l.produit_id
  WHERE o.statut = 'livree'
  GROUP BY p.nom
  ORDER BY qte DESC, p.nom
  LIMIT 3
)
SELECT json_group_array(json_object('nom', nom, 'qte', qte)) AS top3
FROM top`,
    check: { type: 'select' },
  },
  {
    id: 'e-j7-08', module: 'j7m1', niveau: 3, notions: ['analytique', 'dates'], dataset: 'saas',
    titre: 'MRR à date',
    contexte: 'Investisseurs : « le MRR exact au 1er juin 2026, ventilé par plan. »',
    consigne: 'Par plan : le nombre d’abonnements ACTIFS au 2026-06-01 (commencés au plus tard ce jour, pas encore terminés à ce jour — date_fin NULL ou > 2026-06-01) et leur MRR total. Colonnes : plan, nb, mrr_total.',
    hints: [
      'Actif à la date D : date_debut <= D AND (date_fin IS NULL OR date_fin > D).',
    ],
    solution: `SELECT plan, COUNT(*) AS nb, SUM(mrr) AS mrr_total
FROM abonnements
WHERE date_debut <= '2026-06-01'
  AND (date_fin IS NULL OR date_fin > '2026-06-01')
GROUP BY plan`,
    check: { type: 'select' },
  },
];
