// E1 · De proefstraat speelbaar (04 bouwvolgorde M1 = BOUWPLAN E1). Controleert de eisen die in een browser te meten zijn:
//   1. telefoonprofiel (390 × 844, DPR 3, CPU × 4): ≤ 95 calls en ≤ 170 k driehoeken (+ ≤ 45 k schaduw, ≤ 160 GL-draws),
//      in alle drie de camerastanden, dag en nacht, in vier kijkrichtingen
//   2. invoer tot beeld ≤ 1 beeld + render: het effect van een toets of muisbeweging staat in het eerstvolgende beeld
//   3. `renderer.info.programs` gelijk na alle camerawissels (vloeiend, met V) en dag → nacht (T), en ≤ 24
//   4. contextherstel ≤ 2 s, daarna dezelfde programma's
//   5. de bovenstand kruipt niet zichtbaar: schermafbeelding-diff op spelresolutie bij lopen (2 m/s), met en zonder snap.
//      Besluit groepseigenaar: bovenstand orthografisch met snap op het spelpixelraster (was perspectief 34°/42°: 8,6%).
//   6. de overgang boven → derde mengt van orthografisch naar perspectief zonder sprong: de beeldhoogte op het draaipunt
//      loopt monotoon af, de camera is alleen in de bovenstand zelf orthografisch.
//   7. smalle straten (advies 08 §3.3): steeg (half de vrije breedte < 1,2 m) zet de schouder naar de ruime kant en de
//      pitch 8° hoger; krap (< 0,6 m) zet de camera op de schouder en het poppetje weg; terug bij 1,0 m.
// Plus één schermafbeelding (STAD2_BEELD, standaard in de tijdelijke map) om zelf te bekijken.
// WebGL draait hier in software (SwiftShader): calls, driehoeken, programma's en CPU-tijd zeggen iets; GPU-tijd en
// "30 fps op echte telefoons na 15 min" niet. Die horen bij de toestellentest (04 "Hoe we testen" 3).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const { start } = require('../../scripts/stad2/serveer.js');

function laadPlaywright() {
  for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright', '/opt/node-tools/node_modules/playwright']) {
    try { return require(p); } catch { /* volgende */ }
  }
  return null;
}
const pw = laadPlaywright();
const BEELD = process.env.STAD2_BEELD || path.join(os.tmpdir(), 'stad2-e1.png');
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const TELEFOON = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };

async function vrijePoort() {
  for (let p = 3231; p < 3299; p++) { try { return await start(p); } catch { /* bezet */ } }
  throw new Error('geen vrije poort tussen 3231 en 3299');
}

async function open(browser, url, profiel, cpuRem) {
  const ctx = await browser.newContext(profiel);
  const page = await ctx.newPage();
  const fouten = [];
  page.on('pageerror', e => fouten.push(e.message));
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  const cdp = await ctx.newCDPSession(page);
  if (cpuRem) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRem });
  await page.goto(url);
  await page.waitForFunction(() => window.S2?.klaar || window.S2_FOUT, null, { timeout: 180000 });
  const fout = await page.evaluate(() => window.S2_FOUT || null);
  assert.strictEqual(fout, null, 'de stad start zonder fout');
  return { ctx, page, fouten, cdp };
}
// wacht tot er n nieuwe beelden getekend zijn
const beelden = (page, n) => page.evaluate(n => new Promise(ok => { const doel = S2.lus.beeldNr + n; const kijk = () => S2.lus.beeldNr >= doel ? ok() : requestAnimationFrame(kijk); kijk(); }), n);

