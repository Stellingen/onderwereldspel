/* mg/teken/peek.js (M2-MG): het beeld van Meekijken (logica in gedeeld/mg/peek.js).
 *
 * De hal van een kantoor bij nacht. Achter de glazen gevel de stad; rechts de bewaker bij het alarmpaneel naast de deur,
 * links jij, half achter een grote plant. Eerst kijk je mee: elk cijfer dat hij intoetst licht op het grote toetsenblok
 * onderin op (zoals jij het ziet), en het paneeltje aan de muur gloeit mee. Daarna toets jij: het blok is van jou, de vakjes
 * erboven vullen zich met wat je intoetst (groen goed, rood fout, met het goede cijfer erbij) en een balk telt de tijd per
 * cijfer af. Het hele blok is raakzone; de 0 is de brede toets onderaan.
 *
 * Tekenen volgens ontwerp 02 §4.4: de hal, het toetsenblok en de kop zijn lagen die één keer vooraf getekend worden; per
 * beeld alleen de tijdbalk, en bij een wissel (een cijfer licht op, een ronde, een uitslag) het vak van blok en vakjes.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.peek) return;
  const L = w.OW.mg.peek;
  const V = L.VELD;

  const B = 360, H = 640;
  const KOP = 64;
  const TONEEL = { y: KOP, h: 236 };
  const VLOER = 292, LENGTE = 178, JIJ_X = 64, HIJ_X = 262;
  const PANEEL = { x: 300, y: 168, b: 26, h: 34 };
  const VAKJES = { y: 310, h: 40 };
  const TIJD = { x: 22, y: 360, b: 316, h: 5 };
  const ONDER = { y: 300, h: H - 300 };               // vakjes, tijdbalk en blok
  const ZAAD_BEWAKER = 7310;

  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', opMessing: '#1D1505',
    geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };
  const TOETS = { l: '#3A4A54', b: '#2A363E', s: '#1E282E', d: '#12191D' };
  const BLAD = { l: '#4A5560', b: '#2E373F', s: '#20272D' };

  let K = null, hij = null, vorigeSleutel = '', vorigeBalk = -1;

  function kleuren() {
    const k = MG.kleuren ? MG.kleuren() : {};
    const uit = Object.assign({}, NACHT);
    for (const n in k) if (k[n]) uit[n] = k[n];
    return uit;
  }
  function rond(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r); g.lineTo(x + b, y + h - r);
    g.quadraticCurveTo(x + b, y + h, x + b - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  // rechthoek van een cijfer op het blok (de 0 is de brede toets onderaan)
  function rect(c) {
    if (c === '0') { const a = L.toetsRect(9), b = L.toetsRect(11); return { x: a.x, y: a.y, b: b.x + b.b - a.x, h: a.h }; }
    return L.toetsRect(+c - 1);
  }

  // ---------------------------------------------------------------- lagen
  function tekenHal(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, TONEEL.y, B, TONEEL.h); g.clip(); g.translate(0, TONEEL.y);
    const th = TONEEL.h, vl = VLOER - TONEEL.y;
    // glazen gevel met de stad bij nacht erachter
    if (D) {
      D.lucht(g, B, vl - 40, { sterren: 24, zaad: 5 });
      D.skyline(g, B, { basis: vl - 40, hoog: 150, zaad: 21 });
    } else { g.fillStyle = '#0E1730'; g.fillRect(0, 0, B, vl); }
    g.fillStyle = 'rgba(120,160,200,0.08)'; g.fillRect(0, 0, B, vl);
    for (let x = 0; x < B; x += 72) { g.fillStyle = '#0B1217'; g.fillRect(x, 0, 5, vl); g.fillStyle = '#26323A'; g.fillRect(x + 1, 0, 1, vl); }
    g.fillStyle = '#0B1217'; g.fillRect(0, 0, B, 8); g.fillRect(0, vl - 46, B, 4);
    // de muur rechts met de deur en het alarmpaneel
    g.fillStyle = '#1C2329'; g.fillRect(232, 0, B - 232, vl);
    g.fillStyle = '#252E35'; g.fillRect(232, 0, 4, vl);
    g.fillStyle = '#0C1114'; g.fillRect(250, 34, 44, vl - 34);                  // deur
    g.fillStyle = '#151D22'; g.fillRect(253, 37, 38, vl - 37);
    g.fillStyle = '#3A464E'; g.fillRect(284, 120, 3, 22);
    const px = PANEEL.x, py = PANEEL.y - TONEEL.y;
    g.fillStyle = '#0A0E11'; g.fillRect(px - 2, py - 2, PANEEL.b + 4, PANEEL.h + 4);
    g.fillStyle = '#28323A'; g.fillRect(px, py, PANEEL.b, PANEEL.h);
    g.fillStyle = '#4FA36B'; g.fillRect(px + 4, py + 4, 18, 6);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = '#56636C'; g.fillRect(px + 4 + c * 6, py + 14 + r * 6, 4, 4); }
    // vloer van marmer met de spiegeling van het licht
    if (D) {
      g.fillStyle = D.lin(g, 0, vl, 0, th, [[0, '#2A3238'], [1, '#161C20']]); g.fillRect(0, vl, B, th - vl);
      D.spiegel(g, vl, th - vl, { sterkte: 0.25, b: B });
      for (let x = -40; x < B; x += 60) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(x, vl); g.lineTo(x + 1, vl); g.lineTo(x - 30, th); g.lineTo(x - 31, th); g.fill(); }
      D.schaduw(g, HIJ_X, vl, 32, 6, 0.55);
      D.schaduw(g, JIJ_X, vl, 32, 6, 0.55);
      D.gloed(g, 120, 6, 90, '#FFE3A0', 0.18);
    } else { g.fillStyle = '#20282E'; g.fillRect(0, vl, B, th - vl); }
    // plafondlamp
    g.fillStyle = '#0B1217'; g.fillRect(96, 8, 48, 5);
    g.fillStyle = '#FFE3A0'; g.fillRect(100, 13, 40, 2);
    g.restore();
  }
  // de plant en de pilaar waar jij half achter staat (voor jou getekend)
  function tekenPlant(g) {
    const vl = VLOER;
    g.fillStyle = '#2B2F33'; g.fillRect(104, vl - 44, 40, 44);                    // pot
    g.fillStyle = '#3A4046'; g.fillRect(104, vl - 44, 40, 4);
    g.fillStyle = '#1F2326'; g.fillRect(134, vl - 44, 10, 44);
    const blad = [[124, vl - 44, -40, -86], [124, vl - 44, -12, -110], [124, vl - 44, 18, -96], [124, vl - 44, 40, -70], [124, vl - 44, -50, -50], [124, vl - 44, 52, -40], [124, vl - 44, 2, -76]];
    for (const [x, y, dx, dy] of blad) {
      g.fillStyle = '#3F4220';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * 0.2 - 10, y + dy * 0.6, x + dx, y + dy); g.quadraticCurveTo(x + dx * 0.6 + 10, y + dy * 0.4, x, y); g.fill();
      g.strokeStyle = '#5C6130'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * 0.4, y + dy * 0.55, x + dx, y + dy); g.stroke();
    }
  }
  function tekenBlok(g) {
    // het paneel onder het blok: geborsteld metaal
    g.fillStyle = 'rgba(0,0,0,0.5)'; rond(g, V.x - 8, V.y - 8, V.b + 22, V.h + 22, 14); g.fill();
    g.fillStyle = BLAD.b; rond(g, V.x - 12, V.y - 12, V.b + 24, V.h + 24, 14); g.fill();
    g.fillStyle = BLAD.l; g.fillRect(V.x - 4, V.y - 12, V.b + 8, 2);
    for (const c of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) toets(g, c, null);
    // de vakjes voor de code
    g.fillStyle = K.bgDiep; rond(g, 14, VAKJES.y - 8, B - 28, VAKJES.h + 16, 10); g.fill();
  }
  function toets(g, c, staat) {
    const r = rect(c);
    const kl = staat === 'licht' ? { l: '#FFE7A8', b: K.messing, s: K.messingDiep, d: '#5A3F0E' }
      : staat === 'goed' ? { l: '#C8F3D4', b: K.geld, s: '#4E9466', d: '#24502F' }
        : staat === 'fout' ? { l: '#FFC1BC', b: K.gezocht, s: '#B1463F', d: '#5A1F1B' } : TOETS;
    const in_ = staat ? 2 : 0;
    g.fillStyle = 'rgba(0,0,0,0.55)'; rond(g, r.x + 2, r.y + 4, r.b, r.h, 10); g.fill();
    g.fillStyle = kl.d; rond(g, r.x, r.y + in_, r.b, r.h, 10); g.fill();
    g.fillStyle = kl.b; rond(g, r.x, r.y + in_, r.b, r.h - 4, 10); g.fill();
    g.fillStyle = kl.l; rond(g, r.x + 6, r.y + in_ + 3, r.b - 12, 3, 1.5); g.fill();
    g.fillStyle = staat ? '#14110A' : K.tekst; g.font = `700 26px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(c, r.x + r.b / 2, r.y + in_ + r.h / 2);
  }
  function tekenKop(g, tekst) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst; g.font = `600 14px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(tekst, B / 2, 47);
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = 20, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = K.bgDiep; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
      g.fillStyle = !u ? (i === st.ronde && st.fase === 'ronde' ? K.messing : K.vlak3) : u === 'raak' ? K.geld : K.gezocht;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }

  function bewaker(g, stand) {
    if (!hij) return;
    const b = hij.beelden[stand ? stand.naam : 'zij:0'] || hij.beelden['zij:0'];
    const s = LENGTE / hij.H;
    if (stand && stand.spiegel) { g.save(); g.translate(HIJ_X * 2, 0); g.scale(-1, 1); }
    g.drawImage(hij.doek, b.x, b.y, b.w, b.h, HIJ_X - b.ax * s, VLOER - b.ay * s, b.w * s, b.h * s);
    if (stand && stand.spiegel) g.restore();
  }

  // ---- beweging (B2, 19 december). Jij: half achter de plant, voorovergeleund en laag, de blik op de bewaker. Een cijfer: een
  // korte tik met de hand. Raak: een knik. Fout: je duikt terug achter de plant, en de bewaker draait zich naar je om.
  // Klaar: je komt overeind. De bewaker staat naar het paneel (gespiegeld) en drukt elk cijfer met zijn hand in.
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { tik: 180, raak: 300, mis: 440 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const IK = (h, dx, voet) => { const Y = 336 - h, d = Math.min(335.5, Math.hypot(dx, Y)), R = 180 / Math.PI;
      const a = Math.acos((180.1 * 180.1 + d * d - 156.2 * 156.2) / (2 * 180.1 * d)), dij = Math.atan2(dx, Y) + a;
      const s = Math.atan2(dx - 180.1 * Math.sin(dij), Y - 180.1 * Math.cos(dij)); return V(dij * R, (dij - s) * R, voet || 0); };
    const LOER = { l: IK(40, 40, 0), r: IK(40, -50, -14), al: A(30, 70, 'los'), ar: A(-10, 40, 'vuist'), buig: 20, kop: 10, heup: 40, draai: 3 };
    const cel = { w: 0.6, h: 1.03, ax: 0.5 };
    Pb.beweging('peek-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: LOER }] });
    Pb.beweging('peek-tik', { kant: 'zij', n: 3, duur: DUUR.tik, cel, sleutels: [
      { t: 0, h: m(LOER, { al: A(36, 90, 'los') }) }, { t: 0.45, h: m(LOER, { al: A(50, 50, 'vuist'), buig: 22 }), in: 'aanzet' }, { t: 1, h: LOER, in: veer }] });
    Pb.beweging('peek-raak', { kant: 'zij', n: 2, duur: DUUR.raak, cel, sleutels: [{ t: 0, h: m(LOER, { kop: -4 }) }, { t: 1, h: LOER, in: veer }] });
    Pb.beweging('peek-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: LOER }, { t: 0.3, h: m(LOER, { l: IK(90, 20, 0), r: IK(90, -70, -24), al: A(20, 110, 'los'), buig: 6, kop: -10, heup: 90, draai: -4 }), in: 'uitloop' },
      { t: 1, h: m(LOER, { l: IK(80, 24, 0), r: IK(80, -66, -22), al: A(10, 60, 'vuist'), buig: 14, kop: -2, heup: 80 }), in: 'aanUit' }] });
    Pb.beweging('peek-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: { l: V(4, 4, 0), r: V(-6, 4, 0), al: A(-2, 20, 'vuist'), ar: A(-6, 16, 'vuist'), buig: -2, kop: 4 } }] });
    // de bewaker aan het paneel: hand bij de knoppen, en de druk
    Pb.beweging('peek-hij-toets', { kant: 'zij', n: 2, duur: 1, cel: { w: 0.6, h: 1.03, ax: 0.6 }, sleutels: [
      { t: 0, h: { al: A(70, 70, 'los'), ar: A(-4, 16, 'vuist'), buig: 4, kop: 6 } }, { t: 1, h: { al: A(80, 40, 'vuist'), ar: A(-4, 16, 'vuist'), buig: 6, kop: 6 } }] });
    return true;
  }
  const RIJ_NIEUW = ['peek-rust', 'peek-tik', 'peek-raak', 'peek-mis', 'peek-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return 'zij:0';
    if (st.fase === 'klaar') return 'peek-klaar:0';
    if (!l || l.soort === 'wacht' || t - l.t > 900) return 'peek-rust:0';
    const ms = t - l.t, gekozen = l.gekozen != null;
    if (gekozen && ms < DUUR.tik) return Pb.beeldOp('peek-tik', ms, tk.persoon);
    return Pb.beeldOp(l.soort === 'raak' ? 'peek-raak' : 'peek-mis', ms - (gekozen ? DUUR.tik : 0), tk.persoon);
  }
  // de bewaker: aan het paneel (gespiegeld), drukt als een cijfer oplicht; na jouw fout kijkt hij om, naar jou
  function naamHij(st, l, t) {
    if (!BEW) return { naam: 'zij:0', spiegel: false };
    if (l && l.soort === 'fout' && t - l.t < 900) return { naam: 'zij:0', spiegel: false };
    if (st.fase === 'kijk') return { naam: st.licht >= 0 ? 'peek-hij-toets:1' : 'peek-hij-toets:0', spiegel: true };
    return { naam: 'zij:0', spiegel: true };
  }

  function vakjes(g, st, code) {
    const n = st.rondes, vb = Math.min(44, Math.floor((B - 60 - (n - 1) * 10) / n)), x0 = Math.round(B / 2 - (n * vb + (n - 1) * 10) / 2);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (vb + 10), y = VAKJES.y;
      const u = st.uitslagen[i], c = st.ingetoetst[i];
      const nu = st.fase === 'ronde' && i === st.ronde;
      g.fillStyle = u === 'raak' ? 'rgba(142,227,168,0.2)' : u ? 'rgba(247,113,106,0.2)' : K.vlak2;
      rond(g, x, y, vb, VAKJES.h, 8); g.fill();
      g.strokeStyle = nu ? K.messing : u === 'raak' ? K.geld : u ? K.gezocht : K.lijnSterk; g.lineWidth = nu ? 2.5 : 1.5;
      rond(g, x, y, vb, VAKJES.h, 8); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (st.fase === 'kijk') {
        // tijdens het kijken: een stip per cijfer dat hij al intoetste
        if (i < st.gezien) { g.fillStyle = K.tekst2; g.beginPath(); g.arc(x + vb / 2, y + VAKJES.h / 2, 5, 0, 7); g.fill(); }
      } else if (u) {
        g.fillStyle = u === 'raak' ? K.geld : K.gezocht; g.font = `700 24px ${K.fKop}`;
        g.fillText(c == null ? '·' : c, x + vb / 2, y + VAKJES.h / 2 - (u === 'raak' ? 0 : 5));
        if (u !== 'raak') { g.fillStyle = K.tekst2; g.font = `600 11px ${K.fTekst}`; g.fillText(code[i], x + vb / 2, y + VAKJES.h - 8); }
      } else if (nu) {
        g.fillStyle = K.messing; g.fillRect(x + vb / 2 - 8, y + VAKJES.h - 12, 16, 3);
      }
    }
  }

  function tijdbalk(g, rest) {
    const { x, y, b, h } = TIJD;
    g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, b + 4, h + 4);
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, h);
    if (rest == null) return;
    const vol = Math.max(0, Math.round(b * rest));
    g.fillStyle = rest > 0.25 ? K.messing : K.gezocht; g.fillRect(x, y, vol, h);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = ''; vorigeBalk = -1;
      tk.laag('hal', tekenHal);
      tk.laag('plant', tekenPlant);
      tk.laag('blok', tekenBlok);
      tk.laag('kop-kijk', g => tekenKop(g, 'Kijk mee en onthoud de code'));
      tk.laag('kop-toets', g => tekenKop(g, 'Toets dezelfde code in'));
      const P = w.OW.Persoon;
      let zaad = ZAAD_BEWAKER, spec = P.spec(P.willekeurig(zaad, { rol: 'bewaker' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'bewaker' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      hij = P.spritesNu(spec, { H: P.spriteMaat(LENGTE * css, 1, dpr), rijen: BEW ? ['zij', 'peek-hij-toets'] : ['zij'] });
      hij.sleutel = spec.sleutel;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const ls = tk.laag('hal').width / B;
      const flits = l && l.soort !== 'wacht' && l.gekozen && t - l.t < 220 ? l : null;
      const jij = naamJij(tk, st, l, t), hijNu = naamHij(st, l, t), mensen = jij + '/' + hijNu.naam + hijNu.spiegel;
      const sleutel = `${st.fase}|${st.ronde}|${st.licht}|${l ? l.id + l.soort : ''}|${flits ? 1 : 0}|${mensen}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      const rest = spel.rest(t);
      const r = rest == null ? -2 : Math.round(rest * TIJD.b);
      if (sleutel === vorigeSleutel) {
        if (r !== vorigeBalk) { vorigeBalk = r; tijdbalk(g, rest); }
        return;
      }
      const alles = vorigeSleutel.split('|').slice(0, 2).join('|') !== `${st.fase}|${st.ronde}` || !vorigeSleutel.endsWith(`${tk.doek.canvas.width}x${tk.doek.canvas.height}`) || vorigeSleutel.split('|')[5] !== mensen;
      vorigeSleutel = sleutel;
      if (alles || st.fase === 'kijk') {
        g.drawImage(tk.laag('hal'), 0, 0, B * ls, ONDER.y * ls, 0, 0, B, ONDER.y);
        bewaker(g, hijNu);
        if (tk.persoon) tk.persoon.teken(g, jij, JIJ_X, VLOER, LENGTE, BEW ? { spiegel: true } : undefined);
        g.drawImage(tk.laag('plant'), 0, TONEEL.y * ls, B * ls, TONEEL.h * ls, 0, TONEEL.y, B, TONEEL.h);
        if (st.licht >= 0) {                                    // het paneeltje gloeit als hij een toets indrukt
          g.fillStyle = K.messingLicht; g.globalAlpha = 0.85; g.fillRect(PANEEL.x + 4, PANEEL.y + 14, 16, 16); g.globalAlpha = 1;
          g.fillStyle = 'rgba(246,210,122,0.25)'; g.beginPath(); g.arc(PANEEL.x + 12, PANEEL.y + 20, 22, 0, 7); g.fill();
        }
        g.drawImage(tk.laag(st.fase === 'kijk' ? 'kop-kijk' : 'kop-toets'), 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
        pips(g, st);
      }
      // blok en vakjes
      g.drawImage(tk.laag('hal'), 0, ONDER.y * ls, B * ls, ONDER.h * ls, 0, ONDER.y, B, ONDER.h);
      g.drawImage(tk.laag('blok'), 0, ONDER.y * ls, B * ls, ONDER.h * ls, 0, ONDER.y, B, ONDER.h);
      if (st.fase === 'kijk' && st.licht >= 0) toets(g, spel.code[st.licht], 'licht');
      if (flits) {
        toets(g, flits.gekozen, flits.soort === 'raak' ? 'goed' : 'fout');
      }
      vakjes(g, st, spel.code);
      if (st.fase === 'kijk') {
        g.fillStyle = K.tekst2; g.font = `600 12px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('Kijk goed: elk cijfer licht één keer op', B / 2, TIJD.y + 2);
      } else { vorigeBalk = r; tijdbalk(g, rest); }
    },
    hud(spel) {
      const st = spel.staat();
      return st.fase === 'kijk' ? 'Meekijken' : `Cijfer ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('peek', {
    titel: 'Meekijken',
    uitleg: {
      tekst: 'Kijk mee hoe de bewaker de code intoetst: elk cijfer licht kort op. Toets daarna dezelfde code in, cijfer voor cijfer. Elk cijfer heeft zijn eigen tijd.',
      toetsen: [['Cijfers of tik op het blok', 'intoetsen'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'peek',
    acties: L.acties(w.OW.mg.tabel),
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
