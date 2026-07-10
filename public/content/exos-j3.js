// Exercices du jour 3 — Sous-requêtes, CTE, récursivité, division relationnelle.
export const EXOS_J3 = [
  {
    id: 'e-j3-01', module: 'j3m1', niveau: 3, notions: ['sous-requetes'], dataset: 'boutique',
    titre: 'Au-dessus du lot',
    contexte: 'Pricing : « quels produits actifs sont plus chers que la moyenne de LEUR catégorie ? »',
    consigne: 'Les produits actifs dont le prix dépasse le prix moyen de leur catégorie. Colonnes : nom, prix, categorie_id.',
    hints: [
      'Sous-requête corrélée : la moyenne se calcule pour la catégorie de la ligne courante.',
      'WHERE p.prix > (SELECT AVG(p2.prix) FROM produits p2 WHERE p2.categorie_id = p.categorie_id).',
    ],
    solution: `SELECT p.nom, p.prix, p.categorie_id
FROM produits p
WHERE p.actif = 1
  AND p.prix > (SELECT AVG(p2.prix) FROM produits p2 WHERE p2.categorie_id = p.categorie_id)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-02', module: 'j3m1', niveau: 3, notions: ['sous-requetes', 'null'], dataset: 'boutique',
    titre: 'Dernier contact',
    contexte: 'CRM : « pour les clients pro, la date de leur dernière commande (vide si jamais commandé). »',
    consigne: 'Pour chaque client du segment « pro » : nom et date de dernière commande (NULL si aucune). Colonnes : nom, derniere_commande.',
    hints: [
      'Sous-requête scalaire dans le SELECT : (SELECT MAX(date_commande) FROM commandes WHERE client_id = c.id).',
      'Une sous-requête scalaire vide renvoie NULL : exactement le comportement demandé.',
    ],
    solution: `SELECT c.nom,
       (SELECT MAX(o.date_commande) FROM commandes o WHERE o.client_id = c.id) AS derniere_commande
FROM clients c
WHERE c.segment = 'pro'`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-03', module: 'j3m1', niveau: 4, notions: ['sous-requetes'], dataset: 'entreprise',
    titre: 'Salaires au-dessus du département',
    contexte: 'Comité RH : « qui gagne AUJOURD’HUI plus que la moyenne actuelle de son département ? » (salaire actuel = dernière ligne de salaires).',
    consigne: 'Les employés encore en poste (date_depart NULL) dont le salaire actuel dépasse la moyenne des salaires actuels de leur département. Colonnes : nom, departement_id, salaire_actuel.',
    hints: [
      'Salaire actuel d’un employé : montant dont date_effet = (SELECT MAX(date_effet) … même employé).',
      'Construis d’abord une CTE « actuels (employe_id, departement_id, montant) », le reste devient simple.',
      'Puis compare au AVG par département via sous-requête corrélée sur la CTE.',
    ],
    solution: `WITH actuels AS (
  SELECT e.id, e.nom, e.departement_id, s.montant
  FROM employes e
  JOIN salaires s ON s.employe_id = e.id
  WHERE e.date_depart IS NULL
    AND s.date_effet = (SELECT MAX(s2.date_effet) FROM salaires s2 WHERE s2.employe_id = e.id)
)
SELECT a.nom, a.departement_id, a.montant AS salaire_actuel
FROM actuels a
WHERE a.montant > (SELECT AVG(a2.montant) FROM actuels a2 WHERE a2.departement_id = a.departement_id)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-04', module: 'j3m2', niveau: 3, notions: ['cte'], dataset: 'boutique',
    titre: 'Panier moyen par segment',
    contexte: 'Le CMO veut savoir si les pros dépensent vraiment plus : « panier moyen par segment client ».',
    consigne: 'En deux étages : (1) le montant remisé de chaque commande livrée, (2) la moyenne de ces montants par segment client (les NULL comptent comme segment « inconnu »). Arrondis à 2 décimales. Colonnes : segment, panier_moyen.',
    hints: [
      'CTE 1 : total par commande (JOIN lignes, GROUP BY commande).',
      'Étage 2 : JOIN clients, GROUP BY COALESCE(segment, \'inconnu\'), AVG du total.',
    ],
    solution: `WITH panier AS (
  SELECT o.id, o.client_id,
         SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS total
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  WHERE o.statut = 'livree'
  GROUP BY o.id, o.client_id
)
SELECT COALESCE(c.segment, 'inconnu') AS segment,
       ROUND(AVG(p.total), 2) AS panier_moyen
FROM panier p
JOIN clients c ON c.id = p.client_id
GROUP BY COALESCE(c.segment, 'inconnu')`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-05', module: 'j3m2', niveau: 4, notions: ['cte', 'fan-out'], dataset: 'boutique',
    titre: 'Top marge, pipeline propre',
    contexte: 'Direction : « les 5 clients qui nous rapportent le plus de MARGE (livré uniquement), pipeline lisible exigé pour la revue. »',
    consigne: 'En CTE chaînées : marge par commande livrée, puis marge par client, puis top 5 par marge décroissante (départage par nom croissant). Colonnes : nom, marge (arrondie 2). L’ordre compte.',
    orderMatters: true,
    hints: [
      'CTE 1 : marge par commande = SUM(quantite * (prix_unitaire*(1-remise/100.0) - cout)) via JOIN produits.',
      'CTE 2 : somme par client. Final : JOIN clients, ORDER BY marge DESC, nom, LIMIT 5.',
    ],
    solution: `WITH marge_commande AS (
  SELECT o.id, o.client_id,
         SUM(l.quantite * (l.prix_unitaire * (1 - l.remise_pct/100.0) - p.cout)) AS marge
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p ON p.id = l.produit_id
  WHERE o.statut = 'livree'
  GROUP BY o.id, o.client_id
),
marge_client AS (
  SELECT client_id, SUM(marge) AS marge FROM marge_commande GROUP BY client_id
)
SELECT c.nom, ROUND(m.marge, 2) AS marge
FROM marge_client m
JOIN clients c ON c.id = m.client_id
ORDER BY m.marge DESC, c.nom
LIMIT 5`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j3-06', module: 'j3m3', niveau: 2, notions: ['cte-recursive'], dataset: 'boutique',
    titre: 'Un calendrier sans table calendrier',
    contexte: 'Besoin récurrent des rapports : générer les jours d’une période, même sans activité.',
    consigne: 'Génère toutes les dates du 1er au 15 janvier 2026 inclus avec une CTE récursive. Colonne : j. L’ordre croissant compte.',
    orderMatters: true,
    hints: [
      'Ancre : SELECT date(\'2026-01-01\'). Pas récursif : date(j, \'+1 day\') tant que j < \'2026-01-15\'.',
    ],
    solution: `WITH RECURSIVE jours(j) AS (
  SELECT date('2026-01-01')
  UNION ALL
  SELECT date(j, '+1 day') FROM jours WHERE j < '2026-01-15'
)
SELECT j FROM jours`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j3-07', module: 'j3m3', niveau: 3, notions: ['cte-recursive', 'self-join'], dataset: 'entreprise',
    titre: 'Toute l’équipe de Claire',
    contexte: 'La VP Ingénierie (id 1) prépare son offsite : il lui faut la liste COMPLÈTE de ses rattachés, directs et indirects.',
    consigne: 'Tous les subordonnés (directs et indirects) de l’employée id 1, avec leur profondeur (1 = direct). Colonnes : id, nom, niveau.',
    hints: [
      'Ancre : les employés dont manager_id = 1 (niveau 1).',
      'Pas récursif : joindre employes sur manager_id = id du niveau précédent, niveau + 1.',
    ],
    solution: `WITH RECURSIVE equipe AS (
  SELECT id, nom, 1 AS niveau
  FROM employes WHERE manager_id = 1
  UNION ALL
  SELECT e.id, e.nom, eq.niveau + 1
  FROM employes e
  JOIN equipe eq ON e.manager_id = eq.id
)
SELECT id, nom, niveau FROM equipe`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-08', module: 'j3m3', niveau: 4, notions: ['cte-recursive'], dataset: 'boutique',
    titre: 'Chemins de catégories',
    contexte: 'Le SEO veut le fil d’Ariane de chaque sous-catégorie : « High-Tech > Audio ».',
    consigne: 'Pour chaque catégorie FEUILLE (sans enfant), son chemin complet « racine > feuille ». Colonnes : id, chemin.',
    hints: [
      'Récursive depuis les racines (parent_id NULL), chemin accumulé : chemin || \' > \' || nom.',
      'Feuille = catégorie sans enfant : NOT EXISTS (enfant).',
    ],
    solution: `WITH RECURSIVE arbre AS (
  SELECT id, nom, nom AS chemin
  FROM categories WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, c.nom, arbre.chemin || ' > ' || c.nom
  FROM categories c
  JOIN arbre ON c.parent_id = arbre.id
)
SELECT a.id, a.chemin
FROM arbre a
WHERE NOT EXISTS (SELECT 1 FROM categories e WHERE e.parent_id = a.id)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-09', module: 'j3m4', niveau: 3, notions: ['division'], dataset: 'saas',
    titre: 'Multi-appareils complets',
    contexte: 'Produit : « quels utilisateurs ont utilisé les TROIS types d’appareils (desktop, mobile, tablette) ? »',
    consigne: 'Les utilisateurs ayant au moins une session sur chacun des 3 appareils. Colonnes : id, pseudo.',
    hints: [
      'Méthode comptage : COUNT(DISTINCT appareil) = 3 dans un GROUP BY utilisateur.',
      'Puis jointure (ou IN) vers utilisateurs pour le pseudo.',
    ],
    solution: `SELECT u.id, u.pseudo
FROM utilisateurs u
WHERE u.id IN (
  SELECT utilisateur_id FROM sessions
  GROUP BY utilisateur_id
  HAVING COUNT(DISTINCT appareil) = 3
)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-10', module: 'j3m4', niveau: 4, notions: ['division', 'anti-semi'], dataset: 'boutique',
    titre: 'Clients quatre univers',
    contexte: 'Le programme « ambassadeurs » cible les clients qui achètent PARTOUT : « au moins un produit dans CHACUNE des 4 catégories racines ».',
    consigne: 'Les clients ayant commandé (tout statut) dans les 4 catégories racines. Méthode au choix (comptage ou double NOT EXISTS). Colonnes : id, nom.',
    hints: [
      'La racine d’un produit = parent_id de sa catégorie.',
      'Comptage : COUNT(DISTINCT racine) par client = (SELECT COUNT(*) FROM categories WHERE parent_id IS NULL).',
      'N’oublie pas DISTINCT : plusieurs achats dans la même racine ne comptent qu’une fois.',
    ],
    solution: `SELECT c.id, c.nom
FROM clients c
WHERE c.id IN (
  SELECT o.client_id
  FROM commandes o
  JOIN lignes_commande l ON l.commande_id = o.id
  JOIN produits p        ON p.id = l.produit_id
  JOIN categories cat    ON cat.id = p.categorie_id
  GROUP BY o.client_id
  HAVING COUNT(DISTINCT cat.parent_id) = (SELECT COUNT(*) FROM categories WHERE parent_id IS NULL)
)`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-11', module: 'j3m4', niveau: 4, notions: ['division', 'anti-semi'], dataset: 'entreprise',
    titre: 'Les couteaux suisses',
    contexte: 'Le COO cherche les profils affectés à TOUS les projets de leur propre département (l’ensemble exigé varie par employé : double négation obligatoire).',
    consigne: 'Les employés affectés à tous les projets de leur département (départements ayant au moins un projet). Colonnes : id, nom.',
    hints: [
      '« Il n’existe pas de projet de SON département auquel il ne soit pas affecté. »',
      'NOT EXISTS (projet du département de e … NOT EXISTS (affectation e ↔ ce projet)).',
      'Exclure les employés de départements sans projet : EXISTS au moins un projet dans le département.',
    ],
    solution: `SELECT e.id, e.nom
FROM employes e
WHERE EXISTS (SELECT 1 FROM projets p WHERE p.departement_id = e.departement_id)
  AND NOT EXISTS (
    SELECT 1 FROM projets p
    WHERE p.departement_id = e.departement_id
      AND NOT EXISTS (
        SELECT 1 FROM affectations a
        WHERE a.employe_id = e.id AND a.projet_id = p.id
      )
  )`,
    check: { type: 'select' },
  },
  {
    id: 'e-j3-12', module: 'j3m2', niveau: 2, notions: ['cte', 'agregations'], dataset: 'saas',
    titre: 'Sources qui convertissent',
    contexte: 'Growth : « par source d’acquisition, combien d’inscrits et combien ont AU MOINS un abonnement ? »',
    consigne: 'Par source (NULL affiché « inconnue ») : nombre d’utilisateurs et nombre d’abonnés (au moins un abonnement, actif ou non). Colonnes : source, inscrits, abonnes.',
    hints: [
      'CTE des utilisateurs abonnés (DISTINCT utilisateur_id d’abonnements), LEFT JOIN dessus.',
      'COUNT(a.utilisateur_id) ne compte que les matchés.',
    ],
    solution: `WITH abonnes AS (
  SELECT DISTINCT utilisateur_id FROM abonnements
)
SELECT COALESCE(u.source, 'inconnue') AS source,
       COUNT(*) AS inscrits,
       COUNT(a.utilisateur_id) AS abonnes
FROM utilisateurs u
LEFT JOIN abonnes a ON a.utilisateur_id = u.id
GROUP BY COALESCE(u.source, 'inconnue')`,
    check: { type: 'select' },
  },
];
