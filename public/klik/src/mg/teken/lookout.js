/* mg/teken/lookout.js (M1-14): het beeld van het klus-minigame Uitkijken (logica in gedeeld/mg/lookout.js).
 *
 * Een straat bij nacht: twee ramen boven, een deur en een steeg onder, elk met een nummer (1 tot 4). Jij staat onderaan op de
 * stoep (je eigen personage van opzij, sprites van het raamwerk). Duikt er iemand op, dan gaat daar het licht aan en komt
 * iemand tevoorschijn (andere personen uit hetzelfde model, elk op een vast zaad; nooit jouw sleutel). Hij heeft jouw maat
 * (M1, 19 december: eerst vulde een buste het halve raam, drie keer zo groot als jij): achter een raam zie je hem vanaf
 * zijn middel boven de vensterbank, in de deur en de steeg staat hij helemaal, met zijn voeten op de drempel. Onder de figuur loopt
 * een balkje leeg: zo lang heb je om te kiezen.
 *
 * Waarom een keuze goed of fout was: de gekozen plek krijgt een rand in de kleur van de uitslag (groen raak, rood fout,
 * te vroeg of te laat), bij een verkeerde plek staat de goede in messing omlijnd, en je reactietijd staat erbij.
 *
 * Tekenen volgens ontwerp 02 §4.4: de straat is één vooraf getekende laag; per beeld alleen de figuur, het licht erachter,
 * het balkje, de uitslag en jij. Bustes en jouw sprites zijn klaar vóór het spelen. Geen verloop, filter of vervaging;
 * harde schaduw in twee tinten, licht van linksboven.
 */
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.lookout) return;
  const L = w.OW.mg.lookout;
  const V = L.VELD;
  const B = V.B, H = V.H;

  // kleuren van de nachtstand uit css/02-tokens.css
  const K = {
    bg: '#0E161B', diep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijn: '#2A3B47', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22',
    geld: '#8EE3A8', gezocht: '#F7716A', gracht: '#2E6B58', grachtLicht: '#4E9C80'
  };
  // beeld: baksteen, kozijn en het warme licht achter een raam
  const STEEN = ['#3B2A26', '#2E201D', '#4A3530'];
  const KOZIJN = ['#C9C2B0', '#8F8977', '#5F5A4C', '#EDE8DA'];
  const BINNEN = '#081013', LAMP = '#6B4E1C';
  const UIT = { precies: K.geld, raak: K.geld, fout: K.gezocht, vroeg: K.gezocht, laat: K.gezocht, tijd: K.gezocht };
  // tekst-check: uitzondering aanhalingsteken lettertypenamen voor het canvas, geen spelerstekst
  const FONT = '"Schibsted Grotesk", "SG-fb", system-ui, sans-serif';
  // jij en de anderen op één schaal: jouw lengte (beeld) is 168, de man zelf 0,93 daarvan (156 = 1,80 m; de deur is 174 hoog)
  const LENGTE = 168;
  const MAAT = Math.round(LENGTE * 0.93 * 812 / 750);   // hoogte van een heel beeld (Man.KADER.heel) met een man van die lengte
  const MAAT_B = Math.round(MAAT * 220 / 430), VOET = 782 / 812, BANK = 78;   // breedte, voeten in het beeld, kruin boven de bank

  function rr(g, x, y, b, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r);
    g.lineTo(x + b, y + h - r); g.quadraticCurveTo(x + b, y + h, x + b - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function blok(g, x, y, b, h, m) {
    g.fillStyle = 'rgba(4,8,10,0.55)'; g.fillRect(x + 5, y + 6, b, h);
    g.fillStyle = m[0]; g.fillRect(x, y, b, h);
    g.fillStyle = m[1]; g.fillRect(x + Math.round(b * 0.74), y, b - Math.round(b * 0.74), h);
    g.fillStyle = m[2]; g.fillRect(x, y + h - 4, b, 4);
    g.fillStyle = m[3]; g.fillRect(x, y, b, 2); g.fillRect(x, y, 2, h - 4);
  }
  function tekst(g, t, x, y, maat, kleur, uitlijn) {
    g.font = `600 ${maat}px ${FONT}`;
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
  const komma = ms => (Math.max(0, ms) / 1000).toFixed(2).replace('.', ',') + ' s';

  // terugval als een buste niet klaar is: hoofd en schouders in twee tinten, licht van linksboven
  function silhouet(g, cx, onder) {
    g.fillStyle = '#1b262d'; rr(g, cx - 50, onder - 46, 100, 60, 26); g.fill();
    g.fillStyle = '#121a1f'; g.fillRect(cx + 18, onder - 40, 30, 40);
    g.fillStyle = '#1b262d'; g.beginPath(); g.arc(cx, onder - 74, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#121a1f'; g.beginPath(); g.arc(cx, onder - 74, 28, -Math.PI / 3, Math.PI / 2); g.lineTo(cx, onder - 74); g.fill();
    g.fillStyle = K.lijnSterk; g.fillRect(cx - 20, onder - 100, 18, 3);
  }

  // het binnenvak van een plek (waar de figuur verschijnt) en het anker van de buste
  function binnen(i) {
    const p = V.plekken[i];
    if (p.soort === 'raam') return { x: p.x + 22, y: p.y + 30, b: p.b - 44, h: p.h - 70 };
    if (p.soort === 'deur') return { x: p.x + 34, y: p.y + 36, b: p.b - 68, h: p.h - 40 };
    return { x: p.x + 20, y: p.y + 30, b: p.b - 40, h: p.h - 34 };
  }

  // andere personen: vast zaad per plek, nooit de sleutel van de speler
  function figuren(eigen) {
    const P = w.OW.Persoon;
    const uit = [];
    let z = 0;
    while (uit.length < 4 && z < 40) {
      const spec = P.spec(P.willekeurig('mg-lookout-' + z, { rol: 'omstander' }));
      z++;
      if (spec.persoon === eigen.persoon || spec.sleutel === eigen.sleutel) continue;
      uit.push(spec);
    }
    return uit;
  }

  const staat = { bustes: [], minder: false, binnen: [0, 1, 2, 3].map(binnen) };

  const teken = {
    voorbereid(tk) {
      bewegingen();
      staat.minder = minder();
      const P = w.OW.Persoon;
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      let lijst = [];
      try { lijst = figuren(tk.persoon.spec); } catch (e) { lijst = [null, null, null, null]; }
      staat.bustes = lijst.map(spec => {
        if (!spec) return { rustig: null, bang: null };
        const b = { rustig: null, bang: null };
        for (const stm of ['rustig', 'bang']) {
          // lukt een buste niet, dan staat er een silhouet (het spel blijft speelbaar)
          if (stm !== 'rustig') continue;
          try { P.beeld(spec, { beeld: 'heel', maat: Math.round(MAAT * css), dpr, stemming: stm }).then(bm => { b.rustig = b.bang = bm; }, () => {}); } catch (e) { /* silhouet */ }
        }
        return b;
      });

      tk.laag('achter', g => {
        g.fillStyle = K.diep; g.fillRect(0, 0, B, H);
        // boven de daklijn: de nachtlucht met hoogbouw in de verte (afwerkronde, MG.decor)
        if (MG.decor) { MG.decor.lucht(g, B, 62, { zaad: 15, sterren: 18 }); MG.decor.skyline(g, B, { basis: 62, hoog: 40, zaad: 5 }); }
        // daklijn en gevel
        g.fillStyle = K.vlak; g.fillRect(0, 60, B, 500);
        g.fillStyle = STEEN[0]; g.fillRect(0, 70, B, 490);
        for (let r = 0; r < 25; r++) {
          for (let c = -1; c < 10; c++) {
            const x = c * 40 + (r % 2 ? 20 : 0), y = 72 + r * 20;
            g.fillStyle = (r * 7 + c * 3) % 5 === 0 ? STEEN[2] : STEEN[1];
            g.fillRect(x + 2, y + 2, 36, 16);
          }
        }
        g.fillStyle = K.lijnSterk; g.fillRect(0, 60, B, 12);                           // lijst
        g.fillStyle = K.tekst2; g.fillRect(0, 60, B, 2);
        g.fillStyle = 'rgba(4,8,10,0.55)'; g.fillRect(0, 72, B, 6);
        // de plekken
        V.plekken.forEach((p, i) => {
          const q = staat.binnen[i];
          if (p.soort === 'raam') {
            blok(g, p.x + 10, p.y + 18, p.b - 20, p.h - 46, KOZIJN);
            g.fillStyle = BINNEN; g.fillRect(q.x, q.y, q.b, q.h);
            g.fillStyle = KOZIJN[2]; g.fillRect(q.x + q.b / 2 - 2, q.y, 4, q.h);   // middenstijl
            g.fillStyle = KOZIJN[0]; g.fillRect(p.x + 4, p.y + p.h - 34, p.b - 8, 10);  // vensterbank
            g.fillStyle = KOZIJN[2]; g.fillRect(p.x + 4, p.y + p.h - 26, p.b - 8, 4);
          } else if (p.soort === 'deur') {
            blok(g, p.x + 22, p.y + 24, p.b - 44, p.h - 24, KOZIJN);
            g.fillStyle = BINNEN; g.fillRect(q.x, q.y, q.b, q.h);
            // gang: achterwand, vloer en een lamp aan het plafond
            g.fillStyle = '#122027'; g.fillRect(q.x + 18, q.y + 16, q.b - 36, q.h - 50);
            g.fillStyle = '#16262e'; g.beginPath(); g.moveTo(q.x, q.y + q.h); g.lineTo(q.x + 18, q.y + q.h - 34); g.lineTo(q.x + q.b - 18, q.y + q.h - 34); g.lineTo(q.x + q.b, q.y + q.h); g.fill();
            g.fillStyle = '#3a2c12'; g.fillRect(q.x + q.b / 2 - 10, q.y + 16, 20, 5);
            g.fillStyle = 'rgba(233,185,73,0.10)'; g.beginPath(); g.moveTo(q.x + q.b / 2 - 8, q.y + 21); g.lineTo(q.x + q.b / 2 + 8, q.y + 21); g.lineTo(q.x + q.b - 20, q.y + q.h - 34); g.lineTo(q.x + 20, q.y + q.h - 34); g.fill();
            g.fillStyle = K.gracht; g.fillRect(q.x, q.y, 22, q.h);                    // de deur staat open
            g.fillStyle = K.grachtLicht; g.fillRect(q.x, q.y, 3, q.h);
            g.fillStyle = K.lijnSterk; g.fillRect(p.x + 14, p.y + p.h - 6, p.b - 28, 6);  // stoepje
          } else {
            // steeg: een donkere gang tussen twee gevels, met een container
            g.fillStyle = BINNEN; g.fillRect(q.x, q.y, q.b, q.h);
            // in de diepte: een lichte strook aan het eind, zijmuren in perspectief, natte straat
            g.fillStyle = '#1b2d35'; g.fillRect(q.x + 34, q.y + 20, q.b - 68, q.h - 80);
            g.fillStyle = '#2b4a55'; g.fillRect(q.x + 34, q.y + 20, q.b - 68, 4);
            g.fillStyle = '#20150f'; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + 34, q.y + 20); g.lineTo(q.x + 34, q.y + q.h - 60); g.lineTo(q.x, q.y + q.h); g.fill();
            g.fillStyle = '#170f0b'; g.beginPath(); g.moveTo(q.x + q.b, q.y); g.lineTo(q.x + q.b - 34, q.y + 20); g.lineTo(q.x + q.b - 34, q.y + q.h - 60); g.lineTo(q.x + q.b, q.y + q.h); g.fill();
            g.fillStyle = '#2a1c17'; for (let j = 1; j < 8; j++) { const yy = q.y + j * (q.h / 8); g.fillRect(q.x + 2, yy, 26, 2); g.fillRect(q.x + q.b - 28, yy, 26, 2); }
            g.fillStyle = '#0f1c22'; g.beginPath(); g.moveTo(q.x, q.y + q.h); g.lineTo(q.x + 34, q.y + q.h - 60); g.lineTo(q.x + q.b - 34, q.y + q.h - 60); g.lineTo(q.x + q.b, q.y + q.h); g.fill();
            g.fillStyle = '#2b4a55'; g.fillRect(q.x + 52, q.y + q.h - 40, 26, 2); g.fillRect(q.x + 40, q.y + q.h - 22, 40, 2);   // plas met licht
            g.fillStyle = STEEN[1]; g.fillRect(q.x - 8, q.y, 8, q.h); g.fillRect(q.x + q.b, q.y, 8, q.h);
            blok(g, q.x + q.b - 58, q.y + q.h - 46, 50, 40, ['#3B4E5A', '#2C3B45', '#1F2A32', '#5A6F7C']);   // container
          }
          // nummer
          g.fillStyle = 'rgba(4,8,10,0.55)'; g.beginPath(); g.arc(p.x + 20, p.y + 20, 15, 0, Math.PI * 2); g.fill();
          g.fillStyle = K.vlak3; g.beginPath(); g.arc(p.x + 18, p.y + 18, 15, 0, Math.PI * 2); g.fill();
          g.strokeStyle = K.messing; g.lineWidth = 2; g.stroke();
          tekst(g, String(i + 1), p.x + 18, p.y + 19, 16, K.tekst);
        });
        // stoep en straat
        g.fillStyle = K.lijnSterk; g.fillRect(0, 560, B, 8);
        g.fillStyle = K.vlak2; g.fillRect(0, 568, B, 44);
        for (let x = 0; x < B; x += 48) { g.fillStyle = K.lijn; g.fillRect(x, 568, 2, 44); }
        g.fillStyle = K.vlak; g.fillRect(0, 612, B, H - 612);
        g.fillStyle = K.vlak3; for (let x = 10; x < B; x += 70) g.fillRect(x, 670, 36, 5);
        // lantaarn rechts met een harde lichtkegel
        g.fillStyle = 'rgba(233,185,73,0.08)';
        g.beginPath(); g.moveTo(330, 470); g.lineTo(250, 612); g.lineTo(360, 612); g.lineTo(360, 470); g.closePath(); g.fill();
        g.fillStyle = K.lijnSterk; g.fillRect(338, 470, 8, 142);
        g.fillStyle = K.diep; g.fillRect(343, 470, 3, 142);
        g.fillStyle = K.messingLicht; g.fillRect(326, 462, 26, 10);
        // natte straat, gloed van de lantaarn, regen en donkere randen (afwerkronde, MG.decor; alles vooraf in deze laag)
        if (MG.decor) {
          const D = MG.decor;
          D.gloed(g, 339, 467, 70, '#FFD88A', 0.5);
          D.gloed(g, 339, 467, 16, '#FFF2C8', 0.6);
          D.spiegel(g, 612, 96, { sterkte: 0.3, golf: 1.4, b: B, zaad: 6 });
          D.weerschijn(g, 339, 614, 90, { b: 14 });
          D.regen(g, B, H, { n: 120, zaad: 23 });
          D.vignet(g, B, H, 0.4);
        }
        // wat je doet, in één zin op de stoep
        tekst(g, 'Iemand te zien? Kies die plek', 136, 590, 15, K.tekst);
        // balk bovenaan: werk van je ploeg (de vulling per beeld)
        g.fillStyle = K.vlak2; rr(g, 12, 16, 336, 30, 8); g.fill();
        tekst(g, 'Je ploeg werkt', 24, 31, 14, K.tekst2, 'left');
        g.fillStyle = K.vlak3; g.fillRect(150, 26, 186, 10);
      });
    },

    beeld(g, spel, a, tk) {
      const t = tk.t;
      const s = spel.staat();
      tk.plak(tk.laag('achter'), 0, 0, B, H, 0, 0);
      const l = s.laatste;
      const vers = l && l.soort !== 'wacht' && t - l.t < 900 ? l : null;

      // voortgang van de ploeg: een stuk per goede ronde
      const deel = Math.min(1, s.treffers / s.rondes);
      g.fillStyle = K.messing; g.fillRect(150, 26, Math.round(186 * deel), 10);

      // wie is er nu te zien: in de ronde zelf, of de vorige figuur kort na de uitslag
      let plek = -1, wie = 0, sinds = 0, bang = false;
      if (s.fase === 'zicht') { plek = s.plek; wie = s.wie; sinds = t - s.teken; }
      else if (vers && vers.plek != null && (vers.soort === 'raak' || vers.soort === 'precies' || vers.soort === 'fout' || vers.soort === 'laat' || vers.soort === 'tijd')) {
        plek = vers.plek; wie = vers.wie; sinds = 1e9; bang = vers.soort === 'raak' || vers.soort === 'precies';
      }
      if (plek >= 0) {
        const q = staat.binnen[plek];
        const omhoog = staat.minder ? 0 : Math.max(0, 1 - sinds / 140);
        g.fillStyle = LAMP; g.fillRect(q.x, q.y, q.b, q.h);                          // licht gaat aan
        const bm = staat.bustes[wie % staat.bustes.length];
        const beeld = bm && (bang && bm.bang ? bm.bang : bm.rustig);
        const p = V.plekken[plek];
        // voeten: in de deur en de steeg op de drempel, achter een raam onder de bank (de kruin BANK boven de bank)
        const cx = Math.round(q.x + q.b / 2 + (p.soort === 'steeg' ? -18 : 0));
        const voet = Math.round((p.soort === 'raam' ? q.y + q.h - BANK + MAAT * (VOET - 32 / 812) : q.y + q.h) + omhoog * 40);
        g.save(); g.beginPath(); g.rect(q.x, q.y, q.b, q.h); g.clip();
        if (beeld) g.drawImage(beeld, cx - MAAT_B / 2, voet - Math.round(MAAT * VOET), MAAT_B, MAAT);
        else { g.translate(cx, voet - Math.round(MAAT * (VOET - 32 / 812))); g.scale(0.4, 0.4); silhouet(g, 0, 102); }
        g.restore();
        // zo lang heb je nog: een balkje onder de figuur dat leegloopt
        if (s.fase === 'zicht') {
          const rest = Math.max(0, 1 - sinds / s.venster.toets);
          g.fillStyle = K.diep; g.fillRect(p.x + 14, p.y + p.h - 14, p.b - 28, 8);
          g.fillStyle = rest > 0.3 ? K.messing : K.gezocht; g.fillRect(p.x + 14, p.y + p.h - 14, Math.round((p.b - 28) * rest), 8);
        }
      }

      // uitslag: rand om de gekozen plek, bij een fout de goede plek in messing, en de reactietijd
      if (vers) {
        const kleur = UIT[vers.soort] || K.tekst2;
        if (vers.gekozen != null) {
          const p = V.plekken[vers.gekozen];
          g.strokeStyle = kleur; g.lineWidth = 6; g.strokeRect(p.x + 3, p.y + 3, p.b - 6, p.h - 6);
        }
        if ((vers.soort === 'fout' || vers.soort === 'tijd' || vers.soort === 'laat') && vers.plek != null && vers.plek !== vers.gekozen) {
          const p = V.plekken[vers.plek];
          g.strokeStyle = K.messing; g.lineWidth = 4; g.setLineDash([10, 8]); g.strokeRect(p.x + 5, p.y + 5, p.b - 10, p.h - 10); g.setLineDash([]);
        }
        if (vers.rt != null && vers.gekozen != null) {
          const p = V.plekken[vers.gekozen];
          g.fillStyle = K.diep; rr(g, p.x + p.b - 86, p.y + 6, 80, 26, 6); g.fill();
          tekst(g, vers.rt < 0 ? 'te vroeg' : komma(vers.rt), p.x + p.b - 46, p.y + 20, 14, kleur);
        }
      }

      // jij op de stoep; kort na een keuze een lijn van jou naar de gekozen plek
      if (vers && vers.gekozen != null && t - vers.t < 300) {
        const p = V.plekken[vers.gekozen];
        g.strokeStyle = K.messingLicht; g.lineWidth = 2; g.beginPath(); g.moveTo(292, 572); g.lineTo(p.x + p.b / 2, p.y + p.h / 2); g.stroke();
      }
      if (tk.persoon) tk.persoon.teken(g, naamJij(tk, s, t), BEW ? 312 : 300, 712, LENGTE, BEW ? undefined : { spiegel: true });
    },

    hud(spel) {
      const s = spel.staat();
      return `Ronde ${Math.min(s.ronde + 1, s.rondes)} van ${s.rondes}`;
    }
  };

  // ---- jij in beweging (B2, 19 december). Rust: hij leunt met zijn rug tegen de gevel, één voet tegen de muur, handen in de
  // zakken. Een keuze: hij komt los van de muur en wijst omhoog naar de plek. Raak: hand terug, korte knik. Mis: schouders op,
  // handen open. Klaar: hij duwt zich af van de muur en staat. Hij kijkt naar links, de straat in.
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { wijs: 260, raak: 360, mis: 460, klaar: 520 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const LEUN = { l: V(10, 4, 0), r: V(-4, 74, -6), zak: true, buig: -7, kop: 3, draai: -2 };
    const LOS = { l: V(6, 6, 0), r: V(-8, 10, -2), al: A(-4, 20, 'vuist'), ar: A(-6, 16, 'vuist'), buig: 2, kop: 6 };
    const WIJS = { l: V(8, 6, 0), r: V(-10, 10, -4), al: A(122, 6, 'los'), ar: A(-10, 20, 'vuist'), buig: 0, kop: 16, draai: 6 };
    const cel = { w: 0.56, h: 1.12, ax: 0.5 };
    Pb.beweging('lookout-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: LEUN }] });
    Pb.beweging('lookout-wijs', { kant: 'zij', n: 4, duur: DUUR.wijs, cel, sleutels: [
      { t: 0, h: LOS },
      { t: 0.25, h: m(LOS, { al: A(-10, 40, 'vuist'), kop: 12 }), in: 'uitloop' },
      { t: 1, h: WIJS, in: (u) => w.OW.Man.tijd.doorloop(u, 0.08) }] });
    Pb.beweging('lookout-raak', { kant: 'zij', n: 3, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: WIJS },
      { t: 0.45, h: m(LOS, { al: A(30, 90, 'vuist'), kop: -6 }), in: 'aanUit' },
      { t: 1, h: LOS, in: veer }] });
    Pb.beweging('lookout-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: WIJS },
      { t: 0.4, h: m(LOS, { al: A(24, 96, 'los'), ar: A(20, 92, 'los'), buig: -4, kop: -8, adem: 1 }), in: 'uitloop' },
      { t: 1, h: m(LOS, { al: A(10, 60, 'los'), ar: A(6, 56, 'los'), kop: -10 }), in: 'aanUit' }] });
    Pb.beweging('lookout-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: LEUN }, { t: 1, h: m(LOS, { kop: 4, buig: -2 }), in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = ['lookout-rust', 'lookout-wijs', 'lookout-raak', 'lookout-mis', 'lookout-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, s, t) {
    if (!BEW) return 'zij:0';
    const l = s.laatste;
    if (s.fase === 'klaar') return Pb.beeldOp('lookout-klaar', 1e6, tk.persoon);
    if (!l || l.soort === 'wacht') return 'lookout-rust:0';
    const ms = t - l.t, raak = l.soort === 'raak' || l.soort === 'precies', gekozen = l.gekozen != null;
    if (ms > 1400) return 'lookout-rust:0';
    if (gekozen && ms < DUUR.wijs) return Pb.beeldOp('lookout-wijs', ms, tk.persoon);
    return Pb.beeldOp(raak ? 'lookout-raak' : 'lookout-mis', ms - (gekozen ? DUUR.wijs : 0), tk.persoon);
  }

  const T = w.OW.mg.tabel;
  MG.registreer('lookout', {
    titel: T.SPELLEN.lookout.naam,
    uitleg: {
      tekst: 'Je ploeg is aan het werk, jij let op. Duikt er iemand op? Kies meteen die plek. Te vroeg of de verkeerde plek telt als fout.',
      toetsen: [['1 tot 4 of tik op de plek', 'plek kiezen'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: 'lookout',
    acties: L.acties(T),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: 176 },
    melding: { top: '46%' }
  });
})(globalThis);
