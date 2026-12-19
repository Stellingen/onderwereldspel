/* mg/teken/sort.js (M2-MG): het beeld van Keuren (logica in gedeeld/mg/sort.js).
 *
 * Een drukkerij bij nacht. Achterin draait de pers, de biljetten komen over de band; jij staat aan de keurtafel onder een
 * felle werklamp. Het biljet van nu ligt groot onder de lamp, zodat je de fout ziet: een inktvlek, scheef gedrukt, de kleur
 * mist, of het hologram ontbreekt. Onder het biljet de antwoordtijd en twee grote knoppen: links Afkeuren, rechts Goed (de hele
 * linker- of rechterhelft van het veld telt). Na je keuze krijgt het biljet een stempel en vliegt het naar de bak (afgekeurd)
 * of op de stapel (goed); zat je ernaast, dan staat eronder wat er mis was. Variant lading: dozen met waar of rommel.
 *
 * Tekenen volgens ontwerp 02 §4.4: drukkerij, tafel, knoppen en de biljetten (vijf soorten, twee dozen) zijn lagen die één
 * keer vooraf getekend worden; per beeld alleen de tijdbalk, of het vak van het biljet zolang het schuift.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
// tekst-check: uitzondering-bestand hoofdletters opdruk op het biljet (EURO) en de dozen, zoals op het echte papier
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.sort) return;
  const L = w.OW.mg.sort;

  const B = 360, H = 640;
  const KOP = 64;
  const TONEEL = { y: KOP, h: 262 };
  const JIJ_X = 62, VLOER = 318, LENGTE = 184;
  const BILJET = { x: 30, y: 352, b: 300, h: 146 };    // de plek van het biljet onder de lamp
  const TIJD = { x: 30, y: 516, b: 300, h: 8 };
  const KNOP = { y: 548, h: 76, links: { x: 14, b: 160 }, rechts: { x: 186, b: 160 } };
  const VAK = { x: 0, y: 330, b: B, h: 206 };          // wat hertekend wordt als het biljet schuift
  const IN_MS = 150, UIT_MS = 260;

  // ---- beeld: het palet van deze scène ----
  const BILJ = { papier: '#F2C188', licht: '#F7D3A3', basis: '#E99A4C', schaduw: '#C9722E', diep: '#8F4A16', inkt: '#6E3410', lijn: '#B8652A' };
  const GRIJS = { papier: '#D9D6D0', licht: '#E6E3DE', basis: '#B9B5AE', schaduw: '#97938C', diep: '#66625C', inkt: '#4D4A45', lijn: '#8B877F' };
  const PERS = { l: '#3D5249', b: '#2C3D36', s: '#1F2C27', d: '#141D19' };
  const DOOS = { l: '#C49A63', b: '#A97F4B', s: '#86613A', d: '#5C4227' };
  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', opMessing: '#1D1505',
    geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };
  const SOORTEN = ['echt', 'vlek', 'scheef', 'kleur', 'hologram', 'waarde', 'rommel'];
  // waar elke soort in welke laag ligt (laag, y)
  const PLAATS = { echt: ['bilj1', 0], vlek: ['bilj1', 160], scheef: ['bilj1', 320], kleur: ['bilj1', 480],
    hologram: ['bilj2', 0], waarde: ['bilj2', 160], rommel: ['bilj2', 320] };

  let K = null, vorigeSleutel = '', vorigeBalk = -1;

  function kleuren() {
    const k = MG.kleuren ? MG.kleuren() : {};
    const uit = Object.assign({}, NACHT);
    for (const n in k) if (k[n]) uit[n] = k[n];
    return uit;
  }
  function rond(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r); g.lineTo(x + b, y + h - r);
    g.quadraticCurveTo(x + b, y + h, x + b - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  // ---------------------------------------------------------------- het biljet van € 50 (in een laag)
  function ontwerp(g, b, h, P, holo) {
    // bogen van een renaissancegevel, het grote getal, de sterren en (als het goed is) het hologram
    g.fillStyle = P.licht; g.fillRect(8, 8, b * 0.26, h - 16);
    g.strokeStyle = P.lijn; g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const x = b * 0.34 + i * 34, y = h * 0.3;
      g.beginPath(); g.moveTo(x, h - 18); g.lineTo(x, y + 14); g.arc(x + 14, y + 14, 14, Math.PI, 0); g.lineTo(x + 28, h - 18); g.stroke();
      g.beginPath(); g.moveTo(x + 14, y); g.lineTo(x + 14, h - 18); g.stroke();
    }
    g.fillStyle = P.schaduw; g.fillRect(b * 0.32, h - 20, 108, 3);
    for (let i = 0; i < 12; i++) {                       // sterrenkrans
      const a = i / 12 * Math.PI * 2;
      g.fillStyle = P.diep; g.beginPath(); g.arc(b * 0.15 + Math.cos(a) * 15, 34 + Math.sin(a) * 15, 1.8, 0, 7); g.fill();
    }
    g.fillStyle = P.inkt; g.font = '800 46px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('50', 12, h - 16);
    g.font = '800 30px Georgia, serif'; g.textAlign = 'right'; g.fillText('50', b - 12, 38);
    g.font = '700 11px system-ui, sans-serif'; g.fillStyle = P.diep; g.textAlign = 'left'; g.fillText('EURO', b * 0.36, 24);
    g.fillStyle = P.schaduw; g.fillRect(b * 0.36, 30, 80, 2);
    if (holo) {
      const x = b * 0.74, hb = 26;
      const v = g.createLinearGradient(x, 0, x + hb, h);
      v.addColorStop(0, '#E9EEF2'); v.addColorStop(0.3, '#C8E9E0'); v.addColorStop(0.5, '#F1E2F4'); v.addColorStop(0.7, '#D7E4F7'); v.addColorStop(1, '#BFC8D0');
      g.fillStyle = v; g.fillRect(x, 0, hb, h);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + 3, 0, 3, h);
      g.fillStyle = 'rgba(90,110,130,0.35)'; g.fillRect(x + hb - 3, 0, 3, h);
      g.fillStyle = 'rgba(110,120,140,0.55)'; g.font = '800 13px Georgia, serif'; g.textAlign = 'center';
      g.fillText('50', x + hb / 2, h / 2 + 4);
    }
  }
  function biljet(g, soort) {
    const b = BILJET.b, h = BILJET.h;
    const P = soort === 'kleur' ? GRIJS : BILJ;
    g.fillStyle = 'rgba(0,0,0,0.45)'; rond(g, 5, 7, b, h, 8); g.fill();
    g.fillStyle = P.papier; rond(g, 0, 0, b, h, 8); g.fill();
    g.save(); rond(g, 0, 0, b, h, 8); g.clip();
    if (soort === 'scheef') { g.translate(22, -14); g.rotate(0.14); }
    const v = g.createLinearGradient(0, 0, b, h);
    v.addColorStop(0, P.licht); v.addColorStop(0.5, P.basis); v.addColorStop(1, P.schaduw);
    g.fillStyle = v; g.fillRect(4, 4, b - 8, h - 8);
    ontwerp(g, b, h, P, soort !== 'hologram');
    g.restore();
    if (soort === 'vlek') {
      g.fillStyle = '#1B120C';
      for (const [x, y, r] of [[150, 70, 24], [170, 84, 16], [132, 88, 13], [178, 58, 9], [120, 56, 6], [196, 96, 5], [108, 100, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(142, 62, 6, 0, 7); g.fill();
    }
    g.strokeStyle = P.diep; g.lineWidth = 1.5; rond(g, 0.75, 0.75, b - 1.5, h - 1.5, 8); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(10, 2, b - 20, 2);
  }
  function doos(g, waardevol) {
    const b = BILJET.b, h = BILJET.h, x = 40, bb = b - 80;
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 6, 10, bb, h - 4);
    g.fillStyle = DOOS.d; g.fillRect(x - 1, 3, bb + 2, h - 4);
    g.fillStyle = waardevol ? DOOS.b : '#8C7458'; g.fillRect(x, 4, bb, h - 6);
    g.fillStyle = waardevol ? DOOS.s : '#6E5A43'; g.fillRect(x + bb - 34, 4, 34, h - 6);
    g.fillStyle = waardevol ? DOOS.l : '#A08868'; g.fillRect(x, 4, bb - 34, 4);
    g.fillStyle = waardevol ? '#D8C9A8' : '#7A6750'; g.fillRect(x + bb / 2 - 14, 4, 28, h - 6);   // plakband
    g.fillStyle = 'rgba(232,226,210,0.92)'; g.fillRect(x + 14, 44, bb - 28, 46);                     // etiket
    g.fillStyle = waardevol ? '#2B6F4A' : '#7A2E28'; g.fillRect(x + 14, 44, 8, 46);
    if (!waardevol) {                                                                             // deuken en vlekken
      g.fillStyle = 'rgba(40,28,16,0.45)'; g.beginPath(); g.arc(x + 30, 116, 12, 0, 7); g.fill(); g.beginPath(); g.arc(x + bb - 50, 24, 8, 0, 7); g.fill();
    }
  }

  // ---------------------------------------------------------------- lagen
  function tekenDrukkerij(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, TONEEL.y, B, TONEEL.h); g.clip(); g.translate(0, TONEEL.y);
    const th = TONEEL.h;
    // muur van baksteen met hoge ramen en maanlicht
    g.fillStyle = '#20191A'; g.fillRect(0, 0, B, th);
    for (let y = 0; y < th; y += 9) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, B, 1); for (let x = (y / 9 % 2) * 14; x < B; x += 28) g.fillRect(x, y, 1, 9); }
    for (const rx of [118, 222]) {
      g.fillStyle = '#0E1624'; g.fillRect(rx, 18, 70, 96);
      g.fillStyle = '#16233A'; g.fillRect(rx + 3, 21, 64, 90);
      g.fillStyle = '#2A3A58'; for (let i = 0; i < 3; i++) g.fillRect(rx + 3, 21 + i * 30, 64, 1);
      g.fillStyle = '#2A3A58'; g.fillRect(rx + 34, 21, 2, 90);
      if (D) D.gloed(g, rx + 35, 70, 60, '#6E8CC8', 0.12);
    }
    // de pers rechts: rollen, panelen, een oranje lampje
    const px = 232, py = 110;
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(px + 8, py + 10, 130, th - py - 10);
    g.fillStyle = PERS.d; g.fillRect(px - 1, py - 1, 132, th - py + 1);
    g.fillStyle = PERS.b; g.fillRect(px, py, 130, th - py);
    g.fillStyle = PERS.s; g.fillRect(px + 96, py, 34, th - py);
    g.fillStyle = PERS.l; g.fillRect(px, py, 96, 3);
    for (const [cx, cy, r] of [[px + 34, py + 40, 22], [px + 82, py + 52, 16], [px + 46, py + 96, 14]]) {
      g.fillStyle = PERS.d; g.beginPath(); g.arc(cx, cy, r + 2, 0, 7); g.fill();
      g.fillStyle = '#56645E'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      g.fillStyle = '#7C8A84'; g.beginPath(); g.arc(cx - r * 0.3, cy - r * 0.3, r * 0.4, 0, 7); g.fill();
    }
    g.fillStyle = '#F2A452'; g.fillRect(px + 108, py + 16, 8, 8);
    if (D) D.gloed(g, px + 112, py + 20, 22, '#F2A452', 0.5);
    // band van de pers naar de tafel, met biljetten erop
    g.fillStyle = '#11181C'; g.fillRect(96, 196, px - 96, 12);
    g.fillStyle = '#2A353B'; g.fillRect(96, 196, px - 96, 3);
    for (let x = 110; x < px - 20; x += 40) { g.fillStyle = BILJ.schaduw; g.fillRect(x, 190, 30, 6); g.fillStyle = BILJ.basis; g.fillRect(x, 189, 30, 4); }
    // stapels papier op de vloer
    for (const [sx, sh] of [[178, 36], [200, 24]]) { g.fillStyle = '#C9C2B0'; g.fillRect(sx, th - sh, 20, sh); g.fillStyle = '#9C9584'; g.fillRect(sx + 15, th - sh, 5, sh); }
    // hanglamp met een kegel van warm licht over de tafel
    g.fillStyle = '#0B0F12'; g.fillRect(B / 2 - 1, 0, 2, 40);
    g.beginPath(); g.moveTo(B / 2 - 26, 58); g.lineTo(B / 2 + 26, 58); g.lineTo(B / 2 + 12, 40); g.lineTo(B / 2 - 12, 40); g.closePath(); g.fill();
    g.fillStyle = '#FFE3A0'; g.fillRect(B / 2 - 20, 57, 40, 3);
    if (D) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const v = D.lin(g, 0, 60, 0, th, [[0, 'rgba(255,216,138,0.28)'], [1, 'rgba(255,216,138,0.04)']]);
      g.fillStyle = v; g.beginPath(); g.moveTo(B / 2 - 22, 60); g.lineTo(B / 2 + 22, 60); g.lineTo(B / 2 + 150, th); g.lineTo(B / 2 - 150, th); g.closePath(); g.fill();
      g.restore();
      D.gloed(g, B / 2, 58, 50, '#FFD88A', 0.5);
      D.vignet(g, B, th, 0.5);
    }
    g.restore();
    // de keurtafel: houten blad met warm licht in het midden
    const ty = TONEEL.y + TONEEL.h;
    g.fillStyle = '#3B2A1E'; g.fillRect(0, ty, B, VAK.y + VAK.h - ty + 6);
    if (D) {
      g.fillStyle = D.lin(g, 0, ty, 0, VAK.y + VAK.h, [[0, '#5A4130'], [1, '#2E2118']]); g.fillRect(0, ty, B, VAK.y + VAK.h - ty);
      for (let y = ty + 10; y < VAK.y + VAK.h; y += 18) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y, B, 1); }
      D.gloed(g, B / 2, BILJET.y + BILJET.h / 2, 210, '#FFD88A', 0.22);
    }
    g.fillStyle = '#6E5038'; g.fillRect(0, ty, B, 4);
    g.fillStyle = '#20160F'; g.fillRect(0, ty + 4, B, 2);
    // de bak voor afgekeurd links en de stapel goed rechts (waar de biljetten heen vliegen)
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(4, VAK.y + VAK.h - 2, B - 8, 4);
    // knoppen
    knop(g, KNOP.links.x, 'Afkeuren', '1', K.gezocht, true);
    knop(g, KNOP.rechts.x, 'Goed', '2', K.geld, false);
  }
  function knop(g, x, tekst, toets, kl, links) {
    const y = KNOP.y, b = KNOP.links.b, h = KNOP.h;
    g.fillStyle = 'rgba(0,0,0,0.5)'; rond(g, x + 3, y + 4, b, h, 14); g.fill();
    g.fillStyle = K.vlak2; rond(g, x, y, b, h, 14); g.fill();
    g.strokeStyle = kl; g.lineWidth = 2.5; rond(g, x + 1.25, y + 1.25, b - 2.5, h - 2.5, 13); g.stroke();
    g.fillStyle = kl; g.font = `700 19px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(tekst, x + b / 2 + (links ? 10 : -10), y + h / 2 - 7);
    g.fillStyle = K.tekst2; g.font = `500 12px ${K.fTekst}`;
    g.fillText(links ? `toets ${toets} of ←` : `toets ${toets} of →`, x + b / 2 + (links ? 10 : -10), y + h / 2 + 15);
    // pijl
    g.fillStyle = kl; g.beginPath();
    const ax = links ? x + 22 : x + b - 22, ay = y + h / 2, d = links ? -1 : 1;
    g.moveTo(ax + d * 9, ay); g.lineTo(ax - d * 5, ay - 11); g.lineTo(ax - d * 5, ay + 11); g.closePath(); g.fill();
  }
  function tekenBiljetten(lijst) {
    return g => {
      for (const s of lijst) {
        g.save(); g.translate(4, PLAATS[s][1] + 4);
        if (s === 'waarde' || s === 'rommel') doos(g, s === 'waarde'); else biljet(g, s);
        g.restore();
      }
    };
  }
  function tekenKop(g, set) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst; g.font = `600 14px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(set === 'lading' ? 'Waardevol of rommel?' : 'Echt biljet of vals?', B / 2, 47);
  }

  function pips(g, st) {
    const n = st.rondes, tussen = n > 10 ? 15 : 19, r = n > 10 ? 5 : 6, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = K.bgDiep; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u === 'raak' ? K.geld : K.gezocht;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }

  function soortVan(v) { return v.ding ? (v.echt ? 'waarde' : 'rommel') : v.echt ? 'echt' : v.fout; }

  // het biljet of de doos op (x, y), met nummer of opschrift, schaal s en draai r
  function stuk(g, tk, v, x, y, s, r, alfa) {
    const soort = soortVan(v), [laag, ly] = PLAATS[soort];
    const lg = tk.laag(laag), ls = lg.width / B;
    g.save();
    g.globalAlpha = alfa;
    g.translate(x + BILJET.b / 2, y + BILJET.h / 2); g.rotate(r); g.scale(s, s); g.translate(-BILJET.b / 2, -BILJET.h / 2);
    g.drawImage(lg, 0, ly * ls, (BILJET.b + 14) * ls, (BILJET.h + 14) * ls, -4, -4, BILJET.b + 14, BILJET.h + 14);
    if (v.ding) {
      g.fillStyle = '#2A2118'; g.font = `800 ${v.ding.length > 12 ? 19 : 24}px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(v.ding.toUpperCase(), BILJET.b / 2 + 4, 67);
    } else if (v.nummer) {
      g.fillStyle = soort === 'kleur' ? GRIJS.inkt : BILJ.inkt; g.font = `600 11px ${K.fTekst}`; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.fillText(v.nummer, BILJET.b - 40, BILJET.h - 12);
    }
    g.restore();
  }

  function stempel(g, tekst, kl, x, y) {
    g.save();
    g.translate(x, y); g.rotate(-0.16);
    g.font = `800 24px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tb = g.measureText(tekst).width + 26;
    g.fillStyle = 'rgba(10,17,21,0.82)'; rond(g, -tb / 2, -20, tb, 40, 6); g.fill();
    g.strokeStyle = kl; g.lineWidth = 3; rond(g, -tb / 2, -20, tb, 40, 6); g.stroke();
    g.fillStyle = kl; g.fillText(tekst, 0, 1);
    g.restore();
  }

  function tijdbalk(g, rest) {
    const { x, y, b, h } = TIJD;
    g.fillStyle = K.bgDiep; rond(g, x - 2, y - 2, b + 4, h + 4, 5); g.fill();
    g.fillStyle = K.vlak3; rond(g, x, y, b, h, 4); g.fill();
    if (rest == null) return;
    const vol = Math.max(0, Math.round(b * rest));
    if (vol > 0) { g.fillStyle = rest > 0.25 ? K.messing : K.gezocht; rond(g, x, y, vol, h, 4); g.fill(); }
  }

  // het vak van het biljet: de tafel uit de laag, dan wat er ligt of vliegt
  function vak(g, tk, spel, st, l, t) {
    const ls = tk.laag('drukkerij').width / B;
    g.drawImage(tk.laag('drukkerij'), VAK.x * ls, VAK.y * ls, VAK.b * ls, VAK.h * ls, VAK.x, VAK.y, VAK.b, VAK.h);
    const uit = l && l.soort !== 'wacht' && st.fase !== 'ronde' && l.vraag ? l : null;
    const leeftijd = uit ? (st.fase === 'klaar' ? 0 : t - uit.t) : 1e9;
    let bewegend = false;
    // het vorige biljet: eerst stil met stempel, dan weg naar links (afgekeurd) of rechts (goed)
    if (uit) {
      const kant = uit.gekozen === 1 ? 1 : uit.gekozen === 0 ? -1 : 0;
      const f = st.fase === 'klaar' ? 0 : Math.max(0, Math.min(1, (leeftijd - 160) / UIT_MS));
      const e = f * f;
      if (f < 1) {
        stuk(g, tk, uit.vraag, BILJET.x + kant * e * 300, BILJET.y + (kant === 0 ? e * 200 : e * 60), 1 - 0.3 * e, kant * e * 0.5, 1 - e * 0.6);
        if (uit.gekozen != null) {
          const ja = uit.gekozen === 1, tekst = ja ? L.SETS[st.set].ja : L.SETS[st.set].nee;
          stempel(g, tekst, ja ? K.geld : K.gezocht, B / 2 + kant * e * 300, BILJET.y + BILJET.h / 2 + e * 60);
        }
        bewegend = f > 0;
      }
      if (uit.soort !== 'raak') {                                                  // wat er echt aan de hand was
        const v = uit.vraag, T = L.SETS[st.set];
        let tekst = v.echt ? T.foutNee : T.foutJa;
        if (uit.soort === 'tijd') tekst = 'Te lang gewacht';
        if (!v.echt && v.fout) tekst += ': ' + L.FOUTEN.find(x => x.id === v.fout).woord.toLowerCase();
        g.fillStyle = K.gezocht; g.font = `700 14px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(tekst, B / 2, BILJET.y - 10);
      }
    }
    // het nieuwe biljet: valt in de laatste 150 ms van de pauze van boven op de tafel
    if (st.fase !== 'klaar') {
      const tot = st.begin - t;
      if (tot <= IN_MS) {
        const f = Math.max(0, Math.min(1, 1 - tot / IN_MS)), e = 1 - (1 - f) * (1 - f);
        stuk(g, tk, st.vraag, BILJET.x, BILJET.y - (1 - e) * 120, 1, (1 - e) * 0.08 + st.vraag.kant * 0.004, e);
        bewegend = bewegend || f < 1;
      }
    }
    return bewegend;
  }

  // ---- jij in beweging (B2, 19 december). Rust: over de tafel gebogen, handen op het blad, je kijkt naar het biljet. Afkeuren:
  // de hand veegt het weg (even terug, dan opzij en uit). Goed: je tikt het met twee vingers aan en knikt. Raak: een korte knik.
  // Mis: hij schiet terug, schouders op. Klaar: rechtop. Jij kijkt naar rechts, naar het biljet (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { keur: 240, raak: 300, mis: 420 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const TAFEL = { l: V(6, 8, 0), r: V(-10, 6, -2), al: A(40, 40, 'los'), ar: A(34, 46, 'los'), buig: 22, kop: -14, draai: 2 };
    const cel = { w: 0.6, h: 1.03, ax: 0.5 };
    Pb.beweging('sort-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: TAFEL }] });
    Pb.beweging('sort-weg', { kant: 'zij', n: 3, duur: DUUR.keur, cel, sleutels: [
      { t: 0, h: m(TAFEL, { al: A(30, 70, 'los') }) }, { t: 0.5, h: m(TAFEL, { al: A(66, 10, 'los'), buig: 26, draai: 8 }), in: 'aanzet' },
      { t: 1, h: m(TAFEL, { al: A(50, 20, 'los'), buig: 24 }), in: 'uitloop' }] });
    Pb.beweging('sort-goed', { kant: 'zij', n: 3, duur: DUUR.keur, cel, sleutels: [
      { t: 0, h: m(TAFEL, { al: A(44, 70, 'los'), buig: 20 }) }, { t: 0.5, h: m(TAFEL, { al: A(52, 26, 'vuist'), buig: 26, kop: -18 }), in: 'aanzet' },
      { t: 1, h: TAFEL, in: veer }] });
    Pb.beweging('sort-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [{ t: 0, h: m(TAFEL, { kop: -22 }) }, { t: 1, h: TAFEL, in: veer }] });
    Pb.beweging('sort-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: TAFEL }, { t: 0.35, h: m(TAFEL, { al: A(20, 96, 'los'), ar: A(14, 90, 'los'), buig: 4, kop: -4, draai: -4 }), in: 'uitloop' },
      { t: 1, h: m(TAFEL, { buig: 16, kop: -20, al: A(30, 50, 'vuist') }), in: 'aanUit' }] });
    Pb.beweging('sort-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-2, 20, 'vuist'), ar: A(-6, 16, 'vuist'), buig: -2, kop: 4 } }] });
    return true;
  }
  const RIJ_NIEUW = ['sort-rust', 'sort-weg', 'sort-goed', 'sort-raak', 'sort-mis', 'sort-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return 'zij:0';
    const uit = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
    if (st.fase === 'klaar') return 'sort-klaar:0';
    if (!uit) return 'sort-rust:0';
    const ms = t - uit.t, gekozen = uit.gekozen != null;
    if (gekozen && ms < DUUR.keur) return Pb.beeldOp(uit.gekozen === 1 ? 'sort-goed' : 'sort-weg', ms, tk.persoon);
    return Pb.beeldOp(uit.soort === 'raak' ? 'sort-raak' : 'sort-mis', ms - (gekozen ? DUUR.keur : 0), tk.persoon);
  }

  let bewoog = false;
  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = ''; vorigeBalk = -1; bewoog = false;
      tk.laag('drukkerij', tekenDrukkerij);
      tk.laag('bilj1', tekenBiljetten(['echt', 'vlek', 'scheef', 'kleur']));
      tk.laag('bilj2', tekenBiljetten(['hologram', 'waarde', 'rommel']));
      tk.laag('kop-biljet', g => tekenKop(g, 'biljet'));
      tk.laag('kop-lading', g => tekenKop(g, 'lading'));
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const ls = tk.laag('drukkerij').width / B;
      const jij = naamJij(tk, st, l, t);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${jij}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      const rest = spel.rest(t);
      const r = rest == null ? -2 : Math.round(rest * TIJD.b);
      // schuift er een biljet (na een keuze, of het nieuwe dat valt), dan het vak elk beeld; anders alleen de tijdbalk
      const uit = l && l.soort !== 'wacht' && st.fase !== 'ronde';
      const schuift = st.fase === 'pauze' && ((uit && t - l.t < 160 + UIT_MS + 20) || st.begin - t <= IN_MS + 20);
      if (sleutel === vorigeSleutel && !schuift && !bewoog) {
        if (r !== vorigeBalk) { vorigeBalk = r; tijdbalk(g, rest); }
        return;
      }
      if (sleutel !== vorigeSleutel) {
        vorigeSleutel = sleutel;
        g.drawImage(tk.laag('drukkerij'), 0, 0, B, H);
        if (tk.persoon) tk.persoon.teken(g, jij, JIJ_X, VLOER, LENGTE, BEW ? { spiegel: true } : undefined);
        // de rand van de tafel voor je benen
        g.drawImage(tk.laag('drukkerij'), 0, (TONEEL.y + TONEEL.h) * ls, B * ls, 8 * ls, 0, TONEEL.y + TONEEL.h, B, 8);
        // de knop die je koos licht op
        if (uit && l.gekozen != null) {
          const k = l.gekozen === 1 ? KNOP.rechts : KNOP.links, kl = l.gekozen === 1 ? K.geld : K.gezocht;
          g.fillStyle = kl; g.globalAlpha = 0.22; rond(g, k.x, KNOP.y, k.b, KNOP.h, 14); g.fill(); g.globalAlpha = 1;
        }
        const kop = tk.laag(st.set === 'lading' ? 'kop-lading' : 'kop-biljet');
        g.drawImage(kop, 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
        pips(g, st);
      }
      bewoog = vak(g, tk, spel, st, l, t);
      vorigeBalk = r; tijdbalk(g, rest);
    },
    hud(spel) {
      const st = spel.staat();
      return `${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('sort', {
    titel: 'Keuren',
    uitleg: {
      tekst: 'Keur elk biljet. Vals is een biljet met een inktvlek, scheef gedrukt, zonder kleur of zonder hologram: keur het af. Snel en goed levert het meest op.',
      toetsen: [['1, pijl links of tik links', 'afkeuren'], ['2, pijl rechts of tik rechts', 'goed'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'sort',
    acties: L.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
