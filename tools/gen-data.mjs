// tools/gen-data.mjs — génère public/data/{boutique,entreprise,saas}.sql
// Déterministe (LCG seedé) : le même fichier à chaque exécution, committable.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
fs.mkdirSync(OUT, { recursive: true });

/* ---------- PRNG déterministe ---------- */
let seed = 424242;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)); // inclusif
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;

const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const tstr = (d) => dstr(d) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
const addD = (d, n) => new Date(d.getTime() + n * 86400000);
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const N = 'NULL';

const PRENOMS = ['Léa', 'Hugo', 'Chloé', 'Lucas', 'Emma', 'Nathan', 'Jade', 'Louis', 'Alice', 'Jules', 'Lina', 'Adam', 'Rose', 'Gabriel', 'Anna', 'Raphaël', 'Zoé', 'Arthur', 'Nora', 'Tom', 'Iris', 'Sacha', 'Maya', 'Noah', 'Eva', 'Liam', 'Camille', 'Ethan', 'Manon', 'Aaron'];
const NOMS = ['Martin', 'Bernard', 'Thomas', 'Petit', 'Robert', 'Richard', 'Durand', 'Dubois', 'Moreau', 'Laurent', 'Simon', 'Michel', 'Lefebvre', 'Leroy', 'Roux', 'David', 'Bertrand', 'Morel', 'Fournier', 'Girard', 'Bonnet', 'Dupont', 'Lambert', 'Fontaine', 'Rousseau', 'Vincent', 'Muller', 'Faure', 'Andre', 'Mercier'];
const VILLES = [['Paris', 'France'], ['Lyon', 'France'], ['Marseille', 'France'], ['Lille', 'France'], ['Bordeaux', 'France'], ['Nantes', 'France'], ['Toulouse', 'France'], ['Bruxelles', 'Belgique'], ['Liège', 'Belgique'], ['Genève', 'Suisse'], ['Lausanne', 'Suisse'], ['Montréal', 'Canada'], ['Québec', 'Canada'], ['Casablanca', 'Maroc'], ['Dakar', 'Sénégal']];

