'use strict';
// Proefblad van hoofddeksels en sieraden (PC8): node scripts/beeld/persoon-sieraad-blad.js [--uit map] [--meet] [--alleen sieraad|hoofd]
//   sieraad  docs/revamp/bouw/beeld/persoon-6-sieraad.png   kettingen, grills, horloges, ringen, oorbellen groot, voor en opzij,
//            op 20, 40 en 60, plus de losse beelden voor de winkel en de kleine maten (150 px hele man, 48 px rondje)
//   hoofd    docs/revamp/bouw/beeld/persoon-6-hoofddeksel.png  petten, mutsen, hoeden en brillen op 20, 40 en 60
// Tekent met de echte tekencode in headless Chrome (Playwright). Zolang het register van PC5 (Man.snit) er niet is, hangt dit blad
// de stukken zelf achter het lichaam aan (Man.lichaam), in de volgorde waarin PC5 ze zal leggen.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const arg = (n, std) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : std; };
const UIT = arg('--uit', path.join(ROOT, 'docs/revamp/bouw/beeld'));
const ALLEEN = arg('--alleen', null);
const BESTANDEN = ['gedeeld/persoon/leeftijd.js', 'public/klik/src/persoon/man/man-kern.js', 'public/klik/src/persoon/man/man-hoofd.js',
  'public/klik/src/persoon/man/man-haar.js', 'public/klik/src/persoon/man/man-zij.js', 'public/klik/src/persoon/man/man-kleding.js',
  'public/klik/src/persoon/man/snit-boven.js', 'public/klik/src/persoon/man/snit-onder.js', 'public/klik/src/persoon/man/snit-schoenen.js',
  'public/klik/src/persoon/man/snit-bij.js', 'public/klik/src/persoon/man/man-lijf.js', 'public/klik/src/persoon/man/snit-sieraad.js', 'public/klik/src/persoon/man/snit-hoofd.js']
  .filter((f) => fs.existsSync(path.join(ROOT, f)));

