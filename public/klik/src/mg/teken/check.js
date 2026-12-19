/* mg/teken/check.js (M2-MG groep 3): het beeld van Nakijken (logica in gedeeld/mg/check.js).
 *
 * Een controlepost van de douane bij nacht. Achter: lucht, de lichten van de haven en een overkapping met tl-licht. Midden:
 * een hokje met een verlicht raam waarin de douanier zit, een rood-witte slagboom en de neus van een vrachtwagen met
 * koplampen die in het natte asfalt spiegelen. Jij staat links met je papieren (je eigen personage van opzij).
 * Onder: een klembord onder een lamp met vier rijen: links wat er in het register staat, rechts jouw vrachtbrief.
 *
 * Wat je moet doen: zoek de rij waar jouw brief afwijkt en tik die aan (of druk 1 tot 4). De balk boven het papier is de
 * tijd tot de douanier opkijkt. Na je keuze: groen als je hem had, rood als je mis zat, en de afwijkende rij wordt goud.
 *
 * Tekenen: decor en papier in lagen die één keer vooraf getekend worden; de tekst van de brief alleen bij een nieuwe ronde
 * of uitslag. Per beeld komt alleen de tijdbalk opnieuw.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.check) return;
  const C = w.OW.mg.check;
  const V = C.VELD;

  const B = 360, H = 640;
  // de maat van alles: de man is 0,93 × LENGTE = 130 (1,80 m, ruim 72 px per meter); het hokje is dan 2,2 m hoog, de slagboom
  // 0,9 m, de overkapping 2,8 m en de vrachtwagen 2,5 m (M1, 19 december: eerst was jij groter dan het hokje)
  const VLOER = 318, JIJ_X = 66, LENGTE = 140;
  const PAPIER = { x: 8, y: 330, b: 344, h: 302 };
  const BALK = { x: 24, y: 342, b: 312, h: 8 };
  const HOKJE = { x: 168, y: 150, b: 120, h: 156 };
  const ZAAD_DOUANIER = 6131;

  const INKT = '#1E2328', INKT2 = '#5A5F63', PAP = ['#EEE6D2', '#E2D8C0', '#C9BEA4'];
  let K = null, vorige = '', ls = 1, hij = null, papier = null, nagekeken = null;

  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }

  // ---------------------------------------------------------------- decor (één keer)
  function tekenPost(g) {
    const D = MG.decor;
    D.lucht(g, B, 240, { zaad: 51, sterren: 26 });
    D.skyline(g, B, { basis: 200, hoog: 84, zaad: 17 });
    g.fillStyle = '#0D1418'; g.fillRect(0, 200, B, VLOER - 200);
    // overkapping met tl-licht
    g.fillStyle = '#141C21'; g.fillRect(-10, 96, B + 20, 22);
    g.fillStyle = '#26323A'; g.fillRect(-10, 116, B + 20, 3);
    for (const x of [40, 150, 260]) {
      g.fillStyle = '#E8F4FF'; g.fillRect(x, 118, 60, 3);
      D.gloed(g, x + 30, 120, 60, '#CFE6FF', 0.35);
    }
    g.fillStyle = '#0B1115'; g.fillRect(150, 118, 7, VLOER - 118); g.fillRect(330, 118, 7, VLOER - 118);
    g.fillStyle = '#E9B949'; for (let y = 124; y < VLOER; y += 26) g.fillRect(150, y, 7, 12);
    // de weg: nat asfalt
    g.fillStyle = '#0F161A'; g.fillRect(0, 236, B, VLOER - 236 + 20);
    g.fillStyle = 'rgba(235,240,230,0.5)'; for (let x = 0; x < B; x += 40) g.fillRect(x, 276, 22, 2);
    // vrachtwagen rechts achter de slagboom (1,45 keer de oude tekening, van onder af; de overkapping komt er weer overheen)
    g.save(); g.translate(296, 284); g.scale(1.45, 1.45); g.translate(-296, -284);
    g.fillStyle = '#20262B'; g.fillRect(296, 160, 80, 124);
    g.fillStyle = '#3A4A55'; g.fillRect(300, 168, 70, 50);
    g.fillStyle = '#9FB7C6'; g.globalAlpha = 0.25; g.fillRect(304, 172, 62, 42); g.globalAlpha = 1;
    g.fillStyle = '#171C20'; g.fillRect(300, 228, 70, 30);
    for (let y = 232; y < 256; y += 5) { g.fillStyle = '#2C353B'; g.fillRect(304, y, 62, 2); }
    g.fillStyle = '#FFF4D6'; g.fillRect(302, 262, 18, 9); g.fillRect(352, 262, 18, 9);
    g.restore();
    D.gloed(g, 318, 258, 46, '#FFF1C8', 0.7);
    g.fillStyle = '#0A0D10'; g.fillRect(306, 284, 26, 26);
    g.fillStyle = '#141C21'; g.fillRect(286, 96, B - 286 + 10, 22);
    g.fillStyle = '#26323A'; g.fillRect(286, 116, B - 286 + 10, 3);
    g.fillStyle = '#E8F4FF'; g.fillRect(286, 118, 34, 3);
    g.fillStyle = '#0B1115'; g.fillRect(330, 118, 7, VLOER - 118);
    // het hokje van de douane
    const hk = HOKJE;
    D.schaduw(g, hk.x + hk.b / 2 + 8, VLOER + 2, 76, 8, 0.6);
    g.fillStyle = '#05080A'; g.fillRect(hk.x + 6, hk.y + 6, hk.b, hk.h);
    const v = g.createLinearGradient(hk.x, 0, hk.x + hk.b, 0);
    v.addColorStop(0, '#5E6E78'); v.addColorStop(0.25, '#4A5862'); v.addColorStop(1, '#2C363D');
    g.fillStyle = v; g.fillRect(hk.x, hk.y, hk.b, hk.h);
    g.fillStyle = '#1C2328'; g.fillRect(hk.x - 6, hk.y - 12, hk.b + 12, 14);
    g.fillStyle = '#8FA1AC'; g.fillRect(hk.x - 6, hk.y - 12, hk.b + 12, 2);
    g.fillStyle = '#E9EEF0'; g.font = `700 10px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Douane', hk.x + hk.b / 2, hk.y - 4);
    // raam (de douanier komt er per beeld in; hier alleen het licht en het kozijn komen in een eigen laag)
    g.fillStyle = '#F0D9A0'; g.fillRect(hk.x + 12, hk.y + 18, hk.b - 24, 70);
    D.gloed(g, hk.x + hk.b / 2, hk.y + 54, 80, '#FFE3A8', 0.35);
    g.fillStyle = '#2A343A'; g.fillRect(hk.x + 8, hk.y + 92, hk.b - 16, 8);
    // de slagboom: paal en rood-witte boom naar links
    g.fillStyle = '#20282D'; g.fillRect(hk.x - 22, VLOER - 70, 14, 70);
    g.fillStyle = '#C9D3D8'; g.fillRect(hk.x - 22, VLOER - 70, 3, 70);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#F2F2EE' : '#D8392F';
      g.fillRect(hk.x - 26 - (i + 1) * 17, VLOER - 64, 17, 8);
    }
    g.fillStyle = '#FF4A4A'; g.fillRect(hk.x - 160, VLOER - 66, 5, 5);
    D.gloed(g, hk.x - 158, VLOER - 64, 14, '#FF4A4A', 0.8);
    // spiegeling van de lampen in het natte asfalt
    D.weerschijn(g, 318, 290, 40, { b: 12, kleur: '#FFF1C8' });
    D.schaduw(g, JIJ_X, VLOER + 1, 27, 5, 0.65);
    D.regen(g, B, VLOER, { n: 60, zaad: 13 });

    // onder: het bureau met het klembord onder een lamp
    g.fillStyle = '#1A1410'; g.fillRect(0, VLOER + 4, B, H - VLOER);
    const hv = g.createLinearGradient(0, VLOER, 0, H);
    hv.addColorStop(0, '#3B2A1C'); hv.addColorStop(1, '#1D140D');
    g.fillStyle = hv; g.fillRect(0, VLOER + 6, B, H - VLOER);
    g.fillStyle = '#5A4330'; g.fillRect(0, VLOER + 6, B, 3);
    D.gloed(g, 120, 420, 220, '#FFE3A8', 0.16);
    // klembord en papier
    const p = PAPIER;
    g.fillStyle = 'rgba(0,0,0,0.55)'; pil(g, p.x + 5, p.y + 6, p.b, p.h, 8); g.fill();
    g.fillStyle = '#4A3826'; pil(g, p.x - 2, p.y - 2, p.b + 4, p.h + 4, 9); g.fill();
    const pv = g.createLinearGradient(p.x, p.y, p.x + p.b, p.y + p.h);
    pv.addColorStop(0, PAP[0]); pv.addColorStop(1, PAP[1]);
    g.fillStyle = pv; pil(g, p.x + 4, p.y + 4, p.b - 8, p.h - 8, 4); g.fill();
    g.fillStyle = '#9AA4AA'; pil(g, B / 2 - 36, p.y - 8, 72, 16, 4); g.fill();
    g.fillStyle = '#D9E0E4'; g.fillRect(B / 2 - 34, p.y - 7, 68, 2);
    // kop van de kolommen en de lijnen van de rijen
    g.fillStyle = INKT2; g.font = `600 11px ${K.fTekst}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Register', 62, 368); g.fillText('Jouw vrachtbrief', 210, 368);
    g.fillStyle = PAP[2]; g.fillRect(200, 360, 1.5, 264);
    for (const r of V.rijen) { g.fillStyle = PAP[2]; g.fillRect(r.x + 4, r.y + r.h + 2, r.b - 8, 1); }
    D.vignet(g, B, H, 0.45);
  }

  // het kozijn van het raam over de douanier heen (eigen laag, per volledig beeld na de douanier)
  function tekenKozijn(g) {
    const hk = HOKJE;
    g.fillStyle = '#20282D';
    g.fillRect(hk.x + 8, hk.y + 14, hk.b - 16, 5); g.fillRect(hk.x + 8, hk.y + 14, 5, 76); g.fillRect(hk.x + hk.b - 13, hk.y + 14, 5, 76);
    g.fillRect(hk.x + hk.b / 2 - 2, hk.y + 14, 4, 76);
    g.fillStyle = 'rgba(200,230,255,0.12)'; g.beginPath(); g.moveTo(hk.x + 14, hk.y + 70); g.lineTo(hk.x + 46, hk.y + 20); g.lineTo(hk.x + 58, hk.y + 20); g.lineTo(hk.x + 14, hk.y + 86); g.fill();
    // onderste deel van het hokje (bedekt de benen van de douanier)
    const v = g.createLinearGradient(hk.x, 0, hk.x + hk.b, 0);
    v.addColorStop(0, '#5E6E78'); v.addColorStop(0.25, '#4A5862'); v.addColorStop(1, '#2C363D');
    g.fillStyle = v; g.fillRect(hk.x, hk.y + 90, hk.b, hk.h - 90);
    g.fillStyle = '#2A343A'; g.fillRect(hk.x + 8, hk.y + 90, hk.b - 16, 8);
    g.fillStyle = '#C9D3D8'; g.fillRect(hk.x + 8, hk.y + 90, hk.b - 16, 1.5);
    g.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = hk.y + 108; y < hk.y + hk.h; y += 12) g.fillRect(hk.x, y, hk.b, 1);
  }

  // ---------------------------------------------------------------- per beeld
  // De vakken op het papier. In de pauze ligt de nieuwe brief er nog niet: dan staat de brief die net is nagekeken er
  // (met de uitslag), en vóór de eerste ronde een leeg papier. Zo kun je niets lezen voor de ronde begint, en telt een keuze
  // vlak na het begin nooit als te vroeg terwijl je de brief al zag.
  function rijen(g, st, papier) {
    const uit = (st.fase === 'pauze' || st.fase === 'klaar') ? nagekeken : null;
    const leeg = st.fase === 'pauze' && !uit;
    const vakken = uit && papier[uit.ronde] ? papier[uit.ronde].vakken : st.vakken;
    vakken.forEach((v, i) => {
      const r = V.rijen[i];
      let rand = null, vul = null;
      if (uit && i === uit.goed) { vul = 'rgba(233,185,73,0.28)'; rand = uit.gekozen === uit.goed ? K.geld : K.messing; }
      if (uit && uit.gekozen === i && uit.gekozen !== uit.goed) { vul = 'rgba(247,113,106,0.22)'; rand = K.gezocht; }
      if (vul) { g.fillStyle = vul; pil(g, r.x + 6, r.y, r.b - 12, r.h, 6); g.fill(); }
      if (rand) { g.strokeStyle = rand; g.lineWidth = 3; pil(g, r.x + 6, r.y, r.b - 12, r.h, 6); g.stroke(); }
      // nummer
      g.fillStyle = INKT; g.beginPath(); g.arc(r.x + 24, r.y + r.h / 2, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = PAP[0]; g.font = `700 16px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), r.x + 24, r.y + r.h / 2 + 1);
      // naam van het vak en de twee waarden (op een leeg papier alleen lege regels)
      g.textAlign = 'left';
      g.fillStyle = INKT2; g.font = `600 11px ${K.fTekst}`; g.fillText(v.naam, r.x + 48, r.y + 14);
      if (leeg) {
        g.fillStyle = PAP[2]; pil(g, r.x + 48, r.y + 30, 120, 8, 4); g.fill(); pil(g, r.x + 196, r.y + 30, 116, 8, 4); g.fill();
        return;
      }
      g.fillStyle = INKT; g.font = `700 15px ${K.fTekst}`;
      g.fillText(v.register, r.x + 48, r.y + 35, 136);
      g.fillStyle = '#16365A'; g.fillText(v.brief, r.x + 196, r.y + 35, 132);
    });
  }

  function balk(g, st, t) {
    const { x, y, b, h } = BALK;
    g.fillStyle = PAP[0]; g.fillRect(x - 2, y - 2, b + 4, h + 4);
    if (st.zonderKlok || st.fase !== 'ronde') return;
    const rest = Math.max(0, Math.min(1, (st.einde - t) / (st.einde - st.begin)));
    g.fillStyle = PAP[2]; pil(g, x, y, b, h, 4); g.fill();
    g.fillStyle = rest < 0.25 ? '#C8342C' : '#2E6B58'; pil(g, x, y, Math.max(2, b * rest), h, 4); g.fill();
  }

  function pips(g, st) {
    const n = st.rondes, x0 = B / 2 - (n - 1) * 11;
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, x0 - 18, 10, (n - 1) * 22 + 36, 24, 12); g.fill();
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * 22;
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u === 'raak' ? K.geld : K.gezocht;
      g.fillRect(x - 6, 16, 12, 12);
    }
  }

  function opdracht(g, st) {
    const t = st.fase === 'pauze' && !st.laatste ? 'Vergelijk je brief met het register' : 'Welk vak wijkt af?';
    g.font = `700 18px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const b = g.measureText(t).width + 40, x = (B - b) / 2;
    g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, 49, b, 34, 17); g.fill();
    g.fillStyle = K.bgDiep; pil(g, x, 46, b, 34, 17); g.fill();
    g.strokeStyle = K.messing; g.lineWidth = 2; pil(g, x + 1, 47, b - 2, 32, 16); g.stroke();
    g.fillStyle = K.tekst; g.fillText(t, B / 2, 64);
  }

  function tekenHij(g, kijkt) {
    if (!hij) return;
    const b = hij.beelden[kijkt ? 'staan:0' : 'zij:0'] || hij.beelden['staan:0'];
    // hij staat in het hokje, even groot als jij, met zijn voeten op de vloer van het hokje
    const L = LENGTE, s = L / hij.H, x = HOKJE.x + HOKJE.b / 2, y = HOKJE.y + HOKJE.h;
    const dx = x - b.ax * s, dy = y - b.ay * s;
    g.save(); g.beginPath(); g.rect(HOKJE.x + 12, HOKJE.y + 18, HOKJE.b - 24, 76); g.clip();
    if (!kijkt) { g.translate(x * 2, 0); g.scale(-1, 1); }
    g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, b.w * s, b.h * s);
    g.restore();
  }

  // ---- jij in beweging (B2, 19 december). Rust: je papieren met twee handen voor je, je leest mee. Een vak kiezen: je wijst
  // met je vinger op het papier. Raak: een korte knik. Mis: je schiet recht, een hand naar je kraag, hoofd omlaag (de douanier
  // kijkt op). Klaar: de papieren omlaag, rechtop. Jij kijkt naar rechts, naar het hokje (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { wijs: 220, raak: 300, mis: 460 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const LEES = { l: V(4, 6, 0), r: V(-6, 6, -2), al: A(40, 96, 'houd'), ar: A(34, 100, 'houd'), buig: 6, kop: -14 };
    const cel = { w: 0.52, h: 1.03, ax: 0.5 };
    Pb.beweging('check-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: LEES }] });
    Pb.beweging('check-wijs', { kant: 'zij', n: 3, duur: DUUR.wijs, cel, sleutels: [
      { t: 0, h: m(LEES, { al: A(30, 110, 'los') }) }, { t: 0.5, h: m(LEES, { al: A(56, 70, 'los'), buig: 9 }), in: 'aanzet' }, { t: 1, h: m(LEES, { al: A(50, 80, 'los'), buig: 8 }), in: 'uitloop' }] });
    Pb.beweging('check-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [{ t: 0, h: m(LEES, { kop: -22 }) }, { t: 1, h: LEES, in: veer }] });
    Pb.beweging('check-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: LEES }, { t: 0.3, h: m(LEES, { al: A(20, 150, 'los'), buig: -4, kop: 0, adem: 1 }), in: 'uitloop' },
      { t: 1, h: m(LEES, { al: A(16, 140, 'vuist'), buig: 4, kop: -16 }), in: 'aanUit' }] });
    Pb.beweging('check-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-2, 24, 'houd'), ar: A(-6, 16, 'vuist'), buig: -2, kop: 4 } }] });
    return true;
  }
  const RIJ_NIEUW = ['check-rust', 'check-wijs', 'check-raak', 'check-mis', 'check-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return 'zij:0';
    if (st.fase === 'klaar') return 'check-klaar:0';
    if (!l || l.soort === 'wacht' || st.fase === 'ronde') return 'check-rust:0';
    const ms = t - l.t, gekozen = l.gekozen != null && l.gekozen >= 0;
    if (gekozen && ms < DUUR.wijs) return Pb.beeldOp('check-wijs', ms, tk.persoon);
    return Pb.beeldOp(l.soort === 'raak' || l.soort === 'precies' ? 'check-raak' : 'check-mis', ms - (gekozen ? DUUR.wijs : 0), tk.persoon);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = MG.kleuren();
      vorige = ''; papier = null; nagekeken = null;
      tk.laag('post', tekenPost);
      tk.laag('kozijn', tekenKozijn);
      ls = tk.laag('post').width / B;
      // de douanier: dezelfde tekenaar, een andere persoon op een vast zaad; nooit jouw sleutel
      const P = w.OW.Persoon;
      let zaad = ZAAD_DOUANIER, spec = P.spec(P.willekeurig(zaad, { rol: 'doelwit' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'doelwit' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      hij = P.spritesNu(spec, { H: P.spriteMaat(LENGTE * css, 1, dpr), rijen: ['zij', 'staan'] });
      hij.sleutel = spec.sleutel;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      if (!papier) papier = spel.papieren();
      if (l && l.soort !== 'wacht' && l.ronde != null) nagekeken = l;   // een druk in de pauze wist de vorige uitslag niet
      const kijkt = st.fase === 'ronde' && !st.zonderKlok && (st.einde - t) < 0.25 * (st.einde - st.begin);
      const jij = naamJij(tk, st, l, t);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${kijkt}|${jij}|${tk.doek.canvas.width}`;
      if (sleutel === vorige) { if (st.fase === 'ronde') balk(g, st, t); return; }
      vorige = sleutel;
      g.drawImage(tk.laag('post'), 0, 0, B, H);
      // de douanier: leest (van opzij) en kijkt op als de tijd bijna om is of na een fout
      const fout = l && (l.soort === 'fout' || l.soort === 'tijd') && st.fase !== 'ronde';
      tekenHij(g, kijkt || fout);
      g.drawImage(tk.laag('kozijn'), HOKJE.x * ls, HOKJE.y * ls, HOKJE.b * ls, HOKJE.h * ls, HOKJE.x, HOKJE.y, HOKJE.b, HOKJE.h);
      if (tk.persoon) tk.persoon.teken(g, jij, JIJ_X, VLOER, LENGTE, BEW ? { spiegel: true } : undefined);
      rijen(g, st, papier);
      balk(g, st, t);
      opdracht(g, st);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Brief ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('check', {
    titel: w.OW.mg.tabel.SPELLEN.check.naam,
    uitleg: {
      tekst: 'Je vrachtbrief moet kloppen met het register van de douane. In één vak wijkt hij af. Tik dat vak aan voordat de douanier opkijkt.',
      toetsen: [['1 tot 4 of tik', 'het vak dat afwijkt'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'check',
    acties: C.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: C,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
