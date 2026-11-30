/*
 * materials.js — Liste du matériel électrique et estimation du budget,
 * déduites de l'installation conçue (install.js) et du plan.
 *
 * Prix indicatifs TTC (entrée de gamme, grande surface de bricolage, 2026),
 * hors main-d'œuvre. Le disjoncteur de branchement (AGCP) et le compteur
 * sont fournis par le gestionnaire de réseau : ils n'y figurent pas.
 */

const MAT_PRICES = {
  rowPanel: [0, 38, 62, 88, 118, 150],       // coffret selon le nombre de rangées de 13 modules
  rcd: { AC25: 42, AC40: 46, AC63: 62, A: 78, A63: 95, 'A-SI': 98, F: 135, B: 290 },
  breaker: { 2: 9, 6: 9, 10: 8, 16: 8, 20: 8.5, 25: 10, 32: 11.5, 40: 15, 50: 24, 63: 28 },
  surge: 69, contactor: 22, teleruptor: 18, shed: 95, timer: 34,
  tri: { rcd: 2.6, breaker3P: 45, surge: 145 }, // triphasé : ID 4P (≈ 2,6 × le prix 2P), disjoncteurs 3P+N
  isolator: { 40: 18, 63: 24, 80: 45, 100: 55 },
  ddr: { AC: 48, A: 68, 'A-SI': 88, F: 125, B: 320 },
  vrSwitch: 14, vrMotor: 120, // commande de volet roulant, moteur tubulaire
  pvInverter: 950, pvDcBox: 145, pvCable: 1.6, pvConn: 4.5, // coffret DC équipé, câble solaire 4 mm² (€/m), paire de connecteurs
  pvIsolator: 38, pvLabel: 6, tpc: 2.2, mesh: 0.6, // fourreau TPC rouge Ø 63, grillage avertisseur (€/m) // interrupteur-sectionneur AC près de l'onduleur, étiquettes « deux sources »  // disjoncteur différentiel 1P+N 30 mA (3P+N : × 2,5) // interrupteur-sectionneur de tête d'un tableau divisionnaire (2P)
  comb: 8.5,            // peigne d'alimentation, par rangée
  link: { 10: 2.9, 16: 4.4, 25: 6.8 }, // conducteur de liaison AGCP → tableau, €/m
  earthBar: 14,         // bornier de terre / répartiteur
  earthKit: 48,         // piquet de terre, câble 16 mm², barrette de coupure
  lep: 32, les: 16,     // liaisons équipotentielles : principale (10 mm², colliers), supplémentaire d'une salle d'eau (4 mm², colliers)
  cable: { 1.5: 0.82, 2.5: 1.18, 4: 2.1, 6: 3.25, 10: 5.6, 16: 8.9 }, // gaine ICTA préfilée 3G…, €/m
  conduit: 4.6,         // goulotte / plinthe technique, €/m
  irl: { 16: 1.2, 20: 1.5, 25: 2.1, 32: 3.2, 40: 4.6, 50: 6.5 },   // tube IRL PVC rigide, €/m
  mrl: { 16: 4.5, 20: 5.6, 25: 7.4, 32: 10.5, 40: 14, 50: 19 },     // tube MRL acier rigide, €/m
  irlFit: 0.9, mrlFit: 3.8, clip: 0.45,                             // coude ou manchon, collier
  cdc: { 50: 8, 100: 10, 150: 12, 200: 15, 300: 20, 400: 25, 500: 30, 600: 36 }, // dalle perforée, €/m
  cdcSupport: 6.5, cdcSplice: 2.4,                                  // console ou suspente, éclisse
  socket: 4.9, lockSwitch: 68, p17: 42, estop: 46, highBay: 95, baes: 39, socketExt: 12.9, lightExt: 34.9, switchSa: 5.2, switchVv: 6.4, push: 5.9, dcl: 3.6, rj45: 12.5, cableOut32: 9.5, cableOut20: 6.5, smoke: 19.9,
  box: 0.65, boxDcl: 3.2, boxPlaco: 0.95, boxAir: 1.9, // boîtes : maçonnerie, cloison sèche, étanche à l'air (doublage)
  gtl: 95,
  vdiBox: 185, cat6: 0.78, patch: 3.5, // coffret de communication grade 2TV, câble catégorie 6 (€/m), cordon
  // équipements (facultatifs)
  radiator: 240, vmc: 115, evCharger: 690,
};

