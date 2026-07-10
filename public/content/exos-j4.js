// Exercices du jour 4 — Fonctions fenêtres.
export const EXOS_J4 = [
  {
    id: 'e-j4-01', module: 'j4m1', niveau: 2, notions: ['fenetres-rang'], dataset: 'entreprise',
    titre: 'Classement salarial par département',
    contexte: 'Benchmark interne : chaque salaire ACTUEL classé au sein de son département.',
    consigne: 'Pour les employés en poste : nom, departement_id, salaire actuel et rang DENSE_RANK décroissant dans le département. Colonnes : nom, departement_id, salaire, rang.',
    hints: [
      'Salaire actuel : ROW_NUMBER() par employé trié date_effet DESC = 1 (CTE), ou MAX(date_effet) corrélé.',
      'Puis DENSE_RANK() OVER (PARTITION BY departement_id ORDER BY montant DESC).',
    ],
    solution: `WITH actuels AS (
  SELECT e.id, e.nom, e.departement_id, s.montant,
         ROW_NUMBER() OVER (PARTITION BY e.id ORDER BY s.date_effet DESC) AS rn
  FROM employes e
  JOIN salaires s ON s.employe_id = e.id
  WHERE e.date_depart IS NULL
)
SELECT nom, departement_id, montant AS salaire,
       DENSE_RANK() OVER (PARTITION BY departement_id ORDER BY montant DESC) AS rang
FROM actuels
WHERE rn = 1`,
    check: { type: 'select' },
  },
  {
    id: 'e-j4-02', module: 'j4m1', niveau: 3, notions: ['fenetres-rang'], dataset: 'boutique',
    titre: 'Top 3 par univers',
    contexte: 'Merchandising : « les 3 produits les plus vendus (en quantité) de chaque catégorie racine, pour la home. »',
    consigne: 'Par catégorie racine : les 3 produits au plus fort volume (quantités cumulées, commandes livrées). Égalités départagées par nom croissant. Colonnes : racine, nom, qte, rang. L’ordre (racine, rang) compte.',
    orderMatters: true,
    hints: [
      'Agrège d’abord les quantités par produit × racine (CTE), avec la jointure catégories enfant→parent.',
      'ROW_NUMBER() OVER (PARTITION BY racine ORDER BY qte DESC, nom) puis WHERE rn <= 3.',
      'ORDER BY racine, rang à la fin.',
    ],
    solution: `WITH ventes AS (
  SELECT r.nom AS racine, p.nom AS nom, SUM(l.quantite) AS qte
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p  ON p.id = l.produit_id
  JOIN categories c ON c.id = p.categorie_id
  JOIN categories r ON r.id = c.parent_id
  WHERE o.statut = 'livree'
  GROUP BY r.nom, p.nom
),
classement AS (
  SELECT racine, nom, qte,
         ROW_NUMBER() OVER (PARTITION BY racine ORDER BY qte DESC, nom) AS rang
  FROM ventes
)
SELECT racine, nom, qte, rang
FROM classement
WHERE rang <= 3
ORDER BY racine, rang`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-03', module: 'j4m1', niveau: 3, notions: ['fenetres-rang'], dataset: 'boutique',
    titre: 'La deuxième commande',
    contexte: 'Lifecycle marketing : « la 2e commande signe la fidélisation. Sors-la pour chaque client. »',
    consigne: 'Pour chaque client ayant au moins 2 commandes : sa 2e commande chronologique (départage par id croissant). Colonnes : client_id, commande_id, date_commande.',
    hints: [
      'ROW_NUMBER() OVER (PARTITION BY client_id ORDER BY date_commande, id) puis rn = 2.',
    ],
    solution: `WITH numerotees AS (
  SELECT client_id, id AS commande_id, date_commande,
         ROW_NUMBER() OVER (PARTITION BY client_id ORDER BY date_commande, id) AS rn
  FROM commandes
)
SELECT client_id, commande_id, date_commande
FROM numerotees
WHERE rn = 2`,
    check: { type: 'select' },
  },
  {
    id: 'e-j4-04', module: 'j4m1', niveau: 4, notions: ['fenetres-rang'], dataset: 'saas',
    titre: 'Dédoublonner les abonnements',
    contexte: 'La table abonnements garde l’historique (upgrades) : le CRM veut UNE ligne par utilisateur, son abonnement le plus récent.',
    consigne: 'Pour chaque utilisateur abonné : son abonnement à la date_debut la plus récente (départage id décroissant). Colonnes : utilisateur_id, plan, mrr, date_debut, date_fin.',
    hints: [
      'ROW_NUMBER() OVER (PARTITION BY utilisateur_id ORDER BY date_debut DESC, id DESC) = 1.',
    ],
    solution: `WITH ranked AS (
  SELECT utilisateur_id, plan, mrr, date_debut, date_fin,
         ROW_NUMBER() OVER (PARTITION BY utilisateur_id ORDER BY date_debut DESC, id DESC) AS rn
  FROM abonnements
)
SELECT utilisateur_id, plan, mrr, date_debut, date_fin
FROM ranked WHERE rn = 1`,
    check: { type: 'select' },
  },
  {
    id: 'e-j4-05', module: 'j4m2', niveau: 3, notions: ['lag-lead', 'dates'], dataset: 'boutique',
    titre: 'Croissance mensuelle du CA',
    contexte: 'Board mensuel : « CA remisé par mois de 2026 (livré), avec l’écart au mois précédent. »',
    consigne: 'Par mois 2026 : le CA (arrondi 2) et la variation vs mois précédent (arrondie 2, NULL pour janvier). Commandes livrées. Colonnes : mois, ca, variation. L’ordre chronologique compte.',
    orderMatters: true,
    hints: [
      'CTE ca_mois (strftime %Y-%m, SUM remisé), filtre 2026 + livree.',
      'variation = ca - LAG(ca) OVER (ORDER BY mois).',
      'Arrondis le CA dans la CTE pour que la variation soit cohérente.',
    ],
    solution: `WITH ca_mois AS (
  SELECT strftime('%Y-%m', o.date_commande) AS mois,
         ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut = 'livree'
    AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
  GROUP BY mois
)
SELECT mois, ca,
       ROUND(ca - LAG(ca) OVER (ORDER BY mois), 2) AS variation
FROM ca_mois
ORDER BY mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-06', module: 'j4m2', niveau: 4, notions: ['lag-lead'], dataset: 'boutique',
    titre: 'Rythme d’achat',
    contexte: 'CRM prédictif : « le délai moyen entre deux commandes, par client — pour détecter ceux qui décrochent. »',
    consigne: 'Pour les clients ayant au moins 3 commandes : le délai moyen en jours entre commandes consécutives, arrondi à 1 décimale. Colonnes : client_id, nb_commandes, delai_moyen.',
    hints: [
      'delta = julianday(date) - julianday(LAG(date) OVER (PARTITION BY client_id ORDER BY date, id)).',
      'AVG(delta) ignore le NULL de la première commande — parfait.',
      'HAVING COUNT(*) >= 3 sur le regroupement final.',
    ],
    solution: `WITH deltas AS (
  SELECT client_id,
         julianday(date_commande) - julianday(LAG(date_commande) OVER (
           PARTITION BY client_id ORDER BY date_commande, id)) AS delta
  FROM commandes
)
SELECT client_id, COUNT(*) AS nb_commandes, ROUND(AVG(delta), 1) AS delai_moyen
FROM deltas
GROUP BY client_id
HAVING COUNT(*) >= 3`,
    check: { type: 'select' },
  },
  {
    id: 'e-j4-07', module: 'j4m2', niveau: 4, notions: ['lag-lead'], dataset: 'entreprise', piege: true,
    titre: 'Piège : l’augmentation trans-employés',
    contexte: 'La requête « dernières augmentations » du contrôle de gestion sort des pourcentages délirants (+400 %). Un œil sur la fenêtre ?',
    starter: `-- ❌ à corriger : % de la dernière augmentation de chaque employé (chiffres aberrants)
WITH historique AS (
  SELECT employe_id, montant, date_effet,
         LAG(montant) OVER (ORDER BY date_effet) AS precedent,
         ROW_NUMBER() OVER (PARTITION BY employe_id ORDER BY date_effet DESC) AS rn
  FROM salaires
)
SELECT employe_id, montant, precedent,
       ROUND(100.0 * (montant - precedent) / precedent, 1) AS pct
FROM historique
WHERE rn = 1 AND precedent IS NOT NULL`,
    consigne: 'Pour chaque employé ayant au moins 2 lignes de salaire : sa dernière augmentation en pourcentage (dernier montant vs précédent), arrondie à 1 décimale. Colonnes : employe_id, montant, precedent, pct.',
    hints: [
      'Le LAG n’a pas de PARTITION BY employe_id : il compare au salaire d’un AUTRE employé.',
      'Ajoute PARTITION BY employe_id (et le même tri) dans le LAG.',
    ],
    solution: `WITH historique AS (
  SELECT employe_id, montant, date_effet,
         LAG(montant) OVER (PARTITION BY employe_id ORDER BY date_effet) AS precedent,
         ROW_NUMBER() OVER (PARTITION BY employe_id ORDER BY date_effet DESC) AS rn
  FROM salaires
)
SELECT employe_id, montant, precedent,
       ROUND(100.0 * (montant - precedent) / precedent, 1) AS pct
FROM historique
WHERE rn = 1 AND precedent IS NOT NULL`,
    check: { type: 'select' },
  },
  {
    id: 'e-j4-08', module: 'j4m3', niveau: 3, notions: ['frames-cumuls'], dataset: 'boutique',
    titre: 'CA cumulé par canal',
    contexte: 'Suivi d’objectifs annuels : « le CA 2026 cumulé mois par mois, par canal ».',
    consigne: 'Par canal et par mois 2026 : le CA du mois (arrondi 2) et le cumul depuis janvier (arrondi 2), commandes livrées. Colonnes : canal, mois, ca, cumul. L’ordre (canal, mois) compte.',
    orderMatters: true,
    hints: [
      'CTE ca par (canal, mois), puis SUM(ca) OVER (PARTITION BY canal ORDER BY mois).',
      'Arrondis le ca dans la CTE, le cumul dans le SELECT final.',
    ],
    solution: `WITH ca AS (
  SELECT o.canal, strftime('%Y-%m', o.date_commande) AS mois,
         ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut = 'livree'
    AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
  GROUP BY o.canal, mois
)
SELECT canal, mois, ca,
       ROUND(SUM(ca) OVER (PARTITION BY canal ORDER BY mois), 2) AS cumul
FROM ca
ORDER BY canal, mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-09', module: 'j4m3', niveau: 3, notions: ['frames-cumuls'], dataset: 'saas',
    titre: 'Charge lissée sur 7 jours',
    contexte: 'Ops : « le nombre de sessions par jour de mars 2026, avec une moyenne mobile 7 jours pour lisser les week-ends. »',
    consigne: 'Par jour de mars 2026 : le nombre de sessions et la moyenne mobile sur 7 lignes (6 précédentes + courante) arrondie à 2. Colonnes : jour, nb, mm7. L’ordre chronologique compte.',
    orderMatters: true,
    hints: [
      'CTE nb par jour (GROUP BY jour, filtre mars 2026).',
      'AVG(nb) OVER (ORDER BY jour ROWS BETWEEN 6 PRECEDING AND CURRENT ROW).',
    ],
    solution: `WITH par_jour AS (
  SELECT jour, COUNT(*) AS nb
  FROM sessions
  WHERE jour >= '2026-03-01' AND jour < '2026-04-01'
  GROUP BY jour
)
SELECT jour, nb,
       ROUND(AVG(nb) OVER (ORDER BY jour ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS mm7
FROM par_jour
ORDER BY jour`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-10', module: 'j4m3', niveau: 2, notions: ['frames-cumuls'], dataset: 'boutique',
    titre: 'Part de chaque univers',
    contexte: 'Slide direction : « le poids de chaque catégorie racine dans le CA livré, en pourcentage ».',
    consigne: 'Par catégorie racine : le CA livré (arrondi 2) et sa part du total en % (arrondie 1), sans sous-requête de total (fenêtre exigée). Colonnes : racine, ca, part_pct.',
    hints: [
      'Reprends l’agrégat par racine (e-j2-12), puis 100.0 * ca / SUM(ca) OVER ().',
    ],
    solution: `WITH ca_racine AS (
  SELECT r.nom AS racine,
         SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS ca
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p  ON p.id = l.produit_id
  JOIN categories c ON c.id = p.categorie_id
  JOIN categories r ON r.id = c.parent_id
  WHERE o.statut = 'livree'
  GROUP BY r.nom
)
SELECT racine, ROUND(ca, 2) AS ca,
       ROUND(100.0 * ca / SUM(ca) OVER (), 1) AS part_pct
FROM ca_racine`,
    check: { type: 'select' },
  },
  {
    id: 'e-j4-11', module: 'j4m4', niveau: 4, notions: ['gaps-islands'], dataset: 'saas',
    titre: 'Les plus longues séries d’activité',
    contexte: 'Gamification : « le record de jours CONSÉCUTIFS d’activité, par utilisateur — top 10 pour le hall of fame. »',
    consigne: 'Les 10 plus longues séries de jours consécutifs avec session (un utilisateur peut apparaître une fois : sa meilleure série). Départage : longueur décroissante puis utilisateur_id croissant. Colonnes : utilisateur_id, debut, fin, longueur. L’ordre compte.',
    orderMatters: true,
    hints: [
      'DISTINCT (utilisateur_id, jour) d’abord : deux sessions le même jour cassent le pattern.',
      'grp = date(jour, \'-\' || ROW_NUMBER() OVER (PARTITION BY utilisateur_id ORDER BY jour) || \' day\').',
      'GROUP BY (utilisateur, grp) → îles ; puis meilleure île par utilisateur (ROW_NUMBER encore) ; puis top 10.',
    ],
    solution: `WITH jours AS (
  SELECT DISTINCT utilisateur_id, jour FROM sessions
),
marques AS (
  SELECT utilisateur_id, jour,
         date(jour, '-' || ROW_NUMBER() OVER (PARTITION BY utilisateur_id ORDER BY jour) || ' day') AS grp
  FROM jours
),
iles AS (
  SELECT utilisateur_id, MIN(jour) AS debut, MAX(jour) AS fin, COUNT(*) AS longueur
  FROM marques
  GROUP BY utilisateur_id, grp
),
meilleures AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY utilisateur_id ORDER BY longueur DESC, debut) AS rn
  FROM iles
)
SELECT utilisateur_id, debut, fin, longueur
FROM meilleures
WHERE rn = 1
ORDER BY longueur DESC, utilisateur_id
LIMIT 10`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-12', module: 'j4m4', niveau: 3, notions: ['gaps-islands', 'lag-lead'], dataset: 'saas',
    titre: 'Les trous d’un parcours',
    contexte: 'Succès client : « pour l’utilisateur 8, liste les interruptions : chaque trou entre deux jours d’activité, avec sa durée. »',
    consigne: 'Pour l’utilisateur 8 : chaque paire (jour d’activité, jour suivant d’activité) séparée de plus d’un jour, avec le nombre de jours OFF entre les deux. Colonnes : jour, jour_suivant, jours_off. L’ordre chronologique compte.',
    orderMatters: true,
    hints: [
      'LEAD(jour) OVER (ORDER BY jour) sur les jours DISTINCTS de l’utilisateur 8.',
      'jours_off = julianday(suivant) - julianday(jour) - 1 ; garde ceux > 0.',
    ],
    solution: `WITH jours AS (
  SELECT DISTINCT jour FROM sessions WHERE utilisateur_id = 8
),
paires AS (
  SELECT jour, LEAD(jour) OVER (ORDER BY jour) AS jour_suivant
  FROM jours
)
SELECT jour, jour_suivant,
       CAST(julianday(jour_suivant) - julianday(jour) - 1 AS INTEGER) AS jours_off
FROM paires
WHERE jour_suivant IS NOT NULL
  AND julianday(jour_suivant) - julianday(jour) > 1
ORDER BY jour`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-13', module: 'j4m4', niveau: 4, notions: ['gaps-islands'], dataset: 'saas',
    titre: 'Sessionisation d’événements',
    contexte: 'Analytics : « regroupe les événements de l’utilisateur 3 en sessions : une nouvelle session démarre après 30 minutes d’inactivité. »',
    consigne: 'Pour l’utilisateur 3 : chaque session comportementale avec début, fin et nombre d’événements. Une rupture = écart > 30 minutes avec l’événement précédent. Colonnes : session_num, debut, fin, nb_evenements. L’ordre chronologique compte.',
    orderMatters: true,
    hints: [
      'rupture = CASE WHEN (julianday(ts) - julianday(LAG(ts) OVER (ORDER BY ts))) * 24 * 60 <= 30 THEN 0 ELSE 1 END.',
      'session_num = SUM(rupture) OVER (ORDER BY ts).',
      'GROUP BY session_num : MIN(ts), MAX(ts), COUNT(*).',
    ],
    solution: `WITH evts AS (
  SELECT ts,
         CASE WHEN (julianday(ts) - julianday(LAG(ts) OVER (ORDER BY ts))) * 24 * 60 <= 30
              THEN 0 ELSE 1 END AS rupture
  FROM evenements
  WHERE utilisateur_id = 3
),
groupes AS (
  SELECT ts, SUM(rupture) OVER (ORDER BY ts) AS session_num
  FROM evts
)
SELECT session_num, MIN(ts) AS debut, MAX(ts) AS fin, COUNT(*) AS nb_evenements
FROM groupes
GROUP BY session_num
ORDER BY session_num`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j4-14', module: 'j4m3', niveau: 4, notions: ['frames-cumuls', 'fenetres-rang'], dataset: 'entreprise', piege: true,
    titre: 'Piège : RANGE contre ROWS',
    contexte: 'Le rapport « masse salariale cumulée par date d’effet » montre des paliers bizarres : plusieurs lignes affichent le même cumul. Le dev jure que son ORDER BY est bon.',
    starter: `-- ❌ à corriger : cumul de la masse salariale par date d'effet (paliers suspects)
SELECT employe_id, date_effet, montant,
       SUM(montant) OVER (ORDER BY date_effet) AS cumul
FROM salaires
WHERE date_effet >= '2024-01-01'`,
    consigne: 'Le cumul doit progresser LIGNE PAR LIGNE (jamais deux lignes au même cumul), ordre chronologique puis employe_id. Colonnes : employe_id, date_effet, montant, cumul. L’ordre compte.',
    hints: [
      'Frame par défaut = RANGE : les égalités de date_effet reçoivent le même cumul (paliers).',
      'Écris un frame ROWS explicite et complète l’ORDER BY de la fenêtre (date_effet, employe_id) pour un ordre total.',
    ],
    solution: `SELECT employe_id, date_effet, montant,
       SUM(montant) OVER (ORDER BY date_effet, employe_id
                          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumul
FROM salaires
WHERE date_effet >= '2024-01-01'
ORDER BY date_effet, employe_id`,
    check: { type: 'select', orderMatters: true },
  },
];