test('stad2 E1 in de browser', { skip: pw ? false : 'Playwright niet gevonden (geen afhankelijkheid van het project; zie eindverslag E1)', timeout: 900000 }, async t => {
  const server = await vrijePoort();
  const browser = await pw.chromium.launch({ args: ARGS });
  const basis = `http://127.0.0.1:${server.poort}/stad2/stad.html?software=1&opnieuw=1&wereld=straat`;
  const verslag = {};
  t.after(async () => { await browser.close(); await server.close(); console.log('# stad2 E1 metingen ' + JSON.stringify(verslag)); });

  await t.test('telefoonprofiel: budget, programma\'s, invoer, contextherstel, kruipen', async st => {
    const { ctx, page, fouten, cdp } = await open(browser, basis, TELEFOON, 4);
    st.after(() => ctx.close());
    const start = await page.evaluate(() => ({ stand: S2.standNaam, maat: S2.info().maat, basis: S2.programmasBasis, camera: S2.cam.huidige, fps: S2.lus.fps }));
    assert.strictEqual(start.stand, 'midden', 'telefoon begint op stand midden');
    assert.strictEqual(start.maat.w, 390, '390 spelpixels op de korte kant (gebroken schaal)');
    assert.strictEqual(start.camera, 'boven', 'staande telefoon begint in de bovenstand');
    assert.strictEqual(start.fps, 30, 'fps-plafond 30 op een telefoon');
    assert.ok(start.basis <= 24, `programma's ${start.basis} ≤ 24`);

    // 1. budget: drie standen × dag en nacht × vier kijkrichtingen, telkens met een schaduwupdate
    await page.evaluate(() => S2.meten.resetMax());
    for (const uur of [13, 2]) for (const stand of ['boven', 'derde', 'eerste']) for (const yaw of [0, 90, 180, 270]) {
      await page.evaluate(([uur, stand, yaw]) => {
        S2.cam.stand(stand, { direct: true }); const r = yaw * Math.PI / 180;
        S2.cam.st.kijkYaw = r; S2.cam.st.bovenYaw = S2.cam.st.bovenYawDoel = r; S2.zetTijd(uur);
      }, [uur, stand, yaw]);
      await beelden(page, 2);
    }
    const budget = await page.evaluate(() => ({ max: S2.meten.max, budget: { calls: S2.stand.calls, driehoeken: S2.stand.driehoeken, schaduw: S2.stand.schaduwDriehoeken, glDraws: S2.stand.glDraws } }));
    verslag.telefoonBudget = budget.max;
    assert.ok(budget.max.totaalCalls <= 95, `calls ${budget.max.totaalCalls} ≤ 95 (hoofd + schaduw + post)`);
    assert.ok(budget.max.driehoeken <= 170000, `driehoeken hoofdpas ${budget.max.driehoeken} ≤ 170 k`);
    assert.ok(budget.max.schaduwDriehoeken <= 45000, `driehoeken schaduw ${budget.max.schaduwDriehoeken} ≤ 45 k`);
    assert.ok(budget.max.glDraws <= 160, `GL-draws ${budget.max.glDraws} ≤ 160`);
    assert.ok(budget.max.schaduwCalls > 0, 'de schaduwpas is in de meting meegenomen');

    // 3. programma's: vloeiend wisselen met V (zes keer: alle overgangen heen en terug) en dag → nacht met T
    await page.evaluate(() => { S2.cam.stand('boven', { direct: true }); S2.zetTijd(13); });
    await beelden(page, 2);
    const voor = await page.evaluate(() => S2.renderer.renderer.info.programs.length);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press(i % 2 ? 'Shift+KeyV' : 'KeyV');
      await beelden(page, 1);
      await page.waitForFunction(() => !S2.cam.inOvergang, null, { timeout: 60000 });
      await beelden(page, 1);
    }
    for (let i = 0; i < 5; i++) { await page.keyboard.press('KeyT'); await beelden(page, 2); }   // middag → avond → blauw → nacht → ochtend
    const na = await page.evaluate(() => S2.renderer.renderer.info.programs.length);
    verslag.programmas = { basis: start.basis, voor, na };
    assert.strictEqual(voor, start.basis, 'programma\'s gelijk na het budgetrondje');
    assert.strictEqual(na, voor, `programma's gelijk na alle camerawissels en dag → nacht (${voor} → ${na})`);

    // 2. invoer tot beeld: toets W, vijf keer, telkens los en opnieuw; en een tik die binnen één beeld neer en op gaat
    await page.evaluate(() => { S2.cam.stand('derde', { direct: true }); S2.meten.latentie.length = 0; });
    await beelden(page, 2);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.down('KeyW'); await beelden(page, 3); await page.keyboard.up('KeyW'); await beelden(page, 8);
    }
    const voorTik = await page.evaluate(() => S2.speler.verplaatst);
    // down en up in dezelfde taak: de toets is vóór het volgende beeld al weer los
    await page.evaluate(() => { for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code: 'KeyS', key: 's', bubbles: true })); });
    await beelden(page, 4);
    const lat = await page.evaluate(() => ({ l: S2.meten.latentie.filter(x => x.soort === 'lopen'), interval: S2.meten.p95('interval'), werk: S2.meten.p95('werk'), na: S2.speler.verplaatst }));
    verslag.telefoonInvoer = { beelden: lat.l.map(x => x.beelden), ms: lat.l.map(x => x.ms), intervalP95: lat.interval, werkP95: lat.werk };
    assert.ok(lat.l.length >= 6, `alle drukken gemeten (${lat.l.length})`);
    assert.ok(lat.l.every(x => x.beelden === 0), `effect in het eerstvolgende beeld: ${JSON.stringify(lat.l.map(x => x.beelden))}`);
    assert.ok(lat.na > voorTik, 'een tik binnen één beeld gaat niet verloren');

    // 4. contextherstel
    await page.evaluate(() => { S2.context.st.test = true; S2.context.verlies(300); });
    await page.waitForFunction(() => S2.context.st.hersteld.length > 0, null, { timeout: 30000 });
    await beelden(page, 2);
    const herstel = await page.evaluate(() => ({ h: S2.context.st.hersteld[0], programs: S2.renderer.renderer.info.programs.length }));
    verslag.contextherstel = herstel;
    assert.ok(herstel.h.msNaTerug <= 2000, `herstel ${herstel.h.msNaTerug} ms ≤ 2 s`);
    assert.strictEqual(herstel.programs, start.basis, 'na herstel dezelfde programma\'s');

    // 5. kruipen in de bovenstand: lus met de hand, water stil, 2 m/s lopen, beelden op spelresolutie
    const meet = async snap => page.evaluate(async snap => {
      S2.lus.handmatig(true);
      for (const s of S2.systemen.lijst) if (s.naam === 'water') s.aan = false;
      S2.cam.st.snap = snap; S2.cam.stand('boven', { direct: true }); S2.zetTijd(13);
      // langs de stoep naar het oosten lopen, camera erachter (bovenyaw 90°)
      const sp = S2.speler, st = S2.straat.start; Object.assign(sp.agent, { x: st.x - 20, z: st.z }); sp.nu.set(st.x - 20, sp.agent.y, st.z); sp.vorige.copy(sp.nu); sp.vx = sp.vz = 0;
      S2.cam.st.bovenYaw = S2.cam.st.bovenYawDoel = Math.PI / 2;
      S2.invoer.allesLos(); S2.invoer.druk('vooruit', performance.now(), 'test');
      for (let i = 0; i < 40; i++) S2.lus.stapBeeld(1000 / 30);   // op gang komen, camera volgt
      const uit = [];
      for (let i = 0; i < 12; i++) {
        const p = S2.vang(); S2.lus.stapBeeld(1000 / 30); const b = await p;
        uit.push({ w: b.w, h: b.h, px: b.px, speler: [S2.licht.U.uDoorSpeler.value.x, S2.licht.U.uDoorSpeler.value.y] });
      }
      // vergelijken in de pagina (zonder CPU-rem), alleen de uitkomst gaat terug
      const r = []; for (let i = 1; i < uit.length; i++) r.push(verschuiving(uit[i - 1], uit[i]));
      S2.invoer.laatLos('vooruit');
      for (const s of S2.systemen.lijst) if (s.naam === 'water') s.aan = true;
      S2.cam.st.snap = true; S2.lus.handmatig(false);
      return r;
    }, snap);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.addScriptTag({ content: verschuiving.toString() });
    const met = await meet(true), zonder = await meet(false);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const gem = a => a.reduce((s, x) => s + x.rest, 0) / a.length;
    verslag.kruipen = { metSnap: +gem(met).toFixed(4), zonderSnap: +gem(zonder).toFixed(4), verschuivingen: met.map(x => x.dx + ',' + x.dy) };
    // rest = deel van de vaste pixels dat na de beste verschuiving in hele spelpixels nog verandert
    assert.ok(met.some(x => x.dx !== 0 || x.dy !== 0), 'het beeld schuift mee met de speler');

    // CPU per beeld onder 4 × CPU-rem (eerlijk: software-WebGL, geen GPU-tijd)
    await beelden(page, 20);
    verslag.telefoonCpu = await page.evaluate(() => ({ werk: S2.meten.alles().werk, tekenen: S2.meten.alles().tekenen, camera: S2.meten.alles().camera, gpuMB: S2.info().gpuMB }));
    assert.deepStrictEqual(fouten.filter(f => !/GPU stall|GL Driver/.test(f)), [], 'geen fouten in de console');
  });

  // Orthografisch met snap: alles in beeld schuift per stap een heel aantal spelpixels. Wat dan nog verandert zijn lichtjes
  // en schaduwranden van de speler zelf; de eis is ≤ 2% (was 8,6% in perspectief), en snap moet duidelijk helpen.
  await t.test('bovenstand kruipt niet zichtbaar: ≤ 2% van de vaste pixels verandert per stap', () => {
    assert.ok(verslag.kruipen, 'kruipen is gemeten');
    assert.ok(verslag.kruipen.metSnap <= 0.02, `met snap ${(verslag.kruipen.metSnap * 100).toFixed(2)}%`);
    assert.ok(verslag.kruipen.metSnap < verslag.kruipen.zonderSnap / 2, `snap helpt (${verslag.kruipen.metSnap} tegen ${verslag.kruipen.zonderSnap})`);
  });

  await t.test('overgang orthografisch ↔ perspectief en smalle straten', async st => {
    const { ctx, page, fouten } = await open(browser, basis, TELEFOON, 0);
    st.after(() => ctx.close());
    // 6. overgang boven → derde met de lus met de hand: elke stap de beeldhoogte op het draaipunt
    const o = await page.evaluate(() => {
      S2.lus.handmatig(true); S2.cam.stand('boven', { direct: true });
      for (let i = 0; i < 5; i++) S2.lus.stapBeeld(1000 / 30);
      const voor = { ortho: S2.cam.camera.isOrthographicCamera };
      S2.cam.stand('derde'); const rij = [];
      for (let i = 0; i < 30 && (S2.cam.inOvergang || i === 0); i++) {
        S2.lus.stapBeeld(1000 / 30); const m = S2.cam.mix;
        rij.push({ H: 2 * m.afstand * Math.tan(m.vfov * Math.PI / 360), ortho: S2.cam.camera.isOrthographicCamera, fov: m.vfov });
      }
      const na = { ortho: S2.cam.camera.isOrthographicCamera, programs: S2.renderer.renderer.info.programs.length };
      S2.lus.handmatig(false);
      return { voor, rij, na };
    });
    assert.ok(o.voor.ortho, 'bovenstand is orthografisch');
    assert.ok(!o.na.ortho, 'derde persoon is perspectief');
    assert.ok(o.rij.length >= 15, `overgang duurt ±0,6 s (${o.rij.length} beelden)`);
    assert.ok(o.rij.every(r => !r.ortho), 'tijdens de overgang perspectief (vanaf 0,5°)');
    for (let i = 1; i < o.rij.length; i++) assert.ok(o.rij[i].H <= o.rij[i - 1].H + 1e-6, `beeldhoogte loopt monotoon af (${o.rij[i - 1].H.toFixed(2)} → ${o.rij[i].H.toFixed(2)})`);
    assert.ok(o.rij[0].fov < 2, `begint bijna orthografisch (${o.rij[0].fov.toFixed(2)}°)`);
    verslag.overgang = { beelden: o.rij.length, H0: +o.rij[0].H.toFixed(2), H1: +o.rij[o.rij.length - 1].H.toFixed(2), programs: o.na.programs };

    // 7. steeg en krap met twee losse lijnen op de rijbaan, kijkend naar het oosten (rechts = +z)
    const stg = await page.evaluate(() => {
      S2.lus.handmatig(true); S2.cam.stand('derde', { direct: true });
      const sp = S2.speler, x = S2.straat.start.x, z = S2.straat.start.z - 3.0;
      Object.assign(sp.agent, { x, z }); sp.nu.set(x, sp.agent.y, z); sp.vorige.copy(sp.nu); sp.vx = sp.vz = 0;
      S2.cam.st.kijkYaw = Math.PI / 2; S2.cam.st.schouderKant = -1; S2.cam.st.botsAfstand = 99;
      const stap = n => { for (let i = 0; i < n; i++) S2.lus.stapBeeld(1000 / 30); };
      const lees = () => ({ steeg: S2.cam.st.steeg, krap: S2.cam.st.krap, half: +S2.cam.st.vrij.half.toFixed(2), schouder: +S2.cam.mix.schouder.toFixed(3),
        pitch: +(S2.cam.mix.pitch * 180 / Math.PI).toFixed(1), verborgen: S2.cam.st.spelerVerborgen,
        afstand: +S2.cam.camera.position.distanceTo(S2.cam.st.piv.derde).toFixed(2) });
      stap(20); const open = lees();
      // steeg: links 0,9 m, rechts 1,3 m tot de lijn
      let a = S2.bots.lijn(x - 30, z - 0.9, x + 30, z - 0.9, -1, 10), b = S2.bots.lijn(x - 30, z + 1.3, x + 30, z + 1.3, -1, 10);
      stap(30); const steeg = lees();
      S2.bots.weg(a); S2.bots.weg(b);
      // krap: 0,55 m aan elke kant
      a = S2.bots.lijn(x - 30, z - 0.55, x + 30, z - 0.55, -1, 10); b = S2.bots.lijn(x - 30, z + 0.55, x + 30, z + 0.55, -1, 10);
      stap(30); const krap = lees();
      // iets breder (0,8 m): blijft krap door de hysterese
      S2.bots.weg(a); S2.bots.weg(b);
      a = S2.bots.lijn(x - 30, z - 1.0, x + 30, z - 1.0, -1, 10); b = S2.bots.lijn(x - 30, z + 1.0, x + 30, z + 1.0, -1, 10);
      stap(10); const hyst = lees();
      S2.bots.weg(a); S2.bots.weg(b);
      stap(40); const terug = lees();
      S2.cam.st.schouderKant = 1; S2.lus.handmatig(false);
      return { open, steeg, krap, hyst, terug };
    });
    verslag.steeg = stg;
    assert.ok(!stg.open.steeg && !stg.open.krap && stg.open.schouder < 0, `open straat: schouder links zoals gekozen (${JSON.stringify(stg.open)})`);
    assert.ok(stg.steeg.steeg && !stg.steeg.krap, `steeg herkend (${JSON.stringify(stg.steeg)})`);
    assert.ok(stg.steeg.schouder > 0 && stg.steeg.schouder <= 1.3, `schouder naar de ruime kant (${stg.steeg.schouder})`);
    assert.ok(stg.steeg.pitch > stg.open.pitch + 6, `pitch ±8° hoger in de steeg (${stg.open.pitch} → ${stg.steeg.pitch})`);
    assert.ok(stg.krap.krap && stg.krap.verborgen && stg.krap.afstand < 0.5, `krap: camera op de schouder, poppetje weg (${JSON.stringify(stg.krap)})`);
    assert.ok(stg.hyst.krap, `hysterese: bij 0,78 m nog krap (${JSON.stringify(stg.hyst)})`);
    assert.ok(!stg.terug.krap && !stg.terug.steeg && !stg.terug.verborgen && stg.terug.afstand > 2.5, `terug in de open straat (${JSON.stringify(stg.terug)})`);
    assert.deepStrictEqual(fouten.filter(f => !/GPU stall|GL Driver/.test(f)), [], 'geen fouten in de console');
  });

  await t.test('desktop: stand hoog, muis-kijken in het eerstvolgende beeld, programma\'s gelijk, schermafbeelding', async st => {
    const { ctx, page, fouten } = await open(browser, basis, DESKTOP, 0);
    st.after(() => ctx.close());
    const start = await page.evaluate(() => ({ stand: S2.standNaam, maat: S2.info().maat, basis: S2.programmasBasis, camera: S2.cam.huidige }));
    assert.strictEqual(start.stand, 'hoog');
    assert.strictEqual(start.maat.k, 2, 'heel getal k op desktop (720 / 450 → 2)');
    assert.strictEqual(start.camera, 'derde', 'desktop begint in derde persoon');
    // muis slepen (zonder pointer lock in headless): kijken wordt per beeld toegepast
    // headless levert onder pointer lock geen movementX; de test kijkt daarom met slepen (de terugval zonder lock)
    await page.evaluate(() => { S2.invoer.wilLock = () => false; S2.meten.latentie.length = 0; });
    await page.mouse.move(640, 360); await page.mouse.down();
    for (let i = 0; i < 6; i++) { await page.mouse.move(640 + (i + 1) * 15, 360 + (i % 2 ? 4 : -4)); await beelden(page, 2); }
    await page.mouse.up();
    const lat = await page.evaluate(() => S2.meten.latentie.filter(x => x.soort === 'kijk'));
    verslag.desktopKijk = { beelden: lat.map(x => x.beelden), ms: lat.map(x => x.ms) };
    assert.ok(lat.length >= 5, `kijkbewegingen gemeten (${lat.length})`);
    assert.ok(lat.every(x => x.beelden === 0), 'kijken staat in het eerstvolgende beeld');
    // wissels met V en T op stand hoog
    for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyV'); await beelden(page, 1); await page.waitForFunction(() => !S2.cam.inOvergang); await beelden(page, 1); }
    for (let i = 0; i < 5; i++) { await page.keyboard.press('KeyT'); await beelden(page, 2); }
    const na = await page.evaluate(() => ({ programs: S2.renderer.renderer.info.programs.length, max: S2.meten.max, werk: S2.meten.alles().werk }));
    verslag.desktop = { basis: start.basis, na: na.programs, max: na.max, werk: na.werk };
    assert.strictEqual(na.programs, start.basis, 'programma\'s gelijk op stand hoog');
    assert.ok(na.max.totaalCalls <= 125 && na.max.driehoeken <= 330000, 'binnen het budget van hoog');
    assert.deepStrictEqual(fouten.filter(f => !/GPU stall|GL Driver/.test(f)), [], 'geen fouten in de console');
  });

  await t.test('schermafbeelding: telefoon, achter de speler, blauwe uur', async st => {
    const { ctx, page } = await open(browser, basis, TELEFOON, 0);
    st.after(() => ctx.close());
    await page.evaluate(() => { S2.cam.stand('derde', { direct: true }); S2.cam.st.kijkYaw = Math.PI / 2 + 0.35; S2.zetTijd(21.6); });
    await beelden(page, 4);
    await page.screenshot({ path: BEELD });
    verslag.beeld = BEELD;
  });
});

