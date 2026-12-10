// Invoer zonder vertraging (04 §8.2, advies 08 §3.4). Dit is de enige plek met luisteraars.
// - Knoppen met e.timeStamp; per verbruiker (kanaal 'stap' of 'beeld') gedrukt / vast / los, zodat een tik die binnen één
//   beeld neer en weer op gaat nooit verloren gaat. Acties starten bij neer (keydown, pointerdown); e.repeat telt niet.
// - Kijken (muis, vinger, wiel) wordt in de luisteraar opgeteld en één keer per beeld geleegd, na de simulatie.
// - Toetsen op e.code; geen Ctrl-combinaties. Alles los bij blur, verbergen, pauze en lock kwijt.
//   invoer.as('lopen') → {x, y, ren}   invoer.knop(naam, kanaal) → {gedrukt, vast, los, t}   invoer.neemKijk() → {dx, dy}
import { maakStick } from './stick.js';
import { leesController } from './controller.js';

const TOETSEN = {
  KeyW: 'vooruit', ArrowUp: 'vooruit', KeyS: 'achter', ArrowDown: 'achter', KeyA: 'links', ArrowLeft: 'links', KeyD: 'rechts', ArrowRight: 'rechts',
  ShiftLeft: 'rennen', KeyV: 'camera', KeyQ: 'q', KeyR: 'r', KeyE: 'actie', KeyF: 'instappen', KeyC: 'sluipen',
  Equal: 'zoomIn', NumpadAdd: 'zoomIn', Minus: 'zoomUit', NumpadSubtract: 'zoomUit', F3: 'debug', Escape: 'pauze', KeyT: 'tijd',
  KeyJ: 'telefoon', Tab: 'telefoon', KeyM: 'kaart',
};
const VOORKOMEN = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F3']);
const LOPEN = new Set(['vooruit', 'achter', 'links', 'rechts']);
const RAD = Math.PI / 180;

