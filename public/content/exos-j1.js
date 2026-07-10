// Exercices du jour 1 — Fondations niveau pro. niveau : 2=intermédiaire, 3=avancé, 4=expert.
export const EXOS_J1 = [
  {
    id: 'e-j1-01', module: 'j1m1', niveau: 2, notions: ['agregations'], dataset: 'boutique',
    titre: 'Volume et CA par canal',
    contexte: 'Ticket du responsable e-commerce : « Je veux voir ce que pèse chaque canal sur les commandes livrées. »',
    consigne: 'Pour les commandes au statut « livree », affiche par canal : le canal, le nombre de lignes de commande vendues et le chiffre d’affaires remisé arrondi à 2 décimales. Colonnes : canal, nb_lignes, ca.',
    hints: [
      'Joins commandes et lignes_commande, filtre statut = \'livree\' en WHERE (avant regroupement).',
      'CA d’une ligne = quantite * prix_unitaire * (1 - remise_pct/100.0). Le .0 est vital pour éviter la division entière.',
      'GROUP BY canal, puis ROUND(SUM(...), 2).',
    ],
    solution: `SELECT o.canal,
       COUNT(*) AS nb_lignes,
       ROUND(SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)), 2) AS ca
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
WHERE o.statut = 'livree'
GROUP BY o.canal`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-02', module: 'j1m1', niveau: 2, notions: ['agregations', 'filter-case'], dataset: 'boutique',
    titre: 'Tableau de bord des statuts',
    contexte: 'Le support veut un mini-dashboard : « par canal, combien de commandes au total, combien de livrées, combien d’annulées ? »',
    consigne: 'Par canal : le nombre total de commandes, le nombre de livrées et le nombre d’annulées. Colonnes : canal, total, livrees, annulees.',
    hints: [
      'Un seul GROUP BY canal ; les sous-comptes sont des agrégats CONDITIONNELS.',
      'COUNT(*) FILTER (WHERE statut = \'livree\') ou SUM(CASE WHEN statut = \'livree\' THEN 1 ELSE 0 END).',
    ],
    solution: `SELECT canal,
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE statut = 'livree')  AS livrees,
       COUNT(*) FILTER (WHERE statut = 'annulee') AS annulees
FROM commandes
GROUP BY canal`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-03', module: 'j1m1', niveau: 3, notions: ['agregations', 'having'], dataset: 'boutique',
    titre: 'Clients fidèles',
    contexte: 'Le marketing prépare un programme fidélité : « qui a au moins 6 commandes livrées ? »',
    consigne: 'Les clients (client_id) ayant au moins 6 commandes livrées, avec leur nombre. Colonnes : client_id, nb_livrees.',
    hints: [
      '« livrée » filtre des LIGNES → WHERE. « au moins 6 » filtre des GROUPES → HAVING.',
      'HAVING COUNT(*) >= 6 après GROUP BY client_id.',
    ],
    solution: `SELECT client_id, COUNT(*) AS nb_livrees
FROM commandes
WHERE statut = 'livree'
GROUP BY client_id
HAVING COUNT(*) >= 6`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-04', module: 'j1m1', niveau: 3, notions: ['agregations', 'having'], dataset: 'boutique', piege: true,
    titre: 'Piège : la note moyenne qui plante',
    contexte: 'Un junior a poussé cette requête en revue : elle échoue. Corrige-la sans changer l’intention.',
    starter: `-- ❌ à corriger : produits dont la note moyenne est >= 3.5
SELECT produit_id, ROUND(AVG(note), 2) AS note_moyenne, COUNT(*) AS nb_avis
FROM avis
WHERE AVG(note) >= 3.5
GROUP BY produit_id`,
    consigne: 'Produits dont la note moyenne est supérieure ou égale à 3,5. Colonnes : produit_id, note_moyenne (arrondie à 2), nb_avis.',
    hints: [
      'WHERE s’exécute AVANT le regroupement : un agrégat n’y a aucun sens.',
      'La condition sur AVG(note) se place en HAVING.',
    ],
    solution: `SELECT produit_id, ROUND(AVG(note), 2) AS note_moyenne, COUNT(*) AS nb_avis
FROM avis
GROUP BY produit_id
HAVING AVG(note) >= 3.5`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-05', module: 'j1m2', niveau: 2, notions: ['null'], dataset: 'boutique',
    titre: 'Segments inconnus',
    contexte: 'La data steward nettoie le CRM : « liste-moi les clients dont le segment n’est pas renseigné. »',
    consigne: 'Les clients sans segment. Colonnes : id, nom, ville.',
    hints: ['NULL ne se teste jamais avec = ou <>.', 'WHERE segment IS NULL.'],
    solution: `SELECT id, nom, ville
FROM clients
WHERE segment IS NULL`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-06', module: 'j1m2', niveau: 3, notions: ['null'], dataset: 'boutique', piege: true,
    titre: 'Piège : les clients disparus',
    contexte: 'Ticket bug : « le rapport “clients hors segment pro” a perdu 12 clients par rapport au total. » La requête du rapport est ci-dessous.',
    starter: `-- ❌ à corriger : tous les clients qui ne sont PAS segmentés 'pro'
SELECT nom, segment
FROM clients
WHERE segment <> 'pro'`,
    consigne: 'Tous les clients non « pro », y compris ceux au segment inconnu. Colonnes : nom, segment.',
    hints: [
      'segment <> \'pro\' vaut INCONNU quand segment est NULL : la ligne est jetée.',
      'Ajoute OR segment IS NULL (ou utilise COALESCE(segment, \'\') <> \'pro\').',
    ],
    solution: `SELECT nom, segment
FROM clients
WHERE segment <> 'pro' OR segment IS NULL`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-07', module: 'j1m2', niveau: 3, notions: ['null', 'agregations'], dataset: 'boutique',
    titre: 'Qualité de données chiffrée',
    contexte: 'Audit data : « donne-moi en une ligne l’état du champ segment. »',
    consigne: 'En une seule ligne : le nombre total de clients, le nombre avec segment renseigné, le nombre sans, et le pourcentage de non-renseignés arrondi à 1 décimale. Colonnes : total, renseignes, manquants, pct_manquants.',
    hints: [
      'COUNT(*) compte tout ; COUNT(segment) ignore les NULL.',
      'manquants = COUNT(*) - COUNT(segment) ; pourcentage = 100.0 * manquants / total.',
    ],
    solution: `SELECT COUNT(*) AS total,
       COUNT(segment) AS renseignes,
       COUNT(*) - COUNT(segment) AS manquants,
       ROUND(100.0 * (COUNT(*) - COUNT(segment)) / COUNT(*), 1) AS pct_manquants
FROM clients`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-08', module: 'j1m3', niveau: 2, notions: ['case', 'agregations'], dataset: 'boutique',
    titre: 'Gammes de prix',
    contexte: 'Le category manager veut une vue simple du catalogue actif.',
    consigne: 'Répartis les produits ACTIFS en gammes : « entrée » si prix < 20, « standard » si prix < 100, « premium » sinon. Affiche gamme et nombre de produits, trié : entrée, standard, premium. Colonnes : gamme, nb. L’ordre des lignes compte.',
    orderMatters: true,
    hints: [
      'Un CASE pour la gamme (l’ordre des WHEN compte), GROUP BY dessus.',
      'Pour trier dans l’ordre métier : ORDER BY sur un second CASE qui mappe entrée→0, standard→1, premium→2 (ou MIN(prix)).',
    ],
    solution: `SELECT CASE WHEN prix < 20 THEN 'entrée' WHEN prix < 100 THEN 'standard' ELSE 'premium' END AS gamme,
       COUNT(*) AS nb
FROM produits
WHERE actif = 1
GROUP BY gamme
ORDER BY CASE gamme WHEN 'entrée' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-09', module: 'j1m3', niveau: 3, notions: ['case'], dataset: 'boutique',
    titre: 'File de traitement priorisée',
    contexte: 'L’équipe logistique traite les commandes dans cet ordre : en_cours d’abord, puis expediee, puis le reste ; à statut égal, les plus récentes d’abord.',
    consigne: 'Les 15 premières commandes de cette file. Colonnes : id, statut, date_commande. L’ordre des lignes compte.',
    orderMatters: true,
    hints: [
      'ORDER BY CASE statut WHEN \'en_cours\' THEN 0 WHEN \'expediee\' THEN 1 ELSE 2 END.',
      'Puis date_commande DESC, puis id pour départager de façon stable, et LIMIT 15.',
    ],
    solution: `SELECT id, statut, date_commande
FROM commandes
ORDER BY CASE statut WHEN 'en_cours' THEN 0 WHEN 'expediee' THEN 1 ELSE 2 END,
         date_commande DESC,
         id
LIMIT 15`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j1-10', module: 'j1m3', niveau: 3, notions: ['case', 'dates'], dataset: 'boutique',
    titre: 'Pivot des canaux par mois',
    contexte: 'Rapport mensuel direction : un tableau, une ligne par mois de 2026, une colonne par canal.',
    consigne: 'Pour les commandes de 2026 : par mois (format AAAA-MM), le nombre de commandes web, mobile et boutique. Colonnes : mois, web, mobile, boutique.',
    hints: [
      'strftime(\'%Y-%m\', date_commande) pour le mois ; filtre 2026 par bornes demi-ouvertes.',
      'Une colonne = SUM(CASE WHEN canal = \'…\' THEN 1 ELSE 0 END) (ou COUNT FILTER).',
    ],
    solution: `SELECT strftime('%Y-%m', date_commande) AS mois,
       SUM(CASE WHEN canal = 'web' THEN 1 ELSE 0 END)      AS web,
       SUM(CASE WHEN canal = 'mobile' THEN 1 ELSE 0 END)   AS mobile,
       SUM(CASE WHEN canal = 'boutique' THEN 1 ELSE 0 END) AS boutique
FROM commandes
WHERE date_commande >= '2026-01-01' AND date_commande < '2027-01-01'
GROUP BY mois`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-11', module: 'j1m4', niveau: 2, notions: ['dates'], dataset: 'boutique',
    titre: 'Le mois de mars, proprement',
    contexte: 'Le DAF réclame les commandes de mars 2026 pour un contrôle. Tu écris le filtre une bonne fois pour toutes.',
    consigne: 'Les commandes de mars 2026 via un intervalle DEMI-OUVERT sur date_commande. Colonnes : id, client_id, date_commande, statut.',
    hints: ['>= \'2026-03-01\' AND < \'2026-04-01\'. Pas de BETWEEN, pas de strftime sur la colonne.'],
    solution: `SELECT id, client_id, date_commande, statut
FROM commandes
WHERE date_commande >= '2026-03-01' AND date_commande < '2026-04-01'`,
    check: { type: 'select' },
  },
  {
    id: 'e-j1-12', module: 'j1m4', niveau: 3, notions: ['dates', 'case'], dataset: 'boutique',
    titre: 'Ancienneté client',
    contexte: 'Le CRM segmente par ancienneté au 1er juillet 2026 : « récent » < 180 jours, « installé » de 180 à 539 jours, « historique » au-delà.',
    consigne: 'Nombre de clients par tranche d’ancienneté au 2026-07-01. Colonnes : tranche, nb. Trie récent, installé, historique (l’ordre compte).',
    orderMatters: true,
    hints: [
      'Ancienneté en jours = julianday(\'2026-07-01\') - julianday(date_inscription).',
      'CASE sur cette valeur, GROUP BY, et ORDER BY un CASE de tri métier.',
    ],
    solution: `SELECT CASE
         WHEN julianday('2026-07-01') - julianday(date_inscription) < 180 THEN 'récent'
         WHEN julianday('2026-07-01') - julianday(date_inscription) < 540 THEN 'installé'
         ELSE 'historique' END AS tranche,
       COUNT(*) AS nb
FROM clients
GROUP BY tranche
ORDER BY CASE tranche WHEN 'récent' THEN 0 WHEN 'installé' THEN 1 ELSE 2 END`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j1-13', module: 'j1m4', niveau: 2, notions: ['texte'], dataset: 'saas',
    titre: 'Découper les pseudos',
    contexte: 'Les pseudos suivent le format prenom_nomNN. Le support veut le prénom seul pour personnaliser ses emails.',
    consigne: 'Pour les 10 premiers utilisateurs (id croissant) : le pseudo et le prénom (la partie avant le premier « _ »). Colonnes : pseudo, prenom. L’ordre compte.',
    orderMatters: true,
    hints: [
      'INSTR(pseudo, \'_\') donne la position du séparateur.',
      'SUBSTR(pseudo, 1, INSTR(pseudo, \'_\') - 1), ORDER BY id LIMIT 10.',
    ],
    solution: `SELECT pseudo, SUBSTR(pseudo, 1, INSTR(pseudo, '_') - 1) AS prenom
FROM utilisateurs
ORDER BY id
LIMIT 10`,
    check: { type: 'select', orderMatters: true },
  },
];
