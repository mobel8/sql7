# SQL7 — 7 jours vers le niveau senior (+ bonus entreprise)

Bootcamp SQL local et intensif : 7 jours de cours + un jour 8 « Data stack :
BigQuery & dbt », 98 exercices type entreprise exécutés dans un vrai moteur SQL
(SQLite/WASM, embarqué) plus 8 transpositions BigQuery/dbt auto-évaluées,
validation automatique par exécution, répétition espacée, et un examen final
qui tranche : senior ou pas. Zéro dépendance npm, tout reste sur cette machine.

## Lancer

Double-clic sur le raccourci **SQL7** du Bureau (ou sur `SQL7.vbs`).
Le lanceur démarre le serveur en arrière-plan s'il ne tourne pas déjà, puis
ouvre SQL7 dans une fenêtre dédiée (mode application d'Edge).

À la main :

```
cd D:\sql7
node server.js        # puis ouvrir http://127.0.0.1:47622
```

Variables : `SQL7_PORT` (défaut 47622), `SQL7_DATA` (défaut `D:\sql7\data`).

## Le programme

| Jour | Thème | Modules |
|---|---|---|
| 1 | Fondations niveau pro | agrégations, NULL, CASE, dates/texte |
| 2 | Jointures en profondeur | ON vs WHERE, FULL/self, anti-jointures, fan-out |
| 3 | Sous-requêtes & CTE | corrélées, CTE, récursives, division relationnelle |
| 4 | Fonctions fenêtres | rangs, LAG/LEAD, frames/cumuls, gaps & islands |
| 5 | Modéliser & modifier | DDL/contraintes, transactions, UPSERT, vues |
| 6 | Performance | plans d'exécution, index, sargabilité, patterns d'accès |
| 7 | Synthèse expert | funnel/rétention/cohortes, pivot, JSON + examen final |
| 8 (bonus) | Data stack : BigQuery & dbt | dialecte GoogleSQL, UNNEST/QUALIFY, partitions/coûts ; dbt : modèles, ref(), tests, materializations, structure pro |

Le jour 8 est le pont vers l'entreprise : quiz validés comme le reste (SRS),
exercices de **transposition** (la requête du programme, exécutable et vérifiée,
à réécrire en BigQuery puis comparer à la référence point par point) et rédaction
dbt (modèle + schema.yml). Pas d'exécution BigQuery locale, c'est assumé : la
pratique réelle passe par le bac à sable BigQuery gratuit (1 Tio de requêtes/mois,
sans carte) et dbt Core + DuckDB en local (voir Ressources).

Chaque module : **pré-test** (effet de test) → **leçon** dense → **quiz** à feedback
expliqué → **exercices** gradués (intermédiaire → expert) → encart **Feynman**.
S'y ajoutent 8 **exercices pièges** (requêtes plausibles à déboguer), 10 **boss**
combinant plusieurs notions, et l'**examen final** (8 exercices sans aide,
seuil senior : 80 % + maîtrise globale ≥ 65 %).

## Les méthodes appliquées (pas juste racontées)

Rappel actif, pré-test, répétition espacée (échéances 1/2/4/7 j dans l'onglet
Révisions), interleaving (boss + révisions mélangées), pratique délibérée
(indices progressifs, jamais la réponse d'abord), apprentissage par l'erreur
(exercices pièges), Feynman, contexte réaliste (3 bases : e-commerce, RH, SaaS ;
énoncés en tickets d'entreprise). Détail et sources : onglet **Méthodes**.

## Architecture

```
server.js              serveur Node zéro dépendance (statique + API + persistance
                       atomique + backups quotidiens + récupération corruption)
public/logic.js        état/SRS/maîtrise/verdict — réducteur PUR partagé client/serveur
public/engine.js       exécution sql.js + comparaison de résultats + checks de
                       scripts (DDL/DML) et de plans d'exécution (regex)
public/content/        7 jours de cours, 111 cartes, 98 exercices, méthodes, ressources
public/views/          une vue par écran (accueil, jour, module, player, examen…)
public/vendor/         sql.js (SQLite 3.49 compilé en WASM), servi en local
tools/gen-data.mjs     génère les 3 datasets (déterministe, committable)
```

## Tests et preuve

```
cd D:\sql7
node tests/test-logic.mjs        # 11 tests : réducteur, SRS, maîtrise, verdict
node tests/verify-content.mjs    # 112 vérifications : CHAQUE solution s'exécute
                                 # et valide, résultats non vides, chaque piège
                                 # échoue tel quel, chaque check de plan échoue
                                 # sans la solution
```

Le harnais `verify-content` est la garantie forte : il exécute la solution de
référence des 98 exercices dans le vrai moteur à chaque modification du contenu.