function materialList(components, wires, design) {
  const lines = [];
  const add = (cat, name, qty, unit, price, note) => {
    if (!qty) return;
    const q = Math.round(qty * 100) / 100;
    lines.push({ cat, name, qty: q, unit, price, total: Math.round(q * price * 100) / 100, note: note || '' });
  };
  const pushIds = new Set(); // repères des commandes câblées en poussoirs (télérupteur)
  const count = (t) => components.filter((c) => c.type === t && !pushIds.has(c.label || c.id)).length;
  const P = MAT_PRICES;

  // --- Tableau ---------------------------------------------------------------
  if (design && design.ok) {
    // coffret : rangées de la face avant (board.js), 20 % de réserve comprise
    const M = typeof boardModules === 'function' ? boardModules(design) : null;
    const rows = M ? M.rowsCount : Math.max(1, Math.ceil((design.rcds.length * 2 + design.circuits.length + design.reserve) / 13));
    const modules = M ? M.used : design.rcds.length * 2 + design.circuits.length;
    add('Tableau', `Coffret ${rows} rangée${rows > 1 ? 's' : ''} (13 modules)`, 1, 'u', P.rowPanel[Math.min(rows, 5)], `${modules} modules occupés sur ${rows * 13}`);
    const rcdKind = {};
    for (const r of design.rcds) {
      const k = r.type === 'AC' ? (r.In <= 25 ? 'AC25' : r.In >= 63 ? 'AC63' : 'AC40') : r.type === 'A' && r.In >= 63 ? 'A63' : r.type;
      rcdKind[k] = (rcdKind[k] || 0) + 1;
    }
    const rcdName = {
      AC25: 'Interrupteur différentiel 25 A 30 mA type AC', AC40: 'Interrupteur différentiel 40 A 30 mA type AC', AC63: 'Interrupteur différentiel 63 A 30 mA type AC',
      A: 'Interrupteur différentiel 40 A 30 mA type A', A63: 'Interrupteur différentiel 63 A 30 mA type A', 'A-SI': 'Interrupteur différentiel 40 A 30 mA type A-SI (haute immunité)', F: 'Interrupteur différentiel 40 A 30 mA type F', B: 'Interrupteur différentiel 40 A 30 mA type B',
    };
    const tri = design.supply && design.supply.phases === 3;
    for (const k of ['AC25', 'AC40', 'AC63', 'A', 'A63', 'A-SI', 'F', 'B']) add('Tableau', rcdName[k].replace('différentiel', tri ? 'différentiel 4P' : 'différentiel'), rcdKind[k], 'u', tri ? Math.round(P.rcd[k] * P.tri.rcd) : P.rcd[k]);
    const byIn = {}, byIn3 = {};
    const ddr = {}; // disjoncteurs différentiels : un appareil par circuit, compté à part
    for (const c of design.circuits) {
      if (c.ddr) { const k = `${c.phase === '3P' ? '3P+N' : '1P+N'} ${c.In} A 30 mA type ${c.ddr}`; ddr[k] = ddr[k] || { n: 0, price: Math.round(P.ddr[c.ddr] * (c.phase === '3P' ? 2.5 : 1)) }; ddr[k].n++; continue; }
      const m = c.phase === '3P' ? byIn3 : byIn, k = `${c.curve || 'C'}|${c.In}`; m[k] = (m[k] || 0) + 1; // courbe et calibre
    }
    for (const k of Object.keys(ddr).sort()) add('Tableau', `Disjoncteur différentiel ${k}`, ddr[k].n, 'u', ddr[k].price);
    if (design.supply && design.supply.surge) {
      add('Tableau', tri ? 'Parafoudre type 2 (triphasé)' : 'Parafoudre type 2 (monophasé)', 1, 'u', tri ? P.tri.surge : P.surge);
      const m = tri ? byIn3 : byIn; m['C|10'] = (m['C|10'] || 0) + 1; // son disjoncteur de déconnexion
    }
    const keys = (m) => Object.keys(m).sort((a, b) => +a.split('|')[1] - +b.split('|')[1] || a.localeCompare(b));
    for (const k of keys(byIn3)) { const [cv, In] = k.split('|'); add('Tableau', `Disjoncteur 3P+N ${In} A courbe ${cv}`, byIn3[k], 'u', Math.round(P.tri.breaker3P * (cv === 'D' ? 1.5 : 1))); }
    if (design.supply && design.supply.shed) add('Tableau', `Délesteur ${Math.min(4, Math.max(1, design.circuits.filter((c) => c.kind === 'heating').length))} voie(s) (fil pilote)`, 1, 'u', P.shed, 'pilote les circuits de chauffage');
    add('Tableau', 'Contacteur jour / nuit 20 A (heures creuses)', design.circuits.filter((c) => c.contactor && c.contactor !== 'ih').length, 'u', P.contactor);
    add('Tableau', 'Interrupteur horaire modulaire (programmation journalière)', design.circuits.filter((c) => c.contactor === 'ih').length, 'u', P.timer);
    // un télérupteur par éclairage à poussoirs (pièce à trois commandes ou plus), un au moins par circuit coché
    const tlRooms = typeof lightingControls === 'function' ? lightingControls(design, components, wires).filter((g) => g.kind === 'tl' && !g.generic) : [];
    add('Tableau', 'Télérupteur 16 A', Math.max(design.circuits.filter((c) => c.teleruptor).length, tlRooms.length), 'u', P.teleruptor);
    for (const g of tlRooms) for (const ref of g.switches) pushIds.add(ref);
    for (const k of keys(byIn)) {
      const [cv, In] = k.split('|');
      add('Tableau', `Disjoncteur phase + neutre ${In} A courbe ${cv}`, byIn[k], 'u', Math.round((P.breaker[In] || 9) * (cv === 'D' ? 1.6 : 1) * 100) / 100);
    }
    add('Tableau', 'Peigne d’alimentation', rows, 'u', P.comb);
    if (typeof boardLinkSection === 'function' && design.agcp) {
      const S = boardLinkSection(design.agcp.setting), n = tri ? 4 : 2; // phase(s) + neutre, 1,5 m chacun
      add('Tableau', `Conducteurs de liaison AGCP → tableau ${S} mm² (H07V-R)`, n * 1.5, 'm', P.link[S] || 4, `${n} conducteurs de 1,5 m`);
    }
    add('Tableau', 'Bornier de terre et répartiteur', 1, 'u', P.earthBar);
    // Production photovoltaïque (côté alternatif) : sectionnement près de l'onduleur, signalisation des deux sources
    const pv = design.circuits.filter((c) => c.kind === 'pv');
    for (const c of pv) add('Tableau', `Interrupteur-sectionneur AC ${c.phase === '3P' ? '4P' : '2P'} ${Math.max(c.In, 20)} A (près de l’onduleur ${c.id})`, 1, 'u', c.phase === '3P' ? P.pvIsolator * 2 : P.pvIsolator);
    if (pv.length) add('Tableau', 'Étiquettes « Attention — présence de deux sources de tension »', 2, 'u', P.pvLabel, 'tableau et coffret de comptage');
    // côté continu (guide UTE C 15-712-1) : coffret DC, câble solaire, connecteurs, signalisation
    for (const c of pv) {
      const L = typeof pvLayout === 'function' ? pvLayout(c) : { strings: 1 };
      add('Tableau', `Coffret DC ${L.strings} chaîne${L.strings > 1 ? 's' : ''} : interrupteur-sectionneur DC, parafoudre (${c.id})`, 1, 'u', P.pvDcBox);
      add('Câbles et conduits', 'Câble solaire 4 mm² double isolation (H1Z2Z2-K), + et −', L.strings * 2 * 15, 'm', P.pvCable, `estimation : 15 m par chaîne et par polarité (${c.id})`);
      add('Tableau', 'Connecteurs DC (paires mâle / femelle)', L.strings * 2, 'u', P.pvConn);
    }
    if (pv.length) add('Tableau', 'Étiquettes « Attention — câbles courant continu sous tension »', 2 * pv.length, 'u', P.pvLabel, 'coffret DC et cheminements');
    // Tableaux divisionnaires : coffret, interrupteur-sectionneur de tête, peignes, bornier de terre
    for (const T of design.panels || []) {
      const MP = typeof boardModules === 'function' ? boardModules(design, T.id) : null;
      if (!MP) break;
      const f = T.feeder, four = f.phase === '3P', In = boardSubSwitch(f.In);
      add('Tableau', `Coffret ${T.ref} ${MP.rowsCount} rangée${MP.rowsCount > 1 ? 's' : ''} (13 modules) — ${T.name}`, 1, 'u', P.rowPanel[Math.min(MP.rowsCount, 5)], `${MP.used} modules occupés sur ${MP.rowsCount * 13}`);
      add('Tableau', `Interrupteur-sectionneur ${four ? '4P' : '2P'} ${In} A (tête ${T.ref})`, 1, 'u', Math.round((P.isolator[In] || 24) * (four ? 2.2 : 1)));
      add('Tableau', `Peigne d’alimentation (${T.ref})`, MP.rowsCount, 'u', P.comb);
      add('Tableau', `Bornier de terre (${T.ref})`, 1, 'u', P.earthBar);
    }
    add('Tableau', 'Prise de terre : piquet, câble 16 mm², barrette', 1, 'lot', P.earthKit);
    if (typeof earthLepS === 'function') {
      add('Tableau', `Liaison équipotentielle principale : conducteur ${earthLepS()} mm² vert-jaune, colliers`, 1, 'lot', P.lep, 'eau, gaz, chauffage, structure');
      const wet = earthWetRooms(design);
      if (wet.length) add('Tableau', 'Liaison équipotentielle supplémentaire : conducteur 4 mm² vert-jaune, colliers', wet.length, 'lot', P.les, wet.map((w) => w.name).join(', '));
    }

    // --- Câbles et conduits : longueurs des circuits + 10 % de chutes --------
    const bySection = {};
    for (const c of design.circuits) if (c.phase !== '3P' && c.kind !== 'sub' && !c.buried) bySection[c.S] = (bySection[c.S] || 0) + c.length;
    for (const S of Object.keys(bySection).map(Number).sort((a, b) => a - b)) {
      add('Câbles et conduits', `Gaine ICTA préfilée 3G${String(S).replace('.', ',')} mm²`, Math.ceil(bySection[S] * 1.1), 'm', P.cable[S] || 1.2, `${Math.round(bySection[S])} m mesurés + 10 %`);
    }
    const bySection5 = {};
    for (const c of design.circuits) if (c.phase === '3P' && c.kind !== 'sub' && !c.buried) bySection5[c.S] = (bySection5[c.S] || 0) + c.length;
    for (const S of Object.keys(bySection5).map(Number).sort((a, b) => a - b)) {
      add('Câbles et conduits', `Gaine ICTA préfilée 5G${String(S).replace('.', ',')} mm² (triphasé)`, Math.ceil(bySection5[S] * 1.1), 'm', (P.cable[S] || 1.2) * 1.6, `${Math.round(bySection5[S])} m mesurés + 10 %`);
    }
    // ligne de chaque tableau divisionnaire : câble rigide (enterré sous fourreau TPC vers une annexe)
    for (const c of design.circuits.filter((x) => x.kind === 'sub' || x.buried)) {
      const five = c.phase === '3P';
      add('Câbles et conduits', `Câble U1000 R2V ${five ? '5G' : '3G'}${String(c.S).replace('.', ',')} mm² (${c.kind === 'sub' ? 'ligne ' + (c.panelRef || 'TD') : c.id + ' ' + c.name})`, Math.ceil(Math.round(c.length * 110) / 100), 'm', Math.round((P.cable[c.S] || 1.2) * (five ? 1.6 : 1.3) * 100) / 100, `${Math.round(c.length)} m + 10 %${c.buried ? ' ; enterré' : ' ; sous fourreau TPC rouge s’il est enterré'}`);
    }
    // liaisons enterrées : fourreau TPC rouge et grillage avertisseur (0,50 m de profondeur au moins)
    const bur = design.circuits.filter((c) => c.buried).reduce((s, c) => s + c.length, 0);
    add('Câbles et conduits', 'Fourreau TPC rouge Ø 63 (liaison enterrée)', Math.ceil(bur * 1.1), 'm', P.tpc, 'tranchée de 0,50 m au moins');
    add('Câbles et conduits', 'Grillage avertisseur rouge', Math.ceil(bur * 1.1), 'm', P.mesh);
  }
  // Cheminements : goulottes, tubes IRL / MRL, chemins de câbles — longueur par type et taille
  // tube MRL coté : longueurs réelles des tronçons (mrl.lens) quand le dessin n'est pas à l'échelle
  const runLen = (w) => {
    if (w.mrl && typeof mrlSegLen === 'function') { let s = 0; for (let i = 0; i < w.points.length - 1; i++) s += mrlSegLen(w, i); return s; }
    let s = 0; for (let i = 1; i < w.points.length; i++) s += Math.hypot(w.points[i].x - w.points[i - 1].x, w.points[i].y - w.points[i - 1].y); return s / PLAN_UNITS_PER_M;
  };
  const runs = wires.filter((w) => w.kind === 'conduit');
  const conduitLen = runs.filter((w) => w.riser || runKey(w) === 'goulotte').reduce((s, w) => s + (w.riser ? (w.len || 300) / PLAN_UNITS_PER_M : runLen(w)), 0); // montée d'étage : hauteur réelle
  add('Câbles et conduits', 'Goulotte / plinthe technique', Math.ceil(conduitLen), 'm', P.conduit);
  const byRun = {};
  for (const w of runs.filter((x) => !x.riser && runKey(x) !== 'goulotte')) {
    const k = runKey(w) + '|' + runSize(w), o = byRun[k] || (byRun[k] = { run: runKey(w), size: runSize(w), L: 0, bends: 0 });
    o.L += runLen(w); o.bends += w.mrl && typeof mrlBends === 'function' ? mrlBends(w).length : Math.max(0, w.points.length - 2);
  }
  for (const k of Object.keys(byRun).sort()) {
    const o = byRun[k], m = `${String(Math.round(o.L * 10) / 10).replace('.', ',')} m mesurés`;
    if (o.run === 'cdc') {
      add('Câbles et conduits', `Chemin de câbles dalle perforée ${o.size} mm (longueurs de 3 m)`, Math.ceil(o.L * 1.05), 'm', P.cdc[o.size] || 20, m + ' + 5 %');
      add('Câbles et conduits', `Consoles ou suspentes ${o.size} mm (une tous les 1,5 m)`, Math.ceil(o.L / 1.5) + 1, 'u', P.cdcSupport, 'estimation');
      add('Câbles et conduits', `Éclisses et angles ${o.size} mm`, Math.ceil(o.L / 3) + o.bends, 'u', P.cdcSplice);
    } else {
      const mrl = o.run === 'mrl', T = mrl ? 'Tube MRL acier rigide' : 'Tube IRL PVC rigide';
      add('Câbles et conduits', `${T} Ø ${o.size} (longueurs de 3 m)`, Math.ceil(o.L * 1.1), 'm', (mrl ? P.mrl : P.irl)[o.size] || 5, m + ' + 10 % de chutes (coupes aux coudes)');
      add('Câbles et conduits', `Coudes et manchons ${mrl ? 'MRL' : 'IRL'} Ø ${o.size}`, o.bends + Math.ceil(o.L / 3), 'u', mrl ? P.mrlFit : P.irlFit);
      add('Câbles et conduits', `Colliers ou brides Ø ${o.size} (un tous les 0,8 m)`, Math.ceil(o.L / 0.8) + 1, 'u', P.clip, 'estimation');
    }
  }
  add('Câbles et conduits', 'Gaine technique logement (GTL)', count('gtl'), 'u', P.gtl);

  // --- Appareillage --------------------------------------------------------------
  const special20 = ['washer', 'dishwasher', 'dryer', 'oven'].reduce((s, t) => s + count(t), 0);
  add('Appareillage', 'Prise 2P+T 16 A (mécanisme + plaque)', count('socket_wall') + special20, 'u', P.socket, special20 ? `dont ${special20} spécialisée${special20 > 1 ? 's' : ''}` : '');
  add('Appareillage', 'Interrupteur simple allumage', count('switch_sa'), 'u', P.switchSa);
  add('Appareillage', 'Interrupteur va-et-vient', count('switch_vv_wall'), 'u', P.switchVv);
  add('Appareillage', 'Bouton poussoir (télérupteur)', pushIds.size, 'u', P.push);
  add('Appareillage', 'Commande de volet roulant (montée / descente)', count('switch_shutter'), 'u', P.vrSwitch);
  add('Appareillage', 'Boîte de raccordement du moteur de volet (coffre)', count('shutter'), 'u', P.box);
  add('Appareillage', 'Point de centre DCL (douille + fiche)', count('dcl') + count('wall_light'), 'u', P.dcl);
  add('Appareillage', 'Prise 2P+T étanche IP44 à clapet (extérieur)', count('socket_ext'), 'u', P.socketExt);
  const locked = count('freight_lift') + count('machine_tri');
  add('Appareillage', 'Interrupteur-sectionneur 4P cadenassable (coupure d’entretien du monte-charge, des machines)', locked, 'u', P.lockSwitch, 'près de la machinerie ou de la machine');
  add('Appareillage', 'Prise industrielle P17 3P+N+T 32 A IP44 (saillie)', count('socket_p17'), 'u', P.p17);
  add('Appareillage', 'Arrêt d’urgence coup de poing (boîtier, déverrouillage par clé)', count('machine_tri'), 'u', P.estop, 'coupure d’urgence à portée de l’opérateur');
  add('Appareillage', 'Luminaire industriel LED suspendu (cloche 150 W)', count('high_bay'), 'u', P.highBay);
  add('Appareillage', 'BAES d’évacuation (bloc autonome d’éclairage de sécurité)', count('baes'), 'u', P.baes, 'sur le circuit d’éclairage du local, en amont des interrupteurs');
  add('Appareillage', 'Applique extérieure IP44 à détecteur de mouvement', count('light_ext'), 'u', P.lightExt);
  add('Appareillage', 'Prise RJ45 grade 2TV', count('rj45'), 'u', P.rj45);
  add('Appareillage', 'Sortie de câble 32 A (plaque)', count('cooktop'), 'u', P.cableOut32);
  add('Appareillage', 'Sortie de câble 20 A (chauffe-eau, radiateurs)', count('water_heater') + count('radiator'), 'u', P.cableOut20);
  add('Appareillage', 'Détecteur de fumée (DAAF)', count('smoke_detector'), 'u', P.smoke);
  // Boîtes d'encastrement selon le mur : cloison sèche (placo, ossature bois), doublage
  // d'un mur extérieur (boîte étanche à l'air, RE 2020) ou maçonnerie
  const BOXED = new Set(['socket_ext', 'socket_wall', 'switch_sa', 'switch_vv_wall', 'switch_shutter', 'rj45', 'cooktop', 'water_heater', 'radiator', 'washer', 'dishwasher', 'dryer', 'oven']);
  const box = { placo: 0, air: 0, mac: 0 };
  for (const c of components) {
    if (!BOXED.has(c.type)) continue;
    const nw = typeof nearestWall === 'function' ? nearestWall(wires, c.x, c.y, 60) : null;
    const m = nw ? wallMaterial(nw.w) : null;
    if (m && m.doublage) box.air++; else if (m && m.hollow) box.placo++; else box.mac++;
  }
  add('Appareillage', 'Boîte d’encastrement cloison sèche (placo) Ø 67', box.placo, 'u', P.boxPlaco);
  add('Appareillage', 'Boîte d’encastrement étanche à l’air (doublage, RE 2020)', box.air, 'u', P.boxAir);
  add('Appareillage', 'Boîte d’encastrement maçonnerie', box.mac, 'u', P.box);
  add('Appareillage', 'Boîte DCL de plafond', count('dcl'), 'u', P.boxDcl);

  // --- Communication -----------------------------------------------------------
  // coffret en GTL, câblage en étoile catégorie 6 (longueurs mesurées)
  const vdi = typeof vdiDesign === 'function' && count('rj45') ? vdiDesign(components, wires) : null;
  if (vdi && vdi.ok) {
    add('Communication', `Coffret de communication grade 2TV (brassage ${vdi.panel} ports)`, 1, 'u', P.vdiBox, 'box opérateur fournie par l’opérateur');
    add('Communication', 'Câble catégorie 6 grade 2TV (4 paires)', Math.ceil(vdi.total * 1.1), 'm', P.cat6, `${Math.round(vdi.total)} m mesurés + 10 %`);
    add('Communication', 'Cordon de brassage RJ45', vdi.ports, 'u', P.patch);
  }

  // --- Équipements (facultatifs, souvent achetés à part) -------------------------
  add('Équipements', 'Radiateur à inertie 1 000 W', count('radiator'), 'u', P.radiator);
  add('Équipements', 'VMC simple flux hygroréglable', count('vmc'), 'u', P.vmc);
  add('Équipements', 'Moteur tubulaire de volet roulant', count('shutter'), 'u', P.vrMotor);
  add('Équipements', 'Borne de recharge 7,4 kW', count('ev_charger'), 'u', P.evCharger);
  add('Équipements', 'Onduleur photovoltaïque (hors modules)', count('pv_inverter'), 'u', P.pvInverter);

  const sum = (f) => Math.round(lines.filter(f).reduce((s, l) => s + l.total, 0) * 100) / 100;
  return {
    lines,
    material: sum((l) => l.cat !== 'Équipements'),
    equipment: sum((l) => l.cat === 'Équipements'),
  };
}

// Export tableur (séparateur « ; », virgule décimale : ouvre proprement dans Excel en français)
function materialCSV(list) {
  const num = (v) => String(v).replace('.', ',');
  let csv = 'Catégorie;Article;Quantité;Unité;Prix unitaire (€);Total (€);Remarque\n';
  for (const l of list.lines) csv += `"${l.cat}";"${l.name}";${num(l.qty)};${l.unit};${num(l.price.toFixed(2))};${num(l.total.toFixed(2))};"${l.note}"\n`;
  csv += `;"Matériel électrique";;;;${num(list.material.toFixed(2))};\n`;
  csv += `;"Équipements";;;;${num(list.equipment.toFixed(2))};\n`;
  return csv;
}
