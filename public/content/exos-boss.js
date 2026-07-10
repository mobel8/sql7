// Boss combinés (multi-notions, interleaving) + Examen final (x1..x8, sans aide).
export const EXOS_BOSS = [
  {
    id: 'b-01', module: 'boss', niveau: 4, notions: ['cte', 'lag-lead', 'frames-cumuls'], dataset: 'boutique', combine: true,
    titre: 'Boss : le rapport direction complet',
    contexte: 'Le CEO veut UNE requête pour son comité mensuel : CA, croissance et poids de chaque mois dans l’année.',
    consigne: 'Par mois 2026 (livré) : le CA remisé (arrondi 2), la croissance vs mois précédent en % (arrondie 1, NULL en janvier), et la part du mois dans le CA annuel en % (arrondie 1). Colonnes : mois, ca, croissance_pct, part_annuelle_pct. Ordre chronologique (l’ordre compte).',
    orderMatters: true,
    hints: [
      'CTE ca_mois d’abord (comme e-j4-05).',
      'croissance = 100.0 * (ca - LAG(ca)) / LAG(ca) — pense NULLIF pour la sécurité.',
      'part annuelle = 100.0 * ca / SUM(ca) OVER ().',
    ],
    solution: `WITH ca_mois AS (
  SELECT strftime('%Y-%m', o.date_commande) AS mois,
         SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS ca
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut = 'livree'
    AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
  GROUP BY mois
)
SELECT mois,
       ROUND(ca, 2) AS ca,
       ROUND(100.0 * (ca - LAG(ca) OVER (ORDER BY mois)) / NULLIF(LAG(ca) OVER (ORDER BY mois), 0), 1) AS croissance_pct,
       ROUND(100.0 * ca / SUM(ca) OVER (), 1) AS part_annuelle_pct
FROM ca_mois
ORDER BY mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-02', module: 'boss', niveau: 4, notions: ['fenetres-rang', 'division', 'cte'], dataset: 'boutique', combine: true,
    titre: 'Boss : le cercle des VIP',
    contexte: 'Programme VIP : « le top 20 % des clients par CA livré, mais uniquement ceux qui achètent dans au moins 3 catégories racines. »',
    consigne: 'Les clients du premier quintile (NTILE(5) = 1 par CA décroissant, calculé sur les clients ayant un CA livré > 0) qui ont commandé dans au moins 3 catégories racines distinctes. Colonnes : nom, ca (arrondi 2), nb_racines. Ordre : ca décroissant (l’ordre compte).',
    orderMatters: true,
    hints: [
      'CTE 1 : CA livré par client. CTE 2 : NTILE(5) OVER (ORDER BY ca DESC).',
      'CTE 3 : nb de racines distinctes par client (jointure produits→categories→parent).',
      'Final : quintile = 1 AND nb_racines >= 3.',
    ],
    solution: `WITH ca_client AS (
  SELECT o.client_id, SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS ca
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut = 'livree'
  GROUP BY o.client_id
),
quintiles AS (
  SELECT client_id, ca, NTILE(5) OVER (ORDER BY ca DESC) AS q
  FROM ca_client
),
racines AS (
  SELECT o.client_id, COUNT(DISTINCT cat.parent_id) AS nb_racines
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p   ON p.id = l.produit_id
  JOIN categories cat ON cat.id = p.categorie_id
  GROUP BY o.client_id
)
SELECT c.nom, ROUND(q.ca, 2) AS ca, r.nb_racines
FROM quintiles q
JOIN racines r ON r.client_id = q.client_id
JOIN clients c ON c.id = q.client_id
WHERE q.q = 1 AND r.nb_racines >= 3
ORDER BY q.ca DESC`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-03', module: 'boss', niveau: 4, notions: ['anti-semi', 'dates', 'agregations'], dataset: 'saas', combine: true,
    titre: 'Boss : MRR en danger',
    contexte: 'Customer success : « au 1er juin 2026, quels abonnés actifs n’ont AUCUNE session dans les 30 jours précédents ? Chiffre le MRR à risque. »',
    consigne: 'Les abonnements actifs au 2026-06-01 (début ≤ date, fin NULL ou > date) dont l’utilisateur n’a aucune session entre le 2026-05-02 (inclus) et le 2026-06-01 (inclus). Une ligne par abonnement + une dernière exigence : trie par mrr décroissant puis utilisateur_id croissant. Colonnes : utilisateur_id, pseudo, plan, mrr. L’ordre compte.',
    orderMatters: true,
    hints: [
      'Actif à date : revois e-j7-08. Anti-jointure : NOT EXISTS session dans la fenêtre.',
      'JOIN utilisateurs pour le pseudo.',
    ],
    solution: `SELECT a.utilisateur_id, u.pseudo, a.plan, a.mrr
FROM abonnements a
JOIN utilisateurs u ON u.id = a.utilisateur_id
WHERE a.date_debut <= '2026-06-01'
  AND (a.date_fin IS NULL OR a.date_fin > '2026-06-01')
  AND NOT EXISTS (
    SELECT 1 FROM sessions s
    WHERE s.utilisateur_id = a.utilisateur_id
      AND s.jour >= '2026-05-02' AND s.jour <= '2026-06-01'
  )
ORDER BY a.mrr DESC, a.utilisateur_id`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-04', module: 'boss', niveau: 4, notions: ['cte-recursive', 'fenetres-rang', 'agregations'], dataset: 'entreprise', combine: true,
    titre: 'Boss : l’organigramme chiffré',
    contexte: 'Le CODIR veut, pour chaque VP (les 3 sans manager) : la taille TOTALE de son organisation (tous niveaux) et sa masse salariale actuelle (employés en poste).',
    consigne: 'Pour chaque employé sans manager : nom, effectif total de sa descendance (lui exclu), masse salariale actuelle de sa descendance en poste (salaire le plus récent de chacun). Colonnes : vp, effectif, masse_salariale. Ordre : effectif décroissant, vp croissant (l’ordre compte).',
    orderMatters: true,
    hints: [
      'CTE récursive qui étiquette chaque employé avec son VP racine (démarre des VP, propage l’id racine).',
      'CTE « actuels » : dernier salaire par employé (ROW_NUMBER = 1), en poste seulement.',
      'JOIN les deux, GROUP BY racine (compte les descendants ≠ racine).',
    ],
    solution: `WITH RECURSIVE org AS (
  SELECT id, nom, id AS vp_id, nom AS vp_nom
  FROM employes WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.nom, org.vp_id, org.vp_nom
  FROM employes e
  JOIN org ON e.manager_id = org.id
),
actuels AS (
  SELECT e.id, s.montant,
         ROW_NUMBER() OVER (PARTITION BY e.id ORDER BY s.date_effet DESC) AS rn
  FROM employes e
  JOIN salaires s ON s.employe_id = e.id
  WHERE e.date_depart IS NULL
)
SELECT org.vp_nom AS vp,
       COUNT(*) AS effectif,
       SUM(a.montant) AS masse_salariale
FROM org
JOIN actuels a ON a.id = org.id AND a.rn = 1
WHERE org.id <> org.vp_id
GROUP BY org.vp_id, org.vp_nom
ORDER BY effectif DESC, vp`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-05', module: 'boss', niveau: 4, notions: ['pivot', 'having', 'null'], dataset: 'boutique', combine: true,
    titre: 'Boss : étoiles montantes',
    contexte: 'Achats : « les produits dont les ventes du T2 2026 dépassent celles du T1 2026 d’au moins 50 %, T1 non nul. »',
    consigne: 'Par produit vendu en 2026 (livré) : quantités T1 (janv-mars) et T2 (avr-juin) pivotées, et le ratio de croissance arrondi à 2 (t2 * 1.0 / t1). Ne garde que t1 > 0 et ratio >= 1.5. Colonnes : nom, t1, t2, ratio. Ordre : ratio décroissant puis nom (l’ordre compte).',
    orderMatters: true,
    hints: [
      'Pivot par CASE sur les bornes de trimestre (demi-ouvertes).',
      'HAVING sur les agrégats pivotés (t1 > 0 AND t2 >= 1.5 * t1).',
    ],
    solution: `SELECT p.nom,
       SUM(CASE WHEN o.date_commande >= '2026-01-01' AND o.date_commande < '2026-04-01' THEN l.quantite ELSE 0 END) AS t1,
       SUM(CASE WHEN o.date_commande >= '2026-04-01' AND o.date_commande < '2026-07-01' THEN l.quantite ELSE 0 END) AS t2,
       ROUND(SUM(CASE WHEN o.date_commande >= '2026-04-01' AND o.date_commande < '2026-07-01' THEN l.quantite ELSE 0 END) * 1.0
             / SUM(CASE WHEN o.date_commande >= '2026-01-01' AND o.date_commande < '2026-04-01' THEN l.quantite ELSE 0 END), 2) AS ratio
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
JOIN produits p ON p.id = l.produit_id
WHERE o.statut = 'livree'
  AND o.date_commande >= '2026-01-01' AND o.date_commande < '2026-07-01'
GROUP BY p.nom
HAVING SUM(CASE WHEN o.date_commande >= '2026-01-01' AND o.date_commande < '2026-04-01' THEN l.quantite ELSE 0 END) > 0
   AND SUM(CASE WHEN o.date_commande >= '2026-04-01' AND o.date_commande < '2026-07-01' THEN l.quantite ELSE 0 END) * 1.0
       >= 1.5 * SUM(CASE WHEN o.date_commande >= '2026-01-01' AND o.date_commande < '2026-04-01' THEN l.quantite ELSE 0 END)
ORDER BY ratio DESC, p.nom`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-06', module: 'boss', niveau: 4, notions: ['gaps-islands', 'fenetres-rang'], dataset: 'saas', combine: true,
    titre: 'Boss : factures en série rouge',
    contexte: 'Recouvrement : « les abonnements avec au moins 2 factures consécutives en retard (dans l’ordre des périodes) — nos prioritaires. »',
    consigne: 'Pour chaque abonnement : sa plus longue série CONSÉCUTIVE de factures « en_retard » (consécutif = périodes adjacentes dans la séquence des factures de l’abonnement, triées par periode). Garde les séries ≥ 2. Colonnes : abonnement_id, debut_periode, fin_periode, longueur. Ordre : longueur décroissante, abonnement_id croissant (l’ordre compte).',
    orderMatters: true,
    hints: [
      'Numérote les factures de chaque abonnement (ROW_NUMBER par periode) AVANT de filtrer les retards.',
      'Île = rn_global - rn_dans_les_retards constant : ROW_NUMBER sur les retards seulement, différence des deux rangs.',
      'GROUP BY (abonnement, différence) → MIN/MAX periode + COUNT ; garde COUNT >= 2 ; meilleure série par abonnement via ROW_NUMBER.',
    ],
    solution: `WITH numerotees AS (
  SELECT abonnement_id, periode, statut,
         ROW_NUMBER() OVER (PARTITION BY abonnement_id ORDER BY periode) AS rn
  FROM factures
),
retards AS (
  SELECT abonnement_id, periode, rn,
         ROW_NUMBER() OVER (PARTITION BY abonnement_id ORDER BY periode) AS rn_retard
  FROM numerotees
  WHERE statut = 'en_retard'
),
iles AS (
  SELECT abonnement_id, MIN(periode) AS debut_periode, MAX(periode) AS fin_periode, COUNT(*) AS longueur
  FROM retards
  GROUP BY abonnement_id, rn - rn_retard
  HAVING COUNT(*) >= 2
),
meilleures AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY abonnement_id ORDER BY longueur DESC, debut_periode) AS pick
  FROM iles
)
SELECT abonnement_id, debut_periode, fin_periode, longueur
FROM meilleures
WHERE pick = 1
ORDER BY longueur DESC, abonnement_id`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-07', module: 'boss', niveau: 4, notions: ['fenetres-rang', 'cte', 'dates'], dataset: 'boutique', combine: true,
    titre: 'Boss : le client du mois',
    contexte: 'Animation commerciale : « pour chaque mois de 2026, LE client au plus gros CA livré du mois (égalités départagées par nom). »',
    consigne: 'Par mois 2026 : le client champion et son CA du mois (arrondi 2). Colonnes : mois, nom, ca. Ordre chronologique (l’ordre compte).',
    orderMatters: true,
    hints: [
      'CTE ca par (mois, client), puis ROW_NUMBER() OVER (PARTITION BY mois ORDER BY ca DESC, nom) = 1.',
    ],
    solution: `WITH ca_mois_client AS (
  SELECT strftime('%Y-%m', o.date_commande) AS mois, c.nom,
         SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS ca
  FROM commandes o
  JOIN clients c ON c.id = o.client_id
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut = 'livree'
    AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
  GROUP BY mois, c.nom
),
champions AS (
  SELECT mois, nom, ca,
         ROW_NUMBER() OVER (PARTITION BY mois ORDER BY ca DESC, nom) AS rn
  FROM ca_mois_client
)
SELECT mois, nom, ROUND(ca, 2) AS ca
FROM champions
WHERE rn = 1
ORDER BY mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-08', module: 'boss', niveau: 4, notions: ['division', 'anti-semi', 'agregations'], dataset: 'entreprise', combine: true,
    titre: 'Boss : audit des affectations',
    contexte: 'PMO : « deux listes en une : (a) les employés en poste SANS aucune affectation ; (b) les employés affectés à plus de 100 % de temps cumulé. Étiquette chaque cas. »',
    consigne: 'Une ligne par employé concerné : nom, cas (\'sans_affectation\' ou \'surcharge\'), pct_total (0 pour les sans-affectation). Employés en poste uniquement. Ordre : cas puis nom (l’ordre compte).',
    orderMatters: true,
    hints: [
      'Deux requêtes UNION ALL : anti-jointure pour (a) ; GROUP BY + HAVING SUM(pct_temps) > 100 pour (b).',
      'Harmonise les colonnes des deux branches avant l’UNION.',
    ],
    solution: `SELECT e.nom, 'sans_affectation' AS cas, 0 AS pct_total
FROM employes e
WHERE e.date_depart IS NULL
  AND NOT EXISTS (SELECT 1 FROM affectations a WHERE a.employe_id = e.id)
UNION ALL
SELECT e.nom, 'surcharge' AS cas, SUM(a.pct_temps) AS pct_total
FROM employes e
JOIN affectations a ON a.employe_id = e.id
WHERE e.date_depart IS NULL
GROUP BY e.id, e.nom
HAVING SUM(a.pct_temps) > 100
ORDER BY cas, nom`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-09', module: 'boss', niveau: 4, notions: ['frames-cumuls', 'cte', 'patterns-acces'], dataset: 'saas', combine: true,
    titre: 'Boss : la trajectoire du MRR',
    contexte: 'CFO : « reconstruis le MRR mois par mois du S1 2026 : abonnements actifs à la fin de chaque mois, et l’évolution nette vs mois précédent. »',
    consigne: 'Pour chaque fin de mois du S1 2026 (2026-01-31, 2026-02-28, … 2026-06-30) : le MRR total des abonnements actifs à cette date (début ≤ date, fin NULL ou > date) et la variation vs mois précédent (NULL pour janvier). Colonnes : fin_mois, mrr, variation. Ordre chronologique (l’ordre compte).',
    orderMatters: true,
    hints: [
      'Fabrique les 6 dates avec VALUES ou une CTE récursive.',
      'JOIN (ou sous-requête corrélée) : SUM(mrr) des abonnements actifs à chaque date.',
      'variation = mrr - LAG(mrr) OVER (ORDER BY fin_mois).',
    ],
    solution: `WITH fins(fin_mois) AS (
  VALUES ('2026-01-31'), ('2026-02-28'), ('2026-03-31'), ('2026-04-30'), ('2026-05-31'), ('2026-06-30')
),
mrr_mois AS (
  SELECT f.fin_mois,
         (SELECT COALESCE(SUM(a.mrr), 0) FROM abonnements a
          WHERE a.date_debut <= f.fin_mois
            AND (a.date_fin IS NULL OR a.date_fin > f.fin_mois)) AS mrr
  FROM fins f
)
SELECT fin_mois, mrr, mrr - LAG(mrr) OVER (ORDER BY fin_mois) AS variation
FROM mrr_mois
ORDER BY fin_mois`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'b-10', module: 'boss', niveau: 4, notions: ['fan-out', 'cte', 'case'], dataset: 'boutique', combine: true,
    titre: 'Boss : la balance client',
    contexte: 'Compta clients : « pour chaque client ayant commandé : total dû (hors annulées), total payé (valide), solde, et un statut : “ok” si |solde| ≤ 0.01, “créditeur” si payé > dû, “débiteur” sinon. »',
    consigne: 'Une ligne par client ayant au moins une commande non annulée : nom, du (arrondi 2), paye (arrondi 2), solde (paye - du, arrondi 2), statut. Ordre : solde croissant puis nom (l’ordre compte).',
    orderMatters: true,
    hints: [
      'Trois CTE : dû par client (commandes non annulées × lignes), payé par client (paiements valides des commandes non annulées), puis assemblage LEFT + COALESCE.',
      'Le CASE du statut se base sur le solde arrondi.',
    ],
    solution: `WITH du AS (
  SELECT o.client_id, SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS du
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut <> 'annulee'
  GROUP BY o.client_id
),
paye AS (
  SELECT o.client_id, SUM(p.montant) AS paye
  FROM commandes o
  JOIN paiements p ON p.commande_id = o.id AND p.statut = 'valide'
  WHERE o.statut <> 'annulee'
  GROUP BY o.client_id
)
SELECT c.nom,
       ROUND(du.du, 2) AS du,
       ROUND(COALESCE(paye.paye, 0), 2) AS paye,
       ROUND(COALESCE(paye.paye, 0) - du.du, 2) AS solde,
       CASE WHEN ABS(ROUND(COALESCE(paye.paye, 0) - du.du, 2)) <= 0.01 THEN 'ok'
            WHEN COALESCE(paye.paye, 0) > du.du THEN 'créditeur'
            ELSE 'débiteur' END AS statut
FROM du
JOIN clients c ON c.id = du.client_id
LEFT JOIN paye ON paye.client_id = du.client_id
ORDER BY solde, c.nom`,
    check: { type: 'select', orderMatters: true },
  },
];

