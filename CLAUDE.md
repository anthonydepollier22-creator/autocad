# ÉlectriCAD

## Coordination

Deux discussions Claude travaillent autour d'ÉlectriCAD. Règles à respecter :

- **ÉlectriCAD (code et appli publiée)** : seule la discussion qui travaille dans ce dépôt
  modifie le code et publie l'artefact, toujours depuis la dernière version de la branche de
  référence `claude/gallant-ptolemy-4hp9vr` (le dépôt n'a pas de `main`) : `git pull` avant de
  modifier, et publication de l'artefact uniquement à partir d'un commit poussé.
- **L'autre discussion (organisation de chantier)** ne publie jamais l'artefact. Ses demandes
  arrivent par Hazz, en messages à coller.
- **Format du fichier projet de cheminement**, à garder compatible : conduit avec
  `run: 'mrl'`, `size` et `mrl = { lens, angles, cable }` ; symboles `mrl_end`, `pull_box`,
  `roxtec` et `note_text`. Tout changement de ce format se signale d'abord à l'autre
  discussion, par Hazz.
- **Le dépôt est public** : rien du chantier réel (tracé, longueurs, plans, noms de locaux),
  uniquement des exemples fictifs, y compris dans les tests, le README et les messages de commit.
- **Sécurité** : `app.html` et `index.html` portent une politique de sécurité (CSP) qui interdit
  les scripts en ligne et toute connexion extérieure. Aucun `<script>` en ligne ni attribut
  `on…=` dans les pages ; tout texte venu d'un fichier (étiquettes, identifiants, noms) est
  échappé avant d'entrer dans du HTML. Pour l'artefact Claude (un seul fichier, scripts
  intégrés), retirer cette balise `<meta http-equiv="Content-Security-Policy">` du paquet : la
  plateforme applique déjà la sienne. `tools/copy-web.js` l'adapte pour Android.
