/* mg/teken/follow.js (M2-MG groep 3): het beeld van Volgen (logica in gedeeld/mg/follow.js).
 *
 * Een containerkade bij nacht. Achter: lucht met hoogbouw in de verte, twee kranen met rode lampjes en stapels containers
 * in het donker. Een lichtmast linksboven zet een kegel licht op de kade. Voor: nat asfalt met gele lijnen dat het licht
 * spiegelt. Op de kade staan drie gelijke containers met de deuren naar je toe; jij staat er van achteren voor.
 *
 * Wat je moet doen: eerst staat bij één container de deur open en gloeit de lading (goud). De deuren gaan dicht en de
 * containers ruilen van plek; de voorste schuift groter en lager langs, de achterste kleiner en donkerder. Als ze stil
 * staan verschijnen de cijfers 1, 2 en 3 en de pil "Waar zit de lading?". Na je keuze gaat jouw container open: goud en
 * groen als je goed zat, leeg en rood als je mis zat, en dan licht de goede kort op.
 *
 * Tekenen: decor en containers (dicht en open) staan in lagen die één keer vooraf getekend worden. Per beeld komt alleen
 * de strook met de containers (tijdens het schuiven) of de tijdbalk (tijdens de vraag) opnieuw; bij een wissel van fase of
 * uitslag het hele doek.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.follow) return;
  const F = w.OW.mg.follow;
  const V = F.VELD;

  const B = 360, H = 640;
  const VLOER = V.vloer, CB = 104, CH = V.hoog;                // container: breedte en hoogte
  const STROOK = { x: 0, y: VLOER - CH - 70, b: B, h: CH + 98 };  // wat tijdens het schuiven opnieuw komt
  const BALK = { x: 40, y: 534, b: 280, h: 10 };
  const JIJ_X = 180, JIJ_Y = 640, LENGTE = 176;
  // sprites van de containers in de laag 'bak': [dicht, open, open en leeg] naast elkaar, elk 120 × 140
  const SPR = { b: 120, h: 140 };

  // ---- beeld: staal van de containers en de lading ----
  const BAK = { l: '#4F7D9C', b: '#3A6482', s: '#2A4C64', d: '#1B3446', o: '#0F1F2B' };
  const GOUD = { l: '#FFE08A', b: '#E9B949', s: '#B08326', d: '#6E5012' };
  const KRAT = ['#8A6236', '#6A4A26', '#4A3218'];

  let K = null, vorige = '', ls = 1;

  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }

  // ---------------------------------------------------------------- decor (één keer)
  function kraan(g, x, voet, hoog, kleur) {
    g.fillStyle = kleur;
    g.fillRect(x, voet - hoog, 6, hoog); g.fillRect(x + 44, voet - hoog, 6, hoog);
    g.fillRect(x - 30, voet - hoog - 6, 140, 8);                // giek
    g.beginPath(); g.moveTo(x, voet - hoog); g.lineTo(x + 25, voet - hoog - 34); g.lineTo(x + 50, voet - hoog); g.fill();
    for (let y = voet - hoog + 14; y < voet; y += 22) { g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 44, y + 18); g.lineTo(x + 44, y + 20); g.lineTo(x + 6, y + 2); g.fill(); }
    g.fillStyle = '#FF4A4A'; g.fillRect(x + 108, voet - hoog - 7, 3, 3); g.fillRect(x + 23, voet - hoog - 36, 3, 3);
    MG.decor.gloed(g, x + 109, voet - hoog - 6, 8, '#FF4A4A', 0.6);
  }
  function stapel(g, x, y, kolom, rijen, r) {
    const kleuren = ['#3A2A2A', '#2A3A3A', '#3A3524', '#2A2F3E', '#3B2630'];
    for (let c = 0; c < kolom; c++) for (let i = 0; i < rijen; i++) {
      if (r() < 0.18 && i === rijen - 1) continue;
      const k = kleuren[Math.floor(r() * kleuren.length)], cx = x + c * 46, cy = y - (i + 1) * 22;
      g.fillStyle = k; g.fillRect(cx, cy, 44, 21);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      for (let s = 4; s < 44; s += 4) g.fillRect(cx + s, cy + 1, 1, 19);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(cx, cy, 44, 1);
    }
  }
  function tekenKade(g) {
    const D = MG.decor, r = D.rng(12);
    D.lucht(g, B, 300, { zaad: 33, sterren: 30 });
    D.skyline(g, B, { basis: 262, hoog: 96, zaad: 21 });
    kraan(g, 30, 300, 170, '#121B22');
    kraan(g, 232, 300, 196, '#0F171D');
    // water in de verte met de lichten van de overkant
    D.water(g, 262, B, 38);
    D.spiegel(g, 262, 38, { sterkte: 0.45, golf: 2, zaad: 6 });
    stapel(g, -10, 320, 4, 3, r);
    stapel(g, 218, 320, 4, 4, r);
    // de kade: nat asfalt met gele lijnen
    g.fillStyle = '#10171C'; g.fillRect(0, 300, B, H - 300);
    g.fillStyle = '#1B252C'; g.fillRect(0, 318, B, 3);
    D.straat(g, 321, B, H - 321, { zaad: 9 });
    g.fillStyle = 'rgba(16,22,27,0.55)'; g.fillRect(0, 321, B, H - 321);  // asfalt, geen klinkers
    g.fillStyle = 'rgba(233,185,73,0.55)';
    for (const [x0, x1] of [[118, 96], [242, 264]]) { g.beginPath(); g.moveTo(x0, 330); g.lineTo(x0 + 3, 330); g.lineTo(x1 + 5, H); g.lineTo(x1, H); g.closePath(); g.fill(); }
    // lichtmast linksboven met een kegel op de kade
    g.fillStyle = '#0B1116'; g.fillRect(14, 60, 5, 262);
    g.fillStyle = '#1D262C'; g.fillRect(2, 52, 34, 12);
    g.fillStyle = '#FFF4D6'; g.fillRect(5, 62, 28, 4);
    D.gloed(g, 19, 64, 60, '#FFE3A8', 0.6);
    g.save(); g.globalCompositeOperation = 'lighter';
    const k = g.createLinearGradient(0, 64, 0, VLOER + 40);
    k.addColorStop(0, D.alfa('#FFE3A8', 0.2)); k.addColorStop(1, D.alfa('#FFE3A8', 0.03));
    g.fillStyle = k; g.beginPath(); g.moveTo(6, 66); g.lineTo(34, 66); g.lineTo(380, VLOER + 40); g.lineTo(40, VLOER + 60); g.closePath(); g.fill();
    g.restore();
    D.mist(g, 290, B, 60, 0.16);
    // grondschaduw onder de plekken van de containers en lichtstrepen in het natte asfalt
    for (const x of V.x) D.schaduw(g, x, VLOER + 2, 64, 8, 0.65);
    D.weerschijn(g, 19, 470, 150, { b: 16, kleur: '#FFE3A8' });
    D.schaduw(g, JIJ_X, JIJ_Y - 2, 40, 7, 0.6);
    D.regen(g, B, H, { n: 80, zaad: 41 });
    D.vignet(g, B, H, 0.5);
  }

  // een container van voren (deuren naar je toe), in een vak van SPR; soort 0 dicht, 1 open met lading, 2 open en leeg
  function container(g, ox, soort) {
    const x = ox + 8, y = 20, b = CB, h = CH;
    g.fillStyle = BAK.o; g.fillRect(x - 2, y - 2, b + 4, h + 4);
    const v = g.createLinearGradient(x, y, x + b, y + h);
    v.addColorStop(0, BAK.l); v.addColorStop(0.35, BAK.b); v.addColorStop(1, BAK.s);
    g.fillStyle = v; g.fillRect(x, y, b, h);
    // hoekstijlen en de bovenrand
    g.fillStyle = BAK.d; g.fillRect(x, y, 7, h); g.fillRect(x + b - 7, y, 7, h); g.fillRect(x, y, b, 7); g.fillRect(x, y + h - 6, b, 6);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y, b, 1.5); g.fillRect(x + 1, y, 1.5, h);
    if (soort === 0) {
      // twee deuren met ribbels, sluitstangen en een naad in het midden
      for (let s = x + 10; s < x + b - 10; s += 6) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(s, y + 10, 2, h - 18); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(s + 2, y + 10, 1, h - 18); }
      g.fillStyle = BAK.o; g.fillRect(x + b / 2 - 1, y + 7, 2, h - 13);
      for (const sx of [x + 22, x + 40, x + 64, x + 82]) {
        g.fillStyle = '#8C9AA3'; g.fillRect(sx, y + 9, 3, h - 16);
        g.fillStyle = '#C9D3D8'; g.fillRect(sx, y + 9, 1, h - 16);
        g.fillStyle = '#5E6A72'; g.fillRect(sx - 2, y + h / 2 - 3, 7, 7);
      }
      g.fillStyle = '#E9B949'; g.fillRect(x + 7, y + h - 14, b - 14, 3);
    } else {
      // open: donker binnenwerk met diepte, de deuren opzij
      const iv = g.createLinearGradient(x, y, x, y + h);
      iv.addColorStop(0, '#05080A'); iv.addColorStop(1, '#0E1418');
      g.fillStyle = iv; g.fillRect(x + 7, y + 7, b - 14, h - 13);
      g.fillStyle = '#121A20'; g.beginPath(); g.moveTo(x + 7, y + h - 6); g.lineTo(x + 26, y + h - 30); g.lineTo(x + b - 26, y + h - 30); g.lineTo(x + b - 7, y + h - 6); g.closePath(); g.fill();
      if (soort === 1) {
        MG.decor.gloed(g, x + b / 2, y + h - 34, 58, GOUD.l, 0.6);
        for (const [kx, ky, kb, kh] of [[x + 22, y + h - 52, 30, 24], [x + 54, y + h - 50, 28, 22], [x + 36, y + h - 72, 30, 22]]) {
          g.fillStyle = KRAT[2]; g.fillRect(kx, ky, kb, kh);
          g.fillStyle = KRAT[0]; g.fillRect(kx, ky, kb - 4, kh - 3);
          g.fillStyle = KRAT[1]; g.fillRect(kx, ky + kh / 2 - 1, kb - 4, 2);
        }
        g.fillStyle = GOUD.b; g.fillRect(x + 40, y + h - 84, 22, 9);
        g.fillStyle = GOUD.l; g.fillRect(x + 40, y + h - 84, 22, 2);
        g.fillStyle = GOUD.b; g.fillRect(x + 58, y + h - 62, 18, 8);
        g.fillStyle = GOUD.l; g.fillRect(x + 58, y + h - 62, 18, 2);
      }
      // de deuren, opengeklapt (smal, in perspectief)
      for (const [dx, k] of [[-12, -1], [b + 2, 1]]) {
        g.fillStyle = BAK.s; g.beginPath(); g.moveTo(x + dx + (k < 0 ? 12 : 0), y + 2); g.lineTo(x + dx + (k < 0 ? 0 : 12), y + 10);
        g.lineTo(x + dx + (k < 0 ? 0 : 12), y + h - 4); g.lineTo(x + dx + (k < 0 ? 12 : 0), y + h + 2); g.closePath(); g.fill();
      }
    }
  }
  function tekenBakken(g) { for (let s = 0; s < 3; s++) container(g, s * SPR.b, s); }

  function tekenTekst(g) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const zet = (y, t, kleur, op) => {
      g.font = `700 20px ${K.fKop}`;
      const b = g.measureText(t).width + 44, x = (B - b) / 2;
      g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, y + 4, b, 38, 19); g.fill();
      g.fillStyle = kleur; pil(g, x, y, b, 38, 19); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.2)'; pil(g, x + 6, y + 3, b - 12, 8, 4); g.fill();
      g.fillStyle = op; g.fillText(t, B / 2, y + 20);
    };
    zet(0, 'Onthoud waar de lading zit', K.messing, K.bgDiep);
    zet(50, 'Volg de container', K.vlak3, K.tekst);
    zet(100, 'Waar zit de lading?', K.geld, K.bgDiep);
    // de cijfers boven de plekken
    for (let i = 0; i < 3; i++) {
      const x = 60 + i * 60, y = 170;
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x + 2, y + 3, 19, 0, Math.PI * 2); g.fill();
      g.fillStyle = K.bgDiep; g.beginPath(); g.arc(x, y, 19, 0, Math.PI * 2); g.fill();
      g.strokeStyle = K.messing; g.lineWidth = 3; g.stroke();
      g.fillStyle = K.tekst; g.font = `700 20px ${K.fKop}`; g.fillText(String(i + 1), x, y + 1);
    }
  }

  // ---------------------------------------------------------------- per beeld
  function zetBak(g, pos, diep, soort, rand) {
    const s = 1 + 0.16 * diep, x = 62 + pos * 118, yb = VLOER + 30 * diep;
    const b = SPR.b * s, h = SPR.h * s, dx = x - b / 2, dy = yb - h + 12 * s;
    if (diep < -0.05) { g.globalAlpha = 1; }
    g.drawImage(tkLaag.bak, soort * SPR.b * ls, 0, SPR.b * ls, SPR.h * ls, dx, dy, b, h);
    if (diep < -0.05) { g.fillStyle = `rgba(5,9,12,${0.4 * -diep})`; g.fillRect(dx + 6 * s, dy + 18 * s, (CB + 4) * s, (CH + 4) * s); }
    if (rand) { g.strokeStyle = rand; g.lineWidth = 4; g.strokeRect(dx + 4 * s, dy + 16 * s, (CB + 8) * s, (CH + 8) * s); }
  }
  const tkLaag = { bak: null, kade: null, tekst: null };

  function bakken(g, spel, st, t) {
    const p = spel.plekken(t);
    const l = st.laatste;
    const uit = st.fase === 'pauze' || st.fase === 'klaar' ? (l && l.soort !== 'wacht' ? l : null) : null;
    // volgorde: achterste eerst, voorste laatst
    const volg = [0, 1, 2].sort((a, b) => p.diep[a] - p.diep[b]);
    for (const c of volg) {
      let soort = 0, rand = null;
      // de container met de lading: in de toonfase open; na de uitslag open bij de keuze en bij de goede
      const pos = p.pos[c];
      if (st.fase === 'toon' && c === st.lading) soort = 1;
      if (uit) {
        const plek = Math.round(pos);
        if (plek === uit.goed) { soort = 1; rand = uit.gekozen === uit.goed ? K.geld : K.messing; }
        else if (plek === uit.gekozen) { soort = 2; rand = K.gezocht; }
      }
      zetBak(g, pos, p.diep[c], soort, rand);
    }
  }

  function balk(g, st, t) {
    const { x, y, b, h } = BALK;
    g.drawImage(tkLaag.kade, x * ls - 4 * ls, (y - 4) * ls, (b + 8) * ls, (h + 8) * ls, x - 4, y - 4, b + 8, h + 8);
    if (st.fase !== 'vraag' || st.zonderKlok) return;
    const rest = Math.max(0, Math.min(1, (st.einde - t) / (st.einde - st.vraag)));
    const vlot = Math.max(0, Math.min(1, (st.vraag + st.vlot - t) / (st.einde - st.vraag)));
    g.fillStyle = 'rgba(0,0,0,0.6)'; pil(g, x - 2, y - 2, b + 4, h + 4, 7); g.fill();
    g.fillStyle = rest < 0.25 ? K.gezocht : K.tekst2; pil(g, x, y, Math.max(2, b * rest), h, 5); g.fill();
    if (vlot > 0) { g.fillStyle = K.geld; pil(g, x, y, Math.max(2, b * vlot), h, 5); g.fill(); }
  }

  function pips(g, st) {
    const n = st.rondes, x0 = B / 2 - (n - 1) * 11;
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, x0 - 18, 10, (n - 1) * 22 + 36, 24, 12); g.fill();
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * 22;
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : (u === 'precies' || u === 'raak') ? K.geld : K.gezocht;
      g.fillRect(x - 6, 16, 12, 12);
    }
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = MG.kleuren();
      vorige = '';
      tkLaag.kade = tk.laag('kade', tekenKade);
      tkLaag.bak = tk.laag('bak', tekenBakken);
      tkLaag.tekst = tk.laag('tekst', tekenTekst);
      ls = tkLaag.kade.width / B;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const jij = naamJij(tk, st, l, t);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${jij.naam}${jij.spiegel ? 's' : ''}|${tk.doek.canvas.width}`;
      if (sleutel === vorige) {
        if (st.fase === 'schuif') {
          g.drawImage(tkLaag.kade, STROOK.x * ls, STROOK.y * ls, STROOK.b * ls, STROOK.h * ls, STROOK.x, STROOK.y, STROOK.b, STROOK.h);
          bakken(g, spel, st, t);
        } else if (st.fase === 'vraag') balk(g, st, t);
        return;
      }
      vorige = sleutel;
      g.drawImage(tkLaag.kade, 0, 0, B, H);
      bakken(g, spel, st, t);
      // de opdracht van dit moment
      const regel = st.fase === 'toon' || st.fase === 'pauze' && st.ronde === 0 && !l ? 0 : st.fase === 'vraag' ? 2 : st.fase === 'dicht' || st.fase === 'schuif' ? 1 : -1;
      if (regel >= 0) g.drawImage(tkLaag.tekst, 0, regel * 50 * ls, B * ls, 44 * ls, 0, 52, B, 44);
      if (st.fase === 'vraag') {
        for (let i = 0; i < 3; i++) {
          const x = V.x[i], cx = 60 + i * 60;
          g.drawImage(tkLaag.tekst, (cx - 22) * ls, 148 * ls, 44 * ls, 44 * ls, x - 22, VLOER - CH - 62, 44, 44);
        }
      }
      balk(g, st, t);
      pips(g, st);
      // jij, van achteren, vooraan op de kade
      if (tk.persoon) tk.persoon.teken(g, jij.naam, JIJ_X, JIJ_Y, LENGTE, jij.spiegel ? { spiegel: true } : undefined);
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  // ---- jij in beweging (B2, 19 december), van achteren. Rust: armen over elkaar, je kijkt mee. Kiezen: de arm gaat naar de
  // container (links, midden of rechts; rechts is links gespiegeld). Raak: een korte vuist. Mis: schouders op, handen open,
  // hoofd omlaag. Klaar: armen weer over elkaar, rechtop.
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { wijs: 240, raak: 320, mis: 440 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, m = (a, b) => Object.assign({}, a, b), veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4);
    const STA = { l: V(0, 4, 0), r: V(0, 4, 0) };
    const cel = { w: 0.7, h: 1.06, ax: 0.5 };
    Pb.beweging('follow-rust', { kant: 'achter', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: m(STA, { armen: true }) }] });
    Pb.beweging('follow-opzij', { kant: 'achter', n: 3, duur: DUUR.wijs, cel, sleutels: [
      { t: 0, h: STA }, { t: 0.4, h: m(STA, { al: A(30, 30, 'los', 40), kantel: -2 }), in: 'aanzet' }, { t: 1, h: m(STA, { al: A(40, 6, 'los', 74), kantel: -4, zijw: 4 }), in: 'uitloop' }] });
    Pb.beweging('follow-mid', { kant: 'achter', n: 3, duur: DUUR.wijs, cel, sleutels: [
      { t: 0, h: STA }, { t: 0.4, h: m(STA, { al: A(50, 40, 'los', 10) }), in: 'aanzet' }, { t: 1, h: m(STA, { al: A(80, 6, 'los', 14), buig: 4 }), in: 'uitloop' }] });
    Pb.beweging('follow-raak', { kant: 'achter', n: 2, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: m(STA, { al: A(10, 110, 'vuist', 30), kop: -6 }) }, { t: 1, h: m(STA, { al: A(4, 40, 'vuist', 10) }), in: veer }] });
    Pb.beweging('follow-mis', { kant: 'achter', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: m(STA, { al: A(40, 6, 'los', 60) }) }, { t: 0.4, h: m(STA, { al: A(10, -50, 'los', 44), ar: A(10, -50, 'los', 44), adem: 1, kop: -6 }), in: 'uitloop' },
      { t: 1, h: m(STA, { al: A(4, -30, 'los', 24), ar: A(4, -30, 'los', 24), kop: -14 }), in: 'aanUit' }] });
    return true;
  }
  const RIJ_NIEUW = ['follow-rust', 'follow-opzij', 'follow-mid', 'follow-raak', 'follow-mis'], RIJ_OUD = ['achter', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return { naam: 'achter:0' };
    if (!l || l.soort === 'wacht' || (st.fase !== 'klaar' && t - l.t > 1200)) return { naam: 'follow-rust:0' };
    const ms = st.fase === 'klaar' ? 1e6 : t - l.t, gekozen = l.gekozen != null && l.gekozen >= 0, raak = l.soort === 'raak' || l.soort === 'precies';
    if (st.fase === 'klaar') return { naam: raak ? 'follow-rust:0' : Pb.beeldOp('follow-mis', ms, tk.persoon) };
    // van achteren is zijn linkerarm links op het scherm; rechts is dezelfde beweging gespiegeld
    if (gekozen && ms < DUUR.wijs) return { naam: Pb.beeldOp(l.gekozen === 1 ? 'follow-mid' : 'follow-opzij', ms, tk.persoon), spiegel: l.gekozen === 2 };
    return { naam: Pb.beeldOp(raak ? 'follow-raak' : 'follow-mis', ms - (gekozen ? DUUR.wijs : 0), tk.persoon) };
  }

  MG.registreer('follow', {
    titel: w.OW.mg.tabel.SPELLEN.follow.naam,
    uitleg: {
      tekst: 'Kijk in welke container de lading zit. De containers ruilen van plek: volg hem met je ogen en kies hem als ze stilstaan. Kiezen terwijl ze schuiven telt als mis.',
      // tekst-check: uitzondering drieslag drie gelijkwaardige manieren om te kiezen
      toetsen: [['1 tot 3, pijlen of tik', 'container kiezen'], ['Escape of P', 'pauze']]
    },
    soort: 'volg',
    tabel: 'follow',
    acties: F.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: F,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
