'use strict';
// M2-13 in de browser: het beheerpaneel op een eigen server (poort 3253, eigen database, eigen testaccounts).
// Inloggen met wachtwoord en TOTP, een speler zoeken en bekijken, verdacht aan met reden en code in de pagina zelf (geen
// dialoog van de browser), grootboek filteren, een signaal afhandelen zonder nieuwe code, het logboek, en op 390 breed
// geen zijwaarts scrollen. Geen consolefout en geen CSP-melding. Maakt de schermbeelden
// docs/revamp/bouw/beeld/beheer-{spelers,signalen}-1440.png (en -390 voor wie wil kijken).

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const M = require('../../server/db/migreer');
const TOTP = require('../../server/lib/totp');
const { tx } = require('../../server/db/tx');
const { boek } = require('../../server/lib/boek');
const signalen = require('../../server/lib/signalen');
const lid = require('../../server/lib/lid');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer, schoneEnv } = require('../hulp/server');

const ROOT = path.join(__dirname, '..', '..');
const BEELD = path.join(ROOT, 'docs', 'revamp', 'bouw', 'beeld');
const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
const WW = 'lange zin voor de nachtploeg';
const SPELER_WW = 'groene appel in de regen';
// OW_BEHEER_BEELDEN=<map>: ook een schermbeeld van elke andere tab (om zelf te bekijken; niet in de repo)
const EXTRA = process.env.OW_BEHEER_BEELDEN || null;
const SPELERS = ['Vieze_Vos', 'Rooie_Ria', 'Kleine_Kees', 'Mo_Bakker', 'Sjaak_Stil', 'Dikke_Dirk', 'Lange_Lien', 'Tante_Toos'];

