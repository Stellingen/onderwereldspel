/* mg/teken/grab.js (M1-10): het beeld van Grijpen (logica in gedeeld/mg/grab.js).
 *
 * Een terras bij avond. Jij staat links, rechts staat iemand met zijn tas op de stoel naast zich. Zolang hij naar je kijkt,
 * wijst zijn blik (een rode bundel) naar jou: wachten. Draait hij zich om, dan wordt de bundel groen en loopt boven zijn hoofd
 * een balk leeg: zo lang heb je om te grijpen. Het eerste deel van de balk is snel (precisiepunten). Na een druk blijft de
 * balk staan met een streep op het moment van je druk, zodat je ziet of je te vroeg, op tijd of te laat was.
 *
 * Mensen komen alleen uit de sprites van Persoon: jij uit het raamwerk (je eigen personage), het doelwit uit hetzelfde
 * model met een vaste andere persoon (Persoon.willekeurig op een vast zaad, rol doelwit), vooraf gebouwd in voorbereid.
 * Tekenen volgens ontwerp 02 §4.4 en de tekenstijl (06-karakter/10): lagen vooraf, per beeld plakken en wat beweegt;
 * één licht van linksboven, harde schaduw in twee tinten, geen verloop, filter of vervaging, tekst alleen in de lagen.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
// tekst-check: uitzondering-bestand streepje namen van css-variabelen (--lijn-sterk), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.grab) return;

  const B = 360, H = 640;
  const VLOER = 492;
  const JIJ_X = 84, HIJ_X = 268, LENGTE = 224;
  const TAS = { x: 186, y: VLOER - 86 };          // de tas op de stoel naast hem
  const BALK = { x: HIJ_X - 62, y: VLOER - LENGTE - 50, b: 124, h: 12 };
  const VLUCHT = { x: 30, y: VLOER - 180, b: 200, h: 150 };   // het vak waarin de tas naar jou vliegt
  const ZAAD_DOELWIT = 4207;                       // vast zaad: altijd dezelfde voorbijganger

  // ---- beeld: het palet van deze scène (kleurladders: licht, basis, schaduw, diep, omtrek) ----
  const GEVEL = { l: '#2E3F4D', b: '#243340', s: '#1B2732', d: '#131C24', o: '#0D1419' };
  const STEEN = { l: '#3A2E2A', b: '#2E2421', s: '#241C1A', d: '#1A1413', o: '#120E0D' };
  const RAAM = { l: '#FFD98A', b: '#E9B65A', s: '#B98538', d: '#7A5524', o: '#3B2914' };
  const LUIFEL = ['#7C2E36', '#D9CBB0'];
  const STOEL = { l: '#4C5B66', b: '#3A4750', s: '#2B353C', d: '#1E252A', o: '#14191D' };
  const STOEP = { b: '#1A242C', voeg: '#212D36', rand: '#2B3944' };
  const TASSEN = [
    { l: '#D7744F', b: '#B65A39', s: '#8E432A', d: '#64301E', o: '#3E1E12' },
    { l: '#5E8FB8', b: '#456F94', s: '#345673', d: '#243D52', o: '#162533' },
    { l: '#7FAE73', b: '#5F8F55', s: '#476E40', d: '#314C2C', o: '#1E2F1B' },
    { l: '#C9A0D9', b: '#A47CB6', s: '#7D5C8C', d: '#553E60', o: '#352639' },
    { l: '#D9C27A', b: '#B89F55', s: '#8E7A40', d: '#63552C', o: '#3D341B' }
  ];
  const SLAGSCHADUW = '#0A1116';
  const NACHT = { diep: '#0A1115', vlak3: '#243642', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A',
    geld: '#8EE3A8', gezocht: '#F7716A', lijn: '#3A4F5C' };

  let K = null;
  let hij = null;                                   // sprites van het doelwit
  let vorigeSleutel = '';                           // wat er in het vorige beeld stond (alleen tekenen wat verandert)

  function tokens() {
    const root = w.document.documentElement, cs = w.getComputedStyle(root);
    const font = (cs.getPropertyValue('--f-tekst') || '').trim() || 'system-ui, sans-serif';
    if (root.getAttribute('data-thema') === 'dag') return Object.assign({ font }, NACHT);   // het doek is altijd een nachtbeeld
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return { font, diep: v('--bg-diep', NACHT.diep), vlak3: v('--vlak-3', NACHT.vlak3), tekst2: v('--tekst-2', NACHT.tekst2),
      messing: v('--messing', NACHT.messing), messingLicht: v('--messing-licht', NACHT.messingLicht), geld: v('--geld', NACHT.geld),
      gezocht: v('--gezocht', NACHT.gezocht), lijn: v('--lijn-sterk', NACHT.lijn) };
  }

  function blok(g, x, y, b, h, L, slag) {
    if (slag) { g.fillStyle = SLAGSCHADUW; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = L.o; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = L.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = L.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = L.d; g.fillRect(x, y + h - 2, b, 2);
    g.fillStyle = L.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h - 2);
  }

  function tekenStraat(g) {
    // gevel met baksteenvoegen
    g.fillStyle = STEEN.b; g.fillRect(0, 70, B, VLOER - 70);
    g.fillStyle = STEEN.d;
    for (let y = 78, r = 0; y < VLOER; y += 12, r++) {
      g.fillRect(0, y, B, 1);
      for (let x = (r % 2) * 14; x < B; x += 28) g.fillRect(x, y - 11, 1, 11);
    }
    // twee ramen met warm licht en een luifel
    // één raam tussen jullie in (jullie hoofden staan tegen de donkere muur) en een deur rechts
    const rx = 124, rb = 112;
    blok(g, rx, 160, rb, 150, GEVEL, 6);
    blok(g, rx + 10, 170, rb - 20, 130, RAAM);
    g.fillStyle = RAAM.s; g.fillRect(rx + rb / 2 - 2, 170, 4, 130); g.fillRect(rx + 10, 232, rb - 20, 4);
    g.fillStyle = 'rgba(255,240,200,0.16)'; g.fillRect(rx + 10, 300, rb - 20, 6);
    blok(g, 322, 176, 52, VLOER - 176, GEVEL, 6);
    g.fillStyle = GEVEL.d; g.fillRect(330, 186, 30, VLOER - 196);
    g.fillStyle = RAAM.b; g.fillRect(328, 300, 4, 14);
    for (let x = 0, i = 0; x < B; x += 24, i++) {
      g.fillStyle = LUIFEL[i % 2]; g.fillRect(x, 112, 24, 26);
      g.beginPath(); g.moveTo(x, 138); g.lineTo(x + 24, 138); g.lineTo(x + 12, 148); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 132, B, 6);
    g.fillStyle = SLAGSCHADUW; g.fillRect(0, 148, B, 4);
    // stoep
    g.fillStyle = STOEP.b; g.fillRect(0, VLOER, B, H - VLOER);
    g.fillStyle = STOEP.rand; g.fillRect(0, VLOER, B, 2);
    g.fillStyle = STOEP.voeg;
    for (let x = 0; x < B; x += 48) g.fillRect(x, VLOER + 2, 1, 70);
    // stoeprand en straat met een rijstrook, en een fietsenrek als voorgrond
    const rand = VLOER + 74;
    g.fillStyle = '#3A4650'; g.fillRect(0, rand, B, 8);
    g.fillStyle = '#4C5A64'; g.fillRect(0, rand, B, 2);
    g.fillStyle = '#121A20'; g.fillRect(0, rand + 8, B, H - rand - 8);
    g.fillStyle = '#C9C2A8'; for (let x = 10; x < B; x += 70) g.fillRect(x, rand + 34, 36, 4);
    for (const fx of [24, 300]) {
      g.strokeStyle = '#0A1116'; g.lineWidth = 6;
      g.beginPath(); g.arc(fx + 22, rand + 4, 18, Math.PI, 0); g.stroke();
      g.strokeStyle = STOEL.l; g.lineWidth = 4;
      g.beginPath(); g.arc(fx + 20, rand + 2, 18, Math.PI, 0); g.stroke();
    }
    // de stoel van de tas (achterkant en zitting); de tas zelf beweegt en komt per beeld
    const sx = TAS.x - 26;
    g.fillStyle = SLAGSCHADUW; g.fillRect(sx + 6, VLOER - 4, 58, 8);
    blok(g, sx + 46, VLOER - 120, 6, 120, STOEL);
    blok(g, sx, VLOER - 58, 52, 7, STOEL, 4);
    blok(g, sx + 4, VLOER - 52, 4, 52, STOEL);
    blok(g, sx + 40, VLOER - 52, 4, 52, STOEL);
    // grondschaduw van jullie twee
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(JIJ_X - 30, VLOER - 2, 60, 6); g.fillRect(HIJ_X - 30, VLOER - 2, 60, 6);
  }

  function tekenKop(g) {
    g.fillStyle = K.diep; g.fillRect(0, 0, B, 70);
    g.fillStyle = K.lijn; g.fillRect(0, 70, B, 1);
    g.fillStyle = K.tekst2;
    g.font = `600 13px ${K.font}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Grijp de tas zodra hij wegkijkt', B / 2, 54);
  }

  function tekenGezien(g) {
    const x = JIJ_X, y = VLOER - LENGTE - 30;
    g.fillStyle = SLAGSCHADUW;
    g.beginPath(); g.moveTo(x + 3, y - 15); g.lineTo(x + 19, y + 3); g.lineTo(x + 3, y + 21); g.lineTo(x - 13, y + 3); g.closePath(); g.fill();
    g.fillStyle = K.gezocht;
    g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 16, y); g.lineTo(x, y + 18); g.lineTo(x - 16, y); g.closePath(); g.fill();
    g.fillStyle = K.diep; g.fillRect(x - 2, y - 9, 4, 11); g.fillRect(x - 2, y + 5, 4, 4);
  }

  // de tas: een vlak met klep, hengsel en gesp in de lichtregel
  function tas(g, x, y, L, s) {
    s = s || 1;
    const b = Math.round(34 * s), h = Math.round(26 * s), x0 = Math.round(x - b / 2), y0 = Math.round(y - h);
    g.strokeStyle = L.o; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x0 + 6, y0 + 2); g.lineTo(x0 + b / 2, y0 - 14 * s); g.lineTo(x0 + b - 6, y0 + 2); g.stroke();
    blok(g, x0, y0, b, h, L, 3);
    g.fillStyle = L.s; g.fillRect(x0 + 1, y0 + 1, b - 2, Math.round(9 * s));
    g.fillStyle = L.l; g.fillRect(x0 + 2, y0 + 1, b - 12, 2);
    g.fillStyle = '#E9D9A6'; g.fillRect(Math.round(x0 + b / 2 - 3), y0 + Math.round(8 * s), 6, 5);
  }

  // de blik van het doelwit: een bundel vanaf zijn hoofd, naar jou (rood) of van je af (groen)
  function blik(g, naarJou, kleur, alpha) {
    const hx = HIJ_X + (naarJou ? -10 : 10), hy = VLOER - LENGTE * 0.9;
    const ver = naarJou ? JIJ_X - 40 : B + 20;
    g.globalAlpha = alpha;
    g.fillStyle = kleur;
    g.beginPath(); g.moveTo(hx, hy - 4); g.lineTo(ver, hy - 70); g.lineTo(ver, hy + 90); g.lineTo(hx, hy + 6); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }

  // oog boven zijn hoofd: open en rood als hij kijkt, dicht en groen als hij wegkijkt
  function oog(g, open, kleur) {
    const x = HIJ_X, y = BALK.y - 22;
    g.fillStyle = SLAGSCHADUW; g.fillRect(x - 15, y - 8, 32, 20);
    g.fillStyle = kleur; g.fillRect(x - 17, y - 10, 32, 20);
    g.fillStyle = K.diep;
    if (open) {
      g.beginPath(); g.ellipse(x - 1, y, 11, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = kleur; g.beginPath(); g.arc(x - 1, y, 3.5, 0, Math.PI * 2); g.fill();
    } else g.fillRect(x - 12, y - 1, 22, 3);
  }

  // de balk: hoe lang je nog hebt; het snelle deel apart; na een druk een streep op het moment van de druk
  function balk(g, deel, precies, druk, kleurDruk, leeg) {
    const { x, y, b, h } = BALK;
    // achterplaat voor oog en balk, zodat ze op elke achtergrond leesbaar zijn
    g.fillStyle = SLAGSCHADUW; g.fillRect(x - 10 + 4, y - 44 + 4, b + 20, h + 56);
    g.fillStyle = K.diep; g.fillRect(x - 10, y - 44, b + 20, h + 56);
    g.fillStyle = K.lijn; g.fillRect(x - 10, y - 44, b + 20, 1); g.fillRect(x - 10, y - 44, 1, h + 56);
    g.fillStyle = SLAGSCHADUW; g.fillRect(x + 3, y + 3, b, h);
    g.fillStyle = K.diep; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, h);
    // de tijd loopt van links (hij kijkt weg) naar rechts (hij kijkt terug); wat nog kan is groen, het snelle deel helder
    const pb = Math.round(b * precies);
    const cur = leeg ? b : Math.round(b * Math.max(0, Math.min(1, deel)));
    if (cur < b) {
      g.fillStyle = K.geld; g.globalAlpha = 0.5; g.fillRect(x + cur, y, b - cur, h); g.globalAlpha = 1;
      if (cur < pb) { g.fillStyle = K.geld; g.fillRect(x + cur, y, pb - cur, h); }
      g.fillStyle = '#F4F6F2'; g.fillRect(x + cur - 1, y - 3, 3, h + 6);
    }
    g.fillStyle = K.diep; g.fillRect(x + pb, y, 2, h);
    if (druk != null) {
      const dx = Math.round(x + Math.max(-0.08, Math.min(1.08, druk)) * b);
      g.fillStyle = K.diep; g.fillRect(dx - 3, y - 7, 6, h + 14);
      g.fillStyle = kleurDruk; g.fillRect(dx - 2, y - 6, 4, h + 12);
    }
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

  // sprites van het doelwit tekenen (zelfde vorm als het raamwerk voor jou)
  function tekenHij(g, naam, spiegel) {
    if (!hij) return;
    const b = hij.beelden[naam] || hij.beelden['zij:0'];
    const s = LENGTE / hij.H, x = HIJ_X, y = VLOER + 2;
    const dx = x - b.ax * s, dy = y - b.ay * s, dw = b.w * s, dh = b.h * s;
    if (spiegel) {
      g.save(); g.translate(x * 2, 0); g.scale(-1, 1);
      g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
      g.restore();
    } else g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
  }

  const goed = x => x === 'precies' || x === 'raak';

  const teken = {
    voorbereid(tk) {
      K = tokens();
      vorigeSleutel = '';
      tk.laag('straat', tekenStraat);
      tk.laag('kop', tekenKop);
      tk.laag('gezien', tekenGezien);
      // het doelwit: dezelfde tekenaar, een andere persoon op een vast zaad; nooit jouw sleutel
      const P = w.OW.Persoon;
      let zaad = ZAAD_DOELWIT, spec = P.spec(P.willekeurig(zaad, { rol: 'doelwit' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'doelwit' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      hij = P.spritesNu(spec, { H: P.spriteMaat(LENGTE * css, 1, dpr), rijen: ['zij', 'staan'] });
      hij.sleutel = spec.sleutel;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const R = spel.reactie(bron);
      const ls = tk.laag('straat').width / B;
      const k = spel.kijk(t, bron);
      const vorige = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;   // uitslag van de vorige ronde
      // na de laatste ronde stopt de lus meteen: teken dan de eindstand (tas bij jou) in plaats van het begin van de vlucht
      const leeftijd = !vorige ? 0 : st.fase === 'klaar' ? 300 : t - vorige.t;
      // tas: ligt op de stoel; na een raak vliegt hij in 240 ms naar jou toe
      const kleurTas = TASSEN[(st.ronde + (vorige ? -1 : 0) + TASSEN.length) % TASSEN.length];
      let tx = TAS.x, ty = TAS.y, tasZien = true;
      const vlucht = vorige && goed(vorige.soort) && leeftijd < 260;
      if (vorige && goed(vorige.soort)) {
        const f = Math.min(1, leeftijd / 240);
        tx = TAS.x + (JIJ_X + 22 - TAS.x) * f; ty = TAS.y - Math.sin(f * Math.PI) * 50 + (VLOER - 110 - TAS.y) * f;
        if (leeftijd > 420 && st.fase !== 'klaar') tasZien = false;
      }
      // zijn blik en houding, en die van jou
      let wegKijk = k.fase === 'weg';
      if (vorige) wegKijk = goed(vorige.soort) && (leeftijd < 260 || st.fase === 'klaar');
      const gezien = vorige && !goed(vorige.soort);
      const naamJij = gezien ? 'staan:0' : vlucht ? 'lopen:1' : 'zij:0';
      // alleen tekenen wat beweegt: bij een wissel het hele doek; tijdens de vlucht van de tas alleen het vak van de tas en
      // jou; tijdens het wegkijken alleen de balk met het oog (ze liggen op een eigen plaat); verder niets
      const sleutel = `${st.fase}|${st.ronde}|${k.fase}|${l ? l.id + l.soort : ''}|${wegKijk}|${naamJij}|${tasZien}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel === vorigeSleutel) {
        if (vlucht) {
          g.save(); g.beginPath(); g.rect(VLUCHT.x, VLUCHT.y, VLUCHT.b, VLUCHT.h); g.clip();
          g.drawImage(tk.laag('straat'), VLUCHT.x * ls, VLUCHT.y * ls, VLUCHT.b * ls, VLUCHT.h * ls, VLUCHT.x, VLUCHT.y, VLUCHT.b, VLUCHT.h);
          if (tk.persoon) tk.persoon.teken(g, naamJij, JIJ_X, VLOER + 2, LENGTE);
          tas(g, Math.round(tx), Math.round(ty), kleurTas, 1);
          g.restore();
        } else if (k.fase === 'weg' && !vorige) { balk(g, k.deel, R.precies / R.tot, null, null, false); oog(g, false, K.geld); }
        return;
      }
      vorigeSleutel = sleutel;
      g.drawImage(tk.laag('straat'), 0, 0, B, H);
      if (st.fase === 'ronde' || vorige) blik(g, !wegKijk, wegKijk ? K.geld : K.gezocht, gezien ? 0.26 : 0.16);
      tekenHij(g, gezien ? 'staan:0' : 'zij:0', !wegKijk);
      if (tasZien) tas(g, Math.round(tx), Math.round(ty), kleurTas, 1);
      // jij
      if (tk.persoon) tk.persoon.teken(g, naamJij, JIJ_X, VLOER + 2, LENGTE);
      if (gezien) g.drawImage(tk.laag('gezien'), 0, (VLOER - LENGTE - 60) * ls, B * ls, 60 * ls, 0, VLOER - LENGTE - 60, B, 60);
      // oog en balk boven zijn hoofd
      if (st.fase === 'ronde' || vorige) {
        if (vorige) {
          const L = vorige.L || R.tot;
          const druk = vorige.soort === 'tijd' ? null : (vorige.rt != null ? vorige.rt / L : null);
          balk(g, Math.min(1, druk == null ? 1 : druk), R.precies / L, vorige.soort === 'vroeg' ? -0.04 : druk,
            goed(vorige.soort) ? K.messingLicht : K.gezocht, vorige.soort === 'vroeg');
        } else balk(g, k.fase === 'weg' ? k.deel : 1, R.precies / R.tot, null, null, k.fase !== 'weg');
        oog(g, !wegKijk, wegKijk ? K.geld : K.gezocht);
      }
      g.drawImage(tk.laag('kop'), 0, 0, B * ls, 72 * ls, 0, 0, B, 72);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('grab', {
    titel: 'Grijpen',
    uitleg: {
      tekst: 'Rood: hij kijkt naar je, wacht. Groen: hij kijkt weg, grijp meteen. Te vroeg of te laat telt als mis.',
      toetsen: [['Spatie, Enter of tik', 'grijpen'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: 'grab',
    doek: { breed: B, hoog: H },
    logica: w.OW.mg.grab,
    teken,
    persoon: { rijen: ['zij', 'lopen', 'staan'], hoogte: LENGTE }
  });
})(globalThis);
