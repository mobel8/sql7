// Jour 5 — Modéliser et modifier : DDL, transactions, UPSERT, vues.
export const JOUR5 = {
  n: 5,
  titre: 'Modéliser & modifier',
  pitch: 'Un senior ne fait pas que lire : contraintes qui protègent, transactions sûres, UPSERT idempotents.',
  modules: [
    {
      id: 'j5m1',
      titre: 'DDL solide : types et contraintes',
      notions: ['ddl'],
      minutes: 45,
      lecon: `### Les contraintes sont ta première ligne de défense
Chaque règle métier encodée en contrainte = une classe de bugs impossible en prod.
\`\`\`sql
CREATE TABLE abonnements (
  id INTEGER PRIMARY KEY,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  plan TEXT NOT NULL CHECK (plan IN ('starter','pro','business')),
  mrr INTEGER NOT NULL CHECK (mrr > 0),
  date_debut TEXT NOT NULL,
  date_fin TEXT,
  CHECK (date_fin IS NULL OR date_fin >= date_debut)
);
\`\`\`
- \`NOT NULL\` : décide-le colonne par colonne, consciemment. Une colonne nullable est un contrat « l'absence a un sens ».
- \`UNIQUE\` : peut être composite — \`UNIQUE(utilisateur_id, periode)\` = « une facture par utilisateur et par mois ». Rappel : les NULL n'entrent pas en conflit entre eux.
- \`CHECK\` : contraintes de ligne (bornes, enums, cohérence entre colonnes).
- \`REFERENCES\` (FK) : intégrité entre tables + politique \`ON DELETE\` : \`RESTRICT\` (défaut sain), \`CASCADE\` (suppression en chaîne, à réserver aux vrais « enfants »), \`SET NULL\`.
! SQLite n'applique les FK que si \`PRAGMA foreign_keys = ON\` (activé dans nos exercices). Piège d'audit classique.

### Clés primaires
Naturelle (email ?) vs technique (id auto). Standard entreprise : clé technique stable + UNIQUE sur la clé naturelle. Les clés composites restent idéales pour les tables d'association (\`PRIMARY KEY (employe_id, projet_id)\`).

### Qualité des types
SQLite est laxiste (affinités) : \`CREATE TABLE … STRICT\` (3.37+) impose les types déclarés. PostgreSQL est strict nativement, avec types riches (date, numeric, boolean, jsonb). En modélisation : montants en centimes INTEGER ou NUMERIC — jamais en flottant binaire (0.1 + 0.2 ≠ 0.3).`,
      quiz: [
        { id: 'q-j5m1-1', pre: true, type: 'qcm', q: '« Un utilisateur ne peut avoir qu’une facture par période » s’encode par…', choices: ['PRIMARY KEY (id)', 'UNIQUE (utilisateur_id, periode)', 'CHECK (periode IS NOT NULL)', 'INDEX (utilisateur_id)'], answer: 1, why: 'Contrainte d’unicité COMPOSITE : le couple doit être unique. Un index simple accélère mais n’interdit rien.' },
        { id: 'q-j5m1-2', type: 'qcm', q: 'ON DELETE CASCADE sur commandes → lignes_commande signifie…', choices: ['Interdiction de supprimer une commande', 'Supprimer une commande supprime automatiquement ses lignes', 'Les lignes deviennent NULL', 'Les lignes sont archivées'], answer: 1, why: 'CASCADE propage la suppression aux enfants. Sain pour de vrais composants (lignes d’une commande) ; dangereux appliqué à des références partagées.' },
        { id: 'q-j5m1-3', type: 'flash', q: 'Pourquoi jamais de montants monétaires en REAL/FLOAT ?', a: 'Flottant binaire = arrondis inexacts (0.1+0.2≠0.3) qui s’accumulent en compta. Centimes en INTEGER, ou NUMERIC/DECIMAL exact.' },
        { id: 'q-j5m1-4', type: 'flash', q: 'Que faut-il activer en SQLite pour que les FOREIGN KEY soient réellement vérifiées ?', a: 'PRAGMA foreign_keys = ON (par connexion). Sans lui, les FK sont déclaratives mais non appliquées — source d’orphelins découverts trop tard.' },
      ],
    },
    {
      id: 'j5m2',
      titre: 'Transactions : tout ou rien',
      notions: ['transactions'],
      minutes: 40,
      lecon: `### ACID en une situation
Virement : débiter A puis créditer B. Un crash entre les deux = argent disparu. La transaction rend l'ensemble ATOMIQUE :
\`\`\`sql
BEGIN;
UPDATE comptes SET solde = solde - 100 WHERE id = 'A';
UPDATE comptes SET solde = solde + 100 WHERE id = 'B';
COMMIT;    -- ou ROLLBACK; pour tout annuler
\`\`\`
- **A**tomicité : tout ou rien. **C**ohérence : les contraintes tiennent à la sortie. **I**solation : les transactions concurrentes ne se voient pas à moitié. **D**urabilité : commité = survivra au crash.

### Le réflexe senior : encadrer les écritures multi-étapes
Toute séquence « lire puis écrire » ou « écrire 2+ tables » vit dans une transaction. Une contrainte violée au milieu → l'erreur remonte → ROLLBACK → état initial intact. C'est aussi ta ceinture de sécurité en migration : \`BEGIN; UPDATE massif; SELECT de contrôle; COMMIT\` (ou ROLLBACK si le contrôle est mauvais).

### Isolation, la version utile
Niveaux standard : READ UNCOMMITTED < READ COMMITTED < REPEATABLE READ < SERIALIZABLE — chacun élimine une anomalie (lecture sale, lecture non répétable, fantômes). PostgreSQL démarre en READ COMMITTED ; SERIALIZABLE simule une exécution séquentielle (au prix de retries). SQLite : une seule écriture à la fois (verrou global), donc l'équivalent SERIALIZABLE de fait — mais garde les concepts pour l'entretien.

### Idempotence
Un job relancé deux fois ne doit pas facturer deux fois. Combines : contrainte UNIQUE (la 2e insertion échoue proprement), UPSERT (module suivant), ou \`WHERE NOT EXISTS\` avant insertion. Idempotence + transaction = écritures de prod sereines.`,
      quiz: [
        { id: 'q-j5m2-1', pre: true, type: 'qcm', q: 'Dans une transaction, la 2e écriture viole une contrainte CHECK. Que doit faire le code applicatif ?', choices: ['Ignorer et COMMIT', 'ROLLBACK : l’état revient au point de départ', 'Réessayer la même écriture', 'Supprimer la contrainte'], answer: 1, why: 'L’atomicité n’a de valeur que si l’erreur déclenche le ROLLBACK : aucune écriture partielle ne survit. COMMIT après erreur = incohérence garantie.' },
        { id: 'q-j5m2-2', type: 'flash', q: 'Migration risquée : quel rituel transactionnel ?', a: 'BEGIN ; écritures ; SELECT de contrôle (comptes, totaux) ; si OK COMMIT sinon ROLLBACK. On répète en prod ce qu’on a validé en staging.' },
        { id: 'q-j5m2-3', type: 'qcm', q: 'Quelle anomalie SERIALIZABLE élimine-t-il par rapport à READ COMMITTED ?', choices: ['Les erreurs de syntaxe', 'Lectures non répétables et fantômes (résultat = une exécution séquentielle)', 'Les deadlocks', 'Les NULL'], answer: 1, why: 'SERIALIZABLE garantit un résultat équivalent à UNE exécution en série : plus de lecture non répétable ni de fantômes, au prix d’éventuels retries.' },
        { id: 'q-j5m2-4', type: 'flash', q: 'Trois techniques pour rendre une insertion idempotente.', a: 'Contrainte UNIQUE sur la clé métier (le doublon échoue), UPSERT ON CONFLICT (fusionne au lieu d’échouer), INSERT … SELECT … WHERE NOT EXISTS (n’insère que l’absent).' },
      ],
    },
    {
      id: 'j5m3',
      titre: 'UPSERT et DML avancé',
      notions: ['upsert-dml'],
      minutes: 50,
      lecon: `### UPSERT : insérer ou mettre à jour, atomiquement
\`\`\`sql
INSERT INTO stocks (produit_id, quantite)
VALUES (42, 10)
ON CONFLICT (produit_id) DO UPDATE
SET quantite = quantite + excluded.quantite;
\`\`\`
- Le conflit se détecte sur une contrainte UNIQUE/PK ciblée.
- \`excluded\` = la ligne qu'on TENTAIT d'insérer. \`quantite\` seul = la valeur déjà en base.
- \`DO NOTHING\` : ignorer les doublons (imports idempotents).
Syntaxe PostgreSQL/SQLite identique ; MySQL : \`ON DUPLICATE KEY UPDATE\` ; SQL Server : \`MERGE\` (même besoin, plus verbeux et piégeux).

### INSERT … SELECT : alimenter depuis une requête
\`\`\`sql
INSERT INTO archives_commandes
SELECT * FROM commandes WHERE date_commande < '2025-01-01';
\`\`\`
Le duo archive : INSERT…SELECT puis DELETE des mêmes lignes, DANS une transaction.

### UPDATE et DELETE pilotés par une autre table
\`\`\`sql
-- SQLite/PostgreSQL : UPDATE … FROM
UPDATE produits SET actif = 0
FROM (SELECT produit_id FROM lignes_commande
      GROUP BY produit_id HAVING MAX(commande_id) < 100) vieux
WHERE produits.id = vieux.produit_id;

-- portable : sous-requête corrélée
DELETE FROM avis
WHERE client_id IN (SELECT id FROM clients WHERE pays = 'Test');
\`\`\`
! Rituel senior avant tout UPDATE/DELETE massif : exécuter le SELECT équivalent (mêmes WHERE) pour voir les lignes condamnées, puis transformer en écriture — dans une transaction.

### RETURNING : écrire ET lire
\`DELETE FROM paniers WHERE expire < date('now') RETURNING id;\` — renvoie les lignes touchées sans re-SELECT (SQLite 3.35+/PostgreSQL). Précieux pour journaliser ou chaîner.`,
      quiz: [
        { id: 'q-j5m3-1', pre: true, type: 'qcm', q: 'Dans ON CONFLICT … DO UPDATE SET stock = stock + excluded.stock, « excluded.stock » désigne…', choices: ['La valeur déjà en base', 'La valeur que l’INSERT tentait d’écrire', 'L’ancienne valeur sauvegardée', 'NULL'], answer: 1, why: 'excluded = la ligne proposée à l’insertion ; la colonne nue = la ligne existante. L’exemple additionne l’arrivage au stock courant.' },
        { id: 'q-j5m3-2', type: 'qcm', q: 'Import quotidien qui peut retomber sur des lignes déjà chargées : la façon idempotente la plus simple ?', choices: ['DELETE ALL puis INSERT', 'ON CONFLICT DO NOTHING sur la clé métier', 'Désactiver la contrainte', 'TRY/CATCH applicatif'], answer: 1, why: 'DO NOTHING absorbe les doublons sans erreur ni double insertion : relançable à volonté. (DO UPDATE si les lignes rechargées peuvent avoir changé.)' },
        { id: 'q-j5m3-3', type: 'flash', q: 'Le rituel avant un DELETE massif en prod ?', a: 'Jouer le SELECT jumeau (mêmes conditions) pour compter/inspecter, encapsuler le DELETE dans BEGIN…contrôle…COMMIT, et si possible RETURNING pour tracer ce qui est parti.' },
        { id: 'q-j5m3-4', type: 'flash', q: 'À quoi sert RETURNING sur un UPDATE ?', a: 'Récupérer les lignes modifiées (id, nouvelles valeurs) dans le même aller-retour : journalisation, chaînage applicatif, vérification immédiate.' },
      ],
    },
    {
      id: 'j5m4',
      titre: 'Vues et premiers index',
      notions: ['vues-index'],
      minutes: 40,
      lecon: `### Vues : nommer une requête
\`\`\`sql
CREATE VIEW ca_par_commande AS
SELECT o.id AS commande_id, o.client_id, o.date_commande, o.statut,
       SUM(l.quantite * l.prix_unitaire * (1 - l.remise_pct/100.0)) AS ca
FROM commandes o JOIN lignes_commande l ON l.commande_id = o.id
GROUP BY o.id, o.client_id, o.date_commande, o.statut;
\`\`\`
La vue est une requête stockée : zéro donnée copiée, toujours à jour, interrogeable comme une table. Usages entreprise : vocabulaire commun (« le CA officiel se calcule ICI »), masquer la complexité, restreindre les colonnes sensibles (sécurité par vue).

### Vue ≠ cache
Chaque lecture ré-exécute la requête. Pour figer un calcul coûteux : vue MATÉRIALISÉE (PostgreSQL : \`CREATE MATERIALIZED VIEW\` + \`REFRESH\`), ou table de synthèse alimentée par un job. SQLite n'a pas de vraie vue matérialisée : \`CREATE TABLE synthese AS SELECT …\` re-crée le snapshot.

### Index : l'essentiel avant le jour 6
\`\`\`sql
CREATE INDEX idx_commandes_client ON commandes(client_id);
\`\`\`
Un index B-tree = un annuaire trié (valeur → lignes) : les recherches d'égalité et de plage deviennent des sauts au lieu de scans. Contreparties : espace + coût à chaque écriture. Les PK/UNIQUE créent déjà leurs index ; les colonnes de JOINTURE (les FK !) et de filtre fréquents sont les premières candidates.
> Diagnostic minute : \`EXPLAIN QUERY PLAN SELECT …\` → « SCAN commandes » = lecture complète ; « SEARCH commandes USING INDEX … » = l'index travaille. Le jour 6 en fait une compétence complète.`,
      quiz: [
        { id: 'q-j5m4-1', pre: true, type: 'qcm', q: 'Différence clé entre une vue et une table de synthèse ?', choices: ['La vue est plus rapide', 'La vue ré-exécute sa requête à chaque lecture ; la synthèse stocke un résultat figé à rafraîchir', 'La table de synthèse est toujours à jour', 'Aucune'], answer: 1, why: 'Vue = requête nommée (fraîche, coût à chaque lecture). Synthèse/vue matérialisée = données copiées (rapide, mais à REFRESH).' },
        { id: 'q-j5m4-2', type: 'qcm', q: 'Première famille de colonnes à indexer dans un schéma relationnel ?', choices: ['Toutes les colonnes TEXT', 'Les clés étrangères (colonnes de jointure) et filtres fréquents', 'Les colonnes NULL', 'Les colonnes affichées en SELECT'], answer: 1, why: 'Les FK sont jointes en permanence : sans index côté enfant, chaque jointure scanne. PK/UNIQUE sont déjà indexées automatiquement.' },
        { id: 'q-j5m4-3', type: 'flash', q: 'Comment vérifier en une commande qu’une requête SQLite utilise un index ?', a: 'EXPLAIN QUERY PLAN devant la requête : « SEARCH … USING INDEX nom » = oui ; « SCAN table » = parcours complet.' },
        { id: 'q-j5m4-4', type: 'flash', q: 'Deux usages non-perf des vues en entreprise.', a: 'Standardiser les définitions métier (une seule formule officielle du CA) et restreindre l’accès (exposer des colonnes/lignes choisies aux analystes).' },
      ],
    },
  ],
};
