# PRO-actif

Suivi des projets de recherche de Marie-Pauline Talabard : fiche par projet, journal des étapes, idées à flaguer (et à partager avec Benoît/Thomas pour les projets communs), accès des participants par code personnel.

- **Page** (`index.html`, `app.js`, `style.css`) : publique sur GitHub Pages, **sans aucune donnée**.
- **Données** : Google Sheet privé « PRO-actif — données », servi par Google Apps Script (`apps-script/Code.gs` + `core.js` copié en `core.gs`).
- **Mode démo** : tant que `config.js` est vide (ou avec `?demo=1`), la page tourne sur des données fictives. Codes : `COORD-DEMO`, `INVITE-DEMO`.

Règles : chaque projet est indépendant sauf s'il est marqué « commun avec Thomas » ; une idée reste une idée ; jamais de donnée patient ; pas de résultat tant qu'une lecture est en aveugle.

## Installer le serveur (une fois)
1. Ouvrir le Google Sheet « PRO-actif — données » > Extensions > Apps Script.
2. Remplacer tout le contenu de `Code.gs` par `apps-script/a-coller.gs` (core.js + Code.gs réunis).
3. Exécuter `initialiser` (autoriser) : le code coordinatrice s'affiche dans le journal d'exécution.
4. Déployer > Nouveau déploiement > Application Web — exécuter en tant que : moi ; accès : tout le monde.
5. Copier l'URL dans `config.js`.
