# LibreDWG (WebAssembly) — ouverture des DWG dans ÉlectriCAD

- **Origine** : paquet npm [`@mlightcad/libredwg-web`](https://www.npmjs.com/package/@mlightcad/libredwg-web)
  **0.9.10** (dossier `wasm/`), construit à partir de [LibreDWG](https://www.gnu.org/software/libredwg/)
  (projet GNU). Sources : <https://github.com/mlightcad/libredwg-web> et
  <https://git.savannah.gnu.org/git/libredwg.git>.
- **Licence** : GPL-3.0 (texte complet dans [`LICENSE`](LICENSE)). Le reste d'ÉlectriCAD est
  sous licence MIT ; ce module n'est chargé qu'à l'ouverture d'un DWG.
- **Fichiers**
  - `libredwg-web.wasm` : copie exacte du paquet
    (sha256 `64317592ad0e319524a59192a66e782b5194fa84ba079a85dd9dbf0238d7d3f2`) ;
  - `libredwg-web.js` : `wasm/libredwg-web.js` du paquet
    (sha256 `d8149b65fd46a9d453323efe4c8df31423f0cbfe0aa34c80518d369213396545`) réécrit en
    script classique : `import.meta.url` remplacé par l'adresse du script, `export default`
    par `globalThis.LibreDWGModule`. Rien d'autre ne change.
  - `libredwg-web.wasm.js` (non versionné) : le `.wasm` en base64, produit par
    `tools/copy-web.js` pour les applications qui ouvrent la page en `file://`.
- **Régénérer** : `npm pack @mlightcad/libredwg-web@0.9.10`, décompresser, puis
  `node tools/vendor-libredwg.js <dossier package>`.
- **Usage** : `js/dwg.js` écrit le DWG dans le système de fichiers mémoire du module,
  appelle `dwg_write_dxf(entrée, sortie)` et relit le DXF. Le DWG lui-même n'est jamais
  réécrit.
