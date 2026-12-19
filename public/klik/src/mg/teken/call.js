/* mg/teken/call.js (M1-15): het beeld van het klus-minigame Bellen (logica in gedeeld/mg/call.js).
 *
 * Een telefoongesprek in beeld: boven de ander (buste uit hetzelfde model als jouw personage, op een vast zaad, nooit jouw
 * sleutel) met wat hij zegt in een ballon; daaronder jij (jouw eigen personage als buste, OW.Persoon.beeld) met het antwoord
 * dat je koos. Onderaan drie antwoordknoppen met 1, 2 en 3, en een balk die laat zien hoeveel tijd je nog hebt. De meter
 * Vertrouwen loopt op bij een goed antwoord en zakt bij een fout.
 *
 * Waarom een keuze goed of fout was: de gekozen knop wordt groen of rood, bij een fout staat het goede antwoord groen
 * omlijnd, de ander reageert (stemming en een korte zin) en de meter verschuift.
 *
 * Tekenen volgens ontwerp 02 §4.4: knoppen, kaders en kopjes zijn één vooraf getekende laag; alle teksten van het gesprek
 * en de bustes worden vóór het spelen klaargezet (in de uitleg). Per beeld alleen plakken, de balk, de meter en de uitslag.
 * Geen verloop, filter of vervaging; harde schaduw in twee tinten, licht van linksboven.
 */
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.call) return;
  const L = w.OW.mg.call;
  const V = L.VELD;
  const B = V.B, H = V.H;

  // kleuren van de nachtstand uit css/02-tokens.css
  const K = {
    bg: '#0E161B', diep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', opMessing: '#1D1505',
    geld: '#8EE3A8', gezocht: '#F7716A', gracht: '#2E6B58', grachtLicht: '#4E9C80'
  };
  const GOED_VLAK = '#1F4A35', FOUT_VLAK = '#5A2422';
  // tekst-check: uitzondering aanhalingsteken lettertypenamen voor het canvas, geen spelerstekst
  const FONT = '"Schibsted Grotesk", "SG-fb", system-ui, sans-serif';

  // maten (spel-eenheden)
  const ANDER = { x: 14, y: 66, m: 132 };                   // kader van de buste van de ander
  const BALLON = { x: 158, y: 66, b: 188, h: 132 };
  const JIJ = { x: 214, y: 254, m: 132 };
  // jij in je kader op dezelfde maat als de buste van de ander (132 op 236 eenheden van Man.KADER.buste, 0,56 px per eenheid):
  // lengte 450, de kruin 14 onder de bovenkant van je kader (M1, 19 december: eerst 300, anderhalf keer zo klein als hij)
  const JL = 450, JY = JIJ.y + 14 + Math.round(JL * 0.93);
  const MIJN = { x: 14, y: 270, b: 190, h: 112 };
  const METER = { x: 14, y: 220, b: 186 };
  const TIJD = { x: 62, y: 410, b: 284, h: 10 };

  function rr(g, x, y, b, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r);
    g.lineTo(x + b, y + h - r); g.quadraticCurveTo(x + b, y + h, x + b - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  // kaart met harde schaduw: slagschaduw rechtsonder, band rechts, licht linksboven
  function kaart(g, x, y, b, h, r, basis, band, licht) {
    g.fillStyle = 'rgba(4,8,10,0.6)'; rr(g, x + 4, y + 5, b, h, r); g.fill();
    g.save(); rr(g, x, y, b, h, r); g.clip();
    g.fillStyle = basis; g.fillRect(x, y, b, h);
    g.fillStyle = band; g.fillRect(x + b - 10, y, 10, h); g.fillRect(x, y + h - 4, b, 4);
    g.fillStyle = licht; g.fillRect(x, y, b, 2);
    g.restore();
  }
  function nieuw(b, h) {
    if (typeof w.OffscreenCanvas === 'function') return new w.OffscreenCanvas(Math.max(1, b), Math.max(1, h));
    const c = w.document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c;
  }
  function regels(g, t, max) {
    const woorden = String(t).split(' ');
    const uit = [];
    let r = '';
    for (const wd of woorden) {
      const p = r ? r + ' ' + wd : wd;
      if (g.measureText(p).width > max && r) { uit.push(r); r = wd; } else r = p;
    }
    if (r) uit.push(r);
    return uit;
  }
  // een tekstblok vooraf: links uitgelijnd, verticaal in het midden, maat zakt tot het past
  function blokTekst(t, b, h, maat, kleur, schaal, gewicht) {
    const c = nieuw(Math.round(b * schaal), Math.round(h * schaal));
    const g = c.getContext('2d');
    g.setTransform(schaal, 0, 0, schaal, 0, 0);
    let m = maat, rs;
    for (;;) {
      g.font = `${gewicht || 400} ${m}px ${FONT}`;
      rs = regels(g, t, b);
      if (rs.length * m * 1.3 <= h || m <= 11) break;
      m--;
    }
    g.fillStyle = kleur; g.textAlign = 'left'; g.textBaseline = 'middle';
    const r0 = h / 2 - (rs.length - 1) * m * 1.3 / 2;
    rs.forEach((r, i) => g.fillText(r, 0, Math.round(r0 + i * m * 1.3)));
    return c;
  }
  function andere(eigen) {
    const P = w.OW.Persoon;
    for (let z = 0; z < 40; z++) {
      const spec = P.spec(P.willekeurig('mg-call-' + z, { rol: 'gesprekspartner' }));
      if (spec.persoon !== eigen.persoon && spec.sleutel !== eigen.sleutel) return spec;
    }
    return null;
  }

  const staat = { tk: null, schaal: 1, gesprek: null, voor: null, teksten: null, ander: {}, jij: {} };

  // alle teksten van dit gesprek, één keer (in de uitleg, vóór het spelen)
  function klaarzetten(spel) {
    handen = null;
    const gs = spel.gesprek();
    const s = staat.schaal;
    staat.voor = spel;
    staat.versie = (staat.versie || 0) + 1;
    staat.gesprek = gs;
    staat.teksten = {
      wie: blokTekst('Je belt met: ' + gs.wie, 240, 24, 15, K.tekst2, s, 600),
      beurten: gs.beurten.map(b => ({
        vraag: blokTekst(b.vraag, BALLON.b - 28, BALLON.h - 24, 16, K.tekst, s, 600),
        knop: b.antwoorden.map(x => blokTekst(x, V.knoppen[0].b - 70, V.knoppen[0].h - 12, 15, K.tekst, s)),
        mijn: b.antwoorden.map(x => blokTekst(x, MIJN.b - 24, MIJN.h - 20, 14, K.tekst, s))
      })),
      goed: gs.goed.map(x => blokTekst(x, BALLON.b - 28, BALLON.h - 24, 16, K.geld, s, 600)),
      fout: gs.fout.map(x => blokTekst(x, BALLON.b - 28, BALLON.h - 24, 16, K.gezocht, s, 600)),
      stilte: blokTekst('Hallo? Ben je er nog?', BALLON.b - 28, BALLON.h - 24, 16, K.gezocht, s, 600)
    };
  }

  const teken = {
    // het eigen personage in beeld: de rechthoek van de laatste tekening (spel-eenheden), voor de test
    jij: null,
    voorbereid(tk) {
      bewegingen();
      staat.tk = tk;
      staat.schaal = tk.doek ? tk.doek.pixels().breed / B : 1;
      staat.voor = null;
      staat.sleutel = '';
      const P = w.OW.Persoon;
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      const maat = Math.round(ANDER.m * css);
      const eigen = tk.persoon.spec;
      staat.ander = {}; staat.jij = {};
      // lukt een buste niet, dan tekent beeld() een silhouet (ander) of je sprite van opzij (jij): het spel blijft speelbaar
      const bouw = (spec, stm, doel) => {
        try { P.beeld(spec, { beeld: 'buste', maat, dpr, stemming: stm }).then(b => { doel[stm] = b; }, () => {}); } catch (e) { /* terugval */ }
      };
      let ander = null;
      try { ander = andere(eigen); } catch (e) { ander = null; }
      if (ander) for (const stm of ['rustig', 'blij', 'boos']) bouw(ander, stm, staat.ander);
      for (const stm of ['rustig', 'blij', 'gespannen']) bouw(eigen, stm, staat.jij);

      tk.laag('achter', g => {
        g.fillStyle = K.bg; g.fillRect(0, 0, B, H);
        // kop: verbonden
        g.fillStyle = K.diep; g.fillRect(0, 0, B, 52);
        g.fillStyle = K.lijn; g.fillRect(0, 52, B, 2);
        g.fillStyle = K.geld; g.beginPath(); g.arc(22, 26, 6, 0, Math.PI * 2); g.fill();
        // sfeer (afwerkronde, MG.decor): de stad bij nacht vaag achter het gesprek
        if (MG.decor) {
          const D = MG.decor;
          g.save(); g.globalAlpha = 0.35; D.skyline(g, B, { basis: 300, hoog: 160, zaad: 44 }); g.restore();
          D.gloed(g, 90, 200, 160, '#FFC870', 0.08);
          D.gloed(g, 300, 400, 160, '#5AD1FF', 0.05);
          g.fillStyle = K.diep; g.fillRect(0, 0, B, 52);
          g.fillStyle = K.lijn; g.fillRect(0, 52, B, 2);
          g.fillStyle = K.geld; g.beginPath(); g.arc(22, 26, 6, 0, Math.PI * 2); g.fill();
        }
        // kaders van de bustes
        kaart(g, ANDER.x, ANDER.y, ANDER.m, ANDER.m, 14, K.vlak3, K.vlak2, K.lijnSterk);
        kaart(g, JIJ.x, JIJ.y, JIJ.m, JIJ.m, 14, K.vlak3, K.vlak2, K.lijnSterk);
        // ballon van de ander (punt naar links) en jouw ballon (punt naar rechts)
        kaart(g, BALLON.x, BALLON.y, BALLON.b, BALLON.h, 14, K.vlak2, K.vlak, K.lijnSterk);
        g.fillStyle = K.vlak2; g.beginPath(); g.moveTo(BALLON.x + 1, BALLON.y + 30); g.lineTo(BALLON.x - 10, BALLON.y + 40); g.lineTo(BALLON.x + 1, BALLON.y + 50); g.fill();
        kaart(g, MIJN.x, MIJN.y, MIJN.b, MIJN.h, 14, '#1A2F3A', K.vlak2, K.lijnSterk);
        g.fillStyle = '#1A2F3A'; g.beginPath(); g.moveTo(MIJN.x + MIJN.b - 1, MIJN.y + 40); g.lineTo(MIJN.x + MIJN.b + 9, MIJN.y + 50); g.lineTo(MIJN.x + MIJN.b - 1, MIJN.y + 60); g.fill();
        // meter Vertrouwen
        g.font = `600 13px ${FONT}`; g.fillStyle = K.tekst2; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('Vertrouwen', METER.x, METER.y + 8);
        // de drie knoppen met hun nummer
        V.knoppen.forEach((k, i) => {
          kaart(g, k.x, k.y, k.b, k.h, 12, K.vlak2, K.vlak, K.lijnSterk);
          g.fillStyle = K.messing; rr(g, k.x + 12, k.y + k.h / 2 - 17, 34, 34, 8); g.fill();
          g.fillStyle = K.messingDiep; g.fillRect(k.x + 12, k.y + k.h / 2 + 13, 34, 4);
          g.font = `700 18px ${FONT}`; g.fillStyle = K.opMessing; g.textAlign = 'center';
          g.fillText(String(i + 1), k.x + 29, k.y + k.h / 2 + 1);
        });
        // tijdbalk (bak)
        g.font = `600 13px ${FONT}`; g.fillStyle = K.tekst2; g.textAlign = 'left'; g.fillText('Tijd', 14, TIJD.y + TIJD.h / 2);
        g.fillStyle = K.vlak3; g.fillRect(TIJD.x, TIJD.y, TIJD.b, TIJD.h);
      });
    },

    beeld(g, spel, a, tk) {
      if (staat.voor !== spel) klaarzetten(spel);           // eerste beeld van dit spel: dat is in de uitleg
      const t = tk.t;
      const s = spel.staat();
      const tx = staat.teksten;

      const r = Math.min(s.ronde, s.rondes - 1);
      const l = s.laatste;
      const uitslag = l && l.soort !== 'wacht' && (s.fase === 'pauze' || s.fase === 'klaar') ? l : null;
      const bt = tx.beurten[uitslag ? uitslag.ronde : r];
      const goed = uitslag && uitslag.soort === 'raak';
      const rest = s.fase === 'ronde' && !s.zonderKlok ? Math.max(0, Math.min(1, (s.einde - t) / s.antwoordMs)) : 1;
      const stmA = uitslag ? (goed ? 'blij' : 'boos') : s.stemming < 0 ? 'boos' : 'rustig';
      const stmJ = uitslag ? (goed ? 'blij' : 'gespannen') : rest < 0.35 ? 'gespannen' : 'rustig';
      const bA = staat.ander[stmA] || staat.ander.rustig;
      const bJ = staat.jij[stmJ] || staat.jij.rustig;

      // naronde H3: tussen twee standen beweegt alleen de tijdbalk; dan alleen die strook (op hele apparaatpixels geknipt),
      // zodat het doek niet elk beeld helemaal naar het scherm hoeft. Het beeld is gelijk aan een volledig beeld.
      const pix = tk.doek ? tk.doek.pixels() : null;
      const sleutel = [pix ? pix.breed + 'x' + pix.hoog : '-', staat.versie, s.fase, s.ronde, s.stemming, uitslag ? uitslag.ronde + ':' + uitslag.soort + ':' + uitslag.gekozen : '',
        stmJ, !!bA, !!bJ, s.zonderKlok ? 1 : 0, tk.persoon ? 1 : 0, staat.jijBeeld = naamJij(tk, s, t)].join('|');
      const deel = !!pix && sleutel === staat.sleutel && !(MG.DOEK && MG.DOEK.heel);   // MG.DOEK.heel: altijd alles (vergelijken)
      staat.sleutel = sleutel;
      if (deel) {
        if (s.fase !== 'ronde' || s.zonderKlok) return;          // niets beweegt
        const sc = pix.breed / B;
        const x0 = Math.floor(TIJD.x * sc), x1 = Math.ceil((TIJD.x + TIJD.b) * sc), y0 = Math.floor(TIJD.y * sc), y1 = Math.ceil((TIJD.y + TIJD.h) * sc);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
        g.setTransform(sc, 0, 0, sc, 0, 0);
        tk.plak(tk.laag('achter'), x0 / sc, y0 / sc, (x1 - x0) / sc, (y1 - y0) / sc, x0 / sc, y0 / sc);
        g.fillStyle = rest < 0.25 ? K.gezocht : K.messing;
        g.fillRect(TIJD.x, TIJD.y, Math.round(TIJD.b * rest), TIJD.h);
        g.restore();
        return;
      }

      tk.plak(tk.laag('achter'), 0, 0, B, H, 0, 0);
      g.drawImage(tx.wie, 36, 14, 240, 24);

      // de ander: stemming en wat hij zegt (of zijn reactie op jouw antwoord)
      if (bA) g.drawImage(bA, ANDER.x + 4, ANDER.y + 4, ANDER.m - 8, ANDER.m - 8);
      else {
        const cx = ANDER.x + 66, o = ANDER.y + 128;
        g.fillStyle = K.lijnSterk; rr(g, cx - 48, o - 44, 96, 50, 24); g.fill();
        g.fillStyle = K.lijnSterk; g.beginPath(); g.arc(cx, o - 72, 27, 0, Math.PI * 2); g.fill();
      }
      let ballon = null;
      if (uitslag) {
        const i = (uitslag.ronde || 0) % 2;
        ballon = uitslag.soort === 'tijd' ? tx.stilte : goed ? tx.goed[i] : tx.fout[i];
      } else if (s.fase === 'ronde') ballon = bt.vraag;
      if (ballon) g.drawImage(ballon, BALLON.x + 14, BALLON.y + 12, BALLON.b - 28, BALLON.h - 24);

      // meter: vijf vakjes, het midden is neutraal
      for (let i = 0; i < 5; i++) {
        const aan = i <= 2 + s.stemming;
        g.fillStyle = aan ? (s.stemming < 0 ? K.gezocht : s.stemming > 0 ? K.geld : K.messing) : K.vlak3;
        g.fillRect(METER.x + 86 + i * 22, METER.y + 2, 18, 12);
      }

      // jij: stemming en het antwoord dat je koos
      if (BEW && tk.persoon) {
        if (!handen) handen = handenVan(tk);
        const x = JIJ.x + JIJ.m / 2 + 8, y = JY, nm = staat.jijBeeld;
        g.save(); g.beginPath(); g.rect(JIJ.x + 4, JIJ.y + 4, JIJ.m - 8, JIJ.m - 8); g.clip();
        tk.persoon.teken(g, nm, x, y, JL);
        if (handen[nm]) telefoon(g, x, y, JL * 0.93 / 750, handen[nm]);
        g.restore();
      } else if (bJ) g.drawImage(bJ, JIJ.x + 4, JIJ.y + 4, JIJ.m - 8, JIJ.m - 8);
      else if (tk.persoon) {
        g.save(); g.beginPath(); g.rect(JIJ.x + 4, JIJ.y + 4, JIJ.m - 8, JIJ.m - 8); g.clip();
        tk.persoon.teken(g, 'zij:0', JIJ.x + JIJ.m / 2, JY, JL);
        g.restore();
      }
      teken.jij = [JIJ.x + 4, JIJ.y + 4, JIJ.m - 8, JIJ.m - 8];
      if (uitslag && uitslag.gekozen != null) g.drawImage(bt.mijn[uitslag.gekozen], MIJN.x + 12, MIJN.y + 10, MIJN.b - 24, MIJN.h - 20);
      else if (s.fase === 'ronde') {                          // jij denkt na: drie puntjes
        for (let i = 0; i < 3; i++) { g.fillStyle = K.tekst2; g.fillRect(MIJN.x + 80 + i * 14, MIJN.y + MIJN.h / 2 - 3, 6, 6); }
      }

      // tijd
      if (s.fase === 'ronde' && !s.zonderKlok) {
        g.fillStyle = rest < 0.25 ? K.gezocht : K.messing;
        g.fillRect(TIJD.x, TIJD.y, Math.round(TIJD.b * rest), TIJD.h);
      }

      // knoppen: kleur van de uitslag, daarna de teksten van deze beurt
      if (uitslag) {
        V.knoppen.forEach((k, i) => {
          if (i === uitslag.gekozen) {
            g.fillStyle = goed ? GOED_VLAK : FOUT_VLAK; rr(g, k.x, k.y, k.b, k.h, 12); g.fill();
            g.strokeStyle = goed ? K.geld : K.gezocht; g.lineWidth = 3; rr(g, k.x + 1.5, k.y + 1.5, k.b - 3, k.h - 3, 11); g.stroke();
            g.fillStyle = goed ? K.geld : K.gezocht; rr(g, k.x + 12, k.y + k.h / 2 - 17, 34, 34, 8); g.fill();
            g.fillStyle = K.opMessing; g.font = `700 20px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(goed ? '\u2713' : '\u2715', k.x + 29, k.y + k.h / 2 + 1);
          } else if (i === uitslag.goed && !goed) {
            g.strokeStyle = K.geld; g.lineWidth = 3; g.setLineDash([8, 6]); rr(g, k.x + 1.5, k.y + 1.5, k.b - 3, k.h - 3, 11); g.stroke(); g.setLineDash([]);
          }
        });
      }
      if (s.fase === 'ronde' || uitslag) {
        V.knoppen.forEach((k, i) => g.drawImage(bt.knop[i], k.x + 58, k.y + 6, k.b - 70, k.h - 12));
      }
    },

    hud(spel) {
      const s = spel.staat();
      return `Beurt ${Math.min(s.ronde + 1, s.rondes)} van ${s.rondes}`;
    }
  };

  // ---- jij in beweging (B2, 19 december). In je kader sta je nu zelf (van opzij, tot je middel) met de telefoon aan je oor.
  // Antwoorden: de vrije hand komt omhoog en gaat open, je leunt in het gesprek. Raak: een knik, de hand gaat dicht. Mis: je hoofd
  // zakt, de schouders gaan op. Klaar: de telefoon gaat omlaag. De telefoon zelf tekent het spel op de hand (ankers per beeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { zeg: 260, raak: 340, mis: 460, klaar: 520 };
  const RIJEN_BEL = ['call-rust', 'call-zeg', 'call-raak', 'call-mis', 'call-klaar'];
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const OOR = { l: V(2, 4, 0), r: V(-4, 4, 0), al: A(98, 168, 'houd'), ar: A(-4, 22, 'vuist'), buig: 4, kop: -4 };
    const OPEN = m(OOR, { ar: A(36, 86, 'los'), buig: 8, kop: -2, draai: -5 });
    const cel = { w: 0.5, h: 1.03, ax: 0.55 };
    Pb.beweging('call-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: OOR }] });
    Pb.beweging('call-zeg', { kant: 'zij', n: 4, duur: DUUR.zeg, cel, sleutels: [
      { t: 0, h: OOR }, { t: 0.3, h: m(OOR, { ar: A(-10, 40, 'vuist'), buig: 3 }), in: 'uitloop' }, { t: 1, h: OPEN, in: 'aanzet' }] });
    Pb.beweging('call-raak', { kant: 'zij', n: 3, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: OPEN }, { t: 0.4, h: m(OOR, { ar: A(20, 70, 'vuist'), kop: -12, buig: 6 }), in: 'uitloop' }, { t: 1, h: OOR, in: veer }] });
    Pb.beweging('call-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: OPEN }, { t: 0.35, h: m(OOR, { ar: A(10, 60, 'los'), kop: -16, buig: 10, adem: 1 }), in: 'uitloop' },
      { t: 1, h: m(OOR, { ar: A(-6, 24, 'vuist'), kop: -12, buig: 8 }), in: 'aanUit' }] });
    Pb.beweging('call-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: OOR }, { t: 1, h: m(OOR, { al: A(30, 100, 'houd'), kop: 4, buig: 0 }), in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = RIJEN_BEL, RIJ_OUD = ['zij', 'staan'];
  // de hand met de telefoon per beeld (eenheden van de man, vanaf het anker op de vloer), uitgerekend bij het openen
  let handen = null;
  function handenVan(tk) {
    const M = w.OW.Man, trap = tk.persoon && tk.persoon.spec ? tk.persoon.spec.leeftijd | 0 : 1, h = {};
    for (const rij of RIJEN_BEL) {
      const n = (Pb.SPRITE_RIJEN[rij] || { n: 1 }).n;
      for (let i = 0; i < n; i++) { const a = M.ankers(trap, 'zij', rij, i); const p = a.hand && a.hand.l ? a.hand.l : a.pols.l, o = a.oor && a.oor.l ? a.oor.l : a.oor;
        h[rij + ':' + i] = [p[0], p[1] - 750, a.pols.l[0], a.pols.l[1] - 750, o[0], o[1] - 750]; }
    }
    return h;
  }
  function naamJij(tk, s, t) {
    if (!BEW) return 'zij:0';
    const l = s.laatste;
    const terug = l && l.soort !== 'wacht' && s.fase !== 'ronde' ? l : null;
    if (s.fase === 'klaar') return Pb.beeldOp('call-klaar', 1e6, tk.persoon);
    if (!terug) return 'call-rust:0';
    const ms = t - terug.t, gekozen = terug.gekozen != null;
    if (gekozen && ms < DUUR.zeg) return Pb.beeldOp('call-zeg', ms, tk.persoon);
    return Pb.beeldOp(terug.soort === 'raak' ? 'call-raak' : 'call-mis', ms - (gekozen ? DUUR.zeg : 0), tk.persoon);
  }
  // de telefoon: een donker plat ding in de hand, langs de onderarm
  function telefoon(g, x, y, sch, p) {
    // tegen het oor als de hand daar is, anders in de hand (klaar: omlaag)
    const hx = x + p[0] * sch, hy = y + p[1] * sch, ox = x + p[4] * sch, oy = y + p[5] * sch;
    const bij = Math.hypot(hx - ox, hy - oy) < 40 * sch * 3;
    const cx = bij ? ox * 0.7 + hx * 0.3 - 2 : hx, cy = bij ? oy * 0.7 + hy * 0.3 + 2 : hy;
    g.save(); g.translate(cx, cy); g.rotate(bij ? -1.25 : Math.atan2(hy - (y + p[3] * sch), hx - (x + p[2] * sch)));
    g.fillStyle = '#0A0F12'; g.fillRect(-7, -3, 14, 6);
    g.fillStyle = '#3A4F5C'; g.fillRect(-6, -3, 12, 1.2);
    g.restore();
  }

  const T = w.OW.mg.tabel;
  MG.registreer('call', {
    titel: T.SPELLEN.call.naam,
    uitleg: {
      tekst: 'Je voert een telefoongesprek. Kies steeds het antwoord dat rustig en geloofwaardig klinkt. Hoe sneller je kiest, hoe beter.',
      toetsen: [['1, 2 of 3 of tik op een antwoord', 'antwoord kiezen'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'call',
    acties: L.acties(T),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    // het raamwerk zet je personage klaar (spec en sprite van opzij); in beeld staat de buste uit Persoon.beeld, de sprite
    // alleen als die buste er niet is
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: JL }
  });
})(globalThis);
