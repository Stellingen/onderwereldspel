/* mg/teken/deal.js (M2-MG): het beeld van Dealen (logica in gedeeld/mg/deal.js).
 *
 * Een kade bij nacht. Jij staat links onder de lantaarn, je koper rechts, de waar in een sporttas tussen jullie in. Onder het
 * toneel ligt de dealkaart: wat je verkoopt, het bod in grote cijfers en de prijsbalk met de wijzer. Het groene stuk is precies
 * het venster (vroeg links, laat rechts; de felle kern is het precieze venster): wat je ziet is wat telt. Staat de wijzer in
 * het groen, dan licht het stuk op en kleurt het bod groen. Na je druk staat de wijzer stil waar hij was, met een stempel
 * (Verkocht, Te goedkoop, Te duur), een korte schok van de kaart, en de koper die betaalt of zich omdraait.
 *
 * Tekenen volgens ontwerp 02 §4.4: het toneel, de kaart en de kop zijn lagen die één keer vooraf getekend worden (met
 * MG.decor); per beeld alleen de kaartstrook met bod, balk en wijzer. Bij een wissel (ronde, uitslag, nieuwe maat) het hele
 * doek. Mensen alleen via Persoon: jij uit de sprites van het raamwerk, de koper uit Persoon.spritesNu in voorbereid.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.deal) return;
  const L = w.OW.mg.deal;

  const B = 360, H = 640;
  const KOP = 64;                              // opdracht en rondepips
  const VLOER = 384, LENGTE = 196;             // voeten van jou en de koper, lengte van 1,80 m
  const JIJ_X = 92, HIJ_X = 270;
  const KAART = { x: 14, y: 400, b: B - 28, h: 226 };
  const BALK = { x: 34, y: 482, b: B - 68, h: 34 };
  const STROOK = { y: 428, h: 100 };   // bod, balk en wijzer; eronder blijft plek voor de melding van het raamwerk           // wat per beeld opnieuw getekend wordt (bod, balk, wijzer)
  const ZAAD_KOPER = 4421;
  const SCHOK_MS = 220;

  // ---- beeld: het palet van deze scène ----
  const TAS = { l: '#3E5A74', b: '#2C4357', s: '#1E3040', d: '#142230' };
  const GELD = { l: '#B9E8C4', b: '#7FC795', s: '#4E9466', d: '#2F6542' };
  const SLAG = 'rgba(4,8,12,0.55)';
  const NACHT = { bg: '#0E161B', bgDiep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', lijnSterk: '#3A4F5C',
    tekst: '#EEF0EA', tekst2: '#AAB7BC', messing: '#E9B949', messingLicht: '#F6D27A', messingDiep: '#A97A22', opMessing: '#1D1505',
    geld: '#8EE3A8', gezocht: '#F7716A', fKop: 'Georgia, serif', fTekst: 'system-ui, sans-serif' };

  let K = null, hij = null, vorigeSleutel = '', vorigeStrook = '';

  function kleuren() {
    const k = MG.kleuren ? MG.kleuren() : {};
    const uit = Object.assign({}, NACHT);
    for (const n in k) if (k[n]) uit[n] = k[n];
    return uit;
  }
  const goed = x => x === 'precies' || x === 'raak';
  function euro(n) { return '€\u00a0' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function rond(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + b - r, y); g.quadraticCurveTo(x + b, y, x + b, y + r); g.lineTo(x + b, y + h - r);
    g.quadraticCurveTo(x + b, y + h, x + b - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  // ---------------------------------------------------------------- lagen (één keer vooraf)
  function tekenToneel(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, KOP, B, KAART.y - KOP); g.clip(); g.translate(0, KOP);
    const h = KAART.y - KOP, basis = VLOER - KOP - 66;
    if (D) {
      D.lucht(g, B, basis + 10, { maan: { x: 300, y: 40, r: 9 }, sterren: 30, zaad: 31 });
      D.skyline(g, B, { basis: basis - 70, hoog: 120, zaad: 12 });
      D.gevels(g, -10, B + 10, basis, { zaad: 9, hoog: 190, licht: 0.5 });
      D.straat(g, basis, B, h - basis, { zaad: 4 });
      D.spiegel(g, basis, 40, { sterkte: 0.32, b: B });
      // de lantaarn staat achter jullie op de kaderand: 3,6 m hoog op die diepte (M1, 19 december: eerst stond hij naast
      // jullie en was hij met 168 kleiner dan jullie twee)
      D.lantaarn(g, 182, basis + 12, { hoog: 214 });
      D.fiets(g, 300, basis + 18, { s: 0.8 });
      D.mist(g, basis - 30, B, 60, 0.18);
      D.schaduw(g, JIJ_X, VLOER - KOP, 34, 7, 0.55);
      D.schaduw(g, HIJ_X, VLOER - KOP, 34, 7, 0.55);
    } else { g.fillStyle = K.bg; g.fillRect(0, 0, B, h); }
    // de sporttas met de waar tussen jullie in (licht van linksboven)
    const tx = 168, ty = VLOER - KOP - 26;
    if (D) D.schaduw(g, tx + 24, ty + 26, 36, 6, 0.6);
    g.fillStyle = TAS.d; rond(g, tx - 1, ty - 1, 52, 28, 10); g.fill();
    g.fillStyle = TAS.b; rond(g, tx, ty, 50, 26, 9); g.fill();
    g.fillStyle = TAS.s; g.fillRect(tx + 30, ty + 3, 16, 21);
    g.fillStyle = TAS.l; g.fillRect(tx + 6, ty + 3, 22, 3);
    g.strokeStyle = TAS.d; g.lineWidth = 2.5; g.beginPath(); g.moveTo(tx + 12, ty + 2); g.quadraticCurveTo(tx + 25, ty - 14, tx + 38, ty + 2); g.stroke();
    g.fillStyle = '#C9CED2'; g.fillRect(tx + 8, ty + 12, 34, 2);
    if (D) D.vignet(g, B, h, 0.45);
    g.restore();
    // de dealkaart: donker papier met een gouden lijn
    g.fillStyle = 'rgba(0,0,0,0.5)'; rond(g, KAART.x + 4, KAART.y + 6, KAART.b, KAART.h, 14); g.fill();
    g.fillStyle = K.vlak; rond(g, KAART.x, KAART.y, KAART.b, KAART.h, 14); g.fill();
    g.strokeStyle = K.messingDiep; g.lineWidth = 1.5; rond(g, KAART.x + 5, KAART.y + 5, KAART.b - 10, KAART.h - 10, 10); g.stroke();
    // balk: links te goedkoop, rechts te duur (rood getint), de rand
    g.fillStyle = K.bgDiep; rond(g, BALK.x - 3, BALK.y - 3, BALK.b + 6, BALK.h + 6, 9); g.fill();
    g.fillStyle = K.vlak3; rond(g, BALK.x, BALK.y, BALK.b, BALK.h, 7); g.fill();
    g.fillStyle = 'rgba(247,113,106,0.16)'; g.fillRect(BALK.x, BALK.y, BALK.b, BALK.h);
    g.font = `600 12px ${K.fTekst}`; g.textBaseline = 'middle';
    g.fillStyle = K.gezocht; g.textAlign = 'left'; g.fillText('Te goedkoop', BALK.x, BALK.y + BALK.h + 16);
    g.textAlign = 'right'; g.fillText('Te duur', BALK.x + BALK.b, BALK.y + BALK.h + 16);
    g.fillStyle = K.geld; g.textAlign = 'center'; g.fillText('Goede prijs', B / 2, BALK.y + BALK.h + 16);
    g.fillStyle = K.tekst2; g.font = `400 12px ${K.fTekst}`;
    g.fillText('Spatie of tik: sla toe', B / 2, KAART.y + KAART.h - 18);
  }

  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    g.fillStyle = K.lijnSterk; g.fillRect(0, KOP - 1, B, 1);
    g.fillStyle = K.tekst; g.font = `600 14px ${K.fTekst}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Sla toe als de wijzer in het groen staat', B / 2, 47);
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = 20, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = K.bgDiep; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : goed(u) ? K.geld : K.gezocht;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }

  // de koper: een andere persoon uit Persoon (vooraf gebouwd); kijkt naar jou (gespiegeld) of draait zich om
  // van opzij kijkt de man naar links (naar jou); van je weg is gespiegeld
  function koper(g, naar, hand) {
    if (!hij) return;
    const b = (hand && hij.beelden['deal-hij-hand:0']) || hij.beelden['zij:0'];
    const s = LENGTE / hij.H, dw = b.w * s, dh = b.h * s, dx = HIJ_X - b.ax * s, dy = VLOER - b.ay * s;
    if (!naar) { g.save(); g.translate(HIJ_X * 2, 0); g.scale(-1, 1); g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, dw, dh); g.restore(); }
    else g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
  }

  function geldbundel(g, x, y) {
    for (let i = 0; i < 3; i++) {
      const yy = y - i * 4;
      g.fillStyle = GELD.d; g.fillRect(x - 1, yy - 1, 30, 14);
      g.fillStyle = GELD.b; g.fillRect(x, yy, 28, 12);
      g.fillStyle = GELD.s; g.fillRect(x + 20, yy, 8, 12);
      g.fillStyle = GELD.l; g.fillRect(x, yy, 20, 2);
    }
    g.fillStyle = K.messing; g.fillRect(x + 11, y - 9, 5, 14);
  }

  // ---------------------------------------------------------------- per beeld: bod, balk en wijzer
  function strook(g, tk, plek, zone, v, uit, schok) {
    const ls = tk.laag('toneel').width / B;
    g.save();
    g.translate(schok, 0);
    g.drawImage(tk.laag('toneel'), 0, STROOK.y * ls, B * ls, STROOK.h * ls, 0, STROOK.y, B, STROOK.h);
    const X = p => BALK.x + p * BALK.b;
    const binnen = plek != null && zone && plek >= zone.a && plek <= zone.b;
    // het groene stuk (venster) met de felle kern (precies)
    if (zone) {
      const a = Math.max(0, zone.a), b = Math.min(1, zone.b);
      if (b > a) {
        g.fillStyle = binnen || (uit && goed(uit.soort)) ? 'rgba(142,227,168,0.78)' : 'rgba(142,227,168,0.42)';
        g.fillRect(Math.round(X(a)), BALK.y, Math.max(2, Math.round(X(b) - X(a))), BALK.h);
        g.fillStyle = K.geld;
        g.fillRect(Math.round(X(zone.m - zone.p)), BALK.y + 4, Math.max(2, Math.round(X(zone.m + zone.p) - X(zone.m - zone.p))), BALK.h - 8);
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(Math.round(X(a)), BALK.y, Math.max(2, Math.round(X(b) - X(a))), 2);
      }
    }
    // het bod in grote cijfers
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const p = plek == null ? 0 : plek;
    g.font = `700 34px ${K.fKop}`;
    g.fillStyle = uit ? (goed(uit.soort) ? K.geld : K.gezocht) : binnen ? K.geld : K.tekst;
    g.fillText(euro(L.prijs(v.waar, p)), B / 2, STROOK.y + 30);
    // de wijzer: een dunne naald met een kop boven de balk
    if (plek != null) {
      const x = Math.round(Math.max(BALK.x - 6, Math.min(BALK.x + BALK.b + 6, X(plek))));
      const kl = uit ? (goed(uit.soort) ? K.geld : K.gezocht) : binnen ? K.geld : K.tekst;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x - 1, BALK.y - 12, 5, BALK.h + 20);
      g.fillStyle = kl; g.fillRect(x - 2, BALK.y - 12, 4, BALK.h + 20);
      g.beginPath(); g.moveTo(x - 9, BALK.y - 22); g.lineTo(x + 9, BALK.y - 22); g.lineTo(x, BALK.y - 10); g.closePath(); g.fill();
    }
    g.restore();
  }

  // stempel na de druk, boven de tas tussen jullie in
  function stempel(g, uit) {
    const tekst = goed(uit.soort) ? 'Verkocht' : uit.soort === 'vroeg' ? 'Te goedkoop' : uit.soort === 'laat' ? 'Te duur' : 'Koper haakt af';
    const kl = goed(uit.soort) ? K.geld : K.gezocht;
    g.save();
    g.translate(B / 2, VLOER - 150); g.rotate(-0.07);
    g.font = `800 26px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tb = g.measureText(tekst).width + 30;
    g.fillStyle = 'rgba(10,17,21,0.86)'; rond(g, -tb / 2, -21, tb, 42, 8); g.fill();
    g.strokeStyle = kl; g.lineWidth = 3; rond(g, -tb / 2, -21, tb, 42, 8); g.stroke();
    g.fillStyle = kl; g.fillText(tekst, 0, 1);
    g.restore();
  }

  // ---- jij in beweging (B2, 19 december). Rust: tegenover de koper, gewicht op beide benen, één hand los. Toeslaan: even
  // terug, dan schiet je hand naar voren (een handslag). Raak: de hand gaat dicht en trekt terug, een korte knik; de koper geeft
  // je de hand. Mis: handen open, kin omlaag; de koper draait zich om. Klaar: rechtop. Jij kijkt naar rechts (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { sla: 240, raak: 360, mis: 440 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const STA = { l: V(6, 6, 0), r: V(-8, 6, -2), al: A(10, 40, 'los'), ar: A(-6, 18, 'vuist'), buig: 3, kop: 0, draai: 2 };
    const HAND = { l: V(20, 16, 2), r: V(-16, 10, -6), al: A(72, 14, 'grijp'), ar: A(-14, 24, 'vuist'), buig: 12, kop: 2, heup: 8, draai: 8 };
    const cel = { w: 0.6, h: 1.03, ax: 0.58 };
    Pb.beweging('deal-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: STA }] });
    Pb.beweging('deal-sla', { kant: 'zij', n: 3, duur: DUUR.sla, cel, sleutels: [
      { t: 0, h: m(STA, { al: A(-4, 54, 'los'), buig: 1, draai: -2 }) }, { t: 1, h: HAND, in: (u) => w.OW.Man.tijd.doorloop(u, 0.06) }] });
    Pb.beweging('deal-raak', { kant: 'zij', n: 3, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: m(HAND, { al: A(70, 18, 'vuist') }) }, { t: 0.4, h: m(HAND, { al: A(66, 24, 'vuist'), kop: -10 }), in: 'uitloop' },
      { t: 1, h: m(STA, { al: A(16, 70, 'vuist') }), in: veer }] });
    Pb.beweging('deal-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: HAND }, { t: 0.4, h: m(STA, { al: A(26, 96, 'los'), ar: A(20, 90, 'los'), buig: -4, kop: -8 }), in: 'uitloop' },
      { t: 1, h: m(STA, { al: A(6, 30, 'los'), kop: -14, buig: 6 }), in: 'aanUit' }] });
    Pb.beweging('deal-klaar', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: m(STA, { al: A(16, 70, 'vuist'), kop: 5, buig: -2 }) }] });
    Pb.beweging('deal-hij-hand', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [
      { t: 0, h: m(STA, { al: A(64, 20, 'vuist'), buig: 8 }) }] });
    return true;
  }
  const RIJ_NIEUW = ['deal-rust', 'deal-sla', 'deal-raak', 'deal-mis', 'deal-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, uit, leeftijd) {
    if (!BEW) return uit && !goed(uit.soort) ? 'staan:0' : 'zij:0';
    if (st.fase === 'klaar') return uit && !goed(uit.soort) ? Pb.beeldOp('deal-mis', 1e6, tk.persoon) : 'deal-klaar:0';
    if (!uit) return 'deal-rust:0';
    const gedrukt = uit.soort !== 'tijd';
    if (gedrukt && leeftijd < DUUR.sla) return Pb.beeldOp('deal-sla', leeftijd, tk.persoon);
    return Pb.beeldOp(goed(uit.soort) ? 'deal-raak' : 'deal-mis', leeftijd - (gedrukt ? DUUR.sla : 0), tk.persoon);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = kleuren();
      vorigeSleutel = ''; vorigeStrook = '';
      tk.laag('toneel', tekenToneel);
      tk.laag('kop', tekenKop);
      // de koper: dezelfde tekenaar, een andere persoon op een vast zaad; nooit jouw sleutel
      const P = w.OW.Persoon;
      let zaad = ZAAD_KOPER, spec = P.spec(P.willekeurig(zaad, { rol: 'omstander' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'omstander' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      hij = P.spritesNu(spec, { H: P.spriteMaat(LENGTE * css, 1, dpr), rijen: BEW ? ['zij', 'deal-hij-hand'] : ['zij'] });
      hij.sleutel = spec.sleutel;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const uit = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;     // uitslag van de vorige ronde
      const leeftijd = uit ? (st.fase === 'klaar' ? 1e6 : t - uit.t) : 1e6;
      let plek = null, zone = null, v = { waar: st.waar };
      if (st.fase === 'ronde') {
        plek = spel.wijzer(t);
        const ven = spel.venster(bron);
        zone = { m: st.midden, a: st.midden - ven.vroeg * spel.V, b: st.midden + ven.laat * spel.V, p: ven.precies * spel.V };
      } else if (uit) {
        const ven = spel.venster(uit.bron || bron);
        plek = uit.plek == null ? 1.04 : uit.plek;
        zone = { m: uit.midden, a: uit.midden - ven.vroeg * spel.V, b: uit.midden + ven.laat * spel.V, p: ven.precies * spel.V };
        v = { waar: uit.waar };
      }
      const vlucht = uit && goed(uit.soort) && leeftijd < 320;
      const schok = uit && leeftijd < SCHOK_MS ? Math.round(Math.sin(leeftijd / 18) * 7 * (1 - leeftijd / SCHOK_MS)) : 0;
      // alleen tekenen wat beweegt: bij een wissel (ronde, uitslag, maat) het hele doek, anders alleen de strook van de kaart
      const jij = naamJij(tk, st, uit, leeftijd);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${jij}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel === vorigeSleutel && !vlucht) {
        const ss = `${plek == null ? '' : Math.round(plek * 2000)}|${schok}`;
        if (ss === vorigeStrook) return;
        vorigeStrook = ss;
        strook(g, tk, plek, zone, v, uit, schok);
        return;
      }
      vorigeSleutel = vlucht ? '' : sleutel;
      vorigeStrook = `${plek == null ? '' : Math.round(plek * 2000)}|${schok}`;
      const ls = tk.laag('toneel').width / B;
      g.drawImage(tk.laag('toneel'), 0, 0, B, H);
      // de koper en jij
      const weg = uit && !goed(uit.soort);
      koper(g, !weg, BEW && uit && goed(uit.soort) && leeftijd > DUUR.sla * 0.6 && leeftijd < DUUR.sla + DUUR.raak);
      if (tk.persoon) tk.persoon.teken(g, jij, JIJ_X, VLOER, LENGTE, BEW ? { spiegel: true } : undefined);
      if (uit && goed(uit.soort)) {
        const f = Math.min(1, leeftijd / 300), e = 1 - (1 - f) * (1 - f);
        geldbundel(g, Math.round(HIJ_X - 40 + (JIJ_X + 6 - HIJ_X + 40) * e), Math.round(VLOER - 92 - Math.sin(f * Math.PI) * 40));
      }
      if (uit) stempel(g, uit);
      // wat de koper koopt (staat stil tijdens de ronde)
      const W = L.WAREN[v.waar] || L.WAREN[0];
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = K.tekst2; g.font = `500 13px ${K.fTekst}`;
      g.fillText(W.wat, B / 2, KAART.y + 22);
      strook(g, tk, plek, zone, v, uit, schok);
      g.drawImage(tk.laag('kop'), 0, 0, B * ls, KOP * ls, 0, 0, B, KOP);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Deal ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('deal', {
    titel: 'Dealen',
    uitleg: {
      tekst: 'Het bod loopt op. Sla toe als de wijzer in het groene stuk staat. Te vroeg is te goedkoop, te laat is te duur.',
      toetsen: [['Spatie, Enter of tik', 'toeslaan'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: 'deal',
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
