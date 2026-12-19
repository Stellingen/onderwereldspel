'use strict';
// Hulp voor de tests van de klus-minigames lock, lookout en call (M1-13 tot M1-15). Geen testbestand zelf (geen .test.js).
// Dezelfde werkwijze als tests/speel/mg/raamwerk.test.js: in Node de logica met de kern van het raamwerk in een vm zonder
// DOM; in Chromium op de nep-klok van Playwright met het eigen personage van een testaccount (T-shirt in de testkleur).
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..', '..');
const TABEL = require(path.join(ROOT, 'gedeeld/mg/tabel.js'));
const PERSOON = require(path.join(ROOT, 'gedeeld/persoon/persoon.js'));

// De testkleur. Tot 18 december droeg het testpersonage een beanie in de testkleur uit zijn eigen personage; de man van nu
// neemt geen hoofdbedekking meer uit het personage (kleding komt uit de kast). Daarom krijgt alleen het testpersonage
// testkleding (OW.Persoon.testkleding, voor zijn eigen sleutel en alleen zolang de kast van het testaccount leeg is): een
// T-shirt in een kleur die nergens in het spel voorkomt. Een ander personage op hetzelfde account draagt de startkleren.
const TESTKLEUR = '#00ff7f';
const TESTKLEDING = { boven: 'tee', bovenKleur: TESTKLEUR, onder: 'jeans', onderKleur: 'marine', schoen: 'sneaker', schoenKleur: 'zwart' };
const TESTPERSOON = PERSOON.maak({ figuur: 'v', bouw: 'gemiddeld', huid: 'h06', kapsel: 'knot', haarkleur: 'zwart' });
const ANDERE_PERSOON = PERSOON.maak({ figuur: 'm', huid: 'h02', kapsel: 'fade', haarkleur: 'zwart' });

const slaap = ms => new Promise(r => setTimeout(r, ms));

// =====================================================================================================================
// Node
function laadKern(spellen) {
  const mg = { tabel: TABEL };
  for (const s of spellen) mg[s] = require(path.join(ROOT, 'gedeeld/mg', s + '.js'));
  const ctx = { OW: { mg }, Math, JSON, Object, Array, Number, String, Error, Map, Set, isFinite };
  vm.createContext(ctx);
  for (const f of ['mg-oordeel.js', 'mg-lus.js', 'mg-stats.js']) {
    new vm.Script(fs.readFileSync(path.join(ROOT, 'public/klik/src/mg', f), 'utf8'), { filename: f }).runInContext(ctx);
  }
  return ctx;
}

