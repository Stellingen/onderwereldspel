/* mg/teken/lock.js (M1-13): het beeld van het klus-minigame Slot (logica in gedeeld/mg/lock.js).
 *
 * Boven: jij bij de deur (je eigen personage van opzij, sprites van het raamwerk). Onder: het slot in doorsnede met een rij
 * pinnen en de gouden lijn. De pin van deze ronde veert op en neer op de haak in je rechterhand; links onder je linkerhand
 * met de spanner. De handen krijgen de huidtint en de mouw van je eigen personage (OW.Persoon: tonenHuid, basisKleding,
 * tonenStof) en worden vóór het spelen één keer getekend.
 *
 * Waarom een druk goed of fout was: op de plek van de druk blijft een streep in de kleur van de uitslag staan (groen raak,
 * rood mis) naast de gouden lijn, de pin blijft vast (groen) of zakt terug (rood), en het raamwerk zegt hoeveel ms.
 *
 * Tekenen volgens ontwerp 02 §4.4: één vooraf getekende laag (tk.laag), per beeld alleen pinnen, haak, handen, jij en de
 * uitslag. Geen verloop, filter of vervaging; harde schaduw in twee tinten, licht van linksboven; gehele coördinaten.
 */
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.lock) return;
  const L = w.OW.mg.lock;

  const B = 360, H = 720;
  // kleuren van de nachtstand uit css/02-tokens.css (het canvas leest geen css-variabelen per beeld)
  const K = {
    bg: '#0E161B', diep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22',
    geld: '#8EE3A8', gezocht: '#F7716A', gracht: '#2E6B58', grachtLicht: '#4E9C80'
  };
  // materialen (beeld): messing van het slot en staal van pinnen en gereedschap; basis, schaduw, diep, licht
  const MESSING = ['#B8913A', '#8C6A22', '#5E4513', '#E3C676'];
  const KERN = ['#A07C2E', '#7A5B1B', '#523C10', '#CDAE5C'];
  const STAAL = ['#9AA7AE', '#6E7B83', '#46535B', '#D6DEE2'];
  const UIT = { precies: K.geld, raak: K.geld, vroeg: K.gezocht, laat: K.gezocht, tijd: K.gezocht, wacht: K.tekst2 };

  // maten van het slot (spel-eenheden)
  const SLOT = { x: 22, y: 262, b: 316, h: 266 };
  const LIJN = 384, AMP = 50, KAMER = { top: 280, onder: 472, b: 26 };
  const SLEUF = { y: 482, h: 18 };
  const KEY_LEN = 58;                    // lengte van de onderpin (messing) onder de scheiding
  const SCENE = { y: 0, h: 206 };

  // tekst-check: uitzondering aanhalingsteken lettertypenamen voor het canvas, geen spelerstekst
  const FONT = '"Schibsted Grotesk", "SG-fb", system-ui, sans-serif';

  function rr(g, x, y, b, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r);
    g.lineTo(x + b, y + h - r); g.quadraticCurveTo(x + b, y + h, x + b - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  // vlak met harde schaduw: slagschaduw rechtsonder, schaduwband rechts, diepe rand onder, licht linksboven (alleen in lagen)
  function blok(g, x, y, b, h, r, m, slag) {
    if (slag !== false) { g.fillStyle = 'rgba(4,8,10,0.55)'; rr(g, x + 5, y + 6, b, h, r); g.fill(); }
    g.save(); rr(g, x, y, b, h, r); g.clip();
    g.fillStyle = m[0]; g.fillRect(x, y, b, h);
    g.fillStyle = m[1]; g.fillRect(x + b * 0.72, y, b * 0.28, h);
    g.fillStyle = m[2]; g.fillRect(x, y + h - Math.max(3, h * 0.07), b, Math.max(3, h * 0.07));
    g.fillStyle = m[3]; g.fillRect(x, y, b, 2); g.fillRect(x, y, 2, h * 0.8);
    g.restore();
  }
  // pin zonder clip (per beeld): basis, band rechts, licht links
  function staaf(g, x, y, b, h, m) {
    g.fillStyle = m[0]; g.fillRect(x, y, b, h);
    g.fillStyle = m[1]; g.fillRect(x + Math.round(b * 0.66), y, b - Math.round(b * 0.66), h);
    g.fillStyle = m[3]; g.fillRect(x + 2, y, 2, h);
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn) {
    g.font = `${gewicht || 600} ${maat}px ${FONT}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }
  function nieuw(b, h) {
    if (typeof w.OffscreenCanvas === 'function') return new w.OffscreenCanvas(Math.max(1, b), Math.max(1, h));
    const c = w.document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c;
  }
  const minder = () => {
    try { return (w.S && w.S.inst && w.S.inst.beweging && w.S.inst.beweging !== 'vol') || w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };

  // ---------------------------------------------------------------- handen uit het model (vooraf)
  function kleurenVan(spec) {
    const P = w.OW.Persoon;
    const huid = P.tonenHuid(spec.huid);
    const aan = P.basisKleding(spec);
    const id = aan.jas || aan.bovenKleur;
    const mouw = P.tonenStof(P.STOF[id] ? P.STOF[id].c : id);
    return { huid: [huid.b, huid.s, huid.d, huid.h], mouw: [mouw.b, mouw.s, mouw.d, mouw.h] };
  }
  // een hand die een stuk gereedschap vasthoudt; kant 'r' wijst naar rechts, 'l' naar links (gespiegeld)
  function tekenHand(g, k, kant) {
    g.save();
    if (kant === 'l') { g.translate(130, 0); g.scale(-1, 1); }
    const lijn = (kleur, b) => { g.strokeStyle = kleur; g.lineWidth = b; g.lineJoin = 'round'; g.stroke(); };
    // mouw met manchet, plooi bij de pols, contour in de donkerste stoftint
    g.fillStyle = 'rgba(4,8,10,0.5)'; rr(g, 6, 42, 58, 60, 14); g.fill();
    rr(g, 0, 36, 58, 60, 14); g.fillStyle = k.mouw[0]; g.fill(); lijn(k.mouw[2], 2);
    g.fillStyle = k.mouw[1]; g.fillRect(2, 74, 54, 20);
    g.fillStyle = k.mouw[3]; g.fillRect(6, 39, 36, 3);
    g.fillStyle = k.mouw[2]; g.fillRect(20, 52, 14, 2); g.fillRect(16, 62, 10, 2);
    rr(g, 46, 34, 14, 60, 5); g.fillStyle = k.mouw[1]; g.fill(); lijn(k.mouw[2], 2);
    // handrug
    g.beginPath();
    g.moveTo(58, 40); g.quadraticCurveTo(76, 26, 98, 34); g.lineTo(104, 58); g.quadraticCurveTo(96, 88, 72, 88);
    g.quadraticCurveTo(58, 88, 56, 74); g.closePath();
    g.fillStyle = k.huid[0]; g.fill(); lijn(k.huid[2], 2.4);
    g.fillStyle = k.huid[1]; g.beginPath(); g.moveTo(60, 72); g.quadraticCurveTo(80, 84, 100, 62); g.lineTo(98, 74); g.quadraticCurveTo(86, 88, 70, 88); g.closePath(); g.fill();
    g.fillStyle = k.huid[3]; g.beginPath(); g.moveTo(64, 40); g.quadraticCurveTo(78, 31, 94, 36); g.lineTo(92, 40); g.quadraticCurveTo(78, 36, 66, 44); g.closePath(); g.fill();
    // vier gebogen vingers om het gereedschap, met knokkel en nagel
    for (let i = 0; i < 4; i++) {
      const x = 74 + i * 9, y = 54 + i * 3;
      rr(g, x, y, 12, 26 - i * 3, 6); g.fillStyle = k.huid[0]; g.fill(); lijn(k.huid[2], 1.6);
      g.fillStyle = k.huid[1]; g.fillRect(x + 8, y + 3, 3, 20 - i * 3);
      g.fillStyle = k.huid[3]; g.fillRect(x + 2, y + 2, 5, 2);
    }
    // duim over het gereedschap met nagel
    g.beginPath(); g.moveTo(88, 34); g.quadraticCurveTo(110, 24, 124, 34); g.quadraticCurveTo(126, 44, 114, 44); g.quadraticCurveTo(100, 44, 92, 48); g.closePath();
    g.fillStyle = k.huid[0]; g.fill(); lijn(k.huid[2], 2);
    g.fillStyle = k.huid[3]; g.fillRect(100, 30, 14, 2);
    rr(g, 114, 31, 8, 7, 3); g.fillStyle = k.huid[3]; g.fill();
    g.restore();
  }
  function maakHand(k, kant, schaal) {
    const c = nieuw(Math.round(130 * schaal), Math.round(104 * schaal));
    const g = c.getContext('2d');
    g.setTransform(schaal, 0, 0, schaal, 0, 0);
    tekenHand(g, k, kant);
    return c;
  }

  // ---------------------------------------------------------------- vooraf getekende teksten
  function maakTekst(t, b, h, maat, kleur, schaal) {
    const c = nieuw(Math.round(b * schaal), Math.round(h * schaal));
    const g = c.getContext('2d');
    g.setTransform(schaal, 0, 0, schaal, 0, 0);
    tekst(g, t, b / 2, h / 2, maat, kleur);
    return c;
  }

  const staat = { handR: null, handL: null, uitleg: null, adem: null, open: null, minder: false, pinX: [], sleutel: '' };
  // wat elk beeld beweegt (pin, haak, handen, adem, tijdbalk) zit in deze strook; de rest tekenen we alleen als de stand
  // verandert (naronde H3: de canvas hoeft dan niet elk beeld helemaal opnieuw naar het scherm)
  const ZONE = { y: SLOT.y, h: 548 - SLOT.y };

  function pinX(n, i) { return Math.round(SLOT.x + 34 + (i + 0.5) * ((SLOT.b - 68) / n)); }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      const n = tk.st.rondes;
      staat.pinX = [];
      for (let i = 0; i < n; i++) staat.pinX.push(pinX(n, i));
      const schaal = tk.doek ? tk.doek.pixels().breed / B : 1;
      const k = kleurenVan(tk.persoon.spec);
      staat.handR = maakHand(k, 'r', schaal);
      staat.handL = maakHand(k, 'l', schaal);
      staat.uitleg = maakTekst('Druk als de pin de gouden lijn raakt', 330, 26, 16, K.tekst, schaal);
      staat.adem = maakTekst('Rustig: druk als de cirkel het grootst is', 330, 26, 16, K.messingLicht, schaal);
      staat.open = maakTekst('Open', 330, 26, 18, K.geld, schaal);
      staat.minder = minder();
      staat.sleutel = '';

      tk.laag('achter', g => {
        g.fillStyle = K.bg; g.fillRect(0, 0, B, H);
        // scène: muur met stenen, deur rechts, stoep
        g.fillStyle = K.vlak; g.fillRect(0, SCENE.y, B, SCENE.h);
        g.fillStyle = K.vlak2;
        for (let r = 0; r < 9; r++) for (let c = -1; c < 10; c++) {
          const x = c * 44 + (r % 2 ? 22 : 0), y = 8 + r * 20;
          g.fillRect(x + 2, y + 2, 40, 16);
        }
        // sfeer (afwerkronde, MG.decor): een muurlamp naast de deur die de stenen warm aanlicht
        if (MG.decor) {
          const D = MG.decor;
          D.gloed(g, 194, 40, 150, '#FFC870', 0.22);
          D.gloed(g, 194, 40, 30, '#FFF2C8', 0.5);
        }
        g.fillStyle = K.diep; g.fillRect(0, 186, B, 20);                             // stoep
        g.fillStyle = K.lijn; g.fillRect(0, 186, B, 2);
        // deur van 2,1 m (184 hoog; jij bent 156 = 1,80 m). M1, 19 december: eerst 166, nauwelijks hoger dan jij
        blok(g, 214, 4, 110, 184, 4, [K.gracht, '#235344', '#173a2f', K.grachtLicht]);
        g.fillStyle = '#173a2f'; g.fillRect(226, 16, 86, 78); g.fillRect(226, 106, 86, 70);
        g.fillStyle = '#2a6150'; g.fillRect(228, 18, 82, 3); g.fillRect(228, 108, 82, 3);
        blok(g, 226, 112, 18, 34, 3, MESSING, false);                                  // slotplaat
        g.fillStyle = MESSING[2]; g.fillRect(233, 126, 4, 10);
        // ring om het slot op de deur: hier zit je
        g.strokeStyle = K.messing; g.lineWidth = 2; g.beginPath(); g.arc(235, 129, 20, 0, Math.PI * 2); g.stroke();
        if (MG.decor) {                                // lamp, natte stoep en regen; alles vooraf in deze laag
          const D = MG.decor;
          g.fillStyle = '#1A2420'; g.fillRect(188, 28, 12, 18); g.fillStyle = '#FFD88A'; g.fillRect(190, 32, 8, 10);
          D.spiegel(g, 188, 18, { sterkte: 0.35, golf: 1, b: B, glans: true, zaad: 4 });
          D.weerschijn(g, 194, 190, 16, { b: 18 });
          g.save(); g.beginPath(); g.rect(0, 0, B, SCENE.h); g.clip();
          D.regen(g, B, SCENE.h, { n: 50, zaad: 13 });
          D.vignet(g, B, SCENE.h, 0.45);
          g.restore();
        }
        g.fillStyle = K.lijnSterk; g.fillRect(0, SCENE.h, B, 2);

        // het slot in doorsnede
        blok(g, SLOT.x, SLOT.y, SLOT.b, SLOT.h, 18, MESSING);
        // de kern (draait als alle pinnen op de lijn staan)
        g.fillStyle = KERN[0]; g.fillRect(SLOT.x + 14, LIJN, SLOT.b - 28, SLEUF.y + SLEUF.h + 12 - LIJN);
        g.fillStyle = KERN[1]; g.fillRect(SLOT.x + SLOT.b - 70, LIJN, 56, SLEUF.y + SLEUF.h + 12 - LIJN);
        g.fillStyle = KERN[3]; g.fillRect(SLOT.x + 14, LIJN + 2, SLOT.b - 28, 2);
        // sleuf voor haak en spanner
        g.fillStyle = K.diep; g.fillRect(SLOT.x + 6, SLEUF.y, SLOT.b - 12, SLEUF.h);
        g.fillStyle = '#05090b'; g.fillRect(SLOT.x + 6, SLEUF.y + SLEUF.h - 4, SLOT.b - 12, 4);
        // pinkamers
        for (const x of staat.pinX) {
          g.fillStyle = K.diep; g.fillRect(x - KAMER.b / 2 - 3, KAMER.top, KAMER.b + 6, SLEUF.y - KAMER.top);
          g.fillStyle = '#05090b'; g.fillRect(x + KAMER.b / 2 - 1, KAMER.top, 4, SLEUF.y - KAMER.top);
          // veer boven in de kamer
          g.strokeStyle = STAAL[1]; g.lineWidth = 2; g.beginPath();
          for (let j = 0; j <= 6; j++) g.lineTo(x + (j % 2 ? 7 : -7), KAMER.top + 4 + j * 4);
          g.stroke();
        }
        // de gouden lijn (scheiding tussen kern en huis) met label
        g.fillStyle = K.messingDiep; g.fillRect(SLOT.x + 4, LIJN - 1, SLOT.b - 8, 5);
        g.fillStyle = K.messing; g.fillRect(SLOT.x + 4, LIJN - 2, SLOT.b - 8, 3);
        // onder het slot: paniekmeter (label; de vakjes per beeld)
        tekst(g, 'Paniek', 60, 600, 14, K.tekst2, 600, 'left');
      });
    },

    beeld(g, spel, a, tk) {
      const t = tk.t;
      const s = spel.staat();
      const n = s.rondes;
      const huidig = s.fase === 'klaar' ? -1 : s.ronde;
      const adem = s.soort === 'adem' && s.fase !== 'klaar';
      const h = s.fase === 'ronde' ? spel.h(t) : 0;
      const l = s.laatste;
      const vers = l && t - l.t < 650 ? l : null;

      // alles opnieuw als de stand (of de maat van het doek) veranderde; anders alleen de strook met wat beweegt, op hele
      // apparaatpixels geknipt, zodat het beeld precies gelijk is aan een volledig beeld
      const pix = tk.doek ? tk.doek.pixels() : null;
      const sleutel = [pix ? pix.breed + 'x' + pix.hoog : '-', s.fase, s.ronde, s.soort, s.pinnen.join(','), s.paniek, s.paniekVol,
        s.treffers, vers ? vers.t : '', adem ? 1 : 0, s.zonderKlok ? 1 : 0, tk.persoon ? 1 : 0, staat.jij = naamJij(tk, s, t)].join('|');
      const deel = !!pix && sleutel === staat.sleutel && !(MG.DOEK && MG.DOEK.heel);   // MG.DOEK.heel: altijd alles (vergelijken)
      staat.sleutel = sleutel;
      if (deel) {
        const sc = pix.breed / B, y0 = Math.floor(ZONE.y * sc), y1 = Math.ceil((ZONE.y + ZONE.h) * sc);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.beginPath(); g.rect(0, y0, pix.breed, y1 - y0); g.clip();
        g.setTransform(sc, 0, 0, sc, 0, 0);
        tk.plak(tk.laag('achter'), 0, y0 / sc, B, (y1 - y0) / sc, 0, y0 / sc);
      } else tk.plak(tk.laag('achter'), 0, 0, B, H, 0, 0);
      tekenStand(g, s, t, tk, n, huidig, adem, h, vers, deel);
      if (deel) g.restore();
    },

    hud(spel) {
      const s = spel.staat();
      if (s.soort === 'adem' && s.fase !== 'klaar') return 'Even rustig ademen';
      return `Pin ${Math.min(s.ronde + 1, s.rondes)} van ${s.rondes}`;
    }
  };

  // het beeld zelf; met deel = true staat er een knip op de strook en slaan we over wat er helemaal buiten valt
  function tekenStand(g, s, t, tk, n, huidig, adem, h, vers, deel) {

      // uitleg boven het slot (wisselt bij de adem)
      if (!deel) g.drawImage(adem ? staat.adem : staat.uitleg, 15, 220, 330, 26);

      // pinnen: scheiding (gap) op de lijn = vast; per pin onderpin (messing) en bovenpin (staal)
      for (let i = 0; i < n; i++) {
        const x = staat.pinX[i];
        const u = s.pinnen[i];
        let gy;
        if (i === huidig && !adem) gy = Math.round(LIJN + (0.5 - h) * 2 * AMP);
        else if (u === 'precies' || u === 'raak') gy = LIJN;
        else gy = LIJN + AMP;                                         // rust of teruggevallen
        const x0 = x - KAMER.b / 2 + 2, bb = KAMER.b - 4;
        staaf(g, x0, KAMER.top + 28, bb, gy - KAMER.top - 30, STAAL);    // bovenpin
        staaf(g, x0, gy + 2, bb, KEY_LEN, MESSING);                      // onderpin
        g.fillStyle = MESSING[3]; g.fillRect(x0, gy + 2, bb, 3);
        if (u) {                                                         // uitslag van deze pin: kapje in kleur
          g.fillStyle = UIT[u] || K.tekst2;
          g.fillRect(x0, u === 'precies' || u === 'raak' ? gy - 6 : gy + KEY_LEN - 4, bb, 5);
        }
      }

      // haak (rechterhand) onder de pin van deze ronde, spanner (linkerhand) rechts in de sleuf
      const hx = huidig >= 0 ? staat.pinX[Math.min(huidig, n - 1)] : staat.pinX[n - 1];
      const tipY = huidig >= 0 && !adem ? Math.round(LIJN + (0.5 - h) * 2 * AMP) + KEY_LEN + 2 : LIJN + AMP + KEY_LEN + 2;
      const beef = !staat.minder && s.paniek > 0 && s.fase === 'ronde' ? Math.round(Math.sin(t / 37) * s.paniek) : 0;
      g.fillStyle = STAAL[0]; g.fillRect(0, SLEUF.y + 6, hx - 6, 4);
      g.fillStyle = STAAL[2]; g.fillRect(0, SLEUF.y + 10, hx - 6, 2);
      g.fillStyle = STAAL[0]; g.beginPath();
      g.moveTo(hx - 8, SLEUF.y + 6); g.lineTo(hx + 4, Math.min(SLEUF.y + 6, tipY)); g.lineTo(hx + 8, Math.min(SLEUF.y + 6, tipY) + 4);
      g.lineTo(hx - 4, SLEUF.y + 10); g.closePath(); g.fill();
      g.fillStyle = STAAL[3]; g.fillRect(hx + 2, Math.min(SLEUF.y + 6, tipY), 4, 2);
      // spanner: vanaf rechts in de sleuf, met een knik naar boven bij de kern
      g.fillStyle = STAAL[1]; g.fillRect(SLOT.x + SLOT.b - 46, SLEUF.y + 2, 80, 6);
      g.fillStyle = STAAL[3]; g.fillRect(SLOT.x + SLOT.b - 46, SLEUF.y + 2, 80, 2);
      g.fillStyle = STAAL[1]; g.fillRect(SLOT.x + SLOT.b - 46, SLEUF.y - 6, 6, 10);
      g.drawImage(staat.handR, -44 + beef, SLEUF.y - 52 + beef, 130, 104);
      g.drawImage(staat.handL, 274, SLEUF.y - 52, 130, 104);
      // de kamer van deze ronde in messing omlijnd: hier gebeurt het
      if (huidig >= 0 && !adem) {
        g.strokeStyle = K.messingLicht; g.lineWidth = 3;
        g.strokeRect(hx - KAMER.b / 2 - 4, KAMER.top - 2, KAMER.b + 8, SLEUF.y - KAMER.top + 2);
        g.fillStyle = K.messingLicht; g.beginPath(); g.moveTo(hx - 9, KAMER.top - 14); g.lineTo(hx + 9, KAMER.top - 14); g.lineTo(hx, KAMER.top - 5); g.closePath(); g.fill();
      }
      // open: alle pinnen op de lijn, de kern draait een stukje en de deur gaat open
      if (s.fase === 'klaar' && s.treffers * 2 >= n) {
        g.fillStyle = K.geld; g.fillRect(SLOT.x + 4, LIJN - 2, SLOT.b - 8, 3);
        g.fillStyle = '#05090b'; g.fillRect(214, 4, 110, 184);
        g.fillStyle = '#3a2c12'; g.fillRect(222, 12, 70, 176);                       // licht van binnen
        g.drawImage(staat.open, 92, 92, 330, 26);
        g.fillStyle = K.gracht; g.fillRect(296, 4, 28, 184);
        g.fillStyle = K.grachtLicht; g.fillRect(296, 4, 3, 184);
      }

      // uitslag van de laatste druk: een streep op de plek van de druk naast de lijn
      if (vers && vers.soort !== 'wacht' && !(vers.wat === 'adem')) {
        const vx = staat.pinX[Math.min(vers.ronde, n - 1)];
        const vy = Math.round(LIJN + (0.5 - vers.h) * 2 * AMP);
        g.fillStyle = UIT[vers.soort] || K.tekst2;
        g.fillRect(vx - 24, vy - 2, 48, 5);
        g.fillRect(vx + 22, Math.min(vy, LIJN), 4, Math.abs(vy - LIJN) + 3);     // afstand tot de lijn
      }

      // adem: de pinnen staan stil, een cirkel groeit en krimpt; druk als hij de ring vult
      if (adem) {
        g.fillStyle = 'rgba(10,17,21,0.78)'; g.fillRect(SLOT.x, SLOT.y, SLOT.b, SLOT.h);
        const groot = 1 - Math.abs(h - 0.5) * 2;
        const r = Math.round(30 + 78 * (s.fase === 'ronde' ? groot : 0));
        g.fillStyle = K.gracht; g.beginPath(); g.arc(180, 396, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#235344'; g.beginPath(); g.arc(180, 396, r, -Math.PI / 4, Math.PI * 3 / 4); g.fill();     // schaduwkant rechtsonder
        g.strokeStyle = K.grachtLicht; g.lineWidth = 3; g.beginPath(); g.arc(180, 396, Math.max(1, r - 5), Math.PI * 1.0, Math.PI * 1.45); g.stroke();
        g.strokeStyle = K.messing; g.lineWidth = 4; g.beginPath(); g.arc(180, 396, 108, 0, Math.PI * 2); g.stroke();
        if (vers && vers.wat === 'adem') {
          g.strokeStyle = UIT[vers.soort] || K.tekst2; g.lineWidth = 6; g.beginPath(); g.arc(180, 396, 116, 0, Math.PI * 2); g.stroke();
        }
      }

      // tijdbalk van de ronde (met klok)
      if (!s.zonderKlok && s.fase === 'ronde') {
        const rest = Math.max(0, Math.min(1, (s.einde - t) / (s.einde - s.begin)));
        g.fillStyle = K.vlak3; g.fillRect(SLOT.x, 540, SLOT.b, 6);
        g.fillStyle = rest < 0.25 ? K.gezocht : K.messing; g.fillRect(SLOT.x, 540, Math.round(SLOT.b * rest), 6);
      }
      // voortgang: één bolletje per pin onder de tijdbalk
      for (let i = 0; i < n; i++) {
        const u = s.pinnen[i];
        g.fillStyle = u ? UIT[u] : i === huidig ? K.messing : K.vlak3;
        g.fillRect(pinX(n, i) - 8, 560, 16, 16);
      }
      // paniek
      for (let i = 0; i < s.paniekVol; i++) {
        g.fillStyle = i < s.paniek ? K.gezocht : K.vlak3;
        g.fillRect(124 + i * 34, 592, 28, 16);
      }

      // jij bij de deur (boven de strook: in een deelbeeld valt hij buiten de knip, maar hij telt wel als getekend)
      if (tk.persoon) tk.persoon.teken(g, staat.jij || 'zij:0', 148, 190, 168, { spiegel: true });
  }

  // ---- jij in beweging (B2, 19 december). Rust: op één knie bij de deur, de handen bij het slot. Een druk: een kleine draai van
  // pols en vingers (even aanzetten, draaien, terug). Raak: een knik. Mis: hij schiet terug van het slot. Klaar: de deur is open,
  // hij komt overeind (of blijft zitten als het slot dicht bleef). Jij kijkt naar rechts, naar de deur (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { draai: 240, raak: 300, mis: 420, klaar: 600 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const KNIE = { l: V(86, 88, 0), r: V(-6, 98, -12), al: A(62, 44, 'grijp'), ar: A(52, 58, 'houd'), buig: 12, kop: -4, heup: 176, draai: 3 };
    const cel = { w: 0.62, h: 1.03, ax: 0.5 };
    Pb.beweging('lock-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: KNIE }] });
    Pb.beweging('lock-draai', { kant: 'zij', n: 4, duur: DUUR.draai, cel, sleutels: [
      { t: 0, h: KNIE },
      { t: 0.3, h: m(KNIE, { al: A(66, 34, 'grijp'), buig: 14 }), in: 'uitloop' },
      { t: 0.65, h: m(KNIE, { al: A(60, 54, 'vuist'), ar: A(54, 50, 'houd'), buig: 13 }), in: 'aanzet' },
      { t: 1, h: KNIE, in: veer }] });
    Pb.beweging('lock-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: m(KNIE, { kop: -12 }) }, { t: 1, h: KNIE, in: veer }] });
    Pb.beweging('lock-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: KNIE },
      { t: 0.3, h: m(KNIE, { al: A(30, 104, 'los'), ar: A(20, 96, 'los'), buig: -8, kop: -10, draai: -4 }), in: 'uitloop' },
      { t: 1, h: m(KNIE, { al: A(48, 70, 'grijp'), ar: A(40, 70, 'houd'), buig: 8, kop: -8 }), in: 'aanUit' }] });
    Pb.beweging('lock-klaar', { kant: 'zij', n: 3, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: KNIE },
      { t: 0.5, h: { l: V(44, 82, 0), r: V(-18, 70, -20), al: A(30, 40, 'vuist'), ar: A(10, 30, 'vuist'), buig: 20, kop: 4, heup: 70 }, in: 'aanUit' },
      { t: 1, h: { l: V(2, 4, 0), r: V(-4, 4, 0), al: A(-4, 16, 'vuist'), ar: A(-6, 14, 'vuist'), buig: 0, kop: 4, heup: 0 }, in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = ['lock-rust', 'lock-draai', 'lock-raak', 'lock-mis', 'lock-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, s, t) {
    if (!BEW) return 'zij:0';
    const l = s.laatste;
    if (s.fase === 'klaar') return Pb.beeldOp(s.treffers * 2 >= s.rondes ? 'lock-klaar' : 'lock-mis', 1e6, tk.persoon);
    if (!l || l.soort === 'wacht') return 'lock-rust:0';
    const ms = t - l.t, raak = l.soort === 'raak' || l.soort === 'precies', gedrukt = l.soort !== 'tijd';
    if (gedrukt && ms < DUUR.draai) return Pb.beeldOp('lock-draai', ms, tk.persoon);
    return Pb.beeldOp(raak ? 'lock-raak' : 'lock-mis', ms - (gedrukt ? DUUR.draai : 0), tk.persoon);
  }

  const T = w.OW.mg.tabel;
  MG.registreer('lock', {
    titel: T.SPELLEN.lock.naam,
    uitleg: {
      tekst: 'Druk als de pin de gouden lijn raakt: dan zet je hem vast. Mis je twee keer, dan haal je eerst rustig adem.',
      toetsen: [['Spatie of tik', 'pin vastzetten'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: 'lock',
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: 168 }
  });
})(globalThis);
