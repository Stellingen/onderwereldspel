// Voorbijgangers (04 §6.4): lopen over de stoep (de STOEP-bit van de vloer), houden afstand tot gevels, kiezen hun koers
// op 10 Hz door vooruit te tasten, en ontwijken elkaar en de speler met een tijd-tot-botsing-kracht (rechts houden bij
// tegenliggers). Wie te ver weg of buiten beeld raakt, verdwijnt en komt elders op de stoep terug buiten beeld, zodat het
// aantal gelijk blijft. Zonder THREE en zonder DOM (ook in Node voor de tests).
//   const m = maakVoetgangers({ n, wereld: { stoep(x, z), hoogte(x, z, y), ruimte(x, z) }, zaad, stoppen })
//   m.stap(dt, { speler: {x, z, vx, vz}, zicht(x, y, z) → bool, begin })   m.lijst (agenten)   m.zetAantal(n)
// Agent: { x, y, z, ry (0 = noord, −z), v, fase (0..1), clip (0 lopen, 1 staan), t, variant, schaal, breed, kleur }
export const STRAAL = 0.28;
const TTC_MAX = 3, CEL = 3, KOERS = [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.6, -1.6, 2.3, -2.3, Math.PI];

function rnd(zaad) { let a = zaad >>> 0; return () => { a = a + 0x6d2b79f5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hoekVerschil = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

export function maakVoetgangers({ n, wereld, zaad = 1, stoppen = true, varianten = 1, rMin = 7, rMax = 55, rWeg = 75, pas = 1.4 }) {
  const r = rnd(zaad), lijst = [], rooster = new Map();
  let acc = 0, tijd = 0;
  const maakAgent = i => ({ id: i, x: 0, y: 0, z: 0, ry: 0, koers: 0, v: 0, vDoel: 1.3, vx: 0, vz: 0, fx: 0, fz: 0, fase: r(), clip: 0, t: 0,
    staanTot: 0, stilSinds: 0, actief: false, variant: i % varianten, schaal: 1, breed: 1, kleur: 0, gx: 0, gz: 0, gt: 0 });
  const m = {
    lijst, pas,
    zetAantal(k) { while (lijst.length < k) lijst.push(maakAgent(lijst.length)); for (let i = 0; i < lijst.length; i++) lijst[i].aan = i < k; m.n = k; },
    stap, plaats, info: { gespawnd: 0, weg: 0 },
  };
  // een plek op de stoep in een ring rond de speler; buiten beeld tenzij `inBeeldMag`
  function plaats(a, ctx, inBeeldMag) {
    const sp = ctx.speler;
    for (let poging = 0; poging < 12; poging++) {
      const hoek = r() * Math.PI * 2, d = rMin + (rMax - rMin) * Math.sqrt(r());
      const x = sp.x + Math.sin(hoek) * d, z = sp.z - Math.cos(hoek) * d;
      if (!wereld.stoep(x, z)) continue;
      const y = wereld.hoogte(x, z, sp.y ?? 0.2); if (y === null || y === undefined) continue;
      if (!inBeeldMag && d < 36 && ctx.zicht && ctx.zicht(x, y + 1, z)) continue;   // in beeld alleen ver weg (klein, in de mist)
      if (wereld.ruimte && wereld.ruimte(x, z) < 0.35) continue;
      let vrij = true; for (const b of lijst) if (b !== a && b.actief && (b.x - x) ** 2 + (b.z - z) ** 2 < 1) { vrij = false; break; }
      if (!vrij) continue;
      a.x = x; a.z = z; a.y = y; a.gx = x; a.gz = z; a.gt = tijd;
      a.koers = besteKoers(a, r() * Math.PI * 2, true);
      a.ry = a.koers; a.v = 0; a.vx = a.vz = 0;
      a.vDoel = 1.05 + r() * 0.55; a.schaal = 0.93 + r() * 0.12; a.breed = 0.9 + r() * 0.22; a.kleur = Math.floor(r() * 1e6);
      a.variant = Math.floor(r() * varianten); a.fase = r(); a.clip = 0; a.staanTot = 0; a.stilSinds = tijd;
      a.actief = true; m.info.gespawnd++;
      return true;
    }
    a.actief = false; return false;
  }
  // koers: tast vooruit langs een paar richtingen; stoep vooraan en afstand tot de gevel tellen, rechtdoor heeft voorkeur
  function besteKoers(a, rond, vrij = false) {
    let best = rond, bs = -1e9;
    for (const o of KOERS) {
      const h = rond + o, sx = Math.sin(h), sz = -Math.cos(h);
      let s = -Math.abs(o) * (vrij ? 0.1 : 0.9);
      for (const [d, w] of [[0.9, 6], [2.2, 3], [4, 1]]) {
        const x = a.x + sx * d, z = a.z + sz * d;
        if (!wereld.stoep(x, z)) s -= w;
        else if (wereld.ruimte) { const ru = wereld.ruimte(x, z); if (ru < 0.6) s -= (0.6 - ru) * w * 0.8; }
      }
      if (s > bs) { bs = s; best = h; }
    }
    return best;
  }
  function vulRooster() {
    rooster.clear();
    for (const a of lijst) {
      if (!a.actief) continue;
      const k = Math.floor(a.x / CEL) * 73856093 ^ Math.floor(a.z / CEL) * 19349663;
      let c = rooster.get(k); if (!c) { c = []; rooster.set(k, c); } c.push(a);
    }
  }
  function buren(a, f) {
    const cx = Math.floor(a.x / CEL), cz = Math.floor(a.z / CEL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = rooster.get((cx + i) * 73856093 ^ (cz + j) * 19349663); if (c) for (const b of c) if (b !== a) f(b); }
  }
  // tijd-tot-botsing (Karamouzas e.a.): kracht weg van de plek waar de botsing zou gebeuren, sterker naarmate hij dichterbij is
  function ttc(a, bx, bz, bvx, bvz, R, gewicht) {
    const dx = bx - a.x, dz = bz - a.z, wx = a.vx - bvx, wz = a.vz - bvz;
    const dist2 = dx * dx + dz * dz;
    if (dist2 > 36) return;
    const A = wx * wx + wz * wz, Bq = dx * wx + dz * wz, Cq = dist2 - R * R;
    if (Cq < 0) {                                                            // al te dicht: uit elkaar
      const d = Math.sqrt(dist2) || 1e-3; a.fx -= dx / d * 2.5 * gewicht; a.fz -= dz / d * 2.5 * gewicht; return;
    }
    const disc = Bq * Bq - A * Cq; if (A < 1e-6 || Bq <= 0 || disc <= 0) return;
    const t = (Bq - Math.sqrt(disc)) / A; if (t <= 0 || t > TTC_MAX) return;
    let cx = -(dx - wx * t), cz = -(dz - wz * t); const l = Math.hypot(cx, cz) || 1e-3; cx /= l; cz /= l;
    const k = (TTC_MAX - t) / (t + 0.08) * 0.6 * gewicht;
    a.fx += cx * k; a.fz += cz * k;
    // tegenligger: rechts houden
    if (a.vx * bvx + a.vz * bvz < 0) { a.fx += Math.cos(a.ry) * k * 0.4; a.fz += Math.sin(a.ry) * k * 0.4; }
  }
  function kies(ctx) {
    vulRooster();
    const sp = ctx.speler;
    for (const a of lijst) {
      if (!a.actief) continue;
      a.fx = 0; a.fz = 0;
      if (a.staanTot > tijd) continue;
      // koers bijsturen; vastgelopen (1,5 s < 0,4 m): omkeren
      if (tijd - a.gt > 1.5) {
        if (Math.hypot(a.x - a.gx, a.z - a.gz) < 0.4) a.koers = besteKoers(a, a.koers + Math.PI + (r() - 0.5), true);
        a.gx = a.x; a.gz = a.z; a.gt = tijd;
      }
      a.koers = besteKoers(a, a.koers + (r() - 0.5) * 0.05);
      buren(a, b => ttc(a, b.x, b.z, b.vx, b.vz, STRAAL * 2 + 0.1, 1));
      if (sp) ttc(a, sp.x, sp.z, sp.vx || 0, sp.vz || 0, STRAAL + 0.5, 2.2);
      if (stoppen && wereld.ruimte && r() < 0.004 && wereld.ruimte(a.x, a.z) < 1.0) { a.staanTot = tijd + 1.2 + r() * 1.3; }   // even bij een etalage
    }
  }
  function stap(dt, ctx) {
    tijd += dt; acc += dt;
    if (ctx.begin) { for (const a of lijst) if (a.aan && !a.actief) plaats(a, ctx, true); }
    if (acc >= 0.1) { acc = 0; kies(ctx); }
    const sp = ctx.speler;
    let nieuw = 0;                                                         // hooguit 3 nieuwe per beeld: geen pieken
    for (const a of lijst) {
      if (!a.aan) { a.actief = false; continue; }
      if (!a.actief) { if (nieuw++ < 3) plaats(a, ctx, false); continue; }
      const staat = a.staanTot > tijd;
      let dvx = 0, dvz = 0;
      if (!staat) {
        dvx = Math.sin(a.koers) * a.vDoel + a.fx; dvz = -Math.cos(a.koers) * a.vDoel + a.fz;
        const l = Math.hypot(dvx, dvz), max = a.vDoel * 1.25;
        if (l > max) { dvx *= max / l; dvz *= max / l; }
      }
      const k = 1 - Math.exp(-dt / 0.25);
      a.vx += (dvx - a.vx) * k; a.vz += (dvz - a.vz) * k;
      let nx = a.x + a.vx * dt, nz = a.z + a.vz * dt;
      if (!wereld.stoep(nx, nz)) {                                           // glijden langs de rand van de stoep
        if (wereld.stoep(nx, a.z)) { nz = a.z; a.vz *= 0.3; } else if (wereld.stoep(a.x, nz)) { nx = a.x; a.vx *= 0.3; } else { nx = a.x; nz = a.z; a.vx *= 0.2; a.vz *= 0.2; }
      }
      const d = Math.hypot(nx - a.x, nz - a.z);
      a.x = nx; a.z = nz;
      a.v = d / Math.max(dt, 1e-4);
      if (a.v > 0.15) { a.ry += hoekVerschil(Math.atan2(a.vx, -a.vz) - a.ry) * (1 - Math.exp(-dt * 8)); a.stilSinds = tijd; }
      a.clip = a.v < 0.25 && staat ? 1 : 0;
      a.fase = a.clip ? (a.fase + dt / 3.8) % 1 : (a.fase + d / (m.pas * a.schaal)) % 1;
      a.t = tijd;
    }
    // harde afstand: overlappende paren uit elkaar duwen (alleen naar plekken op de stoep)
    vulRooster();
    for (const a of lijst) {
      if (!a.actief) continue;
      buren(a, b => {
        if (b.id < a.id) return;
        const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, min = STRAAL * 2;
        if (d2 >= min * min || d2 < 1e-8) return;
        const d = Math.sqrt(d2), duw = (min - d) / 2, ux = dx / d, uz = dz / d;
        if (wereld.stoep(a.x - ux * duw, a.z - uz * duw)) { a.x -= ux * duw; a.z -= uz * duw; }
        if (wereld.stoep(b.x + ux * duw, b.z + uz * duw)) { b.x += ux * duw; b.z += uz * duw; }
      });
      if (sp) {                                                              // nooit door de speler heen
        const dx = a.x - sp.x, dz = a.z - sp.z, d = Math.hypot(dx, dz), min = STRAAL + 0.3;
        if (d < min && d > 1e-4 && wereld.stoep(sp.x + dx / d * min, sp.z + dz / d * min)) { a.x = sp.x + dx / d * min; a.z = sp.z + dz / d * min; }
      }
    }
    // hoogte (vloer) en weg als te ver of buiten beeld
    for (const a of lijst) {
      if (!a.actief) continue;
      const y = wereld.hoogte(a.x, a.z, a.y); if (y !== null && y !== undefined) a.y += (y - a.y) * Math.min(1, dt * 12);
      if (!sp) continue;
      const d = Math.hypot(a.x - sp.x, a.z - sp.z);
      if (d > rWeg || (d > rMax * 0.85 && !(ctx.zicht && ctx.zicht(a.x, a.y + 1, a.z)))) { a.actief = false; m.info.weg++; }
    }
  }
  m.zetAantal(n);
  return m;
}
