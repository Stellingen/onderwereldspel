'use strict';
// Stroom Opdracht (M2-MG groep 5 aangehaakt): Straat › Huurmoord, van Toeslaan tot de nasleep, met de echte server (eigen
// server op poort 5254 met nep-klok) en de bots perfect en niets:
//   - de contracten staan open (het spel `opdracht` bestaat); toeslaan speelt `opdracht`, de server rekent na;
//   - perfect: de nasleep met de uitslag van de server en een kans van minstens 70%; niets: de nasleep met s = 0;
//   - Overslaan in de uitleg: nooit een vastgelopen scherm; de server rondt het ticket af (POST /api/huurmoord/stop, of
//     zolang die er niet is een einde zonder treffers) en de nasleep zegt dat;
//   - verversen midden in het spel: de knop Uitslag ophalen rondt het af en toont de nasleep.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./mg-stroom-hulp');
const RANG = require('../../../gedeeld/regels/rangen');

const POORT = 5254;
let o;

const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
// een contract klaarzetten: aannemen via de server, de voorbereiding voorbij, wachttijd en energie op orde
async function klaar(page, id) {
  await o.db.q("DELETE FROM wacht WHERE account_id = ? AND sleutel = 'huurmoord:nieuw'", [id]);
  // een mislukte opdracht kost gezondheid of geeft cel; voor de volgende ronde van deze test zetten we dat terug
  await o.db.q('UPDATE bron SET energie_w = 500, hp_w = 100 WHERE account_id = ?', [id]);
  await o.db.q('UPDATE justitie SET cel_tot = NULL, cel_sinds = NULL, ziekenhuis_tot = NULL WHERE account_id = ?', [id]);
  await S.naar(page, o.URL + '/game/straat/huurmoord');
  await page.waitForSelector('[data-actie="hm-kies"][data-arg="c01"]');
  await page.click('[data-actie="hm-kies"][data-arg="c01"]');
  await page.click('dialog.blad--hm [data-actie="hm-aannemen"]');
  await page.waitForSelector('.hm-dossier .hm-stap');
  await o.db.q("UPDATE opdracht_doel SET klaar_op = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 HOUR) WHERE account_id = ? AND status = 'voorbereiding'", [id]);
  await S.naar(page, o.URL + '/game/straat/huurmoord');
  await page.waitForSelector('[data-actie="hm-toeslaan"]:not([data-uit])');
}
const tickets = id => o.db.q("SELECT status, s, spel, uitslag FROM klus_ticket WHERE account_id = ? AND soort = 'huurmoord' ORDER BY start_op", [id]);

test.before(async () => { o = await S.omgeving(POORT, 'stopdr'); });
test.after(async () => { if (o) await o.weg(); });

test('opdracht: perfect, niets, overslaan en verversen geven elk een nasleep van de server', async () => {
  const sp = await S.speler(o, { voor: 'Opdr', xp: RANG.RANGEN[10].xp });
  const { context, page, fouten } = await S.open(o, sp.staat, '/game/straat/huurmoord');
  try {
    await page.waitForSelector('.hm-rij');
    assert.doesNotMatch(await tekst(page, '.hm-lijst'), /spel volgt/, 'geen contract staat nog op "spel volgt"');

    // 1. perfect
    await klaar(page, sp.id);
    await page.click('[data-actie="hm-toeslaan"]');
    await S.wachtUitleg(page);
    assert.equal(await page.evaluate(() => MG.huidig.id), 'opdracht');
    await S.verschuif(o.URL, 60 * 1000);
    assert.match(await S.speel(page, 'opdracht', 'perfect'), /Contract (gelukt|mislukt)|Opgepakt na een contract/);
    await page.waitForSelector('.hm-nasleep .uitslag__kop');
    let n = await tekst(page, '.hm-nasleep');
    assert.match(n, /Nasleep · De Kassier/i);
    const kans1 = Number(/Je kans was (\d+)%/.exec(n)[1]);
    let t = await tickets(sp.id);
    assert.equal(t.length, 1);
    assert.deepEqual([t[0].status, t[0].spel], ['klaar', 'opdracht']);
    assert.ok(Number(t[0].s) >= 0.9, `s ${t[0].s}`);
    assert.ok(kans1 >= 70, `kans ${kans1}`);

    // 2. niets
    await page.click('[data-actie="hm-nasleep-weg"]');
    await klaar(page, sp.id);
    await page.click('[data-actie="hm-toeslaan"]');
    await S.wachtUitleg(page);
    await S.verschuif(o.URL, 60 * 1000);
    await S.speel(page, 'opdracht', 'niets');
    await page.waitForSelector('.hm-nasleep .uitslag__kop');
    n = await tekst(page, '.hm-nasleep');
    t = await tickets(sp.id);
    assert.equal(Number(t[1].s), 0);
    assert.ok(Number(/Je kans was (\d+)%/.exec(n)[1]) < kans1, 'niets doen geeft een lagere kans');

    // 3. Overslaan in de uitleg: nooit een vastgelopen scherm, de nasleep zegt wat er telde
    await page.click('[data-actie="hm-nasleep-weg"]');
    await klaar(page, sp.id);
    await page.click('[data-actie="hm-toeslaan"]');
    await S.verschuif(o.URL, 60 * 1000);
    await S.overslaan(page);
    await page.waitForSelector('.hm-nasleep .uitslag__kop', { timeout: 30000 });
    assert.match(await tekst(page, '.hm-nasleep'), /Overgeslagen: het telt als slordig gespeeld\.|Gestopt: het telt als slordig gespeeld\./);
    t = await tickets(sp.id);
    assert.equal(t[2].status, 'klaar');

    // 4. verversen midden in het spel: Uitslag ophalen
    await page.click('[data-actie="hm-nasleep-weg"]');
    await klaar(page, sp.id);
    await page.click('[data-actie="hm-toeslaan"]');
    await S.begin(page);
    await S.H.spoel(page, 2000);
    await page.clock.resume();
    await S.verschuif(o.URL, 60 * 1000);
    await S.naar(page, o.URL + '/game/straat/huurmoord');
    await page.waitForSelector('[data-actie="hm-afronden"]');
    assert.match(await tekst(page, '.hm-dossier'), /Je spel werd onderbroken\./);
    await page.click('[data-actie="hm-afronden"]');
    await page.waitForSelector('.hm-nasleep .uitslag__kop', { timeout: 30000 });
    t = await tickets(sp.id);
    assert.equal(t.filter(x => x.status === 'open').length, 0);
    assert.equal(await page.evaluate(() => !!document.querySelector('.mg-overlay')), false);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
