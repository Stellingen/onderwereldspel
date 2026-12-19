/* mg/teken/bajeswerk.js (M2-MG groep 5): het beeld van het bajeswerk, vier klusjes (logica in gedeeld/mg/bajeswerk.js).
 *
 *   bajes-was     De wasserij: grote machines met ronde deuren, een band met het volgende stuk kleding en twee manden
 *                 onderin (links Oranje, rechts Wit). Kies de mand; het stuk vliegt erin, goed groen, fout rood.
 *   bajes-keuken  De keuken: een stalen aanrecht, boven de pan met de pollepel. Dienbladen schuiven van rechts naar links;
 *                 schep op als het bord onder de lepel staat. Raak: een schep in het bord. Mis: naast het bord.
 *   bajes-werk    De werkplaats: een pers stampt, niet altijd even snel, letters in nummerborden. Druk op elke slag; de plaat
 *                 krijgt een scherpe letter (groen) of een scheve (rood). Onderin een stip per slag.
 *   bajes-boek    De bibliotheek: eerst liggen de boeken op de kar met hun vak (A tot H); onthoud ze. Dan per boek: in welk
 *                 vak hoort het? Drie vakken als grote knoppen.
 * Overal sta jij erbij (sprites van het raamwerk). De werkplaats van de bajes: grijze tegels, tl-buizen, een getralied raam
 * met de nacht erachter.
 *
 * Tekenen: per variant het toneel in lagen vooraf; per beeld alleen de strook waar iets beweegt, alles opnieuw bij een wissel.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.bajeswerk) return;
  const BW = w.OW.mg.bajeswerk;

  const B = 360, H = 640, KOP = 64, VLOER = 470;

  // Lagen plakken op het pixelraster van het doek: bron en doel op hele apparaatpixels, zodat de browser kopieert in plaats van
  // herbemonstert (sneller en scherper). ls = apparaatpixels per spel-eenheid van de laag.
  function plak(g, laag, ls, sx, sy, sb, sh, dx, dy) {
    const X = Math.round(sx * ls), Y = Math.round(sy * ls), W = Math.round(sb * ls), Hh = Math.round(sh * ls);
    if (W > 0 && Hh > 0) g.drawImage(laag, X, Y, W, Hh, Math.round(dx * ls) / ls, Math.round(dy * ls) / ls, W / ls, Hh / ls);
  }
  // een hele laag op 1 : 1 (de laag is round(640 × ls) hoog; naar 640 eenheden rekken zou elk beeld herbemonsteren)
  function heel(g, laag) {
    const ls = laag.width / B;
    g.drawImage(laag, 0, 0, laag.width, laag.height, 0, 0, B, laag.height / ls);
  }
  const SLAG = '#0A0F13';
  const STAAL = { l: '#B8C2C8', b: '#8C98A2', s: '#69747E', d: '#434D56' };
  const TEGEL = '#3A4448';
  const KLEUR = { rood: '#C8352E', blauw: '#2E5596', groen: '#2E7A4A', geel: '#D9B03A', paars: '#6A3A8A', oranje: '#E07A2A', bruin: '#7A4A2A' };
  const NAAM = { rood: 'rode', blauw: 'blauwe', groen: 'groene', geel: 'gele', paars: 'paarse', oranje: 'oranje', bruin: 'bruine' };

  let K = null;

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // Jij werkt naar rechts (de man kijkt opzij naar links: elk beeld gespiegeld), met het hele lijf, op de maat van het spel.
  //   bw-klaar  staan bij het werk, handen klaar, gewicht wisselt (lus)       was, boek
  //   bw-gooi   het stuk pakken, meezwaaien en in de mand gooien (300 ms, zo lang als het stuk vliegt)
  //   bw-schep  de pollepel: even op (aanloop), diep in het bord, terug met naveren (220 ms, zo lang als de lepel zakt)
  //   bw-pers   de hendel van de pers, vijf standen van hoog (0) tot diep doorgedrukt (4): volgt de stempel, en schiet bij
  //             een druk meteen naar beneden
  //   bw-lees   gebogen over de kar, de boeken bekijken                       bw-boek  een boek hoog in de kast zetten (560 ms)
  const BWB = { 'bw-klaar': [4, 2600, true], 'bw-gooi': [5, 300], 'bw-schep': [5, 260], 'bw-pers': [5, 400], 'bw-lees': [3, 2400, true], 'bw-boek': [6, 560] };
  let bewegingKlaar = false;
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    const reg = (naam, sleutels, cel) => P.beweging(naam, { kant: 'zij', n: BWB[naam][0], duur: BWB[naam][1], lus: !!BWB[naam][2], sleutels, cel: cel || { w: 0.8, h: 1.06, ax: 0.56 } });
    const KLAAR = { l: been(10, 14, 0), r: been(-10, 14, -4), al: arm(36, 70, 'los'), ar: arm(24, 76, 'los'), buig: 10, kop: 8 };
    reg('bw-klaar', [
      { t: 0, h: KLAAR },
      { t: 0.5, h: Object.assign({}, KLAAR, { l: been(8, 8, 0), r: been(-12, 20, -6), buig: 12, kop: 10, al: arm(40, 66, 'los') }), in: 'zacht' },
      { t: 1, h: KLAAR, in: 'zacht' }
    ]);
    reg('bw-gooi', [
      { t: 0, h: KLAAR },
      { t: 0.3, h: { l: been(24, 22, 0), r: been(-16, 16, -8), al: arm(112, 10, 'grijp'), ar: arm(96, 20, 'grijp'), buig: 8, kop: -4 }, in: 'aanzet' },
      { t: 0.65, h: { l: been(26, 40, 0), r: been(-20, 34, -10), al: arm(-8, 14, 'los'), ar: arm(-20, 20, 'los'), buig: 32, kop: 20 }, in: 'aanzet' },
      { t: 1, h: KLAAR, in: 'uitloop' }
    ], { w: 0.86, h: 1.06, ax: 0.58 });
    const HOUD = { l: been(16, 20, 0), r: been(-14, 18, -6), al: arm(76, 22, 'vuist'), ar: arm(66, 30, 'vuist'), buig: 12, kop: 10 };
    reg('bw-schep', [
      { t: 0, h: HOUD },
      { t: 0.2, h: Object.assign({}, HOUD, { al: arm(104, 18, 'vuist'), ar: arm(94, 26, 'vuist'), buig: 4, kop: 2 }), in: 'uitloop' },
      { t: 0.55, h: { l: been(26, 42, 0), r: been(-16, 38, -10), al: arm(30, 8, 'vuist'), ar: arm(22, 16, 'vuist'), buig: 32, kop: 22 }, in: 'aanzet' },
      { t: 1, h: HOUD, in: (u) => Man.tijd.veer(u, 6, 1.5) }
    ], { w: 0.9, h: 1.06, ax: 0.58 });
    reg('bw-pers', [
      { t: 0, h: { l: been(8, 8, 0), r: been(-14, 12, -6), al: arm(118, 26, 'vuist'), ar: arm(104, 34, 'vuist'), buig: -2, kop: -4 } },
      { t: 1, h: { l: been(30, 52, 0), r: been(-18, 50, -12), al: arm(60, 10, 'vuist'), ar: arm(48, 18, 'vuist'), buig: 30, kop: 14 }, in: 'aanUit' }
    ], { w: 0.86, h: 1.06, ax: 0.58 });
    const LEES = { l: been(16, 20, 0), r: been(-10, 16, -4), al: arm(40, 50, 'los'), ar: arm(-6, 20, 'vuist'), buig: 22, kop: 20 };
    reg('bw-lees', [
      { t: 0, h: LEES },
      { t: 0.5, h: Object.assign({}, LEES, { kop: 14, buig: 20, al: arm(46, 44, 'los') }), in: 'zacht' },
      { t: 1, h: LEES, in: 'zacht' }
    ]);
    reg('bw-boek', [
      { t: 0, h: KLAAR },
      { t: 0.2, h: { l: been(14, 30, 0), r: been(-12, 30, -8), al: arm(60, 60, 'houd'), ar: arm(20, 50, 'los'), buig: 14, kop: 6 }, in: 'uitloop' },
      { t: 0.55, h: { l: been(4, 2, -14), r: been(-8, 4, -22), al: arm(158, 14, 'houd'), ar: arm(30, 40, 'los'), buig: -6, kop: -16 }, in: 'aanzet' },
      { t: 1, h: KLAAR, in: 'uitloop' }
    ], { w: 0.8, h: 1.2, ax: 0.56 });
    bewegingKlaar = true;
  }
  const bwb = (rij, ms) => {
    const [n, duur, lus] = BWB[rij];
    const p = lus ? ((ms / duur) % 1 + 1) % 1 : Math.max(0, Math.min(1, ms / duur));
    return rij + ':' + Math.min(n - 1, Math.floor(p * (lus ? n : n - 0.001)));
  };
  const SPIEGEL = { spiegel: true };
  const jijIn = (tk, g, naam, x, y, h) => { if (tk.persoon) tk.persoon.teken(g, naam, x, y, h, SPIEGEL); };
  // klaar: na het laatste werk rechtop, van voren
  const afNaam = (st) => (st.fase === 'klaar' ? 'staan:0' : null);

  function rr(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath();
  }
  function blok(g, x, y, b, h, m, slag) {
    if (slag) { g.fillStyle = 'rgba(4,8,10,0.5)'; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = m.d; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = m.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = m.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = m.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h);
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn, font) {
    g.font = `${gewicht || 600} ${maat}px ${font || K.fTekst}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }
  const goed = s => s === 'raak' || s === 'precies';
  function pips(g, st) {
    const n = st.rondes, tussen = n > 9 ? 18 : 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - 5, y - 5, 12, 12);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : goed(u) ? K.geld : K.gezocht;
      g.fillRect(x - 6, y - 6, 12, 12);
    }
  }
  // de werkruimte van de bajes: tegels, tl-buizen en een getralied raam (gemeenschappelijk decor)
  function ruimte(g, kleurMuur) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, KOP, B, VLOER + 40 - KOP); g.clip();
    g.fillStyle = D.lin(g, 0, KOP, 0, VLOER, [[0, '#1A2226'], [1, kleurMuur || '#2E383C']]); g.fillRect(0, KOP, B, VLOER - KOP);
    for (let y = KOP + 150; y < VLOER; y += 22) for (let x = 0; x < B; x += 22) {
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, y, 22, 1); g.fillRect(x, y, 1, 22);
    }
    g.fillStyle = TEGEL; g.fillRect(0, KOP + 148, B, 3);
    // getralied raam met de nacht
    const rx = 266, ry = KOP + 22, rb = 70, rh = 56;
    g.save(); g.beginPath(); g.rect(rx, ry, rb, rh); g.clip();
    D.lucht(g, B, ry + rh, { zaad: 3, sterren: 12, maan: { x: rx + 50, y: ry + 18, r: 6 } });
    g.restore();
    g.fillStyle = STAAL.d; for (let i = 1; i < 5; i++) g.fillRect(rx + i * 14, ry, 3, rh);
    g.fillStyle = '#151A1E'; g.fillRect(rx - 4, ry - 4, rb + 8, 4); g.fillRect(rx - 4, ry + rh, rb + 8, 5);
    // tl-buizen
    for (const lx of [80, 200]) {
      g.fillStyle = '#2A3036'; g.fillRect(lx - 40, KOP + 18, 80, 6);
      g.fillStyle = '#EAF4F0'; g.fillRect(lx - 36, KOP + 24, 72, 3);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = D.lin(g, lx, KOP + 26, lx, VLOER, [[0, 'rgba(220,240,235,0.14)'], [1, 'rgba(220,240,235,0.01)']]);
      g.beginPath(); g.moveTo(lx - 36, KOP + 26); g.lineTo(lx + 36, KOP + 26); g.lineTo(lx + 110, VLOER); g.lineTo(lx - 110, VLOER); g.closePath(); g.fill();
      g.restore();
    }
    // vloer
    g.fillStyle = D.lin(g, 0, VLOER - 4, 0, VLOER + 40, [[0, '#2A3236'], [1, '#161B1E']]); g.fillRect(0, VLOER - 4, B, 44);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, VLOER - 4, B, 2);
    g.restore();
  }
  function kop(g, zin, onder) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    tekst(g, zin, B / 2, 47, 16, K.tekst, 700, 'center', K.fKop);
    g.fillStyle = K.bgDiep; g.fillRect(0, VLOER + 41, B, H - VLOER - 41);
    g.fillStyle = K.lijnSterk; g.fillRect(0, VLOER + 40, B, 1);
    if (onder) tekst(g, onder, B / 2, 626, 12, K.tekst2, 400);
  }
  function plakKop(g, tk) {
    const ls = tk.laag('kop').width / B;
    plak(g, tk.laag('kop'), ls, 0, 0, B, KOP, 0, 0);
  }
  function plakOnder(g, tk) {
    const ls = tk.laag('kop').width / B;
    plak(g, tk.laag('kop'), ls, 0, VLOER + 41, B, H - VLOER - 41, 0, VLOER + 41);
  }
  function strook(g, tk, x, y, b, h) {
    const ls = tk.laag('toneel').width / B;
    g.save(); g.beginPath(); g.rect(x, y, b, h); g.clip();
    plak(g, tk.laag('toneel'), ls, x - 1, y - 1, b + 2, h + 2, x - 1, y - 1);   // een eenheid ruimer: de rand van de clip blijft schoon
  }
  function tijdbalk(g, x, y, b, rest) {
    g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, b + 4, 10);
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, 6);
    if (rest != null) { g.fillStyle = rest > 0.25 ? K.messing : K.gezocht; g.fillRect(x, y, Math.round(b * rest), 6); }
  }

  // =================================================================================================== wasserij
  const WAS = {
    stuk: { x: 200, y: 268 }, band: 300,
    mand: [{ x: 18, y: 498, b: 156, h: 100 }, { x: 186, y: 498, b: 156, h: 100 }],
    jij: { x: 52, h: 170 }, VLIEG: 300
  };
  function kleding(g, stuk, x, y, s, draai) {
    const oranje = stuk.kleur === 'oranje';
    const C = oranje ? { b: '#E07A2A', s: '#B85A1A', l: '#F4A060', d: '#7A3A10' } : { b: '#E8E6DE', s: '#C4C0B4', l: '#FFFFFF', d: '#8A867C' };
    g.save(); g.translate(x, y); g.rotate((draai || 0) * Math.PI / 180); g.scale(s, s);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-34, 30, 72, 6);
    g.fillStyle = C.b; g.strokeStyle = C.d; g.lineWidth = 2;
    g.beginPath();
    if (stuk.vorm === 'shirt' || stuk.vorm === 'overall') {
      g.moveTo(-14, -30); g.lineTo(14, -30); g.lineTo(36, -18); g.lineTo(28, -4); g.lineTo(18, -10); g.lineTo(18, stuk.vorm === 'overall' ? 34 : 26);
      g.lineTo(-18, stuk.vorm === 'overall' ? 34 : 26); g.lineTo(-18, -10); g.lineTo(-28, -4); g.lineTo(-36, -18); g.closePath();
    } else if (stuk.vorm === 'broek') {
      g.moveTo(-20, -30); g.lineTo(20, -30); g.lineTo(24, 32); g.lineTo(6, 32); g.lineTo(0, -6); g.lineTo(-6, 32); g.lineTo(-24, 32); g.closePath();
    } else if (stuk.vorm === 'sok') {
      g.moveTo(-8, -30); g.lineTo(10, -30); g.lineTo(10, 14); g.lineTo(30, 18); g.lineTo(28, 32); g.lineTo(-8, 30); g.closePath();
    } else {
      rr(g, -34, -24, 68, 52, 6);
    }
    g.fill(); g.stroke();
    g.fillStyle = C.s; g.fillRect(4, -24, 12, 50);
    g.fillStyle = C.l; g.fillRect(-14, -26, 10, 3);
    if (stuk.vorm === 'handdoek' || stuk.vorm === 'laken') { g.fillStyle = C.s; g.fillRect(-34, 16, 68, 3); g.fillRect(-34, -18, 68, 2); }
    if (oranje && stuk.vorm === 'overall') { g.fillStyle = C.d; g.fillRect(-2, -28, 3, 60); }
    g.restore();
  }
  function wasToneel(g) {
    ruimte(g, '#2A363A');
    const D = MG.decor;
    // machines met ronde deuren achterin
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 88, y = KOP + 92;
      blok(g, x, y, 80, 92, STAAL, 3);
      g.fillStyle = '#1A2228'; g.beginPath(); g.arc(x + 40, y + 52, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = D.lin(g, x + 20, y + 30, x + 60, y + 76, [[0, '#4A6A7E'], [1, '#22343E']]);
      g.beginPath(); g.arc(x + 40, y + 52, 21, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(x + 32, y + 44, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2A3036'; g.fillRect(x + 8, y + 8, 40, 8);
      g.fillStyle = i % 2 ? '#5BE38A' : '#E8483E'; g.fillRect(x + 62, y + 10, 6, 6);
    }
    // de band
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(90, WAS.band + 10, 230, 10);
    blok(g, 90, WAS.band, 230, 14, { l: '#5E6870', b: '#3A424A', s: '#2A3036', d: '#1A1E22' });
    for (let x = 96; x < 316; x += 16) { g.fillStyle = '#22282E'; g.fillRect(x, WAS.band + 2, 2, 10); }
    for (const x of [110, 300]) { g.fillStyle = STAAL.d; g.fillRect(x, WAS.band + 14, 6, VLOER - WAS.band - 14); }
  }
  function mand(g, m, oranje, nr, actief) {
    g.fillStyle = SLAG; rr(g, m.x + 3, m.y + 4, m.b, m.h, 12); g.fill();
    g.fillStyle = oranje ? '#5A2E10' : '#3A3E44'; rr(g, m.x, m.y, m.b, m.h, 12); g.fill();
    g.strokeStyle = actief || (oranje ? '#E07A2A' : '#E8E6DE'); g.lineWidth = actief ? 4 : 2; rr(g, m.x, m.y, m.b, m.h, 12); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(m.x + 10, m.y + 34 + i * 12, m.b - 20, 2); }
    g.fillStyle = oranje ? '#E07A2A' : '#E8E6DE'; rr(g, m.x + 10, m.y + 10, 26, 26, 6); g.fill();
    tekst(g, String(nr), m.x + 23, m.y + 24, 15, '#121212', 800);
    tekst(g, oranje ? 'Oranje' : 'Wit', m.x + 44, m.y + 23, 17, oranje ? '#F4A060' : K.tekst, 700, 'left', K.fKop);
    tekst(g, oranje ? '1 of ←' : '2 of →', m.x + m.b - 12, m.y + m.h - 16, 11, K.tekst2, 600, 'right');
  }
  const was = {
    zin: 'Oranje links, wit rechts',
    onder: 'Tik op een mand, of druk 1 of 2',
    rijen: ['staan', 'bw-klaar', 'bw-gooi'],
    voorbereid(tk) { tk.laag('toneel', wasToneel); },
    scene(g, tk, st, t) {
      heel(g, tk.laag('toneel'));
      plakOnder(g, tk);
      this.beweeg(g, tk, st, t);
      const l = st.laatste, uit = l && l.soort !== 'wacht' && st.fase !== 'vraag' ? l : null;
      WAS.mand.forEach((m, i) => mand(g, m, i === 0, i + 1, uit && uit.gekozen === i ? (uit.soort === 'raak' ? K.geld : K.gezocht) : null));
      plakKop(g, tk); pips(g, st);
    },
    beweeg(g, tk, st, t, alleen) {
      if (alleen) strook(g, tk, 0, KOP, B, VLOER - KOP + 30);
      { const l = st.laatste, na = l && l.gekozen != null ? t - l.t : 1e9;
        jijIn(tk, g, afNaam(st) || (na < BWB['bw-gooi'][1] ? bwb('bw-gooi', na) : bwb('bw-klaar', t)), WAS.jij.x, VLOER, WAS.jij.h); }
      const l = st.laatste, uit = l && l.soort !== 'wacht' && l.stuk && st.fase !== 'vraag' ? l : null;
      if (st.fase === 'vraag') {
        const komt = Math.min(1, (t - st.begin) / 180);
        kleding(g, st.stuk, Math.round(WAS.stuk.x + (1 - komt) * 140), WAS.stuk.y, 1.1, st.stuk.draai);
      } else if (uit && t - uit.t < WAS.VLIEG && uit.gekozen != null) {
        const f = (t - uit.t) / WAS.VLIEG, m = WAS.mand[uit.gekozen];
        const x = WAS.stuk.x + (m.x + m.b / 2 - WAS.stuk.x) * f, y = WAS.stuk.y + (m.y + 40 - WAS.stuk.y) * f - Math.sin(f * Math.PI) * 50;
        kleding(g, uit.stuk, Math.round(x), Math.round(y), 1.1 - f * 0.5, uit.stuk.draai + f * 90);
      }
      tijdbalk(g, 100, KOP + 6, 160, tk.spel.rest(t));
      if (alleen) g.restore();
    },
    beweegt(st, t) { const l = st.laatste; return st.fase === 'vraag' || (l && l.soort !== 'wacht' && t - l.t < WAS.VLIEG + 20); }
  };

  // =================================================================================================== keuken
  const KEUK = { lepel: 180, aanrecht: 404, baan: 190, jij: { x: 112, h: 184 } };
  function keukToneel(g) {
    ruimte(g, '#2E3A36');
    // planken met pannen
    blok(g, 20, KOP + 70, 220, 6, { l: '#8A6440', b: '#6E4E32', s: '#553C26', d: '#3A2918' });
    for (let i = 0; i < 4; i++) { g.fillStyle = STAAL.s; g.beginPath(); g.arc(46 + i * 54, KOP + 56, 16, Math.PI, 0); g.fill(); g.fillStyle = STAAL.l; g.fillRect(30 + i * 54, KOP + 56, 32, 3); }
    // het fornuis met de grote pan boven het aanrecht
    blok(g, KEUK.lepel - 56, KEUK.aanrecht - 140, 112, 70, STAAL, 3);
    g.fillStyle = '#5A3A22'; g.fillRect(KEUK.lepel - 48, KEUK.aanrecht - 140, 96, 10);
    MG.decor.gloed(g, KEUK.lepel, KEUK.aanrecht - 150, 50, '#FFE8B0', 0.12);
    // stapel lege bladen rechts en een gamel links
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#5E6A74' : '#8C98A2'; g.fillRect(272, KEUK.aanrecht - 8 - i * 5, 78, 4); }
    blok(g, 12, KEUK.aanrecht - 44, 64, 44, STAAL, 2);
    g.fillStyle = '#A88A3A'; g.fillRect(16, KEUK.aanrecht - 42, 52, 6);
    for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(230,230,230,0.18)'; g.lineWidth = 3; g.beginPath(); g.moveTo(KEUK.lepel - 20 + i * 20, KEUK.aanrecht - 150); g.quadraticCurveTo(KEUK.lepel - 30 + i * 20, KEUK.aanrecht - 180, KEUK.lepel - 16 + i * 20, KEUK.aanrecht - 200); g.stroke(); }
  }
  function keukVoor(g) {
    // het aanrecht vooraan (over je benen)
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, KEUK.aanrecht + 8, B, 8);
    blok(g, 0, KEUK.aanrecht, B, 14, STAAL);
    blok(g, 0, KEUK.aanrecht + 14, B, VLOER - KEUK.aanrecht - 14, { l: '#7A868E', b: '#5E6A72', s: '#4A545C', d: '#2E363C' });
    for (let x = 40; x < B; x += 90) { g.fillStyle = '#3A4248'; g.fillRect(x, KEUK.aanrecht + 30, 60, 3); }
    // markering onder de lepel
    g.fillStyle = 'rgba(233,185,73,0.85)'; g.beginPath(); g.moveTo(KEUK.lepel - 10, KEUK.aanrecht + 22); g.lineTo(KEUK.lepel + 10, KEUK.aanrecht + 22); g.lineTo(KEUK.lepel, KEUK.aanrecht + 12); g.closePath(); g.fill();
  }
  function blad(g, x, vol, kleur) {
    const y = KEUK.aanrecht - 6;
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x - 40, y + 2, 84, 6);
    g.fillStyle = '#5E6A74'; rr(g, x - 42, y - 8, 84, 10, 3); g.fill();
    g.fillStyle = '#8C98A2'; g.fillRect(x - 40, y - 8, 80, 2);
    g.fillStyle = '#E8E4DA'; g.beginPath(); g.ellipse(x, y - 9, 24, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#C8C2B4'; g.beginPath(); g.ellipse(x, y - 8, 14, 4, 0, 0, Math.PI * 2); g.fill();
    if (vol) { g.fillStyle = kleur; g.beginPath(); g.ellipse(x, y - 13, 12, 6, 0, 0, Math.PI * 2); g.fill(); }
  }
  const SCHEP = { stamppot: '#A88A3A', rijst: '#F0EAD6', soep: '#C8642A', pasta: '#E8C870', bonen: '#7A3A22' };
  const keuken = {
    zin: 'Schep op als het bord onder de lepel staat',
    onder: 'Spatie, Enter of tik',
    rijen: ['staan', 'bw-schep'],
    voorbereid(tk) { tk.laag('toneel', keukToneel); tk.laag('voor', keukVoor); },
    scene(g, tk, st, t) {
      heel(g, tk.laag('toneel'));
      plakOnder(g, tk);
      this.beweeg(g, tk, st, t);
      plakKop(g, tk); pips(g, st);
      // borden die al vol zijn, rechts onderin
      for (let i = 0; i < st.treffers; i++) { g.fillStyle = '#E8E4DA'; g.beginPath(); g.ellipse(40 + i * 40, 560, 16, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = K.geld; g.fillRect(36 + i * 40, 552, 8, 4); }
    },
    beweeg(g, tk, st, t, alleen) {
      if (alleen) strook(g, tk, 0, KEUK.aanrecht - 140, B, VLOER - KEUK.aanrecht + 140);
      const l = st.laatste, uit = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
      // jij aan de pollepel: schept bij elke druk mee met de lepel
      { const na = uit ? t - uit.t : 1e9;
        jijIn(tk, g, afNaam(st) || (na < BWB['bw-schep'][1] ? bwb('bw-schep', na) : 'bw-schep:0'), KEUK.jij.x, VLOER - 10, KEUK.jij.h); }
      // het blad
      let bx = null, vol = false;
      if (st.fase === 'ronde') { const p = tk.spel.blad(t); if (p != null) bx = KEUK.lepel + p * KEUK.baan; }
      else if (uit && uit.blad != null) { bx = KEUK.lepel + uit.blad * KEUK.baan - (t - uit.t) * 0.25; vol = goed(uit.soort); }
      if (bx != null && bx > -60 && bx < B + 60) blad(g, Math.round(bx), vol, SCHEP[uit ? uit.gerecht : st.gerecht] || '#A88A3A');
      if (uit && !goed(uit.soort) && uit.soort !== 'tijd') {
        g.fillStyle = SCHEP[uit.gerecht] || '#A88A3A'; g.beginPath(); g.ellipse(KEUK.lepel, KEUK.aanrecht - 2, 11, 4, 0, 0, Math.PI * 2); g.fill();
      }
      // de pollepel: zakt bij een druk even naar het blad
      const dip = uit && t - uit.t < 220 ? Math.sin((t - uit.t) / 220 * Math.PI) * 34 : 0;
      const ly = KEUK.aanrecht - 76 + dip;
      g.fillStyle = STAAL.d; g.fillRect(KEUK.lepel + 20, ly - 74, 7, 74);
      g.fillStyle = STAAL.l; g.fillRect(KEUK.lepel + 20, ly - 74, 2, 74);
      g.fillStyle = STAAL.s; g.beginPath(); g.ellipse(KEUK.lepel, ly, 27, 14, 0, 0, Math.PI); g.fill();
      g.fillStyle = STAAL.b; g.beginPath(); g.ellipse(KEUK.lepel - 3, ly + 1, 20, 9, 0, 0, Math.PI); g.fill();
      g.fillStyle = STAAL.l; g.fillRect(KEUK.lepel - 27, ly - 1, 54, 3);
      if (st.fase === 'ronde') { g.fillStyle = SCHEP[st.gerecht] || '#A88A3A'; g.beginPath(); g.ellipse(KEUK.lepel, ly + 2, 18, 5, 0, 0, Math.PI * 2); g.fill(); }
      heel(g, tk.laag('voor'));
      if (alleen) g.restore();
    },
    beweegt(st, t) { const l = st.laatste; return st.fase === 'ronde' || (l && l.soort !== 'wacht' && t - l.t < 1200); }
  };

  // =================================================================================================== werkplaats
  const PERS = { x: 196, plaat: 370, slag: 70, jij: { x: 84, h: 172 } };
  const LETTERS = 'Bajes werkt hard'.toUpperCase();      // letters op de plaat (in hoofdletters zoals een nummerbord)
  function werkToneel(g) {
    ruimte(g, '#30383C');
    // de pers: twee zuilen en een bovenbalk
    blok(g, PERS.x - 74, KOP + 70, 18, PERS.plaat - KOP - 70 + 20, { l: '#D9B03A', b: '#B8922A', s: '#8A6A1A', d: '#5A4410' }, 3);
    blok(g, PERS.x + 56, KOP + 70, 18, PERS.plaat - KOP - 70 + 20, { l: '#D9B03A', b: '#B8922A', s: '#8A6A1A', d: '#5A4410' }, 3);
    blok(g, PERS.x - 80, KOP + 58, 160, 22, { l: '#D9B03A', b: '#B8922A', s: '#8A6A1A', d: '#5A4410' }, 3);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#1A1A1A' : '#D9B03A'; g.fillRect(PERS.x - 80 + i * 27, KOP + 80, 27, 6); }
    // de band met platen
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, PERS.plaat + 20, B, 10);
    blok(g, 0, PERS.plaat + 8, B, 14, { l: '#5E6870', b: '#3A424A', s: '#2A3036', d: '#1A1E22' });
    blok(g, 40, PERS.plaat + 22, B - 80, VLOER - PERS.plaat - 22, { l: '#5E6A72', b: '#4A545C', s: '#3A4248', d: '#22282C' });
  }
  function plaat(g, x, tekens, uitslagen) {
    const y = PERS.plaat - 14;
    const pb = tekens.length * 15 + 24;
    g.fillStyle = '#E9C83A'; rr(g, x - pb / 2, y, pb, 24, 3); g.fill();
    g.strokeStyle = '#1A1A1A'; g.lineWidth = 2; rr(g, x - pb / 2 + 2, y + 2, pb - 4, 20, 2); g.stroke();
    for (let i = 0; i < tekens.length; i++) {
      const u = uitslagen[i];
      const kl = !u ? 'rgba(0,0,0,0.15)' : goed(u) ? '#121212' : '#A8322C';
      g.save(); g.translate(x - (tekens.length - 1) * 7.5 + i * 15, y + 13); if (u && !goed(u)) g.rotate(-0.35);
      tekst(g, tekens[i] === ' ' ? '·' : tekens[i], 0, 0, 15, kl, 800);
      g.restore();
    }
  }
  const werk = {
    zin: 'Druk als de stempel de plaat raakt',
    onder: 'Spatie, Enter of tik, op elke slag',
    rijen: ['staan', 'bw-pers'],
    voorbereid(tk) { tk.laag('toneel', werkToneel); },
    scene(g, tk, st, t) {
      heel(g, tk.laag('toneel'));
      plakOnder(g, tk);
      this.beweeg(g, tk, st, t);
      plakKop(g, tk); pips(g, st);
      tekst(g, `${st.treffers} scherpe letters`, B / 2, 570, 14, st.treffers ? K.geld : K.tekst2, 600);
    },
    beweeg(g, tk, st, t, alleen) {
      if (alleen) strook(g, tk, 0, KOP + 80, B, VLOER - KOP - 80 + 40);
      const n = st.rondes, tekens = LETTERS.slice(0, n).padEnd(n, ' ');
      plaat(g, PERS.x, tekens, st.uitslagen);
      // de stempel
      const s = st.fase === 'klaar' ? 1 : tk.spel.stempel(t);
      // jij aan de hendel: je lijf gaat mee met de stempel (hoog als hij hoog staat), en een druk zet hem in hetzelfde beeld diep
      { const l = st.laatste, na = l && l.soort !== 'wacht' ? t - l.t : 1e9;
        const diep = na < 140 ? 1 : na < 300 ? 1 - (na - 140) / 160 * 0.5 : 0;
        const k = Math.max(diep, Math.min(1, 1 - s));
        jijIn(tk, g, afNaam(st) || 'bw-pers:' + Math.round(k * 4), PERS.jij.x, VLOER, PERS.jij.h); }
      const sy = PERS.plaat - 28 - s * PERS.slag;
      g.fillStyle = STAAL.s; g.fillRect(PERS.x - 6, KOP + 86, 12, sy - KOP - 86);
      blok(g, PERS.x - 24, sy - 30, 48, 30, STAAL);
      g.fillStyle = '#2A3036'; g.fillRect(PERS.x - 18, sy - 4, 36, 6);
      // de maat: vier stippen, de stip van de slag licht op vlak bij het doel
      const k = st.fase === 'ronde' ? st.ronde % 4 : -1;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = SLAG; g.beginPath(); g.arc(PERS.x - 45 + i * 30, VLOER + 22, 8, 0, Math.PI * 2); g.fill();
        g.fillStyle = i === k && s < 0.25 ? K.messing : K.vlak3; g.beginPath(); g.arc(PERS.x - 45 + i * 30, VLOER + 22, 7, 0, Math.PI * 2); g.fill();
      }
      if (alleen) g.restore();
    },
    beweegt(st) { return st.fase === 'ronde' || st.fase === 'pauze' || st.fase === 'uit'; }
  };

  // =================================================================================================== bibliotheek
  const BIB = { kar: { y: 300 }, jij: { x: 46, h: 170 } };
  function boekVorm(g, x, y, kleur, groot) {
    const b = groot ? 34 : 24, h = groot ? 96 : 74;
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x - b / 2 + 3, y - h + 3, b, h);
    g.fillStyle = KLEUR[kleur]; g.fillRect(x - b / 2, y - h, b, h);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + b / 2 - 6, y - h, 6, h);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x - b / 2 + 2, y - h, 2, h);
    g.fillStyle = '#E9C83A'; g.fillRect(x - b / 2 + 4, y - h + 14, b - 8, 3); g.fillRect(x - b / 2 + 4, y - 18, b - 8, 3);
  }
  function bibToneel(g) {
    ruimte(g, '#2E2A26');
    // kasten met vakken A tot H achterin
    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 84, y = KOP + 96;
      blok(g, x, y, 78, 170, { l: '#7A5A3C', b: '#5E4530', s: '#463322', d: '#2E2116' }, 3);
      for (let r = 0; r < 2; r++) {
        g.fillStyle = '#231910'; g.fillRect(x + 6, y + 10 + r * 80, 66, 68);
        const rr2 = MG.decor.rng(i * 7 + r);
        for (let k = 0; k < 7; k++) { g.fillStyle = Object.values(KLEUR)[Math.floor(rr2() * 7)]; g.globalAlpha = 0.55; g.fillRect(x + 8 + k * 9, y + 26 + r * 80, 7, 52); g.globalAlpha = 1; }
        g.fillStyle = '#E9E2CF'; rr(g, x + 26, y + 12 + r * 80, 26, 14, 3); g.fill();
        tekst(g, String.fromCharCode(65 + i * 2 + r), x + 39, y + 19 + r * 80, 11, '#2A1E12', 800);
      }
    }
    // de kar
    blok(g, 70, BIB.kar.y + 8, 230, 12, { l: '#8C98A2', b: '#5E6A74', s: '#434D56', d: '#2A3138' }, 3);
    for (const wx of [86, 284]) { g.fillStyle = '#111'; g.beginPath(); g.arc(wx, VLOER - 8, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = STAAL.d; g.fillRect(wx - 2, BIB.kar.y + 20, 4, VLOER - BIB.kar.y - 28); }
  }
  function knopBoek(g, k, vak, i, rand, achter, a) {
    g.globalAlpha = a;
    g.fillStyle = SLAG; rr(g, k.x + 3, k.y + 3, k.b, k.h, 10); g.fill();
    g.fillStyle = achter; rr(g, k.x, k.y, k.b, k.h, 10); g.fill();
    g.strokeStyle = rand; g.lineWidth = 2; rr(g, k.x, k.y, k.b, k.h, 10); g.stroke();
    tekst(g, 'Vak', k.x + k.b / 2, k.y + 22, 12, K.tekst2, 600);
    tekst(g, vak, k.x + k.b / 2, k.y + 54, 34, K.tekst, 800, 'center', K.fKop);
    tekst(g, String(i + 1), k.x + k.b / 2, k.y + 82, 11, K.messing, 700);
    g.globalAlpha = 1;
  }
  const boek = {
    zin: 'Onthoud in welk vak elk boek hoort',
    onder: '1, 2 of 3, of tik op een vak',
    rijen: ['staan', 'bw-klaar', 'bw-lees', 'bw-boek'],
    voorbereid(tk) { tk.laag('toneel', bibToneel); },
    scene(g, tk, st, t) {
      heel(g, tk.laag('toneel'));
      plakOnder(g, tk);
      { const l = st.laatste, na = l && l.gekozen != null ? t - l.t : 1e9;
        jijIn(tk, g, afNaam(st) || (na < BWB['bw-boek'][1] ? bwb('bw-boek', na) : st.fase === 'kijk' ? 'bw-lees:0' : 'bw-klaar:0'), BIB.jij.x, VLOER, BIB.jij.h); }
      const boeken = tk.spel.boeken, n = boeken.length;
      const l = st.laatste, uit = l && l.soort !== 'wacht' && l.soort !== 'dicht' && st.fase !== 'vraag' && st.fase !== 'kijk' ? l : null;
      if (st.fase === 'kijk') {
        // alle boeken met hun vak op de kar
        boeken.forEach((b, i) => {
          const x = Math.round(185 - (n - 1) * 26 + i * 52);
          boekVorm(g, x, BIB.kar.y + 8, b.kleur, false);
          g.fillStyle = '#E9E2CF'; rr(g, x - 16, BIB.kar.y + 26, 32, 26, 5); g.fill();
          tekst(g, b.vak, x, BIB.kar.y + 40, 18, '#2A1E12', 800, 'center', K.fKop);
        });
        const k = BW.BOEK.klaar;
        g.fillStyle = SLAG; rr(g, k.x + 3, k.y + 3, k.b, k.h, 10); g.fill();
        g.fillStyle = K.messing; rr(g, k.x, k.y, k.b, k.h, 10); g.fill();
        tekst(g, 'Onthouden', k.x + k.b / 2, k.y + k.h / 2, 17, K.opMessing, 700, 'center', K.fKop);
      } else {
        // de boeken liggen dicht (rug naar je toe, zonder vak); het boek van de vraag groot vooraan
        boeken.forEach((b, i) => {
          if (st.fase === 'vraag' && i === st.boek) return;
          const x = Math.round(185 - (n - 1) * 26 + i * 52);
          boekVorm(g, x, BIB.kar.y + 8, b.kleur, false);
        });
        const V = st.fase === 'vraag' ? st : uit ? tk.spel.vragen[uit.ronde] : null;
        if (V) {
          const kleur = st.fase === 'vraag' ? st.kleur : V.kleur;
          if (st.fase === 'vraag') boekVorm(g, 300, 236, kleur, true);
          tekst(g, `Waar hoort het ${NAAM[kleur]} boek?`, B / 2, 430, 17, K.tekst, 700, 'center', K.fKop);
          BW.BOEK.knoppen.forEach((k, i) => {
            let rand = K.lijnSterk, achter = K.vlak2, a = 1;
            if (uit) {
              if (i === uit.goed) rand = K.geld;
              if (i === uit.gekozen) { achter = i === uit.goed ? '#1E3A2C' : '#3A1E1E'; if (i !== uit.goed) rand = K.gezocht; }
              if (i !== uit.goed && i !== uit.gekozen) a = 0.45;
            }
            knopBoek(g, k, V.antwoorden[i], i, rand, achter, a);
          });
        }
      }
      plakKop(g, tk); pips(g, st);
      this.beweeg(g, tk, st, t);
    },
    beweeg(g, tk, st, t) {
      const rest = st.fase === 'kijk' ? Math.max(0, (st.kijkEind - t) / st.toon) : tk.spel.rest(t);
      tijdbalk(g, 100, KOP + 6, 160, rest);
    },
    beweegt(st) { return st.fase === 'vraag' || st.fase === 'kijk'; },
    // zolang je een boek wegzet: het hele beeld opnieuw (de arm gaat over de kar en de kast)
    opnieuw(st, t) { const l = st.laatste; return !!(l && l.gekozen != null && t - l.t < BWB['bw-boek'][1] + 20); },
    alleenBalk: true
  };

  // =================================================================================================== registreren
  const VARIANT = { was, keuken, werk, boek };
  const TITEL = { was: 'Wasserij', keuken: 'Keuken', werk: 'Werkplaats', boek: 'Bibliotheek' };
  const UITLEG = {
    was: ['Sorteer de was: oranje kleding in de linker mand, wit in de rechter. Snel en goed levert het meeste op.', [['1, ← of tik links', 'oranje'], ['2, → of tik rechts', 'wit'], ['Escape of P', 'pauze']]],
    keuken: ['Dienbladen schuiven onder de pollepel door. Druk op het moment dat het bord precies onder de lepel staat.', [['Spatie, Enter of tik', 'opscheppen'], ['Escape of P', 'pauze']]],
    werk: ['De pers stampt niet altijd even snel. Kijk naar de stempel en druk elke keer dat de stempel de plaat raakt, dan wordt de letter scherp.', [['Spatie, Enter of tik', 'stempelen'], ['Escape of P', 'pauze']]],
    boek: ['Onthoud bij elk boek op de kar het vak in de kast. Daarna vraagt de bibliothecaris per boek waar het hoort.', [['1, 2 of 3, of tik', 'vak kiezen'], ['Spatie', 'klaar met onthouden'], ['Escape of P', 'pauze']]]
  };
  const SOORT = { was: 'keuze', keuken: 'timing', werk: 'timing', boek: 'keuze' };

  for (const v of Object.keys(VARIANT)) {
    const X = VARIANT[v], L = BW.VARIANTEN[v];
    let vorigeSleutel = '', vorigeBeeld = '';
    const teken = {
      voorbereid(tk) {
        K = MG.kleuren();
        vorigeSleutel = ''; vorigeBeeld = '';
        X.voorbereid(tk);
        tk.laag('kop', g => kop(g, X.zin, X.onder));
      },
      beeld(g, spel, a, tk) {
        const t = tk.t, st = spel.staat(), l = st.laatste;
        tk.spel = spel;
        const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}`;
        if (sleutel !== vorigeSleutel || (X.opnieuw && X.opnieuw(st, t))) { vorigeSleutel = sleutel; vorigeBeeld = ''; X.scene(g, tk, st, t); return; }
        if (!X.beweegt(st, t)) return;
        const b = String(Math.round(t / 8));
        if (b === vorigeBeeld) return;
        vorigeBeeld = b;
        if (X.alleenBalk) X.beweeg(g, tk, st, t); else X.beweeg(g, tk, st, t, true);
      },
      hud(spel) {
        const st = spel.staat();
        if (v === 'boek' && st.fase === 'kijk') return 'Onthouden';
        return `${v === 'werk' ? 'Slag' : 'Ronde'} ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
      }
    };
    const def = {
      titel: TITEL[v],
      uitleg: { tekst: UITLEG[v][0], toetsen: UITLEG[v][1] },
      soort: SOORT[v],
      tabel: L.tabel,
      acties: BW.acties(w.OW.mg.tabel, v),
      doek: { breed: B, hoog: H },
      logica: L,
      teken,
      persoon: { get rijen() { bewegingen(); return X.rijen; }, hoogte: 172 }
    };
    if (v === 'was' || v === 'boek') def.melding = { top: '44%' };
    MG.registreer(L.id, def);
  }
})(globalThis);