/* ============================== BOUTIQUE ============================== */
function genBoutique() {
  const L = [];
  L.push(`-- Dataset « boutique » : e-commerce (généré par tools/gen-data.mjs, déterministe)
CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  parent_id INTEGER REFERENCES categories(id)
);
CREATE TABLE produits (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  categorie_id INTEGER NOT NULL REFERENCES categories(id),
  prix REAL NOT NULL,
  cout REAL NOT NULL,
  stock INTEGER NOT NULL,
  actif INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE clients (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  email TEXT UNIQUE,
  ville TEXT,
  pays TEXT,
  segment TEXT,               -- 'perso' | 'pro' | NULL (inconnu)
  date_inscription TEXT NOT NULL
);
CREATE TABLE commandes (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  date_commande TEXT NOT NULL,
  statut TEXT NOT NULL,       -- 'livree' | 'expediee' | 'en_cours' | 'annulee'
  canal TEXT NOT NULL         -- 'web' | 'mobile' | 'boutique'
);
CREATE TABLE lignes_commande (
  commande_id INTEGER NOT NULL REFERENCES commandes(id),
  produit_id INTEGER NOT NULL REFERENCES produits(id),
  quantite INTEGER NOT NULL,
  prix_unitaire REAL NOT NULL,
  remise_pct INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (commande_id, produit_id)
);
CREATE TABLE paiements (
  id INTEGER PRIMARY KEY,
  commande_id INTEGER NOT NULL REFERENCES commandes(id),
  montant REAL NOT NULL,
  methode TEXT NOT NULL,      -- 'carte' | 'paypal' | 'virement'
  statut TEXT NOT NULL,       -- 'valide' | 'echoue' | 'rembourse'
  date_paiement TEXT NOT NULL
);
CREATE TABLE avis (
  id INTEGER PRIMARY KEY,
  produit_id INTEGER NOT NULL REFERENCES produits(id),
  client_id INTEGER NOT NULL REFERENCES clients(id),
  note INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
  commentaire TEXT,
  date_avis TEXT NOT NULL
);`);

  // catégories avec hiérarchie (2 niveaux + racines)
  const cats = [
    [1, 'High-Tech', null], [2, 'Maison', null], [3, 'Sport', null], [4, 'Culture', null],
    [5, 'Ordinateurs', 1], [6, 'Audio', 1], [7, 'Téléphonie', 1],
    [8, 'Cuisine', 2], [9, 'Déco', 2],
    [10, 'Fitness', 3], [11, 'Outdoor', 3],
    [12, 'Livres', 4], [13, 'Jeux', 4],
  ];
  L.push('INSERT INTO categories (id, nom, parent_id) VALUES\n' + cats.map(([i, n, p]) => `(${i}, ${q(n)}, ${p ?? N})`).join(',\n') + ';');

  // produits
  const PROD_BASE = {
    5: ['PC portable Aero', 'PC fixe Tour X', 'Écran 27" QHD', 'Clavier méca K2', 'Souris Precision', 'Hub USB-C', 'SSD 1 To', 'Webcam HD Pro'],
    6: ['Casque Studio One', 'Enceinte Boom', 'Barre de son Ciné', 'Écouteurs Pulse', 'Micro Podcast'],
    7: ['Smartphone Nova 12', 'Smartphone Nova 12 Pro', 'Coque Nova', 'Chargeur 65W', 'Montre connectée Fit'],
    8: ['Robot pâtissier Chef', 'Blender Vita', 'Poêle inox 28cm', 'Couteau Santoku', 'Machine espresso Aroma'],
    9: ['Lampe Halo', 'Tapis Berbère', 'Cadre photo trio', 'Vase Terra'],
    10: ['Tapis de yoga Grip', 'Haltères 2x10kg', 'Kettlebell 16kg', 'Corde à sauter Speed', 'Banc de muscu Flex'],
    11: ['Tente 2p UltraLight', 'Sac 45L Trek', 'Gourde isotherme 1L', 'Lampe frontale 400lm'],
    12: ['Roman « La Crête »', 'Essai « Data & Nous »', 'BD « Orbites » T1', 'Guide SQL avancé', 'Polar « Minuit 12 »'],
    13: ['Jeu de société Strate', 'Puzzle 1000 Ciel', 'Cartes Duel Pro', 'Casse-tête Inox'],
  };
  const prods = [];
  let pid = 1;
  for (const [cat, names] of Object.entries(PROD_BASE)) {
    for (const nom of names) {
      const prix = ri(8, 1400) + 0.99;
      prods.push([pid, nom, Number(cat), prix, Math.round(prix * (0.45 + rnd() * 0.25) * 100) / 100, ri(0, 120), chance(0.92) ? 1 : 0]);
      pid++;
    }
  }
  L.push('INSERT INTO produits (id, nom, categorie_id, prix, cout, stock, actif) VALUES\n' + prods.map((p) => `(${p[0]}, ${q(p[1])}, ${p[2]}, ${p[3]}, ${p[4]}, ${p[5]}, ${p[6]})`).join(',\n') + ';');

  // clients — certains sans commande, segments NULL parfois
  const base = new Date(Date.UTC(2025, 0, 1));
  const clients = [];
  for (let i = 1; i <= 80; i++) {
    const nom = pick(PRENOMS) + ' ' + pick(NOMS);
    const [ville, pays] = pick(VILLES);
    clients.push([i, nom, nom.toLowerCase().replace(/[^a-z]/g, '.') + i + '@exemple.fr', ville, pays,
      chance(0.15) ? N : q(chance(0.3) ? 'pro' : 'perso'), q(dstr(addD(base, ri(0, 400))))]);
  }
  L.push('INSERT INTO clients (id, nom, email, ville, pays, segment, date_inscription) VALUES\n' + clients.map((c) => `(${c[0]}, ${q(c[1])}, ${q(c[2])}, ${q(c[3])}, ${q(c[4])}, ${c[5]}, ${c[6]})`).join(',\n') + ';');

  // Produits JAMAIS commandés (anti-jointures) : réservés hors des lignes de commande.
  const JAMAIS_VENDUS = new Set([11, 23, 37]);
  prods[11 - 1][5] = 30; prods[11 - 1][6] = 1;  // actif, stock > 0 (dormant 2026)
  prods[23 - 1][5] = 0;  prods[23 - 1][6] = 1;  // actif, stock 0 (cible du grand ménage)
  prods[37 - 1][5] = 12; prods[37 - 1][6] = 1;  // actif, stock > 0

  // commandes + lignes + paiements
  const cmds = [], lignes = [], paies = [];
  let cid = 1, payid = 1;
  for (let i = 1; i <= 400; i++) {
    const client = ri(1, 74); // les clients 75-80 n'ont JAMAIS commandé (anti-jointures)
    const d = addD(base, ri(30, 545));
    const statut = pick(['livree', 'livree', 'livree', 'livree', 'expediee', 'en_cours', 'annulee']);
    const canal = pick(['web', 'web', 'web', 'mobile', 'mobile', 'boutique']);
    cmds.push([cid, client, q(dstr(d)), q(statut), q(canal)]);
    const nLignes = ri(1, 5);
    const used = new Set();
    let total = 0;
    for (let l = 0; l < nLignes; l++) {
      let p;
      do { p = ri(1, prods.length); } while (used.has(p) || JAMAIS_VENDUS.has(p));
      used.add(p);
      const qty = ri(1, 4);
      const pu = prods[p - 1][3];
      const rem = pick([0, 0, 0, 0, 5, 10, 15, 20]);
      lignes.push([cid, p, qty, pu, rem]);
      total += qty * pu * (1 - rem / 100);
    }
    total = Math.round(total * 100) / 100;
    if (statut !== 'annulee') {
      if (chance(0.06)) {
        // paiement en 2 fois
        const p1 = Math.round(total * 0.5 * 100) / 100;
        paies.push([payid++, cid, p1, q(pick(['carte', 'paypal'])), q('valide'), q(dstr(d))]);
        paies.push([payid++, cid, Math.round((total - p1) * 100) / 100, q('carte'), q('valide'), q(dstr(addD(d, 30)))]);
      } else if (chance(0.05)) {
        paies.push([payid++, cid, total, q('carte'), q('echoue'), q(dstr(d))]); // échec sans reprise (impayé!)
      } else {
        paies.push([payid++, cid, total, q(pick(['carte', 'carte', 'paypal', 'virement'])), q('valide'), q(dstr(d))]);
        if (chance(0.03)) paies.push([payid++, cid, -total, q('carte'), q('rembourse'), q(dstr(addD(d, ri(3, 20))))]);
      }
    }
    cid++;
  }
  L.push('INSERT INTO commandes (id, client_id, date_commande, statut, canal) VALUES\n' + cmds.map((c) => `(${c[0]}, ${c[1]}, ${c[2]}, ${c[3]}, ${c[4]})`).join(',\n') + ';');
  L.push('INSERT INTO lignes_commande (commande_id, produit_id, quantite, prix_unitaire, remise_pct) VALUES\n' + lignes.map((l) => `(${l[0]}, ${l[1]}, ${l[2]}, ${l[3]}, ${l[4]})`).join(',\n') + ';');
  L.push('INSERT INTO paiements (id, commande_id, montant, methode, statut, date_paiement) VALUES\n' + paies.map((p) => `(${p[0]}, ${p[1]}, ${p[2]}, ${p[3]}, ${p[4]}, ${p[5]})`).join(',\n') + ';');

  // avis (des produits sans avis, des clients multi-avis)
  const avis = [];
  for (let i = 1; i <= 300; i++) {
    avis.push([i, ri(1, Math.floor(prods.length * 0.8)), ri(1, 74), ri(1, 5),
      chance(0.4) ? N : q(pick(['Très satisfait', 'Conforme', 'Bof', 'Excellent rapport qualité-prix', 'Livraison lente', 'Top !', 'Déçu par la finition'])),
      q(dstr(addD(base, ri(60, 545))))]);
  }
  L.push('INSERT INTO avis (id, produit_id, client_id, note, commentaire, date_avis) VALUES\n' + avis.map((a) => `(${a[0]}, ${a[1]}, ${a[2]}, ${a[3]}, ${a[4]}, ${a[5]})`).join(',\n') + ';');

  return L.join('\n\n');
}

