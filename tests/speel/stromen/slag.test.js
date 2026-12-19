'use strict';
// Stroom Slag en duel (M2-MG groep 5 aangehaakt): Jij › Familie, van de knop tot de uitslag, met de echte server (eigen
// server op poort 5252 met nep-klok; de server schuift per ronde mee met de speeltijd) en de bots mens en niets (een perfecte
// bot met steeds dezelfde reactie telt sinds de misbruikronde als script en verliest; dat toetst tests/server/familie.test.js):
//   - de knoppen Slag en Duel staan aan als het mag; het zaad van de rondes blijft op de server (per ronde opgehaald);
//   - slag perfect: gewonnen, 3 punten; verversen midden in een slag: verloren en dat staat er; slag niets: verloren;
//   - een nieuwe periode: Overslaan in de uitleg is de vaste uitkomst (verloren);
//   - duel perfect om de Baas-stoel: gewonnen, de stoel is van jou.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./mg-stroom-hulp');
const FAM = require('../../../gedeeld/data/families');
const RANG = require('../../../gedeeld/regels/rangen');

const POORT = 5252;
const UUR = 3600 * 1000;
let o;

const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
async function naarOorlog() {
  const nu = await S.serverNu(o.URL);
  const p = FAM.periode(nu);
  const doel = nu >= p.oorlogVan ? null : p.oorlogVan + UUR;
  if (doel) await S.verschuif(o.URL, doel - nu);
}
// de klok van de server loopt mee met de speeltijd: bij elke ronde en bij het einde een paar seconden vooruit
async function klokMee(page) {
  await page.route(/\/api\/familie\/(slag|duel)\/(ronde|eind)$/, async r => { await S.verschuif(o.URL, 3500); await r.continue(); });
}
const slagen = id => o.db.q('SELECT nr, status, gewonnen, punten FROM fam_slag WHERE account_id = ? ORDER BY periode, nr', [id]);

test.before(async () => { o = await S.omgeving(POORT, 'stslag'); });
test.after(async () => { if (o) await o.weg(); });

