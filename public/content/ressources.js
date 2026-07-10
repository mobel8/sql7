// Ressources SQL — synthèse de recherches web (vérifiées juillet 2026) + références de fond.
// Chaque entrée : pourquoi elle vaut ton temps, et QUAND l'utiliser dans le plan 7 jours.
export const RESSOURCES = [
  {
    cat: 'Pratique interactive',
    items: [
      { nom: 'PostgreSQL Exercises', url: 'https://pgexercises.com/', niveau: 'inter → avancé', desc: 'Exercices progressifs sur une base réaliste de club sportif, corrigés expliqués. Parfait en complément des jours 2-3 pour varier les schémas.' },
      { nom: 'DataLemur', url: 'https://datalemur.com/', niveau: 'inter → expert', desc: 'Questions d’entretiens réels (FAANG et scale-ups data), solutions détaillées. À attaquer à partir du jour 4 : ses questions fenêtres sont exactement le niveau attendu.' },
      { nom: 'StrataScratch', url: 'https://www.stratascratch.com/', niveau: 'inter → expert', desc: 'Grande banque de questions d’entretien issues d’entreprises réelles, filtrables par difficulté et par notion. Le mode gratuit suffit pour s’entraîner sérieusement.' },
      { nom: 'LeetCode — volet Database', url: 'https://leetcode.com/problemset/database/', niveau: 'inter → expert', desc: 'Les classiques chronométrables. Vise les Medium/Hard après le jour 4 ; les Hard SQL de LeetCode = niveau examen final de SQL7.' },
      { nom: 'HackerRank SQL', url: 'https://www.hackerrank.com/domains/sql', niveau: 'débutant → avancé', desc: 'Bien balisé par thème, utile pour dérouiller vite une notion précise (agrégations, jointures) en une session courte.' },
      { nom: 'SQLZoo', url: 'https://sqlzoo.net/', niveau: 'débutant → inter', desc: 'Le bac à sable historique, bien pour un échauffement rapide, en dessous de ton niveau cible sinon.' },
    ],
  },
  {
    cat: 'Cours et tutoriels de référence',
    items: [
      { nom: 'Mode SQL Tutorial', url: 'https://mode.com/sql-tutorial/', niveau: 'inter → avancé', desc: 'Le meilleur tutoriel orienté ANALYTIQUE : sa partie fenêtres et son SQL analytique rejoignent les jours 4 et 7. Rédaction limpide.' },
      { nom: 'SQLBolt', url: 'https://sqlbolt.com/', niveau: 'débutant → inter', desc: 'Interactif et court : si un fondamental vacille au jour 1, c’est la piqûre de rappel la plus rapide du web.' },
      { nom: 'Documentation SQLite — SQL syntax', url: 'https://www.sqlite.org/lang.html', niveau: 'référence', desc: 'La référence exacte du dialecte utilisé dans SQL7 (fenêtres, UPSERT, CTE, JSON). Concise et fiable.' },
      { nom: 'Documentation PostgreSQL', url: 'https://www.postgresql.org/docs/current/', niveau: 'référence', desc: 'LA référence SQL du monde professionnel : chapitres Queries, Window Functions et Indexes à lire en miroir des jours 4 et 6 pour la syntaxe Postgres.' },
    ],
  },
  {
    cat: 'Performance (niveau senior)',
    items: [
      { nom: 'Use The Index, Luke!', url: 'https://use-the-index-luke.com/', niveau: 'avancé → expert', desc: 'L’édition web gratuite de « SQL Performance Explained » (Markus Winand) : indexation et plans expliqués pour les développeurs, tous moteurs. LE complément du jour 6 — vérifié actif en 2026.' },
      { nom: 'SQL Performance Explained (livre)', url: 'https://sql-performance-explained.com/', niveau: 'expert', desc: 'La version papier/PDF approfondie : ~200 pages qui font passer du « ça marche » au « je sais pourquoi c’est rapide ». Le livre le plus rentable du domaine.' },
      { nom: 'EXPLAIN QUERY PLAN (doc SQLite)', url: 'https://www.sqlite.org/eqp.html', niveau: 'avancé', desc: 'Comprendre exactement ce que racontent SCAN / SEARCH / COVERING INDEX que tu manipules au jour 6.' },
      { nom: 'Postgres EXPLAIN, visualisé', url: 'https://explain.dalibo.com/', niveau: 'avancé → expert', desc: 'Colle un plan Postgres, obtiens une visualisation annotée. Excellent pour muscler la lecture de plans complexes après le jour 6.' },
    ],
  },
  {
    cat: 'Style, modélisation, culture',
    items: [
      { nom: 'SQL Style Guide (Simon Holywell)', url: 'https://www.sqlstyle.guide/', niveau: 'tous', desc: 'Conventions de lisibilité (casse, alias, indentation). Un senior se reconnaît aussi à un SQL propre en revue.' },
      { nom: 'Modern SQL (Markus Winand)', url: 'https://modern-sql.com/', niveau: 'avancé → expert', desc: 'Le SQL POST-92 : LATERAL, FILTER, fenêtres, WITH… avec la matrice de support par moteur. Idéal pour briller en entretien sur « les nouveautés SQL ».' },
      { nom: 'DB Fiddle', url: 'https://www.db-fiddle.com/', niveau: 'outil', desc: 'Bac à sable multi-moteurs partageable : reproduis un exercice SQL7 en syntaxe PostgreSQL ou MySQL pour vérifier la portabilité de tes réflexes.' },
      { nom: 'Anti-patterns : « SQL Antipatterns » (Bill Karwin)', url: 'https://pragprog.com/titles/bksqla/sql-antipatterns/', niveau: 'avancé', desc: 'Catalogue des erreurs de conception classiques (EAV, arbres naïfs, FLOAT monétaire…). Le pendant modélisation de nos exercices pièges.' },
    ],
  },
];
