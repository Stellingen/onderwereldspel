'use strict';
// M5-05: mail. Sjablonen uit 16-mails (onderwerp, platte tekst, eenvoudige HTML), de nep-verzender (geheugen en map), de
// keuze van de verzender (lokaal nooit echt), de echte verzender alleen met alle variabelen. Geen echte adressen: alleen
// het gereserveerde domein example.test. Er gaat niets over het net; de echte verzender praat hier met een nagemaakte fetch.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const SJ = require('../../server/lib/mail/sjablonen');
const { maakMail, geldigAdres } = require('../../server/lib/mail');
const { maakNep } = require('../../server/lib/mail/nep');
const ECHT = require('../../server/lib/mail/echt');

const ADRES = 'speler@example.test';
const SITE = { site: 'http://localhost:3101' };
const stilLog = () => { const r = []; return { regels: r, info: (m, x) => r.push(['info', m, x]), let: (m, x) => r.push(['let', m, x]), fout: (m, x) => r.push(['fout', m, x]) }; };

const WAARDEN = {
  bevestigen: { naam: 'Kees_01', link: 'http://localhost:3101/e-mail-bevestigen?t=abc' },
  herstel: { naam: 'Kees_01', link: 'http://localhost:3101/wachtwoord-herstellen?t=abc' },
  naam: { naam: 'Kees_01' },
  ww_veranderd: { naam: 'Kees_01', datum: '11 december 2026', tijd: '14:32' },
  bewijs: { naam: 'Kees_01', lidnaam: 'VIP', datum: '1 maart 2027', tijd: '14:00', soort_betaling: 'één maand', bedrag: '€ 5,99',
    btw: '€ 1,04', bewijsnummer: 'OW-2027-000001', verlengen: 'los', einddatum: '1 april 2027', datum_herroepen: '15 maart 2027', prijs: '€ 5,99' },
  aankondiging: { naam: 'Kees_01', datum: '1 april 2027', prijs: '€ 5,99', lidnaam: 'VIP' },
  jaar_af: { naam: 'Kees_01', einddatum: '1 maart 2028', lidnaam: 'VIP', prijs: '€ 5,99' },
  mislukt: { naam: 'Kees_01', prijs: '€ 5,99', link: 'http://localhost:3101/lidmaatschap' },
  opzegging: { naam: 'Kees_01', datum: '3 maart 2027', tijd: '10:00', lidnaam: 'High roller', einddatum: '1 april 2027', link: 'http://localhost:3101/account' },
  herroeping: { naam: 'Kees_01', datum: '3 maart 2027', tijd: '10:00', lidnaam: 'VIP', datum_aankoop: '1 maart 2027', bewijsnummer: 'OW-2027-000001',
    dagen_lid: 3, ingehouden: '€ 0,60', terug_bedrag: '€ 5,39', datum_terug: '17 maart 2027' },
  andere_prijs: { naam: 'Kees_01', datum: '1 mei 2027', lidnaam: 'VIP', nieuwe_prijs: '€ 6,49', prijs: '€ 5,99' },
  verwijderd: { naam: 'Kees_01', datum: '25 december 2026' },
  opnieuw: { naam: 'Kees_01', datum: '1 juni 2027', site: 'http://localhost:3101', slug: 'opnieuw', datum_stoppen: '15 juni 2027' }
};