// Kruipen meten: het beeld in blokken van 16 × 16 spelpixels; per blok de beste verschuiving in hele spelpixels (|d| ≤ 3).
// Door het perspectief schuift elk deel van het beeld iets anders (parallax), maar binnen een blok is dat één verschuiving.
// rest = deel van de vergeleken pixels dat ook na die beste verschuiving nog verandert: randen en texels die van vorm
// veranderen, dus kruipen. De speler en de doorkijkcirkel eromheen tellen niet mee (die bewegen echt).
function verschuiving(a, b) {
  const { w, h } = a, A = a.px, B = b.px, cx = b.speler[0], cy = b.speler[1], r2 = (0.16 * h) ** 2, rand = 4, BL = 16;
  let n = 0, anders = 0; const tel = {};
  for (let by = rand; by + BL <= h - rand; by += BL) for (let bx = rand; bx + BL <= w - rand; bx += BL) {
    if ((bx + BL / 2 - cx) ** 2 + (by + BL / 2 - cy) ** 2 < r2) continue;
    let beste = 1e9, bd = '0,0';
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      let m = 0;
      for (let y = by; y < by + BL; y++) for (let x = bx; x < bx + BL; x++) {
        const i = (y * w + x) * 4, j = ((y - dy) * w + (x - dx)) * 4;
        if (Math.abs(A[j] - B[i]) + Math.abs(A[j + 1] - B[i + 1]) + Math.abs(A[j + 2] - B[i + 2]) > 30) m++;
        if (m >= beste) break;
      }
      if (m < beste) { beste = m; bd = dx + ',' + dy; }
    }
    n += BL * BL; anders += beste; tel[bd] = (tel[bd] || 0) + 1;
  }
  const meest = Object.entries(tel).sort((p, q) => q[1] - p[1])[0][0].split(',').map(Number);
  return { rest: anders / n, dx: meest[0], dy: meest[1] };
}
