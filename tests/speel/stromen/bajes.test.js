'use strict';
// Stroom Bajes (M2-MG groep 5 aangehaakt): een speler zit vast en speelt op de pagina Bajes, van knop tot uitslag, met de
// echte server (eigen server op poort 5251 met nep-klok) en de bots perfect en niets uit mg-groep5-hulp.js:
//   - ontsnappen perfect: de server rekent na (s ≥ 0,9), de pagina toont Ontsnapt of Gepakt bij de muur met de kans;
//   - werken in je cel: perfect = Goed gewerkt, loon in het grootboek en korter zitten; niets = Niet goed genoeg;
//   - verhoor overslaan in de uitleg: de vaste uitkomst (s = 0,3) met de uitslag op de pagina;
//   - verversen midden in het spel: de pagina rondt het spel af als gestopt en toont dat, geen open ticket;
//   - Node: in de werkplaats wint een metronoom op de gemiddelde maat niet (de pers stampt niet in een vaste maat).
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./mg-stroom-hulp');
const bron = require('../../../server/lib/bron');
const opdracht = require('../../../server/lib/opdracht');

const POORT = 5251;
let o;

async function opsluiten(id, minuten) {
  const nu = await S.serverNu(o.URL);
  await opdracht.voer(o.db, { accountId: id, sleutel: null, route: 'test/stroom-bajes', nu }, async c => {
    const st = await bron.laad(c.c, id, c.nu);
    st.cel = null;                                  // een nieuwe straf (ontsnappen en verhoor één keer per straf)
    await bron.zetCel(c, st, { straf: minuten, reden: 'klus:fiets', beslag: false });
    await bron.bewaar(c.c, id, st, c.nu);
  });
}
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
const open = id => o.db.q("SELECT id, ref, status, s, uitslag FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap' ORDER BY start_op", [id]);

test.before(async () => { o = await S.omgeving(POORT, 'stbajes'); });
test.after(async () => { if (o) await o.weg(); });

test('Node: de werkplaats stampt niet in een vaste maat: een metronoom verliest, kijken wint', () => {
  const k = S.H.laadKern([]);
  const D = S.G.def('bajes-werk');
  let som = 0, winst = 0;
  for (let zaad = 1; zaad <= 150; zaad++) {
    // drukt op start + (k + 1) × de gemiddelde maat, zonder naar de stempel te kijken
    const metronoom = () => { const gedaan = new Set(); return st => (st.fase !== 'ronde' || gedaan.has(st.ronde) ? null : (gedaan.add(st.ronde), [{ actie: 'druk', t: st.start + (st.ronde + 1) * st.P * 1.05 }])); };
    const u = k.MG.sim(D, { zaad, rangKlus: 0 }, metronoom(), { bron: 'toets' });
    som += u.s; if (u.gewonnen) winst++;
    assert.ok(k.MG.sim(D, { zaad, rangKlus: 0 }, S.G.bots.perfect('bajes-werk'), { bron: 'toets' }).gewonnen, `perfect zaad ${zaad}`);
  }
  console.log(`# metronoom in de werkplaats: gemiddeld ${(som / 150).toFixed(3)}, ${winst} van 150 gewonnen`);
  assert.ok(som / 150 < 0.3 && winst <= 15, `metronoom ${som / 150} ${winst}`);
});

