'use strict';
// A2-6 (hulp, geen testbestand; de tests staan in tests/prestatie/naspelen-*.test.js): een gespeeld spel krijgt op de server precies dezelfde uitslag als op het scherm (echte browser, echte tijd).
//
// Per spel speelt een bot in Chromium op echte tijd met de processor 4 × vertraagd (telefoon), met toetsen en met tikken:
//   mens  drukt op het moment plus een menselijke afwijking (reactie: ±200 tot 330 ms na het teken; timing: ±40 ms);
//   snel  ramt elke 30 tot 60 ms (keuze: een willekeurig antwoord).
// Daarna speelt de server de opname na met zijn eigen code, zonder browser:
//   - huurmoord (opdracht), ontsnap, verhoor, oefen en het bajeswerk: `server/lib/naspelen.js` (A2-9) met `drukken` en
//     `kalibratie` uit het raamwerk; het moet ok zijn, zonder afwijking, met dezelfde treffers, fouten en precies;
//   - carjacken: `naspelen` uit `routes/autos.js`; rennen en plankgas: `vluchtNaspelen` uit `routes/klus.js` op de opname met v, precies gelijk, ook met een paniekdruk vlak voor de doorkomst (eerder: invoer
//     [actie, t, waarde]); de server mag nooit minder treffers of precies, of meer fouten geven dan het scherm (dan 422).
// De slag: een snelle, goede speler (reactie 190 tot 230 ms na het groene licht op het scherm) valt niet onder "geen mens"
// van `routes/familie.js` (middelste reactie onder 170 ms, of alle binnen 15 ms).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const NASPELEN = require(path.join(H.ROOT, 'server/lib/naspelen.js'));
const T = H.TABEL;
const OPTIES = { rangKlus: 6, rang: 6, sterren: 0 };

const GROEP5 = { ontsnap: 'ontsnap', verhoor: 'verhoor', oefen: 'oefen', opdracht: 'opdracht',
  'bajes-was': { bajeswerk: 'was' }, 'bajes-keuken': { bajeswerk: 'keuken' }, 'bajes-werk': { bajeswerk: 'werk' }, 'bajes-boek': { bajeswerk: 'boek' } };
const CARJACK = ['tank', 'bezorger', 'licht', 'garage', 'tik', 'oprit'];