function bladScript() {
  /* eslint-disable no-undef */
  const M = OW.Man;
  const ACHTER = '#0E161B', VAK = '#152129', TEKST = '#AAB7BC', KOP = '#EEF0EA';
  const vak = (g, x, y, b, h) => { g.fillStyle = VAK; g.fillRect(x, y, b, h); };
  const label = (g, t, x, y, kop) => { g.fillStyle = kop ? KOP : TEKST; g.font = (kop ? '600 17px ' : '13px ') + 'DejaVu Sans, sans-serif'; g.fillText(t, x, y); };
  const def = (id) => (M.sieraad && M.sieraad.DEFS[id]) || (M.hoofddeksel && M.hoofddeksel.DEFS[id]);
  // Tot het register er is: de stukken na het lichaam tekenen; hoofd-stukken na het hoofd.
  const register = typeof M.snit === 'function' && M.snitVan;
  const tijden = [];
  if (!register) {
    const orig = M.lichaam;
    M.lichaam = function (ctx, c) {
      const st = c.spec.pc8 || [];
      const hoed = st.map((s) => def(s.id)).find((d) => d && d.hoed);
      if (hoed) c.hoed = hoed.hoed;
      orig(ctx, c);
      const t0 = performance.now();
      const volg = ['das', 'sjaal', 'ketting', 'horloge', 'armband', 'ring', 'oor', 'grill', 'masker', 'bril', 'hoofddeksel'];
      const lijst = st.map((s) => ({ s, d: def(s.id) })).filter((x) => x.d).sort((p, q) => volg.indexOf(p.d.laag) - volg.indexOf(q.d.laag));
      for (const { s, d } of lijst) (c.kant === 'zij' ? d.zij : d.voor)(ctx, c, s, d);
      tijden.push({ stukken: performance.now() - t0 });
    };
  }
  M.KADER.pc8hand = [30, 370, 80, 80];
  M.KADER.pc8handL = [-110, 370, 80, 80];
  M.KADER.pc8handZ = [-40, 370, 80, 80];
  M.KADER.pc8hals = [-80, 60, 160, 150];
  M.KADER.pc8halsZ = [-70, 60, 140, 150];
  M.KADER.pc8mond = [-24, 66, 48, 30];
  M.KADER.pc8mondZ = [-48, 66, 40, 30];
  M.KADER.pc8kop = [-70, -40, 140, 160];
  M.KADER.pc8kopZ = [-80, -40, 150, 160];
  M.KADER.pc8oor = [20, 50, 32, 32];
  M.KADER.pc8oorZ = [-8, 50, 32, 32];
  const LT = ['20', '30', '40', '50', '60'];
  const basis = { huid: 'h05', haar: { snit: 'opgeschoren', kleur: 'donkerbruin' }, baard: 'stoppels' };
  // met het register: de outfit als stukken plus de stukken van PC8 (spec.pc8)
  const man = (g, spec, o) => {
    let sp = spec;
    if (register && spec.pc8) {
      const mijn = spec.pc8.map((s) => Object.assign({ plek: def(s.id).plek, c: { id: s.variant, c: null } }, s));
      const plekken = new Set(mijn.map((s) => s.plek));
      sp = Object.assign({}, spec, { stukken: (M.OUTFITS[spec.outfit || 'straat'] || []).filter((s) => !plekken.has(s.plek)).concat(mijn) });
    }
    const t0 = performance.now();
    const r = M.teken(g, sp, o);
    tijden.push({ man: performance.now() - t0, beeld: o.beeld });
    return r;
  };
  const st = (id, variant) => ({ id, variant });

  function blad(W) {
    const d = document.createElement('canvas'); d.width = W; d.height = 9000;
    const g = d.getContext('2d');
    g.fillStyle = ACHTER; g.fillRect(0, 0, W, d.height);
    return { d, g };
  }
  function af(d, W, y) {
    const uit = document.createElement('canvas'); uit.width = W; uit.height = y;
    uit.getContext('2d').drawImage(d, 0, 0);
    return uit.toDataURL('image/png');
  }
  // een rij beelden: items = [{spec, o, tekst}]
  function rij(g, y, titel, items, b, h) {
    label(g, titel, 20, y + 18, true); y += 30;
    items.forEach((it, i) => {
      const x = 20 + i * (b + 12);
      vak(g, x, y, b, h);
      man(g, it.spec, Object.assign({ x, y, breedte: b, hoogte: h }, it.o));
      if (it.tekst) label(g, it.tekst, x + 4, y + h + 16);
    });
    return y + h + 30;
  }
  function rondje(g, x, y, spec, kant) {
    g.save(); g.beginPath(); g.arc(x + 24, y + 24, 24, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#2a3440'; g.fillRect(x, y, 48, 48);
    man(g, spec, { x, y, breedte: 48, hoogte: 48, beeld: 'hoofd', kant: kant || 'voor' });
    g.restore();
    g.strokeStyle = '#3A4F5C'; g.beginPath(); g.arc(x + 24, y + 24, 24.5, 0, Math.PI * 2); g.stroke();
  }

  window.maakSieraad = function () {
    const W = 1900, { d, g } = blad(W);
    let y = 20;
    label(g, 'Sieraden (PC8): kettingen, grills, horloges, ringen en oorbellen op de man van 20, 40 en 60, van voren en van opzij', 20, y + 18, true); y += 40;
    M.KADER.pc8groot = [-125, -20, 250, 500];
    const groot = [
      { t: '20, straat: dun goud, zilveren grill, oorringen, digitaal, stalen duimring', oud: 0, outfit: 'straat', pc8: [st('dunketting', 'goud'), st('zilvergrill', 'zilver'), st('oorring', 'zilver'), st('digitaal', 'zwart'), st('duim', 'staal')] },
      { t: '40, midden: gouden schakel, gouden grill, knopjes, chrono, pinkring', oud: 2, outfit: 'midden', pc8: [st('goud', 'goud'), st('grill', 'goud'), st('knopjes', 'wit'), st('chrono', 'staal'), st('pink', 'goud-met-onyx')] },
      { t: '60, top: cubaans, steengrill, zware knoppen, regent, zegelring van de Peetvader', oud: 4, outfit: 'midden', pc8: [st('cuban', 'goud'), st('steengrill', 'goud'), st('zwareknop', 'goud'), st('goudsteen', 'goud'), st('peetvader', 'goud-met-onyx')] },
    ];
    groot.forEach((gr, i) => {
      const x = 20 + i * 620, spec = Object.assign({}, basis, { leeftijd: gr.oud, outfit: gr.outfit, baard: gr.oud === 4 ? 'kort' : 'stoppels', haar: { snit: gr.oud === 4 ? 'achterover' : 'opgeschoren', kleur: 'zwart' }, pc8: gr.pc8 });
      vak(g, x, y, 300, 600); man(g, spec, { x, y, breedte: 300, hoogte: 600, beeld: 'pc8groot' });
      vak(g, x + 305, y, 300, 600); man(g, spec, { x: x + 305, y, breedte: 300, hoogte: 600, beeld: 'pc8groot', kant: 'zij' });
      label(g, gr.t, x, y + 618);
    });
    y += 640;
    // kettingen op de hals: dun (midden-outfit: over de col), schakel, cuban, munt, iced
    const ket = [['dunketting', 'goud'], ['zilver', 'zilver'], ['goud', 'goud'], ['cuban', 'goud'], ['muntketting', 'goud'], ['iced', 'zilver']];
    for (const [oud, outfit] of [[0, 'straat'], [2, 'midden'], [4, 'top']]) {
      y = rij(g, y, 'Kettingen, ' + LT[oud] + ' jaar, ' + outfit + ' (voor 250 px, opzij 250 px)',
        ket.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: oud, outfit, pc8: [st(id, v)] }), o: { beeld: 'pc8hals' }, tekst: id + ' ' + v }))
          .concat(ket.slice(0, 3).map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: oud, outfit, pc8: [st(id, v)] }), o: { beeld: 'pc8halsZ', kant: 'zij' }, tekst: id + ' opzij' }))), 250 * 160 / 150, 250);
    }
    const ket2 = [['plaatje', 'goud'], ['naamketting', 'goud'], ['dogtag', 'staal'], ['medaillon', 'goud'], ['naamketting', 'rose'], ['dogtag', 'zwart-staal']];
    y = rij(g, y, 'Hangers (rond dertig, midden)', ket2.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 1, outfit: 'midden', pc8: [st(id, v)] }), o: { beeld: 'pc8hals' }, tekst: id + ' ' + v })), 250 * 160 / 150, 250);
    // grills
    const gr = [['zilvergrill', 'zilver'], ['grill', 'goud'], ['grill', 'rose'], ['steengrill', 'goud'], ['diagrill', 'zilver']];
    for (const oud of [0, 2, 4]) {
      y = rij(g, y, 'Grills, ' + LT[oud] + ' jaar (mond van voren 300 px breed, opzij)',
        gr.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: oud, baard: oud === 4 ? 'kort' : 'stoppels', pc8: [st(id, v)] }), o: { beeld: 'pc8mond' }, tekst: id + ' ' + v }))
          .concat([{ spec: Object.assign({}, basis, { leeftijd: oud, pc8: [st('grill', 'goud')] }), o: { beeld: 'pc8mondZ', kant: 'zij' }, tekst: 'opzij' }]), 260, 162);
    }
    // horloges
    const hl = [['regent', 'goud'], ['regent', 'rose'], ['duik', 'staal'], ['duik', 'staal-marine'], ['chrono', 'staal'], ['steenhorloge', 'goud'], ['goudsteen', 'goud'], ['icedw', 'goud'], ['openwerk', 'platina'], ['digitaal', 'zwart'], ['smart', 'zwart'], ['veldhorloge', 'olijf']];
    for (const oud of [0, 4]) {
      y = rij(g, y, 'Horloges om zijn linkerpols, ' + LT[oud] + ' jaar, straat (150 px)', hl.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: oud, outfit: 'straat', pc8: [st(id, v)] }), o: { beeld: 'pc8hand' }, tekst: id })), 140, 140);
    }
    y = rij(g, y, 'Opzij (de nabije pols)', hl.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 2, outfit: 'midden', pc8: [st(id, v)] }), o: { beeld: 'pc8handZ', kant: 'zij' }, tekst: id })), 140, 140);
    const ab = [['kralen', 'tijgeroog'], ['kralen', 'zwart'], ['armband', 'cognac-leer'], ['schakelarm', 'goud'], ['zilverarm', 'zilver'], ['bangle', 'goud']];
    y = rij(g, y, 'Armbanden om zijn rechterpols (voor) en opzij', ab.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 2, outfit: 'straat', pc8: [st(id, v)] }), o: { beeld: 'pc8handL' }, tekst: id + ' ' + v }))
      .concat(ab.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 2, outfit: 'straat', pc8: [st(id, v)] }), o: { beeld: 'pc8handZ', kant: 'zij' }, tekst: 'opzij' }))), 140, 140);
    // ringen
    const rg = [['trouw', 'goud'], ['duim', 'staal'], ['zegel', 'zilver'], ['matring', 'mat-zwart'], ['pink', 'goud-met-onyx'], ['gzegel', 'goud'], ['onyx', 'zilver-met-onyx'], ['drieringen', 'goud'], ['famring', 'goud'], ['zwartdiamant', 'zilver'], ['peetvader', 'goud-met-onyx']];
    y = rij(g, y, 'Ringen aan zijn rechterhand (voor, 150 px)', rg.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 3, outfit: 'straat', pc8: [st(id, v)] }), o: { beeld: 'pc8handL' }, tekst: id })), 140, 140);
    y = rij(g, y, 'Opzij', rg.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 3, outfit: 'straat', pc8: [st(id, v)] }), o: { beeld: 'pc8handZ', kant: 'zij' }, tekst: id })), 140, 140);
    // oor
    const oo = [['oorring', 'zilver'], ['oorring', 'goud'], ['knopje', 'staal'], ['goudknop', 'goud'], ['knopjes', 'wit'], ['zwareknop', 'goud']];
    y = rij(g, y, 'Oor (voor en opzij, 120 px)', oo.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 1, pc8: [st(id, v)] }), o: { beeld: 'pc8oor' }, tekst: id }))
      .concat(oo.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 1, pc8: [st(id, v)] }), o: { beeld: 'pc8oorZ', kant: 'zij' }, tekst: id }))), 120, 120);
    // los, groot (winkel en Uitrusting)
    label(g, 'Los voor winkel en Uitrusting (Man.stukDoek, 128 px)', 20, y + 18, true); y += 30;
    const los = [['dunketting', 'goud'], ['zilver', 'zilver'], ['goud', 'goud'], ['cuban', 'goud'], ['iced', 'zilver'], ['muntketting', 'goud'], ['medaillon', 'zilver'], ['dogtag', 'staal'],
      ['regent', 'goud'], ['duik', 'staal-marine'], ['chrono', 'staal'], ['goudsteen', 'goud'], ['icedw', 'goud'], ['openwerk', 'platina'], ['smart', 'zwart'],
      ['kralen', 'tijgeroog'], ['armband', 'bruin-leer'], ['bangle', 'goud'], ['schakelarm', 'rose'],
      ['zegel', 'zilver'], ['pink', 'goud-met-onyx'], ['famring', 'goud'], ['zwartdiamant', 'zilver'], ['peetvader', 'goud-met-onyx'], ['drieringen', 'zilver'], ['matring', 'mat-zwart'],
      ['grill', 'goud'], ['steengrill', 'goud'], ['diagrill', 'zilver'], ['zilvergrill', 'zilver'], ['zwareknop', 'goud'], ['oorring', 'zilver'], ['knopjes', 'wit']];
    los.forEach(([id, v], i) => {
      const x = 20 + (i % 13) * 140, yy = y + Math.floor(i / 13) * 160;
      g.fillStyle = '#1c2a33'; g.fillRect(x, yy, 128, 128);
      const t0 = performance.now();
      M.stukBeeld(g, st(id, v), { x, y: yy, breedte: 128, hoogte: 128 });
      tijden.push({ los: performance.now() - t0 });
      label(g, id, x + 2, yy + 144);
    });
    y += Math.ceil(los.length / 13) * 160 + 10;
    // klein: hele man 150 px en rondje 48 px
    label(g, 'Klein: hele man 150 px (voor en opzij) en rondje 48 px', 20, y + 18, true); y += 30;
    const sets = [
      { t: 'straat: dun goud, digitaal', outfit: 'straat', oud: 0, pc8: [st('dunketting', 'goud'), st('digitaal', 'zwart'), st('oorring', 'zilver')] },
      { t: 'midden: schakel, chrono, pink', outfit: 'midden', oud: 2, pc8: [st('goud', 'goud'), st('chrono', 'staal'), st('pink', 'goud-met-onyx'), st('grill', 'goud')] },
      { t: 'top: cuban, regent, zegel', outfit: 'top', oud: 4, pc8: [st('cuban', 'goud'), st('regent', 'goud'), st('peetvader', 'goud-met-onyx'), st('knopjes', 'wit')] },
      { t: 'iced', outfit: 'midden', oud: 3, pc8: [st('iced', 'zilver'), st('icedw', 'goud'), st('diagrill', 'zilver'), st('zwareknop', 'zilver'), st('drieringen', 'zilver')] },
    ];
    sets.forEach((s, i) => {
      const x = 20 + i * 300;
      const spec = Object.assign({}, basis, { leeftijd: s.oud, outfit: s.outfit, pc8: s.pc8 });
      vak(g, x, y, 65, 150); man(g, spec, { x, y, breedte: 65, hoogte: 150, beeld: 'heel' });
      vak(g, x + 70, y, 65, 150); man(g, spec, { x: x + 70, y, breedte: 65, hoogte: 150, beeld: 'heel', kant: 'zij' });
      rondje(g, x + 145, y + 10, spec); rondje(g, x + 200, y + 10, spec, 'zij');
      vak(g, x + 145, y + 70, 80, 80); man(g, spec, { x: x + 145, y: y + 70, breedte: 80, hoogte: 80, beeld: 'buste' });
      label(g, s.t, x, y + 168);
    });
    y += 190;
    return { png: af(d, W, y), tijden };
  };

  window.maakHoofd = function () {
    const W = 1900, { d, g } = blad(W);
    let y = 20;
    if (!M.hoofddeksel) return null;
    label(g, 'Hoofddeksels en brillen (PC8) op de man van 20, 40 en 60, van voren en van opzij', 20, y + 18, true); y += 40;
    const hd = [['pet', 'zwart'], ['kadecap', 'bordeaux'], ['snapback', 'zwart'], ['muts', 'antraciet'], ['zbeanie', 'zwart'], ['kasjmiermuts', 'kameel'], ['flatcap', 'tweed-bruin'],
      ['leerpet', 'zwart-leer'], ['bucket', 'olijf'], ['vilthoed', 'antraciet'], ['trilby', 'kameel'], ['homburg', 'zwart'], ['lupohoed', 'zwart'], ['skimask', 'zwart']];
    const snit = ['opgeschoren', 'scheiding', 'achterover', 'krul', 'kaal', 'fadelijn', 'knot', 'millimeter'];
    const baarden = ['glad', 'stoppels', 'kort', 'snor', 'ring', 'vol'];
    for (const oud of [0, 2, 4]) {
      const sp = (id, v, i) => Object.assign({}, basis, { leeftijd: oud, haar: { snit: snit[i % 8], kleur: oud === 0 ? 'zwart' : 'donkerbruin' }, baard: baarden[(i + oud) % 6], outfit: 'midden', pc8: [st(id, v)] });
      for (const deel of [hd.slice(0, 7), hd.slice(7)]) {
        const o = hd.indexOf(deel[0]);
        y = rij(g, y, 'Hoofd, ' + LT[oud] + ' jaar, voor en opzij (200 px)', deel.map(([id, v], i) => ({ spec: sp(id, v, i + o), o: { beeld: 'pc8kop' }, tekst: id }))
          .concat(deel.slice(0, 3).map(([id, v], i) => ({ spec: sp(id, v, i + o), o: { beeld: 'pc8kopZ', kant: 'zij' }, tekst: id + ' opzij' }))), 140, 160);
        y = rij(g, y, 'opzij', deel.map(([id, v], i) => ({ spec: sp(id, v, i + o), o: { beeld: 'pc8kopZ', kant: 'zij' }, tekst: id })), 140, 150);
      }
    }
    for (const [hid, hv] of [['pet', 'zwart'], ['muts', 'antraciet'], ['vilthoed', 'antraciet'], ['skimask', 'zwart']]) {
      const sp8 = (n, i) => Object.assign({}, basis, { leeftijd: (i * 2) % 5, haar: { snit: n, kleur: i % 2 ? 'zwart' : 'bruin' }, baard: baarden[i % 6], outfit: 'midden', pc8: [st(hid, hv)] });
      y = rij(g, y, hid + ' op alle acht snitten (baarden glad, stoppels, kort, snor, ring, vol), voor en opzij', snit.map((n, i) => ({ spec: sp8(n, i), o: { beeld: 'pc8kop' }, tekst: n + ' ' + baarden[i % 6] }))
        .concat(snit.slice(0, 4).map((n, i) => ({ spec: sp8(n, i), o: { beeld: 'pc8kopZ', kant: 'zij' }, tekst: n }))), 140, 160);
      y = rij(g, y, 'opzij', snit.slice(4).map((n, i) => ({ spec: sp8(n, i + 4), o: { beeld: 'pc8kopZ', kant: 'zij' }, tekst: n })), 140, 150);
    }
    y = rij(g, y, 'Van achteren (40 jaar)', hd.slice(0, 12).map(([id, v], i) => ({ spec: Object.assign({}, basis, { leeftijd: 2, haar: { snit: snit[i % 8], kleur: 'donkerbruin' }, outfit: 'midden', pc8: [st(id, v)] }), o: { beeld: 'pc8kop', kant: 'achter' }, tekst: id })), 140, 160);
    const br = [['leesbril', 'zilver'], ['hoornbril', 'schildpad'], ['zonnebril', 'zwart'], ['sportbril', 'staal'], ['piloot', 'goud'], ['clubbril', 'goud'], ['goudbril', 'goud'], ['titaanbril', 'zilver'], ['mondkap', 'zwart'], ['nekwarmer', 'antraciet']];
    for (const oud of [1, 4]) {
      y = rij(g, y, 'Gezicht, ' + LT[oud] + ' jaar', br.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: oud, outfit: 'midden', pc8: [st(id, v)] }), o: { beeld: 'pc8kop' }, tekst: id })), 160, 183);
      y = rij(g, y, 'opzij', br.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: oud, outfit: 'midden', pc8: [st(id, v)] }), o: { beeld: 'pc8kopZ', kant: 'zij' }, tekst: id })), 160, 170);
    }
    const nk = [['das', 'bordeaux'], ['streepdas', 'bordeaux-marine'], ['zijdedas', 'zwart'], ['vlinder', 'zwart'], ['bandana', 'bordeaux'], ['gebreid', 'antraciet'], ['sjaal', 'kameel']];
    y = rij(g, y, 'Dassen en sjaals (top: overhemd; voor en opzij)', nk.map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 3, outfit: 'top', pc8: [st(id, v)] }), o: { beeld: 'buste' }, tekst: id }))
      .concat(nk.slice(0, 3).map(([id, v]) => ({ spec: Object.assign({}, basis, { leeftijd: 3, outfit: 'top', pc8: [st(id, v)] }), o: { beeld: 'buste', kant: 'zij' }, tekst: id }))), 170, 170);
    // los
    label(g, 'Los voor winkel en Uitrusting (128 px)', 20, y + 18, true); y += 30;
    const los = hd.concat(br, nk);
    los.forEach(([id, v], i) => {
      const x = 20 + (i % 13) * 140, yy = y + Math.floor(i / 13) * 160;
      g.fillStyle = '#1c2a33'; g.fillRect(x, yy, 128, 128);
      M.stukBeeld(g, st(id, v), { x, y: yy, breedte: 128, hoogte: 128 });
      label(g, id, x + 2, yy + 144);
    });
    y += Math.ceil(los.length / 13) * 160 + 10;
    label(g, 'Klein: hele man 150 px en rondje 48 px', 20, y + 18, true); y += 30;
    const sets = [['pet', 'zwart', 'zonnebril', 'zwart', 0, 'straat'], ['muts', 'antraciet', null, null, 1, 'straat'], ['flatcap', 'tweed-bruin', 'hoornbril', 'schildpad', 2, 'midden'],
      ['vilthoed', 'antraciet', null, null, 4, 'top'], ['skimask', 'zwart', null, null, 1, 'straat'], ['bucket', 'olijf', 'sportbril', 'zwart', 0, 'straat']];
    sets.forEach(([h1, v1, b1, v2, oud, outfit], i) => {
      const x = 20 + i * 300;
      const spec = Object.assign({}, basis, { leeftijd: oud, outfit, pc8: [st(h1, v1)].concat(b1 ? [st(b1, v2)] : []) });
      vak(g, x, y, 65, 150); man(g, spec, { x, y, breedte: 65, hoogte: 150, beeld: 'heel' });
      vak(g, x + 70, y, 65, 150); man(g, spec, { x: x + 70, y, breedte: 65, hoogte: 150, beeld: 'heel', kant: 'zij' });
      rondje(g, x + 145, y + 10, spec); rondje(g, x + 200, y + 10, spec, 'zij');
      vak(g, x + 145, y + 70, 80, 80); man(g, spec, { x: x + 145, y: y + 70, breedte: 80, hoogte: 80, beeld: 'buste' });
      label(g, h1 + (b1 ? ' + ' + b1 : ''), x, y + 168);
    });
    y += 190;
    return { png: af(d, W, y), tijden };
  };
}