export function maakInvoer({ canvas, laag, lus, inst, aanraak, knoppenUI }) {
  const knoppen = new Map();     // naam → { neer, teller, losTeller, t, kanalen: Map }
  const kijk = { dx: 0, dy: 0 }, uitKijk = { dx: 0, dy: 0 };
  let zoom = 0, shift = false;
  const stick = aanraak ? maakStick(laag) : null;
  const vingers = new Map();     // pointerId → 'stick' | 'kijk' | naam van een knop
  const kijkVinger = { id: -1, x: 0, y: 0 };
  const lat = { open: [], wacht: [] };
  const uit = { x: 0, y: 0, ren: false };
  let maat = { w: innerWidth, h: innerHeight };
  const ctl = { aan: false, laatste: -1, x: 0, y: 0, kx: 0, ky: 0 };

  // capture kan mislukken (bijvoorbeeld als de muis net is vastgezet); dan gewoon zonder
  const vang = id => { try { canvas.setPointerCapture(id); } catch { /* geen capture */ } };
  const knop = naam => { let k = knoppen.get(naam); if (!k) { k = { neer: false, teller: 0, losTeller: 0, t: 0, kanalen: new Map() }; knoppen.set(naam, k); } return k; };
  function druk(naam, t, bron) {
    const k = knop(naam); if (k.neer) return;
    k.neer = true; k.teller++; k.t = t;
    if (LOPEN.has(naam)) lat.open.push({ soort: 'lopen', tEvent: t, beeldBij: lus.beeldNr, bron });
    invoer.opDruk?.(naam, t);
  }
  function laatLos(naam) { const k = knoppen.get(naam); if (!k || !k.neer) return; k.neer = false; k.losTeller++; }
  function allesLos() {
    for (const [naam, k] of knoppen) if (k.neer) laatLos(naam);
    if (stick) stick.los(); vingers.clear(); kijkVinger.id = -1; kijk.dx = kijk.dy = 0; shift = false;
  }

  // ---- toetsenbord ----
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (VOORKOMEN.has(e.code)) e.preventDefault();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shift = true;
    const naam = TOETSEN[e.code]; if (!naam || e.repeat) return;
    druk(naam, e.timeStamp, 'toets');
  });
  addEventListener('keyup', e => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shift = false;
    const naam = TOETSEN[e.code]; if (naam) laatLos(naam);
  });
  addEventListener('blur', allesLos);
  document.addEventListener('visibilitychange', () => { if (document.hidden) allesLos(); });

  // ---- muis en vinger op het canvas ----
  const kijkPx = (dx, dy, perPx, perPxY, omkeren, t) => {
    if (!dx && !dy) return;
    const s = inst.w.schaal;
    kijk.dx += dx * perPx * s * RAD; kijk.dy += dy * perPxY * s * RAD * (omkeren ? -1 : 1);
    lat.open.push({ soort: 'kijk', tEvent: t, beeldBij: lus.beeldNr, bron: 'kijk' });
  };
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') {
      if (e.button === 2) { vingers.set(e.pointerId, 'draai'); vang(e.pointerId); return; }
      if (invoer.wilLock?.() && document.pointerLockElement !== canvas) {
        const p = canvas.requestPointerLock?.({ unadjustedMovement: true });
        if (p && p.catch) p.catch(() => { try { canvas.requestPointerLock(); } catch { /* geen lock: slepen */ } });
      }
      vingers.set(e.pointerId, 'sleep'); vang(e.pointerId);
      invoer.opTik?.(e.offsetX, e.offsetY);
      return;
    }
    // aanraken
    if (stick && !stick.st.actief && stick.inZone(e.clientX, e.clientY, maat.w, maat.h)) {
      vingers.set(e.pointerId, 'stick'); stick.neer(e.pointerId, e.clientX, e.clientY);
      lat.open.push({ soort: 'lopen', tEvent: e.timeStamp, beeldBij: lus.beeldNr, bron: 'stick' });
    } else if (kijkVinger.id < 0) {
      vingers.set(e.pointerId, 'kijk'); kijkVinger.id = e.pointerId; kijkVinger.x = e.clientX; kijkVinger.y = e.clientY;
    }
    vang(e.pointerId);
  }, { passive: true });
  canvas.addEventListener('pointermove', e => {
    const rol = vingers.get(e.pointerId);
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === canvas) {
        if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;   // bekende sprong na het vastzetten
        kijkPx(e.movementX, e.movementY, inst.w.muis, inst.w.muis, inst.w.omkerenMuis, e.timeStamp);
      } else if (rol === 'sleep' || rol === 'draai') {
        kijkPx(e.movementX, e.movementY, inst.w.muis, inst.w.muis, inst.w.omkerenMuis, e.timeStamp);
      }
      return;
    }
    if (rol === 'stick') stick.beweeg(e.clientX, e.clientY);
    else if (rol === 'kijk' || (rol && rol.startsWith('knop:'))) {
      // vegen vanaf een knop wordt kijken (de knop vuurde al bij neer)
      if (kijkVinger.id < 0) { kijkVinger.id = e.pointerId; kijkVinger.x = e.clientX; kijkVinger.y = e.clientY; }
      if (kijkVinger.id === e.pointerId) {
        kijkPx(e.clientX - kijkVinger.x, e.clientY - kijkVinger.y, inst.w.vingerX, inst.w.vingerY, inst.w.omkerenVinger, e.timeStamp);
        kijkVinger.x = e.clientX; kijkVinger.y = e.clientY;
      }
    }
  }, { passive: true });
  const vingerLos = e => {
    const rol = vingers.get(e.pointerId); vingers.delete(e.pointerId);
    if (rol === 'stick') stick.los();
    if (rol && rol.startsWith('knop:')) { const n = rol.slice(5); laatLos(n); knoppenUI?.druk(n, false); }
    if (kijkVinger.id === e.pointerId) kijkVinger.id = -1;
  };
  canvas.addEventListener('pointerup', vingerLos, { passive: true });
  canvas.addEventListener('pointercancel', vingerLos, { passive: true });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom += Math.sign(e.deltaY); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas) invoer.opLockKwijt?.(); });
  document.addEventListener('pointerlockerror', () => { /* terugval: kijken met slepen */ });

  // ---- knoppen op het scherm: vuren bij neer, met zichtbare drukstand in dezelfde handler ----
  laag.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('[data-knop]'); if (!el) return;
    e.preventDefault();
    const naam = el.dataset.knop; knoppenUI?.druk(naam, true); druk(naam, e.timeStamp, 'knop');
    vingers.set(e.pointerId, 'knop:' + naam);
    try { el.setPointerCapture(e.pointerId); } catch { /* geen capture */ }
    if (navigator.vibrate && e.pointerType === 'touch') navigator.vibrate(8);
  });
  laag.addEventListener('pointermove', e => {
    const rol = vingers.get(e.pointerId); if (!rol || !rol.startsWith('knop:') || e.pointerType === 'mouse') return;
    if (kijkVinger.id < 0) { kijkVinger.id = e.pointerId; kijkVinger.x = e.clientX; kijkVinger.y = e.clientY; return; }
    if (kijkVinger.id === e.pointerId) {
      kijkPx(e.clientX - kijkVinger.x, e.clientY - kijkVinger.y, inst.w.vingerX, inst.w.vingerY, inst.w.omkerenVinger, e.timeStamp);
      kijkVinger.x = e.clientX; kijkVinger.y = e.clientY;
    }
  }, { passive: true });
  laag.addEventListener('pointerup', vingerLos); laag.addEventListener('pointercancel', vingerLos);
  addEventListener('gamepadconnected', () => { ctl.aan = true; }, { passive: true });
  addEventListener('resize', () => { maat = { w: innerWidth, h: innerHeight }; }, { passive: true });

  const invoer = {
    wilLock: null, opDruk: null, opTik: null, opLockKwijt: null,
    get shift() { return shift; },
    // per beeld, als eerste systeem: controller pollen en samenvoegen
    beeld(dt) {
      if (ctl.aan) {
        const c = leesController(ctl);
        if (c) {
          uit.ctlX = c.x; uit.ctlY = c.y;
          const s = inst.w.schaal * dt * RAD;
          kijk.dx += c.kx * inst.w.controllerYaw * s; kijk.dy += c.ky * inst.w.controllerPitch * s * (inst.w.omkerenController ? -1 : 1);
          for (const [naam, aan] of c.knoppen) { if (aan) druk(naam, performance.now(), 'controller'); else laatLos(naam); }
        }
      }
    },
    as(naam) {
      if (naam !== 'lopen') return uit;
      let x = 0, y = 0;
      const v = n => knoppen.get(n)?.neer || false;
      if (v('vooruit')) y += 1; if (v('achter')) y -= 1; if (v('rechts')) x += 1; if (v('links')) x -= 1;
      // een tik die al weer los is telt in dit beeld nog mee (niet verloren)
      for (const n of LOPEN) { const k = knoppen.get(n); if (k && !k.neer && k.teller > (k.kanalen.get('as') || 0)) { if (n === 'vooruit') y += 1; else if (n === 'achter') y -= 1; else if (n === 'rechts') x += 1; else x -= 1; } }
      for (const n of LOPEN) { const k = knoppen.get(n); if (k) k.kanalen.set('as', k.teller); }
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      let ren = v('rennen');
      if (stick && stick.st.actief) { x += stick.st.x; y += stick.st.y; ren = ren || stick.st.ren; }
      if (uit.ctlX || uit.ctlY) { x += uit.ctlX; y += uit.ctlY; }
      const l2 = Math.hypot(x, y); if (l2 > 1) { x /= l2; y /= l2; }
      uit.x = x; uit.y = y; uit.ren = ren;
      return uit;
    },
    knop(naam, kanaal = 'stap') {
      const k = knop(naam), gezien = k.kanalen.get(kanaal) || 0, gezienLos = k.kanalen.get(kanaal + ':los') || 0;
      const r = { gedrukt: k.teller > gezien, vast: k.neer || k.teller > gezien, los: k.losTeller > gezienLos, t: k.t };
      k.kanalen.set(kanaal, k.teller); k.kanalen.set(kanaal + ':los', k.losTeller);
      return r;
    },
    neemKijk() { uitKijk.dx = kijk.dx; uitKijk.dy = kijk.dy; kijk.dx = 0; kijk.dy = 0; return uitKijk; },
    neemZoom() { const z = zoom; zoom = 0; return z; },
    allesLos,
    druk, laatLos,
    // vertraging van invoer tot beeld (04 §8.2 punt 3): een verbruiker meldt het effect, de renderer het getekende beeld
    effect(soort) {
      for (let i = lat.open.length - 1; i >= 0; i--) if (lat.open[i].soort === soort) {
        const o = lat.open[i]; o.beeldEffect = lus.beeldNr; lat.wacht.push(o); lat.open.splice(i, 1);
      }
    },
    vergeet(soort) { for (let i = lat.open.length - 1; i >= 0; i--) if (lat.open[i].soort === soort) lat.open.splice(i, 1); },
    beeldKlaar(nu, meten) {
      for (const o of lat.wacht) {
        meten.latentie.push({ soort: o.soort, bron: o.bron, beelden: o.beeldEffect - o.beeldBij, ms: +(nu - o.tEvent).toFixed(1), beeldBij: o.beeldBij, beeldEffect: o.beeldEffect });
        if (meten.latentie.length > 200) meten.latentie.shift();
      }
      lat.wacht.length = 0;
      if (lat.open.length > 50) lat.open.splice(0, lat.open.length - 50);
    },
  };
  return invoer;
}