test('beheerpaneel in de browser: inloggen, speler, verdacht, signaal, logboek, 1440 en 390', async t => {
  const db = await tijdelijkeDb('behs');
  await M.migreer(db.pool);
  const env = Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '0' });
  const s = await startServer({ poort: 3253, env });
  let browser;
  t.after(async () => { if (browser) await browser.close(); await s.stop(); await db.weg(); });
  const q = (sql, p) => db.pool.query(sql, p).then(r => r[0]);

  // --- beheerder en spelers (alleen lokaal, in deze database)
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'maak-beheerder.js'), 'Opzichter', '--geboren', '1981-05'],
    { env: schoneEnv(Object.assign({}, env, { OW_BEHEER_WW: WW })), encoding: 'utf8', timeout: 30000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const geheim = TOTP.uitBase32(/sleutel: ([A-Z2-7]+)/.exec(r.stdout + r.stderr)[1]);
  const ids = {};
  for (const naam of SPELERS) {
    const x = await fetch(s.url + '/api/registreer', { method: 'POST', headers: ZELF, body: JSON.stringify({ naam, ww: SPELER_WW, maand: 7, jaar: '1994' }) });
    assert.equal(x.status, 201, naam);
    ids[naam] = (await q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id;
  }
  const nu = Date.now();
  const uur = 3600e3;
  // grootboek van Vieze_Vos: klussen, xp, een storting, casino in en uit
  const vos = ids.Vieze_Vos;
  for (let i = 0; i < 9; i++) {
    await tx(db.pool, async c => {
      await boek(c, vos, 'zwart', 4200 + i * 700, 'klus', { ref: 'k' + i, herkomst: 'server', t: nu - (9 - i) * uur });
      await boek(c, vos, 'xp', 12 + i, 'klus_xp', { ref: 'k' + i, herkomst: 'server', t: nu - (9 - i) * uur });
    });
  }
  await tx(db.pool, c => boek(c, vos, 'zwart', -20000, 'stort', { herkomst: 'speler', t: nu - 2 * uur }));
  await tx(db.pool, c => boek(c, vos, 'bank', 20000, 'stort', { herkomst: 'speler', t: nu - 2 * uur }));
  for (const [naam, geld] of [['Rooie_Ria', 845000], ['Kleine_Kees', 12300], ['Mo_Bakker', 2310000], ['Dikke_Dirk', 98000], ['Lange_Lien', 456700]]) {
    await tx(db.pool, c => boek(c, ids[naam], 'zwart', geld, 'klus', { herkomst: 'server', t: nu - 5 * uur }));
  }
  await tx(db.pool, c => lid.toekennen(c, { accountId: ids.Rooie_Ria, tier: 'hr', dagen: 30, bron: 'beheer', reden: 'winactie' }));
  await tx(db.pool, c => lid.toekennen(c, { accountId: ids.Mo_Bakker, tier: 'vip', dagen: 90, bron: 'beheer', reden: 'proefpanel' }));
  await q("UPDATE accounts SET verdacht = 1, verdacht_op = UTC_TIMESTAMP(3) WHERE id = ?", [ids.Sjaak_Stil]);
  await q("UPDATE accounts SET status = 'verbannen', ban_reden = 'meerdere accounts' WHERE id = ?", [ids.Tante_Toos]);
  // signalen van verschillende soorten
  const sig = [
    [vos, 'invariant', 'klusbuit 24 uur € 783 boven de grens € 412 (N = 9)', { bron: 'klus', n: 9, ev: 31200, toegestaan: 41200, geboekt: 78300 }],
    [vos, 'tempo', '4 klussen in 24 uur onder 0,5 × minDuur', { teSnel: 4 }],
    [ids.Sjaak_Stil, 'verdacht_auto', '3 klussen in 24 uur onder 0,5 × minDuur', { teSnel: 3 }],
    [ids.Mo_Bakker, 'geldhoeveelheid', 'saldo steeg € 23.100 in 1 uur', { van: 0, naar: 2310000 }],
    [ids.Rooie_Ria, 'score', 'scores Kluiskraker boven 99e percentiel', { n: 14, p99: 0.97, gem: 0.98 }],
    [ids.Kleine_Kees, 'reactie', 'reactietijd gemiddeld 92 ms', { n: 40, ms: 92 }],
    [null, 'invariant', 'tegoed wijkt af van het grootboek', { bron: 'afstem', accounts: 0 }]
  ];
  for (const [accountId, soort, detail, getallen] of sig) await signalen.schrijf(db.pool, { accountId, soort, detail, getallen, nu: nu - Math.floor(Math.random() * 5 * uur) });
  // casino en markt voor het cijferscherm
  let nonce = 0;
  for (const [spel, inzet, uit] of [['roulette', 2500, 0], ['roulette', 1000, 3600], ['blackjack', 5000, 10000], ['suikerbaron', 200, 0], ['suikerbaron', 200, 1400]]) {
    nonce++;
    await q(`INSERT INTO casino_ronde (account_id, ronde_id, spel, motor, zaad_id, nonce, verzoek_hash, inzet, inzet_zwart, uit, uit_zwart,
      status, saldo_wit_na, saldo_zwart_na, t, klaar_op) VALUES (?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, 'klaar', 0, 0, ?, ?)`,
    [vos, 'R' + nonce, spel, nonce, Buffer.alloc(16, nonce), inzet, inzet, uit, uit, new Date(nu - nonce * uur), new Date(nu - nonce * uur)]);
  }

  // --- de browser
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' });
  const page = await context.newPage();
  const fouten = [], dialogen = [];
  page.on('console', m => {
    if (m.type() === 'error' && !/^Failed to load resource: the server responded with a status of 4\d\d/.test(m.text())) fouten.push(m.text());
  });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('dialog', d => { dialogen.push(d.type()); d.dismiss().catch(() => {}); });
  await page.route('**/*', route => (route.request().url().startsWith(s.url) ? route.continue() : route.abort()));

  // codes N-1 (inloggen) en N (bevestigen) moeten de hele test geldig blijven: begin vroeg in een stap
  const inStap = (Date.now() / 1000) % 30;
  if (inStap > 12) await new Promise(x => setTimeout(x, (30 - inStap) * 1000 + 50));
  const N = Math.floor(Date.now() / 30000);

  await page.goto(s.url + '/beheer');
  await page.getByRole('heading', { name: 'Inloggen als beheerder' }).waitFor();
  await page.getByLabel('Gebruikersnaam').fill('Opzichter');
  await page.getByLabel('Wachtwoord').fill(WW);
  await page.getByLabel('Code uit je app').fill('000000');
  await page.getByLabel('Code uit je app').press('Enter');
  await page.getByText('Deze combinatie van naam, wachtwoord en code kennen we niet.').waitFor();
  await page.getByLabel('Code uit je app').fill(TOTP.codeVoorStap(geheim, N - 1));
  await page.getByRole('button', { name: 'Inloggen' }).click();

  // spelers: de lijst met recente spelers, dan zoeken
  await page.getByRole('tab', { name: 'Spelers' }).waitFor();
  await page.getByText('Code nodig bij een handeling').waitFor();
  const lijst = page.locator('.spelerlijst tbody tr');
  await lijst.first().waitFor();
  assert.equal(await lijst.count(), SPELERS.length + 1, 'alle accounts in de lijst');
  await page.getByRole('searchbox', { name: 'Zoek een speler' }).fill('vieze');
  await page.getByRole('searchbox', { name: 'Zoek een speler' }).press('Enter');
  await page.getByRole('heading', { name: /Vieze Vos/ }).waitFor();
  assert.equal(await page.locator('.spelerlijst tbody tr').count(), 1);
  assert.match(page.url(), new RegExp('#spelers/' + vos + '$'));
  const detail = page.locator('.detail-kolom');
  await detail.getByText('Contant (zwart)').waitFor();
  // grootboek: 9 klussen, 9 xp, 2 stortingen en het startgeld; filter op soort
  const gbRijen = detail.locator('.kaart:has(h3:text("Grootboek")) tbody tr');
  await assert.doesNotReject(async () => { await page.waitForFunction(() => document.querySelectorAll('.kaart tbody tr').length > 10); });
  assert.equal(await gbRijen.count(), 21);
  await detail.locator('.filters select').nth(1).selectOption('klus');
  await page.waitForFunction(() => {
    const k = [...document.querySelectorAll('.kaart')].find(x => x.querySelector('h3') && x.querySelector('h3').textContent === 'Grootboek');
    return k && k.querySelectorAll('tbody tr').length === 9;
  });
  await detail.locator('.filters select').nth(1).selectOption('');

  // verdacht aan: bevestigen in de pagina, met reden en code
  await detail.getByRole('button', { name: 'Verdacht aan' }).click();
  const dlg = page.getByRole('dialog', { name: /Verdacht aan voor Vieze Vos/ });
  await dlg.waitFor();
  await dlg.getByRole('button', { name: 'Verdacht aan' }).click();
  await dlg.getByText('Geef een reden van minstens 3 tekens.').waitFor();
  await dlg.getByLabel('Reden').fill('tempo en buit te hoog, eerst nakijken');
  await dlg.getByRole('button', { name: 'Verdacht aan' }).click();
  await dlg.getByText('Vul de 6 cijfers uit je app in.').waitFor();
  await dlg.getByLabel('Code uit je app').fill(TOTP.codeVoorStap(geheim, N));
  await dlg.getByRole('button', { name: 'Verdacht aan' }).click();
  await page.getByText('Verdacht staat aan.').waitFor();
  await dlg.waitFor({ state: 'detached' });
  await detail.getByRole('button', { name: 'Verdacht uit' }).waitFor();
  await page.getByText(/Code geldig tot \d\d:\d\d/).waitFor();
  assert.equal((await q('SELECT verdacht FROM accounts WHERE id = ?', [vos]))[0].verdacht, 1);
  // de beheerlog bij de speler
  await detail.locator('.kaart:has(h3:text("Beheer bij deze speler"))').getByText('verdacht_aan').waitFor();
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => !document.querySelector('#melding.zicht'));
  await page.waitForTimeout(250);
  fs.mkdirSync(BEELD, { recursive: true });
  await page.screenshot({ path: path.join(BEELD, 'beheer-spelers-1440.png') });

  // annuleren doet niets
  await detail.getByRole('button', { name: 'Terugdraaien' }).click();
  const td = page.getByRole('dialog', { name: /Terugdraaien voor Vieze Vos/ });
  await td.waitFor();
  assert.equal(await td.getByLabel('Code uit je app').isVisible(), false, 'binnen 15 minuten geen code');
  await td.getByRole('button', { name: 'Annuleren' }).click();
  await td.waitFor({ state: 'detached' });

  // de drie handelingen van de eigenaar (19 december): geld, rang, lidmaatschap met einddatum, blokkeren; elk in het logboek
  const doe = async (knop, titel, vul, klaar) => {
    await detail.getByRole('button', { name: knop, exact: true }).click();
    const d = page.getByRole('dialog', { name: titel });
    await d.waitFor();
    await vul(d);
    await d.getByLabel('Reden').fill('proef in de browser: ' + knop.toLowerCase());
    await d.getByRole('button', { name: knop === 'Blokkeren' ? 'Blokkeren' : knop === 'Lidmaatschap geven' ? 'Lidmaatschap geven' : knop === 'Rang zetten' ? 'Rang zetten' : 'Geld boeken' }).click();
    await page.getByText(klaar).waitFor();
    await d.waitFor({ state: 'detached' });
    await page.waitForFunction(() => !document.querySelector('.detail-kolom.laadt'));
  };
  const zwartVoor = Number((await q('SELECT zwart FROM tegoed WHERE account_id = ?', [vos]))[0].zwart);
  await doe('Geld aanpassen', /Geld aanpassen voor Vieze Vos/, async d => {
    await d.getByRole('button', { name: /^€\s10\.000$/ }).click();
    assert.equal(await d.getByLabel('Bedrag in euro').inputValue(), '10.000');
    await d.getByLabel('Bedrag in euro').fill('1.234,50');
  }, /\+€\s1\.234,50 contant \(zwart\); nu €/);
  assert.equal(Number((await q('SELECT zwart FROM tegoed WHERE account_id = ?', [vos]))[0].zwart), zwartVoor + 123450);
  await doe('Rang zetten', /Rang zetten voor Vieze Vos/, d => d.getByLabel('Nieuwe rang').selectOption('4'), /^Rang 4 · /);
  assert.equal((await q('SELECT rang FROM tegoed WHERE account_id = ?', [vos]))[0].rang, 4);
  const eind = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
  await doe('Lidmaatschap geven', /Lidmaatschap geven aan Vieze Vos/, async d => {
    await d.getByLabel('Soort').selectOption('hr');
    await d.getByLabel('Of tot').fill(eind);
  }, /^High roller tot /);
  assert.equal((await q('SELECT tier FROM accounts WHERE id = ?', [vos]))[0].tier, 2);
  await doe('Blokkeren', /Account blokkeren: Vieze Vos/, () => {}, /^Geblokkeerd; /);
  assert.equal((await q('SELECT status FROM accounts WHERE id = ?', [vos]))[0].status, 'verbannen');
  await detail.getByRole('button', { name: 'Blokkade opheffen' }).click();
  const op = page.getByRole('dialog', { name: /Blokkade opheffen: Vieze Vos/ });
  await op.getByLabel('Reden').fill('proef klaar');
  await op.getByRole('button', { name: 'Blokkade opheffen' }).click();
  await page.getByText('Blokkade opgeheven.').waitFor();
  for (const a of ['geld', 'rang', 'lid_toekennen', 'ban', 'ban_uit']) {
    await detail.locator('.kaart:has(h3:text("Beheer bij deze speler"))').getByText(a, { exact: true }).first().waitFor();
  }

  // signalen: tabel met getallen, zoeken, sorteren, afhandelen zonder nieuwe code
  await page.getByRole('tab', { name: 'Signalen' }).click();
  const sigRijen = page.locator('.signalen tbody tr');
  await sigRijen.first().waitFor();
  assert.equal(await sigRijen.count(), sig.length);
  await page.getByRole('searchbox', { name: 'Zoek in deze lijst' }).fill('reactie');
  await page.waitForFunction(() => document.querySelectorAll('.signalen tbody tr').length === 1);
  await page.getByRole('searchbox', { name: 'Zoek in deze lijst' }).fill('');
  await page.locator('.signalen th button', { hasText: 'Keer' }).click();
  assert.equal(await page.locator('.signalen th', { hasText: 'Keer' }).getAttribute('aria-sort'), 'descending');
  await page.locator('.signalen th button', { hasText: 'Laatst' }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(BEELD, 'beheer-signalen-1440.png') });

  const rij = page.locator('.signalen tbody tr', { hasText: 'reactietijd' });
  await rij.getByRole('button', { name: 'Afhandelen' }).click();
  const af = page.getByRole('dialog', { name: 'Signaal afhandelen' });
  await af.getByLabel('Reden').fill('reactie normaal voor een snelle speler');
  await af.getByRole('button', { name: 'Afhandelen' }).click();
  await page.getByText('Signaal afgehandeld.').waitFor();
  await page.waitForFunction(n => document.querySelectorAll('.signalen tbody tr').length === n, sig.length - 1);
  assert.equal((await q("SELECT afgehandeld FROM signalen WHERE soort = 'reactie'"))[0].afgehandeld, 1);

  // de andere tabs laden zonder fout
  for (const [tab, kop] of [['Lidmaatschap', 'Lidmaatschap'], ['Codes', 'Codes'], ['Taken', 'Taken en fouten'], ['Cijfers', 'Casino en markt in cijfers']]) {
    await page.getByRole('tab', { name: tab }).click();
    await page.getByRole('heading', { name: kop, exact: true }).waitFor();
    if (EXTRA) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(EXTRA, 'beheer-' + tab.toLowerCase() + '-1440.png'), fullPage: true }); }
  }
  await page.locator('td', { hasText: 'Roulette' }).first().waitFor();

  // logboek: elke handeling met reden
  await page.getByRole('tab', { name: 'Logboek' }).click();
  await page.getByRole('cell', { name: 'tempo en buit te hoog, eerst nakijken' }).waitFor();
  await page.getByRole('cell', { name: 'reactie normaal voor een snelle speler' }).waitFor();

  // 390 breed: geen zijwaarts scrollen, bevestigen als blad onderaan
  await page.setViewportSize({ width: 390, height: 844 });
  for (const hash of ['#spelers/' + vos, '#signalen', '#codes', '#cijfers', '#logboek', '#taken', '#lidmaatschap']) {
    await page.goto(s.url + '/beheer' + hash);
    await page.locator('.paneel .kaart').first().waitFor();
    await page.waitForTimeout(300);
    const breed = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(breed <= 390, `${hash}: ${breed} px breed`);
  }
  await page.goto(s.url + '/beheer#signalen');
  await page.locator('.signalen tbody tr').first().waitFor();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(BEELD, 'beheer-signalen-390.png') });
  if (EXTRA) {
    await page.goto(s.url + '/beheer#spelers/' + vos);
    await page.getByRole('heading', { name: /Vieze Vos/ }).waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EXTRA, 'beheer-spelers-390.png'), fullPage: true });
  }
  await page.goto(s.url + '/beheer#spelers/' + vos);
  await page.getByRole('heading', { name: /Vieze Vos/ }).waitFor();
  await page.locator('.detail-kolom').getByRole('button', { name: 'Verdacht uit' }).click();
  const blad = page.getByRole('dialog');
  await blad.waitFor();
  const vak = await blad.boundingBox();
  assert.ok(vak.width <= 390 && vak.y + vak.height >= 840, 'blad onderaan over de hele breedte');
  await blad.getByRole('button', { name: 'Annuleren' }).click();

  // uitloggen
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Uitloggen' }).click();
  await page.getByRole('heading', { name: 'Inloggen als beheerder' }).waitFor();

  assert.deepEqual(dialogen, [], 'geen dialoog van de browser');
  assert.deepEqual(fouten, []);
  await context.close();
});
