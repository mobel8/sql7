// Méthodes d'apprentissage rapide — la synthèse ET la façon dont SQL7 les applique.
export const METHODES = [
  {
    id: 'active-recall',
    nom: 'Rappel actif (retrieval practice)',
    resume: 'Se forcer à RÉCUPÉRER l’information de mémoire (question → réponse) ancre bien plus que relire ou surligner. Roediger & Karpicke (2006) : à une semaine, les groupes testés retiennent ~50 % de mieux que les groupes « relecture ». Dunlosky et al. (2013) classent la pratique du test parmi les deux seules techniques « haute utilité ».',
    application: 'Chaque module contient un quiz de rappel : tu réponds AVANT de voir la correction, et chaque carte t’explique le pourquoi. Les leçons sont volontairement denses mais courtes : le gros du temps se passe à produire du SQL, pas à le relire.',
  },
  {
    id: 'pretest',
    nom: 'Effet de pré-test (pretesting)',
    resume: 'Tenter de répondre AVANT d’avoir appris — même en se trompant — prépare le cerveau à encoder la bonne réponse (Kornell, Hays & Bjork, 2009). L’erreur productive est un accélérateur, pas un échec.',
    application: 'Les cartes marquées « Pré-test » s’affichent AVANT la leçon de chaque module : réponds à l’instinct, puis lis la leçon avec la question encore chaude. Le badge te rappelle que l’erreur y est attendue.',
  },
  {
    id: 'spaced',
    nom: 'Répétition espacée',
    resume: 'Revoir juste avant d’oublier bat massivement le bachotage massé (Cepeda et al., 2006 : méta-analyse sur 254 études). Les intervalles croissants (1, 2, 4, 7 jours) exploitent la courbe de l’oubli.',
    application: 'Chaque carte de quiz a une échéance : réussie → elle revient plus tard (1, 2, 4 puis 7 jours) ; ratée → elle revient dès le lendemain. L’onglet Révisions te sert chaque jour EXACTEMENT ce qui arrive à échéance — 10 minutes par jour suffisent à verrouiller les 6 jours précédents.',
  },
  {
    id: 'interleaving',
    nom: 'Interleaving (mélange des notions)',
    resume: 'S’entraîner en blocs (AAA-BBB) donne une illusion de maîtrise ; mélanger (A-B-C-A-C-B) force à CHOISIR la bonne technique à chaque problème — la compétence réelle d’un senior (Rohrer & Taylor, 2007).',
    application: 'Les révisions mélangent les jours précédents ; les exercices Boss et l’examen final combinent 2 à 3 notions sans te dire lesquelles : identifier la technique fait partie de l’exercice, exactement comme en entretien.',
  },
  {
    id: 'deliberate',
    nom: 'Pratique délibérée',
    resume: 'Progresser vite = travailler à la LIMITE de son niveau, avec retour immédiat et correction ciblée (Ericsson). Trop facile : rien n’est appris ; trop dur sans feedback : on renforce des erreurs.',
    application: 'Trois niveaux (intermédiaire → expert) gradués dans chaque module, validation par exécution réelle à chaque tentative, indices PROGRESSIFS (un coup de pouce, pas la réponse), et les exercices ratés reviennent dans ta file jusqu’à réussite.',
  },
  {
    id: 'errorful',
    nom: 'Apprentissage par l’erreur (exercices pièges)',
    resume: 'Corriger un piège qu’on a soi-même subi crée un marquage mémoriel fort (hypercorrection effect, Butterfield & Metcalfe) : on ne retombe plus dans un piège qu’on a déminé soi-même.',
    application: 'Les exercices badgés « Piège » te donnent une requête PLAUSIBLE mais fausse (NOT IN + NULL, LEFT JOIN annulé par WHERE, fan-out, RANGE vs ROWS…) : à toi de diagnostiquer et corriger — le geste exact de la revue de code senior.',
  },
  {
    id: 'feynman',
    nom: 'Technique de Feynman',
    resume: 'Expliquer une notion avec ses propres mots simples expose immédiatement les trous de compréhension. Effet d’auto-explication documenté par Chi et al. (1994).',
    application: 'Chaque module se termine par un encart « Explique-le » : écris en 2-3 phrases ce que tu viens d’apprendre, comme à un collègue junior. Tes notes sont conservées et relisibles depuis le module.',
  },
  {
    id: 'transfer',
    nom: 'Contexte réaliste (transfert)',
    resume: 'La mémoire est contextuelle : apprendre dans des situations proches de l’usage réel maximise le transfert au poste de travail. Un exercice « ticket du DAF » se rappelle mieux qu’un exercice « table A, table B ».',
    application: 'Trois bases réalistes (e-commerce, RH, SaaS) et des énoncés formulés comme de vrais tickets d’entreprise : demandes du DAF, bugs remontés par le support, revues de perf. L’examen simule une session d’entretien technique.',
  },
];