test('sjablonen: elke soort geeft onderwerp, tekst en html zonder gaten, gedachtestreepjes of tracking', () => {
  assert.deepEqual(Object.keys(WAARDEN).sort(), Object.keys(SJ.SOORTEN).sort(), 'elke soort heeft een testgeval');
  for (const [soort, w] of Object.entries(WAARDEN)) {
    const m = SJ.maak(soort, w, { site: 'http://localhost:3101' });
    assert.ok(m.onderwerp && !/^Onderwerp/.test(m.onderwerp), soort);
    for (const deel of [m.onderwerp, m.tekst, m.html]) {
      assert.doesNotMatch(deel, /\{[a-z_]+\}|\[\[|undefined|NaN|null/, `${soort}: gat in de tekst`);
      assert.doesNotMatch(deel, /[–—]| - /, `${soort}: gedachtestreepje`);
    }
    assert.match(m.tekst, /^Hoi/, soort);
    assert.match(m.html, /^<!doctype html>/);
    assert.doesNotMatch(m.html, /<img|<script|https?:\/\/(?!localhost)/, `${soort}: geen plaatjes, scripts of externe adressen`);
    assert.ok(m.html.includes(w.naam), `${soort}: naam in de html`);
  }
  // de zes van het pakket hebben hun eigen onderwerp
  assert.equal(SJ.maak('bevestigen', WAARDEN.bevestigen, SITE).onderwerp, 'Bevestig je e-mailadres');
  assert.equal(SJ.maak('herstel', WAARDEN.herstel, SITE).onderwerp, 'Kies een nieuw wachtwoord');
  assert.equal(SJ.maak('bewijs', WAARDEN.bewijs, SITE).onderwerp, 'Je bent nu VIP');
  assert.equal(SJ.maak('aankondiging', WAARDEN.aankondiging, SITE).onderwerp, 'Op 1 april 2027 schrijven we € 5,99 af');
  assert.equal(SJ.maak('opzegging', WAARDEN.opzegging, SITE).onderwerp, 'Je hebt opgezegd');
  assert.equal(SJ.maak('herroeping', WAARDEN.herroeping, SITE).onderwerp, 'We hebben je herroeping ontvangen');
});

test('sjablonen: link als <a>, samengestelde zinnen, html ontsnapt, onbekende soort faalt', () => {
  const h = SJ.maak('herstel', WAARDEN.herstel, SITE);
  assert.match(h.html, /<a href="http:\/\/localhost:3101\/wachtwoord-herstellen\?t=abc">/);
  assert.match(h.tekst, /\n\nhttp:\/\/localhost:3101\/wachtwoord-herstellen\?t=abc\n\n/);
  assert.match(SJ.maak('bewijs', Object.assign({}, WAARDEN.bewijs, { verlengen: 'jaar' }), SITE).tekst, /Je jaar loopt tot 1 april 2027/);
  assert.match(SJ.maak('bewijs', Object.assign({}, WAARDEN.bewijs, { verlengen: 'maand', volgende_datum: '1 april 2027', prijs: '€ 5,99' }), SITE).tekst,
    /Je volgende afschrijving is op 1 april 2027/);
  assert.throws(() => SJ.maak('bewijs', Object.assign({}, WAARDEN.bewijs, { verlengen: 'week' }), SITE));
  assert.doesNotMatch(SJ.maak('opzegging', WAARDEN.opzegging, SITE).tekst, /Er liep al een afschrijving/);
  assert.match(SJ.maak('opzegging', Object.assign({ terugbetaling: true, prijs: '€ 5,99' }, WAARDEN.opzegging), SITE).tekst, /Er liep al een afschrijving van € 5,99/);
  const raar = SJ.maak('naam', { naam: '<b>x</b>' }, SITE);
  assert.ok(raar.html.includes('&lt;b&gt;x&lt;/b&gt;') && !raar.html.includes('<b>x'));
  assert.throws(() => SJ.maak('reclame', {}));
  assert.throws(() => SJ.maak('herstel', { naam: 'x' }), /link/, 'ontbrekende waarde is een fout');
  // de bedrijfsregel onderaan is nog een open punt van de eigenaar: buiten productie weg, in productie een fout
  assert.doesNotMatch(SJ.maak('naam', { naam: 'x' }, SITE).tekst, /KvK/);
  assert.throws(() => SJ.maak('naam', { naam: 'x' }, Object.assign({ productie: true }, SITE)), /open punt/);
});

test('nep-verzender: geheugen en een bestand per mail in de map', async () => {
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-mail-test-'));
  try {
    const nep = maakNep({ map });
    const mail = maakMail({ config: { productie: false, poort: 3299 }, log: stilLog(), verzender: nep });
    const r = await mail.stuur('herstel', ADRES, WAARDEN.herstel);
    assert.equal(r.ok, true);
    assert.equal(mail.verzonden().length, 1);
    const [m] = mail.verzonden();
    assert.equal(m.aan, ADRES); assert.equal(m.soort, 'herstel'); assert.equal(m.onderwerp, 'Kies een nieuw wachtwoord');
    const bestanden = fs.readdirSync(map);
    assert.equal(bestanden.length, 1);
    assert.match(bestanden[0], /-herstel-0001\.json$/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(map, bestanden[0]), 'utf8')).aan, ADRES);
    // ongeldig adres: niets verstuurd; kapot sjabloon: geen uitzondering naar de route, wel een regel in het log
    assert.equal((await mail.stuur('naam', 'geen adres', { naam: 'x' })).ok, false);
    const log = stilLog();
    const m2 = maakMail({ config: { productie: false }, log, verzender: nep });
    assert.equal((await m2.stuur('herstel', ADRES, {})).fout, 'sjabloon');
    assert.ok(log.regels.some(([n]) => n === 'fout'));
    assert.equal(mail.verzonden().length, 1);
  } finally {
    fs.rmSync(map, { recursive: true, force: true });
  }
});