// een normaal getal uit een vaste stroom
function normaal(r) { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// gemiddelde uitslag van een bot over n zaden
function gemiddeld(k, def, opties, maakBot, extra, n) {
  let s = 0, d = 0, gew = 0;
  for (let zaad = 1; zaad <= n; zaad++) {
    const u = k.MG.sim(def, Object.assign({ zaad }, opties), maakBot(zaad), extra);
    s += u.s; d += u.duur_ms; if (u.gewonnen) gew++;
  }
  return { s: Math.round(s / n * 1000) / 1000, duurMs: Math.round(d / n), gewonnen: gew };
}

// =====================================================================================================================
// Browser
async function registreer(browser, URL) {
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `Mk_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const staat = await ctx.storageState();
  await ctx.close();
  return staat;
}

async function tot(page, fn, arg, ms = 15000) {
  const eind = Date.now() + ms;
  for (;;) {
    const v = await page.evaluate(fn, arg);
    if (v) return v;
    if (Date.now() > eind) throw new Error('tot: niet gehaald: ' + fn.toString().slice(0, 120));
    await slaap(15);
  }
}

async function open(browser, URL, staat, spel, { nepklok = true, telefoon = false, cpu = 1, persoon = TESTPERSOON } = {}) {
  const context = await browser.newContext(Object.assign({ storageState: staat },
    telefoon ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 390, height: 844 }, hasTouch: true }));
  const page = await context.newPage();
  const fouten = [];
  const vanMg = t => /\/b\/mg\.|minigame|\bMG\b/.test(t);
  page.on('console', m => { if (m.type() === 'error' && vanMg(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => { if (vanMg(String(e.stack || e.message))) fouten.push(e.message); });
  if (cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  if (nepklok) await page.clock.install();
  await page.goto(URL + '/game/proef', { waitUntil: 'load', timeout: 90000 });   // ruim: de machine is gedeeld
  await tot(page, () => window.OW && OW.gestart === true);
  const mg = await page.evaluate(() => OW.opstart.bundels && OW.opstart.bundels.mg);
  assert.match(mg, /^\/b\/mg\.[0-9a-f]{10}\.js$/);
  await page.addScriptTag({ url: mg });
  await tot(page, s => window.MG && MG.def && !!MG.def(s), spel);
  await page.evaluate(p => { S.profiel.char = p; OW.na(); }, persoon);
  if (nepklok) { await page.clock.pauseAt(Date.now() + 2000); await spoel(page, 3000); }
  else await slaap(300);
  // de tekenaar (bundel persoon) laadt sinds de bundelsplitsing pas na het eerste beeld, in rust (koude-start.md); de tests
  // hieronder tekenen en meten het personage zelf, dus eerst wachten tot hij er is (met de nepklok: de klok laten lopen)
  await tot(page, () => !!(window.OW && OW.Persoon && OW.Persoon.spec && OW.Persoon.beeld), null, 30000).catch(async () => {
    if (!nepklok) throw new Error('de bundel persoon laadde niet');
    await spoel(page, 2000);
    await tot(page, () => !!(window.OW && OW.Persoon && OW.Persoon.spec && OW.Persoon.beeld), null, 30000);
  });
  if (persoon === TESTPERSOON) await kleedTest(page);
  return { context, page, fouten };
}

// de testkleding van het testpersonage (zie TESTKLEUR); wacht tot de bundel persoon er is
async function kleedTest(page, persoon = TESTPERSOON) {
  const er = () => page.evaluate(() => !!(window.OW && OW.Persoon && OW.Persoon.spec && OW.Man && OW.Man.kleding));
  for (let i = 0; i < 40 && !(await er()); i++) {
    await page.clock.fastForward(250).catch(() => {});
    await slaap(50);
  }
  await page.evaluate(([p, aan]) => { const P = OW.Persoon; P.testkleding = { sleutel: P.spec(p).sleutel, aan }; }, [persoon, TESTKLEDING]);
}

async function spoel(page, ms) {
  while (ms > 0) {
    const c = Math.min(230, ms);
    await page.clock.fastForward(c);
    ms -= c;
  }
}

async function start(page, spel, opties) {
  await page.evaluate(([s, o]) => {
    window.__u = null;
    MG.speel(s, o).then(u => { window.__u = u; }, e => { window.__u = { fout: String(e && e.stack || e) }; });
  }, [spel, opties]);
  await tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'aftellen');
  await spoel(page, 2000);
  await page.clock.runFor(1000 + 32);
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen');
}

const nu = page => page.evaluate(() => performance.now());
async function naar(page, ts) {
  const d = ts - await nu(page);
  if (d < 0) throw new Error(`te laat om te drukken: ${d} ms`);
  if (d > 32) await spoel(page, d - 32);
  const rest = ts - await nu(page);
  if (rest > 0) await page.clock.runFor(rest);
}

// plek op de pagina van een punt in spel-eenheden (doek 360 breed)
async function opPagina(page, x, y) {
  const b = await page.locator('canvas.mg-doek').boundingBox();
  const def = await page.evaluate(() => ({ B: MG.huidig.doek.breed, H: MG.huidig.doek.hoog }));
  return { x: b.x + x * b.width / def.B, y: b.y + y * b.height / def.H };
}

// één druk op tijdstip ts: toets (code) of tik (plek op de pagina); de druk is zichtbaar in dezelfde handler (ring) en de
// uitslag staat in het eerstvolgende beeld
async function druk(page, ts, { code = 'Space', tik = null } = {}) {
  await naar(page, ts);
  if (tik) await page.touchscreen.tap(tik.x, tik.y);
  else await page.keyboard.press(code);
  const direct = await page.evaluate(() => {
    const d = MG.huidig.drukken[MG.huidig.drukken.length - 1];
    const ring = document.querySelector('.mg-ring');
    return { d, ring: ring.style.opacity, anim: ring.getAnimations().length, frames: MG.huidig.lus.frames };
  });
  assert.equal(direct.d.ts, ts, 'het tijdstempel komt uit de gebeurtenis');
  assert.equal(direct.ring, '1', 'de ring is in de handler gezet');
  assert.ok(direct.anim >= 1, 'de ring loopt (transform en opacity)');
  assert.equal(direct.d.beeldHandler, direct.frames + 1, 'zichtbaar in het eerstvolgende beeld');
  await page.clock.runFor(16);
  const na = await page.evaluate(id => {
    const d = MG.huidig ? MG.huidig.drukken.find(x => x.id === id) : null;
    const st = MG.huidig ? MG.huidig.staat() : null;
    return { d, laatste: st && st.laatste, frames: MG.huidig ? MG.huidig.lus.frames : null };
  }, direct.d.id);
  if (na.d) {
    assert.ok(na.d.beeldVerwerkt != null && na.d.beeldVerwerkt - na.d.beeldHandler <= 1, `uitslag te laat in beeld: ${JSON.stringify(na.d)}`);
    assert.ok(na.frames >= na.d.beeldVerwerkt, 'het beeld met de uitslag is getekend');
  }
  return na;
}

async function sluitUitslag(page) {
  await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag');
  await page.keyboard.press('Enter');
  return tot(page, () => window.__u);
}

// pixels in een rechthoek (spel-eenheden) die dicht bij een van de kleuren liggen
async function pixels(page, rect, kleuren, marge = 24) {
  return page.evaluate(([r, ks, m]) => {
    const doelen = ks.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
    const c = MG.huidig.doek.canvas, s = c.width / MG.huidig.doek.breed;
    const [x, y, b, h] = r.map(v => Math.round(v * s));
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const bb = Math.min(b - (x0 - x), c.width - x0), hh = Math.min(h - (y0 - y), c.height - y0);
    const d = c.getContext('2d').getImageData(x0, y0, Math.max(1, bb), Math.max(1, hh)).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      for (const k of doelen) if (Math.abs(d[i] - k[0]) + Math.abs(d[i + 1] - k[1]) + Math.abs(d[i + 2] - k[2]) <= m) { n++; break; }
    }
    return { n, totaal: d.length / 4 };
  }, [rect, kleuren, marge]);
}
// de tonen van de testkleur zoals de man stof tekent (Man.kleding.stof: de kleur gedempt naar zijn licht)
async function testkleuren(page) {
  return page.evaluate(hex => { const t = OW.Man.kleding.stof(null, { c: { c: hex } }); return [t.b, t.l, t.s, t.r, t.d, hex]; }, TESTKLEUR);
}

// spionnen op alles wat een mens bouwt (na de opbouw, vóór Start); geeft een functie die de telling teruggeeft
async function spionneer(page) {
  await page.evaluate(() => {
    const P = OW.Persoon;
    window.__bouw = { n: 0, wat: [] };
    for (const f of ['sprites', 'spritesNu', 'beeld', 'beeldNu', 'naarCanvas', 'lijst', 'naarSvg', 'svg', 'portret', 'willekeurig', 'spec']) {
      if (typeof P[f] !== 'function' || P[f].__spion) continue;
      const echt = P[f];
      const spion = function () {
        if (/^sprites/.test(f) || /\/b\/mg\./.test(new Error().stack)) { window.__bouw.n++; window.__bouw.wat.push(f); }
        return echt.apply(this, arguments);
      };
      spion.__spion = true;
      P[f] = spion;
    }
    window.__gebouwd = MG.stats.persoon.gebouwd;
    window.__lagen = MG.huidig.doek.lagenGemaakt;
  });
  return () => page.evaluate(() => ({ bouw: window.__bouw, gebouwd: MG.stats.persoon.gebouwd - window.__gebouwd,
    lagen: MG.huidig.doek.lagenGemaakt - window.__lagen, bij: MG.huidig.doek.bijgebouwd, mist: MG.stats.persoon.mist }));
}
function geenBouw(st) {
  assert.deepEqual(st.bouw, { n: 0, wat: [] }, 'geen sprite, tekenlijst of beeld gebouwd tijdens het spelen');
  assert.equal(st.gebouwd, 0);
  assert.equal(st.lagen, 0);
  assert.equal(st.bij, 0);
  assert.equal(st.mist, 0);
}

// pauze met Escape: speltijd stil, veld uit beeld, invoer telt niet; daarna Verder (1 s) of Overslaan
async function pauzeProef(page, drukCode) {
  await page.clock.runFor(400);
  const voor = await page.evaluate(() => ({ sim: MG.huidig.sim.t, n: MG.huidig.drukken.length }));
  await page.keyboard.press('Escape');
  let st = await page.evaluate(() => ({ fase: MG.huidig.fase, zicht: getComputedStyle(document.querySelector('.mg-veld')).visibility }));
  assert.deepEqual(st, { fase: 'pauze', zicht: 'hidden' });
  await spoel(page, 3000);
  await page.locator('.mg-overlay').focus();
  await page.keyboard.press(drukCode);
  st = await page.evaluate(() => ({ fase: MG.huidig.fase, sim: MG.huidig.sim.t, n: MG.huidig.drukken.length }));
  assert.equal(st.fase, 'pauze');
  assert.equal(st.sim, voor.sim, 'de speltijd stond stil');
  assert.equal(st.n, voor.n, 'invoer tijdens de pauze telt niet');
  await page.locator('.mg-verder').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'verder');
  await page.clock.runFor(1000 + 16);
  const na = await page.evaluate(() => ({ fase: MG.huidig.fase, sim: MG.huidig.sim.t }));
  assert.equal(na.fase, 'spelen');
  assert.ok(na.sim - voor.sim < 100, `de speltijd liep door tijdens de pauze: ${voor.sim} → ${na.sim}`);
  // nog eens pauze en dan Overslaan
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
  const u = await tot(page, () => window.__u);
  assert.equal(u.overslaan, true);
  assert.equal(await page.evaluate(() => MG.bezig), false);
}

// meting op echte tijd: telefoonprofiel, processor 4 × vertraagd; speler in de pagina (speel(staat, t) → actie of null)
async function meetEcht(browser, URL, staat, spel, opties, speler) {
  const { context, page, fouten } = await open(browser, URL, staat, spel, { nepklok: false, telefoon: true, cpu: 4 });
  try {
    const last = os.loadavg()[0];
    await page.evaluate(([s, o]) => { window.__u = null; MG.speel(s, o).then(u => { window.__u = u; }); }, [spel, opties]);
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    await page.locator('.mg-start').tap();
    await tot(page, () => MG.huidig.fase === 'spelen', null, 10000);
    await page.evaluate(src => {
      const kies = new Function('return ' + src)();
      let gedaan = '';
      const kijk = () => {
        const h = MG.huidig; if (!h) return;
        if (h.fase === 'spelen') {
          const a = kies(h.staat(), h.speltijd());
          if (a && a.sleutel !== gedaan) {
            gedaan = a.sleutel;
            window.dispatchEvent(new KeyboardEvent('keydown', { code: a.code, bubbles: true }));
          }
        }
        requestAnimationFrame(kijk);
      };
      requestAnimationFrame(kijk);
    }, speler.toString());
    await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 60000);
    const u = await page.evaluate(() => MG.huidig.stats());
    await page.locator('.mg-klaar').tap();
    await tot(page, () => window.__u);
    const na = os.loadavg()[0];
    assert.deepEqual(fouten, []);
    return { stats: u, last: Math.round(Math.max(last, na) * 100) / 100, kernen: os.cpus().length };
  } finally { await context.close(); }
}

module.exports = {
  ROOT, TABEL, PERSOON, TESTKLEUR, TESTKLEDING, TESTPERSOON, ANDERE_PERSOON, kleedTest, slaap, laadKern, normaal, gemiddeld,
  registreer, tot, open, spoel, start, naar, opPagina, druk, sluitUitslag, pixels, testkleuren, spionneer, geenBouw,
  pauzeProef, meetEcht
};
