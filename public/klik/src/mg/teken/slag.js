/* mg/teken/slag.js (M2-MG groep 5): het beeld van de slag en het duel van de families (logica in gedeeld/mg/slag.js).
 *
 * Een plein bij nacht tussen grachtenpanden, natte klinkers, en midden op het plein een paal met een grote seinlamp. Links
 * jouw familie met jou vooraan, rechts de andere familie met hun voorman vooraan, elk met een vaantje in hun kleur. Per
 * ronde brandt de lamp rood; springt hij op groen, druk dan zo snel je kunt. Onder de lamp loopt een balk vol: zo snel is de
 * voorman van de andere kant. Na de ronde: wie sneller was, met de tijden ("Jij 231 ms, zij 290 ms"), en de stand. Het
 * duel zegt hoeveel rondes je moet winnen om de Baas te verslaan.
 *
 * Mensen alleen via Persoon: jij uit de sprites van het raamwerk, de anderen uit Persoon.spritesNu in voorbereid (vaste
 * personen, nooit jij). Tekenen: plein en families in lagen vooraf; per beeld alleen de lamp en de balk, alles opnieuw bij een
 * wissel.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.slag) return;
  const L = w.OW.mg.slag;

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
  const VLOER = 470;
  const LAMP = { x: 180, y: 178, r: 28 };
  const STROOK = { x: 120, y: 120, b: 120, h: 150 };     // lamp en balk: het enige wat per beeld verandert
  const JIJ = { x: 116, h: 180 }, HIJ = { x: 244, h: 180 };
  const ACHTER = [[34, 132], [74, 136]];                  // jouw familie achter je (verder weg): x, lengte
  const TEGEN = [[326, 132], [286, 136]];
  const ACHTER_Y = VLOER - 26;
  const ZADEN = [5101, 5203, 5307, 5409, 5511];
  const SLAG = '#0A0F13';
  const ONS = '#E9B949', ZIJ = '#C8504A';

  let K = null, mensen = [], vorigeSleutel = '', vorigeStrook = '', vorigeVuist = '';

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // De twee voormannen staan in de dekking tegenover elkaar (de man kijkt opzij naar links: jij gespiegeld, hij niet) en
  // veren licht op de voorvoeten (sl-dek, lus). Na elke ronde slaat de snelste: sl-stoot, een rechte uit de heup met het
  // gewicht erachter (even indraaien, de achterste voet zet af, terug in de dekking); de ander incasseert (sl-incasseer:
  // hoofd terug, een halve stap achteruit, en terug in de dekking), of ontwijkt als hij maar net te laat was (sl-ontwijk:
  // door de knieën en onder de stoot door). Jij begint in het beeld van het oordeel (l.t); de klap komt een fractie later.
  const RIJEN_SL = ['staan', 'sl-dek', 'sl-stoot', 'sl-ontwijk', 'sl-incasseer'];
  const SL = { 'sl-dek': [4, 820, true], 'sl-stoot': [6, 420], 'sl-ontwijk': [5, 420], 'sl-incasseer': [6, 560] };
  const KLAP = 150;                                       // zo lang na het begin van de stoot komt hij aan
  let bewegingKlaar = false;
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    const DEK = { l: been(20, 30, 0), r: been(-20, 26, -14), al: arm(66, 128, 'vuist'), ar: arm(42, 138, 'vuist'), buig: 10, kop: 10, draai: 4 };
    const VEER = Object.assign({}, DEK, { l: been(22, 38, 0), r: been(-20, 34, -16), buig: 12 });
    const reg = (naam, sleutels, cel) => P.beweging(naam, { kant: 'zij', n: SL[naam][0], duur: SL[naam][1], lus: !!SL[naam][2], sleutels, cel: cel || { w: 0.84, h: 1.04, ax: 0.58 } });
    reg('sl-dek', [{ t: 0, h: DEK }, { t: 0.5, h: VEER, in: 'zacht' }, { t: 1, h: DEK, in: 'zacht' }]);
    reg('sl-stoot', [
      { t: 0, h: DEK },
      { t: 0.16, h: Object.assign({}, VEER, { draai: -8, bdraai: -4, ar: arm(30, 140, 'vuist'), buig: 8 }), in: 'uitloop' },
      { t: 0.36, h: { l: been(38, 32, 0), r: been(-34, 8, -34), al: arm(50, 130, 'vuist'), ar: arm(94, 2, 'vuist'), buig: 18, kop: 8, draai: 16, bdraai: 8 }, in: 'aanzet' },
      { t: 0.5, h: { l: been(38, 34, 0), r: been(-34, 10, -32), al: arm(52, 130, 'vuist'), ar: arm(92, 4, 'vuist'), buig: 19, kop: 8, draai: 16, bdraai: 8 }, in: 'lineair' },
      { t: 1, h: DEK, in: 'uitloop' }
    ], { w: 1.0, h: 1.04, ax: 0.62 });
    reg('sl-ontwijk', [
      { t: 0, h: DEK },
      { t: 0.35, h: { l: been(44, 78, 0), r: been(-12, 66, -24), al: arm(70, 134, 'vuist'), ar: arm(48, 140, 'vuist'), buig: 34, kop: 24, draai: -6 }, in: 'aanzet' },
      { t: 0.55, h: { l: been(44, 80, 0), r: been(-12, 68, -24), al: arm(70, 134, 'vuist'), ar: arm(48, 140, 'vuist'), buig: 34, kop: 24, draai: -6 }, in: 'lineair' },
      { t: 1, h: DEK, in: 'uitloop' }
    ]);
    reg('sl-incasseer', [
      { t: 0, h: DEK },
      { t: 0.2, h: { l: been(6, 14, 0), r: been(-28, 30, -10), al: arm(30, 70, 'los'), ar: arm(16, 80, 'los'), buig: -16, kop: -22, draai: -8 }, in: 'aanzet' },
      { t: 0.5, h: { l: been(4, 24, 0), r: been(-24, 40, -12), al: arm(40, 100, 'vuist'), ar: arm(30, 110, 'vuist'), buig: -4, kop: -8 }, in: 'uitloop' },
      { t: 1, h: DEK, in: 'aanUit' }
    ]);
    bewegingKlaar = true;
  }
  const sl = (rij, ms) => {
    const [n, duur, lus] = SL[rij];
    const p = lus ? ((ms / duur) % 1 + 1) % 1 : Math.max(0, Math.min(1, ms / duur));
    return rij + ':' + Math.min(n - 1, Math.floor(p * (lus ? n : n - 0.001)));
  };
  // wat beide voormannen nu doen: {jij, hij, jx, hx} (beeldnamen en een stap naar voren)
  function gevecht(st, t) {
    const l = st.laatste;
    const uit = l && l.soort !== 'wacht' && st.fase !== 'rood' && st.fase !== 'groen' ? l : null;
    const dek = sl('sl-dek', t), dekHij = sl('sl-dek', t + 300);
    if (!uit) return { jij: dek, hij: dekHij, jx: 0, hx: 0 };
    const na = t - uit.t, wij = goed(uit.soort);
    const stap = (ms) => (ms < 0 ? 0 : ms < 160 ? Math.sin(ms / 160 * Math.PI / 2) * 14 : ms < 420 ? 14 * (1 - (ms - 160) / 260) : 0);
    if (wij) return { jij: na < SL['sl-stoot'][1] ? sl('sl-stoot', na) : dek, hij: na >= KLAP && na - KLAP < SL['sl-incasseer'][1] ? sl('sl-incasseer', na - KLAP) : dekHij, jx: stap(na), hx: 0 };
    // net te laat: je duikt onder zijn stoot door; anders vang je hem
    const ontwijk = uit.soort === 'laat' && uit.reactie - uit.zij < 60;
    const rij = ontwijk ? 'sl-ontwijk' : 'sl-incasseer';
    return { hij: na < SL['sl-stoot'][1] ? sl('sl-stoot', na) : dekHij, jij: na >= (ontwijk ? 40 : KLAP) && na - (ontwijk ? 40 : KLAP) < SL[rij][1] ? sl(rij, na - (ontwijk ? 40 : KLAP)) : dek, jx: 0, hx: stap(na) };
  }
  const SPIEGEL = { spiegel: true };

  function rr(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath();
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn, font) {
    g.font = `${gewicht || 600} ${maat}px ${font || K.fTekst}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }
  function sprite(g, sp, x, h, spiegel, alfa, voet, naam) {
    const b = (naam && sp.beelden[naam]) || sp.beelden['zij:0'], s = h / sp.H;
    g.save();
    if (alfa != null) g.globalAlpha = alfa;
    if (spiegel) { g.translate(x * 2, 0); g.scale(-1, 1); }
    g.drawImage(sp.doek, b.x, b.y, b.w, b.h, x - b.ax * s, (voet || VLOER) - b.ay * s, b.w * s, b.h * s);
    g.restore();
  }

  // ---------------------------------------------------------------- lagen vooraf
  function tekenPlein(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    g.save(); g.beginPath(); g.rect(0, KOP, B, VLOER + 40 - KOP); g.clip();
    D.lucht(g, B, 330, { zaad: 33, sterren: 40, maan: { x: 62, y: KOP + 40, r: 10 } });
    D.skyline(g, B, { basis: 250, hoog: 70, zaad: 12 });
    D.gevels(g, -10, B + 10, 372, { zaad: 61, hoog: 160, licht: 0.6 });
    D.straat(g, 370, B, VLOER + 40 - 370, { zaad: 4 });
    D.spiegel(g, 372, 60, { sterkte: 0.35, golf: 1.2, b: B, zaad: 3 });
    D.lantaarn(g, 18, 380, { hoog: 96 });
    D.lantaarn(g, 342, 380, { hoog: 96 });
    D.mist(g, 330, B, 60, 0.16);
    // de paal van de seinlamp
    g.fillStyle = '#1A2420'; g.fillRect(LAMP.x - 4, LAMP.y + 30, 8, VLOER - LAMP.y - 30);
    g.fillStyle = '#3A4A44'; g.fillRect(LAMP.x - 4, LAMP.y + 30, 2, VLOER - LAMP.y - 30);
    g.fillStyle = '#1A2420'; g.fillRect(LAMP.x - 12, VLOER - 8, 24, 8);
    D.schaduw(g, LAMP.x, VLOER, 30, 4, 0.5);
    // kast om de lamp
    g.fillStyle = SLAG; rr(g, LAMP.x - 38, LAMP.y - 38, 76, 76, 14); g.fill();
    g.fillStyle = '#222C30'; rr(g, LAMP.x - 36, LAMP.y - 36, 72, 72, 12); g.fill();
    g.fillStyle = '#2E3A40'; rr(g, LAMP.x - 36, LAMP.y - 36, 72, 6, 3); g.fill();
    // vaantjes van de families
    for (const [x, kl, sp] of [[14, ONS, false], [346, ZIJ, true]]) {
      g.fillStyle = '#2A2A2A'; g.fillRect(x - 1, VLOER - 210, 3, 210);
      g.fillStyle = kl; g.beginPath();
      if (sp) { g.moveTo(x, VLOER - 208); g.lineTo(x - 40, VLOER - 196); g.lineTo(x, VLOER - 182); }
      else { g.moveTo(x + 2, VLOER - 208); g.lineTo(x + 42, VLOER - 196); g.lineTo(x + 2, VLOER - 182); }
      g.closePath(); g.fill();
    }
    D.vignet(g, B, VLOER + 60, 0.45);
    g.restore();
    g.fillStyle = K.lijnSterk; g.fillRect(0, VLOER + 40, B, 1);
  }
  function tekenFamilies(g) {
    // de mensen achteraan, iets donkerder (verder weg en buiten het licht)
    ACHTER.forEach(([x, h], i) => sprite(g, mensen[i], x, h, false, null, ACHTER_Y));
    TEGEN.forEach(([x, h], i) => sprite(g, mensen[2 + i], x, h, true, null, ACHTER_Y));
    g.save(); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(8,12,18,0.38)'; g.fillRect(0, KOP, B, VLOER - KOP + 10);
    g.restore();
  }
  function tekenKop(g, duel) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    tekst(g, 'Druk zodra de lamp groen wordt', B / 2, 47, 16, K.tekst, 700, 'center', K.fKop);
    g.fillStyle = K.bgDiep; g.fillRect(0, VLOER + 41, B, H - VLOER - 41);
    tekst(g, 'Jij', 70, VLOER + 66, 13, ONS, 700);
    tekst(g, duel ? 'Baas' : 'Zij', 290, VLOER + 66, 13, ZIJ, 700);
    tekst(g, 'Spatie, Enter of tik', B / 2, 630, 12, K.tekst2, 400);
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

  function strook(g, tk, st, t, alleen) {
    const ls = tk.laag('plein').width / B;
    if (alleen) plak(g, tk.laag('plein'), ls, STROOK.x, STROOK.y, STROOK.b, STROOK.h, STROOK.x, STROOK.y);
    const lp = tk.spel.lamp(t);
    const kl = lp.fase === 'groen' ? '#5BE38A' : lp.fase === 'rood' ? '#E8483E' : '#3A2A28';
    // de gloed komt uit een laag (vooraf getekend), hier alleen geplakt
    if (lp.fase !== 'uit') {
      const gl = tk.laag(lp.fase === 'groen' ? 'gloedGroen' : 'gloedRood');
      plak(g, gl, ls, STROOK.x, STROOK.y, STROOK.b, STROOK.h, STROOK.x, STROOK.y);
    }
    g.fillStyle = '#111'; g.beginPath(); g.arc(LAMP.x, LAMP.y, LAMP.r + 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = kl; g.beginPath(); g.arc(LAMP.x, LAMP.y, LAMP.r, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(LAMP.x - 9, LAMP.y - 9, 8, 0, Math.PI * 2); g.fill();
    if (lp.fase === 'groen') tekst(g, 'Nu', LAMP.x, LAMP.y + 1, 18, '#0A2414', 800, 'center', K.fKop);
    // de balk van de tegenpartij: zo snel is hun voorman
    const bx = LAMP.x - 50, by = LAMP.y + 52, bb = 100;
    g.fillStyle = SLAG; g.fillRect(bx - 2, by - 2, bb + 4, 10);
    g.fillStyle = K.vlak3; g.fillRect(bx, by, bb, 6);
    if (lp.fase === 'groen') { g.fillStyle = ZIJ; g.fillRect(bx, by, Math.round(bb * lp.deel), 6); }
  }

  // de twee voormannen (ook los opnieuw, in hun strook, zolang ze bewegen)
  const VM = { x: 40, y: VLOER - JIJ.h - 30, b: 290, h: JIJ.h + 44 };
  function voormannen(g, tk, st, t) {
    const v = gevecht(st, t);
    sprite(g, mensen[4], HIJ.x - v.hx, HIJ.h, false, null, null, st.fase === 'klaar' ? 'sl-dek:0' : v.hij);
    if (tk.persoon) tk.persoon.teken(g, st.fase === 'klaar' ? 'staan:0' : v.jij, JIJ.x + v.jx, VLOER, JIJ.h, SPIEGEL);
    return v;
  }
  function vmStrook(g, tk, st, t) {
    const ls = tk.laag('plein').width / B;
    g.save(); g.beginPath(); g.rect(VM.x, VM.y, VM.b, VM.h); g.clip();
    plak(g, tk.laag('plein'), ls, VM.x, VM.y, VM.b, VM.h, VM.x, VM.y);
    plak(g, tk.laag('families'), ls, VM.x, VM.y, VM.b, VM.h, VM.x, VM.y);
    voormannen(g, tk, st, t);
    const l = st.laatste, uit = l && l.soort !== 'wacht' && st.fase !== 'rood' && st.fase !== 'groen' ? l : null;
    if (uit) driehoek(g, goed(uit.soort));
    plak(g, tk.laag(st.duel ? 'kopDuel' : 'kop'), ls, VM.x, VM.y, VM.b, VM.h, VM.x, VM.y);
    g.restore();
    strook(g, tk, st, t, true);
  }
  function driehoek(g, wij) {
    const kx = wij ? JIJ.x + 10 : HIJ.x - 10;
    g.fillStyle = wij ? K.geld : ZIJ;
    g.beginPath(); g.moveTo(kx - 10, VLOER - JIJ.h - 26); g.lineTo(kx + 10, VLOER - JIJ.h - 26); g.lineTo(kx, VLOER - JIJ.h - 12); g.closePath(); g.fill();
  }
  function scene(g, tk, st, t) {
    const ls = tk.laag('plein').width / B;
    heel(g, tk.laag('plein'));
    heel(g, tk.laag('families'));
    const l = st.laatste;
    const uit = l && l.soort !== 'wacht' && st.fase !== 'rood' && st.fase !== 'groen' ? l : null;
    // de voormannen: jij links, hij rechts, in de dekking; de snelste slaat (zie gevecht)
    const wij = uit && goed(uit.soort);
    voormannen(g, tk, st, t);
    if (uit) driehoek(g, wij);
    strook(g, tk, st, t, false);
    plak(g, tk.laag(st.duel ? 'kopDuel' : 'kop'), ls, 0, 0, B, H, 0, 0);
    pips(g, st);
    // stand
    tekst(g, String(st.gewonnen), 70, VLOER + 96, 34, ONS, 800, 'center', K.fKop);
    tekst(g, String(st.verloren), 290, VLOER + 96, 34, ZIJ, 800, 'center', K.fKop);
    let zin = st.duel ? `Haal meer dan ${st.teVerslaan} van de ${st.rondes} rondes` : 'Vier rondes of meer is winst', kl = K.tekst2;
    if (uit) {
      if (uit.soort === 'vroeg') { zin = 'Valse start'; kl = K.gezocht; }
      else if (uit.soort === 'tijd') { zin = 'Niet gedrukt'; kl = K.gezocht; }
      else { zin = `Jij ${Math.round(uit.reactie)} ms, ${st.duel ? 'Baas' : 'zij'} ${Math.round(uit.zij)} ms`; kl = wij ? K.geld : K.gezocht; }
    }
    if (st.fase === 'klaar') {
      if (st.duel) { zin = st.duelGewonnen ? 'De stoel is van jou' : 'De Baas blijft zitten'; kl = st.duelGewonnen ? K.geld : K.gezocht; }
      else { zin = st.uitslag === 'winst' ? 'Gewonnen, 3 punten' : st.uitslag === 'gelijk' ? 'Gelijk, 1 punt' : 'Verloren, 0 punten'; kl = st.uitslag === 'verlies' ? K.gezocht : K.geld; }
    }
    tekst(g, zin, B / 2, VLOER + 136, 15, kl, 700, 'center', K.fKop);
  }

  const teken = {
    voorbereid(tk) {
      K = MG.kleuren();
      vorigeSleutel = ''; vorigeStrook = ''; vorigeVuist = '';
      const P = w.OW.Persoon;
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      mensen = ZADEN.map((z0, i) => {
        let z = z0, spec = P.spec(P.willekeurig(z, { rol: i === 4 ? 'lijfwacht' : 'omstander' }));
        while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++z, { rol: 'omstander' }));
        if (i === 4) bewegingen();
        return P.spritesNu(spec, { H: P.spriteMaat((i === 4 ? HIJ.h : 136) * css, 1, dpr), rijen: i === 4 ? ['zij', 'sl-dek', 'sl-stoot', 'sl-ontwijk', 'sl-incasseer'] : ['zij'] });
      });
      tk.laag('plein', tekenPlein);
      tk.laag('families', tekenFamilies);
      tk.laag('gloedGroen', g => MG.decor.gloed(g, LAMP.x, LAMP.y, 60, '#5BE38A', 0.55));
      tk.laag('gloedRood', g => MG.decor.gloed(g, LAMP.x, LAMP.y, 46, '#E8483E', 0.3));
      tk.laag('kop', g => tekenKop(g, false));
      tk.laag('kopDuel', g => tekenKop(g, true));
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      tk.spel = spel;
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}`;
      if (sleutel !== vorigeSleutel) { vorigeSleutel = sleutel; vorigeStrook = ''; vorigeVuist = ''; scene(g, tk, st, t); return; }
      // de voormannen alleen opnieuw als hun beeld verandert (de dekking veert, een stoot, een klap)
      if (st.fase !== 'klaar') {
        const v = gevecht(st, t), vs = `${v.jij}|${v.hij}|${Math.round(v.jx)}|${Math.round(v.hx)}`;
        if (vs !== vorigeVuist) { vorigeVuist = vs; vorigeStrook = ''; vmStrook(g, tk, st, t); return; }
      }
      const lp = spel.lamp(t);
      const ss = `${lp.fase}|${Math.round(lp.deel * 100)}`;
      if (ss !== vorigeStrook) { vorigeStrook = ss; strook(g, tk, st, t, true); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('slag', {
    titel: 'Slag',
    uitleg: {
      tekst: 'Zes rondes tegen de andere familie. Wacht tot de lamp op groen springt en druk dan sneller dan hun voorman. Te vroeg is een valse start.',
      toetsen: [['Spatie, Enter of tik', 'drukken'], ['Escape of P', 'pauze']]
    },
    // het duel speel je tegen je eigen Baas, niet tegen een andere familie
    uitlegVoor: o => (o && o.teVerslaan != null ? {
      titel: 'Duel',
      tekst: `Zes rondes tegen je eigen Baas. Wacht tot de lamp op groen springt en druk dan sneller dan de Baas. Haal je meer dan ${o.teVerslaan} rondes binnen, dan is de stoel van jou. Te vroeg is een valse start.`,
      toetsen: [['Spatie, Enter of tik', 'drukken'], ['Escape of P', 'pauze']]
    } : null),
    soort: 'reactie',
    tabel: L.tabel,
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { get rijen() { bewegingen(); return RIJEN_SL; }, hoogte: JIJ.h },
    melding: { top: '58%' }
  });
})(globalThis);