/* ============================== ENTREPRISE ============================== */
function genEntreprise() {
  const L = [];
  L.push(`-- Dataset « entreprise » : RH avec hiérarchie manager et historique de salaires
CREATE TABLE departements (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  budget INTEGER NOT NULL
);
CREATE TABLE employes (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  email TEXT UNIQUE,
  departement_id INTEGER REFERENCES departements(id),
  manager_id INTEGER REFERENCES employes(id),   -- NULL = direction
  poste TEXT NOT NULL,
  date_embauche TEXT NOT NULL,
  date_depart TEXT                               -- NULL = toujours en poste
);
CREATE TABLE salaires (
  employe_id INTEGER NOT NULL REFERENCES employes(id),
  montant INTEGER NOT NULL,
  date_effet TEXT NOT NULL,
  PRIMARY KEY (employe_id, date_effet)
);
CREATE TABLE projets (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  departement_id INTEGER NOT NULL REFERENCES departements(id),
  date_debut TEXT NOT NULL,
  date_fin TEXT
);
CREATE TABLE affectations (
  employe_id INTEGER NOT NULL REFERENCES employes(id),
  projet_id INTEGER NOT NULL REFERENCES projets(id),
  role TEXT NOT NULL,
  pct_temps INTEGER NOT NULL,
  PRIMARY KEY (employe_id, projet_id)
);`);

  const deps = [[1, 'Ingénierie', 2400000], [2, 'Produit', 900000], [3, 'Ventes', 1200000], [4, 'Marketing', 700000], [5, 'Support', 500000], [6, 'RH', 350000]];
  L.push('INSERT INTO departements (id, nom, budget) VALUES\n' + deps.map((d) => `(${d[0]}, ${q(d[1])}, ${d[2]})`).join(',\n') + ';');

  const base = new Date(Date.UTC(2019, 0, 1));
  const POSTES = {
    1: ['Dév junior', 'Dév', 'Dév senior', 'Lead dev', 'Architecte', 'Data engineer', 'SRE'],
    2: ['Product manager', 'Product designer', 'UX researcher'],
    3: ['Commercial', 'Account manager', 'Responsable ventes'],
    4: ['Chargé marketing', 'Growth manager', 'Content manager'],
    5: ['Agent support', 'Support senior'],
    6: ['Chargé RH', 'Recruteur'],
  };
  const emps = [];
  // Direction (managers racines)
  emps.push([1, 'Claire Fontaine', 1, null, 'VP Ingénierie', dstr(addD(base, 10)), null]);
  emps.push([2, 'Marc Dubois', 3, null, 'VP Ventes', dstr(addD(base, 40)), null]);
  emps.push([3, 'Sona Diallo', 2, null, 'VP Produit', dstr(addD(base, 100)), null]);
  // middle managers
  const mm = [];
  for (let i = 4; i <= 12; i++) {
    const dep = pick([1, 1, 1, 2, 3, 4, 5, 6]);
    const boss = dep === 1 ? 1 : dep === 3 ? 2 : dep === 2 ? 3 : pick([1, 2, 3]);
    emps.push([i, pick(PRENOMS) + ' ' + pick(NOMS), dep, boss, 'Manager ' + deps[dep - 1][1], dstr(addD(base, ri(60, 700))), null]);
    mm.push([i, dep]);
  }
  for (let i = 13; i <= 60; i++) {
    const [mgr, dep] = pick(mm);
    const emb = addD(base, ri(100, 2400));
    const depart = chance(0.15) ? q(dstr(addD(emb, ri(200, 1200)))) : null;
    emps.push([i, pick(PRENOMS) + ' ' + pick(NOMS), dep, mgr, pick(POSTES[dep]), dstr(emb), depart]);
  }
  L.push('INSERT INTO employes (id, nom, email, departement_id, manager_id, poste, date_embauche, date_depart) VALUES\n'
    + emps.map((e) => `(${e[0]}, ${q(e[1])}, ${q(e[1].toLowerCase().replace(/[^a-z]/g, '.') + e[0] + '@entreprise.fr')}, ${e[2]}, ${e[3] ?? N}, ${q(e[4])}, ${q(e[5])}, ${e[6] ?? N})`).join(',\n') + ';');

  // historique de salaires : 1 à 5 révisions par employé, croissantes
  const sals = [];
  for (const e of emps) {
    const nRev = ri(1, 5);
    let montant = ri(28, 95) * 1000;
    let d = new Date(e[5] + 'T00:00:00Z');
    for (let r = 0; r < nRev; r++) {
      sals.push([e[0], montant, dstr(d)]);
      montant = Math.round(montant * (1 + (ri(2, 9) / 100)) / 500) * 500;
      d = addD(d, ri(300, 500));
      if (d > new Date(Date.UTC(2026, 5, 1))) break;
    }
  }
  L.push('INSERT INTO salaires (employe_id, montant, date_effet) VALUES\n' + sals.map((s) => `(${s[0]}, ${s[1]}, ${q(s[2])})`).join(',\n') + ';');

  const projets = [];
  const PNOMS = ['Refonte portail', 'App mobile v2', 'Migration cloud', 'CRM interne', 'Site vitrine', 'Data warehouse', 'Chatbot support', 'Programme fidélité', 'Outil devis', 'Portail RH', 'API partenaires', 'Tableau de bord ventes', 'Automatisation facturation', 'Observabilité', 'Refonte onboarding'];
  for (let i = 1; i <= 15; i++) {
    const deb = addD(base, ri(400, 2500));
    projets.push([i, PNOMS[i - 1], pick([1, 1, 1, 2, 3, 4, 5]), dstr(deb), chance(0.5) ? q(dstr(addD(deb, ri(60, 500)))) : null]);
  }
  L.push('INSERT INTO projets (id, nom, departement_id, date_debut, date_fin) VALUES\n' + projets.map((p) => `(${p[0]}, ${q(p[1])}, ${p[2]}, ${q(p[3])}, ${p[4] ?? N})`).join(',\n') + ';');

  const affs = [];
  const seen = new Set();
  for (let i = 0; i < 95; i++) {
    const e = ri(4, 60), p = ri(1, 15);
    if (seen.has(e + '-' + p)) continue;
    seen.add(e + '-' + p);
    affs.push([e, p, q(pick(['contributeur', 'contributeur', 'contributeur', 'lead', 'revue'])), pick([10, 20, 25, 50, 50, 75, 100])]);
  }
  L.push('INSERT INTO affectations (employe_id, projet_id, role, pct_temps) VALUES\n' + affs.map((a) => `(${a[0]}, ${a[1]}, ${a[2]}, ${a[3]})`).join(',\n') + ';');

  return L.join('\n\n');
}