// ------------------------------------------------------------------------------------------------ de bot (in de pagina)
const BOT = function (id, st, modus, r, bron) {
  const n = () => { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const reactie = () => 200 + Math.abs(60 * n()) + 60 * r();           // een mens: 200 tot ±330 ms na het teken
  const timing = () => 40 * n();
  const cj = id.startsWith('carjack-') ? id.slice(8) : null;
  const druk = t => ({ actie: 'druk', t, code: r() < 0.5 ? 'Space' : 'Enter', plek: [180, 300] });
  const kies = (w, t, plek) => ({ actie: 'kies', waarde: w, t, code: 'Digit' + (w + 1), plek });
  if (modus === 'snel') {
    const t = null;
    if (id === 'rennen') { const i = Math.floor(r() * 3); return { t, code: ['Space', 'ArrowDown', 'ArrowRight'][i], plek: [60 + 120 * i, 600] }; }
    if (id === 'plankgas') { const i = Math.floor(r() * 3); return { t, code: ['ArrowLeft', 'ArrowDown', 'ArrowRight'][i], plek: [[40, 180, 320][i], 400] }; }
    if (id === 'verhoor' || id === 'bajes-boek' || id === 'carjack-bezorger' || id === 'carjack-oprit') { const w = Math.floor(r() * 3); return kies(w, t, [60 + 120 * w, 520]); }
    if (id === 'bajes-was') { const w = Math.floor(r() * 2); return kies(w, t, [w ? 270 : 90, 540]); }
    return druk(t);
  }
  // paniek: na de goede beweging nog een andere, net voor de doorkomst (zijn ruwe tijd valt na het oordeel in de browser)
  const L = st && st.venster ? st.venster[bron] : 0;
  if (id === 'rennen') {
    if (st.fase !== 'zicht') return null;
    const i = { spring: 0, buk: 1, wijk: 2 }[st.nodig], j = (i + 1 + Math.floor(r() * 2)) % 3;
    const d = { actie: st.nodig, t: st.teken + reactie(), code: ['Space', 'ArrowDown', 'ArrowRight'][i], plek: [60 + 120 * i, 600], sleutel: st.ronde };
    if (modus === 'paniek') d.daarna = { t: st.teken + L - 40 * r(), code: ['Space', 'ArrowDown', 'ArrowRight'][j], plek: [60 + 120 * j, 600] };
    return d;
  }
  if (id === 'plankgas') {
    if (st.fase !== 'zicht' || st.vrij == null) return null;
    const pt = st.teken + L - 40 * r();
    if (st.gebeurtenis === 'blok') {
      const d = { t: st.teken + reactie(), code: 'ArrowDown', plek: [180, 400], los: 300, sleutel: st.ronde };
      if (modus === 'paniek') d.daarna = { t: pt, code: 'ArrowLeft', plek: [40, 400] };
      return d;
    }
    const k = st.vrij - st.baan;
    if (!k) return null;
    const d = { t: st.teken + reactie(), code: k < 0 ? 'ArrowLeft' : 'ArrowRight', plek: [k < 0 ? 40 : 320, 400], sleutel: st.ronde + ':' + st.baan };
    if (modus === 'paniek' && Math.abs(k) === 1) d.daarna = { t: pt, code: k < 0 ? 'ArrowRight' : 'ArrowLeft', plek: [k < 0 ? 320 : 40, 400] };
    return d;
  }
  if (cj) {
    if (st.fase !== 'ronde') return null;
    if (cj === 'licht' || cj === 'garage' || cj === 'tik') return Object.assign(druk(st.doel + timing()), { sleutel: st.ronde });
    if (cj === 'tank') return Object.assign(druk(st.teken + reactie()), { sleutel: st.ronde });
    if (cj === 'bezorger') return Object.assign(kies(st.plek, st.teken + reactie(), [60 + 120 * st.plek, 520]), { sleutel: st.ronde });
    return Object.assign(kies(st.goed, st.begin + 600 + 400 * r(), [70 + 110 * st.goed, 534]), { sleutel: st.ronde });
  }
  switch (id) {
    case 'ontsnap': return st.fase === 'ronde' && st.teken != null ? Object.assign(druk(st.teken + reactie()), { sleutel: st.ronde }) : null;
    case 'opdracht': case 'oefen': case 'bajes-keuken': case 'bajes-werk':
      return st.fase === 'ronde' ? Object.assign(druk(st.doel + timing()), { sleutel: st.ronde }) : null;
    case 'verhoor': return st.fase === 'vraag' ? Object.assign(kies(st.vraag.goed, st.begin + 700 + 500 * r(), null), { sleutel: st.ronde }) : null;
    case 'bajes-was': return st.fase === 'vraag' ? Object.assign(kies(st.goed, st.begin + 500 + 300 * r(), [st.goed === 0 ? 90 : 270, 540]), { sleutel: st.ronde }) : null;
    case 'bajes-boek':
      if (st.fase === 'kijk') return { t: st.toonMin + 200, code: 'Space', plek: null, sleutel: 'kijk' };
      return st.fase === 'vraag' ? Object.assign(kies(st.goed, st.begin + 700 + 500 * r(), null), { sleutel: st.ronde }) : null;
  }
  return null;
};

// tikplekken uit de logica (verhoor en bibliotheek: de knoppen)
function plekken() {
  const V = require(path.join(H.ROOT, 'gedeeld/mg/verhoor.js')).VELD.knoppen.map(k => [k.x + k.b / 2, k.y + k.h / 2]);
  const BW = require(path.join(H.ROOT, 'gedeeld/mg/bajeswerk.js'));
  const B = BW.BOEK.knoppen.map(k => [k.x + k.b / 2, k.y + k.h / 2]);
  const K = [BW.BOEK.klaar.x + BW.BOEK.klaar.b / 2, BW.BOEK.klaar.y + BW.BOEK.klaar.h / 2];
  return { verhoor: V, boek: B, klaar: K };
}

async function speel(page, id, modus, tik, zaad) {
  await page.evaluate(([s, o]) => {
    window.__u = null; window.__tabel = null;
    MG.speel(s, o).then(u => { window.__u = u; }, e => { window.__u = { fout: String(e && e.stack || e) }; });
  }, [id, Object.assign({ zaad }, OPTIES)]);
  await H.tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg', null, 60000);
  await page.evaluate(() => { window.__tabel = MG.huidig.tabelId; document.querySelector('.mg-start').click(); });
  await H.tot(page, () => MG.huidig && MG.huidig.fase === 'spelen', null, 20000);
  await page.evaluate(([id, botSrc, modus, tik, zaad, pl]) => {
    const bot = new Function('return ' + botSrc)();
    let a = zaad * 2654435761 >>> 0;
    const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const gedaan = new Set();
    const zend = d => {
      if (!MG.huidig || MG.huidig.fase !== 'spelen') return;
      let plek = d.plek;
      if (!plek && d.actie === 'kies') plek = (id === 'verhoor' ? pl.verhoor : pl.boek)[d.waarde];
      if (!plek && id === 'bajes-boek') plek = pl.klaar;
      if (tik && plek) {
        const c = document.querySelector('canvas.mg-doek'), b = c.getBoundingClientRect();
        const o = { clientX: b.left + plek[0] * b.width / MG.huidig.doek.breed, clientY: b.top + plek[1] * b.height / MG.huidig.doek.hoog,
          pointerType: 'touch', pointerId: 7, isPrimary: true, bubbles: true, cancelable: true, button: 0 };
        c.dispatchEvent(new PointerEvent('pointerdown', o));
        setTimeout(() => c.dispatchEvent(new PointerEvent('pointerup', o)), d.los || 40);
      } else {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: d.code, key: d.code === 'Space' ? ' ' : d.code, bubbles: true, cancelable: true }));
        setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: d.code, bubbles: true })), d.los || 40);
      }
    };
    const kijk = () => {
      const h = MG.huidig; if (!h || h.fase === 'uitslag' || h.fase === 'dicht') return;
      if (h.fase === 'spelen') {
        if (modus === 'snel') { zend(bot(id, null, 'snel', r)); setTimeout(kijk, 30 + 30 * r()); return; }
        const bron = tik ? 'tik' : 'toets';
        const st = h.staat(), d = st && bot(id, st, modus, r, bron);
        if (d && !gedaan.has(String(d.sleutel))) {
          gedaan.add(String(d.sleutel));
          setTimeout(() => zend(d), Math.max(0, h.naarPerf(d.t) + h.correctie(bron) - performance.now()));
          if (d.daarna) setTimeout(() => zend(d.daarna), Math.max(0, h.naarPerf(d.daarna.t) + h.correctie(bron) - performance.now()));
        }
      }
      setTimeout(kijk, 10);
    };
    kijk();
  }, [id, BOT.toString(), modus, tik, zaad, plekken()]);
  await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 120000);
  const scherm = await page.evaluate(() => ({ uitslagen: MG.huidig.staat().uitslagen, drukken: MG.huidig.drukken.map(d => [d.t, d.ts, d.beeldVerwerkt]) }));
  await page.evaluate(() => document.querySelector('.mg-klaar').click());
  const u = await H.tot(page, () => window.__u, null, 20000);
  assert.ok(!u.fout, u.fout);
  u.__uitslagen = scherm.uitslagen;
  if (process.env.A26_DUMP) fs.writeFileSync(path.join(process.env.A26_DUMP, `${id}-${modus}-${tik ? 'tik' : 'toets'}.json`), JSON.stringify({ zaad, u, scherm }));
  return { u, tabel: await page.evaluate(() => window.__tabel) };
}