/* ============================== EXAMEN FINAL ============================== */
export const EXOS_EXAM = [
  {
    id: 'x-01', module: 'examen', niveau: 3, notions: ['agregations', 'filter-case', 'dates'], dataset: 'boutique', exam: true,
    titre: 'Examen 1/8 : taux d’annulation mensuel',
    contexte: 'Qualité de service : suivi du taux d’annulation.',
    consigne: 'Par mois de 2026 : nombre de commandes, nombre d’annulées, taux d’annulation en % arrondi à 1. Colonnes : mois, total, annulees, taux_pct. Ordre chronologique (l’ordre compte).',
    hints: [],
    solution: `SELECT strftime('%Y-%m', date_commande) AS mois,
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE statut = 'annulee') AS annulees,
       ROUND(100.0 * COUNT(*) FILTER (WHERE statut = 'annulee') / COUNT(*), 1) AS taux_pct
FROM commandes
WHERE date_commande >= '2026-01-01' AND date_commande < '2027-01-01'
GROUP BY mois
ORDER BY mois`,
    check: { type: 'select', orderMatters: true },
    orderMatters: true,
  },
  {
    id: 'x-02', module: 'examen', niveau: 3, notions: ['anti-semi'], dataset: 'boutique', exam: true,
    titre: 'Examen 2/8 : stock dormant 2026',
    contexte: 'Achats : produits avec du stock immobilisé sans aucune vente cette année.',
    consigne: 'Les produits actifs, de stock > 0, sans AUCUNE ligne de commande datée de 2026 (les ventes d’autres années ne comptent pas comme activité 2026). Colonnes : id, nom, stock.',
    hints: [],
    solution: `SELECT p.id, p.nom, p.stock
FROM produits p
WHERE p.actif = 1
  AND p.stock > 0
  AND NOT EXISTS (
    SELECT 1
    FROM lignes_commande l
    JOIN commandes o ON o.id = l.commande_id
    WHERE l.produit_id = p.id
      AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
  )`,
    check: { type: 'select' },
  },
  {
    id: 'x-03', module: 'examen', niveau: 4, notions: ['fenetres-rang'], dataset: 'boutique', exam: true,
    titre: 'Examen 3/8 : podium par pays',
    contexte: 'International : les 2 meilleurs clients de chaque pays.',
    consigne: 'Par pays : les 2 clients au plus fort CA livré (départage par nom croissant). Colonnes : pays, nom, ca (arrondi 2), rang. Ordre (pays, rang) — l’ordre compte.',
    hints: [],
    solution: `WITH ca_client AS (
  SELECT c.pays, c.nom, SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS ca
  FROM clients c
  JOIN commandes o ON o.client_id = c.id AND o.statut = 'livree'
  JOIN lignes_commande l ON l.commande_id = o.id
  GROUP BY c.pays, c.nom
),
classement AS (
  SELECT pays, nom, ca, ROW_NUMBER() OVER (PARTITION BY pays ORDER BY ca DESC, nom) AS rang
  FROM ca_client
)
SELECT pays, nom, ROUND(ca, 2) AS ca, rang
FROM classement
WHERE rang <= 2
ORDER BY pays, rang`,
    check: { type: 'select', orderMatters: true },
    orderMatters: true,
  },
  {
    id: 'x-04', module: 'examen', niveau: 4, notions: ['lag-lead', 'cte', 'dates'], dataset: 'saas', exam: true,
    titre: 'Examen 4/8 : nouveaux MRR par mois',
    contexte: 'Growth : le MRR des NOUVEAUX abonnements signés chaque mois, et son évolution.',
    consigne: 'Par mois de signature (date_debut) du S1 2026 : le MRR total des abonnements démarrés ce mois-là, et la variation vs mois précédent (NULL pour le premier mois listé). Colonnes : mois, nouveau_mrr, variation. Ordre chronologique (l’ordre compte).',
    hints: [],
    solution: `WITH nouveaux AS (
  SELECT strftime('%Y-%m', date_debut) AS mois, SUM(mrr) AS nouveau_mrr
  FROM abonnements
  WHERE date_debut >= '2026-01-01' AND date_debut < '2026-07-01'
  GROUP BY mois
)
SELECT mois, nouveau_mrr,
       nouveau_mrr - LAG(nouveau_mrr) OVER (ORDER BY mois) AS variation
FROM nouveaux
ORDER BY mois`,
    check: { type: 'select', orderMatters: true },
    orderMatters: true,
  },
  {
    id: 'x-05', module: 'examen', niveau: 4, notions: ['division'], dataset: 'saas', exam: true,
    titre: 'Examen 5/8 : les power users complets',
    contexte: 'Produit : les utilisateurs qui ont réalisé TOUS les types d’événements possibles.',
    consigne: 'Les utilisateurs ayant déclenché au moins une fois CHAQUE type d’événement existant dans la table evenements (le référentiel = les types distincts de toute la table). Colonnes : id, pseudo.',
    hints: [],
    solution: `SELECT u.id, u.pseudo
FROM utilisateurs u
WHERE u.id IN (
  SELECT utilisateur_id
  FROM evenements
  GROUP BY utilisateur_id
  HAVING COUNT(DISTINCT type) = (SELECT COUNT(DISTINCT type) FROM evenements)
)`,
    check: { type: 'select' },
  },
  {
    id: 'x-06', module: 'examen', niveau: 4, notions: ['gaps-islands'], dataset: 'saas', exam: true,
    titre: 'Examen 6/8 : la plus longue absence',
    contexte: 'Rétention : pour l’utilisateur 2, sa plus longue interruption entre deux jours d’activité.',
    consigne: 'Pour l’utilisateur 2 : LA plus longue interruption entre deux jours de session consécutifs dans son historique (en jours OFF entre les deux). En cas d’égalité, la plus ancienne. Colonnes : jour, jour_suivant, jours_off (une seule ligne).',
    hints: [],
    solution: `WITH jours AS (
  SELECT DISTINCT jour FROM sessions WHERE utilisateur_id = 2
),
paires AS (
  SELECT jour, LEAD(jour) OVER (ORDER BY jour) AS jour_suivant
  FROM jours
)
SELECT jour, jour_suivant,
       CAST(julianday(jour_suivant) - julianday(jour) - 1 AS INTEGER) AS jours_off
FROM paires
WHERE jour_suivant IS NOT NULL
ORDER BY jours_off DESC, jour
LIMIT 1`,
    check: { type: 'select', orderMatters: true },
    orderMatters: true,
  },
  {
    id: 'x-07', module: 'examen', niveau: 4, notions: ['fan-out', 'cte'], dataset: 'boutique', exam: true, piege: true,
    titre: 'Examen 7/8 : le rapport truqué',
    contexte: 'Revue de code : ce rapport « dû vs payé global par canal » sort des montants incohérents. Rends-le juste.',
    starter: `-- ❌ ce rapport gonfle les montants : corrige-le
SELECT o.canal,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS du,
       ROUND(SUM(p.montant), 2) AS paye
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
LEFT JOIN paiements p ON p.commande_id = o.id AND p.statut = 'valide'
WHERE o.statut <> 'annulee'
GROUP BY o.canal`,
    consigne: 'Par canal (commandes non annulées) : le dû total et le payé (valide) total, JUSTES. Colonnes : canal, du (arrondi 2), paye (arrondi 2).',
    hints: [],
    solution: `WITH du AS (
  SELECT o.canal, SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS du
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut <> 'annulee'
  GROUP BY o.canal
),
paye AS (
  SELECT o.canal, SUM(p.montant) AS paye
  FROM commandes o
  JOIN paiements p ON p.commande_id = o.id AND p.statut = 'valide'
  WHERE o.statut <> 'annulee'
  GROUP BY o.canal
)
SELECT du.canal, ROUND(du.du, 2) AS du, ROUND(COALESCE(paye.paye, 0), 2) AS paye
FROM du
LEFT JOIN paye ON paye.canal = du.canal`,
    check: { type: 'select' },
  },
  {
    id: 'x-08', module: 'examen', niveau: 4, notions: ['analytique', 'case', 'dates'], dataset: 'saas', exam: true,
    titre: 'Examen 8/8 : funnel express',
    contexte: 'Dernier sprint : le funnel signup → projet → paiement, par pays.',
    consigne: 'Par pays : inscrits, utilisateurs avec au moins un projet_cree, utilisateurs avec au moins un paiement, et le taux paiement/inscrits en % arrondi à 1. Colonnes : pays, inscrits, avec_projet, avec_paiement, conversion_pct. Ordre : inscrits décroissant puis pays (l’ordre compte).',
    hints: [],
    solution: `WITH par_user AS (
  SELECT u.id, u.pays,
         MAX(CASE WHEN e.type = 'projet_cree' THEN 1 ELSE 0 END) AS a_projet,
         MAX(CASE WHEN e.type = 'paiement' THEN 1 ELSE 0 END) AS a_paye
  FROM utilisateurs u
  LEFT JOIN evenements e ON e.utilisateur_id = u.id
  GROUP BY u.id, u.pays
)
SELECT pays,
       COUNT(*) AS inscrits,
       SUM(a_projet) AS avec_projet,
       SUM(a_paye) AS avec_paiement,
       ROUND(100.0 * SUM(a_paye) / COUNT(*), 1) AS conversion_pct
FROM par_user
GROUP BY pays
ORDER BY inscrits DESC, pays`,
    check: { type: 'select', orderMatters: true },
    orderMatters: true,
  },
];
