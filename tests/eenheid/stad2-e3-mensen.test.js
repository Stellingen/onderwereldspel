// E3 · Mensen (04 bouwvolgorde M3), de delen zonder browser: vorm, kleding, animatie en voorbijgangers.
//   - speler 1,80 m ± 2 cm, kleiner dan een deur (2,125) en een auto; LOD0 ≤ 2.000 driehoeken, menigtevorm ≤ 800
//     (50 × ≤ 40 k); 15 botten, gewichten tussen 0 en 1
//   - kleding: dezelfde basiskleding als het klikspel; nooit religieuze hoofdbedekking
//   - lopen en rennen: de steunvoet schuift niet; het bekken zakt hooguit 10 cm bij lopen
//   - de animatie reageert in hetzelfde beeld op beweging
//   - 60 voorbijgangers op een stoep van 2,2 m, 60 s: overlap ≤ 0,15 m, niemand > 3 s stil
//   - de speler legt bij 15 fps in 10 s rennen 55 m ± 3% af
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const WORTEL = path.join(__dirname, '..', '..');
const W = f => pathToFileURL(path.join(WORTEL, 'public', 'stad2', 'src', f)).href;
const Persoon = require('../../gedeeld/persoon/persoon.js');

test('stad2 E3 mensen', async t => {
  const { bouwVorm, DEEL } = await import(W('wezens/vorm.js'));
  const { kleding, MENIGTE_VORMEN } = await import(W('wezens/kleding.js'));
  const { beenMaten, BOT, AANTAL } = await import(W('wezens/skelet.js'));
  const C = await import(W('wezens/cyclus.js'));
  const { enkelVan } = await import(W('wezens/ik.js'));
  const { maakAnimator } = await import(W('wezens/animatie.js'));
  const { maakVoetgangers, STRAAL } = await import(W('wezens/voetganger.js'));
  const verslag = {};
  t.after(() => console.log('# stad2 E3 eenheid ' + JSON.stringify(verslag)));

  const personen = Persoon.VOORBEELDEN.concat(Array.from({ length: 24 }, (_, i) => Persoon.willekeurig('e3-' + i)));

  await t.test('maten, driehoeken en botten', () => {
    const sp = Persoon.spec(Persoon.VOORBEELDEN[0]);
    const v = bouwVorm(sp, kleding(sp, Persoon), { lod: 0 });
    assert.ok(Math.abs(v.kruin - 1.80) <= 0.02, `speler ${v.kruin.toFixed(3)} m (1,80 ± 0,02)`);
    let maxLod0 = 0, maxLod1 = 0, maxY = 0, maxB = 0;
    for (const p of personen) {
      const s = Persoon.spec(p), kl = kleding(s, Persoon);
      const a = bouwVorm(s, kl, { lod: 0 }), b = bouwVorm(s, kl, { lod: 1, modus: 'deel' });
      maxLod0 = Math.max(maxLod0, a.nT); maxLod1 = Math.max(maxLod1, b.nT);
      for (let i = 0; i < a.nV; i++) {
        maxY = Math.max(maxY, a.pos[i * 3 + 1]); maxB = Math.max(maxB, Math.abs(a.pos[i * 3]));
        assert.ok(a.bot[i * 2] < AANTAL && a.bot[i * 2 + 1] < AANTAL && a.gew[i] >= 0 && a.gew[i] <= 1);
      }
      assert.ok(!a.pos.some(Number.isNaN) && !a.nrm.some(Number.isNaN), 'geen NaN');
      for (let i = 0; i < a.nV; i++) if (a.deel[i] === DEEL.vast) assert.ok(a.kleur[i * 3] >= 0, 'vaste kleur gezet');
    }
    verslag.driehoeken = { lod0Max: maxLod0, menigteMax: maxLod1, hoogsteM: +maxY.toFixed(3), halveBreedteM: +maxB.toFixed(3) };
    assert.ok(maxLod0 <= 2000, `LOD0 hooguit ${maxLod0} driehoeken (≤ 2.000)`);
    // de zes vormen van de menigte: 50 voorbijgangers ≤ 40 k driehoeken
    let maxMenigte = 0;
    for (const vd of MENIGTE_VORMEN) {
      const s = Persoon.spec(Persoon.maak({ figuur: vd.figuur, bouw: vd.bouw, kapsel: vd.kapsel, textuur: vd.textuur, lengte: 2 }));
      const kl = { boven: { snit: vd.kl.boven, c: '#888888' }, jas: vd.kl.jas ? { snit: vd.kl.jas, c: '#888888' } : null, broek: { snit: vd.kl.broek, c: '#888888' },
        schoen: { snit: vd.kl.schoen, c: '#888888', zool: '#eeeeee' }, hoofd: vd.kl.hoofd ? { snit: vd.kl.hoofd, c: '#333333' } : null };
      maxMenigte = Math.max(maxMenigte, bouwVorm(s, kl, { lod: 1, modus: 'deel' }).nT);
    }
    verslag.driehoeken.menigteVorm = maxMenigte;
    assert.ok(maxMenigte * 50 <= 40000, `menigte ${maxMenigte} × 50 = ${maxMenigte * 50} (≤ 40 k)`);
    assert.ok(maxY < 2.125, `niemand hoger dan een deur (${maxY.toFixed(2)} m)`);
    assert.ok(maxB < 0.45, `breedte ${maxB.toFixed(2)} m per kant`);
  });

  await t.test('kleding: zoals het klikspel, geen religieuze hoofdbedekking', () => {
    // dezelfde basiskleding als het klikspel (persoon-lijst.js), via Persoon.basisKleding zoals bron.js die laadt
    const lijst = require('../../public/klik/src/persoon/persoon-lijst.js');
    const PL = { ...Persoon, basisKleding: lijst.basisKleding };
    for (const p of personen) {
      const s = Persoon.spec(p), b = lijst.basisKleding(s), k = kleding(s, PL);
      assert.strictEqual(k.boven.c, Persoon.STOF[b.bovenKleur].c, 'shirt');
      assert.strictEqual(k.broek.c, Persoon.STOF[b.onderKleur].c, 'broek');
      assert.strictEqual(k.schoen.c, Persoon.STOF[b.schoenKleur].c, 'schoenen');
      assert.strictEqual(!!k.jas, !!b.jas, 'jas');
      if (b.jas) assert.strictEqual(k.jas.c, Persoon.STOF[b.jas].c);
    }
    const metDoek = Persoon.maak({ hoofdbedekking: { soort: 'hoofddoek', kleur: 'marine' } });
    assert.strictEqual(kleding(Persoon.spec(metDoek), Persoon).hoofd, null);
    const tulband = Persoon.maak({ hoofdbedekking: { soort: 'tulband', kleur: 'rood' } });
    assert.strictEqual(kleding(Persoon.spec(tulband), Persoon).hoofd, null);
  });

  await t.test('lopen en rennen: de steunvoet schuift niet', () => {
    const been = beenMaten(Persoon.spec(Persoon.VOORBEELDEN[0])), p = C.nieuwePose();
    const R = (q, o) => [o[0] * Math.cos(q) - o[1] * Math.sin(q), o[0] * Math.sin(q) + o[1] * Math.cos(q)];
    verslag.gang = [];
    for (const [v, ren] of [[1.3, 0], [2.0, 0], [5.5, 1]]) {
      const Cl = C.pasLengte(v, ren); let minH = 9, glij = 0, hoog = 0, vorig = null;
      for (let i = 0; i < 1200; i++) {
        const fase = i / 600, tijd = fase * Cl / v;
        C.gang(p, fase % 1, v, ren, been);
        const H = been.heup + p.wortel[1]; minH = Math.min(minH, H);
        const h = p.rot[BOT.bovenbeenL * 3], k = -p.rot[BOT.onderbeenL * 3], q = h - k + p.rot[BOT.voetL * 3];
        const e = enkelVan(been.L1, been.L2, h, k), ax = v * tijd + e.f, ay = H - e.d;
        const hl = R(q, [-0.055, -0.085]), bl = R(q, [0.14, -0.085]);
        // het laagste punt van de voet (hiel of bal) tijdens het steunen: dat punt mag niet over de grond bewegen
        const opHiel = ay + hl[1] < ay + bl[1], px = ax + (opHiel ? hl[0] : bl[0]), py = Math.min(ay + hl[1], ay + bl[1]);
        if (p.voet[0].steun && vorig && vorig.steun && vorig.opHiel === opHiel) glij = Math.max(glij, Math.abs(px - vorig.px));
        if (p.voet[0].steun) hoog = Math.max(hoog, py);
        vorig = { steun: p.voet[0].steun, px, opHiel };
      }
      verslag.gang.push({ v, pas: +Cl.toFixed(2), dipCm: +((been.heup - minH) * 100).toFixed(1), glijMm: +(glij * 1000).toFixed(2), voetBovenGrondMm: +(hoog * 1000).toFixed(1) });
      assert.ok(glij < 0.003, `v ${v}: steunvoet schuift ${(glij * 1000).toFixed(1)} mm per stapje`);
      assert.ok(hoog < 0.015, `v ${v}: steunvoet ${(hoog * 1000).toFixed(0)} mm boven de grond`);
      if (!ren) assert.ok(been.heup - minH <= 0.1, `v ${v}: bekken zakt ${((been.heup - minH) * 100).toFixed(1)} cm`);
    }
  });

  await t.test('animatie reageert in hetzelfde beeld', () => {
    const s = Persoon.spec(Persoon.VOORBEELDEN[2]), a = maakAnimator(s, beenMaten(s));
    for (let i = 0; i < 30; i++) a.beeld(1 / 30, { v: 0 });
    const rust = Float32Array.from(a.pose.rot);
    a.beeld(1 / 30, { v: 2 });
    let d = 0; for (let i = 0; i < rust.length; i++) d = Math.max(d, Math.abs(a.pose.rot[i] - rust[i]));
    assert.ok(d > 0.02, `eerste beeld na de stick verandert de pose (${d.toFixed(3)} rad)`);
    for (let i = 0; i < 6; i++) a.beeld(1 / 30, { v: 2 });
    assert.ok(a.loop > 0.95, `na 0,2 s volledig in de loop (${a.loop.toFixed(2)})`);
    for (let i = 0; i < 30; i++) a.beeld(1 / 30, { v: 5.5 });
    assert.ok(a.ren > 0.95);
    // ademen: ook stilstaand beweegt de borst
    const b0 = a.pose.rot[BOT.romp * 3];
    for (let i = 0; i < 60; i++) a.beeld(1 / 30, { v: 0 });
    const b1 = a.pose.rot[BOT.romp * 3];
    for (let i = 0; i < 30; i++) a.beeld(1 / 30, { v: 0 });
    assert.notStrictEqual(b1.toFixed(4), a.pose.rot[BOT.romp * 3].toFixed(4));
    void b0;
  });

  await t.test('60 voorbijgangers op een stoep van 2,2 m, 60 s', () => {
    const R = 40, B = 1.1;                                                  // ringvormige stoep: 251 m lang, 2,2 m breed
    const wereld = { stoep: (x, z) => Math.abs(Math.hypot(x, z) - R) < B, hoogte: () => 0.12, ruimte: (x, z) => B - Math.abs(Math.hypot(x, z) - R) };
    const m = maakVoetgangers({ n: 60, wereld, zaad: 7, stoppen: false });
    const ctx = { speler: { x: 0, z: 0, y: 0.12, vx: 0, vz: 0 }, zicht: () => false, begin: true };
    const dt = 1 / 30, stil = new Map(); let minD = 9, maxStil = 0, ms = 0;
    for (let i = 0; i < 60 * 30; i++) {
      const t0 = performance.now(); m.stap(dt, ctx); ms += performance.now() - t0; ctx.begin = false;
      const L = m.lijst.filter(a => a.actief);
      for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) minD = Math.min(minD, Math.hypot(L[a].x - L[b].x, L[a].z - L[b].z));
      for (const a of L) { const s = a.v < 0.1 ? (stil.get(a.id) || 0) + dt : 0; stil.set(a.id, s); maxStil = Math.max(maxStil, s); assert.ok(wereld.stoep(a.x, a.z), 'op de stoep'); }
    }
    const overlap = Math.max(0, 2 * STRAAL - minD);
    verslag.menigte = { actief: m.lijst.filter(a => a.actief).length, overlapM: +overlap.toFixed(3), langstStilS: +maxStil.toFixed(2), msPerStap: +(ms / 1800).toFixed(3) };
    assert.strictEqual(verslag.menigte.actief, 60);
    assert.ok(overlap <= 0.15, `overlap ${overlap.toFixed(3)} m`);
    assert.ok(maxStil <= 3, `langst stil ${maxStil.toFixed(1)} s`);
  });

  await t.test('voorbijgangers ontwijken de speler en blijven buiten beeld komen en gaan', () => {
    const wereld = { stoep: (x, z) => Math.abs(z) < 1.5, hoogte: () => 0, ruimte: (x, z) => 1.5 - Math.abs(z) };   // rechte stoep
    const m = maakVoetgangers({ n: 30, wereld, zaad: 3, stoppen: false, rMin: 10, rMax: 40, rWeg: 50 });
    const sp = { x: 0, z: 0, y: 0, vx: 0, vz: 0 };
    const zicht = (x) => x > -5 && x < 25;                                  // "beeld" naar +x
    let minSp = 9;
    for (let i = 0; i < 40 * 30; i++) {
      sp.x += 1.5 / 30; sp.vx = 1.5;                                        // speler loopt over de stoep
      m.stap(1 / 30, { speler: sp, zicht, begin: i === 0 });
      for (const a of m.lijst) if (a.actief) minSp = Math.min(minSp, Math.hypot(a.x - sp.x, a.z - sp.z));
    }
    verslag.ontwijken = { dichtstbijSpelerM: +minSp.toFixed(2), gespawnd: m.info.gespawnd, weg: m.info.weg };
    assert.ok(minSp >= STRAAL + 0.3 - 0.02, `niemand door de speler (${minSp.toFixed(2)} m)`);
    assert.ok(m.info.weg > 0 && m.info.gespawnd > 30, 'mensen verdwijnen en komen terug');
  });

  await t.test('rennen bij 15 fps: 55 m in 10 s ± 3%', async () => {
    const { maakSpeler } = await import(W('proef/speler.js'));
    const { maakLus } = await import(W('kern/lus.js'));
    const { maakSystemen } = await import(W('kern/systemen.js'));
    const { maakMeten } = await import(W('kern/meten.js'));
    const THREE = await import(pathToFileURL(path.join(WORTEL, 'public', 'stad2', 'vendor', 'three.module.min.js')).href);
    const scene = new THREE.Scene(), mat = { persoon: new THREE.MeshBasicMaterial(), blob: new THREE.MeshBasicMaterial() };
    const bots = { beweeg(a, dx, dz) { a.x += dx; a.z += dz; } };
    const sp = maakSpeler({ scene, mat, bots, hoogteOp: () => 0, start: { x: 0, z: 0, ry: 0 } });
    const systemen = maakSystemen(), meten = maakMeten(), lus = maakLus(systemen, meten);
    systemen.voeg({ naam: 'invoer', fase: 'invoer', beeld() { sp.lees({ x: 0, y: 1, ren: true }, 0); } });
    systemen.voeg({ naam: 'speler', fase: 'sim', hz: 60, stap(dt) { sp.stap(dt); }, teken(a) { sp.tekenAlpha(a); } });
    for (let i = 0; i < 150; i++) lus.stapBeeld(1000 / 15);
    const afstand = Math.hypot(sp.nu.x, sp.nu.z);
    verslag.rennen15fps = +afstand.toFixed(2);
    assert.ok(Math.abs(afstand - 55) <= 55 * 0.03, `${afstand.toFixed(2)} m`);
  });
});