// de server speelt na; geeft een regel voor het logboek
function naServer(id, zaad, u, tabel) {
  const claim = { treffers: u.treffers, fouten: u.fouten, precies: u.precies };
  if (GROEP5[id]) {
    const vs = u.voorServer;
    assert.ok(vs && Array.isArray(vs.drukken), `${id}: geen opname`);
    const n = NASPELEN.beoordeel({ tabel, logica: GROEP5[id], opties: Object.assign({}, OPTIES, { mg: tabel }), zaad,
      drukken: vs.drukken, kalibratie: vs.kalibratie, claim, duurServerMs: u.duur_ms + 60000 });
    assert.ok(n.ok, `${id}: de server weigert (${n.reden}): scherm ${JSON.stringify(claim)}, server ${JSON.stringify(n.u)}`);
    assert.ok(!n.afwijking, `${id}: afwijking: scherm ${JSON.stringify(claim)}, server ${JSON.stringify(n.u)}`);
    assert.deepEqual({ treffers: n.u.treffers, fouten: n.u.fouten, precies: n.u.precies }, claim, `${id}: andere uitslag op de server`);
    return `${n.u.treffers}/${n.u.fouten}/${n.u.precies} = scherm`;
  }
  let n;
  if (id.startsWith('carjack-')) {
    const A = require(path.join(H.ROOT, 'server/routes/autos.js'));
    n = A.naspelen(id.slice(8), T.stand(id, OPTIES), zaad, u.invoer);
  } else {
    // vluchten: de server speelt de opname na op v (lib/naspelen.js via vluchtNaspelen); de uitslag moet precies gelijk zijn
    const K = require(path.join(H.ROOT, 'server/routes/klus.js'));
    const vs = u.voorServer;
    n = K.vluchtNaspelen(id, T.stand(id, OPTIES), zaad, vs.drukken, Object.assign({}, OPTIES, { kalibratie: vs.kalibratie }));
    assert.ok(n && n.klaar, `${id}: naspelen niet af`);
    assert.deepEqual({ treffers: n.treffers, fouten: n.fouten, precies: n.precies }, claim, `${id}: andere uitslag op de server`);
    return `${n.treffers}/${n.fouten}/${n.precies} = scherm`;
  }
  assert.ok(n && n.klaar, `${id}: naspelen niet af`);
  assert.ok(n.treffers >= u.treffers && n.precies >= u.precies && n.fouten <= u.fouten,
    `${id}: de server geeft minder dan het scherm (422): scherm ${JSON.stringify(claim)}, server ${JSON.stringify({ t: n.treffers, f: n.fouten, p: n.precies })}`);
  return `${n.treffers}/${n.fouten}/${n.precies} (scherm ${u.treffers}/${u.fouten}/${u.precies})`;
}

