# MONS
(Anciennement Palier. Le dépôt, l’adresse et la clé de stockage gardent le nom `palier` pour ne pas perdre les données déjà enregistrées.)

App web de suivi de musculation, installable sur téléphone et utilisable hors connexion. Aucune donnée personnelle dans ce dépôt : tout reste dans le navigateur du téléphone.

- `data.js` : exercices et programme ; `logic.js` : progression ; `app.js` : écrans ; `sw.js` : hors connexion.
- Tests : `npm test` puis `NODE_PATH=$(npm root -g) node tests/ui.mjs /tmp/captures`.
- À chaque publication, augmenter `VERSION` dans `sw.js`, sinon les téléphones gardent l'ancienne version.
- `body.js` : silhouette (MIT). Police Instrument Sans (OFL). Licences dans `docs/`.