test('keuze: buiten productie altijd de nep, ook met de variabelen van de echte; productie zonder variabelen: geen', () => {
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-mail-test-'));
  try {
    const env = { OW_MAIL_API_URL: 'https://mail.example.test/verstuur', OW_MAIL_API_SLEUTEL: 'nep-sleutel', OW_MAIL_VAN: 'Onderwereld <hulp@example.test>', OW_MAIL_MAP: map };
    assert.equal(maakMail({ config: { productie: false }, log: stilLog(), env }).verzender.naam, 'nep');
    assert.equal(maakMail({ config: { productie: false, test: true }, log: stilLog(), env }).verzender.naam, 'nep');
    const log = stilLog();
    assert.equal(maakMail({ config: { productie: true }, log, env: {} }).verzender.naam, 'geen');
    assert.ok(log.regels.some(([n, m]) => n === 'let' && /mail staat uit/.test(m)));
    assert.equal(maakMail({ config: { productie: true }, log: stilLog(), env }).verzender.naam, 'echt');
    assert.equal(ECHT.instellingen({ OW_MAIL_API_URL: 'https://x.example.test' }), null, 'zonder sleutel en afzender: niets');
    assert.throws(() => ECHT.instellingen(Object.assign({}, env, { OW_MAIL_API_URL: 'http://x.example.test' })), /https/);
  } finally {
    fs.rmSync(map, { recursive: true, force: true });
  }
});

test('echte verzender: JSON met afzender, onderwerp, tekst en html; sleutel alleen in de kop; fout van de provider gemeld', async () => {
  const oud = global.fetch;
  const gezien = [];
  global.fetch = async (url, o) => { gezien.push({ url, o }); return { ok: gezien.length === 1, status: gezien.length === 1 ? 200 : 500, json: async () => ({ id: 'p-1' }) }; };
  try {
    const inst = ECHT.instellingen({ OW_MAIL_API_URL: 'https://mail.example.test/verstuur', OW_MAIL_API_SLEUTEL: 'nep-sleutel', OW_MAIL_VAN: 'Onderwereld <hulp@example.test>' });
    const log = stilLog();
    const mail = maakMail({ config: { productie: false }, log, verzender: ECHT.maakEcht(inst) });
    assert.deepEqual(await mail.stuur('naam', ADRES, { naam: 'Kees_01' }), { ok: true, id: 'p-1' });
    const lijf = JSON.parse(gezien[0].o.body);
    assert.equal(gezien[0].url, 'https://mail.example.test/verstuur');
    assert.equal(gezien[0].o.headers.Authorization, 'Bearer nep-sleutel');
    assert.deepEqual(lijf.to, [ADRES]);
    assert.equal(lijf.from, 'Onderwereld <hulp@example.test>');
    assert.equal(lijf.subject, 'Je gebruikersnaam bij Onderwereld');
    assert.ok(lijf.text && lijf.html);
    assert.ok(!gezien[0].o.body.includes('nep-sleutel'), 'sleutel niet in het lijf');
    assert.equal((await mail.stuur('naam', ADRES, { naam: 'Kees_01' })).ok, false);
    assert.ok(log.regels.some(([n, m, x]) => n === 'fout' && /niet verstuurd/.test(m) && !JSON.stringify(x).includes(ADRES)), 'geen adres in het log');
  } finally {
    global.fetch = oud;
  }
});

test('adrescontrole', () => {
  for (const a of ['a@example.test', 'kees.de.vries+ow@sub.example.test']) assert.ok(geldigAdres(a), a);
  for (const a of ['', 'geen', 'a@b', 'a b@example.test', '<a@example.test>', 'a@example.test, b@example.test', null]) assert.ok(!geldigAdres(a), String(a));
});
