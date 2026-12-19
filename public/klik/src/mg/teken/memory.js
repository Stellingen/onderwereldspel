/* mg/teken/memory.js (M2-MG groep 3): het beeld van Onthouden (logica in gedeeld/mg/memory.js).
 *
 * Een trustkantoor boven de wasserette, 's avonds laat. Achter: donkere houten lambrisering, een raam met de stad bij nacht
 * en een groene bankierslamp die een warme plas licht op de tafel zet. Jij staat links achter de tafel (je eigen personage
 * van opzij; de tafelrand valt over je benen). Op de tafel liggen de kaarten van de geldstroom: per stap een bedrag en
 * waar het heen gaat.
 *
 * Wat je moet doen: eerst liggen de kaarten open (de balk is je kijktijd; Klaar als je ze kent). Dan gaan ze dicht en
 * licht er telkens één op met een vraag erboven: kies het antwoord onderaan. Na je keuze draait die kaart om: groen als je
 * goed zat, rood als je mis zat, en het goede antwoord kleurt goud.
 *
 * Tekenen: decor, kaarten (open en dicht) en knoppen in lagen die één keer vooraf getekend worden; per beeld alleen de
 * tijdbalk, en bij een wissel van fase of uitslag het hele doek.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.memory) return;
  const M = w.OW.mg.memory;
  const V = M.VELD;

  const B = 360, H = 640;
  const TAFEL = 268, JIJ_X = 50, LENGTE = 262;
  const KAART = { y: 292, b: 78, h: 108 };
  const BALK = { x: 30, y: 432, b: 300, h: 8 };

  const HOUT = ['#3A2418', '#2B1A11', '#1E120B'];
  const KAARTV = ['#F2EBDA', '#E2D7BD', '#B9AC8E'];
  const RUG = ['#6B1E22', '#4C1417', '#2E0C0E'];
  const INKT = '#1E2328';

  let K = null, vorige = '', ls = 1, info = null;

  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }
  function kaartX(i, n) { const tussen = 8, tot = n * KAART.b + (n - 1) * tussen; return Math.round((B - tot) / 2 + i * (KAART.b + tussen)); }

  // ---------------------------------------------------------------- decor (één keer)
  function tekenKamer(g) {
    const D = MG.decor;
    // wand: lambrisering met panelen
    const v = g.createLinearGradient(0, 0, 0, TAFEL);
    v.addColorStop(0, '#1B1410'); v.addColorStop(1, '#2A1C13');
    g.fillStyle = v; g.fillRect(0, 0, B, TAFEL);
    for (let x = 8; x < B; x += 88) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 150, 76, 100);
      g.fillStyle = 'rgba(255,220,170,0.06)'; g.fillRect(x, 150, 76, 2); g.fillRect(x, 150, 2, 100);
    }
    g.fillStyle = '#3B2A1C'; g.fillRect(0, 140, B, 6);
    // raam met de stad bij nacht
    const rx = 150, ry = 26, rb = 170, rh = 104;
    g.save(); g.beginPath(); g.rect(rx, ry, rb, rh); g.clip();
    g.translate(rx, ry);
    D.lucht(g, rb, rh, { zaad: 61, sterren: 18, maan: { x: 140, y: 22, r: 8 } });
    D.skyline(g, rb, { basis: rh, hoog: 80, zaad: 27 });
    g.restore();
    g.fillStyle = '#4A3424'; g.fillRect(rx - 6, ry - 6, rb + 12, 6); g.fillRect(rx - 6, ry + rh, rb + 12, 8);
    g.fillRect(rx - 6, ry, 6, rh); g.fillRect(rx + rb, ry, 6, rh); g.fillRect(rx + rb / 2 - 2, ry, 4, rh); g.fillRect(rx, ry + rh / 2 - 2, rb, 4);
    g.fillStyle = 'rgba(180,210,240,0.08)'; g.beginPath(); g.moveTo(rx, ry + 70); g.lineTo(rx + 50, ry); g.lineTo(rx + 66, ry); g.lineTo(rx, ry + 90); g.fill();
    // een ingelijst schilderij links
    g.fillStyle = '#6B5530'; g.fillRect(28, 40, 70, 80);
    g.fillStyle = '#1D2A24'; g.fillRect(34, 46, 58, 68);
    g.fillStyle = '#2E4A3A'; g.beginPath(); g.moveTo(34, 100); g.lineTo(60, 70); g.lineTo(92, 96); g.lineTo(92, 114); g.lineTo(34, 114); g.fill();
    // de tafel: blad van donker hout met een leren inleg, in perspectief
    const tv = g.createLinearGradient(0, TAFEL, 0, H);
    tv.addColorStop(0, HOUT[0]); tv.addColorStop(1, HOUT[2]);
    g.fillStyle = tv; g.fillRect(0, TAFEL, B, H - TAFEL);
    g.fillStyle = '#5A3A26'; g.fillRect(0, TAFEL, B, 4);
    g.fillStyle = '#1F3A2E'; pil(g, 12, TAFEL + 12, B - 24, 168, 6); g.fill();
    g.strokeStyle = '#B08326'; g.lineWidth = 1.5; pil(g, 18, TAFEL + 18, B - 36, 156, 4); g.stroke();
    // bankierslamp links op de tafel met een plas warm licht
    g.save(); g.globalCompositeOperation = 'lighter';
    g.translate(150, 350); g.scale(1, 0.5); D.gloed(g, 0, 0, 220, '#FFD88A', 0.32); g.restore();
    g.fillStyle = '#0D0B08'; g.fillRect(300, TAFEL - 54, 6, 50);
    g.fillStyle = '#B08326'; g.fillRect(290, TAFEL - 6, 26, 6);
    g.fillStyle = '#1E5A3C'; g.beginPath(); g.moveTo(272, TAFEL - 60); g.lineTo(334, TAFEL - 60); g.lineTo(326, TAFEL - 76); g.lineTo(280, TAFEL - 76); g.closePath(); g.fill();
    g.fillStyle = '#3E8A60'; g.fillRect(282, TAFEL - 75, 40, 3);
    g.fillStyle = '#FFF1C8'; g.fillRect(278, TAFEL - 60, 50, 3);
    D.gloed(g, 303, TAFEL - 56, 60, '#FFD88A', 0.5);
    D.vignet(g, B, H, 0.55);
  }

  // kaarten: open met stap, bedrag en bestemming; dicht met de rug en het nummer
  function kaartOpen(g, x, y, k) {
    g.fillStyle = 'rgba(0,0,0,0.5)'; pil(g, x + 4, y + 5, KAART.b, KAART.h, 6); g.fill();
    const v = g.createLinearGradient(x, y, x + KAART.b, y + KAART.h);
    v.addColorStop(0, KAARTV[0]); v.addColorStop(1, KAARTV[1]);
    g.fillStyle = v; pil(g, x, y, KAART.b, KAART.h, 6); g.fill();
    g.strokeStyle = KAARTV[2]; g.lineWidth = 1.5; pil(g, x + 0.75, y + 0.75, KAART.b - 1.5, KAART.h - 1.5, 6); g.stroke();
    g.fillStyle = '#6B1E22'; g.fillRect(x, y + 6, KAART.b, 20);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#F2EBDA'; g.font = `700 12px ${K.fKop}`; g.fillText('Stap ' + k.stap, x + KAART.b / 2, y + 16);
    g.fillStyle = INKT; g.font = `700 15px ${K.fKop}`; g.fillText(k.bedrag, x + KAART.b / 2, y + 50, KAART.b - 8);
    g.fillStyle = '#5A5F63'; g.font = `600 10px ${K.fTekst}`; g.fillText('naar', x + KAART.b / 2, y + 70);
    g.fillStyle = '#16365A'; g.font = `700 13px ${K.fTekst}`; g.fillText(k.bestemming, x + KAART.b / 2, y + 88, KAART.b - 8);
  }
  function kaartDicht(g, x, y, nr) {
    g.fillStyle = 'rgba(0,0,0,0.5)'; pil(g, x + 4, y + 5, KAART.b, KAART.h, 6); g.fill();
    const v = g.createLinearGradient(x, y, x + KAART.b, y + KAART.h);
    v.addColorStop(0, RUG[0]); v.addColorStop(1, RUG[2]);
    g.fillStyle = v; pil(g, x, y, KAART.b, KAART.h, 6); g.fill();
    g.strokeStyle = '#B08326'; g.lineWidth = 1.5; pil(g, x + 5, y + 5, KAART.b - 10, KAART.h - 10, 4); g.stroke();
    g.save(); pil(g, x + 6, y + 6, KAART.b - 12, KAART.h - 12, 4); g.clip();
    g.strokeStyle = 'rgba(233,185,73,0.18)'; g.lineWidth = 1;
    for (let d = -KAART.h; d < KAART.b + KAART.h; d += 9) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + KAART.h, y + KAART.h); g.stroke(); g.beginPath(); g.moveTo(x + d + KAART.h, y); g.lineTo(x + d, y + KAART.h); g.stroke(); }
    g.restore();
    g.fillStyle = RUG[2]; g.beginPath(); g.arc(x + KAART.b / 2, y + KAART.h / 2, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#E9B949'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#F6D27A'; g.font = `700 18px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(nr), x + KAART.b / 2, y + KAART.h / 2 + 1);
  }

  // knoppen onderaan: leeg vlak met nummer (de tekst komt per vraag)
  function knop(g, k, i, kleur, rand) {
    g.fillStyle = 'rgba(0,0,0,0.5)'; pil(g, k.x + 3, k.y + 4, k.b, k.h, 12); g.fill();
    g.fillStyle = kleur; pil(g, k.x, k.y, k.b, k.h, 12); g.fill();
    g.strokeStyle = rand; g.lineWidth = 2; pil(g, k.x + 1, k.y + 1, k.b - 2, k.h - 2, 11); g.stroke();
    if (i != null) {
      g.fillStyle = K.bgDiep; g.beginPath(); g.arc(k.x + 28, k.y + k.h / 2, 15, 0, Math.PI * 2); g.fill();
      g.strokeStyle = K.messing; g.lineWidth = 2; g.stroke();
      g.fillStyle = K.tekst; g.font = `700 16px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), k.x + 28, k.y + k.h / 2 + 1);
    }
  }

  // ---------------------------------------------------------------- per beeld
  function balk(g, st, t) {
    const { x, y, b, h } = BALK;
    g.drawImage(tl.kamer, (x - 3) * ls, (y - 3) * ls, (b + 6) * ls, (h + 6) * ls, x - 3, y - 3, b + 6, h + 6);
    let rest = null;
    if (st.fase === 'kijk') rest = (st.kijkEind - t) / st.kijkEind;
    else if (st.fase === 'vraag' && !st.zonderKlok) rest = (st.einde - t) / (st.einde - st.begin);
    if (rest == null) return;
    rest = Math.max(0, Math.min(1, rest));
    g.fillStyle = 'rgba(0,0,0,0.6)'; pil(g, x, y, b, h, 4); g.fill();
    g.fillStyle = st.fase === 'kijk' ? K.messing : rest < 0.25 ? K.gezocht : K.tekst2; pil(g, x, y, Math.max(2, b * rest), h, 4); g.fill();
  }
  const tl = { kamer: null };

  function vraagTekst(st) {
    const k = info.kaarten[st.kaart];
    return st.soort === 'bedrag' ? `Stap ${k.stap}: welk bedrag?` : `Stap ${k.stap}: waar ging het heen?`;
  }

  function pil2(g, t, y, kleur, op) {
    g.font = `700 18px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const b = Math.min(B - 16, g.measureText(t).width + 40), x = (B - b) / 2;
    g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, y + 3, b, 36, 18); g.fill();
    g.fillStyle = kleur; pil(g, x, y, b, 36, 18); g.fill();
    g.fillStyle = op; g.fillText(t, B / 2, y + 19, B - 40);
  }

  function pips(g, st) {
    const n = st.rondes, x0 = B / 2 - (n - 1) * 11;
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, x0 - 18, 10, (n - 1) * 22 + 36, 24, 12); g.fill();
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * 22;
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' && st.fase !== 'kijk' ? K.messing : K.vlak3) : u === 'raak' ? K.geld : K.gezocht;
      g.fillRect(x - 6, 16, 12, 12);
    }
  }

  // ---- jij in beweging (B2, 19 december). Kijken: over de tafel gebogen, handen op de rand, je bestudeert de kaarten. Een
  // vraag: rechtop, een hand aan je kin. Antwoorden: je tikt met je hand naar voren op tafel. Raak: een knik. Mis: hoofd omlaag,
  // hand over je ogen. Klaar: rechtop. Jij kijkt naar rechts, naar de kaarten (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { tik: 220, raak: 320, mis: 460 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const BUIG = { l: V(4, 6, 0), r: V(-8, 6, -2), al: A(36, 24, 'los'), ar: A(30, 28, 'los'), buig: 20, kop: -16, draai: 2 };
    const DENK = { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(26, 140, 'vuist'), ar: A(20, 80, 'los'), buig: 4, kop: -6 };
    const cel = { w: 0.56, h: 1.03, ax: 0.48 };
    Pb.beweging('memory-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: BUIG }] });
    Pb.beweging('memory-denk', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: DENK }] });
    Pb.beweging('memory-tik', { kant: 'zij', n: 3, duur: DUUR.tik, cel, sleutels: [
      { t: 0, h: m(DENK, { al: A(20, 110, 'los') }) }, { t: 0.5, h: m(DENK, { al: A(54, 30, 'los'), buig: 14, kop: -12 }), in: 'aanzet' },
      { t: 1, h: m(DENK, { al: A(48, 36, 'vuist'), buig: 12, kop: -12 }), in: 'uitloop' }] });
    Pb.beweging('memory-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: m(DENK, { al: A(40, 50, 'vuist'), kop: -18, buig: 8 }) }, { t: 1, h: m(DENK, { al: A(20, 60, 'vuist') }), in: veer }] });
    Pb.beweging('memory-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: m(DENK, { al: A(48, 36, 'vuist'), buig: 12 }) }, { t: 0.4, h: m(DENK, { al: A(40, 150, 'los'), buig: 8, kop: -14 }), in: 'uitloop' },
      { t: 1, h: m(DENK, { al: A(36, 148, 'los'), buig: 10, kop: -20 }), in: 'aanUit' }] });
    Pb.beweging('memory-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-2, 20, 'vuist'), ar: A(-6, 16, 'vuist'), buig: -2, kop: 4 } }] });
    return true;
  }
  const RIJ_NIEUW = ['memory-rust', 'memory-denk', 'memory-tik', 'memory-raak', 'memory-mis', 'memory-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return 'zij:0';
    if (st.fase === 'klaar') return 'memory-klaar:0';
    if (st.fase === 'kijk') return 'memory-rust:0';
    const uit = (st.fase === 'pauze') && l && (l.soort === 'raak' || l.soort === 'fout' || l.soort === 'tijd' || l.soort === 'vroeg') ? l : null;
    if (!uit) return 'memory-denk:0';
    const ms = t - uit.t, gekozen = uit.gekozen != null && uit.gekozen >= 0;
    if (gekozen && ms < DUUR.tik) return Pb.beeldOp('memory-tik', ms, tk.persoon);
    return Pb.beeldOp(uit.soort === 'raak' ? 'memory-raak' : 'memory-mis', ms - (gekozen ? DUUR.tik : 0), tk.persoon);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = MG.kleuren();
      vorige = '';
      info = null;
      tl.kamer = tk.laag('kamer', tekenKamer);
      ls = tl.kamer.width / B;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      if (!info) info = spel.kaarten();
      const jij = naamJij(tk, st, l, t);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${t >= st.toonMin}|${jij}|${tk.doek.canvas.width}`;
      if (sleutel === vorige) { if (st.fase === 'kijk' || st.fase === 'vraag') balk(g, st, t); return; }
      vorige = sleutel;
      g.drawImage(tl.kamer, 0, 0, B, H);
      // jij achter de tafel: het blad valt over je benen
      if (tk.persoon) tk.persoon.teken(g, jij, JIJ_X, TAFEL + 92, LENGTE, BEW ? { spiegel: true } : undefined);
      g.drawImage(tl.kamer, 0, TAFEL * ls, 140 * ls, 160 * ls, 0, TAFEL, 140, 160);
      const n = info.kaarten.length;
      const uit = (st.fase === 'pauze' || st.fase === 'klaar') && l && (l.soort === 'raak' || l.soort === 'fout' || l.soort === 'tijd' || l.soort === 'vroeg') ? l : null;
      for (let i = 0; i < n; i++) {
        const x = kaartX(i, n);
        const vraagt = st.fase === 'vraag' && i === st.kaart;
        const y = KAART.y - (vraagt ? 14 : 0);
        if (st.fase === 'kijk' || (uit && uit.kaart === i)) kaartOpen(g, x, y, info.kaarten[i]);
        else kaartDicht(g, x, y, info.kaarten[i].stap);
        if (vraagt) { g.strokeStyle = K.messingLicht; g.lineWidth = 3; pil(g, x - 3, y - 3, KAART.b + 6, KAART.h + 6, 8); g.stroke(); }
        if (uit && uit.kaart === i) { g.strokeStyle = uit.soort === 'raak' ? K.geld : K.gezocht; g.lineWidth = 4; pil(g, x - 3, y - 3, KAART.b + 6, KAART.h + 6, 8); g.stroke(); }
      }
      if (st.fase === 'kijk') {
        pil2(g, 'Onthoud elke stap', 52, K.messing, K.bgDiep);
        const k = V.klaar, kan = t >= st.toonMin;
        knop(g, k, null, kan ? K.geld : K.vlak2, kan ? K.geld : K.lijnSterk);
        g.fillStyle = kan ? K.bgDiep : K.tekst2; g.font = `700 20px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('Klaar', k.x + k.b / 2, k.y + k.h / 2 + 1);
      } else {
        const toon = st.fase === 'vraag' || uit;
        if (toon) {
          const vr = uit ? info.vragen[uit.ronde] : st;
          pil2(g, uit ? vraagTekst({ kaart: vr.kaart, soort: vr.soort }) : vraagTekst(st), 52, K.bgDiep, K.tekst);
          V.knoppen.forEach((kn, i) => {
            let kleur = K.vlak2, rand = K.lijnSterk;
            if (uit && i === uit.goed) { kleur = uit.gekozen === uit.goed ? '#1F5A3C' : '#5A4A1E'; rand = uit.gekozen === uit.goed ? K.geld : K.messing; }
            else if (uit && i === uit.gekozen) { kleur = '#5A2422'; rand = K.gezocht; }
            knop(g, kn, i, kleur, rand);
            g.fillStyle = K.tekst; g.font = `700 18px ${K.fTekst}`; g.textAlign = 'left'; g.textBaseline = 'middle';
            g.fillText(vr.antwoorden[i], kn.x + 56, kn.y + kn.h / 2 + 1, kn.b - 70);
          });
        } else pil2(g, 'De kaarten gaan dicht', 52, K.vlak3, K.tekst);
      }
      balk(g, st, t);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return st.fase === 'kijk' ? 'Kijken' : `Vraag ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('memory', {
    titel: w.OW.mg.tabel.SPELLEN.memory.naam,
    uitleg: {
      tekst: 'Onthoud de geldstroom: per stap een bedrag en waar het heen ging. Dan gaan de kaarten dicht en krijg je per kaart een vraag.',
      toetsen: [['Spatie of Klaar', 'klaar met kijken'], ['1 tot 3 of tik', 'antwoord kiezen'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'memory',
    acties: M.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: M,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