test('slag: perfect wint, verversen en niets verliezen, overslaan verliest; duel perfect neemt de stoel', async () => {
  const sp = await S.speler(o, { voor: 'Slag', xp: RANG.RANGEN[15].xp });
  await o.db.q('UPDATE accounts SET gemaakt_op = DATE_SUB(gemaakt_op, INTERVAL 10 DAY) WHERE id = ?', [sp.id]);
  await naarOorlog();
  const { context, page, fouten } = await S.open(o, sp.staat, '/game/jij/familie');
  try {
    await klokMee(page);
    const rondes = [];
    page.on('response', async r => { if (/\/(slag|duel)\/(start|ronde)$/.test(r.url()) && r.status() === 200) rondes.push(await r.json().catch(() => ({}))); });
    await page.waitForSelector('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('dialog [data-actie="fam-kies-ja"]');           // lid worden vraagt eerst (je zit dan een week vast)
    await page.waitForSelector('[data-actie="fam-slag"]');
    assert.equal(await page.getAttribute('[data-actie="fam-slag"]', 'aria-disabled'), null, 'de knop Slag staat aan');
    assert.match(await tekst(page, '#fam-slag-r'), /Vier rondes of meer is winst\./);

    // 1. perfect
    await page.click('[data-actie="fam-slag"]');
    assert.match(await S.speel(page, 'slag', 'mens'), /Gewonnen, 3 punten\./);
    await page.waitForSelector('.fam-uitslag');
    assert.match(await tekst(page, '.fam-uitslag'), /^Gewonnen: 6 van 6 rondes\. 3 punten voor je familie, 30 eer voor jou\./);
    assert.equal(rondes[0].slag.zaad, undefined, 'geen zaad in de browser');
    assert.equal(rondes.filter(x => x.ronde).length, 6, 'zes rondes, elk apart opgehaald');

    // 2. verversen midden in de slag: verloren, en de pagina zegt dat
    await page.click('[data-actie="fam-slag"]');
    await S.begin(page);
    await S.H.spoel(page, 2500);
    await page.clock.resume();
    await S.naar(page, o.URL + '/game/jij/familie');
    await page.waitForSelector('.fam-uitslag', { timeout: 20000 });
    assert.match(await tekst(page, '.fam-uitslag'), /^Je spel werd onderbroken\. Dat telt als verloren\. Verloren:/);

    // 3. niets
    await page.waitForSelector('[data-actie="fam-slag"]:not([aria-disabled])');
    await page.click('[data-actie="fam-slag"]');
    assert.match(await S.speel(page, 'slag', 'niets'), /Verloren, geen punten\./);
    await page.waitForSelector('.fam-uitslag');
    assert.match(await tekst(page, '.fam-uitslag'), /^Verloren: 0 van 6 rondes\./);
    let s = await slagen(sp.id);
    assert.deepEqual(s.map(x => [x.status, Number(x.punten)]), [['klaar', 3], ['klaar', 0], ['klaar', 0]]);
    await page.waitForSelector('#fam-slag-r');
    assert.match(await tekst(page, '#fam-slag-r'), /Je hebt je drie slagen van deze periode gespeeld\./);

    // 4. de volgende periode: Overslaan in de uitleg is verloren
    await S.verschuif(o.URL, 2 * 24 * UUR);
    await S.naar(page, o.URL + '/game/jij/familie');
    await page.waitForSelector('[data-actie="fam-slag"]:not([aria-disabled])');
    await page.click('[data-actie="fam-slag"]');
    await S.overslaan(page);
    await page.waitForSelector('.fam-uitslag');
    assert.match(await tekst(page, '.fam-uitslag'), /^Overgeslagen: dat telt als verloren\. Verloren:/);
    s = await slagen(sp.id);
    assert.equal(s.length, 4);
    assert.equal(Number(s[3].punten), 0);

    // 5. duel om de Baas, perfect
    await page.waitForSelector('[data-actie="fam-duel"]');
    await page.click('[data-actie="fam-duel"]');
    const zinDuel = await S.speel(page, 'slag', 'mens');
    assert.match(zinDuel, /De stoel van de Baas is van jou/, zinDuel);
    // de uitslag van de vorige slag kan nog even staan: wacht op die van het duel
    await page.waitForFunction(() => /De stoel van de Baas is van jou/.test((document.querySelector('.fam-uitslag') || {}).textContent || ''));
    const baas = await o.db.q("SELECT account_id FROM fam_stoel WHERE familie_id = 'garde' AND stoel = 'baas'");
    assert.equal(Number(baas[0].account_id), sp.id);
    assert.equal(await page.evaluate(() => !!document.querySelector('.mg-overlay')), false);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('hertest punt 6: duel met een automatische tik (steeds even snel): het eindscherm zegt dat het niet telde en waarom', async () => {
  const sp = await S.speler(o, { voor: 'Auto', xp: RANG.RANGEN[15].xp });
  await o.db.q('UPDATE accounts SET gemaakt_op = DATE_SUB(gemaakt_op, INTERVAL 10 DAY) WHERE id = ?', [sp.id]);
  await o.db.q("UPDATE fam_stoel SET beschermd_tot = NULL WHERE familie_id = 'garde'");
  const { context, page, fouten } = await S.open(o, sp.staat, '/game/jij/familie');
  try {
    await klokMee(page);
    await page.waitForSelector('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('[data-actie="fam-kies"][data-arg="garde"]');
    await page.click('dialog [data-actie="fam-kies-ja"]');
    await page.waitForSelector('[data-actie="fam-duel"]:not([aria-disabled])');
    await page.click('[data-actie="fam-duel"]');
    const zin = await S.speel(page, 'slag', 'gelijk');
    assert.match(zin, /Telt niet/);
    assert.match(zin, /Dit telde niet\. Je reageerde elke keer precies even snel, en zo speelt geen mens\./);
    assert.doesNotMatch(zin, /100/);
    await page.waitForSelector('.fam-uitslag');
    assert.match(await tekst(page, '.fam-uitslag'), /zo speelt geen mens/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
