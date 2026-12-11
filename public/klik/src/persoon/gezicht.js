/* Persoon: het gezicht (M3-02; ontwerp 06 v2 §1.2, §3.3 tot §3.6; advies 06-03 §3.1, §3.2, §3.4 tot §3.6; advies 06-10 regel 9).
 *
 * Tekent vanuit één spec het hoofd zonder haar: gezichtsvorm, oren, ogen, wenkbrauwen, neus, mond, stemming, leeftijd,
 * make-up en kenmerken (sproeten, moedervlek, litteken, piercing, pigment, gouden tand, bril, tattoo bij het oog).
 * Geeft alleen opdrachten aan de verzamelaar van persoon-lijst.js; die lijst is de ene bron voor SVG en canvas.
 *
 *   Persoon.gezicht.hoofd(V, k, spec, T, stm) → G (de geometrie, voor haar.js: breedte, ooghoogte, neus, mond, kin, omtrek)
 *   Persoon.gezicht.stemming(naam, uitstraling) → verschuivingen over het rustgezicht
 *   Persoon.gezicht.geo(k, spec), .omtrek(G, gezicht), .STEMMING
 *
 * Lokale hoofdeenheden: (0,0) midden tussen kruin (−26) en kin (+26), + is omlaag; k.H zet ze om naar de figuur (draaien
 * met het hoofd). In de stemmingstabel is + omhoog, zoals in het ontwerp.
 * Elke keuze in een groep verschilt minstens 3 eenheden van de buurkeuze op de plek waar hij het meest verschilt (advies 03).
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const L = NODE ? require('./persoon-lijst.js') : (wortel.OW || {}).Persoon;
  if (!L || !L._hulp) throw new Error('gezicht: laad eerst persoon-lijst.js');
  const { mix, tonenVlak, glad, ellips, pad, lerp, ruis, hash, F, S, RG } = L._hulp;

  /* ================================================================ stemmingen ==== */
  // Ontwerp 06 §3.6 met de getallen van advies 03 §3.6, aangezet waar ze op 48 px te klein bleven.
  // bi/bo: wenkbrauw binnen/buiten (+ omhoog); samen: binnenkoppen naar elkaar; lid: bovenlid open; onder: onderlid omhoog;
  // hoek: mondhoeken [links, rechts]; open: mond open; tanden: 0 geen, 1 boven, 2 op elkaar, 3 boven en onder; breed: mondbreedte.
  const STEMMING = {
    // rustig = de standaard: koel en licht zelfvoldaan (stijlbesluit 11 december): oogleden iets zwaar, één mondhoek omhoog
    rustig: { bi: -0.4, bo: 0.3, samen: 0.2, lid: 0.88, onder: 0.3, hoek: [0.1, 1], open: 0, tanden: 0, breed: 1, iris: 1 },
    blij: { bi: 1.2, bo: 1.4, samen: 0, lid: 0.78, onder: 1.5, hoek: [2.6, 2.6], open: 1.9, tanden: 1, breed: 1.16, iris: 1, wang: 1 },
    boos: { bi: -4, bo: 1.2, samen: 1.4, lid: 0.6, onder: 1, hoek: [-2.2, -2.2], open: 1.5, tanden: 2, breed: 1.12, iris: 1, dun: 0.55, frons: 1.2, neus: 0.8 },
    gespannen: { bi: 3, bo: -0.4, samen: 1, lid: 1.2, onder: 0.4, hoek: [-0.9, -0.9], open: 1.7, tanden: 2, breed: 1.34, iris: 0.92, zweet: 1, frons: 0.6 },
    bang: { bi: 3.8, bo: 2.4, samen: 0.6, lid: 1.42, onder: 0, hoek: [-0.9, -0.9], open: 3.8, tanden: 1, breed: 0.8, iris: 0.8 },
    pijn: { bi: 2.6, bo: -1.4, samen: 1.3, lid: 0.12, onder: 1.7, hoek: [-1.6, 0.6], open: 2.3, tanden: 3, breed: 1.18, iris: 1, frons: 1 },
  };
  // Rustgezicht uit `uitstraling` (koel: oogleden 15% lager, de mond blijft recht; nors: mondhoeken omlaag).
  function stemming(naam, uitstraling) {
    if (STEMMING[naam]) return STEMMING[naam];
    const s = Object.assign({}, STEMMING.rustig);
    if (uitstraling === 'vrolijk') { s.hoek = [1, 1]; s.onder = 0.5; s.bi = 0.3; s.bo = 0.4; }
    else if (uitstraling === 'koel') { s.lid = 0.85; s.bo = -0.3; }
    else if (uitstraling === 'nors') { s.hoek = [-1, -1]; s.bi = -1.4; s.samen = 0.4; s.lid = 0.92; }
    return s;
  }

  /* ================================================================ geometrie ==== */
  // Vorm per gezichtsvorm: kaakhoek (afstand tot de wang en hoogte boven de kin), kinbreedte, wang, slaap.
  const VORM = {
    ovaal: { kx: -3.8, ky: 9.6, kin: 6.4, wang: -0.6, slaap: 0, B: 0 },
    rond: { kx: -2.4, ky: 8.8, kin: 7.3, wang: 0.4, slaap: 0.2, B: 0.5 },
    hoekig: { kx: -1.7, ky: 7.4, kin: 7.9, wang: -0.4, slaap: 0, B: 0.3, hard: 1 },
    lang: { kx: -3.4, ky: 9.8, kin: 6.3, wang: -0.8, slaap: -0.2, B: -0.7 },
    hart: { kx: -4.8, ky: 9.8, kin: 5.4, wang: -1.1, slaap: 0.5, B: 0.2 },
    peer: { kx: -0.6, ky: 7.8, kin: 8.1, wang: -0.8, slaap: -1.3, B: 0, hard: 1 },
  };
  function geo(k, spec) {
    const g = spec.gezicht, ld = spec.lijf.leeftijd, fig = spec.lijf.figuur, v = VORM[g.vorm];
    const B = k.B * 1.04 + v.B, lang = g.vorm === 'lang' ? 1 : 0;      // iets breder dan het skelet: cartoon met een groter hoofd
    const G = { B, lang, ld, fig, v, dx: k.draai };
    // vrouwen en non-binair: kortere kin (een lang of spits gezicht wordt anders snel uitgerekt, zeker op leeftijd)
    const zacht = fig !== 'm' ? 1 : 0;
    G.zacht = zacht;
    G.kinY = 24.8 + lang * (zacht ? 1.1 : 1.9) + (g.vorm === 'rond' ? -1 : 0) + (g.kin === 'spits' ? (zacht ? 0.5 : 1.2) : 0) + (ld >= 3 ? (zacht ? 0.2 : 0.8) : 0);
    G.oy = 0.5 + lang * (zacht ? 0.9 : 1.4) + (g.vorm === 'rond' ? 0.6 : 0);
    G.oa = { dicht: 5.7, gewoon: 7.3, wijd: 8.9 }[g.oogAfstand];
    G.ny = G.oy + 10.6 + lang * (zacht ? 0.4 : 0.9) + ({ lang: zacht ? 2 : 2.8, stomp: -1.5, haak: 0.6, smal: 0.3 }[g.neus] || 0) + (ld >= 3 ? 0.4 : 0);
    G.nb = { recht: 3.1, breed: 4.9, smal: 2.1, haak: 3.2, stomp: 3.9, lang: 2.8 }[g.neus];
    G.my = Math.min(G.ny + 5.4 + lang * 0.4, G.kinY - 6.4);
    G.mw = { gewoon: 5.0, breed: 6.9, smal: 3.6, scheef: 5.2, klein: 4.1 }[g.mond];
    G.lip = { dun: 0.58, gewoon: 1, vol: 1.5 }[g.lippen] - (ld >= 2 ? 0.14 : 0);
    G.by = G.oy - (fig === 'v' ? 6.4 : fig === 'n' ? 6.0 : 5.5) + (ld >= 3 ? 1 : 0);
    G.bw = { dun: 1.5, gewoon: 2.3, dik: 3.3 }[g.brauwDikte] * (g.wenkbrauw === 'borstelig' ? 1.25 : g.wenkbrauw === 'getekend' ? 0.72 : 1);
    G.ex = G.dx * 0.9; G.nx = G.dx * 1.45; G.mx = G.dx * 1.05;
    return G;
  }

  // Gezichtsomtrek uit vorm, kaak, kin en jukbeen. De kin is een ronde bodem met een eigen breedte (nooit een punt).
  function omtrek(G, g) {
    const B = G.B, v = G.v;
    const kaak = { smal: -2, gewoon: 0, breed: 1.9 }[g.kaak];
    let kinW = v.kin + (g.kaak === 'breed' ? 0.6 : g.kaak === 'smal' ? -0.5 : 0);
    if (g.kin === 'spits') kinW *= 0.78; if (g.kin === 'gespleten') kinW = Math.max(kinW, 7.2);
    const jb = { vlak: -0.4, gewoon: 0, hoog: 0.8 }[g.jukbeen], jby = { vlak: 0.5, gewoon: -2.5, hoog: -5.4 }[g.jukbeen];
    const wang = B + v.wang;
    let jx = B + v.kx + kaak, jy = G.kinY - v.ky;
    if (G.ld >= 3) { jx -= 0.4; jy += 1; }
    // zachte wangen (vrouw, of vanaf vijftig): de kaakhoek iets lager en naar buiten, zodat de wang rond doorloopt naar de kin
    const zw = G.zacht ? (G.ld >= 2 ? 1 : 0.5) : 0;
    jx += zw * 0.7; jy += zw * 0.9;
    const hard = (v.hard || g.kaak === 'breed') && !G.zacht ? (G.ld >= 3 ? 0 : 1) : 0;
    const helft = [[0, -26.2], [B * 0.5, -25.4], [B * 0.84 + v.slaap * 0.5, -21.4], [B + 0.1 + v.slaap, -13], [B + jb, jby], [wang + zw * 0.4, 5.5], [jx, jy, hard],
      [lerp(jx, kinW, 0.55) + 0.4, lerp(jy, G.kinY - 1.8, 0.6)], [kinW, G.kinY - 1.7], [kinW * (g.kin === 'spits' ? 0.4 : 0.55), G.kinY - 0.35]];
    const R = helft.map(([x, y, s]) => [x * (x > 0 ? 1 - G.dx * 0.012 : 1), y, s]);
    const Lh = helft.map(([x, y, s]) => [-x * (1 + G.dx * 0.004), y, s]).reverse();
    const kin = g.kin === 'gespleten' ? [[1.1, G.kinY - 0.1], [0, G.kinY - 0.7], [-1.1, G.kinY - 0.1]] : [[0, G.kinY]];
    return { P: R.concat(kin, Lh.slice(0, -1)), jx, jy, kinW, wang, jby };
  }

  /* ================================================================ detail volgt maat ==== */
  // Ronde 4: op lod hoog (hoofd vanaf 140 px) worden fijne lijnen (tot 1,25 eenheid, zonder streepjespatroon) schermpixels.
  // Zo groeien rimpels, lidplooien, haartjes en mondlijn niet mee op 320 en 480 px: ze worden fijner naarmate het beeld groter
  // wordt. Brede zachte lijnen (schaduwbanden) blijven in eenheden. Op lod laag en midden verandert niets.
  function fijn(V, i0, extra) {
    if (V.lodG < 2) return;
    const zet = (it) => { if (it.t === 's' && it.px == null && !it.dash && it.w > 0 && it.w <= 1.25) it.px = Math.max(0.75, Math.round(it.w * 23) / 10); };
    for (let i = i0; i < V.items.length; i++) { const it = V.items[i]; zet(it); if (it.in) it.in.forEach(zet); }
    if (extra) extra.forEach(zet);
  }

  /* ================================================================ hoofd ==== */
  function hoofd(V, k, spec, T, stm) {
    const i0 = V.items.length;
    const g = spec.gezicht, G = geo(k, spec), H = k.H, sk = T.huid, lg = V.lodG;
    const HP = (pts) => pts.map(([x, y, s]) => { const q = H(x, y); if (s) q.push(1); return q; });
    const el = (x, y, rx, ry) => ellips(x, y, rx, ry, H);
    const hoog = lg >= 2, mid = lg >= 1, laag = lg === 0;
    const vg = laag ? 1.3 : 1;
    const { ex, nx, mx } = G;
    const om = omtrek(G, g);
    G.om = om;
    const ld = G.ld;
    const km = spec.kenmerken;
    const heeft = (soort, plek) => km.some((x) => x.soort === soort && (plek == null || x.plek === plek));

    oren(V, H, G, g, sk, lg, km);

    /* ---- gezicht en schedel ---- */
    const inn = [];
    // vormschaduw: oogkassen, slaap, onder het jukbeen, de kaak rechts; licht op voorhoofd, jukbeen links en kin
    inn.push(F(el(ex - G.oa - 0.2, G.oy - 1.4, 5.4, 3.6), sk.s, 0.24), F(el(ex + G.oa + 0.4, G.oy - 1.4, 5.6, 3.8), sk.s, 0.34));
    inn.push(F(el(-5.4, -16.5, 8.6, 4.6), sk.h, 0.4));
    if (!laag) inn.push(F(el(ex - G.oa - 2.4, G.oy + 5.2 + om.jby * 0.25, 3.4, 2.4), sk.h, 0.36));
    const jbd = pad(H).M(G.B - 0.4, om.jby + 3).Q(ex + G.oa + 2.6, G.oy + 6.4 + om.jby * 0.3, ex + G.oa + 0.6, G.oy + 11.5)
      .Q(ex + G.oa + 4.2, G.oy + 13.5, om.wang - 0.8, G.oy + 15.5).Z().d;
    inn.push(F(jbd, sk.s, g.jukbeen === 'hoog' ? 0.5 : g.jukbeen === 'vlak' ? 0.16 : 0.32));
    if (g.jukbeen === 'hoog' && !laag) inn.push(F(pad(H).M(-G.B + 0.6, om.jby + 3).Q(ex - G.oa - 2.2, G.oy + 6.6 + om.jby * 0.3, ex - G.oa - 0.4, G.oy + 11.2).Q(ex - G.oa - 3.8, G.oy + 12.6, -om.wang + 1, G.oy + 14).Z().d, sk.s, 0.22));
    if (!laag) inn.push(F(pad(H).M(G.B * 0.95, -16).Q(G.B - 3, -6, G.B, -2).L(G.B + 2, -14).Z().d, sk.s, 0.3));
    // kaak: de schaduwzijde rechts loopt door tot onder de kin (vorm uit de schaduwband, geen lijn)
    inn.push(F(pad(H).M(om.wang + 0.5, 3).Q(om.jx - 2.6, om.jy - 1, om.kinW - 0.5, G.kinY - 3.4).L(om.kinW + 1.5, G.kinY).L(om.jx + 2, om.jy + 2).Z().d, sk.s, 0.3));
    if (!laag) inn.push(F(el(mx - 1, G.kinY - 3.4, 3.4, 1.9), sk.h, 0.32));
    // glans: puntjes op voorhoofd en jukbeen (35%), neusrug apart bij de neus
    if (mid) inn.push(F(el(-6.5, -19.4, 2.6, 1), sk.gl, 0.3), F(el(ex - G.oa - 3.2, G.oy + 4.6, 1.3, 0.7), sk.gl, 0.22));
    // blos (make-up of blij): radiaal op lichte huid; op donkere huid een warme band langs de jukbeenschaduw
    const blos = g.makeup.blos;
    if (blos !== 'uit' || stm.wang) {
      const sterk = blos === 'sterk' ? 0.36 : blos === 'zacht' ? 0.24 : 0.14;
      if (sk.L > 55) {
        const a = H(ex - G.oa - 1.4, G.oy + 7.2), b = H(ex + G.oa + 1.4, G.oy + 7.2);
        inn.push(RG(a[0], a[1], 5.4, sk.blos, sterk), RG(b[0], b[1], 5.4, sk.blos, sterk * 0.85));
      } else {
        for (const sg of [-1, 1]) inn.push(S(pad(H).M(ex + sg * (G.oa + 5), G.oy + 4).Q(ex + sg * (G.oa + 3), G.oy + 8.6, ex + sg * (G.oa - 1), G.oy + 9.6).d, sk.blos, 2.6, sterk * (sg > 0 ? 1 : 0.8)));
      }
    }
    // blij: de wangen gaan omhoog en vangen licht
    if (stm.wang) for (const sg of [-1, 1]) inn.push(F(el(ex + sg * (G.oa + 1), G.oy + 6.4, 3.2, 1.8), sk.h, sg < 0 ? 0.45 : 0.25));
    // leeftijd via vorm (regel 9): dertiger neus-mondplooi, veertiger wallen, vijftiger zachtere en lagere kaak
    const plooi = (sg) => pad(H).M(nx + sg * (G.nb + 1.2), G.ny - 1.6).Q(nx + sg * (G.nb + 3.6 + stm.hoek[sg < 0 ? 0 : 1] * 0.4), G.ny + 2.6, mx + sg * (G.mw * stm.breed + 1.4), G.my + 1.6).d;
    if (ld >= 1 || stm.wang || stm.open > 2.5) for (const sg of [-1, 1]) {
      const a = Math.min(0.6, (ld >= 3 ? 0.42 : ld >= 2 ? 0.36 : ld >= 1 ? 0.24 : 0.12) + (stm.wang ? 0.22 : 0)) * (sg > 0 ? 1.1 : 0.85);
      if (hoog) {
        // groot: een zachte schaduwband met een fijne lijn erin, geen zware streep
        inn.push(S(L.verschuif(plooi(sg), sg * 0.5, 0.2), sk.s, 2.6, a * 0.3), S(plooi(sg), sk.s, 0.55, a * 0.85));
      } else inn.push(S(plooi(sg), sk.s, laag ? 1.3 : 1.1, a));
      if (mid && ld >= 2) inn.push(S(L.verschuif(plooi(sg), -sg * 0.8, -0.3), sk.h, hoog ? 1.6 : 0.8, hoog ? 0.2 : 0.3));
    }
    if (ld >= 2) for (const sg of [-1, 1]) {
      const x0 = ex + sg * G.oa;
      const zak = pad(H).M(x0 - 3.6, G.oy + 2.4).Q(x0, G.oy + 5.6 + (ld >= 3 ? 0.6 : 0), x0 + 3.8, G.oy + 2.2).Q(x0, G.oy + 3.8, x0 - 3.6, G.oy + 2.4).Z().d;
      inn.push(F(zak, sk.s, (ld >= 3 ? 0.55 : 0.4) * (hoog ? 0.55 : 1)));
      // groot: de wal als fijne boog met licht eronder
      if (hoog) inn.push(S(pad(H).M(x0 - 3, G.oy + 3.2).Q(x0, G.oy + 5.4 + (ld >= 3 ? 0.6 : 0), x0 + 3.4, G.oy + 2.8).d, sk.s, 0.4, 0.6),
        S(pad(H).M(x0 - 2.6, G.oy + 4.4).Q(x0, G.oy + 6.4 + (ld >= 3 ? 0.6 : 0), x0 + 3, G.oy + 3.8).d, sk.h, 0.9, 0.22));
    }
    // vijftigers: de kaak zakt; bij een zacht gezicht alleen een zachte schaduw (geen hoekige vlakken)
    if (ld >= 3) for (const sg of [-1, 1]) inn.push(F(pad(H).M(sg * (om.jx - 0.6), om.jy - 4.5).Q(sg * (om.jx - 0.2), om.jy + 2.6, sg * (om.kinW + 2.2), G.kinY - 2.6).L(sg * (om.kinW + 3.4), G.kinY - 7.5).Z().d, sk.s, (sg > 0 ? 0.42 : 0.3) * (G.zacht ? 0.5 : 1)));
    // fijne lijnen alleen in lod hoog: voorhoofd, kraaienpootjes, lipplooitjes (alles in schermpixels, zie fijn())
    if (hoog && ld >= 2) {
      inn.push(S(pad(H).M(-7, -15.2).Q(-2, -16.2, 1, -15.8).M(2.4, -15.9).Q(5, -15.9, 7, -15.2).d + (ld >= 3 ? pad(H).M(-5.5, -12.8).Q(0, -13.8, 5.5, -12.8).d : ''), sk.s, 0.45, 0.4));
      inn.push(S(pad(H).M(-6.6, -14.6).Q(0, -15.8, 6.6, -14.6).d, sk.h, 0.7, 0.18));
      for (const sg of [-1, 1]) {
        const x0 = ex + sg * (G.oa + 4.2);
        inn.push(S(pad(H).M(x0, G.oy - 0.9).Q(x0 + sg * 0.9, G.oy - 1.5, x0 + sg * 1.9, G.oy - 1.9).M(x0 + sg * 0.3, G.oy + 0.4).L(x0 + sg * 2, G.oy + 0.5)
          .M(x0 - sg * 0.1, G.oy + 1.6).Q(x0 + sg * 0.9, G.oy + 2.1, x0 + sg * 1.7, G.oy + 2.8).d, sk.s, 0.4, 0.5));
      }
      if (ld >= 3) { let l = ''; for (let i = 0; i < 4; i++) { const x = G.mx - 2.4 + i * 1.5 + (i > 1 ? 0.6 : 0); l += pad(H).M(x, G.my - 2.9).L(x + 0.1, G.my - 1.6).d; } inn.push(S(l, sk.s, 0.3, 0.45)); }
    }
    if (g.kin === 'gespleten') inn.push(S(pad(H).M(mx - 0.1, G.kinY - 3.4).L(mx, G.kinY - 1).d, sk.s, laag ? 1.1 : 0.9, 0.7));
    if (stm.frons) {
      const a = 0.75 * stm.frons;
      inn.push(S(pad(H).M(ex - 1.4, G.by - 0.6).L(ex - 0.7, G.by + 2.8).M(ex + 1.4, G.by - 0.6).L(ex + 0.9, G.by + 2.6).d, sk.s, laag ? 1.2 : 0.85, a));
    }
    if (stm.bi > 2.5 && mid) inn.push(S(pad(H).M(-4.5, G.by - 5.4).Q(0, G.by - 6.4, 4.5, G.by - 5.4).d, sk.s, 0.7, 0.45));
    huidKenmerken(inn, H, G, g, sk, km, lg);
    const rand = sk.L <= 42 ? 1.9 : 1.4;
    G.huidIn = V.vorm('hoofd', glad(HP(om.P), true), sk, { sx: 5, sy: 1.6, hx: 1.6, hy: 1.4, rw: rand, lod: lg, in: inn }).in;   // haar.js legt hier de schaduw van haar en hoed op de huid
    // donkere huid op kleine maat: het koele randlicht als eigen lijn, anders valt het hoofd weg tegen een donkere achtergrond
    if (laag && sk.L <= 45) V.lijn('hoofd', glad(HP(om.P.slice(1, 7).map(([x, y]) => [x - 0.9, y])), false), sk.r, 1.3, 0.75);

    /* ---- ogen, wenkbrauwen, neus, mond ---- */
    ogen(V, H, G, g, sk, stm, lg, km);
    wenkbrauwen(V, H, G, g, sk, stm, lg, spec, heeft('litteken', 'wenkbrauw'));
    neus(V, H, G, g, sk, stm, lg);
    mond(V, H, G, g, sk, stm, lg, vg, spec);
    gezichtKenmerken(V, H, G, g, sk, stm, lg, km);
    fijn(V, i0);
    return G;
  }

  /* ---------------------------------------------------------------- oren ---- */
  function oren(V, H, G, g, sk, lg, km) {
    const laag = lg === 0, mid = lg >= 1;
    const s0 = { klein: 0.74, gewoon: 0.86, groot: 1.02, afstaand: 0.9 }[g.oren], uit = g.oren === 'afstaand' ? 2.2 : 0;
    const pierc = km.filter((x) => x.soort === 'piercing' && (x.plek === 'oorlel' || x.plek === 'helix' || x.plek === 'beide-oren'));
    for (const sg of [-1, 1]) {
      const kx = sg > 0 ? 1 - G.dx * 0.09 : 1, x = sg * (G.B - 0.9), s = s0 * kx;
      const top = G.by + 1.6 - (s0 - 1) * 3, bot = Math.min(G.ny, G.oy + 11.6) + 1.6 + (s0 - 1) * 3, h = bot - top;   // een lange neus rekt het oor niet mee
      const X = (u) => x + sg * u * s;
      const o = [[x, top + 1], [X(2.6 + uit * 0.5), top - 0.9], [X(4.6 + uit), top + 1.4], [X(5 + uit), top + h * 0.38], [X(4 + uit * 0.85), top + h * 0.7],
        [X(2.6 + uit * 0.6), bot - 0.4], [X(1.1), bot + 0.6], [x - sg * 0.6, bot - 1.2]];
      const inn = laag ? [F(el2(H, X(1.9 + uit * 0.3), top + h * 0.5, 1.4 * s, h * 0.26), sk.d, 0.55)] : [
        // binnenrand van de helix en de schelp (in de schaduw), de lel iets lichter
        S(pad(H).M(X(1.4), top + 1.4).Q(X(4 + uit * 0.8), top + 0.6, X(3.6 + uit * 0.8), top + h * 0.45).Q(X(3 + uit * 0.6), top + h * 0.75, X(1.7), bot - 2.4).d, sk.d, laag ? 1.2 : 0.95, 0.75),
        F(el2(H, X(1.9 + uit * 0.3), top + h * 0.48, 1.2 * s, h * 0.22), sk.d, 0.5),
        F(el2(H, X(1.8 + uit * 0.3), bot - 1.2, 1.3 * s, 1.1), sk.h, 0.35),
      ];
      if (mid) inn.push(S(pad(H).M(X(2.6 + uit * 0.5), top + 0.2).Q(X(4.2 + uit * 0.9), top + 1.8, X(4.3 + uit * 0.9), top + h * 0.4).d, sk.h, 0.7, 0.45));
      V.vorm('oren', glad(H2(H, o), true), sk, { sx: sg > 0 ? 1.8 : 1.2, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.8, lod: lg, in: inn, deel: 'oren' });
      // oorbellen: oorlel (en beide oren) een knopje met een ringetje, helix een ringetje in de rand
      for (const p of pierc) {
        if (p.plek === 'oorlel' && sg > 0 && !pierc.some((q) => q.plek === 'beide-oren')) continue;
        const mt = tonenVlak(p.metaal.c);
        if (p.plek === 'helix') {
          if (sg < 0) continue;
          V.zet('oren', S(pad(H).M(X(3.9 + uit), top + 0.6).Q(X(5.6 + uit), top + 1.4, X(4.9 + uit), top + 3).d, mt.b, laag ? 1.1 : 0.7, 1), 'oren');
          continue;
        }
        const lx = X(1.8 + uit * 0.3), ly = bot - 0.6;
        V.zet('oren', F(el2(H, lx, ly, 0.8, 0.8), mt.b), 'oren');
        if (mid) V.zet('oren', S(pad(H).M(lx, ly + 0.6).Q(lx - 1.6, ly + 2.4, lx, ly + 3.6).Q(lx + 1.6, ly + 2.4, lx, ly + 0.6).d, mt.b, 0.6, 0.95), 'oren');
        if (mid) V.zet('oren', F(el2(H, lx - 0.25, ly - 0.25, 0.3, 0.3), mt.h, 0.9), 'oren');
      }
    }
  }
  const el2 = (H, x, y, rx, ry) => ellips(x, y, rx, ry, H);
  const H2 = (H, pts) => pts.map(([x, y, s]) => { const q = H(x, y); if (s) q.push(1); return q; });

  /* ---------------------------------------------------------------- ogen ---- */
  // Volwassen ogen (advies 10 §3.5): iris 45% van de oogbreedte, het bovenlid dekt de bovenkant van de iris, bovenlid dikker
  // dan onderlid, wit alleen links en rechts van de iris. De vorm van het bovenlid geeft het karakter.
  const OOGVORM = {
    amandel: { hT: 1.85, hB: 1.3, tilt: 0.45, top: -0.35, bod: 0.35 },
    // rond: groot oog, maar het bovenlid raakt de iris (anders kijkt het verbaasd in plaats van koel)
    rond: { hT: 2.05, hB: 1.7, tilt: 0.25, top: -0.15, bod: 0.15 },
    smal: { hT: 1.2, hB: 0.8, tilt: 0.35, top: -0.25, bod: 0.3 },
    hangend: { hT: 1.75, hB: 1.2, tilt: -1.5, top: -0.6, bod: 0.5 },
    opgetrokken: { hT: 1.55, hB: 1.1, tilt: 1.6, top: 0.2, bod: 0.45 },
  };
  function ogen(V, H, G, g, sk, stm, lg, km) {
    const laag = lg === 0, mid = lg >= 1, hoog = lg >= 2;
    const ld = G.ld, vf = OOGVORM[g.ogenVorm];
    const lidM = stm.lid * (ld >= 3 ? 0.9 : 1);
    const w0 = 3.55 * (laag ? 1.12 : 1);
    const wimp = g.makeup.wimpers, liner = g.makeup.liner, os = g.makeup.oogschaduw;
    const ok = tonenVlak(g.oog.c);
    const traan = km.find((x) => x.soort === 'tattoo' && x.plek === 'traan');
    for (const sg of [-1, 1]) {
      const kx = sg > 0 ? 1 - G.dx * 0.035 : 1, w = w0 * kx, x = G.ex + sg * G.oa * (sg > 0 ? 1 - G.dx * 0.02 : 1), y = G.oy;
      const hT = vf.hT * lidM * (laag ? 1.1 : 1), hB = Math.max(0.25, vf.hB - stm.onder * 0.42);
      const tilt = vf.tilt + (g.uitstraling === 'koel' ? 0 : 0);
      const bin = [x - sg * w, y + 0.3], bui = [x + sg * w, y - tilt * 0.6];
      // bovenlid: hoogste punt iets naar binnen (vf.top), onderlid laagste punt naar buiten (vf.bod)
      const tp = [x + sg * w * vf.top, y - hT * 2 + Math.abs(tilt) * 0.1], bp = [x + sg * w * vf.bod, y + hB * 2];
      const boven = pad(H).M(...bin).Q(...tp, ...bui).d;
      // make-up onder het oog: oogschaduw tussen wimperlijn en plooi, naar buiten uitlopend
      if (os) V.vlak('gezicht', pad(H).M(bin[0], bin[1] - 0.6).Q(tp[0], tp[1] - 4.4, bui[0] + sg * 1.8, bui[1] - 1.2).Q(tp[0], tp[1] - 1, bin[0], bin[1] - 0.6).Z().d, os.c, 0.6);
      if (lidM > 0.3) {
        const witD = pad(H).M(...bin).Q(...tp, ...bui).Q(...bp, ...bin).Z().d;
        const ir = w * 0.45 * stm.iris * (laag ? 1.12 : 1);
        const [ix, iy] = H(x + sg * 0.12 + G.dx * 0.3, y + 0.25 + (lidM < 0.6 ? 0.4 : 0));
        const ogin = [F(ellips(ix, iy, ir, ir), ok.b)];
        if (mid) ogin.push(F(ellips(ix + ir * 0.12, iy + ir * 0.35, ir * 0.7, ir * 0.55), ok.h, 0.55));
        ogin.push(S(ellips(ix, iy, ir, ir), ok.l, laag ? 0.55 : 0.45, 0.9));
        ogin.push(F(ellips(ix, iy, ir * 0.44, ir * 0.44), '#0c0a0c'));
        if (mid) ogin.push(F(ellips(ix - ir * 0.4, iy - ir * 0.42, ir * 0.24, ir * 0.24), '#ffffff', 0.9));
        // slagschaduw van het bovenlid en de wimpers op oogbol en iris
        ogin.push(S(boven, sk.d, laag ? 2.2 : 1.9, 0.42));
        V.zet('gezicht', { t: 'v', d: witD, k: { b: sk.oogwit, h: sk.oogwit, s: mix(sk.oogwit, sk.s, 0.4), r: sk.oogwit, l: sk.wimper },
          sx: 1.4, sy: 0.7, hx: 0, hy: 0, rw: 0, lw: 0, gl: false, in: ogin });
      }
      // wimperlijn: taps vlak, dunner aan de binnenkant, dikst buiten en een tikje voorbij de ooghoek
      const dik = (wimp === 'natuurlijk' ? 0.85 : wimp === 'vol' ? 1.15 : 1.3) * (laag ? 1.35 : 1) + (liner ? 0.25 : 0);
      if (lidM > 0.3) {
        const uitP = [bui[0] + sg * (0.5 + (liner === 'vleugel' ? 2.2 : 0)), bui[1] - 0.4 - (liner === 'vleugel' ? 1.5 : 0)];
        const lidD = pad(H).M(bin[0] + sg * 0.2, bin[1] - 0.1).Q(...tp, ...bui).L(...uitP).Q(tp[0] + sg * 0.6, tp[1] - dik * 1.5, bin[0] + sg * 0.3, bin[1] - 0.55).Z().d;
        V.vlak('gezicht', lidD, liner ? '#150c0e' : sk.wimper, 0.96);
        if (wimp !== 'natuurlijk' && mid) {
          let ws = '';
          // alleen aan de buitenhoek, waaierend naar buiten: een koele blik, geen krans
          const nW = hoog ? 4 : 3;
          for (let i = 0; i < nW; i++) {
            const t = 0.7 + i * (0.3 / nW), px = lerp(bin[0], bui[0], t), py = lerp(lerp(bin[1], tp[1], 0.6), bui[1], t * t) - 0.25, ln = (wimp === 'lang' ? 1.6 : 1.15) * (0.75 + i * 0.12);
            ws += pad(H).M(px, py).Q(px + sg * ln * 0.3, py - ln * 0.8, px + sg * ln * (0.8 + i * 0.12), py - ln * (0.95 - i * 0.12)).d;
          }
          V.lijn('gezicht', ws, sk.wimper, wimp === 'lang' ? 0.55 : 0.45, 0.95);
        }
        // ooglid: dubbele plooi (lijn erboven), enkel ooglid (huid tot de wimperlijn, alleen een zachte schaduw), overhangend
        // (de plooi zakt aan de buitenkant over de lijn). Op kleine maat telt de plooi mee in de vorm, als vlak.
        const plooiY = tp[1] - 1.5 - (lidM > 1 ? 0.6 : 0);
        if (g.ooglid === 'dubbel' && lidM > 0.45) {
          V.lijn('gezicht', pad(H).M(bin[0] + sg * 0.6, bin[1] - 1.6).Q(tp[0], plooiY - 0.4, bui[0] + sg * 0.4, bui[1] - 1.6).d, sk.d, laag ? 0.9 : 0.75, laag ? 0.55 : 0.75);
        } else if (g.ooglid === 'enkel') {
          V.vlak('gezicht', pad(H).M(bin[0], bin[1] - 0.8).Q(tp[0], tp[1] - 2.4, bui[0] + sg * 0.6, bui[1] - 0.7).Q(tp[0], tp[1] - 0.6, bin[0], bin[1] - 0.8).Z().d, sk.s, 0.4);
        } else if (g.ooglid === 'overhangend') {
          V.vlak('gezicht', pad(H).M(x - sg * w * 0.2, plooiY - 0.2).Q(x + sg * w * 0.6, plooiY - 0.3, bui[0] + sg * 1.2, bui[1] + 0.1).Q(x + sg * w * 0.5, tp[1] + 0.2, x - sg * w * 0.2, plooiY - 0.2).Z().d, sk.b, 0.95);
          V.lijn('gezicht', pad(H).M(x - sg * w * 0.1, plooiY + 0.3).Q(x + sg * w * 0.6, plooiY + 0.6, bui[0] + sg * 1.1, bui[1] + 0.1).d, sk.d, laag ? 0.9 : 0.7, 0.7);
        }
        // licht op het lid onder de wenkbrauwboog
        if (mid) V.vlak('gezicht', ellips(...H(x - sg * 0.6, tp[1] - 2.6), 2.4, 0.8), sk.h, 0.35);
        // onderlid: dunne lijn, buitenste twee derde; bij leeftijd en blij iets sterker
        if (mid || stm.onder > 0.8) V.lijn('gezicht', pad(H).M(x - sg * w * 0.45, bp[1] - 0.25).Q(bp[0], bp[1] + 0.45, bui[0] - sg * 0.3, bui[1] + 0.35).d, sk.s, laag ? 0.9 : 0.65, ld >= 2 || stm.onder > 0.8 ? 0.8 : 0.5);
        if (laag && stm.onder > 1) V.lijn('gezicht', pad(H).M(x - sg * w * 0.6, bp[1] + 0.6).Q(bp[0], bp[1] + 1.4, bui[0], bui[1] + 0.8).d, sk.s, 1, 0.7);
      } else {
        // dichtgeknepen (pijn) of geknipperd: een gebogen lijn met kraaienpoten
        V.lijn('gezicht', pad(H).M(...bin).Q(x, y + 1.4, ...bui).d, sk.wimper, laag ? 1.4 : 1.1, 0.95);
        V.lijn('gezicht', pad(H).M(bin[0] + sg * 0.4, bin[1] - 1.6).Q(x, y - 1.2, bui[0], bui[1] - 1.4).d, sk.d, laag ? 1.1 : 0.8, 0.7);
        if (mid) V.lijn('gezicht', pad(H).M(bui[0] + sg * 0.8, bui[1] - 0.6).L(bui[0] + sg * 2.2, bui[1] - 1.4).M(bui[0] + sg * 0.9, bui[1] + 0.5).L(bui[0] + sg * 2.3, bui[1] + 1.1).d, sk.d, 0.6, 0.6);
      }
      if (traan && sg < 0) {
        const ink = mix(mix(sk.b, '#000000', 0.55), '#1d2a3c', 0.55), tx = bui[0] + sg * 0.6, ty = bp[1] + 2.4;
        V.vlak('gezicht', pad(H).M(tx, ty - 1.5).Q(tx + 1.2, ty + 0.2, tx, ty + 1).Q(tx - 1.2, ty + 0.2, tx, ty - 1.5).Z().d, ink, 0.85);
      }
    }
    // kraaienpootjes bij lachen (vanaf de dertig)
    if (stm.wang && ld >= 1 && mid) for (const sg of [-1, 1]) { const x0 = G.ex + sg * (G.oa + 4.4); V.lijn('gezicht', pad(H).M(x0, G.oy - 0.4).L(x0 + sg * 1.5, G.oy - 1.2).M(x0, G.oy + 0.9).L(x0 + sg * 1.6, G.oy + 1.3).d, sk.s, 0.6, 0.65); }
    // zweetdruppel bij gespannen (niet op de kleinste maat)
    if (stm.zweet && lg >= 1) {
      const zx = -G.B + 2.4, zy = -9;
      V.zet('gezicht', { t: 'v', d: pad(H).M(zx, zy - 3).Q(zx + 1.8, zy, zx + 1.4, zy + 1.4).Q(zx, zy + 2.6, zx - 1.4, zy + 1.4).Q(zx - 1.8, zy, zx, zy - 3).Z().d,
        k: tonenVlak('#cfe6f5'), sx: 0.6, sy: 0.4, hx: 0.4, hy: 0.3, rw: 0.3, lw: 1, gl: false, in: [F(ellips(...H(zx - 0.5, zy + 0.4), 0.4, 0.7), '#ffffff', 0.9)] });
    }
  }

  /* ---------------------------------------------------------------- wenkbrauwen ---- */
  // Taps vlak: kop binnen laag en stomp, de boog op 60 tot 66%, staart dun. Kleur uit de natuurlijke haarkleur, bij blond donkerder.
  const BOOG = { recht: 0.5, boog: 1.8, hoekig: 1.7, rond: 2.2, borstelig: 0.8, getekend: 2.5 };
  function wenkbrauwen(V, H, G, g, sk, stm, lg, spec, litteken) {
    const laag = lg === 0, mid = lg >= 1, vg = laag ? 1.3 : 1;
    const hk = spec.haar.natuur, hL = L._hulp.L_van(hk.b);
    const grijs = hk.id === 'grijs' || hk.id === 'wit';
    const bc = grijs ? mix(hk.b, '#4a4540', 0.45) : hL > 0.62 ? mix(hk.b, '#3a2a20', 0.5) : hL < 0.3 ? mix(hk.b, sk.b, 0.06) : mix(hk.b, '#1c140e', 0.25);
    const wv = g.wenkbrauw, bwS = G.bw * (laag ? 1.4 : 1), boog = BOOG[wv];
    for (const sg of [-1, 1]) {
      const x = G.ex + sg * G.oa, y = G.by - (sg > 0 ? 0.5 : 0);
      const ib = stm.bi * vg * 0.9, ob = stm.bo * vg * 0.9, sm = (stm.samen || 0) * vg;
      const xi = x - sg * (3.9 + sm * 0.8), xo = x + sg * (5.4 + (wv === 'getekend' ? 0.6 : 0)), yi = y + 0.5 - ib, yo = y + 1.1 - ob;
      const tpx = wv === 'hoekig' ? 0.66 : 0.6;
      // bij opgetrokken binnenkoppen (verdriet, angst) krult de kop omhoog: de boog verschuift naar binnen
      const bz = stm.bi > 2 ? 0.35 : 0;
      const m = [[xi, yi], [lerp(xi, xo, 0.3 - bz * 0.3), lerp(yi, yo, 0.3) - boog * 0.62 - bz], [lerp(xi, xo, tpx), lerp(yi, yo, tpx) - boog * (1 - bz * 0.6)], [xo, yo]];
      const dk = [bwS * 0.95, bwS, bwS * 0.8, bwS * 0.26];
      const scherp = wv === 'hoekig' ? 1 : 0;
      const bov = m.map(([px, py], i) => [px, py - dk[i] * 0.55, i === 2 ? scherp : 0]);
      const ond = m.map(([px, py], i) => [px + (i === 3 ? sg * 0.3 : 0), py + dk[i] * 0.45]).reverse();
      const bd = glad(H2(H, bov.concat(ond)), true);
      V.vlak('gezicht', bd, bc, 0.94);
      if (mid && (wv === 'borstelig' || lg >= 2)) {
        let hs = '';
        for (let i = 0; i < (wv === 'borstelig' ? 7 : 5); i++) {
          const t = 0.08 + i * 0.13, a = m[Math.min(2, Math.floor(t * 3))];
          const px = lerp(xi, xo, t), py = lerp(yi, yo, t) - (a ? 0 : 0) - boog * Math.sin(Math.PI * t) * 0.8;
          hs += pad(H).M(px - sg * 0.3, py + dk[1] * 0.4).L(px + sg * 0.9, py - dk[1] * 0.6).d;
        }
        V.lijn('gezicht', hs, mix(bc, '#000000', 0.35), 0.45, 0.6);
      }
      // litteken door de wenkbrauw: een kale streep met het tweekleurrecept
      if (litteken && sg < 0) {
        const lc = sk.L > 55 ? mix(sk.b, '#f0c4b8', 0.5) : mix(sk.h, sk.b, 0.3), px = lerp(xi, xo, 0.62);
        V.lijn('gezicht', pad(H).M(px - 0.6, yi - 3.4).L(px + 0.4, yi + 2.6).d, lc, laag ? 1.4 : 1.1, 1);
        V.lijn('gezicht', pad(H).M(px + 0.2, yi - 3.2).L(px + 1.1, yi + 2.6).d, sk.d, 0.5, 0.6);
      }
    }
  }

  /* ---------------------------------------------------------------- neus ---- */
  // Geen lijnen over de neusrug: de vorm komt uit een schaduwvlak rechts, licht op de rug en de punt, vleugels en neusgaten.
  function neus(V, H, G, g, sk, stm, lg) {
    const laag = lg === 0, mid = lg >= 1, nx = G.nx, ny = G.ny, nb = G.nb * (stm.neus ? 1.12 : 1), t = g.neus;
    const top = G.oy - 1.2, brug = { smal: 0.9, recht: 1.2, lang: 1.1, haak: 1.4, breed: 1.8, stomp: 1.5 }[t];
    const punt = { smal: 1.3, recht: 1.7, lang: 1.6, haak: 1.9, breed: 2.5, stomp: 2.4 }[t];
    const hk = t === 'haak' ? 1 : 0;
    // schaduwvlak rechts langs de rug tot de vleugel; bij een haakneus met een bult halverwege
    const zij = pad(H).M(nx + brug * 0.4, top).Q(nx + brug + 0.6 + hk * 1.4, lerp(top, ny, 0.45), nx + punt + 0.4, ny - 2.4)
      .Q(nx + nb + 0.6, ny - 1.6, nx + nb, ny - 0.1).L(nx + punt * 0.4, ny - 0.8).Q(nx + brug * 0.3 + hk * 0.6, lerp(top, ny, 0.5), nx - 0.1, top + 0.5).Z().d;
    V.vlak('gezicht', zij, sk.s, laag ? 0.5 : 0.42);
    // licht op de rug (kort, alleen het onderste stuk) en de punt
    if (mid) V.vlak('gezicht', pad(H).M(nx - brug * 0.5, lerp(top, ny, 0.4) + hk * 0.6).Q(nx - brug * 0.7 + hk * 0.4, lerp(top, ny, 0.7), nx - punt * 0.5, ny - 3).Q(nx - 0.1, lerp(top, ny, 0.65), nx - brug * 0.5, lerp(top, ny, 0.4) + hk * 0.6).Z().d, sk.h, 0.5);
    if (!laag) V.vlak('gezicht', ellips(...H(nx - punt * 0.25, ny - 2.2), punt * 0.6, punt * 0.5), sk.h, 0.45);
    if (mid) V.vlak('gezicht', ellips(...H(nx - punt * 0.3, ny - 2.6), punt * 0.22, punt * 0.18), sk.gl, 0.4);
    if (hk && mid) V.vlak('gezicht', ellips(...H(nx - 0.1, lerp(top, ny, 0.42)), 0.8, 1.5), sk.h, 0.45);
    // onderkant: de bal van de punt, vleugels, neusgaten, en de slagschaduw naar rechtsonder
    const ond = t === 'stomp' ? 0.6 : t === 'haak' || t === 'lang' ? -0.4 : 0;
    const nbd = pad(H).M(nx - nb, ny - 2.4).Q(nx - nb - 0.9, ny + 0.4, nx - nb + 1.4, ny + 0.5).Q(nx - 0.9, ny + 0.1 + ond, nx, ny + 1 + ond * 0.5)
      .Q(nx + 0.9, ny + 0.1 + ond, nx + nb - 1.4, ny + 0.5).Q(nx + nb + 0.9, ny + 0.4, nx + nb, ny - 2.4).d;
    V.lijn('gezicht', nbd, sk.l, laag ? 1.15 : 0.85, laag ? 0.7 : 0.7);
    const gat = t === 'stomp' ? 1.5 : t === 'breed' ? 1.25 : t === 'haak' || t === 'lang' ? 0.75 : 1;
    V.vlak('gezicht', ellips(...H(nx - nb * 0.45, ny + 0.05), nb * 0.25 * gat, 0.55 * gat) + ellips(...H(nx + nb * 0.45, ny + 0.05), nb * 0.23 * gat, 0.5 * gat), sk.d, 0.7);
    if (!laag) V.vlak('gezicht', pad(H).M(nx - 0.4, ny + 1.1).Q(nx + nb * 0.6, ny + 3.2, nx + nb + 1.8, ny + 1).Q(nx + nb * 0.4, ny + 1.7, nx - 0.4, ny + 1.1).Z().d, sk.s, 0.45);
    if (mid) for (const sg of [-1, 1]) V.lijn('gezicht', pad(H).M(nx + sg * (nb - 0.5), ny - 3.4).Q(nx + sg * (nb + 0.7), ny - 2.1, nx + sg * (nb - 0.1), ny - 0.5).d, sg > 0 ? sk.d : sk.s, 0.7, 0.6);
    // gootje boven de lip
    if (mid) V.vlak('gezicht', pad(H).M(G.mx - 0.9, ny + 1.6).L(G.mx - 0.6, G.my - 2.2).L(G.mx + 0.7, G.my - 2.2).L(G.mx + 0.9, ny + 1.6).Z().d, sk.s, 0.2);
  }

  /* ---------------------------------------------------------------- mond ---- */
  // Mondlijn (bovenste binnenrand) en onderste binnenrand als kwadratische bogen door de hoeken; lippen erboven en eronder;
  // de opening met tanden ertussen. Lippen zonder omtrek; huideigen lip iets naar de huid gemengd, zodat hij een snor niet
  // overstemt. Make-up (l1 tot l7) houdt zijn eigen kleur.
  function mond(V, H, G, g, sk, stm, lg, vg, spec) {
    const mid = lg >= 1, hoog = lg >= 2, laag = lg === 0, mx = G.mx;
    const eigen = g.lip.id === 'l0';
    const snor = ['snor', 'potloodsnor', 'hoefijzer', 'sik', 'kortebaard', 'volle-baard', 'lange-baard'].includes(spec.haar.baard);
    const lipC = eigen ? mix(g.lip.c, sk.b, snor ? 0.5 : 0.3) : g.lip.c;
    const lipF = G.lip * (stm.dun || 1) * (snor && eigen ? 0.85 : 1);
    const mw = G.mw * stm.breed * (laag ? 1.12 : 1);
    const hl = stm.hoek[0] * vg, hr = stm.hoek[1] * vg + (g.mond === 'scheef' ? 0.9 : 0);
    const my = G.my, open = stm.open * vg, lach = Math.max(0, (hl + hr) / 2);
    const Lh = [mx - mw, my - hl], Rh = [mx + mw, my - hr];
    const boog = (midY) => { const c = 2 * midY - (Lh[1] + Rh[1]) / 2; return (t) => [(1 - t) * (1 - t) * Lh[0] + 2 * (1 - t) * t * mx + t * t * Rh[0], (1 - t) * (1 - t) * Lh[1] + 2 * (1 - t) * t * c + t * t * Rh[1]]; };
    const B = boog(my), D = boog(my + open * 1.55);
    const TS = laag ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.12, 0.3, 0.42, 0.5, 0.58, 0.7, 0.88, 1];   // klein: minder punten
    const rondje = (t) => Math.pow(Math.sin(Math.PI * t), 0.75);
    const dikB = 1.9 * lipF * (1 - Math.min(0.35, lach * 0.1));
    const boven = TS.map((t) => { const [x, y] = B(t); const dip = Math.abs(t - 0.5) < 0.01 ? 0.5 * lipF : 0; return [x, y - dikB * rondje(t) + dip]; });
    const onderB = TS.map((t) => { const [x, y] = D(t); return [x + (t - 0.5) * -0.6, y + 2.4 * lipF * Math.pow(Math.sin(Math.PI * t), 0.9)]; });
    const lijnB = TS.map(B), lijnD = TS.map(D);
    const HP = (pts) => pts.map(([x, y]) => H(x, y));
    const bovenD = glad(HP(boven), false) + 'L' + L._hulp.pt(H(...Rh)) + glad(HP(lijnB.slice().reverse()), false).replace(/^M/, 'L') + 'Z';
    const onderD = glad(HP(lijnD), false) + glad(HP(onderB.slice().reverse()), false).replace(/^M/, 'L') + 'Z';
    const ot = tonenVlak(lipC);
    // schaduw onder de onderlip (de mond ligt altijd boven een baard en zweeft niet)
    V.vlak('mond', ellips(...H(mx + 0.6, D(0.5)[1] + 2.4 * lipF + 1.5), 3.2, 1), sk.d, 0.35);
    V.zet('mond', { t: 'v', d: onderD, k: ot, sx: 1, sy: 0.8, hx: 0.3, hy: 0.4, rw: 0, lw: 0, gl: false,
      in: [F(ellips(...H(mx - 1.3, D(0.45)[1] + 1.2 * lipF), Math.min(2, mw * 0.35), 0.5), '#ffffff', eigen ? 0.18 : 0.3)] });
    if (open > 0.25) {
      const tand = mix('#f4efe8', sk.b, 0.08), tin = [];
      const th = Math.min(open * 1.55 * 0.55, 1.9);
      const bandOnder = (f, h) => glad(HP(TS.map(f)), false) + glad(HP(TS.map((t) => { const [x, y] = f(t); return [x, y + h * rondje(t) + h * 0.3]; }).reverse()), false).replace(/^M/, 'L') + 'Z';
      if (stm.tanden === 2) {
        tin.push(F(glad(HP(lijnB), false) + glad(HP(lijnD.slice().reverse()), false).replace(/^M/, 'L') + 'Z', tand));
        tin.push(S(glad(HP(TS.map((t) => { const a = B(t), b = D(t); return [a[0], (a[1] + b[1]) / 2]; })), false), mix(tand, '#4a2a2a', 0.55), laag ? 0.6 : 0.45, 0.85));
        if (mid) { let s = ''; for (let i = 1; i < 6; i++) { const a = B(i / 6), b = D(i / 6); s += pad(H).M(a[0], a[1]).L(b[0], b[1]).d; } tin.push(S(s, mix(tand, '#4a2a2a', 0.35), 0.3, 0.6)); }
      } else {
        if (stm.tanden === 1 || stm.tanden === 3) tin.push(F(bandOnder(B, th), tand));
        if (stm.tanden === 3) tin.push(F(glad(HP(TS.map(D)), false) + glad(HP(TS.map((t) => { const [x, y] = D(t); return [x, y - th * 0.8 * rondje(t) - 0.3]; }).reverse()), false).replace(/^M/, 'L') + 'Z', mix(tand, sk.s, 0.12)));
        if (open > 1.5) tin.push(F(ellips(...H(mx + 0.3, D(0.5)[1] - 0.2), mw * 0.42, open * 0.3), '#a2464a', 0.75));
      }
      if (stm.tanden && spec.kenmerken.some((x) => x.soort === 'gouden-tand')) {
        const a = B(0.36), b = B(0.46);
        tin.push(F(pad(H).M(a[0], a[1] - 0.5).L(b[0], b[1] - 0.5).L(b[0], b[1] + th + 0.3).L(a[0], a[1] + th + 0.3).Z().d, '#d4ad4a'), F(ellips(...H(a[0] + 0.4, a[1] + 0.5), 0.3, 0.5), '#fff4c8', 0.8));
      }
      const binnenD = glad(HP(lijnB), false) + glad(HP(lijnD.slice().reverse()), false).replace(/^M/, 'L') + 'Z';
      V.zet('mond', { t: 'v', d: binnenD, k: { b: '#3a1418', h: '#3a1418', s: '#2a0c10', r: '#3a1418', l: mix(sk.lijn, '#1c0c0c', 0.3) }, sx: 0.5, sy: 0.6, hx: 0, hy: 0, rw: 0, lw: 0.9, gl: false, in: tin });
    }
    // bovenlip ligt in de schaduw (licht van boven), dan de mondlijn
    V.zet('mond', { t: 'v', d: bovenD, k: tonenVlak(mix(lipC, sk.s, 0.32)), sx: 0.7, sy: 0.3, hx: 0, hy: 0, rw: 0, lw: 0, gl: false });
    if (open <= 0.25) V.lijn('mond', glad(HP([[Lh[0] - 0.4, Lh[1] + 0.1]].concat(lijnB.slice(1, -1), [[Rh[0] + 0.4, Rh[1] + 0.1]])), false), mix(sk.lijn, lipC, 0.15), laag ? 1.15 : 0.8, 0.92);
    if (mid) V.lijn('mond', pad(H).M(Lh[0] - 0.2, Lh[1] - 1).Q(Lh[0] - 1.1, Lh[1] - 0.2, Lh[0] - 0.5, Lh[1] + 0.6).M(Rh[0] + 0.2, Rh[1] - 1).Q(Rh[0] + 1.1, Rh[1] - 0.2, Rh[0] + 0.5, Rh[1] + 0.6).d, sk.s, 0.7, 0.4 + lach * 0.1);
    if (hoog && eigen) V.lijn('mond', glad(HP(boven.slice(1, -1)), false), sk.h, 0.5, 0.35);   // lichte rand van de bovenlip
  }

  /* ---------------------------------------------------------------- kenmerken ---- */
  // Op de huid zelf (in het knippad van het gezicht): sproeten, moedervlek, littekens, pigmentvlekken. Kleuren uit de eigen tint.
  function huidKenmerken(inn, H, G, g, sk, km, lg) {
    const laag = lg === 0;
    for (const k of km) {
      if (k.soort === 'sproeten') {
        const n = laag ? 6 : k.mate === 'veel' ? 30 : 16, r = laag ? 0.8 : 0.42;
        let dd = '';
        for (let i = 0; i < n; i++) {
          const sg = i % 2 ? 1 : -1, t = Math.floor(i / 2) / (n / 2);
          const x = G.ex + sg * (1.6 + t * 9.6 + ruis(i, 3) * 1.4), y = G.oy + 3.6 + Math.sin(t * 3.1) * 1.8 + ruis(i, 7) * 2.4 - (t < 0.2 ? 1.4 : 0);
          dd += ellips(x, y, r * (0.7 + ruis(i, 5) * 0.6), r * (0.7 + ruis(i, 5) * 0.6), H);
        }
        inn.push(F(dd, mix(sk.s, sk.d, 0.5), laag ? 0.55 : 0.7));
      } else if (k.soort === 'moedervlek') {
        const pl = { wang: [G.ex + 8.6, G.oy + 9], mondhoek: [G.mx + G.mw + 2, G.my - 1.6], kin: [G.mx - 2.5, G.kinY - 4] }[k.plek];
        inn.push(F(ellips(pl[0], pl[1], laag ? 1 : 0.8, laag ? 1 : 0.75, H), sk.d, 0.95));
        if (!laag) inn.push(F(ellips(pl[0] - 0.25, pl[1] - 0.25, 0.25, 0.2, H), sk.h, 0.4));
      } else if (k.soort === 'litteken' && k.plek !== 'wenkbrauw' && k.plek !== 'hand') {
        const lc = sk.L > 55 ? mix(sk.b, '#f0c4b8', 0.5) : mix(sk.h, sk.b, 0.3);
        const lp = { wang: [[G.ex + 11, G.oy + 2], [G.ex + 7.4, G.oy + 11]], neusbrug: [[G.nx - 3, G.oy + 1], [G.nx + 3, G.oy + 3.4]],
          lip: [[G.mx + 2, G.my - 3.4], [G.mx + 3, G.my + 2.4]], kin: [[G.mx - 3, G.kinY - 5], [G.mx + 2, G.kinY - 3]] }[k.plek];
        inn.push(S(pad(H).M(...lp[0]).L(...lp[1]).d, lc, laag ? 1.8 : 1.4, 0.95));
        inn.push(S(pad(H).M(lp[0][0] + 0.7, lp[0][1] + 0.3).L(lp[1][0] + 0.7, lp[1][1] + 0.3).d, sk.d, 0.6, 0.6));
        if (!laag) { let st = ''; for (let i = 1; i < 4; i++) { const p = [lerp(lp[0][0], lp[1][0], i / 4), lerp(lp[0][1], lp[1][1], i / 4)]; st += pad(H).M(p[0] - 0.9, p[1] - 0.2).L(p[0] + 0.9, p[1] + 0.2).d; } inn.push(S(st, lc, 0.5, 0.7)); }
      } else if (k.soort === 'pigment' && k.patroon === 'gezicht') {
        // vitiligo: lichtere vlekken met een zachte rand rond oog en mond (geen vaste vorm per persoon)
        const lc = mix(sk.b, '#f6e4d6', sk.L > 55 ? 0.4 : 0.62);
        const vlek = (cx, cy, r, z) => { const pts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (0.7 + ruis(i, z) * 0.55); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]); } return glad(H2(H, pts), true); };
        const d = vlek(G.ex - G.oa - 0.5, G.oy + 0.5, 5.2, 4) + vlek(G.mx + 2.4, G.my + 1.4, 4, 8) + vlek(G.ex + 4, -15, 4.4, 13);
        inn.push(F(d, lc, 0.85));
      }
    }
  }
  // Boven op het gezicht: piercings in neus, wenkbrauw en lip, en de bril.
  function gezichtKenmerken(V, H, G, g, sk, stm, lg, km) {
    const laag = lg === 0, mid = lg >= 1;
    for (const k of km) {
      if (k.soort === 'piercing') {
        const mt = tonenVlak(k.metaal.c), r = laag ? 0.7 : 0.5;
        const kn = (x, y) => { V.vlak('gezicht', ellips(...H(x, y), r, r), mt.b, 1); if (mid) V.vlak('gezicht', ellips(...H(x - r * 0.3, y - r * 0.3), r * 0.4, r * 0.4), mt.h, 0.9); };
        if (k.plek === 'neus-stud') kn(G.nx - G.nb + 0.6, G.ny - 1.6);
        else if (k.plek === 'neus-ring') V.lijn('gezicht', pad(H).M(G.nx - G.nb + 0.4, G.ny - 1.2).Q(G.nx - G.nb - 1.4, G.ny + 0.4, G.nx - G.nb + 0.2, G.ny + 1.2).d, mt.b, laag ? 0.9 : 0.6, 1);
        else if (k.plek === 'septum') V.lijn('gezicht', pad(H).M(G.nx - 1.1, G.ny + 0.9).Q(G.nx, G.ny + 2.6, G.nx + 1.1, G.ny + 0.9).d, mt.b, laag ? 0.9 : 0.65, 1);
        else if (k.plek === 'wenkbrauw') { kn(G.ex + G.oa + 3.6, G.by - 1.6); kn(G.ex + G.oa + 4.2, G.by + 1.4); }
        else if (k.plek === 'lip') V.lijn('mond', pad(H).M(G.mx + 2.2, G.my + 1.2).Q(G.mx + 2.8, G.my + 3.6 * G.lip, G.mx + 1.4, G.my + 3.2 * G.lip).d, mt.b, laag ? 0.9 : 0.65, 1);
      } else if (k.soort === 'bril') {
        const dik = k.vorm === 'dik', rond = k.vorm === 'rond';
        const kl = rond ? '#b08a3e' : dik ? '#1d1a1c' : '#2e2c30', w = dik ? 1.7 : rond ? 0.75 : 1.05;
        const rx = rond ? 4.6 : 5.3, ry = rond ? 4.4 : dik ? 3.9 : 3.5;
        let rand = '', glas = '', glim = '';
        for (const sg of [-1, 1]) {
          const cx = G.ex + sg * G.oa, cy = G.oy + 0.4;
          const d = rond ? ellips(cx, cy, rx, ry, H) : glad(H2(H, [[cx - rx, cy - ry, 1], [cx + rx, cy - ry, 1], [cx + rx - 0.4, cy + ry * 0.6], [cx + rx * 0.4, cy + ry], [cx - rx * 0.6, cy + ry], [cx - rx, cy + ry * 0.4]]), true, 0.7);
          rand += d; glas += d;
          glim += pad(H).M(cx - rx * 0.55, cy + ry * 0.2).L(cx - rx * 0.1, cy - ry * 0.55).d;
          // poot naar het oor
          rand += pad(H).M(cx + sg * rx, cy - ry * 0.5).L(sg * (G.B - 0.2), cy - ry * 0.4).d;
        }
        rand += pad(H).M(G.ex - G.oa + rx, G.oy - 0.4).Q(G.nx, G.oy - 1.8, G.ex + G.oa - rx, G.oy - 0.4).d;
        V.vlak('bril', glas, '#cfe3ef', 0.1);
        V.lijn('bril', rand, kl, w, 1);
        if (mid) { V.lijn('bril', glim, '#ffffff', 0.6, 0.45); V.lijn('bril', L.verschuif(rand, -0.25, -0.3), mix(kl, '#ffffff', 0.45), w * 0.35, 0.5); }
      }
    }
  }

  /* ================================================================ profiel en achterhoofd ==== */
  // Opzij kijkt de persoon naar rechts: +x is naar voren (neus), −x naar het achterhoofd. Zelfde lokale eenheden en k.H.
  // Vorm volgt de keuzes: neus (rug, punt, haak, stomp), kaak en kin, lippen, oogvorm, oren, leeftijd en stemming.
  function hoofdZij(V, k, spec, T, stm) {
    const i0 = V.items.length;
    const g = spec.gezicht, H = k.H, sk = T.huid, lg = V.lodG, mid = lg >= 1, laag = lg === 0, ld = spec.lijf.leeftijd;
    const HP = (pts) => pts.map(([x, y, c]) => { const q = H(x, y); if (c) q.push(1); return q; });
    const gl = (pts, dicht, t) => glad(HP(pts), dicht, t);
    const lang = g.vorm === 'lang' ? 1.4 : 0, kinY = 24.6 + lang + (g.kin === 'spits' ? 0.8 : 0);
    const nl = { recht: 0, breed: 0.3, smal: 0.1, haak: 1.4, stomp: -1.2, lang: 1.8 }[g.neus];
    const ny = 7.6 + (g.neus === 'lang' ? 1.6 : g.neus === 'stomp' ? -1 : 0);
    const kin = { rond: 0, spits: 1, gespleten: 0.4 }[g.kin], kaak = { smal: -1.2, gewoon: 0, breed: 1.4 }[g.kaak];
    const lip = { dun: 0.7, gewoon: 1, vol: 1.35 }[g.lippen] - (ld >= 2 ? 0.12 : 0);
    const open = stm.open * (laag ? 1.3 : 1), hoek = (stm.hoek[0] + stm.hoek[1]) / 2;
    const my = ny + 5.2;
    // silhouet: voorhoofd, wenkbrauwboog, neusrug (met bult bij haak), punt, onderkant, lippen, kin, kaak naar het oor, achterhoofd
    const brug = g.neus === 'haak' ? [[17.4 + nl * 0.4, 1.6], [18.8 + nl * 0.6, 4]] : [[16.6 + nl * 0.2, 1.8], [18 + nl * 0.5, 4.4]];
    const punt = g.neus === 'stomp' ? [[19.4, ny - 1.6], [19.2, ny - 0.2], [17.6, ny + 0.6, 1]] : [[19.6 + nl * 0.7, ny - 1.2], [19.4 + nl * 0.8, ny + 0.2], [17.4, ny + 0.9, 1]];
    const kop = [[-4, -26], [8, -23.6], [14, -14.6], [15.2, -6.8], [14.6, -3.6, 1], [15.6, -1.2]].concat(brug, punt, [
      [16.6, my - 1.4], [17 + lip * 0.4, my - 0.5], [16.6, my + open * 0.6, 1], [16.6 + lip * 0.4, my + 1.2 + open * 0.9], [16, my + 2.6 + open],
      [15.2, my + 4.4 + open * 0.7], [15.6 + kin * 0.6, kinY - 3.4], [13.6 + kin * 0.4, kinY + 0.4], [8, kinY + 1.2 + (ld >= 3 ? 1 : 0)], [1.4 + kaak, kinY - 1.8 + kaak * 0.3],
      [-6, 16], [-14, 10], [-19.4, 2], [-20.6, -8], [-17.6, -18.4]]);
    const inn = [];
    inn.push(F(ellips(...H(8.4, -14.6), 6.4, 5), sk.h, 0.42), F(ellips(...H(10.4, 5.4), 4.6, 4), sk.s, 0.28), F(ellips(...H(12.4, -1.6), 3, 2.2), sk.s, 0.35));
    inn.push(F(gl([[1.4 + kaak, kinY - 2], [8, kinY + 1], [13.6, kinY + 0.4], [10, kinY - 4], [3, kinY - 6]], true), sk.d, 0.32));
    if (ld >= 1) inn.push(S(gl([[15.4, ny + 1.2], [13.6, my + 0.6], [14, my + 3.4]]), sk.s, laag ? 1.2 : 0.9, ld >= 2 ? 0.55 : 0.35));
    if (ld >= 3) inn.push(F(gl([[4, kinY - 6], [10, kinY - 3], [8, kinY + 0.6], [2, kinY - 2]], true), sk.s, 0.35));
    if (mid) inn.push(F(ellips(...H(17.6 + nl * 0.5, 3.4), 0.6, 1.6), sk.gl, 0.35));
    if (g.makeup.blos !== 'uit' || stm.wang) inn.push(F(ellips(...H(9.6, 4), 3.6, 2.4), sk.blos, sk.L > 55 ? 0.22 : 0.16));
    if (g.kin === 'gespleten' && mid) inn.push(S(gl([[15.8, kinY - 2.4], [15, kinY - 1.2]]), sk.s, 0.7, 0.7));
    const vh = V.vorm('hoofd', gl(kop, true, 0.85), sk, { sx: 3.6, sy: 1.2, hx: 1.4, hy: 1, rw: sk.L <= 42 ? 1.8 : 1.3, lod: lg, in: inn });
    // oor (op de schedel, iets achter het midden)
    const os = { klein: 0.78, gewoon: 0.88, groot: 1.04, afstaand: 0.92 }[g.oren];
    const oor = [[-4.4, -5 * os], [-7.8 * os - 2, -6.4 * os], [-10.4 * os - 1.6, -2], [-10 * os - 1.6, 4 * os], [-7.6 * os - 1.4, 8.4 * os], [-4.6, 7.6 * os], [-3.6, 1]];
    V.vorm('oren', gl(oor, true), sk, { sx: 1.2, sy: 0.6, hx: 0.5, hy: 0.4, rw: 0, lod: lg, deel: 'oren',
      in: [S(gl([[-5.6, -4 * os], [-8.6 * os - 1.4, -4.4 * os], [-9 * os - 1.2, 2], [-6.6 * os - 1.2, 6 * os]]), sk.d, laag ? 1.1 : 0.85, 0.7), F(ellips(...H(-6.4, 0.6), 1.6 * os, 2.6 * os), sk.d, 0.45)] });
    // oog: bovenlid, iris naar voren, lichtpuntje; wenkbrauw met richting
    const oh = { amandel: 1, rond: 1.3, smal: 0.7, hangend: 0.95, opgetrokken: 0.9 }[g.ogenVorm] * stm.lid * (ld >= 3 ? 0.9 : 1);
    const ox = 11.6, oy = -1.6;
    if (stm.lid > 0.3) {
      V.zet('gezicht', { t: 'v', d: pad(H).M(ox - 1.4, oy).Q(ox + 1.2, oy - 2 * oh, ox + 3, oy - 0.2).Q(ox + 1.2, oy + 1.2 * oh, ox - 1.4, oy).Z().d,
        k: { b: sk.oogwit, h: sk.oogwit, s: mix(sk.oogwit, sk.s, 0.4), r: sk.oogwit, l: sk.wimper }, sx: 0.8, sy: 0.5, hx: 0, hy: 0, rw: 0, lw: 0, gl: false,
        in: [F(ellips(...H(ox + 1.6, oy - 0.1), 1.05, 1.25 * Math.min(1.1, oh)), g.oog.c), F(ellips(...H(ox + 1.9, oy - 0.1), 0.45, 0.6), '#0c0a0c'), F(ellips(...H(ox + 1.4, oy - 0.6), 0.28, 0.28), '#ffffff', mid ? 0.9 : 0.6)] });
      V.vlak('gezicht', pad(H).M(ox - 1.6, oy - 0.2).Q(ox + 1.2, oy - 2.3 * oh, ox + 3.3, oy - 0.3).L(ox + 3.4, oy - 1).Q(ox + 1, oy - 3 * oh, ox - 1.4, oy - 0.9).Z().d, g.makeup.liner ? '#150c0e' : sk.wimper, 0.95);
      if (g.ooglid === 'dubbel' && mid) V.lijn('gezicht', pad(H).M(ox - 1, oy - 2.2 * oh).Q(ox + 1.2, oy - 3.4 * oh, ox + 2.6, oy - 1.8).d, sk.d, 0.6, 0.6);
      if (g.makeup.oogschaduw) V.vlak('gezicht', pad(H).M(ox - 1.6, oy - 0.8).Q(ox + 1, oy - 4.2, ox + 3.4, oy - 1.4).Q(ox + 1, oy - 2.6, ox - 1.6, oy - 0.8).Z().d, g.makeup.oogschaduw.c, 0.55);
    } else V.lijn('gezicht', pad(H).M(ox - 1.4, oy - 0.4).Q(ox + 1, oy + 0.8, ox + 3, oy - 0.2).d, sk.wimper, 1, 0.95);
    const hk = spec.haar.natuur, hL = L._hulp.L_van(hk.b);
    const bc = hL > 0.62 ? mix(hk.b, '#3a2a20', 0.5) : hL < 0.3 ? mix(hk.b, sk.b, 0.06) : mix(hk.b, '#1c140e', 0.25);
    const bw = { dun: 1.4, gewoon: 2, dik: 2.8 }[g.brauwDikte] * (laag ? 1.4 : 1);
    const bi = stm.bi * 0.8, bo = stm.bo * 0.8;
    V.vlak('gezicht', gl([[8.4, -7.4 - bo], [11.4, -9 - (bi + bo) / 2], [15, -8.2 - bi], [14.8, -8.2 - bi + bw * 0.8], [11.4, -9 - (bi + bo) / 2 + bw], [8.6, -7.4 - bo + bw * 0.5]], true), bc, 0.94);
    // neusvleugel en neusgat
    V.lijn('gezicht', pad(H).M(15.6, ny - 2.4).Q(14.2, ny - 0.6, 15.8, ny + 0.6).d, sk.s, laag ? 1 : 0.8, 0.7);
    V.vlak('gezicht', ellips(...H(16.8, ny + 0.3), 0.9, 0.45), sk.d, 0.6);
    // mond: lippen in profiel, mondhoek met de stemming
    const lipC = g.lip.id === 'l0' ? mix(g.lip.c, sk.b, 0.3) : g.lip.c;
    V.vlak('mond', gl([[13.8, my - 0.6], [16.4, my - 1.6], [17 + lip * 0.4, my - 0.4], [16.6, my + 0.2]], true), mix(lipC, sk.s, 0.3), 0.95);
    V.vlak('mond', gl([[14, my + 0.6 + open], [16.6, my + 0.4 + open * 0.6], [16.6 + lip * 0.4, my + 1.4 + open * 0.9], [15.8, my + 2.4 + open]], true), lipC, 0.95);
    if (open > 0.3) V.vlak('mond', gl([[13.6, my - 0.2], [16.6, my], [16.6, my + open * 0.6], [13.6, my + open * 0.5]], true), '#3a1418', 0.95);
    V.lijn('mond', pad(H).M(13.2, my + 0.1 - hoek * 0.5).Q(14.6, my + 0.1, 16.6, my).d, mix(sk.lijn, lipC, 0.2), laag ? 1 : 0.8, 0.9);
    for (const km of spec.kenmerken) {
      if (km.soort === 'bril') V.lijn('bril', pad(H).M(ox - 1, oy - 2.6).L(ox + 3.6, oy - 2.6).L(ox + 3.6, oy + 2).L(ox - 1, oy + 2).Z().M(ox - 1, oy - 1.4).L(-6, -2).d, km.vorm === 'rond' ? '#b08a3e' : '#2a272a', km.vorm === 'dik' ? 1.5 : 0.9, 1);
      if (km.soort === 'piercing' && (km.plek === 'oorlel' || km.plek === 'beide-oren')) V.zet('oren', F(ellips(...H(-6.4, 8.2 * os), 0.7, 0.7), km.metaal.c), 'oren');
      if (km.soort === 'sproeten' && mid) { let d = ''; for (let i = 0; i < 10; i++) d += ellips(...H(9 + ruis(i, 3) * 6, 1 + ruis(i, 5) * 4), 0.35, 0.35); V.vlak('gezicht', d, mix(sk.s, sk.d, 0.5), 0.6); }
    }
    fijn(V, i0);
    return { zij: true, B: 16, kinY, my, ny, huidIn: vh.in, ld };
  }
  function hoofdAchter(V, k, spec, T, stm) {
    const H = k.H, sk = T.huid, lg = V.lodG, B = k.B * 1.04;
    const HP = (pts) => pts.map(([x, y, c]) => { const q = H(x, y); if (c) q.push(1); return q; });
    const gl = (pts, dicht, t) => glad(HP(pts), dicht, t);
    const os = { klein: 0.78, gewoon: 0.88, groot: 1.04, afstaand: 0.92 }[spec.gezicht.oren], uit = spec.gezicht.oren === 'afstaand' ? 1.4 : 0;
    for (const sg of [-1, 1]) {
      const x = sg * (B - 0.8);
      V.vorm('oren', gl([[x, -5 * os], [x + sg * (3.2 + uit) * os, -6.4 * os], [x + sg * (4 + uit) * os, 1], [x + sg * (2.6 + uit) * os, 8 * os], [x, 7 * os]], true), sk,
        { sx: 1.2, sy: 0.6, hx: 0.5, hy: 0.4, rw: sg < 0 ? 0.8 : 0, lod: lg, deel: 'oren', in: [S(gl([[x + sg * 0.6, -3 * os], [x + sg * 2.6 * os, -4 * os], [x + sg * 2.8 * os, 4 * os]]), sk.d, 0.8, 0.55)] });
    }
    // schedel en nek van achteren: breedste punt boven de oren, smaller naar de nek
    const kop = [[-B, -6], [-B * 0.92, -19], [-B * 0.5, -25.4], [0, -26.4], [B * 0.5, -25.4], [B * 0.92, -19], [B, -6], [B * 0.86, 8], [B * 0.56, 18], [-B * 0.56, 18], [-B * 0.86, 8]];
    const inn = [F(ellips(...H(-B * 0.3, -18), B * 0.5, 6), sk.h, 0.3), F(ellips(...H(B * 0.5, 4), B * 0.4, 12), sk.s, 0.3)];
    const vh = V.vorm('hoofd', gl(kop, true, 0.9), sk, { sx: 3, sy: 1, hx: 1.2, hy: 0.8, rw: 1.4, lod: lg, in: inn });
    return { achter: true, B, huidIn: vh.in, ld: spec.lijf.leeftijd };
  }

  const uit = { STEMMING, stemming, geo, omtrek, hoofd, hoofdZij, hoofdAchter, fijn };
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.gezicht = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