/* ============================== SAAS ============================== */
function genSaas() {
  const L = [];
  L.push(`-- Dataset « saas » : produit SaaS, sessions et abonnements (analytique)
CREATE TABLE utilisateurs (
  id INTEGER PRIMARY KEY,
  pseudo TEXT NOT NULL UNIQUE,
  pays TEXT NOT NULL,
  date_signup TEXT NOT NULL,
  source TEXT                 -- 'ads' | 'seo' | 'parrainage' | NULL
);
CREATE TABLE abonnements (
  id INTEGER PRIMARY KEY,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  plan TEXT NOT NULL,         -- 'starter' | 'pro' | 'business'
  mrr INTEGER NOT NULL,       -- € / mois
  date_debut TEXT NOT NULL,
  date_fin TEXT               -- NULL = actif
);
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  jour TEXT NOT NULL,         -- date de la session
  duree_min INTEGER NOT NULL,
  appareil TEXT NOT NULL      -- 'desktop' | 'mobile' | 'tablette'
);
CREATE TABLE evenements (
  id INTEGER PRIMARY KEY,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  type TEXT NOT NULL,         -- 'signup' | 'projet_cree' | 'export' | 'invitation' | 'paiement' | 'upgrade'
  ts TEXT NOT NULL,
  valeur REAL                 -- montant pour 'paiement', sinon NULL
);
CREATE TABLE factures (
  id INTEGER PRIMARY KEY,
  abonnement_id INTEGER NOT NULL REFERENCES abonnements(id),
  periode TEXT NOT NULL,      -- 'YYYY-MM'
  montant REAL NOT NULL,
  statut TEXT NOT NULL,       -- 'payee' | 'en_retard' | 'annulee'
  date_emission TEXT NOT NULL
);`);

  const base = new Date(Date.UTC(2025, 6, 1));
  const PAYS = ['France', 'France', 'France', 'Belgique', 'Suisse', 'Canada', 'Maroc'];
  const users = [];
  for (let i = 1; i <= 120; i++) {
    users.push([i, pick(PRENOMS).toLowerCase() + '_' + pick(NOMS).toLowerCase() + i, pick(PAYS),
      dstr(addD(base, ri(0, 330))), chance(0.2) ? N : q(pick(['ads', 'ads', 'seo', 'seo', 'seo', 'parrainage']))]);
  }
  L.push('INSERT INTO utilisateurs (id, pseudo, pays, date_signup, source) VALUES\n' + users.map((u) => `(${u[0]}, ${q(u[1])}, ${q(u[2])}, ${q(u[3])}, ${u[4]})`).join(',\n') + ';');

  // abonnements : upgrades = plusieurs lignes par utilisateur, churn = date_fin non NULL
  const abos = [];
  let aid = 1;
  const PLANS = [['starter', 19], ['pro', 49], ['business', 99]];
  for (const u of users) {
    if (chance(0.35)) continue; // free users sans abonnement
    let deb = addD(new Date(u[3] + 'T00:00:00Z'), ri(0, 40));
    let planIdx = chance(0.7) ? 0 : 1;
    const nPhases = chance(0.25) ? 2 : 1;
    for (let ph = 0; ph < nPhases; ph++) {
      const [plan, mrr] = PLANS[Math.min(planIdx + ph, 2)];
      const churn = ph === nPhases - 1 ? chance(0.3) : true; // phase intermédiaire toujours terminée
      const fin = churn ? addD(deb, ri(28, 300)) : null;
      abos.push([aid++, u[0], plan, mrr, dstr(deb), fin ? q(dstr(fin)) : null]);
      if (!fin) break;
      deb = addD(fin, ph === nPhases - 1 ? 0 : ri(0, 5));
    }
  }
  L.push('INSERT INTO abonnements (id, utilisateur_id, plan, mrr, date_debut, date_fin) VALUES\n' + abos.map((a) => `(${a[0]}, ${a[1]}, ${q(a[2])}, ${a[3]}, ${q(a[4])}, ${a[5] ?? N})`).join(',\n') + ';');

  // sessions : streaks volontaires (gaps & islands)
  const sess = [];
  let sid = 1;
  for (const u of users) {
    const signup = new Date(u[3] + 'T00:00:00Z');
    let cursor = new Date(signup);
    const horizon = new Date(Date.UTC(2026, 5, 30));
    while (cursor <= horizon && sid <= 900) {
      if (chance(0.5)) {
        // streak de 1 à 8 jours consécutifs
        const len = ri(1, 8);
        for (let k = 0; k < len && cursor <= horizon; k++) {
          sess.push([sid++, u[0], dstr(cursor), ri(3, 95), pick(['desktop', 'desktop', 'mobile', 'mobile', 'tablette'])]);
          cursor = addD(cursor, 1);
        }
      }
      cursor = addD(cursor, ri(2, 30)); // trou
    }
  }
  L.push('INSERT INTO sessions (id, utilisateur_id, jour, duree_min, appareil) VALUES\n' + sess.map((s) => `(${s[0]}, ${s[1]}, ${q(s[2])}, ${s[3]}, ${q(s[4])})`).join(',\n') + ';');

  // événements
  const evs = [];
  let eid = 1;
  for (const u of users) {
    const signup = new Date(u[3] + 'T00:00:00Z');
    evs.push([eid++, u[0], q('signup'), q(tstr(addD(signup, 0))), N]);
    const n = ri(0, 14);
    for (let k = 0; k < n; k++) {
      const type = pick(['projet_cree', 'projet_cree', 'export', 'export', 'export', 'invitation', 'paiement', 'upgrade']);
      const d = addD(signup, ri(1, 320));
      d.setUTCHours(ri(7, 22), ri(0, 59), ri(0, 59));
      evs.push([eid++, u[0], q(type), q(tstr(d)), type === 'paiement' ? ri(19, 99) : N]);
    }
  }
  L.push('INSERT INTO evenements (id, utilisateur_id, type, ts, valeur) VALUES\n' + evs.map((e) => `(${e[0]}, ${e[1]}, ${e[2]}, ${e[3]}, ${e[4]})`).join(',\n') + ';');

  // factures mensuelles par abonnement
  const facts = [];
  let fid = 1;
  for (const a of abos) {
    let d = new Date(a[4] + 'T00:00:00Z');
    const fin = a[5] ? new Date(a[5].slice(1, -1) + 'T00:00:00Z') : new Date(Date.UTC(2026, 5, 30));
    while (d <= fin && fid <= 520) {
      const periode = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1);
      facts.push([fid++, a[0], q(periode), a[3], q(chance(0.9) ? 'payee' : chance(0.6) ? 'en_retard' : 'annulee'), q(dstr(d))]);
      d = addD(d, 30);
    }
  }
  L.push('INSERT INTO factures (id, abonnement_id, periode, montant, statut, date_emission) VALUES\n' + facts.map((f) => `(${f[0]}, ${f[1]}, ${f[2]}, ${f[3]}, ${f[4]}, ${f[5]})`).join(',\n') + ';');

  return L.join('\n\n');
}

/* ============================== écriture ============================== */
for (const [name, gen] of [['boutique', genBoutique], ['entreprise', genEntreprise], ['saas', genSaas]]) {
  const sql = gen();
  fs.writeFileSync(path.join(OUT, name + '.sql'), sql);
  console.log(name + '.sql : ' + (sql.length / 1024).toFixed(0) + ' Ko, ' + (sql.match(/INSERT INTO/g) || []).length + ' tables remplies');
}
