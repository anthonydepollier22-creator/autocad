/*
 * dwg.js — Ouverture des plans DWG (AutoCAD) dans le navigateur.
 *
 * Le DWG est converti en DXF par LibreDWG compilé en WebAssembly (vendor/libredwg,
 * GPL-3.0), chargé seulement au premier DWG ouvert ; rien n'est envoyé sur un
 * serveur. Le DXF obtenu passe ensuite par le lecteur DXF habituel (dxf.js).
 * Le DWG d'origine n'est jamais réécrit : ses octets sont gardés tels quels avec
 * leur empreinte SHA-256, pour le rendre à l'identique.
 */

// En-tête des DWG (6 premiers octets) → version d'AutoCAD
const DWG_VERSIONS = {
  AC1006: 'R10', AC1009: 'R11/R12', AC1012: 'R13', AC1014: 'R14', AC1015: '2000–2002', AC1018: '2004–2006',
  AC1021: '2007–2009', AC1024: '2010–2012', AC1027: '2013–2017', AC1032: '2018 et suivantes',
};
function dwgVersion(u8) {
  let magic = '';
  for (let i = 0; i < 6 && i < u8.length; i++) magic += String.fromCharCode(u8[i]);
  if (!/^AC1\d{3}$/.test(magic)) return { magic: '', name: '', known: false };
  const v = DWG_VERSIONS[magic];
  return { magic, name: v ? 'AutoCAD ' + v : 'version ' + magic, known: magic >= 'AC1012' && magic <= 'AC1032' };
}

// SHA-256 (FIPS 180-4) en JavaScript pur : marche aussi hors HTTPS (file://), sans crypto.subtle
let _shaK = null;
function sha256Hex(data) {
  const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (!_shaK) {
    const primes = [];
    for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
    const frac = (x) => ((x - Math.floor(x)) * 0x100000000) >>> 0;
    _shaK = { K: Uint32Array.from(primes, (p) => frac(Math.cbrt(p))), H: Uint32Array.from(primes.slice(0, 8), (p) => frac(Math.sqrt(p))) };
  }
  const K = _shaK.K, H = Uint32Array.from(_shaK.H), W = new Uint32Array(64);
  const n = u8.length, total = ((n + 72) >> 6) << 6; // message + 0x80 + longueur sur 8 octets, par blocs de 64
  const tail = new Uint8Array(total - (n & ~63));
  tail.set(u8.subarray(n & ~63));
  tail[n & 63] = 0x80;
  const dv = new DataView(tail.buffer);
  dv.setUint32(tail.length - 8, Math.floor(n / 0x20000000));
  dv.setUint32(tail.length - 4, (n << 3) >>> 0);
  const src = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const rot = (x, k) => (x >>> k) | (x << (32 - k));
  for (let off = 0, blocks = total >> 6; blocks--; off += 64) {
    const inTail = off >= (n & ~63), d = inTail ? dv : src, base = inTail ? off - (n & ~63) : off;
    for (let i = 0; i < 16; i++) W[i] = d.getUint32(base + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15], b = W[i - 2];
      W[i] = (W[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + W[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) >>> 0;
    }
    let [a, b, c, dd, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (dd + t1) >>> 0; dd = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, dd, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  return Array.from(H, (v) => v.toString(16).padStart(8, '0')).join('');
}

// --- LibreDWG (WebAssembly), chargé à la demande ----------------------------
const DWG_LIB = 'vendor/libredwg/';
let _ldwg = null;
function _dwgScript(src) {
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok;
    s.onerror = () => { s.remove(); ko(new Error('module LibreDWG introuvable (' + src + ')')); };
    document.head.appendChild(s);
  });
}
function _b64Bytes(b64) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
// Le .wasm se lit par fetch() ; en file:// (application de bureau) ou si fetch est
// refusé, par libredwg-web.wasm.js qui le contient en base64.
async function _dwgWasm() {
  if (!globalThis.LIBREDWG_WASM_B64) {
    try {
      const r = await fetch(DWG_LIB + 'libredwg-web.wasm');
      if (r.ok) return new Uint8Array(await r.arrayBuffer());
    } catch (_) { /* file:// ou réseau coupé */ }
    await _dwgScript(DWG_LIB + 'libredwg-web.wasm.js');
  }
  const u8 = _b64Bytes(globalThis.LIBREDWG_WASM_B64);
  delete globalThis.LIBREDWG_WASM_B64; // ~10 Mo de texte : inutile une fois décodé
  return u8;
}
function loadLibreDWG() {
  if (!_ldwg) {
    _ldwg = (async () => {
      if (!globalThis.LibreDWGModule) await _dwgScript(DWG_LIB + 'libredwg-web.js');
      const wasmBinary = await _dwgWasm();
      return globalThis.LibreDWGModule({ wasmBinary, print() {}, printErr() {} });
    })();
    _ldwg.catch(() => { _ldwg = null; });
  }
  return _ldwg;
}

// DWG (octets) → DXF (octets), dans le système de fichiers mémoire du module
let _dwgSeq = 0;
async function dwgToDXF(u8, M) {
  M = M || await loadLibreDWG();
  const id = ++_dwgSeq, src = `/in${id}.dwg`, dst = `/out${id}.dxf`;
  let rc, out = null;
  try {
    M.FS.writeFile(src, u8);
    rc = M.dwg_write_dxf(src, dst);
    try { out = M.FS.readFile(dst); } catch (_) { /* pas de sortie */ }
  } catch (err) {
    _ldwg = null; // le module peut être dans un état instable : on le recharge au prochain essai
    throw new Error('LibreDWG s’est arrêté sur ce fichier (' + (err && err.message || err) + ')');
  } finally {
    for (const f of [src, dst]) try { M.FS.unlink(f); } catch (_) { /* déjà absent */ }
  }
  // LibreDWG signale aussi des avertissements (code < 128) : seul un DXF vide est un échec
  if (!out || out.length < 32 || rc >= 128) throw new Error('conversion refusée par LibreDWG (code ' + rc + ')');
  return out;
}

// --- DWG d'origine : octets gardés intacts (mémoire + IndexedDB, clé = SHA-256) ---
const _dwgMem = new Map();
function _dwgDB() {
  return new Promise((ok, ko) => {
    const rq = indexedDB.open('electricad-dwg', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('files');
    rq.onsuccess = () => ok(rq.result);
    rq.onerror = () => ko(rq.error);
  });
}
function dwgKeep(sha, u8) {
  _dwgMem.set(sha, u8);
  try {
    return _dwgDB().then((db) => new Promise((ok) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(u8, sha);
      tx.oncomplete = () => { db.close(); ok(true); };
      tx.onerror = tx.onabort = () => { db.close(); ok(false); };
    })).catch(() => false);
  } catch (_) { return Promise.resolve(false); } // IndexedDB indisponible : la mémoire suffit pour la séance
}
// Octets d'origine, seulement si leur empreinte est toujours la bonne
async function dwgBytes(sha) {
  let u8 = _dwgMem.get(sha);
  if (!u8) {
    try {
      const db = await _dwgDB();
      u8 = await new Promise((ok) => {
        const rq = db.transaction('files').objectStore('files').get(sha);
        rq.onsuccess = () => ok(rq.result || null);
        rq.onerror = () => ok(null);
      });
      db.close();
    } catch (_) { u8 = null; }
    if (u8 && !(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    if (u8) _dwgMem.set(sha, u8); else u8 = _dwgMem.get(sha) || null; // gardé entre-temps
  }
  return u8 && sha256Hex(u8) === sha ? u8 : null;
}
