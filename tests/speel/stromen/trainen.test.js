'use strict';
// Stroom Trainen met oefenen (M2-MG groep 5 aangehaakt, 01 §4.3): Jij › Trainen, van de knop Oefenen tot de uitslag, met de
// echte server (eigen server op poort 5253 met nep-klok) en de bots perfect en niets:
//   - perfect (score ≥ 50): een derde van de resterende tijd eraf; niets: 10% eraf; Overslaan: de training loopt door
//     (besluit groepseigenaar 12 dec: oefenen neemt de wachttijd nooit in één keer weg);
//   - één keer oefenen per level (de knop staat daarna uit met de reden);
//   - verversen midden in het oefenen: de pagina rondt het af en zegt dat de training gewoon doorloopt.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./mg-stroom-hulp');
const RANG = require('../../../gedeeld/regels/rangen');
const opdracht = require('../../../server/lib/opdracht');

const POORT = 5253;
let o;

const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
const meldingen = page => page.evaluate(() => [...document.querySelectorAll('.melding')].map(m => m.innerText.replace(/\s+/g, ' ')).join(' | '));
async function bestel(page, v) {
  await page.waitForSelector(`[data-actie="trainen-start"][data-arg="${v}"]:not([aria-disabled])`);
  await page.click(`[data-actie="trainen-start"][data-arg="${v}"]`);
  await page.waitForSelector('[data-actie="trainen-oefen"]:not([aria-disabled])');
}
const kracht = async id => Number(((await o.db.q("SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = 'kracht'", [id]))[0] || { niveau: 0 }).niveau);
const klaarOp = async id => new Date((await o.db.q('SELECT klaar_op FROM training WHERE account_id = ? AND start_op IS NOT NULL', [id]))[0].klaar_op).getTime();

test.before(async () => { o = await S.omgeving(POORT, 'sttrain'); });
test.after(async () => { if (o) await o.weg(); });

test('trainen: oefenen perfect een derde eraf, niets 10% eraf, overslaan niets, verversen netjes', async () => {
  const sp = await S.speler(o, { voor: 'Train', xp: RANG.RANGEN[2].xp });
  const nu = await S.serverNu(o.URL);
  await opdracht.voer(o.db, { accountId: sp.id, sleutel: null, route: 'test/stroom-trainen', nu }, c => c.boek('zwart', 500000000, 'start'));
  const { context, page, fouten } = await S.open(o, sp.staat, '/game/jij/trainen');
  try {
    // 1. perfect: een derde van de resterende tijd eraf, het level loopt door; daarna staat Oefenen uit voor dit level
    await bestel(page, 'kracht');
    assert.match(await tekst(page, '.tr-plek__oefen'), /Score 50 of meer: een derde van de resterende tijd eraf\./);
    const voor1 = await klaarOp(sp.id);
    await page.click('[data-actie="trainen-oefen"]');
    await S.wachtUitleg(page);
    await S.verschuif(o.URL, 30 * 1000);
    const t1 = await S.serverNu(o.URL);
    assert.match(await S.speel(page, 'oefen', 'perfect'), /Gemiddeld .*Een derde van de resterende tijd eraf\./);
    await S.H.tot(page, () => [...document.querySelectorAll('.melding')].some(m => /Geoefend: je training eindigt nu om/.test(m.textContent)), null, 15000);
    const na1 = await klaarOp(sp.id);
    assert.ok(na1 < voor1 && (voor1 - na1) / (voor1 - t1) > 0.27 && (voor1 - na1) / (voor1 - t1) <= 0.334, `een derde eraf: ${voor1 - na1} ms van ${voor1 - t1}`);
    await page.waitForSelector('[data-actie="trainen-oefen"][aria-disabled="true"]');
    assert.match(await tekst(page, '.tr-plek__oefen'), /Voor dit niveau heb je al geoefend\./);
    assert.equal(await kracht(sp.id), 0);
    await S.verschuif(o.URL, na1 - await S.serverNu(o.URL) + 2000);
    await S.naar(page, o.URL + '/game/jij/trainen');

    // 2. niets: 10% van de resterende tijd eraf
    await bestel(page, 'kracht');
    assert.equal(await kracht(sp.id), 1);
    const voor = await klaarOp(sp.id);
    await page.click('[data-actie="trainen-oefen"]');
    await S.wachtUitleg(page);
    await S.verschuif(o.URL, 30 * 1000);
    const t0 = await S.serverNu(o.URL);
    assert.match(await S.speel(page, 'oefen', 'niets'), /10% van de resterende tijd eraf\./);
    await S.H.tot(page, () => [...document.querySelectorAll('.melding')].some(m => /Geoefend: je training eindigt nu om/.test(m.textContent)), null, 15000);
    const na = await klaarOp(sp.id);
    // 10% van wat er bij het einde nog restte (het einde valt iets na t0, de speeltijd liep op de server mee)
    assert.ok(na < voor && (voor - na) / (voor - t0) > 0.08 && (voor - na) / (voor - t0) <= 0.101, `10% eraf: ${voor - na} ms van ${voor - t0}`);
    await page.waitForSelector('[data-actie="trainen-oefen"][aria-disabled="true"]');
    assert.equal(await kracht(sp.id), 1);

    // 3. de volgende: Overslaan in de uitleg verandert niets
    await S.verschuif(o.URL, na - await S.serverNu(o.URL) + 2000);
    await S.naar(page, o.URL + '/game/jij/trainen');
    await bestel(page, 'kracht');
    const voor3 = await klaarOp(sp.id);
    await page.click('[data-actie="trainen-oefen"]');
    await S.overslaan(page);
    await S.H.tot(page, () => [...document.querySelectorAll('.melding')].some(m => /Oefenen overgeslagen\. Je training loopt gewoon door\./.test(m.textContent)), null, 15000);
    assert.equal(await klaarOp(sp.id), voor3);

    // 4. verversen midden in het oefenen (een nieuw level): afgerond, de training loopt gewoon door
    await S.verschuif(o.URL, voor3 - await S.serverNu(o.URL) + 2000);
    await S.naar(page, o.URL + '/game/jij/trainen');
    await bestel(page, 'techniek');
    const voor4 = await klaarOp(sp.id);
    await page.click('[data-actie="trainen-oefen"]');
    await S.begin(page);
    await S.H.spoel(page, 2000);
    await page.clock.resume();
    await S.naar(page, o.URL + '/game/jij/trainen');
    await S.H.tot(page, () => [...document.querySelectorAll('.melding')].some(m => /Je oefening werd onderbroken\. Je training loopt gewoon door\./.test(m.textContent)), null, 20000);
    assert.equal(await klaarOp(sp.id), voor4);
    const open = await o.db.q("SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND soort = 'training' AND status = 'open'", [sp.id]);
    assert.equal(Number(open[0].n), 0);
    assert.equal(await page.evaluate(() => !!document.querySelector('.mg-overlay')), false);
    void meldingen;
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
