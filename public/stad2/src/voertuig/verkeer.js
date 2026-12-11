// E4 · Verkeer (04 §7.4): auto's en fietsers op de rijstroken, puur rekenwerk (geen three): draait in de browser en in Node.
// - Volgen met IDM: a = a·[1 − (v/v0)⁴ − (s*/s)²], s* = s0 + v·T + v·Δv/(2√(a·b)); auto T 1,2 a 2,0 b 2,5 s0 2,0,
//   bestelbus T 1,4; fietser v0 4,5-6,5, T 1,0. Vóór een bocht remmen tot zijn maximum (v² = vb² + 2·b·d).
// - Voorganger: wie vóór je rijdt op je strook en de volgende stroken van je plan (40 m vooruit). Auto's en fietsers zien
//   elkaar alleen op een smalle strook (< 3 m, ook in de bochten); op een brede strook houdt de auto links en de fietser rechts.
// - Hindernissen (de speler te voet of in zijn eigen wagen, geparkeerde en losse wagens die op de weg staan): in een gang
//   vóór de neus (breedte + 0,3 m), stoppen op 1,5-2 m.
// - Kruispunten in volgorde van aankomst (een rij per knoop, 14 m voor de streep): een bocht mag op als geen kruisende bocht
//   bezet is en niemand die eerder kwam een kruisende bocht wil (04 §7.4 vraagt reserveringen; dit is de eenvoudige vorm). Afslaan: willekeurig uit de bochten van de knoop, keren alleen als er niets
//   anders is. Knipperlicht vanaf 30 m voor een bocht van > 25°.
// - Dicht bij de camera (< 60 m) elke stap (60 Hz), verder 10 Hz. Verschijnen buiten beeld en 70-200 m weg; verdwijnen
//   > 230 m weg buiten beeld, of na 25 s vast buiten beeld.
//   const vk = maakVerkeer({ wegen, autos, fietsers, zaad, hoogte, zichtbaar, focus, hindernissen })
//   vk.stap(dt)   vk.agenten (lijst)   vk.info()   vk.stoot(agent, dx, dz)   vk.weg(agent)
import { kiesGewicht, AUTO_GEWICHT, SOORTEN } from './soorten.js';

const IDM = {
  auto: { T: 1.2, a: 2.0, b: 2.5, s0: 2.0 }, bestelbus: { T: 1.4, a: 1.6, b: 2.5, s0: 2.2 },
  fiets: { T: 1.0, a: 1.0, b: 2.0, s0: 1.2 }, scooter: { T: 1.0, a: 1.8, b: 2.5, s0: 1.5 },
};

