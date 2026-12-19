/* mg/teken/oefen.js (M2-MG groep 5): het beeld van Oefenen in de sportschool (logica in gedeeld/mg/oefen.js).
 *
 * Een boksschool bij avond: bakstenen muur, hoge ramen met de stad, zakken aan kettingen, een ring met touwen achterin en
 * houten vloer onder warme lampen. Je trainer houdt een stootkussen op (hoog of laag). Om het kussen trekt een gouden ring
 * samen; sla als hij precies om het kussen sluit. Na elke slag staat bij het kussen hoeveel ms je te vroeg of te laat was, en
 * rechtsboven je gemiddelde tot nu toe. Raak: het kussen veert terug en jij stapt even in. Aan het eind: "Gemiddeld 18 ms
 * te laat" (logica.verslag; de pagina zet dezelfde zin op het eindscherm).
 *
 * Mensen alleen via Persoon: jij uit de sprites van het raamwerk (zij, staan), de trainer uit Persoon.spritesNu in voorbereid.
 * Tekenen: zaal in lagen vooraf; per beeld alleen het vak rond het kussen, alles opnieuw bij een wissel.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.oefen) return;
  const L = w.OW.mg.oefen;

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
  const VLOER = 500;
  const JIJ = { x: 112, h: 196 }, HIJ = { x: 276, h: 192 };
  const KUSSEN = { x: 212, hoog: VLOER - 142, laag: VLOER - 106, r: 19 };
  const VAK = { x: 56, y: 250, b: 300, h: VLOER + 6 - 250 };          // hier beweegt de ring
  const SLA_MS = 200;

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // Jij staat links en slaat naar rechts (de man kijkt opzij naar links: gespiegeld); de trainer rechts kijkt dus zonder
  // spiegel naar jou. oe-dek: in de dekking, licht verend op de maat (lus). oe-hoog en oe-laag: een stoot op het kussen,
  // hoog of laag zoals de trainer hem ophoudt: even terug (aanloop), de stoot vanuit de heup met de achterste voet die
  // afzet, en terug in de dekking. De stoot begint in het beeld van je druk (l.t) en zit dus nooit voor het oordeel.
  const RIJEN = ['staan', 'oe-dek', 'oe-hoog', 'oe-laag'];
  const OE = { 'oe-dek': [4, 760, true], 'oe-hoog': [5, 300], 'oe-laag': [5, 300] };
  let bewegingKlaar = false;
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    const DEK = { l: been(18, 26, 0), r: been(-18, 24, -14), al: arm(64, 128, 'vuist'), ar: arm(44, 136, 'vuist'), buig: 10, kop: 8, draai: 4 };
    const VEER = Object.assign({}, DEK, { l: been(20, 34, 0), r: been(-18, 32, -16), buig: 12 });
    const reg = (naam, sleutels, cel) => P.beweging(naam, { kant: 'zij', n: OE[naam][0], duur: OE[naam][1], lus: !!OE[naam][2], sleutels, cel: cel || { w: 0.84, h: 1.04, ax: 0.58 } });
    reg('oe-dek', [{ t: 0, h: DEK }, { t: 0.5, h: VEER, in: 'zacht' }, { t: 1, h: DEK, in: 'zacht' }]);
    const stoot = (hoog) => [
      { t: 0, h: DEK },
      { t: 0.18, h: Object.assign({}, DEK, { draai: -6, al: arm(52, 138, 'vuist'), buig: 8 }), in: 'uitloop' },
      { t: 0.45, h: { l: been(30, 30, 0), r: been(-30, 10, -30), al: arm(hoog ? 92 : 64, 4, 'vuist'), ar: arm(40, 140, 'vuist'), buig: hoog ? 14 : 26, kop: hoog ? 6 : 14, draai: 12, bdraai: 6 }, in: 'aanzet' },
      { t: 1, h: DEK, in: 'uitloop' }
    ];
    reg('oe-hoog', stoot(true), { w: 0.96, h: 1.04, ax: 0.6 });
    reg('oe-laag', stoot(false), { w: 0.96, h: 1.04, ax: 0.6 });
    bewegingKlaar = true;
  }
  const oe = (rij, ms) => {
    const [n, duur, lus] = OE[rij];
    const p = lus ? ((ms / duur) % 1 + 1) % 1 : Math.max(0, Math.min(1, ms / duur));
    return rij + ':' + Math.min(n - 1, Math.floor(p * (lus ? n : n - 0.001)));
  };
  const SPIEGEL = { spiegel: true };
  const ZAAD_TRAINER = 2603;
  const SLAG = '#0A0F13';
  const HOUT = { l: '#8A6440', b: '#6E4E32', s: '#553C26', d: '#3A2918' };

  let K = null, trainer = null, vorigeSleutel = '', vorigeRing = '';

  function rr(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath();
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn, font) {
    g.font = `${gewicht || 600} ${maat}px ${font || K.fTekst}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }
  function ms(f) { const n = Math.round(Math.abs(f)); return n <= 4 ? 'Precies' : `${n} ms te ${f > 0 ? 'laat' : 'vroeg'}`; }

  // ---------------------------------------------------------------- zaal (laag vooraf)
  function tekenZaal(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, KOP, B, VLOER + 40 - KOP); g.clip();
    // bakstenen muur
    g.fillStyle = D.lin(g, 0, KOP, 0, VLOER, [[0, '#2A1A16'], [1, '#3A2420']]); g.fillRect(0, KOP, B, VLOER - KOP);
    for (let r = 0; r < 24; r++) for (let c = -1; c < 10; c++) {
      const x = c * 40 + (r % 2 ? 20 : 0), y = KOP + r * 18;
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + 38, y, 2, 18); g.fillRect(x, y + 16, 40, 2);
      g.fillStyle = 'rgba(255,200,160,0.03)'; g.fillRect(x, y, 38, 1);
    }
    // hoge ramen met de stad
    for (const rx of [18, 132, 246]) {
      const ry = KOP + 22, rb = 96, rh = 120;
      g.save(); g.beginPath(); g.rect(rx, ry, rb, rh); g.clip();
      D.lucht(g, B, ry + rh, { zaad: 5 + rx, sterren: 10 });
      D.skyline(g, B, { basis: ry + rh, hoog: 70, zaad: 17 + rx });
      g.restore();
      g.fillStyle = '#1A1210'; g.fillRect(rx - 4, ry - 4, rb + 8, 4); g.fillRect(rx - 4, ry + rh, rb + 8, 6);
      g.fillStyle = '#22252A'; for (let i = 1; i < 3; i++) g.fillRect(rx + i * rb / 3 - 1, ry, 3, rh);
      g.fillRect(rx, ry + rh / 2 - 1, rb, 3);
    }
    // een bord aan de muur
    g.fillStyle = '#1F5A3E'; rr(g, 140, KOP + 160, 80, 26, 4); g.fill();
    tekst(g, 'Boksschool', 180, KOP + 173, 11, '#CFEFDB', 700);
    // ring achterin: paal en drie touwen
    g.fillStyle = '#1A1416'; g.fillRect(0, VLOER - 120, B, 6);
    for (const [y, kl] of [[VLOER - 110, '#A8322C'], [VLOER - 84, '#E9E2D0'], [VLOER - 58, '#2E4E8A']]) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y + 3, B, 3);
      g.fillStyle = kl; g.fillRect(0, y, B, 4);
    }
    g.fillStyle = '#2A2E34'; g.fillRect(340, VLOER - 124, 10, 124);
    // zakken aan kettingen links
    for (const zx of [36]) {
      g.fillStyle = '#5E6A74'; g.fillRect(zx - 1, KOP, 2, 120);
      g.fillStyle = '#5A1E1A'; rr(g, zx - 18, KOP + 120, 36, 120, 12); g.fill();
      g.fillStyle = '#7A2A24'; rr(g, zx - 16, KOP + 122, 18, 114, 10); g.fill();
      g.fillStyle = '#2A0E0C'; g.fillRect(zx - 18, KOP + 160, 36, 4); g.fillRect(zx - 18, KOP + 200, 36, 4);
      D.schaduw(g, zx + 6, VLOER, 30, 5, 0.4);
    }
    // lampen
    for (const lx of [90, 270]) {
      g.fillStyle = '#111'; g.fillRect(lx - 1, KOP, 2, 20);
      g.fillStyle = '#2A2A2A'; g.beginPath(); g.moveTo(lx - 22, KOP + 34); g.lineTo(lx + 22, KOP + 34); g.lineTo(lx + 8, KOP + 18); g.lineTo(lx - 8, KOP + 18); g.closePath(); g.fill();
      g.fillStyle = '#FFE3A0'; g.fillRect(lx - 16, KOP + 33, 32, 3);
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = D.lin(g, lx, KOP + 36, lx, VLOER, [[0, 'rgba(255,216,138,0.16)'], [1, 'rgba(255,216,138,0.02)']]);
      g.beginPath(); g.moveTo(lx - 16, KOP + 36); g.lineTo(lx + 16, KOP + 36); g.lineTo(lx + 100, VLOER); g.lineTo(lx - 100, VLOER); g.closePath(); g.fill();
      g.restore();
      D.gloed(g, lx, KOP + 36, 40, '#FFD88A', 0.5);
    }
    // houten vloer met planken en glans
    g.fillStyle = D.lin(g, 0, VLOER - 4, 0, VLOER + 40, [[0, HOUT.b], [1, HOUT.d]]); g.fillRect(0, VLOER - 4, B, 44);
    for (let x = -10; x < B; x += 34) { g.fillStyle = HOUT.d; g.fillRect(x, VLOER - 4, 2, 44); }
    g.fillStyle = HOUT.l; g.fillRect(0, VLOER - 4, B, 2);
    D.weerschijn(g, 90, VLOER, 30, { b: 40, kleur: '#FFD88A' });
    D.weerschijn(g, 270, VLOER, 30, { b: 40, kleur: '#FFD88A' });
    D.vignet(g, B, VLOER + 60, 0.45);
    g.restore();
    g.fillStyle = K.lijnSterk; g.fillRect(0, VLOER + 40, B, 1);
  }
  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    tekst(g, 'Sla als de ring om het kussen sluit', B / 2, 47, 16, K.tekst, 700, 'center', K.fKop);
    g.fillStyle = K.bgDiep; g.fillRect(0, VLOER + 41, B, H - VLOER - 41);
    tekst(g, 'Oefenen telt niet mee. Je leert je timing kennen.', B / 2, 600, 12, K.tekst2, 400);
    tekst(g, 'Spatie, Enter of tik', B / 2, 620, 12, K.tekst2, 400);
  }

  // ---------------------------------------------------------------- per beeld
  function pips(g, st) {
    const n = st.rondes, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - 6, y - 6, 14, 14);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u === 'raak' || u === 'precies' ? K.geld : K.gezocht;
      g.fillRect(x - 7, y - 7, 14, 14);
    }
  }
  const goed = s => s === 'raak' || s === 'precies';

  function kussen(g, y, veer, kleur) {
    const x = KUSSEN.x + veer;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 3, y + 4, KUSSEN.r, KUSSEN.r * 1.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7A1E1A'; g.beginPath(); g.ellipse(x, y, KUSSEN.r, KUSSEN.r * 1.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#A8322C'; g.beginPath(); g.ellipse(x - 3, y - 3, KUSSEN.r - 5, KUSSEN.r * 1.2 - 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = kleur || '#E9E2D0'; g.beginPath(); g.arc(x - 2, y - 2, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x - 10, y - 14, 5, 8);
  }
  function ring(g, y, p) {
    // p: 1 groot, 0 precies om het kussen, negatief: te laat (dan krimpt hij er rood in)
    const r = KUSSEN.r * 1.25 + Math.max(-0.4, p) * 78;
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 7; g.beginPath(); g.arc(KUSSEN.x, y, Math.max(4, r), 0, Math.PI * 2); g.stroke();
    g.strokeStyle = p < -0.02 ? K.gezocht : p < 0.12 ? K.geld : K.messing; g.lineWidth = 4;
    g.beginPath(); g.arc(KUSSEN.x, y, Math.max(4, r), 0, Math.PI * 2); g.stroke();
    // het doel: een dunne lijn om het kussen
    g.strokeStyle = 'rgba(238,240,234,0.55)'; g.lineWidth = 1.5; g.setLineDash([4, 4]);
    g.beginPath(); g.arc(KUSSEN.x, y, KUSSEN.r * 1.25, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  }
  function pil(g, t, x, y, kleur) {
    g.font = `700 15px ${K.fKop}`;
    const b = g.measureText(t).width + 24;
    g.fillStyle = 'rgba(10,15,19,0.88)'; rr(g, x - b / 2, y - 15, b, 30, 15); g.fill();
    g.strokeStyle = kleur; g.lineWidth = 2; rr(g, x - b / 2, y - 15, b, 30, 15); g.stroke();
    tekst(g, t, x, y + 1, 15, kleur, 700, 'center', K.fKop);
  }

  function vak(g, tk, st, t, alleen) {
    const ls = tk.laag('zaal').width / B;
    if (alleen) {
      g.save(); g.beginPath(); g.rect(VAK.x, VAK.y, VAK.b, VAK.h); g.clip();
      plak(g, tk.laag('zaal'), ls, VAK.x, VAK.y, VAK.b, VAK.h, VAK.x, VAK.y);
    }
    const l = st.laatste;
    const uit = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
    const hoog = st.fase === 'ronde' ? st.hoog : uit ? uit.hoog : st.hoog;
    const y = hoog ? KUSSEN.hoog : KUSSEN.laag;
    const na = uit ? t - uit.t : 1e6;
    const slaat = uit && uit.soort !== 'tijd' && na < SLA_MS;
    // trainer (de man kijkt opzij naar links: zonder spiegel kijkt hij naar jou), jij, dan het kussen in zijn hand
    if (trainer) {
      const b = trainer.beelden['zij:0'], s = HIJ.h / trainer.H;
      g.drawImage(trainer.doek, b.x, b.y, b.w, b.h, HIJ.x - b.ax * s, VLOER - b.ay * s, b.w * s, b.h * s);
    }
    // jij: in de dekking op de maat van de ring, of de stoot (hoog of laag) vanaf je druk
    if (tk.persoon) {
      const stoot = uit && uit.soort !== 'tijd' && na < OE['oe-hoog'][1];
      const naam = st.fase === 'klaar' ? 'staan:0' : stoot ? oe(hoog ? 'oe-hoog' : 'oe-laag', na) : oe('oe-dek', t);
      tk.persoon.teken(g, naam, JIJ.x + (slaat ? Math.round(Math.sin(na / SLA_MS * Math.PI) * 8) : 0), VLOER, JIJ.h, SPIEGEL);
    }
    const veer = uit && goed(uit.soort) && na < 260 ? Math.round(Math.sin(na / 260 * Math.PI) * 9) : 0;
    // arm van de trainer naar het kussen (eenvoudige mouw)
    g.strokeStyle = '#2A2E34'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(HIJ.x - 8, VLOER - HIJ.h * 0.68); g.lineTo(KUSSEN.x + 14 + veer, y + 4); g.stroke(); g.lineCap = 'butt';
    kussen(g, y, veer, uit && goed(uit.soort) && na < 300 ? '#8EE3A8' : null);
    if (st.fase === 'ronde') { const p = tk.spel.ring(t); if (p != null) ring(g, y, p); }
    if (uit && goed(uit.soort) && na < 420) {
      const f = na / 420;
      g.strokeStyle = MG.decor.alfa('#F6D27A', 1 - f); g.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, r0 = 26 + f * 16, r1 = 36 + f * 26;
        g.beginPath(); g.moveTo(KUSSEN.x + veer + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(KUSSEN.x + veer + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke();
      }
    }
    if (uit && uit.soort !== 'tijd') pil(g, ms(uit.fout), KUSSEN.x + 20, y - 62, goed(uit.soort) ? K.geld : K.gezocht);
    else if (uit) pil(g, 'Niet geslagen', KUSSEN.x + 20, y - 62, K.gezocht);
    if (alleen) g.restore();
  }

  function scene(g, tk, st, t) {
    const ls = tk.laag('zaal').width / B;
    heel(g, tk.laag('zaal'));
    vak(g, tk, st, t, false);
    plak(g, tk.laag('kop'), ls, 0, 0, B, KOP, 0, 0);
    plak(g, tk.laag('kop'), ls, 0, VLOER + 41, B, H - VLOER - 41, 0, VLOER + 41);
    pips(g, st);
    // je gemiddelde tot nu toe
    const gem = st.gemiddeld;
    g.fillStyle = 'rgba(10,15,19,0.8)'; rr(g, 16, 556, B - 32, 30, 8); g.fill();
    tekst(g, gem == null ? 'Je gemiddelde komt hier' : st.fase === 'klaar' ? L.verslag(gem) : `Gemiddeld tot nu: ${ms(gem).toLowerCase()}`, B / 2, 571, 14,
      gem == null ? K.tekst2 : Math.abs(gem) <= 10 ? K.geld : K.messingLicht, 600);
  }

  const teken = {
    voorbereid(tk) {
      K = MG.kleuren();
      vorigeSleutel = ''; vorigeRing = '';
      tk.laag('zaal', tekenZaal);
      tk.laag('kop', tekenKop);
      const P = w.OW.Persoon;
      let zaad = ZAAD_TRAINER, spec = P.spec(P.willekeurig(zaad, { rol: 'omstander' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'omstander' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      trainer = P.spritesNu(spec, { H: P.spriteMaat(HIJ.h * css, 1, dpr), rijen: ['zij'] });
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      tk.spel = spel;
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}`;
      if (sleutel !== vorigeSleutel) { vorigeSleutel = sleutel; scene(g, tk, st, t); return; }
      const anim = l && l.soort !== 'wacht' && t - l.t < 440;
      const p = st.fase === 'ronde' ? spel.ring(t) : null;
      const dek = st.fase !== 'klaar' ? Math.floor(t / (OE['oe-dek'][1] / OE['oe-dek'][0])) : 0;   // de dekking veert: een nieuw beeld
      const rs = `${p == null ? '' : Math.round(p * 400)}|${anim ? Math.round(t / 16) : ''}|${dek}`;
      if (rs !== vorigeRing) { vorigeRing = rs; vak(g, tk, st, t, true); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Slag ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('oefen', {
    titel: 'Oefenen',
    uitleg: {
      tekst: 'Je trainer houdt een kussen op. Sla op het moment dat de gouden ring precies om het kussen sluit. Na elke slag zie je hoeveel ms je te vroeg of te laat was.',
      toetsen: [['Spatie, Enter of tik', 'slaan'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: L.tabel,
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { bewegingen(); return RIJEN; }, hoogte: JIJ.h }
  });
})(globalThis);
