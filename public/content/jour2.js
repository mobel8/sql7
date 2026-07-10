// Jour 2 — Jointures en profondeur : le cœur du niveau senior.
export const JOUR2 = {
  n: 2,
  titre: 'Jointures en profondeur',
  pitch: 'ON vs WHERE, anti-jointures, fan-out : là où se joue la différence entre « ça tourne » et « c\'est juste ».',
  modules: [
    {
      id: 'j2m1',
      titre: 'INNER, LEFT et le piège ON vs WHERE',
      notions: ['inner-left', 'on-vs-where'],
      minutes: 55,
      lecon: `### Le modèle mental
Une jointure fabrique des paires de lignes qui satisfont la condition ON.
- \`INNER JOIN\` : garde uniquement les paires qui matchent.
- \`LEFT JOIN\` : garde toutes les lignes de GAUCHE ; si aucun match à droite, les colonnes de droite sont NULL.
Réflexe entreprise : « je veux TOUS les clients, même sans commande » → LEFT. « je veux les commandes avec leur client » → INNER.

### LE piège senior : condition sur la table de droite
\`\`\`sql
-- « tous les clients, avec leurs commandes 2026 s'ils en ont »
SELECT c.nom, o.id
FROM clients c
LEFT JOIN commandes o ON o.client_id = c.id
WHERE o.date_commande >= '2026-01-01';   -- ❌ le WHERE jette les NULL :
                                          -- les clients sans commande DISPARAISSENT
\`\`\`
Le WHERE s'applique APRÈS la jointure : \`o.date_commande\` est NULL pour les sans-commande, la condition est INCONNUE, la ligne saute. Le LEFT est devenu un INNER déguisé.
\`\`\`sql
-- ✅ la condition sur la table de droite va dans le ON :
LEFT JOIN commandes o
  ON o.client_id = c.id AND o.date_commande >= '2026-01-01'
\`\`\`
Règle : sur un LEFT JOIN, filtre de la table de droite → **ON** ; filtre de la table de gauche → **WHERE**. (Sur un INNER, les deux sont équivalents.)

### Compter proprement avec LEFT
\`\`\`sql
SELECT c.nom, COUNT(o.id) AS nb    -- COUNT(o.id), PAS COUNT(*)
FROM clients c
LEFT JOIN commandes o ON o.client_id = c.id
GROUP BY c.id, c.nom;
\`\`\`
\`COUNT(*)\` compterait la ligne « client seul » comme 1 commande. \`COUNT(o.id)\` ignore le NULL → 0 pour les sans-commande. Grand classique du reporting faux.

> GROUP BY c.id (la clé) puis c.nom par confort : regrouper par id évite de fusionner deux homonymes.`,
      quiz: [
        { id: 'q-j2m1-1', pre: true, type: 'qcm', q: 'Un LEFT JOIN suivi de WHERE table_droite.col = \'x\' se comporte comme…', choices: ['Un LEFT JOIN filtré', 'Un INNER JOIN', 'Un FULL JOIN', 'Une erreur'], answer: 1, why: 'Le WHERE élimine les lignes où la droite est NULL (condition inconnue) : il ne reste que les matchs, c’est-à-dire un INNER. Filtre de droite → dans le ON.' },
        { id: 'q-j2m1-2', type: 'qcm', q: '« Nombre de commandes par client, y compris zéro » : quel COUNT ?', choices: ['COUNT(*)', 'COUNT(o.id)', 'COUNT(DISTINCT c.id)', 'SUM(1)'], answer: 1, why: 'Avec LEFT JOIN, la ligne d’un client sans commande contient des NULL côté commandes : COUNT(o.id) l’ignore (0), COUNT(*) la compterait (1).' },
        { id: 'q-j2m1-3', type: 'flash', q: 'Sur un INNER JOIN, condition dans ON ou dans WHERE : quelle différence ?', a: 'Aucune sur le résultat (l’optimiseur les fusionne). La distinction ON/WHERE ne change la sémantique que pour les jointures externes (LEFT/RIGHT/FULL).' },
        { id: 'q-j2m1-4', type: 'qcm', q: 'Le CRM liste 80 clients mais ton rapport « clients + commandes 2026 » n’en montre que 61. Cause la plus probable ?', choices: ['Index manquant', 'Un filtre sur la table commandes placé en WHERE après un LEFT JOIN', 'Trop de NULL dans clients', 'GROUP BY manquant'], answer: 1, why: 'Symptôme canonique : le WHERE sur la table de droite a transformé le LEFT en INNER, éjectant les 19 clients sans commande 2026.' },
      ],
    },
    {
      id: 'j2m2',
      titre: 'RIGHT, FULL, CROSS, SELF',
      notions: ['right-full', 'self-join'],
      minutes: 45,
      lecon: `### RIGHT et FULL
- \`RIGHT JOIN\` = LEFT inversé. Rarissime en pratique : on réécrit en LEFT en échangeant les tables (lisibilité).
- \`FULL JOIN\` : toutes les lignes des DEUX côtés, NULL en face quand pas de match. Cas d'usage réel : réconciliation (commandes vs paiements : qui n'a pas payé, quel paiement est orphelin).
SQLite ≥ 3.39 supporte RIGHT/FULL. Émulation FULL universelle (à connaître, on te la demande) :
\`\`\`sql
SELECT ... FROM a LEFT JOIN b ON ...
UNION ALL
SELECT ... FROM b LEFT JOIN a ON ... WHERE a.id IS NULL;  -- la part de b sans match
\`\`\`

### CROSS JOIN : le produit cartésien assumé
Toutes les combinaisons. Utile pour générer des grilles : « chaque mois × chaque canal, même sans vente » (pour des rapports sans trous), puis LEFT JOIN des données réelles dessus.

### SELF JOIN : une table jointe à elle-même
Indispensable dès qu'une table se référence : \`employes.manager_id → employes.id\`.
\`\`\`sql
SELECT e.nom AS employe, m.nom AS manager
FROM employes e
LEFT JOIN employes m ON m.id = e.manager_id;  -- LEFT : la direction n'a pas de manager
\`\`\`
Les ALIAS sont obligatoires (deux « exemplaires » de la table). Autres usages : paires de produits achetés ensemble, doublons (même email, id différent), comparaisons ligne à ligne (avant les fenêtres).

! Piège : un self join de « paires » sans condition \`a.id < b.id\` renvoie chaque paire deux fois + les paires (x,x).`,
      quiz: [
        { id: 'q-j2m2-1', pre: true, type: 'qcm', q: 'Réconcilier commandes et paiements en montrant AUSSI les commandes jamais payées ET les paiements orphelins : quelle jointure ?', choices: ['INNER', 'LEFT', 'FULL', 'CROSS'], answer: 2, why: 'Il faut les non-matchs des DEUX côtés : FULL JOIN (ou son émulation LEFT + UNION ALL + LEFT inversé filtré).' },
        { id: 'q-j2m2-2', type: 'flash', q: 'Émule un FULL JOIN sans le mot-clé FULL.', a: 'a LEFT JOIN b … UNION ALL … b LEFT JOIN a … WHERE a.clé IS NULL. La 2e branche n’ajoute que les lignes de b sans correspondance (pour éviter les doublons).' },
        { id: 'q-j2m2-3', type: 'qcm', q: 'Rapport « ventes par mois et par canal, y compris les combinaisons à zéro » : quelle brique génère la grille complète ?', choices: ['FULL JOIN ventes', 'CROSS JOIN mois × canaux puis LEFT JOIN ventes', 'GROUP BY mois, canal', 'UNION de 12 requêtes'], answer: 1, why: 'Le CROSS JOIN fabrique toutes les combinaisons attendues ; le LEFT JOIN y accroche les ventes réelles ; COALESCE(x,0) remplit les trous. GROUP BY seul ne peut pas inventer les combinaisons absentes.' },
        { id: 'q-j2m2-4', type: 'flash', q: 'Self join « employé → manager » : pourquoi LEFT plutôt qu’INNER ?', a: 'Parce que manager_id est NULL pour la direction : un INNER éliminerait les dirigeants du rapport. LEFT + alias e/m est la forme canonique.' },
      ],
    },
    {
      id: 'j2m3',
      titre: 'Semi et anti-jointures : EXISTS, NOT EXISTS',
      notions: ['anti-semi'],
      minutes: 50,
      lecon: `### Trois besoins, trois outils
- **Semi-jointure** : « les clients qui ONT au moins une commande » (je veux les clients, pas les commandes).
- **Anti-jointure** : « les clients qui n'ont AUCUNE commande ».
- Jointure classique : « les clients AVEC leurs commandes » (les deux).

### Semi : EXISTS ou IN
\`\`\`sql
SELECT * FROM clients c
WHERE EXISTS (SELECT 1 FROM commandes o WHERE o.client_id = c.id);
-- équivalent : WHERE c.id IN (SELECT client_id FROM commandes)
\`\`\`
Un INNER JOIN + DISTINCT ferait le job mais dupliquerait avant de dédupliquer : EXISTS s'arrête au premier match, exprime l'intention, et ne déforme jamais les lignes.

### Anti : NOT EXISTS (l'arme sûre)
\`\`\`sql
SELECT * FROM clients c
WHERE NOT EXISTS (SELECT 1 FROM commandes o WHERE o.client_id = c.id);
\`\`\`
Alternatives et leurs pièges :
- \`NOT IN (SELECT client_id …)\` : correct SEULEMENT si la sous-requête ne peut pas contenir de NULL (revois j1m2). Un seul NULL → résultat vide.
- \`LEFT JOIN … WHERE o.id IS NULL\` : correct et parfois plus lisible pour combiner avec d'autres colonnes.
! Standard senior : anti-jointure = NOT EXISTS par défaut. En entretien, mentionner le danger de NOT IN te classe immédiatement.

### Corrélation
La sous-requête d'EXISTS référence la ligne courante (\`c.id\`) : elle est « corrélée ». Les moteurs la transforment en semi/anti-jointure efficace — n'aie pas peur de la corrélation dans EXISTS.

### Cas composés (très entreprise)
« Clients ayant commandé en 2026 mais JAMAIS via mobile » :
\`\`\`sql
SELECT c.nom FROM clients c
WHERE EXISTS (SELECT 1 FROM commandes o WHERE o.client_id=c.id AND o.date_commande>='2026-01-01')
  AND NOT EXISTS (SELECT 1 FROM commandes o WHERE o.client_id=c.id AND o.canal='mobile');
\`\`\`
Chaque contrainte devient un EXISTS/NOT EXISTS indépendant : lisible, composable, juste.`,
      quiz: [
        { id: 'q-j2m3-1', pre: true, type: 'qcm', q: '« Produits jamais commandés » : quelle version est FAUSSE si lignes_commande.produit_id pouvait être NULL ?', choices: ['NOT EXISTS corrélé', 'LEFT JOIN … WHERE l.produit_id IS NULL', 'id NOT IN (SELECT produit_id FROM lignes_commande)', 'Toutes sont equivalentes'], answer: 2, why: 'NOT IN + un NULL dans la liste → INCONNU partout → zéro ligne renvoyée, silencieusement. NOT EXISTS et LEFT…IS NULL restent corrects.' },
        { id: 'q-j2m3-2', type: 'qcm', q: 'Pourquoi préférer EXISTS à INNER JOIN + DISTINCT pour « clients ayant au moins un avis » ?', choices: ['DISTINCT est déprécié', 'EXISTS garde une ligne par client sans dupliquer puis dédupliquer, et dit l’intention', 'JOIN ne marche pas avec avis', 'EXISTS est toujours 10× plus rapide'], answer: 1, why: 'Sémantique de semi-jointure : on ne veut PAS des lignes d’avis. EXISTS s’arrête au premier match ; le JOIN fabrique le fan-out pour le re-compresser ensuite.' },
        { id: 'q-j2m3-3', type: 'flash', q: 'Écris l’anti-jointure « employés sans aucune affectation projet » (2 formes).', a: 'WHERE NOT EXISTS (SELECT 1 FROM affectations a WHERE a.employe_id = e.id) — ou LEFT JOIN affectations a ON a.employe_id=e.id WHERE a.employe_id IS NULL.' },
        { id: 'q-j2m3-4', type: 'qcm', q: '« Utilisateurs avec abonnement actif mais aucune session depuis 30 jours » (churn risk) se traduit par…', choices: ['Deux EXISTS', 'Un EXISTS + un NOT EXISTS', 'Deux NOT EXISTS', 'Un FULL JOIN'], answer: 1, why: 'EXISTS(abonnement actif) AND NOT EXISTS(session récente) : chaque exigence indépendante devient sa clause. Pattern d’alerting ultra courant.' },
      ],
    },
    {
      id: 'j2m4',
      titre: 'Jointures multiples et fan-out',
      notions: ['fan-out'],
      minutes: 45,
      lecon: `### Le fan-out : multiplication silencieuse
Joindre une table « 1 » à une table « N » duplique chaque ligne de gauche N fois. Enchaîne DEUX tables « N » indépendantes et tu obtiens N×M lignes : les agrégats explosent.
\`\`\`sql
-- ❌ CA par commande FAUX si une commande a 3 lignes et 2 paiements :
SELECT o.id, SUM(l.quantite * l.prix_unitaire) AS ca, SUM(p.montant) AS paye
FROM commandes o
JOIN lignes_commande l ON l.commande_id = o.id
JOIN paiements p       ON p.commande_id = o.id
GROUP BY o.id;   -- chaque ligne est comptée 2×, chaque paiement 3× !
\`\`\`

### L'antidote : agréger AVANT de joindre
\`\`\`sql
SELECT o.id, la.ca, pa.paye
FROM commandes o
LEFT JOIN (SELECT commande_id, SUM(quantite * prix_unitaire * (1 - remise_pct/100.0)) AS ca
           FROM lignes_commande GROUP BY commande_id) la ON la.commande_id = o.id
LEFT JOIN (SELECT commande_id, SUM(montant) AS paye
           FROM paiements WHERE statut = 'valide' GROUP BY commande_id) pa ON pa.commande_id = o.id;
\`\`\`
Chaque branche « N » est réduite à UNE ligne par commande avant la jointure : plus aucune interaction. Avec les CTE du jour 3 ce sera encore plus lisible.

### Détecter un fan-out
- Le total d'un rapport joint > total de la table source seule → duplication.
- \`COUNT(*)\` avant/après jointure ; \`COUNT(DISTINCT o.id)\` vs \`COUNT(*)\`.
- Réflexe revue de code : pour chaque JOIN, demande « combien de lignes en face ? 0/1 ou N ? ». Deux N sur le même parent = danger.

### DISTINCT n'est pas un correctif
Saupoudrer DISTINCT « parce que ça doublonne » masque le symptôme et casse les sommes (deux lignes légitimes identiques fusionnent). Le fix est structurel : pré-agréger ou repenser la jointure.

> Ordre des JOIN : l'optimiseur réordonne comme il veut ; écris-les dans l'ordre LOGIQUE pour le lecteur (table pivot d'abord, satellites ensuite).`,
      quiz: [
        { id: 'q-j2m4-1', pre: true, type: 'qcm', q: 'Une commande a 3 lignes et 2 paiements. Après JOIN lignes + JOIN paiements, combien de lignes pour cette commande ?', choices: ['3', '5', '6', '2'], answer: 2, why: 'Produit des deux branches indépendantes : 3 × 2 = 6. Tout SUM dessus est multiplié d’autant : lignes ×2, paiements ×3.' },
        { id: 'q-j2m4-2', type: 'qcm', q: 'Le dashboard finance affiche un CA 2,3× trop haut depuis qu’on a ajouté les paiements au rapport. Correctif senior ?', choices: ['Ajouter DISTINCT', 'Agréger lignes et paiements chacun dans sa sous-requête AVANT la jointure', 'Passer en FULL JOIN', 'Supprimer le GROUP BY'], answer: 1, why: 'Pré-agréger ramène chaque branche à 1 ligne par commande : le fan-out disparaît structurellement. DISTINCT masquerait et fausserait autrement.' },
        { id: 'q-j2m4-3', type: 'flash', q: 'Deux vérifications rapides pour prouver un fan-out à un collègue.', a: '1) COUNT(*) du rapport vs COUNT(*) de la table pivot (plus de lignes = duplication). 2) COUNT(*) vs COUNT(DISTINCT clé_pivot) dans le rapport : s’ils diffèrent, des parents sont dupliqués.' },
        { id: 'q-j2m4-4', type: 'flash', q: 'Pourquoi DISTINCT est un faux correctif au fan-out ?', a: 'Il fusionne aussi des lignes légitimement identiques et n’empêche pas les agrégats calculés AVANT la déduplication d’être faux. La solution est de pré-agréger chaque branche N.' },
      ],
    },
  ],
};
