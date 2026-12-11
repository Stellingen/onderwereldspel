// E2b · de wereld van /stad2 mooier en sneller: de open eisen van E2 opnieuw gemeten na plan B (kant-en-klare LOD0 in n).
//   1. koude start ≤ 4 s op 4G (9 Mbit/s, 150 ms, telefoon × 4), ≤ 2,2 MB vóór het eerste beeld
//   2. worker ≤ 15 ms p95 per n-bestand, telefoon × 4; gemeten met de lus op pauze (anders meet je SwiftShader, die beide
//      kernen opeist), met en zonder rem
//   3. eigen werk per beeld ≤ 50 ms tijdens 60 s rennen door de wijk (telefoon × 4), uploads in stukken
//   4. schermbeelden boven, derde, eerste, nacht op 390 × 844 en één op 1440 × 900 (STAD2_E2B_BEELD = map)
// Eerlijk: WebGL draait hier in software op een gedeelde machine met 2 kernen. Tijden zijn bovengrenzen; op een drukke
// machine kan een tijdseis "traag" falen zonder dat de code fout is (BOUWERS: melden als traag, grens niet aanpassen).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const { start } = require('../../scripts/stad2/serveer.js');

function laadPlaywright() {
  for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright', '/opt/node-tools/node_modules/playwright']) { try { return require(p); } catch { /* volgende */ } }
  return null;
}
const pw = laadPlaywright();
const BEELD = process.env.STAD2_E2B_BEELD || os.tmpdir();
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const TELEFOON = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
async function vrijePoort() { for (let p = 3262; p < 3299; p++) { try { return await start(p); } catch { /* bezet */ } } throw new Error('geen vrije poort'); }
const beelden = (page, n) => page.evaluate(n => new Promise(ok => { const doel = S2.lus.beeldNr + n; const kijk = () => S2.lus.beeldNr >= doel ? ok() : requestAnimationFrame(kijk); kijk(); }), n);
const p95 = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(1) : 0; };

async function open(browser, url, profiel, { rem = 0, netwerk = false } = {}) {
  const ctx = await browser.newContext(profiel);
  const page = await ctx.newPage();
  const fouten = [];
  page.on('pageerror', e => fouten.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU stall|GL Driver/.test(m.text())) fouten.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) fouten.push(`${r.status()} ${r.url()}`); });
  const cdp = await ctx.newCDPSession(page);
  if (rem) await cdp.send('Emulation.setCPUThrottlingRate', { rate: rem });
  if (netwerk) {
    await cdp.send('Network.enable'); await cdp.send('Network.clearBrowserCache');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 9e6 / 8, uploadThroughput: 750e3 / 8 });
  }
  await page.goto(url);
  await page.waitForFunction(() => window.S2?.klaar || window.S2_FOUT, null, { timeout: 240000 });
  assert.strictEqual(await page.evaluate(() => window.S2_FOUT || null), null, 'de stad start zonder fout');
  return { ctx, page, cdp, fouten };
}

