/* casino/kaarten.js (M4-S groep 2: Blackjack, Hold'em, Videopoker, Baccarat; ontwerp 07 v2 §2.7, §2.9 tot §2.11 en §10).
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Gedeeld door de vier kaartspellen (en alleen door hen). Elke bundel casino-<kaartspel> neemt dit bestand op; het zet
 * zich één keer neer (een tweede keer laden doet niets).
 *
 *   K.kaart(id | null, maat)          één element (div.kt met één canvas): open, of dicht (null) met de eigen rug uit css.
 *                                     maat: 'm' (64 × 90), 'g' (66 × 92), 's' (56 × 78), 'b' (62 × 87); de css zet de maat.
 *   K.zet(kt, id)                     tekent de voorkant (gezicht uit de cache) en de naam voor de schermlezer
 *   K.regie(schil)                    animaties van één tafel: deel(kt, vanEl, {na, dicht}), draai(kt, id, {na}),
 *                                     weg(kt, {na}), klaar() (alles meteen naar het eind), stil() → belofte als alles staat.
 *                                     Tempo: 1× of snel (2× en 3×); minder beweging: geen beweging, alleen de stand.
 *                                     Alleen transform en opacity, met el.animate; een stille tafel heeft geen animatie.
 *   K.persoon(canvas, wie)            portret aan tafel: 'jij' (je eigen personage, Persoon.beeld) of een vaste
 *                                     computerfiguur {zaad, aan}. Tekent na het eerste beeld.
 *   K.fiche(c)                        html van een fichestapel met het bedrag (diepte en licht uit css)
 *   K.ladder(min, max)                de inzetladder binnen de grenzen (centen); K.stap(lijst, c, ±1)
 *   K.actie(schil)                    keuzes van een keuzeronde via schil.actie (kern.js) met ronde_id en de volgende stap;
 *                                     één tegelijk (een tweede tik doet niets).
 *   K.naam(id), K.rood(id), K.waarde(id), K.kleur(id)
 *   K.uitslag(el, ronde, kop)         uitslagbord op het vilt; feestklasse alleen als uit > inzet ("Inzet terug" bij gelijk)
 *   K.knop(e) / K.los()               drukbeeld bij pointerdown (is-druk), weg bij loslaten
 *
 * Kaart-id: 0..51 (waarde = id % 13: 0 = twee … 12 = aas; kleur = floor(id / 13): 0 schoppen, 1 harten, 2 ruiten,
 * 3 klaveren). Het gezicht wordt één keer per maat en dpr op een doek getekend en daarna gekopieerd.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  if (C.kaarten) return;

  const KLEUR_NAAM = ['schoppen', 'harten', 'ruiten', 'klaveren'];
  const WAARDE_NAAM = ['twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'boer', 'vrouw', 'heer', 'aas'];
  const KORT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
  const MAAT = { m: [64, 90], g: [66, 92], s: [56, 78], b: [62, 87], k: [44, 62], x: [92, 129] };
  const ROOD = '#C1121F', ZWART = '#16181D';

  const waarde = id => (id % 52) % 13;
  const kleur = id => Math.floor((id % 52) / 13);
  const rood = id => kleur(id) === 1 || kleur(id) === 2;
  const naam = id => KLEUR_NAAM[kleur(id)] + ' ' + (waarde(id) <= 8 ? KORT[waarde(id)] : WAARDE_NAAM[waarde(id)]);
  const dpr = () => Math.min(3, Math.max(1, w.devicePixelRatio || 1));

  // ---------------------------------------------------------------- kleuren als paden (geen lettertype, nooit een emoji)
  function hart(x) {
    x.moveTo(0, 0.95);
    x.bezierCurveTo(-0.35, 0.62, -1.02, 0.2, -1.0, -0.38);
    x.bezierCurveTo(-0.98, -0.82, -0.62, -1.0, -0.4, -1.0);
    x.bezierCurveTo(-0.16, -1.0, -0.03, -0.84, 0, -0.62);
    x.bezierCurveTo(0.03, -0.84, 0.16, -1.0, 0.4, -1.0);
    x.bezierCurveTo(0.62, -1.0, 0.98, -0.82, 1.0, -0.38);
    x.bezierCurveTo(1.02, 0.2, 0.35, 0.62, 0, 0.95);
  }
  function ruit(x) {
    x.moveTo(0, -1);
    x.quadraticCurveTo(0.36, -0.42, 0.78, 0);
    x.quadraticCurveTo(0.36, 0.42, 0, 1);
    x.quadraticCurveTo(-0.36, 0.42, -0.78, 0);
    x.quadraticCurveTo(-0.36, -0.42, 0, -1);
  }
  function schop(x) {
    x.moveTo(0, -1);
    x.bezierCurveTo(0.3, -0.6, 1.0, -0.25, 0.98, 0.22);
    x.bezierCurveTo(0.96, 0.58, 0.62, 0.72, 0.4, 0.7);
    x.bezierCurveTo(0.2, 0.68, 0.08, 0.58, 0.04, 0.48);
    x.quadraticCurveTo(0.1, 0.82, 0.36, 1.0);
    x.lineTo(-0.36, 1.0);
    x.quadraticCurveTo(-0.1, 0.82, -0.04, 0.48);
    x.bezierCurveTo(-0.08, 0.58, -0.2, 0.68, -0.4, 0.7);
    x.bezierCurveTo(-0.62, 0.72, -0.96, 0.58, -0.98, 0.22);
    x.bezierCurveTo(-1.0, -0.25, -0.3, -0.6, 0, -1);
  }
  function klaver(x) {
    const blad = (cx, cy, r) => { x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, Math.PI * 2); };
    blad(0, -0.5, 0.44); blad(-0.5, 0.16, 0.44); blad(0.5, 0.16, 0.44);
    x.moveTo(-0.16, 0.1); x.lineTo(0.16, 0.1); x.lineTo(0.06, 0.5);
    x.quadraticCurveTo(0.1, 0.84, 0.38, 1.0); x.lineTo(-0.38, 1.0); x.quadraticCurveTo(-0.1, 0.84, -0.06, 0.5); x.closePath();
  }
  const VORM = [schop, hart, ruit, klaver];
  // een kleur tekenen in het midden (cx, cy) met halve hoogte r; omgekeerd voor de onderste helft van de kaart
  function tekenKleur(x, k, cx, cy, r, om, kleurC) {
    x.save();
    x.translate(cx, cy);
    if (om) x.rotate(Math.PI);
    x.scale(r, r);
    x.beginPath();
    VORM[k](x);
    x.fillStyle = kleurC || (k === 1 || k === 2 ? ROOD : ZWART);
    x.fill();
    x.restore();
  }

  // ---------------------------------------------------------------- het gezicht van een kaart
  // standaard pipbeelden: [kolom (-1, 0, 1), rij (0 = boven … 1 = onder)]
  const PIPS = {
    2: [[0, 0], [0, 1]], 3: [[0, 0], [0, 0.5], [0, 1]], 4: [[-1, 0], [1, 0], [-1, 1], [1, 1]],
    5: [[-1, 0], [1, 0], [0, 0.5], [-1, 1], [1, 1]], 6: [[-1, 0], [1, 0], [-1, 0.5], [1, 0.5], [-1, 1], [1, 1]],
    7: [[-1, 0], [1, 0], [0, 0.25], [-1, 0.5], [1, 0.5], [-1, 1], [1, 1]],
    8: [[-1, 0], [1, 0], [0, 0.25], [-1, 0.5], [1, 0.5], [0, 0.75], [-1, 1], [1, 1]],
    9: [[-1, 0], [1, 0], [-1, 1 / 3], [1, 1 / 3], [0, 0.5], [-1, 2 / 3], [1, 2 / 3], [-1, 1], [1, 1]],
    10: [[-1, 0], [1, 0], [0, 1 / 6], [-1, 1 / 3], [1, 1 / 3], [-1, 2 / 3], [1, 2 / 3], [0, 5 / 6], [-1, 1], [1, 1]]
  };
  const KOP = () => (getComputedStyle(document.documentElement).getPropertyValue('--f-kop').trim() || '"Big Shoulders Display", Impact, sans-serif');
  let kopFont = null;

  function rondeRechthoek(x, a, b, c, d, r) {
    x.beginPath();
    x.moveTo(a + r, b); x.arcTo(a + c, b, a + c, b + d, r); x.arcTo(a + c, b + d, a, b + d, r);
    x.arcTo(a, b + d, a, b, r); x.arcTo(a, b, a + c, b, r); x.closePath();
  }

  // kroon, diadeem en pluim boven de letter van de plaatjes
  function versiering(x, v, cx, cy, s, kc) {
    x.save();
    x.translate(cx, cy);
    x.scale(s, s);
    x.lineJoin = 'round';
    x.beginPath();
    if (v === 11) {          // heer: kroon met vijf punten
      x.moveTo(-1, 0.5); x.lineTo(-1, -0.35); x.lineTo(-0.55, 0.05); x.lineTo(-0.28, -0.6); x.lineTo(0, -0.05);
      x.lineTo(0.28, -0.6); x.lineTo(0.55, 0.05); x.lineTo(1, -0.35); x.lineTo(1, 0.5); x.closePath();
    } else if (v === 10) {   // vrouw: diadeem
      x.moveTo(-1, 0.5); x.quadraticCurveTo(-0.9, -0.1, -0.5, -0.15); x.quadraticCurveTo(0, -0.75, 0.5, -0.15);
      x.quadraticCurveTo(0.9, -0.1, 1, 0.5); x.closePath();
    } else {                 // boer: baret met veer
      x.moveTo(-1, 0.5); x.quadraticCurveTo(-1, -0.3, 0, -0.35); x.quadraticCurveTo(0.9, -0.35, 1, 0.5); x.closePath();
    }
    const g = x.createLinearGradient(0, -0.7, 0, 0.5);
    g.addColorStop(0, '#F8DC8C'); g.addColorStop(1, '#B9841F');
    x.fillStyle = g; x.fill();
    x.lineWidth = 0.09; x.strokeStyle = '#6B4A0E'; x.stroke();
    // juwelen
    x.fillStyle = kc;
    if (v === 11) for (const p of [-0.55, 0, 0.55]) { x.beginPath(); x.arc(p, 0.25, 0.12, 0, Math.PI * 2); x.fill(); }
    else if (v === 10) { x.beginPath(); x.arc(0, 0.12, 0.16, 0, Math.PI * 2); x.fill(); }
    else { x.beginPath(); x.moveTo(0.3, -0.3); x.quadraticCurveTo(1.15, -1.05, 1.3, -0.45); x.quadraticCurveTo(0.9, -0.5, 0.45, -0.2); x.fill(); }
    x.restore();
  }

  function tekenGezicht(id, B, H, d) {
    const doek = document.createElement('canvas');
    doek.width = Math.round(B * d); doek.height = Math.round(H * d);
    const x = doek.getContext('2d');
    x.scale(d, d);
    const k = kleur(id), v = waarde(id), kc = rood(id) ? ROOD : ZWART, r = B * 0.09;
    // papier: warm wit, licht van linksboven, een dunne rand
    rondeRechthoek(x, 0.5, 0.5, B - 1, H - 1, r);
    const papier = x.createLinearGradient(0, 0, B * 0.6, H);
    papier.addColorStop(0, '#FFFEFA'); papier.addColorStop(1, '#EFE7D6');
    x.fillStyle = papier; x.fill();
    x.lineWidth = 1; x.strokeStyle = '#BFB29A'; x.stroke();
    // index linksboven en (omgekeerd) rechtsonder: groot, voor de telefoon
    const font = kopFont || (kopFont = KOP());
    const ih = H * 0.26, tekst = KORT[v];
    const index = (om) => {
      x.save();
      if (om) { x.translate(B, H); x.rotate(Math.PI); }
      x.fillStyle = kc;
      x.font = `700 ${Math.round(ih * (tekst === '10' ? 0.84 : 1))}px ${font}`;
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      const ix = B * 0.17;
      x.fillText(tekst, ix + (tekst === '10' ? 1 : 0), H * 0.255);
      tekenKleur(x, k, ix, H * 0.355, H * 0.075, false, kc);
      x.restore();
    };
    index(false);
    index(true);
    // midden
    const binnen = { a: B * 0.31, b: H * 0.15, c: B * 0.69, d: H * 0.85 };
    if (v <= 8) {
      const n = v + 2, pr = Math.min(B * 0.105, H * (n >= 9 ? 0.068 : 0.078));
      const xs = { '-1': binnen.a + pr * 0.2, 0: B / 2, 1: binnen.c - pr * 0.2 };
      const y0 = binnen.b + pr, y1 = binnen.d - pr;
      for (const [kol, rij] of PIPS[n]) tekenKleur(x, k, xs[kol], y0 + (y1 - y0) * rij, pr, rij > 0.5, kc);
    } else if (v === 12) {
      // aas: één grote kleur in een gouden ring
      x.beginPath(); x.arc(B / 2, H / 2, B * 0.25, 0, Math.PI * 2);
      x.lineWidth = 1.4; x.strokeStyle = '#C9A24A'; x.stroke();
      tekenKleur(x, k, B / 2, H / 2, B * (k === 0 ? 0.19 : 0.17), false, kc);
    } else {
      // plaatje: kader met een tint van de kleur, versiering, grote letter en een kleine kleur
      const kx = B * 0.27, ky = H * 0.17, kb = B * 0.46, kh = H * 0.66;
      rondeRechthoek(x, kx, ky, kb, kh, B * 0.05);
      const tint = x.createLinearGradient(0, ky, 0, ky + kh);
      tint.addColorStop(0, rood(id) ? '#FBE3DF' : '#E3E6EE'); tint.addColorStop(1, rood(id) ? '#F3C8C1' : '#C9CEDA');
      x.fillStyle = tint; x.fill();
      x.lineWidth = 1.2; x.strokeStyle = '#C9A24A'; x.stroke();
      versiering(x, v, B / 2, ky + kh * 0.2, kb * 0.3, kc);
      x.fillStyle = kc;
      x.font = `700 ${Math.round(kh * 0.4)}px ${font}`;
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillText(KORT[v], B / 2, ky + kh * 0.72);
      tekenKleur(x, k, B / 2, ky + kh * 0.86, kh * 0.075, false, kc);
    }
    return doek;
  }

  const gezichten = new Map();
  function gezicht(id, B, H, d) {
    const sl = id + '|' + B + '|' + H + '|' + d;
    let g = gezichten.get(sl);
    if (!g) {
      g = tekenGezicht(id, B, H, d);
      gezichten.set(sl, g);
      if (gezichten.size > 160) gezichten.delete(gezichten.keys().next().value);
    }
    return g;
  }
  // het lettertype kan nog onderweg zijn: daarna alles wat open ligt opnieuw tekenen
  if (document.fonts && document.fonts.load) {
    document.fonts.load('900 20px "Big Shoulders Display"').then(() => {
      if (!gezichten.size) return;
      gezichten.clear(); kopFont = null;
      for (const kt of document.querySelectorAll('.kt[data-id]')) zet(kt, +kt.getAttribute('data-id'));
    }).catch(() => {});
  }

  // ---------------------------------------------------------------- een kaart in de DOM
  // op de computer liggen de kaarten groter op tafel
  const GROOT = { m: 'x', g: 'x', b: 'x', s: 'm', k: 's', x: 'x' };
  function kaart(id, m) {
    const kt = document.createElement('div');
    const breed = w.matchMedia && w.matchMedia('(min-width: 1024px)').matches;
    kt.className = 'kt kt--' + (breed ? GROOT[m || 'm'] : (m || 'm'));
    kt.setAttribute('role', 'img');
    const c = document.createElement('canvas');
    c.className = 'kt__v';
    kt.append(c);
    if (id == null) dicht(kt); else zet(kt, id);
    return kt;
  }
  function dicht(kt) {
    kt.classList.add('is-dicht');
    kt.removeAttribute('data-id');
    kt.setAttribute('aria-label', 'dichte kaart');
  }
  function zet(kt, id) { merk(kt, id); verf(kt, id); }
  // merk: naam en stand (open); verf: het gezicht op het doek
  function merk(kt, id) {
    kt.setAttribute('data-id', String(id % 52));
    kt.setAttribute('aria-label', naam(id));
    kt.classList.remove('is-dicht');
  }
  function verf(kt, id) {
    if (kt.getAttribute('data-id') !== String(id % 52)) return;     // intussen een andere kaart geworden
    const [B, H] = MAAT[(kt.className.match(/kt--(\w)/) || [0, 'm'])[1]];
    const d = dpr();
    const c = kt.firstChild;
    const g = gezicht(id, B, H, d);
    if (c.width !== g.width || c.height !== g.height) { c.width = g.width; c.height = g.height; }
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(g, 0, 0);
  }

  // ---------------------------------------------------------------- animaties van één tafel
  function regie(schil) {
    const lopend = new Set();
    const snel = () => (schil.snelheid() >= 2 ? 0.5 : 1);
    const geen = () => schil.minderBeweging() || document.hidden;
    function houd(a) {
      lopend.add(a);
      a.finished.catch(() => {}).then(() => lopend.delete(a));
      return a;
    }
    const PERS = 'perspective(700px) ';
    // geluid: elke kaart die gedeeld wordt een papiertje (kaart), elke kaart die opengaat een knipje (omdraai), op het
    // moment dat het in beeld gebeurt; geluid.js houdt het binnen de perken als er veel tegelijk gaan
    let nKaart = 0;
    const klank = (naam, msVanaf) => { if (schil.geluid && schil.geluid.op) schil.geluid.op(naam, w.performance.now() + Math.max(0, msVanaf || 0), { n: nKaart++ }); };
    // deel: de kaart vliegt van vanEl naar zijn plek (en draait onderweg een beetje)
    function deel(kt, vanEl, o) {
      o = o || {};
      if (o.dicht) dicht(kt);
      const ry = kt.classList.contains('is-dicht') ? 180 : 0;
      if (geen() || !vanEl) { klank('kaart', 0); return null; }
      const a = kt.getBoundingClientRect(), b = vanEl.getBoundingClientRect();
      const dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      const draai = o.draai != null ? o.draai : -14;
      const eindDraai = o.rot || 0;
      const t = snel();
      klank('kaart', (o.na || 0) * t);
      return houd(kt.animate([
        { transform: `translate(${dx}px, ${dy}px) ${PERS}rotateY(180deg) rotate(${draai}deg) scale(.86)`, opacity: 0, offset: 0 },
        { opacity: 1, offset: 0.1 },
        { transform: `translate(0px, 0px) ${PERS}rotateY(${ry}deg) rotate(${eindDraai}deg) scale(1)`, opacity: 1 }
      ], { duration: (o.duur || 260) * t, delay: (o.na || 0) * t, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' }));
    }
    // draai: de dichte kaart gaat open. Het gezicht wordt pas getekend als de kaart op zijn kant staat (helft van de draai):
    // zo valt het tekenen van vijf gezichten niet in één beeld maar in het beeld waarin elke kaart aan de beurt is.
    function draai(kt, id, o) {
      o = o || {};
      if (geen()) { zet(kt, id); klank('omdraai', 0); return null; }
      merk(kt, id);
      const t = snel(), duur = (o.duur || 250) * t, gen = generatie;
      klank('omdraai', ((o.na || 0) + (o.duur || 250) * 0.4) * t);
      const a1 = houd(kt.animate([
        { transform: PERS + 'rotateY(180deg) scale(1)' },
        { transform: PERS + 'rotateY(90deg) scale(1.08)' }
      ], { duration: duur / 2, delay: (o.na || 0) * t, easing: 'ease-in', fill: 'both' }));
      a1.finished.catch(() => {}).then(() => {
        verf(kt, id);
        if (gen === generatie && kt.isConnected) {
          houd(kt.animate([{ transform: PERS + 'rotateY(90deg) scale(1.08)' }, { transform: PERS + 'rotateY(0deg) scale(1)' }], { duration: duur / 2, easing: 'ease-out' }));
        }
        a1.cancel();
      });
      return a1;
    }
    // weg: kaarten schuiven naar de afleg (rechtsboven) en verdwijnen
    function weg(kt, o) {
      o = o || {};
      if (geen()) { kt.remove(); return null; }
      const t = snel();
      const ry = kt.classList.contains('is-dicht') ? 180 : 0;
      const a = houd(kt.animate([
        { transform: `translate(0px, 0px) ${PERS}rotateY(${ry}deg) rotate(0deg) scale(1)`, opacity: 1 },
        { transform: `translate(${o.dx || 140}px, ${o.dy || -240}px) ${PERS}rotateY(${ry}deg) rotate(24deg) scale(.8)`, opacity: 0 }],
      { duration: 230 * t, delay: (o.na || 0) * t, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }));
      a.finished.catch(() => {}).then(() => kt.remove());
      return a;
    }
    // veeg: alle kaarten van de vorige hand gaan los van hun plek (absoluut op de tafel) en vliegen weg; de nieuwe hand
    // kan meteen opgebouwd worden
    function veeg(tafel, kts) {
      if (!kts.length) return;
      if (geen()) { for (const kt of kts) kt.remove(); return; }
      const tr = tafel.getBoundingClientRect();
      const plek = kts.map(kt => kt.getBoundingClientRect());
      kts.forEach((kt, i) => {
        kt.style.cssText = `position:absolute;left:${plek[i].left - tr.left}px;top:${plek[i].top - tr.top}px;margin:0;z-index:4`;
        tafel.append(kt);
        weg(kt, { na: i * 14, dx: tr.right - plek[i].right + 40, dy: -(plek[i].top - tr.top) - 80 });
      });
    }
    // iets kleins laten oplichten of opkomen (uitslagbord, fiches)
    function op(el, o) {
      o = o || {};
      if (geen()) return null;
      const t = snel();
      return houd(el.animate([{ transform: `translateY(${o.dy == null ? 10 : o.dy}px) scale(${o.s || 0.96})`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: (o.duur || 220) * t, delay: (o.na || 0) * t, easing: 'cubic-bezier(.2,.8,.3,1.2)', fill: 'backwards' }));
    }
    let generatie = 0;
    function klaar() { generatie++; for (const a of Array.from(lopend)) { try { a.finish(); } catch (e) { a.cancel(); } } }
    function stil() { return Promise.all(Array.from(lopend).map(a => a.finished.catch(() => {}))).then(() => (lopend.size ? stil() : undefined)); }
    return { deel, draai, weg, veeg, op, klaar, stil, loopt: () => lopend.size > 0, snel, geen, tijd: ms => (geen() ? 0 : ms * snel()) };
  }

  // ---------------------------------------------------------------- portretten aan tafel
  const PERSONEN = new Map();
  function persoonSpec(wie) {
    const P = OW.Persoon;
    if (!P || !P.spec) return null;
    if (wie === 'jij') {
      const ch = w.S && w.S.profiel && w.S.profiel.char && typeof w.S.profiel.char === 'object' && Object.keys(w.S.profiel.char).length ? w.S.profiel.char : null;
      return P.spec(ch || P.VOORBEELDEN[0]);
    }
    let s = PERSONEN.get(wie.zaad);
    if (!s) { s = P.spec(P.willekeurig(wie.zaad, { rol: 'omstander' })); PERSONEN.set(wie.zaad, s); }
    return s;
  }
  function persoon(canvas, wie, o) {
    o = o || {};
    const maat = o.maat || 72;
    const d = Math.min(2, dpr());
    canvas.width = Math.round(maat * d); canvas.height = Math.round(maat * d);
    const doe = () => {
      if (!canvas.isConnected) return;
      let spec;
      try { spec = persoonSpec(wie); } catch (e) { spec = null; }
      if (!spec || !OW.Persoon.beeld) return;
      OW.Persoon.beeld(spec, { beeld: 'buste', maat, dpr: d, stemming: o.stemming || 'rustig', aan: wie.aan || undefined }).then(bm => {
        if (!canvas.isConnected) return;
        const x = canvas.getContext('2d');
        x.clearRect(0, 0, canvas.width, canvas.height);
        // dichter op het gezicht: hoofd en schouders vullen de cirkel
        const z = o.zoom || 1.55, S = canvas.width * z;
        x.drawImage(bm, (canvas.width - S) / 2, -canvas.height * 0.03, S, S);
        canvas.classList.add('is-klaar');
      }).catch(() => {});
    };
    // na het eerste beeld: tekenen kost op een trage telefoon tientallen ms
    w.requestAnimationFrame(() => setTimeout(doe, o.wacht || 30));
  }
  // de vaste gezichten van het casino (computerfiguren met een vast uiterlijk)
  const DEALER_AAN = { boven: 'lang', bovenKleur: 'wit', onder: 'pantalon', onderKleur: 'zwart', schoen: 'net', schoenKleur: 'zwart', jas: 'zwart', jasMat: 'bomber' };
  const FIGUREN = {
    mirella: { zaad: 2061, aan: Object.assign({}, DEALER_AAN, { jas: 'bordeaux' }), naam: 'Mirella' },
    dex: { zaad: 2838, aan: DEALER_AAN, naam: 'Dex' },
    vera: { zaad: 1802, aan: Object.assign({}, DEALER_AAN, { jas: 'marine' }), naam: 'Vera' }
  };

  // ---------------------------------------------------------------- geld en fiches
  // uitbetalingen zijn centen (Bank 0,95 tegen 1, blackjack 3 tegen 2): met centen, ronde bedragen zonder ',00'
  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'gewoon', centen: true }, o || {}));
  function kortBedrag(c) {
    const e = Math.floor(c / 100);
    if (e >= 1e6) return (e / 1e6).toLocaleString('nl-NL') + 'M';
    if (e >= 1e4) return (e / 1e3).toLocaleString('nl-NL') + 'K';
    return e.toLocaleString('nl-NL');
  }
  // kleur van een fiche uit het bedrag: 1 wit, 2-5 rood, 10-20 blauw, 25-50 groen, 100-200 zwart, 250+ paars
  function ficheKleur(c) {
    const e = c / 100;
    if (e < 2) return 0; if (e < 10) return 1; if (e < 25) return 2; if (e < 100) return 3; if (e < 250) return 4; return 5;
  }
  function fiche(c, o) {
    o = o || {};
    const n = Math.max(1, Math.min(4, o.stapel || 1 + (c >= 1000 ? 1 : 0) + (c >= 10000 ? 1 : 0)));
    return `<span class="kfiche" data-k="${ficheKleur(c)}" data-n="${n}"><b>${kortBedrag(c)}</b></span>`;
  }
  function ladder(min, max) {
    const uit = [];
    for (const e of C.data.LADDER) { const c = e * 100; if (c >= min && c <= max) uit.push(c); if (c > max) break; }
    return uit.length ? uit : [min];
  }
  function stap(lijst, c, r) {
    let i = lijst.indexOf(c);
    if (i < 0) { i = 0; while (i < lijst.length - 1 && lijst[i] < c) i++; }
    return lijst[Math.max(0, Math.min(lijst.length - 1, i + r))];
  }
  // limieten van deze speler, of uit rang en lidmaatschap zolang /api/casino/speler nog onderweg is
  function limieten(schil) {
    let l = schil.limieten();
    if (!l) {
      try {
        const x = (w.T && w.T.tegoed && w.T.tegoed.xp) || 0;
        const r = OW.regels.rangen.stand(x).rang;
        l = C.data.limieten(Math.max(r, 2), OW.regels.lid.tier((w.T && w.T.tier) || 0));
      } catch (e) { l = { minInzet: 100, maxInzet: { blackjack: 5000, bijzet: 500, holdem: 2000, videopoker: 2000, baccarat: 5000, baccaratGelijk: 500 } }; }
    }
    return l;
  }

  // ---------------------------------------------------------------- keuzes naar de server
  // keuzes gaan via schil.actie (casino/kern.js: opnieuw proberen, storingsregel, saldo); hier alleen: één tegelijk en
  // de volgende stap. Geeft de Ronde (bij een fout met ronde: die ronde, de stand van de server) of null.
  function actie(schil) {
    let bezig = false;
    async function stuur(ronde, soort, arg) {
      if (bezig || !ronde || ronde.status !== 'open') return null;
      bezig = true;                                    // vóór de eerste await: een tweede tik doet niets
      const lijf = { ronde_id: ronde.ronde_id, stap: ronde.stap + 1, actie: soort };
      if (arg != null) lijf.arg = arg;
      try { return await schil.actie(lijf); } finally { bezig = false; }
    }
    return { stuur, bezig: () => bezig, stop() {} };
  }
  function neemSaldo(r) {
    const s = C.schil && C.schil.saldo;
    if (!s || !r) return;
    if (r.tegoed) { s.wit = r.tegoed.wit; s.zwart = r.tegoed.zwart; s.bekend = true; }
    if (typeof r.nog_te_zien === 'number') s.nts = r.nog_te_zien;
  }

  // ---------------------------------------------------------------- uitslag
  // soort: winst (uit > inzet), terug (0 < uit ≤ inzet) of niets. Feestklassen alleen bij winst.
  function soortVan(r) {
    if (r.uit > r.inzet) return 'winst';
    if (r.uit > 0) return 'terug';
    return 'niets';
  }
  function kopVan(r) {
    if (r.uit > r.inzet) return 'Je wint ' + geld(r.uit);
    if (r.uit === r.inzet && r.uit > 0) return 'Inzet terug';
    if (r.uit > 0) return geld(r.uit) + ' terug';
    return 'Niets terug';
  }
  function zinVan(r) {
    const netto = r.uit - r.inzet;
    return r.uit > 0 ? `Je krijgt ${geld(r.uit)} terug, netto ${netto >= 0 ? 'plus' : 'min'} ${geld(Math.abs(netto))}.` : `Je krijgt niets terug, netto min ${geld(r.inzet)}.`;
  }
  function uitslag(el, r, o) {
    o = o || {};
    const soort = soortVan(r);
    el.className = 'kuit kuit--' + soort;
    el.replaceChildren();
    const k = document.createElement('b'); k.className = 'kuit__kop'; k.textContent = o.kop || kopVan(r);
    el.append(k);
    if (o.sub) { const s = document.createElement('span'); s.className = 'kuit__sub'; s.textContent = o.sub; el.append(s); }
    el.hidden = false;
    return soort;
  }

  // ---------------------------------------------------------------- drukbeeld
  function knop(t) {
    const b = t && t.closest && t.closest('button');
    if (b && !b.disabled) b.classList.add('is-druk');
    return b;
  }
  function los() { for (const b of document.querySelectorAll('.cspel .is-druk')) b.classList.remove('is-druk'); }
  w.addEventListener('pointerup', los, { passive: true });
  w.addEventListener('pointercancel', los, { passive: true });

  C.kaarten = {
    MAAT, KORT, KLEUR_NAAM, WAARDE_NAAM, FIGUREN,
    waarde, kleur, rood, naam, kaart, zet, dicht, gezicht, regie, persoon, fiche, ficheKleur, kortBedrag, ladder, stap, limieten,
    actie, neemSaldo, uitslag, soortVan, kopVan, zinVan, knop, los, geld
  };
})(globalThis);
