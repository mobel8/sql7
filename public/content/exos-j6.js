// Exercices du jour 6 — Performance : plans, index, sargabilité, patterns.
// type 'plan' : on vérifie le plan d'exécution (et le résultat si resultCompare).
export const EXOS_J6 = [
  {
    id: 'e-j6-01', module: 'j6m1', niveau: 3, notions: ['plans', 'index'], dataset: 'boutique',
    titre: 'Du SCAN au SEARCH',
    contexte: 'APM en alerte : « la requête des commandes d’un client scanne 400 lignes à chaque appel de la fiche client. »',
    consigne: 'Crée l’index qui fait passer « SELECT id, date_commande, statut FROM commandes WHERE client_id = 42 » d’un SCAN à un SEARCH indexé.',
    hints: ['La colonne de filtre est client_id : CREATE INDEX … ON commandes(client_id).'],
    solution: `CREATE INDEX idx_commandes_client ON commandes(client_id);`,
    check: {
      type: 'plan',
      query: 'SELECT id, date_commande, statut FROM commandes WHERE client_id = 42',
      mustMatch: 'USING INDEX',
      mustNotMatch: 'SCAN commandes',
    },
  },
  {
    id: 'e-j6-02', module: 'j6m2', niveau: 4, notions: ['index'], dataset: 'boutique',
    titre: 'Composite : égalité puis plage',
    contexte: 'Requête chaude du dashboard : les commandes d’UN client sur UNE période. Un seul index doit servir l’égalité ET la plage.',
    consigne: 'Crée l’index composite optimal pour « SELECT id FROM commandes WHERE client_id = 10 AND date_commande >= \'2026-01-01\' AND date_commande < \'2026-07-01\' » (égalité d’abord, plage ensuite).',
    hints: [
      'Ordre des colonnes : égalités d’abord (client_id), plage ensuite (date_commande).',
      'CREATE INDEX … ON commandes(client_id, date_commande).',
    ],
    solution: `CREATE INDEX idx_commandes_client_date ON commandes(client_id, date_commande);`,
    check: {
      type: 'plan',
      query: "SELECT id FROM commandes WHERE client_id = 10 AND date_commande >= '2026-01-01' AND date_commande < '2026-07-01'",
      mustMatch: 'USING (COVERING )?INDEX idx_\\w+',
      mustNotMatch: 'SCAN commandes',
    },
  },
  {
    id: 'e-j6-03', module: 'j6m2', niveau: 4, notions: ['index'], dataset: 'boutique',
    titre: 'Index partiel pour la file',
    contexte: 'La file logistique ne lit QUE les commandes en_cours (3 % de la table), triées par date. Index minimal exigé.',
    consigne: 'Crée un index PARTIEL qui sert « SELECT id, date_commande FROM commandes WHERE statut = \'en_cours\' ORDER BY date_commande » sans scanner la table ni trier en B-TREE temporaire.',
    hints: [
      'CREATE INDEX … ON commandes(date_commande) WHERE statut = \'en_cours\'.',
      'La requête doit répéter EXACTEMENT la condition du WHERE partiel pour que l’optimiseur l’utilise.',
    ],
    solution: `CREATE INDEX idx_commandes_encours ON commandes(date_commande) WHERE statut = 'en_cours';`,
    check: {
      type: 'plan',
      query: "SELECT id, date_commande FROM commandes WHERE statut = 'en_cours' ORDER BY date_commande",
      mustMatch: 'USING (COVERING )?INDEX',
      mustNotMatch: 'TEMP B-TREE',
    },
  },
  {
    id: 'e-j6-04', module: 'j6m2', niveau: 4, notions: ['index'], dataset: 'saas',
    titre: 'Index couvrant',
    contexte: 'Endpoint à fort trafic : « les sessions d’un utilisateur, jour et durée ». Objectif : que l’index CONTIENNE tout (COVERING), zéro aller-retour table.',
    consigne: 'Crée l’index couvrant pour « SELECT jour, duree_min FROM sessions WHERE utilisateur_id = 7 » : le plan doit afficher USING COVERING INDEX.',
    hints: [
      'Toutes les colonnes lues doivent être DANS l’index : (utilisateur_id, jour, duree_min).',
    ],
    solution: `CREATE INDEX idx_sessions_couvrant ON sessions(utilisateur_id, jour, duree_min);`,
    check: {
      type: 'plan',
      query: 'SELECT jour, duree_min FROM sessions WHERE utilisateur_id = 7',
      mustMatch: 'USING COVERING INDEX',
    },
  },
  {
    id: 'e-j6-05', module: 'j6m3', niveau: 3, notions: ['sargabilite', 'dates'], dataset: 'boutique',
    titre: 'Réécrire pour l’index',
    contexte: 'Un index sur date_commande existe déjà (posé pour toi), mais la requête « commandes de 2026 » l’ignore : elle enveloppe la colonne dans strftime.',
    setup: `CREATE INDEX idx_commandes_date ON commandes(date_commande);`,
    starter: `-- ❌ à réécrire en version sargable (l'index existe déjà)
SELECT id, client_id, date_commande
FROM commandes
WHERE strftime('%Y', date_commande) = '2026'`,
    consigne: 'Réécris la requête pour qu’elle utilise l’index (bornes demi-ouvertes, plus de fonction sur la colonne). Mêmes colonnes : id, client_id, date_commande.',
    hints: [
      'date_commande >= \'2026-01-01\' AND date_commande < \'2027-01-01\'.',
    ],
    solution: `SELECT id, client_id, date_commande
FROM commandes
WHERE date_commande >= '2026-01-01' AND date_commande < '2027-01-01'`,
    check: {
      type: 'plan',
      userIsQuery: true,
      resultCompare: true,
      mustMatch: 'USING (COVERING )?INDEX',
      mustNotMatch: 'SCAN commandes',
    },
  },
  {
    id: 'e-j6-06', module: 'j6m3', niveau: 3, notions: ['sargabilite', 'texte'], dataset: 'boutique',
    titre: 'Préfixe, pas suffixe',
    contexte: 'Recherche catalogue : « tous les produits dont le nom commence par “Smartphone” ». Un index adapté au LIKE existe déjà (posé pour toi, en collation NOCASE — condition pour que LIKE puisse s’en servir en SQLite), mais la requête actuelle le contourne avec SUBSTR.',
    setup: `CREATE INDEX idx_produits_nom ON produits(nom COLLATE NOCASE);`,
    starter: `-- ❌ à réécrire : l'index sur nom est ignoré
SELECT id, nom, prix
FROM produits
WHERE SUBSTR(nom, 1, 10) = 'Smartphone'`,
    consigne: 'Réécris avec un motif sargable (préfixe LIKE) pour que l’index serve. Colonnes : id, nom, prix.',
    hints: [
      'LIKE \'Smartphone%\' : préfixe fixe = positionnement direct dans l’index.',
      'Culture SQLite : l’optimisation du LIKE exige un index NOCASE (LIKE y est insensible à la casse) — c’est fait dans le setup.',
    ],
    solution: `SELECT id, nom, prix
FROM produits
WHERE nom LIKE 'Smartphone%'`,
    check: {
      type: 'plan',
      userIsQuery: true,
      resultCompare: true,
      mustMatch: 'USING (COVERING )?INDEX',
      mustNotMatch: 'SCAN produits',
    },
  },
  {
    id: 'e-j6-07', module: 'j6m3', niveau: 4, notions: ['sargabilite'], dataset: 'boutique',
    titre: 'OR multi-colonnes → UNION',
    contexte: 'Deux index existent (ville, pays — posés pour toi) mais la requête OR n’en exploite aucun proprement sur certains moteurs. Réécriture UNION demandée par la revue de perf.',
    setup: `CREATE INDEX idx_clients_ville ON clients(ville);
CREATE INDEX idx_clients_pays ON clients(pays);`,
    starter: `-- ❌ à réécrire en UNION de deux requêtes sargables
SELECT id, nom, ville, pays FROM clients
WHERE ville = 'Paris' OR pays = 'Suisse'`,
    consigne: 'Réécris en UNION (dédoublonnant) de deux requêtes, chacune exploitant son index. Colonnes : id, nom, ville, pays.',
    hints: [
      'SELECT … WHERE ville = \'Paris\' UNION SELECT … WHERE pays = \'Suisse\'.',
      'UNION (sans ALL) dédoublonne les clients parisiens de nationalité suisse.',
    ],
    solution: `SELECT id, nom, ville, pays FROM clients WHERE ville = 'Paris'
UNION
SELECT id, nom, ville, pays FROM clients WHERE pays = 'Suisse'`,
    check: {
      type: 'plan',
      userIsQuery: true,
      resultCompare: true,
      mustMatch: 'USING INDEX',
      mustNotMatch: 'SCAN clients',
    },
  },
  {
    id: 'e-j6-08', module: 'j6m4', niveau: 4, notions: ['patterns-acces'], dataset: 'boutique',
    titre: 'Pagination keyset',
    contexte: 'L’infinite scroll de l’admin utilise OFFSET : la page 200 met 2 secondes. Migration keyset décidée. Dernière ligne affichée : date_commande = \'2026-03-15\', id = 231.',
    consigne: 'La page suivante : les 20 commandes STRICTEMENT antérieures à la ligne (\'2026-03-15\', 231) dans l’ordre date_commande DESC puis id DESC. Utilise une comparaison de tuple. Colonnes : id, client_id, date_commande. L’ordre compte.',
    orderMatters: true,
    hints: [
      'WHERE (date_commande, id) < (\'2026-03-15\', 231) — comparaison lexicographique de ligne.',
      'ORDER BY date_commande DESC, id DESC LIMIT 20.',
    ],
    solution: `SELECT id, client_id, date_commande
FROM commandes
WHERE (date_commande, id) < ('2026-03-15', 231)
ORDER BY date_commande DESC, id DESC
LIMIT 20`,
    check: { type: 'select', orderMatters: true },
  },
  {
    id: 'e-j6-09', module: 'j6m4', niveau: 3, notions: ['patterns-acces', 'agregations'], dataset: 'boutique',
    titre: 'Tuer un N+1',
    contexte: 'Le front fait 1 requête par commande affichée pour compter ses lignes (N+1 repéré à l’APM). Remplace les 30 requêtes par UNE.',
    consigne: 'Pour les commandes d’id 1 à 30 : id, nombre de lignes et quantité totale, en une seule requête. Colonnes : commande_id, nb_lignes, qte_totale.',
    hints: [
      'GROUP BY sur lignes_commande filtré commande_id BETWEEN 1 AND 30 (ou >= 1 AND <= 30).',
    ],
    solution: `SELECT commande_id, COUNT(*) AS nb_lignes, SUM(quantite) AS qte_totale
FROM lignes_commande
WHERE commande_id >= 1 AND commande_id <= 30
GROUP BY commande_id`,
    check: { type: 'select' },
  },
  {
    id: 'e-j6-10', module: 'j6m1', niveau: 4, notions: ['plans', 'index'], dataset: 'saas',
    titre: 'Éliminer le tri temporaire',
    contexte: 'Le plan de « l’historique de facturation d’un abonnement » affiche USE TEMP B-TREE FOR ORDER BY : le moteur re-trie à chaque appel.',
    consigne: 'Crée l’index qui sert à la fois le filtre et l’ordre de « SELECT periode, montant, statut FROM factures WHERE abonnement_id = 5 ORDER BY periode » : plus de TEMP B-TREE.',
    hints: [
      'Index composite (abonnement_id, periode) : l’égalité se positionne, la suite est déjà triée par periode.',
    ],
    solution: `CREATE INDEX idx_factures_abo_periode ON factures(abonnement_id, periode);`,
    check: {
      type: 'plan',
      query: "SELECT periode, montant, statut FROM factures WHERE abonnement_id = 5 ORDER BY periode",
      mustMatch: 'USING INDEX',
      mustNotMatch: 'TEMP B-TREE',
    },
  },
];