test('stad2 E2b in de browser', { skip: pw ? false : 'Playwright niet gevonden', timeout: 1800000 }, async t => {
  const server = await vrijePoort();
  const browser = await pw.chromium.launch({ args: ARGS });
  const basis = `http://127.0.0.1:${server.poort}/stad2/stad.html?software=1&opnieuw=1`;
  const verslag = {};
  t.after(async () => { await browser.close(); await server.close(); console.log('# stad2 E2b metingen ' + JSON.stringify(verslag)); });

  await t.test('koude start op 4G (telefoon × 4): ≤ 4 s en ≤ 2,2 MB', async () => {
    const b0 = server.teller.bytes;
    const { ctx, page, fouten } = await open(browser, basis, TELEFOON, { rem: 4, netwerk: true });
    const w = await page.evaluate(() => ({ tijdlijn: S2.tijdlijn, laadMs: S2.laadMs }));
    const MB = (server.teller.bytes - b0) / 1048576;
    verslag.koud = { ms: w.tijdlijn.klaar, MB: +MB.toFixed(2), tijdlijn: w.tijdlijn };
    await ctx.close();
    assert.deepStrictEqual(fouten, [], 'geen fouten');
    assert.ok(MB <= 2.2, `${MB.toFixed(2)} MB vóór het eerste beeld`);
    assert.ok(w.tijdlijn.klaar <= 4000, `eerste beeld na ${w.tijdlijn.klaar} ms`);
  });

  await t.test('worker ≤ 15 ms p95 per n (telefoon × 4, lus op pauze)', async () => {
    const { ctx, page, cdp } = await open(browser, basis, TELEFOON);
    await page.evaluate(() => S2.pauze(true));
    const meet = () => page.evaluate(async () => {
      const w = new Worker(new URL('src/wereld/chunk-werker.js', location.href), { type: 'module' });
      const k = S2.wereld.kaart, lijst = Object.keys(k.bestanden).filter(f => f.startsWith('n/'));
      const werk = [], uitpak = [];
      for (let ronde = 0; ronde < 2; ronde++) for (const [i, f] of lijst.entries()) {
        const ms = await new Promise(ok => { w.onmessage = e => ok(e.data.ms); w.postMessage({ id: i, url: new URL(`chunks/${k.hash}/${f}`, location.href).href }); });
        if (ronde) { werk.push(ms.werk); uitpak.push(ms.uitpak); }
      }
      w.terminate(); return { werk, uitpak };
    });
    const zonder = await meet();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const met = await meet();
    await ctx.close();
    const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
    const remInWorker = med(met.werk) > 2 * med(zonder.werk);
    // raakt de rem de worker niet, dan rekenen we de tijd zonder rem × 4 (telefoon)
    const telefoonP95 = remInWorker ? p95(met.werk) : +(p95(zonder.werk) * 4).toFixed(1);
    verslag.worker = { zonderRem: { p95: p95(zonder.werk), uitpakP95: p95(zonder.uitpak) }, metRem: { p95: p95(met.werk) }, remInWorker, telefoonP95 };
    assert.ok(telefoonP95 <= 15, `worker p95 ${telefoonP95} ms (telefoon)`);
  });

  await t.test('60 s rennen: eigen werk per beeld ≤ 50 ms (telefoon × 4)', async () => {
    const { ctx, page, fouten } = await open(browser, basis, TELEFOON, { rem: 4 });
    await page.evaluate(() => {
      S2.cam.stand('derde', { direct: true }); S2.meten.resetMax(); window.__werkMax = 0; window.__werk = [];
      S2.systeem({ naam: 'test-werk', fase: 'hud', prio: 100, beeld() { const w = S2.meten.reeks('werk').laatst; window.__werk.push(w); if (w > window.__werkMax) window.__werkMax = w; } });
      // rennen (5,5 m/s) over de Regentengracht en de spaak naar buiten; de route zet de speler zelf neer
      const C = [600, 208], D = Math.PI / 180, route = [];
      for (let h = 100; h >= 30; h -= 2) route.push([C[0] + 175 * Math.cos(h * D), C[1] + 175 * Math.sin(h * D)]);
      for (let r = 175; r <= 294; r += 4) route.push([C[0] + r * Math.cos(30 * D), C[1] + r * Math.sin(30 * D)]);
      const L = []; for (let i = 1; i < route.length; i++) L.push(Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
      const sp = S2.speler; let s = 0; window.__loop = { t: 0, klaar: false };
      for (const q of S2.systemen.lijst) if (q.naam === 'speler') q.aan = false;
      S2.systeem({ naam: 'test-route', fase: 'sim', hz: 60, prio: 5, teken(a) { sp.tekenAlpha(a); }, stap(dt) {
        window.__loop.t += dt; s += 5.5 * dt; let i = 0, r = s; while (i < L.length && r > L[i]) { r -= L[i]; i++; }
        if (i >= L.length || window.__loop.t > 60) { window.__loop.klaar = true; return; }
        const a = route[i], b = route[i + 1], f = r / L[i], x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
        sp.vorige.copy(sp.nu); const y = S2.wereld.hoogteOp(x, z, sp.agent.y); Object.assign(sp.agent, { x, z, y }); sp.nu.set(x, y, z);
        sp.vx = (b[0] - a[0]) / L[i] * 5.5; sp.vz = (b[1] - a[1]) / L[i] * 5.5; sp.ry = Math.atan2(b[0] - a[0], -(b[1] - a[1])); S2.cam.st.kijkYaw = sp.ry;
      } });
    });
    await page.waitForFunction(() => window.__loop.klaar, null, { timeout: 900000, polling: 1000 });
    const r = await page.evaluate(() => { const w = S2.wereld; return { werkMax: +window.__werkMax.toFixed(1), werk: window.__werk.slice(), upload: w.st.upload.ms.slice(), laden: w.info().laden, gat: w.info().gat, max: S2.meten.max, prog: S2.renderer.renderer.info.programs.length, basis: S2.programmasBasis }; });
    await ctx.close();
    verslag.rennen = { werkMax: r.werkMax, werkP95: p95(r.werk), uploadP95: p95(r.upload), uploadMax: Math.max(0, ...r.upload), laden: r.laden, gat: r.gat, calls: r.max.totaalCalls, driehoeken: r.max.driehoeken, schaduw: r.max.schaduwDriehoeken, programmas: [r.basis, r.prog] };
    assert.deepStrictEqual(fouten, [], 'geen fouten');
    assert.strictEqual(r.gat, 0, 'nooit in een chunk zonder n');
    assert.ok(r.prog === r.basis && r.prog <= 24, `programma's ${r.basis} → ${r.prog}`);
    assert.ok(r.max.totaalCalls <= 95 && r.max.driehoeken <= 170000, `calls ${r.max.totaalCalls}, driehoeken ${r.max.driehoeken}`);
    assert.ok(r.werkMax <= 50, `eigen werk max ${r.werkMax} ms`);
  });

  await t.test('schermbeelden', async () => {
    const plekken = {
      boven: { x: 581.7, z: 382.0, ry: 1.92, yaw: 0.26, uur: 17.3, cam: 'boven' },
      derde: { x: 581.7, z: 382.0, ry: 1.92, yaw: 1.92, uur: 17.3, cam: 'derde' },
      eerste: { x: 581.7, z: 382.0, ry: 1.92, yaw: 1.92, uur: 17.3, cam: 'eerste' },
      nacht: { x: 581.7, z: 382.0, ry: 1.92, yaw: 1.92, uur: 22.5, cam: 'derde' },
    };
    verslag.beelden = [];
    for (const [profiel, achtervoegsel, lijst] of [[TELEFOON, '', Object.keys(plekken)], [DESKTOP, '-1440', ['derde']]]) {
      const { ctx, page } = await open(browser, basis, profiel);
      for (const naam of lijst) {
        const p = plekken[naam];
        await page.evaluate(p => {
          const sp = S2.speler, y = S2.wereld.hoogteOp(p.x, p.z, 0.5); Object.assign(sp.agent, { x: p.x, z: p.z, y }); sp.nu.set(p.x, y, p.z); sp.vorige.copy(sp.nu); sp.ry = sp.ryVorige = sp.ryDoel = p.ry;
          S2.cam.stand(p.cam, { direct: true }); S2.cam.st.kijkYaw = p.yaw; S2.cam.st.bovenYaw = S2.cam.st.bovenYawDoel = p.yaw; S2.cam.st.pitchEerste = 0.05; S2.zetTijd(p.uur);
        }, p);
        await page.waitForFunction(() => S2.wereld.info().inDeLucht === 0 && S2.wereld.info().wacht === 0, null, { timeout: 120000 });
        await beelden(page, 14);
        const f = path.join(BEELD, `stad2-e2b-${naam}${achtervoegsel}.png`);
        await page.screenshot({ path: f }); verslag.beelden.push(f);
      }
      await ctx.close();
    }
  });
});
