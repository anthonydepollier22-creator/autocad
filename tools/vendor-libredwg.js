/*
 * vendor-libredwg.js — Prépare LibreDWG (WebAssembly) pour ÉlectriCAD.
 *
 *   node tools/vendor-libredwg.js <dossier du paquet @mlightcad/libredwg-web 0.9.10>
 *     → vendor/libredwg/libredwg-web.js et libredwg-web.wasm
 *
 * Le module d'origine est un module ES (import.meta.url, export default) : on le
 * réécrit en script classique, pour qu'il se charge partout de la même façon
 * (navigateur, file:// du bureau, artefact Claude). Seules ces trois expressions
 * changent ; le code de LibreDWG et le .wasm sont repris tels quels.
 *
 * wasmScript() produit libredwg-web.wasm.js (le .wasm en base64) pour les pages
 * ouvertes en file://, où fetch() ne lit pas les fichiers locaux.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const OUT = path.join(__dirname, '..', 'vendor', 'libredwg');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function classicGlue(src) {
  const rules = [
    ['createRequire(import.meta.url)', 'createRequire(_ldwgSrc)'],
    ['var _scriptName=import.meta.url', 'var _scriptName=_ldwgSrc'],
    ['new URL("libredwg-web.wasm",import.meta.url)', 'new URL("libredwg-web.wasm",_ldwgSrc)'],
    ['export default createModule;', 'globalThis.LibreDWGModule=createModule;'],
  ];
  for (const [a, b] of rules) {
    if (src.split(a).length !== 2) throw new Error('motif introuvable ou multiple : ' + a);
    src = src.replace(a, () => b);
  }
  if (/import\.meta|^\s*export\s/m.test(src)) throw new Error('il reste de la syntaxe de module ES');
  return src;
}

function wasmScript(wasmFile, outFile) {
  const b64 = fs.readFileSync(wasmFile).toString('base64');
  fs.writeFileSync(outFile, '/* LibreDWG (GPL-3.0) — libredwg-web.wasm en base64, voir LICENSE et README.md */\n' +
    'globalThis.LIBREDWG_WASM_B64="' + b64 + '";\n');
}

if (require.main === module) {
  const pkg = path.resolve(process.argv[2] || '');
  const meta = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
  if (meta.name !== '@mlightcad/libredwg-web') throw new Error('ce n’est pas le paquet @mlightcad/libredwg-web');
  const jsIn = fs.readFileSync(path.join(pkg, 'wasm', 'libredwg-web.js'));
  const wasm = fs.readFileSync(path.join(pkg, 'wasm', 'libredwg-web.wasm'));
  const head = `/* LibreDWG compilé en WebAssembly — ${meta.name} ${meta.version}, licence ${meta.license} (voir LICENSE).
 * Source : wasm/libredwg-web.js du paquet npm (sha256 ${sha(jsIn)}),
 * réécrit en script classique par tools/vendor-libredwg.js (import.meta.url et export default). */
(function () {
'use strict';
var _ldwgSrc = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || (typeof location !== 'undefined' ? String(location.href) : '');
`;
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'libredwg-web.js'), head + classicGlue(jsIn.toString('utf8')) + '\n})();\n');
  fs.writeFileSync(path.join(OUT, 'libredwg-web.wasm'), wasm);
  console.log(`${meta.name} ${meta.version} → ${path.relative(process.cwd(), OUT)} (wasm sha256 ${sha(wasm)})`);
}

module.exports = { classicGlue, wasmScript };
