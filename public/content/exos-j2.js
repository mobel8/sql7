// Exercices du jour 2 — Jointures en profondeur.
export const EXOS_J2 = [
  {
    id: 'e-j2-01', module: 'j2m1', niveau: 2, notions: ['inner-left'], dataset: 'boutique',
    titre: 'Commandes récentes avec client',
    contexte: 'Le service client veut un écran « commandes de mai-juin 2026 » lisible, avec le nom du client.',
    consigne: 'Les commandes du 1er mai 2026 (inclus) au 1er juillet 2026 (exclu) avec le nom de leur client. Colonnes : id, nom, date_commande, statut.',
    hints: ['INNER JOIN clients sur client_id.', 'Bornes demi-ouvertes sur date_commande.'],
    solution: `SELECT o.id, c.nom, o.date_commande, o.statut
FROM commandes o
JOIN clients c ON c.id = o.client_id
WHERE o.date_commande >= '2026-05-01' AND o.date_commande < '2026-07-01'`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-02', module: 'j2m1', niveau: 3, notions: ['on-vs-where', 'inner-left'], dataset: 'boutique', piege: true,
    titre: 'Piège : le LEFT devenu INNER',
    contexte: 'Bug remonté par le marketing : « le rapport doit montrer TOUS les clients avec leur nombre de commandes 2026, or les clients à zéro ont disparu. »',
    starter: `-- ❌ à corriger : tous les clients + nb de commandes 2026 (les zéros manquent)
SELECT c.nom, COUNT(o.id) AS nb_2026
FROM clients c
LEFT JOIN commandes o ON o.client_id = c.id
WHERE o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
GROUP BY c.id, c.nom`,
    consigne: 'TOUS les clients avec leur nombre de commandes 2026 (0 inclus). Colonnes : nom, nb_2026.',
    hints: [
      'Le WHERE élimine les lignes où o.* est NULL : le LEFT est annulé.',
      'La condition sur la table de DROITE se déplace dans le ON.',
      'Garde COUNT(o.id) — COUNT(*) compterait 1 pour les clients sans commande.',
    ],
    solution: `SELECT c.nom, COUNT(o.id) AS nb_2026
FROM clients c
LEFT JOIN commandes o
  ON o.client_id = c.id
 AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01'
GROUP BY c.id, c.nom`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-03', module: 'j2m1', niveau: 3, notions: ['inner-left', 'agregations'], dataset: 'boutique',
    titre: 'CA par client, zéros compris',
    contexte: 'La direction commerciale classe le portefeuille : chaque client doit apparaître, même sans CA.',
    consigne: 'Pour chaque client : son nom et son CA total remisé sur les commandes livrées, 0 si aucun. Arrondi à 2 décimales. Colonnes : nom, ca.',
    hints: [
      'LEFT JOIN vers commandes (statut livree dans le ON) puis vers lignes_commande.',
      'COALESCE(SUM(...), 0) pour transformer le NULL des sans-commande en 0.',
    ],
    solution: `SELECT c.nom,
       ROUND(COALESCE(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 0), 2) AS ca
FROM clients c
LEFT JOIN commandes o ON o.client_id = c.id AND o.statut = 'livree'
LEFT JOIN lignes_commande l ON l.commande_id = o.id
GROUP BY c.id, c.nom`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-04', module: 'j2m2', niveau: 2, notions: ['self-join'], dataset: 'entreprise',
    titre: 'Qui rapporte à qui',
    contexte: 'Les RH mettent à jour l’organigramme : chaque employé avec le nom de son manager.',
    consigne: 'Chaque employé avec le nom de son manager (NULL pour la direction). Colonnes : employe, manager.',
    hints: ['Self join : deux alias de la table employes.', 'LEFT JOIN pour garder la direction (manager_id NULL).'],
    solution: `SELECT e.nom AS employe, m.nom AS manager
FROM employes e
LEFT JOIN employes m ON m.id = e.manager_id`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-05', module: 'j2m2', niveau: 3, notions: ['right-full', 'inner-left'], dataset: 'boutique',
    titre: 'Grille mois × canal sans trous',
    contexte: 'Le rapport direction plante quand un canal n’a rien vendu un mois : la ligne manque. Il faut une grille complète.',
    consigne: 'Pour chaque mois du 1er semestre 2026 (2026-01 à 2026-06) et chaque canal (web, mobile, boutique) : le nombre de commandes, 0 si aucune. Colonnes : mois, canal, nb.',
    hints: [
      'Fabrique la grille : (VALUES (\'2026-01\'),(\'2026-02\'),…) CROSS JOIN (VALUES (\'web\'),…).',
      'LEFT JOIN les commandes agrégées (ou brutes) sur mois ET canal, COALESCE/COUNT pour les zéros.',
    ],
    solution: `WITH mois(m) AS (VALUES ('2026-01'),('2026-02'),('2026-03'),('2026-04'),('2026-05'),('2026-06')),
canaux(canal) AS (VALUES ('web'),('mobile'),('boutique'))
SELECT mois.m AS mois, canaux.canal, COUNT(o.id) AS nb
FROM mois
CROSS JOIN canaux
LEFT JOIN commandes o
  ON strftime('%Y-%m', o.date_commande) = mois.m AND o.canal = canaux.canal
GROUP BY mois.m, canaux.canal`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-06', module: 'j2m2', niveau: 4, notions: ['right-full', 'fan-out'], dataset: 'boutique',
    titre: 'Réconciliation dû / payé',
    contexte: 'Clôture comptable : « pour chaque commande non annulée, compare le montant dû (lignes) au montant payé (paiements valides) et montre les écarts. »',
    consigne: 'Les commandes non annulées dont le total payé (paiements « valide ») diffère du montant dû de plus de 0,01 €. Colonnes : commande_id, du (arrondi 2), paye (arrondi 2). Inclus les commandes sans aucun paiement valide (paye = 0).',
    hints: [
      'Deux agrégations séparées : dû par commande (lignes_commande), payé par commande (paiements valides).',
      'Joins les deux sur commandes (filtre statut <> \'annulee\'), COALESCE(paye, 0).',
      'WHERE ABS(du - paye) > 0.01 après avoir arrondi les deux à 2 décimales.',
    ],
    solution: `WITH du AS (
  SELECT commande_id, ROUND(SUM(quantite * prix_unitaire * (1 - remise_pct/100.0)), 2) AS du
  FROM lignes_commande GROUP BY commande_id
),
paye AS (
  SELECT commande_id, ROUND(SUM(montant), 2) AS paye
  FROM paiements WHERE statut = 'valide' GROUP BY commande_id
)
SELECT o.id AS commande_id, du.du, COALESCE(paye.paye, 0) AS paye
FROM commandes o
JOIN du ON du.commande_id = o.id
LEFT JOIN paye ON paye.commande_id = o.id
WHERE o.statut <> 'annulee'
  AND ABS(du.du - COALESCE(paye.paye, 0)) > 0.01`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-07', module: 'j2m3', niveau: 2, notions: ['anti-semi'], dataset: 'boutique',
    titre: 'Prospects dormants',
    contexte: 'Campagne de réactivation : « quels clients inscrits n’ont JAMAIS passé commande ? »',
    consigne: 'Les clients sans aucune commande, via NOT EXISTS. Colonnes : id, nom.',
    hints: ['NOT EXISTS (SELECT 1 FROM commandes o WHERE o.client_id = c.id).'],
    solution: `SELECT c.id, c.nom
FROM clients c
WHERE NOT EXISTS (SELECT 1 FROM commandes o WHERE o.client_id = c.id)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-08', module: 'j2m3', niveau: 3, notions: ['anti-semi'], dataset: 'boutique',
    titre: 'Catalogue mort',
    contexte: 'Le category manager veut purger : « produits ACTIFS jamais vendus, avec leur stock immobilisé. »',
    consigne: 'Les produits actifs jamais présents dans une ligne de commande. Colonnes : id, nom, stock.',
    hints: ['Anti-jointure sur lignes_commande.', 'N’oublie pas le filtre actif = 1.'],
    solution: `SELECT p.id, p.nom, p.stock
FROM produits p
WHERE p.actif = 1
  AND NOT EXISTS (SELECT 1 FROM lignes_commande l WHERE l.produit_id = p.id)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-09', module: 'j2m3', niveau: 3, notions: ['anti-semi'], dataset: 'boutique',
    titre: 'Web only',
    contexte: 'L’équipe mobile cherche sa cible : « clients ayant commandé en 2026 mais jamais via le canal mobile (toutes années confondues). »',
    consigne: 'Ces clients, via EXISTS et NOT EXISTS. Colonnes : id, nom.',
    hints: [
      'Deux conditions indépendantes : EXISTS(commande 2026) AND NOT EXISTS(commande mobile).',
      'Le filtre 2026 en bornes demi-ouvertes, dans le premier EXISTS seulement.',
    ],
    solution: `SELECT c.id, c.nom
FROM clients c
WHERE EXISTS (SELECT 1 FROM commandes o
              WHERE o.client_id = c.id
                AND o.date_commande >= '2026-01-01' AND o.date_commande < '2027-01-01')
  AND NOT EXISTS (SELECT 1 FROM commandes o
                  WHERE o.client_id = c.id AND o.canal = 'mobile')`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-10', module: 'j2m3', niveau: 4, notions: ['anti-semi', 'null'], dataset: 'entreprise', piege: true,
    titre: 'Piège : le NOT IN qui rend zéro',
    contexte: 'Ticket urgent : « la requête “employés qui ne managent personne” renvoie ZÉRO ligne, c’est impossible. » (Indice : manager_id contient des NULL.)',
    starter: `-- ❌ à corriger : employés qui ne sont les managers de personne (renvoie 0 ligne !)
SELECT nom, poste
FROM employes
WHERE id NOT IN (SELECT manager_id FROM employes)`,
    consigne: 'Les employés qui n’apparaissent comme manager de personne. Colonnes : nom, poste.',
    hints: [
      'La sous-requête contient des NULL (la direction n’a pas de manager) : NOT IN devient INCONNU partout.',
      'Deux corrections valables : NOT EXISTS corrélé, ou filtrer WHERE manager_id IS NOT NULL dans la sous-requête.',
    ],
    solution: `SELECT e.nom, e.poste
FROM employes e
WHERE NOT EXISTS (SELECT 1 FROM employes s WHERE s.manager_id = e.id)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-11', module: 'j2m4', niveau: 3, notions: ['fan-out'], dataset: 'boutique', piege: true,
    titre: 'Piège : le CA gonflé',
    contexte: 'Le DAF hurle : « depuis qu’on affiche le payé à côté du dû, le dû a doublé sur certaines commandes ! » Voici la requête du dashboard.',
    starter: `-- ❌ à corriger : dû et payé par commande (le dû explose quand il y a 2 paiements)
SELECT o.id AS commande_id,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS du,
       ROUND(SUM(p.montant), 2) AS paye
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
JOIN paiements p ON p.commande_id = o.id AND p.statut = 'valide'
WHERE o.id <= 20
GROUP BY o.id`,
    consigne: 'Pour les commandes d’id ≤ 20 ayant au moins un paiement valide : le dû et le payé JUSTES. Colonnes : commande_id, du (arrondi 2), paye (arrondi 2).',
    hints: [
      'Deux branches « N » jointes ensemble = produit cartésien local : chaque ligne est dupliquée par paiement et vice-versa.',
      'Pré-agrège chaque branche dans sa sous-requête/CTE (1 ligne par commande), puis joins.',
    ],
    solution: `WITH du AS (
  SELECT commande_id, ROUND(SUM(quantite * prix_unitaire * (1 - remise_pct/100.0)), 2) AS du
  FROM lignes_commande GROUP BY commande_id
),
paye AS (
  SELECT commande_id, ROUND(SUM(montant), 2) AS paye
  FROM paiements WHERE statut = 'valide' GROUP BY commande_id
)
SELECT o.id AS commande_id, du.du, paye.paye
FROM commandes o
JOIN du   ON du.commande_id = o.id
JOIN paye ON paye.commande_id = o.id
WHERE o.id <= 20`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-12', module: 'j2m4', niveau: 4, notions: ['fan-out', 'case'], dataset: 'boutique',
    titre: 'CA et marge par univers',
    contexte: 'Comité produit : « CA remisé et marge par catégorie RACINE (High-Tech, Maison, Sport, Culture), commandes livrées uniquement. »',
    consigne: 'Par catégorie racine : le CA remisé et la marge (CA − coût × quantité), arrondis à 2 décimales, commandes livrées seulement. Colonnes : racine, ca, marge.',
    hints: [
      'La racine d’un produit : sa catégorie a un parent_id → remonte d’un cran (jointure categories enfant → parent).',
      'Marge ligne = quantite * (prix_unitaire * (1 - remise/100.0) - cout).',
      'Une seule branche N (lignes) : pas de fan-out si tu ne joins pas les paiements.',
    ],
    solution: `SELECT racine.nom AS racine,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca,
       ROUND(SUM(l.quantite * (l.prix_unitaire * (1 - l.remise_pct/100.0) - p.cout)), 2) AS marge
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
JOIN produits p        ON p.id = l.produit_id
JOIN categories enfant ON enfant.id = p.categorie_id
JOIN categories racine ON racine.id = enfant.parent_id
WHERE o.statut = 'livree'
GROUP BY racine.nom`,
    check: { type: 'select' },
  },
  {
    id: 'e-j2-13', module: 'j2m4', niveau: 2, notions: ['inner-left', 'agregations'], dataset: 'boutique',
    titre: 'Catalogue par sous-catégorie',
    contexte: 'Vue rapide du catalogue pour l’équipe achats.',
    consigne: 'Par sous-catégorie (celles qui ont un parent) : nombre de produits et prix moyen arrondi à 2 décimales. Colonnes : categorie, nb_produits, prix_moyen.',
    hints: ['JOIN produits → categories, filtre parent_id IS NOT NULL.', 'ROUND(AVG(prix), 2).'],
    solution: `SELECT c.nom AS categorie, COUNT(*) AS nb_produits, ROUND(AVG(p.prix), 2) AS prix_moyen
FROM produits p
JOIN categories c ON c.id = p.categorie_id
WHERE c.parent_id IS NOT NULL
GROUP BY c.nom`,
    check: { type: 'select' },
  },
];
