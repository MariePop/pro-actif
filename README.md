# CAP-Recherche

_Anciennement PRO-actif. Le Google Sheet et le dossier Drive gardent leur ancien nom. Site : https://mariepop.github.io/cap-recherche/ (dépôt `MariePop/cap-recherche`)._

Suivi des projets de recherche de Marie-Pauline Talabard : fiche par projet, journal des étapes, idées à flaguer (et à partager avec Benoît/Thomas pour les projets communs), accès des participants par code personnel.

- **Page** (`index.html`, `app.js`, `style.css`) : publique sur GitHub Pages, **sans aucune donnée**.
- **Données** : Google Sheet privé « PRO-actif — données », servi par Google Apps Script (`apps-script/Code.gs` + `core.js` copié en `core.gs`).
- **Mode démo** : tant que `config.js` est vide (ou avec `?demo=1`), la page tourne sur des données fictives. Codes : `MPT-DEMO`, `INVEST-DEMO`, `INTERNE-DEMO`.

Règles : chaque projet est indépendant ; les échanges avec Benoît ne s'activent (option de MPT, onglet Échanges) que si Thomas Lefevre est collaborateur ou investigateur du projet ; une idée reste une idée ; jamais de donnée patient ; pas de résultat tant qu'une lecture est en aveugle.

## Installer le serveur (une fois)
1. Ouvrir le Google Sheet « PRO-actif — données » > Extensions > Apps Script.
2. Remplacer tout le contenu de `Code.gs` par `apps-script/a-coller.gs` (core.js + Code.gs réunis).
3. Exécuter `initialiser` (autoriser) : le code coordinatrice s'affiche dans le journal d'exécution.
4. Déployer > Nouveau déploiement > Application Web — exécuter en tant que : moi ; accès : tout le monde.
5. Copier l'URL dans `config.js`.


## v3 (déc. 2026)

- Accueil : cartes déplaçables (poignée) et épinglables, échéances proches en haut, filtres En cours / Archivés / Overview / SIGAPS, recherche par sujet ou participant.
- Projet : Aperçu (avancement, frise, auteurs réordonnables, liens), Tâches, Bibliographie (PubMed / Crossref), Résultats (tableaux, graphes, figures, mise en page aux formats des revues), Article (versions, commentaires, régénération par Zita), Publication, Échéances, Échanges (questions, Zita, relecture de thèse), Journal & idées.
- Droits : lecture, relecteur (commente), contributeur (interne : dépose, réalise ses tâches), coordinatrice.
- Fichiers déposés : dossier privé « PRO-actif — fichiers » du Drive de la coordinatrice (via Apps Script).
- Après avoir recollé `apps-script/a-coller.gs`, exécuter une fois `mettreAJour` (crée les onglets, autorise le Drive), puis déployer une nouvelle version.

## v4 (déc. 2026)

- Un clic sur une carte ouvre la **page du projet** en plein écran (adresse `#/p/<id>/<onglet>`, bouton retour du navigateur).
- **Rôles par projet** : investigateur principal / secondaire (porteurs : attribuent les tâches, valident le protocole, lancent la revue de littérature, l'analyse, le poster, la rédaction, envoient en relecture), collaborateur (accès à tout le projet, fait ses tâches), co-auteur (pas d'accès, reçoit le lien Drive par mail pour la relecture). MPT (compte admin) peut tout faire.
- **Équipe et auteurs** dans l'ordre d'autorship, avec adresses et affiliations ; **carnet d'adresses** qui pré-remplit les personnes déjà venues sur un autre projet.
- Onglets : Aperçu, Tâches, Protocole (résumé + lien Drive, validation, amendements), Bibliographie, Résultats, Poster, Revue, Article, Échéances, Échanges. L'onglet « Journal & idées » est retiré.
- **Mails de Zita** envoyés par Apps Script (`MailApp`) : tâche attribuée, tâche terminée, demande d'aide, relecture, réponses. **Rappels quotidiens** (déclencheur 8 h, `rappelsQuotidiens`) : tâches en retard ou qui n'avancent pas, révisions et relectures qui approchent, réponses de Zita écrites dans le Sheet.
- Les travaux de fond (résumé du protocole, revue de littérature, analyse, poster, choix des revues, rédaction) sont faits par la tâche Zita quotidienne de 8 h 30.
- Après avoir recollé `apps-script/a-coller.gs` : exécuter `mettreAJour` (autoriser Gmail et les déclencheurs), puis Déployer > Gérer les déploiements > nouvelle version.

## v4.1 (30/12/2026)
- Projets : statut « Abandonné » (rangé dans Archivés) et suppression par MPT (les fichiers du Drive restent).
- Nouveautés : chaque carte modifiée depuis la dernière visite du projet porte un label « Nouveau » et passe en tête (onglet `vus`).
- Tâches : contexte + lien, possibles pour un membre sans accès (mail seulement) ; le mail dit qui confie la tâche, pourquoi, le lien et l'état du projet.
- Tâches entrées par Zita dans le Sheet (colonne `notifie` vide) : mail envoyé dans l'heure (déclencheur `notificationsZita`).
- Fichiers déposés : un dossier par projet dans Drive « Médecine > Etudes en cours » (colonne `dossier_drive`).
- Après avoir recollé `a-coller.gs` : exécuter `mettreAJour` (nouveau déclencheur horaire), puis nouvelle version du déploiement.