test('bajes: ontsnappen perfect, werken perfect en niets, verhoor overslaan, verversen midden in het spel', async () => {
  const sp = await S.speler(o, { voor: 'Bajes' });
  await opsluiten(sp.id, 60);
  const { context, page, fouten } = await S.open(o, sp.staat, '/game/bajes');
  try {
    // ontsnappen, perfect gespeeld
    await page.waitForSelector('[data-actie="bajes-spel"][data-arg="ontsnap"]');
    assert.match(await tekst(page, '[data-spel="ontsnap"]'), /Kans 35%, met een goed spel tot 50%\./);
    await page.click('[data-actie="bajes-spel"][data-arg="ontsnap"]');
    await S.wachtUitleg(page);
    await S.verschuif(o.URL, 60 * 1000);               // de server ziet de echte speeltijd
    const zin = await S.speel(page, 'ontsnap', 'perfect');
    assert.match(zin, /Ontsnapt\. Je bent vrij\.|Gepakt bij de muur\. Je zit langer\./);
    await page.waitForSelector('.bajes-uitslag .uitslag__kop');
    const u1 = await tekst(page, '.bajes-uitslag');
    assert.match(u1, /^(Ontsnapt|Gepakt bij de muur)/);
    assert.match(u1, /Je kans was (4[6-9]|50)%\./);
    assert.match(u1, /Je score: (9\d|100) van 100\./);
    let t = await open(sp.id);
    assert.deepEqual([t.length, t[0].ref, t[0].status], [1, 'ontsnap', 'klaar']);
    assert.ok(Number(t[0].s) >= 0.9, `s ${t[0].s}`);
    const ontsnapt = /^Ontsnapt/.test(u1);
    console.log(`# ontsnappen perfect: ${ontsnapt ? 'ontsnapt' : 'gepakt'}`);
    if (ontsnapt) {
      assert.match(await tekst(page, '#pagina'), /Je bent over de muur/);
      await opsluiten(sp.id, 60);
      await S.naar(page, o.URL + '/game/bajes');
    } else {
      assert.equal(await page.getAttribute('[data-actie="bajes-spel"][data-arg="ontsnap"]', 'aria-disabled'), 'true');
      assert.match(await tekst(page, '[data-spel="ontsnap"]'), /Dat heb je deze straf al gedaan\./);
    }

    // werken in je cel: de keuken perfect
    await page.waitForSelector('[data-actie="bajes-spel"][data-arg="bajeswerk:keuken"]');
    const voorCel = await page.evaluate(() => T.bron.cel.tot);
    await page.click('[data-actie="bajes-spel"][data-arg="bajeswerk:keuken"]');
    await S.wachtUitleg(page);
    await S.verschuif(o.URL, 30 * 1000);
    assert.match(await S.speel(page, 'bajes-keuken', 'perfect'), /Goed gewerkt: € [\d.]+\./);
    await page.waitForSelector('.bajes-uitslag .uitslag__kop');
    assert.match(await tekst(page, '.bajes-uitslag'), /^Goed gewerkt € [\d.]+ op je bank en je straf is 10% korter\./);
    const loon = await o.db.q("SELECT bedrag, munt FROM grootboek WHERE account_id = ? AND soort = 'bajeswerk'", [sp.id]);
    assert.equal(loon.length, 1);
    assert.equal(loon[0].munt, 'bank');
    assert.ok(await page.evaluate(() => T.bron.cel.tot) < voorCel, 'korter zitten');
    // het volgende klusje moet wachten (2 min); de knoppen zeggen tot wanneer
    assert.equal(await page.getAttribute('[data-arg="bajeswerk:werk"]', 'aria-disabled'), 'true');
    assert.match(await tekst(page, '#bajes-werk-r'), /^Weer werken over/);

    // de werkplaats, niets gedaan
    await S.verschuif(o.URL, 2 * 60 * 1000 + 5000);
    await S.naar(page, o.URL + '/game/bajes');
    await page.waitForSelector('[data-actie="bajes-spel"][data-arg="bajeswerk:werk"]:not([aria-disabled])');
    await page.click('[data-actie="bajes-spel"][data-arg="bajeswerk:werk"]');
    await S.wachtUitleg(page);
    await S.verschuif(o.URL, 30 * 1000);
    assert.match(await S.speel(page, 'bajes-werk', 'niets'), /Niet goed genoeg\./);
    await page.waitForSelector('.bajes-uitslag .uitslag__kop');
    assert.match(await tekst(page, '.bajes-uitslag'), /^Niet goed genoeg Dit klusje leverde niets op\./);
    assert.equal((await o.db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'bajeswerk'", [sp.id]))[0].n, 1);

    // verhoor: Overslaan in de uitleg geeft de vaste uitkomst
    await page.click('[data-actie="bajes-spel"][data-arg="verhoor"]');
    await S.overslaan(page);
    await page.waitForSelector('.bajes-uitslag .uitslag__kop');
    const u3 = await tekst(page, '.bajes-uitslag');
    assert.match(u3, /^(Vrijgelaten|Je verhaal klopt niet) Overgeslagen: dat telt als matig gespeeld\./);
    t = await open(sp.id);
    assert.equal(Number(t[t.length - 1].s), 0.3);
    assert.equal(t[t.length - 1].ref, 'verhoor');

    // verversen midden in het spel: terug op de pagina staat de uitslag als gestopt, geen ticket meer open
    await opsluiten(sp.id, 60);
    await S.verschuif(o.URL, 2 * 60 * 1000 + 5000);
    await S.naar(page, o.URL + '/game/bajes');
    await page.waitForSelector('[data-actie="bajes-spel"][data-arg="bajeswerk:boek"]:not([aria-disabled])');
    await page.click('[data-actie="bajes-spel"][data-arg="bajeswerk:boek"]');
    await S.begin(page);
    await S.H.spoel(page, 3000);
    await page.clock.resume();
    await S.naar(page, o.URL + '/game/bajes');
    await page.waitForSelector('.bajes-uitslag .uitslag__kop', { timeout: 20000 });
    assert.match(await tekst(page, '.bajes-uitslag'), /Je spel werd onderbroken\. Dat telt als gestopt\./);
    t = await open(sp.id);
    assert.equal(t.filter(x => x.status === 'open').length, 0);
    assert.equal(t[t.length - 1].ref, 'bajes-boek');
    assert.equal(await page.evaluate(() => !!document.querySelector('.mg-overlay')), false, 'geen vastgelopen spel');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