let browser, staat;
function voorbereid(test) {
  test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
  test.after(async () => { if (browser) await browser.close(); });
}

async function pagina(id) {
  const o = await H.open(browser, URL, staat, id, { nepklok: false, telefoon: true, cpu: 4 });
  return o;
}

// welke spellen dit bestand toetst: de dunne bestanden in tests/prestatie/ kiezen een deel (de laag heeft 300 s per bestand)
function toets(test, lijst) {
for (const id of lijst.filter(id => !process.env.A26_SPEL || process.env.A26_SPEL.split(',').includes(id))) {
  test(`Chromium, echte tijd, processor 4 ×: ${id}: de server speelt dezelfde uitslag na (toets en tik, mens en snel drukken)`, async () => {
    const { context, page, fouten } = await pagina(id);
    try {
      const log = [];
      let zaad = 300 + id.length * 7;
      const wissel = id.length % 2 === 0;           // per spel om en om: mens met toets en snel met tik, of andersom
      const vlucht = id === 'rennen' || id === 'plankgas';
      const ronden = vlucht ? [['mens', false], ['mens', true], ['paniek', false], ['paniek', true], ['snel', wissel]] : [['mens', wissel], ['snel', !wissel]];
      for (const [modus, tik] of ronden) {
        const { u, tabel } = await speel(page, id, modus, tik, ++zaad);
        log.push(`${modus} ${tik ? 'tik' : 'toets'}: ${naServer(id, zaad, u, tabel)}${vlucht ? ' [' + (u.__uitslagen || []).join(',') + ']' : ''}`);
      }
      console.log(`# ${id}: ${log.join('; ')}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}
}

// ------------------------------------------------------------------------------------------------ de slag: geen script
function geenMensRegel() {
  const F = require(path.join(H.ROOT, 'server/routes/familie.js'));
  assert.equal(typeof F.geenMens, 'function', 'routes/familie.js exporteert geenMens niet meer');
  return F.geenMens;
}

function toetsSlag(test) {
  test('Chromium, echte tijd, processor 4 ×: slag: een snelle, goede speler (190 tot 230 ms) telt niet als script', async () => {
    const geenMens = geenMensRegel();
    const { context, page, fouten } = await pagina('slag');
    try {
      const log = [];
      for (const [tik, zaad] of [[false, 71], [true, 72], [false, 73], [true, 74]]) {
        await page.evaluate(z => { window.__u = null; MG.speel('slag', { zaad: z }).then(u => { window.__u = u; }); }, zaad);
        await H.tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg', null, 60000);
        await page.evaluate(() => document.querySelector('.mg-start').click());
        await H.tot(page, () => MG.huidig && MG.huidig.fase === 'spelen', null, 20000);
        // de bot kijkt naar het scherm: zodra een beeld met de groene lamp getekend is, drukt hij na 190 tot 230 ms
        await page.evaluate(([tik, zaad]) => {
          let a = zaad >>> 0; const r = () => { a = (a * 1103515245 + 12345) >>> 0; return a / 4294967296; };
          let gezien = -1;
          const kijk = () => {
            const h = MG.huidig; if (!h || h.fase !== 'spelen') { if (h && h.fase !== 'uitslag') requestAnimationFrame(kijk); return; }
            const st = h.staat();
            if (st.fase === 'groen' && st.ronde !== gezien) {
              gezien = st.ronde;
              setTimeout(() => {
                if (tik) {
                  const c = document.querySelector('canvas.mg-doek'), b = c.getBoundingClientRect();
                  const o = { clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, pointerType: 'touch', pointerId: 3, isPrimary: true, bubbles: true, button: 0 };
                  c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o));
                } else {
                  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true }));
                  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
                }
              }, 190 + 40 * r());
            }
            requestAnimationFrame(kijk);
          };
          requestAnimationFrame(kijk);
        }, [tik, zaad]);
        await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 90000);
        const st = await page.evaluate(() => MG.huidig.staat());
        await page.evaluate(() => document.querySelector('.mg-klaar').click());
        const uu = await H.tot(page, () => window.__u, null, 20000);
        const kal = uu.voorServer && uu.voorServer.kalibratie, correctie = kal && kal[tik ? 'tik' : 'toets'] ? kal[tik ? 'tik' : 'toets'].ms : 0;
        const reacties = st.tijden.filter(x => x && typeof x.jij === 'number').map(x => x.jij);
        const s = reacties.slice().sort((x, y) => x - y);
        log.push(`${tik ? 'tik' : 'toets'}: reacties ${reacties.join(', ')} (middelste ${s[Math.floor(s.length / 2)]}), ${st.treffers} van 6`);
        log.push(`correctie ${correctie} ms`);
        assert.equal(geenMens(reacties, correctie), false, `slag ${tik ? 'tik' : 'toets'}: een snelle mens telt als script: ${reacties.join(', ')}`);
      }
      console.log('# slag: ' + log.join('; '));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

module.exports = { voorbereid, toets, toetsSlag, GROEP5: Object.keys(GROEP5), CARJACK: CARJACK.map(v => 'carjack-' + v) };
