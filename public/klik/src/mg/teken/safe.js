/* mg/teken/safe.js (M2-MG groep 3): het beeld van Kluis kraken (logica in gedeeld/mg/safe.js).
 *
 * De kluiskelder van een bank bij nacht. Achter: betonnen wanden met rijen messing kluisjes, een lamp linksboven met een
 * lichtkegel. Midden: een ronde stalen kluisdeur met grendels, een scharnier rechts en een draaiwiel; in het midden de grote
 * draaiknop met de cijfers 0 tot 9 en bovenaan een gouden pijl. Voor: een natte tegelvloer die het licht spiegelt. Jij staat
 * links voor de deur (je eigen personage van opzij).
 *
 * Wat je moet doen: het streepje van het cijfer dat je zoekt gloeit goud en wordt feller naarmate het de pijl nadert; staat
 * het eronder, dan is de pijl groen. Druk dan. De ring om de knop is de tijd van de ronde. Boven de deur staat de code: een
 * raak valt er groen in, een mis wordt rood en de knop schokt terug. Lukt het slot, dan gaat de deur op een kier en valt
 * er goudlicht uit.
 *
 * Tekenen: het decor, de knop zelf en de vaste teksten staan in lagen die één keer vooraf getekend worden. Per beeld wordt
 * alleen het vak van de knop opnieuw geplakt (en gedraaid); bij een wissel van ronde of uitslag het hele doek.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.safe) return;
  const L = w.OW.mg.safe;

  const B = 360, H = 640;
  const DEUR = { x: 206, y: 292, r: 146 };                 // de kluisdeur
  const KNOP = { x: 206, y: 292, r: 74 };                  // de draaiknop
  const VAK = { x: KNOP.x - 104, y: KNOP.y - 118, b: 208, h: 214 };   // wat per beeld opnieuw komt (knop, pijl, tijdring)
  const VLOER = 572, JIJ_X = 52, LENGTE = 214;
  const CODE = { y: 96, h: 40 };

  // ---- beeld: staal, beton en messing (licht, basis, schaduw, diep, omtrek) ----
  const STAAL = { l: '#B9C4CB', b: '#8A979F', s: '#5F6C74', d: '#3C474E', o: '#20282D' };
  const DONKER = { l: '#59656C', b: '#414B51', s: '#2E363B', d: '#1D2327', o: '#101417' };
  const MES = { l: '#F1D58A', b: '#C9A04A', s: '#94712C', d: '#5E4518', o: '#33250C' };
  const BETON = ['#1A2227', '#151C20', '#10161A'];
  const SLAG = '#05080A';

  let K = null;
  let vorige = '';

  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }
  function cirkel(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
  // een bol vlak met licht linksboven en schaduw rechtsonder (alleen in lagen: verloop)
  function bol(g, x, y, r, L, schuin) {
    const v = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    v.addColorStop(0, L.l); v.addColorStop(0.45, L.b); v.addColorStop(1, L.s);
    g.fillStyle = v; cirkel(g, x, y, r); g.fill();
    g.lineWidth = Math.max(1.5, r * 0.04); g.strokeStyle = L.o; g.stroke();
    if (schuin !== false) {
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = Math.max(1, r * 0.035);
      g.beginPath(); g.arc(x, y, r * 0.9, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    }
  }

  // ---------------------------------------------------------------- het decor (één keer)
  function kluisjes(g, x0, y0, kol, rij, b, h) {
    for (let r = 0; r < rij; r++) for (let c = 0; c < kol; c++) {
      const x = x0 + c * (b + 3), y = y0 + r * (h + 3);
      g.fillStyle = MES.o; g.fillRect(x - 1, y - 1, b + 2, h + 2);
      const v = g.createLinearGradient(x, y, x + b, y + h);
      v.addColorStop(0, '#6B5530'); v.addColorStop(1, '#3E3018');
      g.fillStyle = v; g.fillRect(x, y, b, h);
      g.fillStyle = 'rgba(255,230,170,0.18)'; g.fillRect(x, y, b, 1.5); g.fillRect(x, y, 1.5, h);
      g.fillStyle = MES.l; g.fillRect(x + b / 2 - 2, y + h / 2 - 1, 4, 3);
      g.fillStyle = MES.d; g.fillRect(x + 3, y + 3, b * 0.36, 3);
    }
  }

  function tekenKelder(g) {
    const D = MG.decor;
    // wand: beton met naden, donkerder naar rechtsonder
    const v = g.createLinearGradient(0, 0, B, H);
    v.addColorStop(0, BETON[0]); v.addColorStop(0.6, BETON[1]); v.addColorStop(1, BETON[2]);
    g.fillStyle = v; g.fillRect(0, 0, B, H);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 40; y < 470; y += 70) g.fillRect(0, y, B, 2);
    for (let x = 0; x < B; x += 120) g.fillRect(x, 0, 2, 470);
    // kluisjes op de wand, links en rechts achter de deur
    kluisjes(g, 4, 156, 2, 7, 30, 38);
    kluisjes(g, 322, 156, 2, 7, 30, 38);
    // plafond met een strook schaduw en een lamp linksboven
    g.fillStyle = '#0B1013'; g.fillRect(0, 0, B, 24);
    g.fillStyle = '#20292E'; g.fillRect(0, 24, B, 3);
    g.save(); g.globalCompositeOperation = 'lighter';
    const kegel = g.createLinearGradient(0, 30, 0, VLOER);
    kegel.addColorStop(0, D.alfa('#FFE3A8', 0.22)); kegel.addColorStop(1, D.alfa('#FFE3A8', 0.02));
    g.fillStyle = kegel;
    g.beginPath(); g.moveTo(96, 34); g.lineTo(124, 34); g.lineTo(330, VLOER); g.lineTo(-40, VLOER); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = '#0B1013'; g.fillRect(108, 0, 4, 22);
    g.fillStyle = '#2A3338'; pil(g, 90, 20, 40, 14, 4); g.fill();
    g.fillStyle = '#FFF1CC'; g.fillRect(96, 32, 28, 4);
    D.gloed(g, 110, 34, 70, '#FFD88A', 0.55);

    // de vloer: tegels in perspectief, nat
    g.fillStyle = '#0C1215'; g.fillRect(0, 470, B, H - 470);
    let yy = 472, rh = 6;
    while (yy < H) {
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, yy, B, 1);
      const n = Math.round(B / (rh * 3.2));
      for (let i = 0; i <= n; i++) { const x = B / 2 + (i - n / 2) * (B / n) * (1 + (yy - 470) / 260); g.fillRect(x, yy, 1, rh); }
      yy += rh + 1; rh = Math.min(24, rh * 1.22);
    }
    g.fillStyle = '#20292E'; g.fillRect(0, 468, B, 3);

    // de kluisdeur: schaduw, kozijn in de wand, ring met grendels, vlak, scharnier rechts
    D.schaduw(g, DEUR.x + 8, VLOER - 96, 170, 26, 0.6);
    g.fillStyle = SLAG; cirkel(g, DEUR.x + 10, DEUR.y + 12, DEUR.r + 14); g.fill();
    bol(g, DEUR.x, DEUR.y, DEUR.r + 12, DONKER);
    bol(g, DEUR.x, DEUR.y, DEUR.r, STAAL);
    // ring van grendels
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, x = DEUR.x + Math.cos(a) * (DEUR.r - 14), y = DEUR.y + Math.sin(a) * (DEUR.r - 14);
      bol(g, x, y, 6.5, STAAL, false);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x - 3, y - 4, 2, 2);
    }
    // binnenvlak met twee draaiende groeven
    g.strokeStyle = STAAL.s; g.lineWidth = 3; cirkel(g, DEUR.x, DEUR.y, DEUR.r - 28); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5; cirkel(g, DEUR.x - 1, DEUR.y - 1, DEUR.r - 30); g.stroke();
    g.strokeStyle = STAAL.s; g.lineWidth = 2; cirkel(g, DEUR.x, DEUR.y, KNOP.r + 30); g.stroke();
    // scharnier rechts
    for (const dy of [-80, 62]) {
      g.fillStyle = SLAG; g.fillRect(DEUR.x + DEUR.r - 6, DEUR.y + dy + 4, 26, 30);
      const s = g.createLinearGradient(0, DEUR.y + dy, 0, DEUR.y + dy + 26);
      s.addColorStop(0, STAAL.l); s.addColorStop(1, STAAL.d);
      g.fillStyle = s; g.fillRect(DEUR.x + DEUR.r - 10, DEUR.y + dy, 24, 26);
      g.fillStyle = STAAL.o; g.fillRect(DEUR.x + DEUR.r - 10, DEUR.y + dy + 12, 24, 2);
    }
    // naamplaat onder de knop
    g.fillStyle = MES.o; pil(g, DEUR.x - 46, DEUR.y + 96, 92, 18, 3); g.fill();
    const np = g.createLinearGradient(0, DEUR.y + 97, 0, DEUR.y + 113);
    np.addColorStop(0, MES.l); np.addColorStop(1, MES.s);
    g.fillStyle = np; pil(g, DEUR.x - 45, DEUR.y + 97, 90, 16, 3); g.fill();
    g.font = `700 10px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = MES.o; g.fillText('Onderbank 1931', DEUR.x, DEUR.y + 105);
    // het licht van de lamp valt op de linkerbovenkant van de deur
    D.gloed(g, DEUR.x - 70, DEUR.y - 80, 120, '#FFE3A8', 0.16);

    // de vloer spiegelt de deur en de lamp
    D.spiegel(g, 470, 100, { sterkte: 0.22, golf: 0.6, glans: true, zaad: 4 });
    D.weerschijn(g, 110, 474, 120, { b: 16, kleur: '#FFD88A' });
    D.schaduw(g, JIJ_X, VLOER + 1, 36, 7, 0.7);
    D.mist(g, 430, B, 60, 0.08);
    D.vignet(g, B, H, 0.55);
  }

  // De draaiknop. Wat bij draaien gelijk blijft (schaduw, rand, schijf met het licht van de lamp linksboven, de bolle greep)
  // staat in een laag en wordt recht geplakt; wat meedraait (ribbels, streepjes, cijfers en de balk van de greep) wordt per
  // beeld als lijnen en tekst getekend. Een gedraaide bitmap van de hele knop kostte per beeld het meeste rekenwerk van het
  // spel (gladmaken van elke pixel); lijnen op de juiste hoek zijn even scherp en veel lichter.
  function tekenKnopVast(g) {
    const { x, y, r } = KNOP;
    g.fillStyle = 'rgba(0,0,0,0.55)'; cirkel(g, x + 6, y + 8, r + 4); g.fill();
    bol(g, x, y, r + 2, DONKER, false);
    const v = g.createRadialGradient(x - 20, y - 24, 4, x, y, r - 8);
    v.addColorStop(0, '#2C353B'); v.addColorStop(1, '#161C20');
    g.fillStyle = v; cirkel(g, x, y, r - 8); g.fill();
    bol(g, x, y, 22, STAAL);
  }
  const RIBBELS = 60, STREEPJES = 50;
  // het deel dat meedraait, op hoek a (radialen) rond (cx, cy)
  function tekenKnopDraai(g, cx, cy, a) {
    const r = KNOP.r;
    const lijn = (n, van, tot, kies) => {
      g.beginPath();
      for (let i = 0; i < n; i++) {
        if (!kies(i)) continue;
        const h = a + i / n * Math.PI * 2, sx = Math.sin(h), cy2 = Math.cos(h);
        g.moveTo(cx + sx * van, cy - cy2 * van); g.lineTo(cx + sx * tot, cy - cy2 * tot);
      }
      g.stroke();
    };
    g.lineWidth = 2;
    g.strokeStyle = DONKER.l; lijn(RIBBELS, r - 1, r + 2, i => i % 2 === 0);
    g.strokeStyle = DONKER.s; lijn(RIBBELS, r - 1, r + 2, i => i % 2 === 1);
    g.strokeStyle = '#8E9AA1'; g.lineWidth = 1.2; lijn(STREEPJES, r - 10, r - 16, i => i % 5 !== 0);
    g.strokeStyle = '#E9EEF0'; g.lineWidth = 2.4; lijn(STREEPJES, r - 10, r - 22, i => i % 5 === 0);
    g.font = `700 15px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#E9EEF0';
    for (let d = 0; d < 10; d++) {
      const h = a + d * 36 * Math.PI / 180;
      tk0.doek.begin();
      g.translate(cx + Math.sin(h) * (r - 34), cy - Math.cos(h) * (r - 34)); g.rotate(h);
      g.fillText(String(d), 0, 0);
    }
    // de balk van de greep
    tk0.doek.begin();
    g.translate(cx, cy); g.rotate(a);
    g.fillStyle = STAAL.d; g.fillRect(-4, -18, 8, 36);
    g.fillStyle = STAAL.l; g.fillRect(-3, -17, 2, 34);
    tk0.doek.begin();
  }

  // vaste teksten en de plaat voor de code
  function tekenTekst(g) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 17px ${K.fKop}`;
    const t = 'Druk als het gouden streepje onder de pijl staat';
    g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, 11, 49, B - 22, 34, 17); g.fill();
    g.fillStyle = K.bgDiep; pil(g, 8, 46, B - 16, 34, 17); g.fill();
    g.strokeStyle = K.messing; g.lineWidth = 2; pil(g, 9, 47, B - 18, 32, 16); g.stroke();
    g.fillStyle = K.tekst; g.font = `600 14px ${K.fTekst}`; g.fillText(t, B / 2, 63);
  }

  function tekenPlaat(g, n) {
    const b = Math.min(300, 30 + n * 42), x = (B - b) / 2;
    g.fillStyle = 'rgba(0,0,0,0.55)'; pil(g, x + 3, CODE.y + 4, b, CODE.h + 8, 8); g.fill();
    g.fillStyle = '#0B1013'; pil(g, x, CODE.y, b, CODE.h + 8, 8); g.fill();
    g.strokeStyle = MES.s; g.lineWidth = 2; pil(g, x + 1, CODE.y + 1, b - 2, CODE.h + 6, 7); g.stroke();
  }

  // ---------------------------------------------------------------- per beeld
  function codeVak(i, n) { const b = Math.min(300, 30 + n * 42), x0 = (B - b) / 2 + 15; return { x: x0 + i * 42, y: CODE.y + 6, b: 36, h: CODE.h - 4 }; }

  function tekenCode(g, st) {
    const n = st.rondes;
    tk0.plak(tk0.laag('plaat'), 0, 0, B, 160, 0, 0);
    for (let i = 0; i < n; i++) {
      const v = codeVak(i, n), u = st.uitslagen[i];
      const goed = u === 'raak' || u === 'precies';
      g.fillStyle = u ? (goed ? '#123222' : '#3A1414') : i === st.ronde && st.fase !== 'klaar' ? '#2B2412' : '#151C20';
      pil(g, v.x, v.y, v.b, v.h, 5); g.fill();
      g.strokeStyle = u ? (goed ? K.geld : K.gezocht) : i === st.ronde && st.fase !== 'klaar' ? K.messing : '#2C363C';
      g.lineWidth = 2; pil(g, v.x + 1, v.y + 1, v.b - 2, v.h - 2, 4); g.stroke();
      g.font = `700 22px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (goed) { g.fillStyle = K.geld; g.fillText(String(st.code[i]), v.x + v.b / 2, v.y + v.h / 2 + 1); }
      else if (u) { g.fillStyle = K.gezocht; g.fillText('×', v.x + v.b / 2, v.y + v.h / 2 + 1); }
      else { g.fillStyle = i === st.ronde ? K.messingLicht : '#4A555C'; g.fillText('?', v.x + v.b / 2, v.y + v.h / 2 + 1); }
    }
    // de pips van de rondes voor het raamwerk staan in het eindscherm; hier de code
  }

  let tk0 = null;

  function tekenKnopVak(g, spel, st, t, dx) {
    tk0.plak(tk0.laag('kelder'), VAK.x, VAK.y, VAK.b, VAK.h, VAK.x, VAK.y);
    const hoek = spel.hoek(t);
    const a = hoek * Math.PI / 180;
    const R = KNOP.r + 12;
    tk0.plak(tk0.laag('knop'), KNOP.x - R, KNOP.y - R, 2 * R, 2 * R, KNOP.x - R + dx, KNOP.y - R);
    tekenKnopDraai(g, KNOP.x + dx, KNOP.y, a);
    // het streepje van het cijfer dat je zoekt: goud, feller naarmate het de pijl nadert
    const ronde = st.fase === 'ronde';
    const gl = ronde ? spel.gloed(t) : 0;
    if (ronde) {
      const sa = (st.cijfer * 36 + hoek) * Math.PI / 180;
      const sx = KNOP.x + dx + Math.sin(sa) * (KNOP.r - 16), sy = KNOP.y - Math.cos(sa) * (KNOP.r - 16);
      g.globalAlpha = 0.35 + 0.65 * gl;
      g.fillStyle = K.messingLicht; cirkel(g, sx, sy, 7 + 9 * gl); g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = K.messing; g.lineWidth = 5;
      g.beginPath(); g.moveTo(KNOP.x + dx + Math.sin(sa) * (KNOP.r - 4), KNOP.y - Math.cos(sa) * (KNOP.r - 4));
      g.lineTo(KNOP.x + dx + Math.sin(sa) * (KNOP.r - 26), KNOP.y - Math.cos(sa) * (KNOP.r - 26)); g.stroke();
    }
    // de tijd van de ronde: een ring om de knop die leegloopt
    if (ronde && !st.zonderKlok) {
      const rest = Math.max(0, Math.min(1, (st.einde - t) / (st.einde - st.begin)));
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 7; cirkel(g, KNOP.x, KNOP.y, KNOP.r + 15); g.stroke();
      g.strokeStyle = rest < 0.25 ? K.gezocht : K.tekst2; g.lineWidth = 4;
      g.beginPath(); g.arc(KNOP.x, KNOP.y, KNOP.r + 15, -Math.PI / 2, -Math.PI / 2 + rest * Math.PI * 2); g.stroke();
    }
    // de pijl bovenaan: goud, groen als het streepje eronder staat; na een druk de kleur van de uitslag
    const l = st.laatste, vers = l && l.soort !== 'wacht' && l.soort !== 'dicht' && t - l.t < 600 ? l : null;
    const nu = ronde && Math.abs(t - st.doel) <= 90;
    const kleur = vers ? (vers.soort === 'raak' || vers.soort === 'precies' ? K.geld : K.gezocht) : nu ? K.geld : K.messing;
    const px = KNOP.x, py = KNOP.y - KNOP.r - 6;
    if (nu || vers) { g.globalAlpha = 0.35; g.fillStyle = kleur; cirkel(g, px, py - 10, 22); g.fill(); g.globalAlpha = 1; }
    g.fillStyle = SLAG; g.beginPath(); g.moveTo(px - 15, py - 24); g.lineTo(px + 17, py - 24); g.lineTo(px + 1, py + 3); g.closePath(); g.fill();
    g.fillStyle = kleur; g.beginPath(); g.moveTo(px - 16, py - 26); g.lineTo(px + 16, py - 26); g.lineTo(px, py); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(px - 12, py - 25, 18, 2);
  }

  const goed = x => x === 'precies' || x === 'raak';

  // ---- jij in beweging (B2, 19 december). Rust: tegen de deur, één hand op de draaiknop, de andere plat op het staal, het
  // hoofd schuin om te luisteren. Een druk: een kleine draai van de pols (even aanzetten, draaien, terug). Raak: een knik. Mis:
  // de hand schiet los, hij leunt terug. Klaar: open: hij stapt terug, rechtop; dicht: hij laat de schouders zakken.
  // Jij kijkt naar rechts, naar de kluis (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { draai: 220, raak: 300, mis: 420 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const DEUR_ = { l: V(14, 12, 0), r: V(-12, 8, -4), al: A(112, 26, 'grijp'), ar: A(86, 14, 'los'), buig: 8, kop: 8, heup: 6, draai: 4 };
    const cel = { w: 0.62, h: 1.1, ax: 0.42 };
    Pb.beweging('safe-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: DEUR_ }] });
    Pb.beweging('safe-draai', { kant: 'zij', n: 3, duur: DUUR.draai, cel, sleutels: [
      { t: 0, h: m(DEUR_, { al: A(108, 34, 'grijp') }) }, { t: 0.5, h: m(DEUR_, { al: A(116, 18, 'vuist'), kop: 6 }), in: 'aanzet' }, { t: 1, h: DEUR_, in: veer }] });
    Pb.beweging('safe-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [{ t: 0, h: m(DEUR_, { kop: -4 }) }, { t: 1, h: DEUR_, in: veer }] });
    Pb.beweging('safe-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: DEUR_ }, { t: 0.3, h: m(DEUR_, { al: A(70, 80, 'los'), ar: A(40, 70, 'los'), buig: -6, kop: -4, heup: 2, draai: -4 }), in: 'uitloop' },
      { t: 1, h: m(DEUR_, { al: A(96, 50, 'los'), ar: A(70, 30, 'los'), buig: 4, kop: -8 }), in: 'aanUit' }] });
    Pb.beweging('safe-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-2, 20, 'vuist'), ar: A(-6, 16, 'vuist'), buig: -3, kop: 6 } }] });
    Pb.beweging('safe-dicht', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 6, 0), r: V(-6, 6, 0), al: A(40, 80, 'los'), ar: A(4, 20, 'vuist'), buig: 10, kop: -14 } }] });
    return true;
  }
  const RIJ_NIEUW = ['safe-rust', 'safe-draai', 'safe-raak', 'safe-mis', 'safe-klaar', 'safe-dicht'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return 'zij:0';
    if (st.fase === 'klaar') return st.treffers * 2 >= st.rondes ? 'safe-klaar:0' : 'safe-dicht:0';
    if (!l || l.soort === 'wacht') return 'safe-rust:0';
    const ms = t - l.t, gedrukt = l.soort !== 'tijd';
    if (gedrukt && ms < DUUR.draai) return Pb.beeldOp('safe-draai', ms, tk.persoon);
    return Pb.beeldOp(goed(l.soort) ? 'safe-raak' : 'safe-mis', ms - (gedrukt ? DUUR.draai : 0), tk.persoon);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = MG.kleuren();
      vorige = '';
      tk0 = tk;
      tk.laag('kelder', tekenKelder);
      tk.laag('knop', tekenKnopVast);
      tk.laag('tekst', tekenTekst);
      tk.laag('plaat', g => tekenPlaat(g, tk.st.rondes));
      tk.ls = tk.laag('kelder').width / B;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      tk0 = tk;
      const vers = l && l.soort !== 'wacht' && t - l.t < 420 ? l : null;
      const schok = vers && !goed(vers.soort) ? Math.round(Math.sin((t - vers.t) / 16) * 6 * (1 - (t - vers.t) / 420)) : 0;
      const open = st.fase === 'klaar' && st.treffers * 2 >= st.rondes;
      const jij = naamJij(tk, st, l, t);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${open}|${jij}|${tk.doek.canvas.width}`;
      if (sleutel === vorige && !open) { tekenKnopVak(g, spel, st, t, schok); return; }
      vorige = sleutel;
      tk.plak(tk.laag('kelder'), 0, 0, B, H, 0, 0);
      if (open) {
        // de deur op een kier: een gouden spleet aan de linkerkant en licht op de vloer
        g.fillStyle = '#090C0E'; g.beginPath(); g.arc(DEUR.x, DEUR.y, DEUR.r + 12, Math.PI * 0.55, Math.PI * 1.45); g.fill();
        g.fillStyle = '#E9B949'; g.globalAlpha = 0.85;
        g.beginPath(); g.moveTo(DEUR.x - DEUR.r + 4, DEUR.y - 110); g.lineTo(DEUR.x - DEUR.r + 26, DEUR.y - 100); g.lineTo(DEUR.x - DEUR.r + 26, DEUR.y + 100); g.lineTo(DEUR.x - DEUR.r + 4, DEUR.y + 110); g.closePath(); g.fill();
        g.globalAlpha = 0.3; g.beginPath(); g.moveTo(DEUR.x - DEUR.r + 4, DEUR.y + 110); g.lineTo(DEUR.x - DEUR.r + 26, DEUR.y + 100); g.lineTo(B, VLOER + 40); g.lineTo(0, VLOER + 60); g.closePath(); g.fill();
        g.globalAlpha = 1;
      }
      tk.plak(tk.laag('tekst'), 0, 40, B, 46, 0, 40);
      tekenCode(g, st);
      tekenKnopVak(g, spel, st, t, schok);
      // jij, links voor de deur
      if (tk.persoon) tk.persoon.teken(g, jij, JIJ_X, VLOER, LENGTE, BEW ? { spiegel: true } : undefined);
    },
    hud(spel) {
      const st = spel.staat();
      return `Cijfer ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('safe', {
    titel: w.OW.mg.tabel.SPELLEN.safe.naam,
    uitleg: {
      tekst: 'De knop draait. Het gouden streepje gloeit feller naarmate het de pijl nadert. Druk als het onder de pijl staat: dan valt het cijfer in.',
      toetsen: [['Spatie of tik', 'cijfer vastzetten'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: 'safe',
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
