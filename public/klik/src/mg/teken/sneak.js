/* mg/teken/sneak.js (M1-11): het beeld van Sluipen (logica in gedeeld/mg/sneak.js).
 *
 * Zijaanzicht van een winkel bij nacht. Jij staat achter een stapel dozen. Zoeklichten op een rail aan het plafond schuiven
 * van rechts naar links over de vloer; tussen twee lampen zit één donker gat. Stap als het gat over jouw streep ligt (de
 * messing streep naast de dozen). Het gat is precies zo breed als het venster: wat je ziet is wat telt. Na een druk blijven
 * de lampen even staan waar ze op dat moment waren, zodat je ziet hoeveel je ernaast zat; bij raak loop je door naar de
 * volgende dozen, bij mis sta je in het licht.
 *
 * Tekenen volgens ontwerp 02 §4.4 en de tekenstijl (06-karakter/10): achtergrond, dekking en kop zijn lagen die één keer
 * vooraf getekend worden; per beeld alleen plakken, de lampen, de streep, de uitslag en het eigen personage (sprites van
 * Persoon, vóór het spelen klaar). Eén licht van linksboven: harde schaduwband rechts en onder in twee tinten, omtrek in de
 * diepste tint. Geen verloop, filter of vervaging; tekst alleen in de lagen.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
// tekst-check: uitzondering-bestand streepje namen van css-variabelen (--lijn-sterk), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.sneak) return;

  const B = 360, H = 640;
  const VLOER = 468;                  // waar de voeten staan
  const SPELER_X = 92, LENGTE = 196;  // jij: anker tussen de voeten, lengte van 1,80 m in spel-eenheden
  const STREEP = 150;                 // de streep: hier moet het gat liggen
  const START = B + 90;               // midden van het gat bij het begin van een ronde (rechts buiten beeld)
  const RAIL = 112, KEGEL = 44, LAMP_AFSTAND = 76;
  const NIS_B = 136;                  // breedte van de nis waar jij staat; de lampen komen er niet
  const PERIODE = B;                  // de winkel herhaalt zich elke 360 eenheden (doorlopen na een goede stap)

  // ---- beeld: het palet van deze scène (kleurladders: licht, basis, schaduw, diep, omtrek) ----
  const MUUR = { l: '#26394A', b: '#1D2D3A', s: '#16232E', d: '#101A22', o: '#0B1318' };
  const HOUT = { l: '#7A6247', b: '#5E4B37', s: '#47382A', d: '#33281E', o: '#241B14' };
  const DOOS = { l: '#B48C5C', b: '#957249', s: '#77593A', d: '#5A422B', o: '#3D2C1C' };
  const RAILK = { l: '#5C6B74', b: '#45525A', s: '#343F46', d: '#262E33', o: '#191F23' };
  const VLOERK = { b: '#142028', voeg: '#1A2832', rand: '#22343F' };
  const WAREN = ['#3E6B8A', '#8A4E5C', '#4E8A6F', '#A8874A', '#6B5A9A', '#4F7F8F', '#9A6A3E'];
  const SLAGSCHADUW = '#0A1218';
  const NIS = { b: '#111B22', s: '#0C141A', balk: '#1A262E' };
  const LICHT = '#FFE29A';
  // het doek is altijd een nachtbeeld: in het thema Dag gelden voor de accenten de nachtwaarden van de tokens
  const NACHT = { bg: '#0E161B', diep: '#0A1115', vlak: '#152129', vlak3: '#243642', tekst: '#EEF0EA', tekst2: '#AAB7BC',
    messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', geld: '#8EE3A8', gezocht: '#F7716A', lijn: '#3A4F5C' };

  let K = null;                       // tokens, één keer gelezen in voorbereid
  function tokens() {
    const root = w.document.documentElement;
    const cs = w.getComputedStyle(root);
    if (root.getAttribute('data-thema') === 'dag') return Object.assign({}, NACHT, { font: (cs.getPropertyValue('--f-tekst') || '').trim() || 'system-ui, sans-serif' });
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return {
      bg: v('--bg', '#0E161B'), diep: v('--bg-diep', '#0A1115'), vlak: v('--vlak', '#152129'), vlak3: v('--vlak-3', '#243642'),
      tekst: v('--tekst', '#EEF0EA'), tekst2: v('--tekst-2', '#AAB7BC'), messing: v('--messing', '#E9B949'),
      messingLicht: v('--messing-licht', '#F6D27A'), messingDiep: v('--messing-diep', '#A97A22'), geld: v('--geld', '#8EE3A8'),
      gezocht: v('--gezocht', '#F7716A'), lijn: v('--lijn-sterk', '#3A4F5C'),
      font: v('--f-tekst', 'system-ui, sans-serif')
    };
  }

  // blok in de lichtregel: omtrek, basis, schaduwband rechts, diepe rand onder, licht langs boven en links
  function blok(g, x, y, b, h, L, slag) {
    if (slag) { g.fillStyle = SLAGSCHADUW; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = L.o; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = L.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = L.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = L.d; g.fillRect(x, y + h - 2, b, 2);
    g.fillStyle = L.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h - 2);
  }

  function tekenWinkel(g) {
    // muur
    g.fillStyle = MUUR.b; g.fillRect(0, 0, B, VLOER);
    g.fillStyle = MUUR.s; g.fillRect(0, RAIL + 8, B, 10);
    for (let x = 0; x < B; x += 90) { g.fillStyle = MUUR.l; g.fillRect(x, 0, 2, VLOER); g.fillStyle = MUUR.d; g.fillRect(x + 2, 0, 1, VLOER); }
    // twee stellingen per periode, met waren (binnen de periode, zodat het doorlopen naadloos is)
    let n = 0;
    for (const sx of [170, 264]) {
      const sb = 86, top = 168;
      g.fillStyle = SLAGSCHADUW; g.fillRect(sx + 6, top + 6, sb, VLOER - top - 6);
      blok(g, sx, top, sb, VLOER - top, HOUT);
      for (let r = 0; r < 4; r++) {
        const py = top + 14 + r * 70;
        g.fillStyle = HOUT.d; g.fillRect(sx + 6, py, sb - 12, 58);
        let px = sx + 10;
        while (px < sx + sb - 18) {
          const pb = 11 + (n * 7) % 9, ph = 22 + (n * 11) % 26;
          const c = WAREN[n % WAREN.length];
          g.fillStyle = '#0D151B'; g.fillRect(px + 2, py + 58 - ph + 2, pb, ph - 2);
          g.fillStyle = c; g.fillRect(px, py + 58 - ph, pb, ph);
          g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(px, py + 58 - ph, 2, ph);
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + pb - 3, py + 58 - ph, 3, ph);
          px += pb + 3; n++;
        }
        blok(g, sx + 4, py + 58, sb - 8, 6, HOUT);
      }
    }
    // bewakingscamera aan de muur
    blok(g, 326, 140, 8, 22, RAILK);
    blok(g, 300, 150, 34, 16, RAILK, 4);
    g.fillStyle = '#05090C'; g.fillRect(296, 153, 6, 10);
    g.fillStyle = '#F7716A'; g.fillRect(328, 153, 3, 3);
    // plafondrail boven het gangpad
    blok(g, NIS_B, RAIL - 8, B - NIS_B, 8, RAILK);
    // vloer met voegen
    g.fillStyle = VLOERK.b; g.fillRect(0, VLOER, B, H - VLOER);
    g.fillStyle = VLOERK.rand; g.fillRect(0, VLOER, B, 2);
    g.fillStyle = VLOERK.voeg;
    for (let x = 0; x < B; x += 60) g.fillRect(x, VLOER + 2, 1, 60);
    g.fillRect(0, VLOER + 62, B, 1);
    for (let x = 30; x < B; x += 60) g.fillRect(x, VLOER + 63, 1, 80);
    // de nis waar jij staat: donkerder, met een overstek waar het licht niet onder komt
    g.fillStyle = NIS.b; g.fillRect(0, RAIL - 8, NIS_B, VLOER - RAIL + 8);
    g.fillStyle = NIS.s; g.fillRect(NIS_B - 10, RAIL - 8, 10, VLOER - RAIL + 8);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, VLOER, NIS_B, 40);
    blok(g, -2, RAIL - 20, NIS_B + 8, 26, MUUR, 5);
    blok(g, NIS_B - 6, RAIL - 20, 12, VLOER - RAIL + 20, MUUR, 0);
  }

  // dozen voor jou (dekking): over je benen heen, je hoofd en schouders blijven zichtbaar
  function tekenDekking(g) {
    const x0 = 44;
    g.fillStyle = SLAGSCHADUW; g.fillRect(x0 + 8, VLOER - 4, 104, 10);
    blok(g, x0, VLOER - 52, 98, 52, DOOS, 6);
    blok(g, x0 + 10, VLOER - 96, 74, 44, DOOS, 6);
    for (const [bx, by, bb] of [[x0, VLOER - 52, 98], [x0 + 10, VLOER - 96, 74]]) {
      g.fillStyle = DOOS.d; g.fillRect(bx + Math.round(bb / 2) - 1, by + 2, 3, 16);   // plakband
      g.fillStyle = DOOS.s; g.fillRect(bx + 8, by + 24, 20, 3);
    }
    // voorgrond: de bovenkant van een lage stelling vlak voor je, met waren als donkere vormen (diepte, en rust onder de melding)
    const y0 = 574;
    let n = 3;
    for (let x = 4; x < B - 10; ) {
      const pb = 14 + (n * 5) % 12, ph = 14 + (n * 7) % 22;
      g.fillStyle = '#0B1218'; g.fillRect(x + 3, y0 - ph + 3, pb, ph);
      g.fillStyle = ['#1C2A35', '#23303A', '#1A2630', '#26343F'][n % 4]; g.fillRect(x, y0 - ph, pb, ph);
      g.fillStyle = '#2E3F4B'; g.fillRect(x, y0 - ph, pb - 4, 2); g.fillRect(x, y0 - ph, 2, ph);
      x += pb + 4 + (n % 3) * 3; n++;
    }
    g.fillStyle = HOUT.o; g.fillRect(0, y0 - 1, B, H - y0 + 1);
    g.fillStyle = HOUT.d; g.fillRect(0, y0, B, H - y0);
    g.fillStyle = HOUT.s; g.fillRect(0, y0, B, 10);
    g.fillStyle = HOUT.b; g.fillRect(0, y0, B, 3);
    for (let x = 60; x < B; x += 120) { g.fillStyle = '#E9E2CC'; g.fillRect(x, y0 + 14, 26, 10); g.fillStyle = '#B9B09A'; g.fillRect(x + 20, y0 + 14, 6, 10); }
  }

  function tekenKop(g) {
    g.fillStyle = K.diep; g.fillRect(0, 0, B, 70);
    g.fillStyle = K.lijn; g.fillRect(0, 70, B, 1);
    g.fillStyle = K.tekst2;
    g.font = `600 13px ${K.font}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Stap als het donkere gat op je streep ligt', B / 2, 54);
  }

  function tekenGezien(g) {
    // "gezien": een uitroepteken in een ruit boven je hoofd, in de kleur van gevaar
    const x = SPELER_X, y = VLOER - LENGTE - 26;
    g.fillStyle = SLAGSCHADUW;
    g.beginPath(); g.moveTo(x + 3, y - 15); g.lineTo(x + 19, y + 3); g.lineTo(x + 3, y + 21); g.lineTo(x - 13, y + 3); g.closePath(); g.fill();
    g.fillStyle = K.gezocht;
    g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 16, y); g.lineTo(x, y + 18); g.lineTo(x - 16, y); g.closePath(); g.fill();
    g.fillStyle = K.diep; g.fillRect(x - 2, y - 9, 4, 11); g.fillRect(x - 2, y + 5, 4, 4);
  }

  // de rij lampen rond het gat c (midden), met het gat [c − a, c + b]; alleen boven het gangpad, niet in de nis
  function lampen(g, c, a, b, alpha, precies) {
    if (alpha <= 0) return;
    const gl = c - a, gr = c + b, x0 = NIS_B;
    g.save();
    g.beginPath(); g.rect(x0, 0, B - x0, H); g.clip();
    // licht op de vloer: alles behalve het gat
    g.globalAlpha = 0.5 * alpha;
    g.fillStyle = LICHT;
    if (gl > x0) g.fillRect(x0, VLOER, Math.min(B, gl) - x0, 42);
    if (gr < B) g.fillRect(Math.max(x0, gr), VLOER, B - Math.max(x0, gr), 42);
    // de kegels: links en rechts van het gat, de buitenste rand van elke kegel op de rand van het gat
    g.globalAlpha = 0.15 * alpha;
    const kegel = x => {
      g.beginPath(); g.moveTo(x - 8, RAIL + 10); g.lineTo(x + 8, RAIL + 10); g.lineTo(x + KEGEL, VLOER + 42); g.lineTo(x - KEGEL, VLOER + 42); g.closePath(); g.fill();
    };
    const xs = [];
    for (let x = gl - KEGEL; x > x0 - KEGEL; x -= LAMP_AFSTAND) xs.push(x);
    for (let x = gr + KEGEL; x < B + KEGEL; x += LAMP_AFSTAND) xs.push(x);
    for (const x of xs) kegel(x);
    // de lampen zelf op de rail
    g.globalAlpha = alpha;
    for (const x of xs) {
      const xi = Math.round(x);
      if (xi < x0 + 8) continue;
      g.fillStyle = RAILK.o; g.fillRect(xi - 11, RAIL - 2, 22, 14);
      g.fillStyle = RAILK.b; g.fillRect(xi - 10, RAIL - 1, 20, 12);
      g.fillStyle = RAILK.s; g.fillRect(xi + 4, RAIL - 1, 6, 12);
      g.fillStyle = LICHT; g.fillRect(xi - 7, RAIL + 9, 14, 3);
    }
    // de randen van het gat: een dunne lichte lijn, en de precieze kern als een donkerder vak in het midden
    g.fillStyle = LICHT;
    g.fillRect(Math.round(gl) - 1, VLOER, 2, 42);
    g.fillRect(Math.round(gr) - 1, VLOER, 2, 42);
    if (precies) {
      g.globalAlpha = 0.5 * alpha;
      g.fillStyle = '#05090C';
      g.fillRect(Math.round(c - precies), VLOER + 2, Math.max(2, Math.round(2 * precies)), 38);
    }
    g.restore();
  }

  // de streep: waar het gat moet liggen als je stapt
  function streep(g, kleur) {
    g.fillStyle = SLAGSCHADUW; g.fillRect(STREEP - 1, VLOER + 2, 4, 44);
    g.fillStyle = kleur; g.fillRect(STREEP - 2, VLOER - 2, 4, 44);
    g.beginPath(); g.moveTo(STREEP - 8, VLOER + 50); g.lineTo(STREEP + 8, VLOER + 50); g.lineTo(STREEP, VLOER + 40); g.closePath(); g.fill();
  }

  function pips(g, st) {
    const n = st.rondes, r = 7, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAGSCHADUW; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : (u === 'precies' || u === 'raak') ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (u === 'precies') { g.fillStyle = K.diep; g.fillRect(x - 2, y - 2, 4, 4); }
    }
  }

  // vakken van het doek: de strook van het gangpad, de dozen en de voorgrond (alleen die stukken worden geplakt)
  const GANG = { x: NIS_B, y: RAIL - 10, b: B - NIS_B, h: VLOER + 56 - (RAIL - 10) };
  const DOZEN = { x: 0, y: VLOER - 110, b: 170, h: 120 };
  const VOOR = { x: 0, y: 530, b: B, h: H - 530 };
  let vorigeSleutel = '', vorigeAlpha = 0;
  const SCHUIF_MS = 200;              // zo lang blijven de lampen stilstaan na een raak, dan loop je door

  const teken = {
    voorbereid(tk) {
      K = tokens();
      vorigeSleutel = ''; vorigeAlpha = 0;
      tk.laag('winkel', tekenWinkel);
      tk.laag('dekking', tekenDekking);
      tk.laag('kop', tekenKop);
      tk.laag('gezien', tekenGezien);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat();
      const l = st.laatste;
      const pauzeMs = tk.st.pauze * 1000;
      const goed = x => x === 'precies' || x === 'raak';
      // het gat: midden c, links a en rechts b (de vensters maal de snelheid van deze ronde)
      const gat = (p, begin, doel, bron) => {
        const v = (START - STREEP) / Math.max(1, doel - begin), ven = spel.venster(bron);
        return { c: p == null ? -400 : STREEP + p * (START - STREEP), a: ven.vroeg * v, b: ven.laat * v, pr: ven.precies * v };
      };
      let G = null, alpha = 0, schuif = 0, gezien = false, loop = -1, toonPrecies = false;
      if (st.fase === 'ronde') {
        G = gat(spel.gat(t), st.begin, st.doel, tk.telefoon ? 'tik' : 'toets');
        alpha = Math.min(1, (t - st.begin) / 220);
        toonPrecies = true;
      } else if (l && l.soort !== 'wacht' && (l.ronde === st.ronde - 1 || st.fase === 'klaar')) {
        // de uitslag van de vorige ronde: de lampen staan stil waar ze bij de druk waren
        const leeftijd = t - l.t;
        G = gat(l.gat, l.rondeBegin, l.rondeDoel, l.bron || (tk.telefoon ? 'tik' : 'toets'));
        if (goed(l.soort) && st.fase !== 'klaar') {
          alpha = leeftijd < SCHUIF_MS ? 1 : Math.max(0, 1 - (leeftijd - SCHUIF_MS) / 160);
          schuif = Math.max(0, Math.min(1, (leeftijd - SCHUIF_MS) / Math.max(1, pauzeMs - SCHUIF_MS)));
          loop = Math.floor(leeftijd / 62);
        } else {
          alpha = 1;
          gezien = !goed(l.soort);
        }
      }
      // wereld: de winkel schuift één periode door bij een goede stap (rustig in en uit)
      const e = schuif < 0.5 ? 2 * schuif * schuif : 1 - 2 * (1 - schuif) * (1 - schuif);
      const off = Math.round(e * PERIODE) % PERIODE;
      const winkel = tk.laag('winkel'), ls = winkel.width / B;
      const plak = laag => {
        if (off === 0) { g.drawImage(laag, 0, 0, B, H); return; }
        g.drawImage(laag, off * ls, 0, (B - off) * ls, laag.height, 0, 0, B - off, H);
        g.drawImage(laag, 0, 0, off * ls, laag.height, B - off, 0, off, H);
      };
      const stuk = (laag, y, h) => g.drawImage(laag, 0, y * ls, B * ls, h * ls, 0, y, B, h);
      const vak = (laag, r) => g.drawImage(laag, r.x * ls, r.y * ls, r.b * ls, r.h * ls, r.x, r.y, r.b, r.h);
      const na = l && l.soort !== 'wacht' && st.fase !== 'ronde';
      const kleurStreep = gezien ? K.gezocht : na && goed(l.soort) ? K.geld : K.messing;
      // alleen tekenen wat beweegt: bij een wissel (ronde, uitslag, doorlopen, nieuwe maat) het hele doek; anders alleen
      // de strook van het gangpad waar de lampen schuiven (de nis, jij, de kop en de voorgrond blijven staan)
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel === vorigeSleutel && !(schuif > 0 && schuif < 1)) {
        if (!G || (alpha <= 0 && vorigeAlpha <= 0) || (st.fase !== 'ronde' && alpha === vorigeAlpha)) return;
        vorigeAlpha = alpha;
        vak(winkel, GANG);
        lampen(g, G.c, G.a, G.b, alpha, toonPrecies ? G.pr : 0);
        vak(tk.laag('dekking'), GANG);
        streep(g, kleurStreep);
        return;
      }
      vorigeSleutel = schuif > 0 && schuif < 1 ? '' : sleutel;
      vorigeAlpha = alpha;
      plak(winkel);
      if (G && alpha > 0) lampen(g, G.c - off, G.a, G.b, alpha, toonPrecies ? G.pr : 0);
      // jij
      if (tk.persoon) {
        let naam = 'zij:0';
        if (gezien) naam = 'staan:0';
        else if (loop >= 0 && schuif > 0 && schuif < 1) naam = 'lopen:' + (loop % 8);
        tk.persoon.teken(g, naam, SPELER_X, VLOER + 2, LENGTE);
        if (gezien) {                                   // in het licht: de bundel valt over je heen
          g.globalAlpha = 0.2; g.fillStyle = K.messingLicht;
          g.beginPath(); g.moveTo(SPELER_X - 8, RAIL + 10); g.lineTo(SPELER_X + 8, RAIL + 10); g.lineTo(SPELER_X + KEGEL, VLOER + 40); g.lineTo(SPELER_X - KEGEL, VLOER + 40); g.closePath(); g.fill();
          g.globalAlpha = 1;
        }
      }
      if (off === 0) { vak(tk.laag('dekking'), DOZEN); vak(tk.laag('dekking'), VOOR); } else plak(tk.laag('dekking'));
      streep(g, kleurStreep);
      if (gezien) stuk(tk.laag('gezien'), VLOER - LENGTE - 50, 50);
      stuk(tk.laag('kop'), 0, 72);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('sneak', {
    titel: 'Sluipen',
    uitleg: {
      tekst: 'Lampen schuiven over de vloer. Stap als het donkere gat precies op je streep ligt. Te vroeg of te laat en je staat in het licht.',
      toetsen: [['Spatie, Enter of tik', 'stappen'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: 'sneak',
    doek: { breed: B, hoog: H },
    logica: w.OW.mg.sneak,
    teken,
    persoon: { rijen: ['zij', 'lopen', 'staan'], hoogte: LENGTE }
  });
})(globalThis);