export function zaad(s) {
  let t0 = s >>> 0;
  return () => { t0 = (t0 + 0x6D2B79F5) >>> 0; let t = t0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// stroken klaarzetten: punten, cumulatieve lengte, richting per stuk, conflicten per knoop
export function bereidWegen(w) {
  const S = w.stroken.map(s => {
    const n = s.p.length / 2, cum = new Float32Array(n); let L = 0;
    for (let i = 1; i < n; i++) { L += Math.hypot(s.p[i * 2] - s.p[i * 2 - 2], s.p[i * 2 + 1] - s.p[i * 2 - 1]); cum[i] = L; }
    return { ...s, n, cum, L, op: [], conflict: [], keer: false, draai: 0 };
  });
  // richting aan begin en eind, draaihoek van bochten, keerbochten
  const dir = (s, eind) => { const i = eind ? s.n - 2 : 0; const dx = s.p[i * 2 + 2] - s.p[i * 2], dz = s.p[i * 2 + 3] - s.p[i * 2 + 1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  for (const s of S) if (s.soort === 'bocht') {
    const a = dir(s, false), b = dir(s, true);
    s.draai = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
    s.keer = Math.abs(s.draai) > 2.6;
  }
  // conflicten: bochten op dezelfde knoop die elkaar binnen 2,4 m naderen (en niet dezelfde ingang hebben)
  const perKnoop = new Map();
  for (const s of S) if (s.soort === 'bocht') { if (!perKnoop.has(s.knoop)) perKnoop.set(s.knoop, []); perKnoop.get(s.knoop).push(s); }
  for (const lijst of perKnoop.values()) for (let i = 0; i < lijst.length; i++) for (let j = i + 1; j < lijst.length; j++) {
    const a = lijst[i], b = lijst[j];
    const zelfdeIn = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 0.5;
    if (zelfdeIn) continue;
    let raak = false;
    for (let p = 0; p < a.n && !raak; p++) for (let q = 0; q < b.n; q++) if (Math.hypot(a.p[p * 2] - b.p[q * 2], a.p[p * 2 + 1] - b.p[q * 2 + 1]) < 2.4) { raak = true; break; }
    if (raak) { a.conflict.push(b); b.conflict.push(a); }
  }
  const wegStroken = S.filter(s => s.soort === 'weg');
  return { S, wegStroken };
}

// positie en richting op afstand s langs een strook (i = startindex als hint)
export function opStrook(st, s, uit) {
  let i = uit.i && uit.i < st.n - 1 && st.cum[uit.i] <= s ? uit.i : 0;
  while (i < st.n - 2 && st.cum[i + 1] < s) i++;
  const l = st.cum[i + 1] - st.cum[i] || 1, f = Math.max(0, Math.min(1, (s - st.cum[i]) / l));
  const dx = (st.p[i * 2 + 2] - st.p[i * 2]) / l, dz = (st.p[i * 2 + 3] - st.p[i * 2 + 1]) / l;
  uit.i = i; uit.x = st.p[i * 2] + (st.p[i * 2 + 2] - st.p[i * 2]) * f; uit.z = st.p[i * 2 + 1] + (st.p[i * 2 + 3] - st.p[i * 2 + 1]) * f; uit.dx = dx; uit.dz = dz;
  return uit;
}

export function maakVerkeer({ wegen, autos = 22, fietsers = 30, zaad: z = 7, hoogte = null, zichtbaar = () => false, focus = () => ({ x: 0, z: 0 }), hindernissen = () => [] }) {
  const W = wegen.S ? wegen : bereidWegen(wegen);
  const { S, wegStroken } = W;
  const r = zaad(z);
  const agenten = [];
  const tel = { verschenen: 0, verdwenen: 0, vast: 0, maxWacht: 0 };
  let volg = 1, spawnT = 0, begin = true;
  const _p = { i: 0 };

  function nieuw(soort) {
    const p = SOORTEN[soort], fiets = p.klasse === 'twee';
    const idm = IDM[soort === 'bestelbus' ? 'bestelbus' : fiets ? soort : 'auto'];
    return {
      id: volg++, soort, fiets, actief: false, strook: null, s: 0, v: 0, a: 0, plan: [], wacht: 0, vastT: 0, lengte: p.L, breedte: p.B,
      v0: fiets ? (soort === 'scooter' ? 8 + r() * 2.5 : 4.5 + r() * 2) : 8.3 + r() * 2.2, idm, lat: 0, x: 0, y: 0, z: 0, ry: 0, dx: 0, dz: -1,
      knipper: 0, remt: false, kleur: r(), variant: Math.floor(r() * 6), afgelegd: 0, hel: 0, acc: 0, ver: false, stoot: null, i: 0, gezien: false,
    };
  }
  for (let i = 0; i < autos; i++) agenten.push(nieuw(kiesGewicht(AUTO_GEWICHT, r())));
  for (let i = 0; i < fietsers; i++) agenten.push(nieuw(r() < 0.2 ? 'scooter' : 'fiets'));

  const zetOp = (a, st) => { if (a.strook) { const o = a.strook.op, k = o.indexOf(a); if (k >= 0) o.splice(k, 1); } a.strook = st; if (st) st.op.push(a); a.i = 0; };
  function kiesVolgende(st) {
    if (!st.volg.length) return null;
    if (st.soort === 'bocht') return S[st.volg[0]];
    const opties = st.volg.map(i => S[i]), gewoon = opties.filter(o => !o.keer);
    const lijst = gewoon.length ? gewoon : opties;
    return lijst[Math.floor(r() * lijst.length)];
  }
  function vulPlan(a) { while (a.plan.length < 3) { const laatste = a.plan.length ? a.plan[a.plan.length - 1] : a.strook; const n = kiesVolgende(laatste); if (!n) break; a.plan.push(n); } }
  function plaats(a) {
    const st = a.strook; opStrook(st, Math.min(a.s, st.L), _p); a.i = _p.i;
    a.lat = a.fiets ? (st.b / 2 - 0.5) : (st.b >= 3 ? -0.25 : 0);
    // zijwaarts overgaan in de bocht: lat mengt van de ene naar de andere strook (gelijk), dus gewoon dezelfde regel
    let x = _p.x - _p.dz * a.lat, zz = _p.z + _p.dx * a.lat;
    if (a.stoot) { const f = a.stoot.t > 1.5 ? 1 : a.stoot.t / 1.5; x += a.stoot.x * f; zz += a.stoot.z * f; }
    a.x = x; a.z = zz; a.dx = _p.dx; a.dz = _p.dz;
    const ry = Math.atan2(_p.dx, -_p.dz);
    if (a.fiets) { let d = ry - a.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); a.hel += (Math.max(-0.5, Math.min(0.5, d * 8 * Math.max(a.v, 1) / 9.81)) - a.hel) * 0.2; }
    a.ry = ry;
    if (hoogte) a.y = hoogte(a.x, a.z, a.y);
  }
  function verschijn(a, f, vrij) {
    for (let poging = 0; poging < 12; poging++) {
      const st = wegStroken[Math.floor(r() * wegStroken.length)];
      if (a.fiets && st.b < 2) continue;
      const s = r() * st.L; opStrook(st, s, _p);
      const d = Math.hypot(_p.x - f.x, _p.z - f.z);
      if (d < (vrij ? 25 : 70) || d > 200) continue;
      if (!vrij && zichtbaar(_p.x, _p.z)) continue;
      if (st.op.some(o => Math.abs(o.s - s) < 14)) continue;
      a.actief = true; a.s = s; a.v = a.v0 * 0.6; a.plan.length = 0; a.wacht = 0; a.vastT = 0; a.stoot = null; a.y = 0; a.hel = 0;
      zetOp(a, st); vulPlan(a); plaats(a); a.ry = Math.atan2(a.dx, -a.dz);
      tel.verschenen++; return true;
    }
    return false;
  }
  function verdwijn(a) { for (const r of rij.values()) { const i = r.indexOf(a); if (i >= 0) r.splice(i, 1); } zetOp(a, null); a.actief = false; a.plan.length = 0; tel.verdwenen++; }

  // voorganger: kleinste afstand vooruit langs strook + plan
  function voorganger(a) {
    let afst = 1e9, vL = 0;
    const zie = o => o !== a && o.actief && (a.fiets === o.fiets || o.strook.b < 3);
    for (const o of a.strook.op) if (zie(o) && o.s > a.s) { const d = o.s - a.s - (o.lengte + a.lengte) / 2; if (d < afst) { afst = d; vL = o.v; } }
    let basis = a.strook.L - a.s;
    for (const st of a.plan) {
      if (basis > 45) break;
      for (const o of st.op) if (zie(o)) { const d = basis + o.s - (o.lengte + a.lengte) / 2; if (d < afst) { afst = d; vL = o.v; } }
      basis += st.L;
    }
    return [afst, vL];
  }
  function hinder(a, lijst) {
    let afst = 1e9, vL = 0;
    const hb = a.breedte / 2 + 0.3;
    for (const h of lijst) {
      const rx = h.x - a.x, rz = h.z - a.z;
      const f = rx * a.dx + rz * a.dz; if (f < 0 || f > 32) continue;
      const l = -rx * a.dz + rz * a.dx;
      if (Math.abs(l) > hb + h.r) continue;
      const d = f - a.lengte / 2 - h.r - 0.8;
      if (d < afst) { afst = d; vL = Math.max(0, (h.vx || 0) * a.dx + (h.vz || 0) * a.dz); }
    }
    return [afst, vL];
  }
  // kruispunt: wie het eerst bij de streep is (14 m), gaat eerst; een latere mag alleen als zijn bocht geen enkele bocht van
  // een eerdere wachtende kruist en geen kruisende bocht bezet is. Strikte volgorde: geen kringen, dus geen impasse.
  const rij = new Map();   // knoop → [agent, …] in volgorde van aankomst
  function inRij(a, bocht) {
    let r = rij.get(bocht.knoop); if (!r) rij.set(bocht.knoop, r = []);
    if (!r.includes(a)) r.push(a);
    return r;
  }
  function uitRij(a, knoop) { const r = rij.get(knoop); if (r) { const i = r.indexOf(a); if (i >= 0) r.splice(i, 1); } }
  function magDoor(a, bocht, r) {
    for (const c of bocht.conflict) if (c.op.length) return false;
    for (const o of r) {
      if (o === a) break;
      if (!o.actief || o.plan[0] === undefined) continue;
      const ob = o.strook.soort === 'weg' ? o.plan[0] : null;
      if (ob && ob !== bocht && bocht.conflict.includes(ob)) return false;
      if (ob === bocht) return false;    // zelfde bocht: achter elkaar
    }
    // niet de kruising op als de uitgang vol staat
    const uit = S[bocht.volg[0]];
    if (uit && uit.op.some(o => o.s < a.lengte + 2 && o.v < 1 && (o.fiets === a.fiets || uit.b < 3))) return false;
    return true;
  }

  function stapAgent(a, dt, lijst) {
    const st = a.strook, idm = a.idm;
    if (a.stoot) {
      a.stoot.t -= dt; if (a.stoot.t <= 0) a.stoot = null;
      if (a.stoot && a.stoot.t > 1.5) { a.v = 0; a.remt = true; plaats(a); return; }
    }
    vulPlan(a);
    // snelheidsdoel: strookmaximum en de volgende bocht
    let v0 = Math.min(a.v0, st.max);
    let rest = st.L - a.s;
    for (const n of a.plan) {
      if (rest > 60) break;
      const vb = Math.min(a.v0, n.max);
      v0 = Math.min(v0, Math.sqrt(vb * vb + 2 * 1.6 * Math.max(0, rest - 2)));
      rest += n.L;
    }
    let [s, vL] = voorganger(a);
    const [hs, hv] = hinder(a, lijst);
    if (hs < s) { s = hs; vL = hv; }
    // kruispunt
    const volgende = a.plan[0];
    let wachtLijn = false;
    if (volgende && volgende.soort === 'bocht' && st.soort === 'weg') {
      const tot = st.L - a.s;
      // alleen de voorste van de strook staat in de rij (wie erachter staat, volgt hem gewoon)
      const voorste = !st.op.some(o => o !== a && o.s > a.s && (o.fiets === a.fiets || st.b < 3));
      if (tot < 14 && voorste) {
        const r = inRij(a, volgende);
        if (!magDoor(a, volgende, r)) { wachtLijn = true; const d = tot - a.lengte / 2 - 0.5; if (d < s) { s = d; vL = 0; } }
      } else if (tot < 25 && !voorste) { /* volgt de voorganger */ }
      else if (tot < 25 && volgende.conflict.some(c => c.op.length)) { const d = tot - a.lengte / 2 - 0.5; if (d < s) { s = d; vL = 0; } wachtLijn = true; }
    }
    s = Math.max(0.05, s);
    const dv = a.v - vL;
    const sSter = idm.s0 + Math.max(0, a.v * idm.T + a.v * dv / (2 * Math.sqrt(idm.a * idm.b)));
    let acc = idm.a * (1 - Math.pow(a.v / Math.max(0.1, v0), 4) - (sSter / s) * (sSter / s));
    acc = Math.max(-9, Math.min(idm.a, acc));
    a.a = acc; a.v = Math.max(0, a.v + acc * dt);
    if (s < 0.3) a.v = 0;
    a.remt = acc < -0.8 || (a.v < 0.2 && (wachtLijn || s < 6));
    a.s += a.v * dt; a.afgelegd += a.v * dt;
    // wachten en vastzitten
    if (a.v < 0.3) { a.wacht += dt; a.vastT += dt; } else { a.wacht = 0; a.vastT = Math.max(0, a.vastT - dt * 2); }
    tel.maxWacht = Math.max(tel.maxWacht, a.vastT);
    // naar de volgende strook
    while (a.s >= a.strook.L) {
      const oud = a.strook, n = a.plan.shift();
      if (!n) { a.s = oud.L; a.v = 0; break; }
      if (n.soort === 'bocht') uitRij(a, n.knoop);
      a.s -= oud.L; zetOp(a, n);
    }
    // knipperlicht: bocht van > 25° binnen 30 m
    const k = a.plan.find(p => p.soort === 'bocht');
    const voorBocht = a.strook.soort === 'bocht' ? a.strook : (k && a.strook.L - a.s < 30 && a.plan[0] === k ? k : null);
    a.knipper = voorBocht && Math.abs(voorBocht.draai) > 0.44 ? Math.sign(voorBocht.draai) : 0;
    plaats(a);
  }

  const vk = {
    W, agenten, tel,
    stap(dt) {
      const f = focus(), lijst = hindernissen();
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = begin ? 0 : 0.25;
        let n = 0;
        for (const a of agenten) if (!a.actief && n < (begin ? 999 : 2)) { if (verschijn(a, f, begin)) n++; }
        begin = false;
      }
      for (const a of agenten) {
        if (!a.actief) continue;
        const d = Math.hypot(a.x - f.x, a.z - f.z);
        a.ver = d > 60;
        if (a.ver) { a.acc += dt; if (a.acc < 0.1) continue; stapAgent(a, a.acc, lijst); a.acc = 0; }
        else { a.acc = 0; stapAgent(a, dt, lijst); }
        if ((d > 230 || (a.vastT > 20 && d > 40)) && !zichtbaar(a.x, a.z)) { if (a.vastT > 20) tel.vast++; verdwijn(a); }
      }
    },
    // een botsing van buiten: 4 s stil met een verschuiving, daarna in 1,5 s terug naar de strook
    stoot(a, dx, dz) { const s = a.stoot || { x: 0, z: 0, t: 0 }; s.x += dx; s.z += dz; s.t = 5.5; a.stoot = s; a.v = 0; },
    weg(a) { verdwijn(a); },
    info() {
      let actief = 0, autos = 0, fiets = 0, wacht = 0;
      for (const a of agenten) if (a.actief) { actief++; if (a.fiets) fiets++; else autos++; if (a.vastT > 5) wacht++; }
      return { actief, autos, fietsers: fiets, wachtend: wacht, ...tel };
    },
  };
  return vk;
}