async function main() {
  const klad = '/home/claude/klad/pc8';
  fs.mkdirSync(klad, { recursive: true });
  const html = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0E161B">'
    + BESTANDEN.map((f) => `<script src="file://${path.join(ROOT, f)}"></script>`).join('')
    + `<script>(${bladScript.toString()})()</script></body>`;
  const f = path.join(klad, 'blad.html');
  fs.writeFileSync(f, html);
  const browser = await chromium.launch({ args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  const fouten = [];
  page.on('pageerror', (e) => fouten.push(String(e && e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') fouten.push(m.text()); });
  await page.goto('file://' + f);
  fs.mkdirSync(UIT, { recursive: true });
  for (const [naam, fn, bestand] of [['sieraad', 'maakSieraad', 'persoon-6-sieraad.png'], ['hoofd', 'maakHoofd', 'persoon-6-hoofddeksel.png']]) {
    if (ALLEEN && ALLEEN !== naam) continue;
    try {
      const r = await page.evaluate((n) => window[n](), fn);
      if (!r) continue;
      const uit = path.join(UIT, bestand);
      fs.writeFileSync(uit, Buffer.from(r.png.split(',')[1], 'base64'));
      console.log('geschreven:', uit);
      if (args.includes('--meet')) {
        const s = r.tijden.filter((t) => t.stukken != null).map((t) => t.stukken).sort((a, b) => a - b);
        const l = r.tijden.filter((t) => t.los != null).map((t) => t.los).sort((a, b) => a - b);
        if (s.length) console.log(naam, 'stukken op de man: mediaan', s[s.length >> 1].toFixed(2), 'ms, max', s[s.length - 1].toFixed(2), 'ms over', s.length);
        if (l.length) console.log(naam, 'los beeld 128 px: mediaan', l[l.length >> 1].toFixed(2), 'ms, max', l[l.length - 1].toFixed(2), 'ms');
      }
    } catch (e) { console.error(e); process.exitCode = 1; }
  }
  if (fouten.length) { console.error(fouten.join('\n')); process.exitCode = 1; }
  await browser.close();
}
main();
