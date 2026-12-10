// meetscript pixelstad (alleen lokaal)
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname;
const TOK = fs.readFileSync(OUT + '/tok', 'utf8').trim();
const mode = process.argv[2] || 'desk';          // desk | phone
const throttle = +(process.argv[3] || 1);
const shots = process.argv[4] === 'shots';
const prof = process.argv[5] === 'prof';
const path = process.argv[6] || '/stad';
const log = (...a) => console.log(...a);

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  const ctxOpt = mode === 'phone'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36' }
    : { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext(ctxOpt);
  await ctx.addInitScript(t => {
    try { localStorage.setItem('ow_token', t); localStorage.setItem('stad_visits', '9'); localStorage.setItem('ow_mode', 'stad'); sessionStorage.setItem('ow_mode', 'stad'); } catch (e) {}
    // frame-meting: rAF-callbacks timen
    const raf0 = window.requestAnimationFrame.bind(window);
    window.__F = { n: 0, js: [], t: [], on: false };
    window.requestAnimationFrame = cb => raf0(ts => { const a = performance.now(); cb(ts); const b = performance.now(); if (window.__F.on) { window.__F.js.push(b - a); window.__F.t.push(a); } });
    // timers tellen
    const si = window.setInterval, st = window.setTimeout;
    window.__TM = { iv: 0, to: 0, ivFire: 0, toFire: 0, ivMs: 0, toMs: 0, on: false };
    window.__TM.by = {};
    window.setInterval = (fn, ms, ...r) => { window.__TM.iv++; let src = '?'; try { const l = (new Error().stack || '').split('\n')[2] || ''; const m = l.match(/\/([\w.-]+\.js)[^:]*:(\d+)/); if (m) src = m[1] + ':' + m[2] } catch (e) {} const key = src + ' @' + ms; return si(function () { if (window.__TM.on) { window.__TM.ivFire++; const a = performance.now(); try { return typeof fn === 'function' ? fn.apply(this, arguments) : eval(fn) } finally { const d = performance.now() - a; window.__TM.ivMs += d; const b = window.__TM.by[key] || (window.__TM.by[key] = { n: 0, ms: 0, max: 0 }); b.n++; b.ms += d; if (d > b.max) b.max = d } } return typeof fn === 'function' ? fn.apply(this, arguments) : eval(fn) }, ms, ...r) };
    window.setTimeout = (fn, ms, ...r) => { window.__TM.to++; return st(function () { if (window.__TM.on) { window.__TM.toFire++; const a = performance.now(); try { return typeof fn === 'function' ? fn.apply(this, arguments) : 0 } finally { window.__TM.toMs += performance.now() - a } } return typeof fn === 'function' ? fn.apply(this, arguments) : 0 }, ms, ...r) };
  }, TOK);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  const cdp = await ctx.newCDPSession(page);
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:3100' + path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.STAD && STAD.ready && !document.getElementById('boot'), null, { timeout: 240000 });
  const tReady = Date.now() - t0;
  log(`[${mode} x${throttle}] laadtijd tot STAD.ready: ${tReady} ms`);
  // modals/overlays weg
  await page.waitForTimeout(4000);
  for (let i = 0; i < 4; i++) { const t = await page.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.offsetParent && /^(Overslaan|Sluiten|Later|Begrepen|Stad|Op pad)/i.test(b.textContent.trim())); if (x) { x.click(); return x.textContent.trim() } return null }); if (!t) break; log('weggeklikt:', t); await page.waitForTimeout(800) }
  log('paused?', await page.evaluate(() => STAD.paused));
  await page.evaluate(() => { document.querySelectorAll('.sc-ov').forEach(e => e.remove()); try { const m = document.getElementById('modal'); if (m) m.hidden = true } catch (e) {} });
  const info0 = await page.evaluate(() => {
    const r = STAD.renderer(), sc = STAD.scene();
    let meshes = 0, inst = 0, tris = 0, vis = 0; sc.traverse(o => { if (o.isMesh) { meshes++; if (o.isInstancedMesh) inst++; if (o.visible) vis++; const g = o.geometry; if (g) { tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? Math.max(1, o.count) : 1) } } });
    const cv = r.domElement;
    const mem = performance.memory ? { used: Math.round(performance.memory.usedJSHeapSize / 1e6), total: Math.round(performance.memory.totalJSHeapSize / 1e6) } : null;
    const texs = []; sc.traverse(o => { const m = o.material; if (m && m.map && m.map.image && m.map.image.width) texs.push(m.map.image.width + 'x' + m.map.image.height) });
    const city = STAD.city; const cityTris = city && city.geometry ? city.geometry.attributes.position.count / 3 : 0;
    return { canvas: cv.width + 'x' + cv.height, css: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio, pix: STAD.pix, perf: STAD.perf && STAD.perf(), meshes, inst, vis, sceneTris: Math.round(tris), cityTris, mem, glmem: r.info.memory, progs: r.info.programs ? r.info.programs.length : 0, bigTex: [...new Set(texs)].filter(s => +s.split('x')[0] >= 512), shadowMap: r.shadowMap.enabled, scripts: document.scripts.length, domNodes: document.getElementsByTagName('*').length };
  });
  log(JSON.stringify(info0));
  async function measure(label, secs, extra) {
    await page.evaluate(() => { const r = STAD.renderer(); r.info.autoReset = false; window.__RI = { calls: [], tris: [] };
      if (!window.__wrapped) { window.__wrapped = 1; const raf0 = window.requestAnimationFrame; window.requestAnimationFrame = cb => raf0(ts => { const ri = STAD.renderer().info.render; if (window.__F.on && ri.calls) { window.__RI.calls.push(ri.calls); window.__RI.tris.push(ri.triangles) } STAD.renderer().info.reset(); cb(ts) }) }
      window.__F.js = []; window.__F.t = []; window.__F.on = true; window.__TM.ivFire = window.__TM.toFire = window.__TM.ivMs = window.__TM.toMs = 0; window.__TM.by = {}; window.__TM.on = true; window.__LT = []; try { if (!window.__lto) { window.__lto = new PerformanceObserver(l => { for (const e of l.getEntries()) window.__LT.push(e.duration) }); window.__lto.observe({ type: 'longtask', buffered: false }) } } catch (e) {} });
    if (extra) await extra();
    await page.waitForTimeout(secs * 1000);
    const r = await page.evaluate(() => { window.__F.on = false; window.__TM.on = false; const t = window.__F.t, js = window.__F.js; const iv = []; for (let i = 1; i < t.length; i++) iv.push(t[i] - t[i - 1]); iv.sort((a, b) => a - b); const js2 = js.slice().sort((a, b) => a - b);
      const q = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0; const span = (t[t.length - 1] - t[0]) / 1000;
      const C = window.__RI.calls.slice().sort((a, b) => a - b), T = window.__RI.tris.slice().sort((a, b) => a - b);
      return { fps: +((t.length - 1) / span).toFixed(1), frames: t.length, p50: +q(iv, .5).toFixed(1), p95: +q(iv, .95).toFixed(1), max: +(iv[iv.length - 1] || 0).toFixed(0), over50: iv.filter(x => x > 50).length, jsP50: +q(js2, .5).toFixed(1), jsP95: +q(js2, .95).toFixed(1),
        calls: q(C, .5), callsMax: C[C.length - 1], tris: q(T, .5), trisMax: T[T.length - 1], perf: STAD.perf(), canvas: STAD.renderer().domElement.width + 'x' + STAD.renderer().domElement.height,
        timers: { ivPerS: +(window.__TM.ivFire / span).toFixed(1), ivMsPerS: +(window.__TM.ivMs / span).toFixed(1), toPerS: +(window.__TM.toFire / span).toFixed(1), toMsPerS: +(window.__TM.toMs / span).toFixed(1) }, longtasks: window.__LT.length, longMs: Math.round(window.__LT.reduce((a, b) => a + b, 0)),
        heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null, gl: STAD.renderer().info.memory, P: { x: +STAD.P.x.toFixed(0), z: +STAD.P.z.toFixed(0) } } });
    log(label, JSON.stringify(r));
    log('  timers (bron @periode: keer, ms totaal, max ms):', JSON.stringify(await page.evaluate(() => Object.entries(window.__TM.by).filter(([k, v]) => v.ms > 2).sort((a, b) => b[1].ms - a[1].ms).slice(0, 10).map(([k, v]) => k + ' ' + v.n + 'x ' + v.ms.toFixed(0) + 'ms max' + v.max.toFixed(0)))));
    return r;
  }
  // CPU-tijd per onderdeel (alleen meten): renderer.render, G.onFrame-keten, verkeer, npc-brein
  await page.evaluate(() => { const G = STAD, r = G.renderer(); window.__PT = { render: 0, post: 0, onFrame: 0, car: 0, npc: 0, mission: 0, n: 0 };
    const w = (o, k, slot) => { const f = o[k]; if (typeof f !== 'function') return; o[k] = function () { const a = performance.now(); try { return f.apply(this, arguments) } finally { window.__PT[slot] += performance.now() - a } } };
    const rr = r.render.bind(r); r.render = (s, c) => { const a = performance.now(); try { return rr(s, c) } finally { window.__PT[c && c.isOrthographicCamera ? 'post' : 'render'] += performance.now() - a; if (!(c && c.isOrthographicCamera)) window.__PT.n++ } };
    w(G, 'onFrame', 'onFrame'); w(G, 'carStep', 'car'); w(G, 'npcBrain', 'npc'); w(G, 'missionStep', 'mission'); });
  await measure('boven-stil', 8);
  log('CPU per getekend beeld (ms):', JSON.stringify(await page.evaluate(() => { const p = window.__PT, n = Math.max(1, p.n); const o = {}; for (const k in p) if (k !== 'n') o[k] = +(p[k] / n).toFixed(2); o.beelden = p.n; return o })));
  await page.evaluate(() => { const a = STAD_MAP.A.boulevard; STAD.teleport(60, a.z); STAD.yawT = STAD.yaw = 0; });
  await page.waitForTimeout(1500);
  await measure('boven-lopen', 8, async () => { await page.keyboard.down('d'); await page.keyboard.down('Shift'); });
  await page.keyboard.up('d'); await page.keyboard.up('Shift');
  await page.evaluate(() => STAD.setCam('achter', true));
  await page.waitForTimeout(1500);
  await page.evaluate(() => { STAD.yawT = STAD.yaw = -Math.PI / 2; });
  await measure('achter-lopen', 8, async () => { await page.keyboard.down('w'); });
  await page.keyboard.up('w');
  await page.evaluate(() => STAD.setCam('ogen', true));
  await page.waitForTimeout(1500);
  await measure('ogen-stil', 6);
  if (prof) {
    await page.evaluate(() => STAD.setCam('boven', true));
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
    await page.keyboard.down('w'); await page.waitForTimeout(6000); await page.keyboard.up('w');
    const { profile } = await cdp.send('Profiler.stop');
    const self = {}; const dt = profile.timeDeltas; const byId = {}; profile.nodes.forEach(n => byId[n.id] = n);
    const cnt = {}; profile.samples.forEach((s, i) => { cnt[s] = (cnt[s] || 0) + (dt[i] || 0) });
    let tot = 0; for (const id in cnt) { const n = byId[id]; const cf = n.callFrame; const k = (cf.functionName || '(anon)') + ' ' + (cf.url || '').replace(/^.*\//, '').replace(/\?.*/, '') + ':' + (cf.lineNumber + 1); self[k] = (self[k] || 0) + cnt[id]; tot += cnt[id] }
    const byFile = {}; for (const k in self) { const f = k.split(' ')[1] ? k.split(' ')[1].split(':')[0] : '?'; byFile[f] = (byFile[f] || 0) + self[k] }
    log('PROFIEL totaal ms', Math.round(tot / 1000));
    Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, v]) => log('  ', (v / tot * 100).toFixed(1) + '%', k));
    log('per bestand:'); Object.entries(byFile).sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k, v]) => log('  ', (v / tot * 100).toFixed(1) + '%', k));
  }
  if (shots) {
    const S = async (n) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/${mode}-${n}.png` }); };
    await page.evaluate(() => { STAD.setCam('boven', true); STAD.forceDay = 1; STAD.applyLight(); });
    await S('boven-dag');
    await page.evaluate(() => { STAD.distT = 18; }); await S('boven-dichtbij');
    await page.evaluate(() => { STAD.distT = 46; STAD.forceDay = 0; STAD.applyLight(); }); await S('boven-nacht');
    await page.evaluate(() => { STAD.forceDay = 1; STAD.applyLight(); STAD.setCam('achter', true); }); await S('achter-dag');
    await page.evaluate(() => { STAD.setCam('ogen', true); }); await S('ogen-dag');
    await page.evaluate(() => { STAD.forceDay = 0; STAD.applyLight(); }); await S('ogen-nacht');
    // schaal: speler naast politieauto's voor het bureau en bij een deur
    await page.evaluate(() => { const M = STAD_MAP, pol = M.placeById('politie'); STAD.teleport((pol.x0 + pol.x1) / 2 + 8, pol.z1 + 7.2); STAD.P.ry = Math.PI / 2; STAD.setCam('achter', true); STAD.yawT = STAD.yaw = Math.PI / 2 + .35; STAD.camC.pitchT = STAD.camC.pitch = .15; });
    await S('schaal-auto');
    await page.evaluate(() => { STAD.setCam('boven', true); STAD.distT = 16; }); await S('schaal-auto-boven');
    const dims = await page.evaluate(() => { const sc = STAD.scene(), TH = window.THREE; const out = {}; const box = new TH.Box3(); const av = []; sc.traverse(o => { if (o.isGroup && o.children.length > 3 && o.visible && Math.hypot(o.position.x - STAD.P.x, o.position.z - STAD.P.z) < .5) av.push(o) }); if (av[0]) { box.setFromObject(av[0]); out.avatarH = +(box.max.y - box.min.y).toFixed(2); out.avatarW = +(box.max.x - box.min.x).toFixed(2) } return out });
    log('maten:', JSON.stringify(dims));
    await page.evaluate(() => { STAD.distT = 46; STAD.setCam('boven', true); STAD.forceDay = null; STAD.applyLight(); });
  }
  log('fouten:', errs.slice(0, 15).join(' | '));
  await browser.close();
})().catch(e => { console.error('MISLUKT', e.message); process.exit(1) });
