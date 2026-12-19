/* mg/teken/verhoor.js (M2-MG groep 5): het beeld van het Verhoor (logica in gedeeld/mg/verhoor.js).
 *
 * Een verhoorkamer: kale groengrijze muren, een spiegelruit, een klok, en boven de tafel één lamp met een harde kegel. Jij zit
 * links (van opzij, naar hem toe), de rechercheur rechts tegenover je aan dezelfde tafel, van voren en even groot als jij
 * (M1, 19 december: eerst een buste twee keer zo groot als jij); zijn houding verandert met je antwoord. Linksboven je
 * hartslag: rustig groen, na elke misser sneller en roder. Onder het beeld ligt je verhaal op een kaartje; het onderdeel
 * waar de vraag over gaat, licht op. Daaronder de vraag en drie antwoorden als grote vakken (1, 2, 3 of tikken). Na je
 * keuze kleurt je antwoord groen of rood en krijgt het goede antwoord een groene rand.
 *
 * Mensen alleen via Persoon: jij uit de sprites van het raamwerk, de rechercheur uit Persoon.spritesNu (rij vh-hij: een
 * beeld per stemming, van voren; vaste andere persoon) in voorbereid. Tekenen: kamer, kaart en vakken in lagen vooraf; per beeld alleen de tijdbalk en de
 * hartslag, alles opnieuw bij een wissel.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.verhoor) return;
  const L = w.OW.mg.verhoor;

  const B = 360, H = 640, KOP = 64;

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
  const SC = { y: KOP, h: 236 };
  const KAART = { x: 14, y: 308, b: 332, h: 82 };
  const VRAAG = { y: 398 };
  const TIJD = { x: 14, y: 444, b: 332, h: 6 };
  const HART = { x: 14, y: SC.y + 10, b: 104, h: 40 };
  const JIJ = { x: 62, y: 560, h: 400 };
  const ZIT_Y = 436;                          // zittend: de voeten op de vloer onder de tafel, het lijf zo hoog als eerst

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // Jij zit links en kijkt naar de rechercheur rechts (de man kijkt opzij naar links: gespiegeld).
  //   vh-zit    zitten met de armen op tafel, ademen, af en toe een blik omhoog naar hem (lus, 4 beelden)
  //   vh-leun   goed antwoord: achterover, de armen over elkaar, kin omhoog (4)
  //   vh-schuif fout of te laat: naar voren, een hand in de nek, de blik omlaag (4)
  // De reactie begint in het beeld van je keuze (l.t) en blijft staan tot de volgende vraag; dan zak je terug in je stoel.
  const RIJEN = ['staan', 'vh-zit', 'vh-leun', 'vh-schuif'];
  const VH = { 'vh-zit': [4, 3600, true], 'vh-leun': [4, 520], 'vh-schuif': [4, 520] };
  const TERUG_MS = 360;
  let bewegingKlaar = false, vorigJij = '';
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    const ZIT = { l: been(88, 92, 0), r: been(84, 96, 4), al: arm(30, 64, 'los'), ar: arm(22, 72, 'los'), buig: 10, kop: 6 };
    const reg = (naam, sleutels) => P.beweging(naam, { kant: 'zij', n: VH[naam][0], duur: VH[naam][1], lus: !!VH[naam][2], sleutels, cel: { w: 0.8, h: 0.84, ax: 0.5 } });
    reg('vh-zit', [
      { t: 0, h: ZIT },
      { t: 0.35, h: Object.assign({}, ZIT, { adem: 1, kop: 2 }), in: 'zacht' },
      { t: 0.6, h: Object.assign({}, ZIT, { adem: 0.6, kop: -8, buig: 8 }), in: 'aanUit' },
      { t: 1, h: ZIT, in: 'zacht' }
    ]);
    reg('vh-leun', [
      { t: 0, h: ZIT },
      { t: 0.45, h: { l: been(84, 88, 0), r: been(80, 92, 4), al: arm(30, 120, 'los'), ar: arm(24, 120, 'los'), buig: -10, kop: -6 }, in: 'aanUit' },
      { t: 1, h: { l: been(82, 86, 0), r: been(80, 90, 4), armen: true, buig: -12, kop: -8 }, in: 'uitloop' }
    ]);
    reg('vh-schuif', [
      { t: 0, h: ZIT },
      { t: 0.4, h: Object.assign({}, ZIT, { buig: 22, kop: 14 }), in: 'aanzet' },
      { t: 1, h: { l: been(90, 96, 0), r: been(86, 100, 4), al: arm(28, 70, 'los'), ar: arm(150, 156, 'los'), buig: 18, kop: 20 }, in: 'uitloop' }
    ]);
    // de rechercheur, van voren, een beeld per gezicht (volgorde HIJ_STEMMING): rustig met de handen gevouwen op tafel, boos
    // (jouw antwoord klopte) met de armen over elkaar, blij (je viel door de mand) rechtop met een hand op de borst
    const H = {
      rustig: { al: arm(30, 100, 'grijp'), ar: arm(30, 100, 'grijp'), kopK: -4 },
      boos: { armen: true, adem: 1, val: 3, kopK: -3 },
      blij: { al: arm(10, 120, 'los', 10), ar: arm(35, 60, 'los'), adem: 1, kantel: -3, kopK: -4 },
    };
    P.beweging('vh-hij', { kant: 'voor', n: HIJ_STEMMING.length, duur: 1, cel: { w: 0.44, h: 1.0, ax: 0.5 },
      sleutels: HIJ_STEMMING.map((s, i) => ({ t: i / (HIJ_STEMMING.length - 1), h: H[s] })) });
    bewegingKlaar = true;
  }
  const HIJ_STEMMING = ['rustig', 'boos', 'blij'];
  function vhNaam(st, t) {
    const l = st.laatste;
    if (st.fase === 'klaar') return l && l.soort === 'raak' ? 'vh-leun:3' : 'vh-schuif:3';
    if (l && l.soort !== 'wacht') {
      const rij = l.soort === 'raak' ? 'vh-leun' : 'vh-schuif', n = VH[rij][0];
      if (st.fase !== 'vraag') return rij + ':' + Math.min(n - 1, Math.floor(Math.min(1, (t - l.t) / VH[rij][1]) * (n - 0.001)));
      // een nieuwe vraag: terug in je stoel
      if (t - st.begin < TERUG_MS) return rij + ':' + Math.max(0, n - 1 - Math.floor((t - st.begin) / TERUG_MS * n));
    }
    return 'vh-zit:' + Math.floor((((t / VH['vh-zit'][1]) % 1) + 1) % 1 * 4) % 4;
  }
  const SPIEGEL = { spiegel: true };
  // hij zit tegenover je, even groot: zelfde lengte als jij, de kruin op dezelfde hoogte als de jouwe, de onderarmen op tafel
  const HIJ = { x: 272, y: 504, h: JIJ.h };
  const ZAAD = 7741;
  const SLAG = '#0A0F13';
  const MUUR = '#2E3A36';

  let K = null, hij = null, vorigeSleutel = '', vorigeBalk = '', ecg = 0;

  function rr(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath();
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn, font) {
    g.font = `${gewicht || 600} ${maat}px ${font || K.fTekst}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }

  function tekenKamer(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, SC.y, B, SC.h); g.clip();
    g.fillStyle = D.lin(g, 0, SC.y, 0, SC.y + SC.h, [[0, '#1C2421'], [0.6, MUUR], [1, '#222B28']]); g.fillRect(0, SC.y, B, SC.h);
    // tegels onderaan de muur
    for (let x = 0; x < B; x += 24) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, SC.y + 150, 1, 90); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, SC.y + 150, B, 2);
    // spiegelruit achter de rechercheur
    g.fillStyle = '#0E1416'; g.fillRect(150, SC.y + 30, 196, 100);
    g.fillStyle = D.lin(g, 150, SC.y + 30, 346, SC.y + 130, [[0, '#1A2428'], [0.5, '#121A1D'], [1, '#22302F']]); g.fillRect(154, SC.y + 34, 188, 92);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.moveTo(170, SC.y + 34); g.lineTo(220, SC.y + 34); g.lineTo(180, SC.y + 126); g.lineTo(130, SC.y + 126); g.closePath(); g.fill();
    // klok
    g.fillStyle = '#E8E2D2'; g.beginPath(); g.arc(140, SC.y + 46, 14, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2A2A2A'; g.lineWidth = 2; g.beginPath(); g.arc(140, SC.y + 46, 14, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(140, SC.y + 46); g.lineTo(140, SC.y + 37); g.moveTo(140, SC.y + 46); g.lineTo(147, SC.y + 50); g.stroke();
    // de lamp met een harde kegel over de tafel
    g.fillStyle = '#111'; g.fillRect(179, SC.y, 2, 22);
    g.fillStyle = '#3A4A44'; g.beginPath(); g.moveTo(156, SC.y + 40); g.lineTo(204, SC.y + 40); g.lineTo(190, SC.y + 20); g.lineTo(170, SC.y + 20); g.closePath(); g.fill();
    g.fillStyle = '#FFF2C8'; g.fillRect(162, SC.y + 39, 36, 3);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = D.lin(g, 180, SC.y + 42, 180, SC.y + SC.h, [[0, 'rgba(255,236,190,0.30)'], [1, 'rgba(255,236,190,0.06)']]);
    g.beginPath(); g.moveTo(160, SC.y + 42); g.lineTo(200, SC.y + 42); g.lineTo(320, SC.y + SC.h); g.lineTo(40, SC.y + SC.h); g.closePath(); g.fill();
    g.restore();
    D.gloed(g, 180, SC.y + 42, 60, '#FFE8B0', 0.55);
    D.vignet(g, B, SC.y + SC.h + 80, 0.6);
    g.restore();
  }
  function tekenTafel(g) {
    const y1 = SC.y + SC.h;
    g.fillStyle = '#4A4E52'; g.fillRect(0, y1 - 22, B, 22);
    g.fillStyle = '#6A6E72'; g.fillRect(0, y1 - 22, B, 2);
    g.fillStyle = 'rgba(255,236,190,0.12)'; g.fillRect(60, y1 - 20, 240, 18);
    // bekertje water en een map
    g.fillStyle = '#C8D4DA'; g.fillRect(208, y1 - 40, 14, 20); g.fillStyle = '#9FB2BC'; g.fillRect(218, y1 - 40, 4, 20);
    g.fillStyle = '#8A6A3A'; g.fillRect(232, y1 - 26, 56, 6); g.fillStyle = '#E8E2D2'; g.fillRect(236, y1 - 28, 48, 3);
    g.fillStyle = K.lijnSterk; g.fillRect(0, y1, B, 1);
  }
  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    tekst(g, 'Blijf bij je verhaal', B / 2, 47, 16, K.tekst, 700, 'center', K.fKop);
  }

  // ---------------------------------------------------------------- per beeld
  function pips(g, st) {
    const n = st.rondes, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - 6, y - 6, 14, 14);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u === 'raak' ? K.geld : K.gezocht;
      g.fillRect(x - 7, y - 7, 14, 14);
    }
  }

  // je verhaal op een kaartje; het onderdeel van de vraag licht op
  function kaart(g, st, deel) {
    const { x, y, b, h } = KAART;
    g.fillStyle = SLAG; rr(g, x + 3, y + 4, b, h, 6); g.fill();
    g.fillStyle = '#E9E2CF'; rr(g, x, y, b, h, 6); g.fill();
    g.fillStyle = '#D6CDB4'; g.fillRect(x, y + 22, b, 1);
    tekst(g, 'Jouw verhaal van gisteravond', x + 12, y + 12, 12, '#5A4A2A', 700, 'left');
    const D = L.DELEN;
    D.forEach((d, i) => {
      const kol = i < 3 ? 0 : 1, rij = i < 3 ? i : i - 3;
      const tx = x + 12 + kol * 170, ty = y + 36 + rij * 17;
      if (d.id === deel) { g.fillStyle = 'rgba(233,185,73,0.45)'; rr(g, tx - 5, ty - 8, kol ? 152 : 160, 16, 4); g.fill(); }
      tekst(g, d.kop + ':', tx, ty, 12, '#6A5A3A', 600, 'left');
      g.font = `600 12px ${K.fTekst}`;
      const kb = g.measureText(d.kop + ': ').width;
      tekst(g, st.verhaal[d.id], tx + kb, ty, 12, '#1E1A12', 700, 'left');
    });
  }
  function knoppen(g, st, terug) {
    const v = st.fase === 'vraag' ? st.vraag : terug ? terug.vraag : null;
    L.VELD.knoppen.forEach((k, i) => {
      if (!v) return;
      let rand = K.lijnSterk, achter = K.vlak2, nr = K.messing, a = 1;
      if (terug) {
        if (i === terug.goed) { rand = K.geld; nr = K.geld; }
        if (i === terug.gekozen) { achter = i === terug.goed ? '#1E3A2C' : '#3A1E1E'; if (i !== terug.goed) { rand = K.gezocht; nr = K.gezocht; } }
        if (i !== terug.goed && i !== terug.gekozen) a = 0.45;
      }
      g.globalAlpha = a;
      g.fillStyle = SLAG; rr(g, k.x + 3, k.y + 3, k.b, k.h, 9); g.fill();
      g.fillStyle = achter; rr(g, k.x, k.y, k.b, k.h, 9); g.fill();
      g.strokeStyle = rand; g.lineWidth = 2; rr(g, k.x, k.y, k.b, k.h, 9); g.stroke();
      g.fillStyle = nr; rr(g, k.x + 10, k.y + k.h / 2 - 14, 28, 28, 6); g.fill();
      tekst(g, String(i + 1), k.x + 24, k.y + k.h / 2 + 1, 15, K.opMessing, 800);
      tekst(g, v.opties[i].tekst, k.x + 50, k.y + k.h / 2 + 1, 15, K.tekst, 600, 'left');
      g.globalAlpha = 1;
    });
  }
  function tijdbalk(g, rest) {
    const { x, y, b, h } = TIJD;
    g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, b + 4, h + 4);
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, h);
    if (rest == null) return;
    g.fillStyle = rest > 0.25 ? K.messing : K.gezocht; g.fillRect(x, y, Math.round(b * rest), h);
  }
  function hart(g, st, t) {
    const { x, y, b, h } = HART;
    const bpm = Math.round(st.hart), kl = bpm < 90 ? K.geld : bpm < 115 ? K.messingLicht : K.gezocht;
    g.fillStyle = 'rgba(10,15,19,0.85)'; rr(g, x, y, b, h, 8); g.fill();
    // een hartslaglijn die meeloopt: een tik per slag
    const per = 60000 / bpm, f = (t % per) / per;
    g.strokeStyle = MG.decor.alfa(kl, 0.35); g.lineWidth = 1; g.beginPath(); g.moveTo(x + 8, y + 26); g.lineTo(x + 58, y + 26); g.stroke();
    g.strokeStyle = kl; g.lineWidth = 2; g.beginPath();
    const px = x + 8 + f * 50;
    g.moveTo(Math.max(x + 8, px - 14), y + 26); g.lineTo(px - 4, y + 26); g.lineTo(px - 2, y + 14); g.lineTo(px + 1, y + 34); g.lineTo(px + 3, y + 26); g.lineTo(Math.min(x + 58, px + 8), y + 26);
    g.stroke();
    tekst(g, String(bpm), x + 82, y + 16, 15, kl, 800, 'center', K.fKop);
    tekst(g, 'slagen', x + 82, y + 30, 9, K.tekst2, 600);
  }

  // de kamer met jullie twee (ook los opnieuw als jij beweegt)
  function toneel(g, tk, st, t, terug, los) {
    const ls = tk.laag('kamer').width / B;
    g.save(); g.beginPath(); g.rect(0, SC.y, B, SC.h); g.clip();
    if (los) plak(g, tk.laag('kamer'), ls, 0, SC.y, B, SC.h, 0, SC.y);
    const stemming = terug ? (terug.soort === 'raak' ? 'boos' : 'blij') : 'rustig';
    if (hij) {
      const b = hij.beelden['vh-hij:' + Math.max(0, HIJ_STEMMING.indexOf(stemming))] || hij.beelden['staan:0'];
      const sc = HIJ.h / hij.H;
      g.drawImage(hij.doek, b.x, b.y, b.w, b.h, Math.round(HIJ.x - b.ax * sc), Math.round(HIJ.y - b.ay * sc), b.w * sc, b.h * sc);
    }
    vorigJij = vhNaam(st, t);
    if (tk.persoon) tk.persoon.teken(g, vorigJij, JIJ.x, ZIT_Y, JIJ.h, SPIEGEL);
    plak(g, tk.laag('tafel'), ls, 0, SC.y + SC.h - 44, B, 45, 0, SC.y + SC.h - 44);
    g.restore();
  }
  function scene(g, tk, st, t) {
    const l = st.laatste;
    const terug = l && l.soort !== 'wacht' && st.fase !== 'vraag' ? l : null;
    const ls = tk.laag('kamer').width / B;
    heel(g, tk.laag('kamer'));
    toneel(g, tk, st, t, terug, false);
    plak(g, tk.laag('kop'), ls, 0, 0, B, KOP, 0, 0);
    pips(g, st);
    const v = st.fase === 'vraag' ? st.vraag : terug ? terug.vraag : null;
    kaart(g, st, st.fase === 'vraag' && v ? v.deel : null);
    // de vraag (of de reactie)
    let zin = 'De rechercheur bladert in zijn map.', kl = K.tekst2;
    if (st.fase === 'vraag' && v) { zin = `“${v.vraag}”`; kl = K.tekst; }
    else if (terug) {
      zin = terug.soort === 'raak' ? 'Klopt met je verhaal. Hij zucht.' : terug.soort === 'tijd' ? 'Te lang stil. Dat valt op.' : 'Dat klopt niet met je verhaal.';
      kl = terug.soort === 'raak' ? K.geld : K.gezocht;
    }
    if (st.fase === 'klaar') { zin = st.treffers * 2 >= st.rondes ? 'Hij laat je gaan. Voorlopig.' : 'Hij gelooft er niets van.'; kl = st.treffers * 2 >= st.rondes ? K.geld : K.gezocht; }
    tekst(g, zin, B / 2, VRAAG.y + 18, 16, kl, 700, 'center', K.fKop);
    knoppen(g, st, terug);
    tijdbalk(g, tk.spel.rest(t));
    hart(g, st, t);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = MG.kleuren();
      vorigeSleutel = ''; vorigeBalk = ''; vorigJij = '';
      tk.laag('kamer', tekenKamer);
      tk.laag('tafel', tekenTafel);
      tk.laag('kop', tekenKop);
      const P = w.OW.Persoon;
      let zaad = ZAAD, p = P.willekeurig(zaad, { rol: 'gesprekspartner' });
      while (p.lijf.figuur !== 'm' || (tk.persoon && P.spec(p).sleutel === tk.persoon.sleutel)) p = P.willekeurig(++zaad, { rol: 'gesprekspartner' });
      const spec = P.spec(p);
      const css = tk.doek.cssSchaal(), dpr = tk.doek.pixels().dpr;
      hij = P.spritesNu(spec, { H: P.spriteMaat(HIJ.h * css, 1, dpr), rijen: bewegingKlaar ? ['vh-hij'] : ['staan'] });
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      tk.spel = spel;
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}`;
      if (sleutel !== vorigeSleutel) { vorigeSleutel = sleutel; scene(g, tk, st, t); return; }
      // jij beweegt: alleen de kamer opnieuw, en de hartslag erover
      if (vhNaam(st, t) !== vorigJij) {
        toneel(g, tk, st, t, l && l.soort !== 'wacht' && st.fase !== 'vraag' ? l : null, true);
        hart(g, st, t);
      }
      const rest = spel.rest(t);
      const per = 60000 / st.hart;
      const bs = `${rest == null ? '' : Math.round(rest * TIJD.b)}|${Math.round((t % per) / per * 50)}`;
      if (bs !== vorigeBalk) { vorigeBalk = bs; tijdbalk(g, rest); hart(g, st, t); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Vraag ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('verhoor', {
    titel: 'Verhoor',
    uitleg: {
      tekst: 'De rechercheur vraagt naar gisteravond. Je verhaal ligt op tafel. Kies steeds het antwoord dat daarmee klopt, en blijf kalm.',
      toetsen: [['1, 2 of 3, of tik', 'antwoorden'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: L.tabel,
    acties: L.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { bewegingen(); return RIJEN; }, hoogte: JIJ.h },
    melding: { top: '36%' }
  });
})(globalThis);
