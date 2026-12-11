'use strict';
// M5-07: contact, melden, beheer van meldingen en betalen op de site (server/routes/contact.js).
// Een eigen server (vrije poort tussen 3900 en 3999) met een eigen tijdelijke database en de nep-provider (OW_BETAAL=nep),
// daarna een tweede server op dezelfde database met betalen uit (de standaard). Geen echte e-mailadressen, geen echte
// betaalprovider: adressen op example.test, betalen via /dev/betaal.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');
const C = require('../../scripts/site-check');
const { straatSleutel } = require('../../server/routes/auth');

let tdb, server, URL, MAILMAP, db;
const koekje = new Map();

async function vrij(poort) {
  return new Promise(ja => {
    const s = net.createServer().once('error', () => ja(false)).once('listening', () => s.close(() => ja(true)));
    s.listen(poort, '127.0.0.1');
  });
}
async function vrijePoort(na = 3900) {
  for (let p = na; p <= 3999; p++) if (await vrij(p)) return p;
  throw new Error('geen vrije poort tussen 3900 en 3999');
}
async function start(poort, extra) {
  const s = await startServer({ poort, wachtMs: 60000,
    env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_DEV: '1', OW_TEST: '1', OW_MAIL_MAP: MAILMAP }, extra) });
  await wachtOp(() => /"database verbonden"/.test(s.uitvoer()) || s.gestopt(), { ms: 120000, stap: 100 });
  if (s.gestopt()) throw new Error('server start niet:\n' + s.uitvoer().slice(-2000));
  return s;
}

test.before(async () => {
  tdb = await tijdelijkeDb('m507');
  db = tdb.pool;
  MAILMAP = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-m507-mail-'));
  server = await start(await vrijePoort(), { OW_BETAAL: 'nep' });
  URL = server.url;
});
test.after(async () => {
  if (server) await server.stop();
  if (tdb) await tdb.weg();
  if (MAILMAP) fs.rmSync(MAILMAP, { recursive: true, force: true });
});

const q = async (sql, p) => (await db.query(sql, p))[0];

let nr = 0;
async function account({ email = true, rol = 'speler', geboren = '1990-03-01' } = {}) {
  nr++;
  const naam = `ct_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: `Speler${nr}${crypto.randomBytes(1).toString('hex')}`.slice(0, 16),
    straatnaam_sleutel: `speler${nr}x${crypto.randomBytes(2).toString('hex')}`, ww_hash: 'x', geboren, voorwaarden_versie: 1, rol,
    email: email ? `${naam}@example.test` : null, email_ok_op: email ? new Date() : null, totp_geheim: rol === 'speler' ? null : Buffer.from('nep') }]);
  const id = r.insertId;
  const [a] = await q('SELECT straatnaam, straatnaam_sleutel FROM accounts WHERE id = ?', [id]);
  await q('UPDATE accounts SET straatnaam_sleutel = ? WHERE id = ?', [straatSleutel(a.straatnaam), id]);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  const soort = rol === 'speler' ? 'spel' : 'beheer';
  await q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op, bevestigd_tot)
    VALUES (?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 1 DAY, UTC_TIMESTAMP(3), ?)`, [sid, id, soort, rol === 'speler' ? null : new Date(Date.now() + 10 * 60e3)]);
  if (soort === 'spel') await q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, (soort === 'spel' ? 'ow=' : 'owb=') + token);
  return { id, naam, straatnaam: a.straatnaam };
}

// verzoek: form (object → urlencoded), json, of GET; eigen Origin tenzij zonderOrigin
async function vraag(pad, { id, form, json, zonderOrigin, url = URL } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  let body;
  if (form) { headers['content-type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(form).toString(); }
  if (json) { headers['content-type'] = 'application/json'; headers['x-ow'] = '1'; body = JSON.stringify(json); }
  if (body !== undefined && !zonderOrigin) headers.origin = url;
  const r = await fetch(url + pad, { method: body === undefined ? 'GET' : 'POST', headers, body, redirect: 'manual' });
  const tekst = await r.text();
  let j = null;
  try { j = JSON.parse(tekst); } catch (e) { j = null; }
  return { status: r.status, html: tekst, json: j, kop: r.headers };
}
const kaartUit = html => (/name="kaart" value="([^"]+)"/.exec(html) || [])[1];
const zichtbaar = html => html.replace(/<style>[\s\S]*?<\/style>/, '');

// ---------------------------------------------------------------- contact

test('GET /contact: formulier met acht onderwerpen, honingpot en kaart; tab hulp; site-check schoon', async () => {
  const r = await vraag('/contact?onderwerp=betaling');
  assert.equal(r.status, 200);
  assert.match(r.html, /<html lang="nl" data-tab="hulp">/);
  assert.equal((r.html.match(/name="onderwerp"/g) || []).length, 8);
  assert.match(r.html, /id="o-betaling" checked/);
  assert.match(r.html, /name="url"[^>]*tabindex="-1"/);
  assert.ok(kaartUit(r.html));
  assert.match(r.html, /tab-hulp\.svg/);
  assert.doesNotMatch(zichtbaar(r.html), /\{[a-z_]+\}|\[\[|undefined|NaN/);
  const v = C.controleerHtml(r.html, '/contact', {}).vondsten.map(x => `[${x.soort} ${x.regel}] ${x.stuk}`);
  assert.deepEqual(v, []);
});

test('POST /contact zonder script: fouten bij het veld, CSRF, honingpot', async () => {
  const k = kaartUit((await vraag('/contact')).html);
  const r = await vraag('/contact', { form: { kaart: k, bericht: 'kort', email: 'geen-adres' } });
  assert.equal(r.status, 400);
  assert.match(r.html, /c-onderwerp-fout"><span class="vh">Fout: <\/span><span data-fout-tekst>Kies waar het over gaat\./);
  assert.match(r.html, /Schrijf iets meer: minstens 20 tekens\./);
  assert.match(r.html, /Dit lijkt geen e-mailadres/);
  assert.match(r.html, /<textarea[^>]*aria-invalid="true"[^>]*>kort<\/textarea>/);
  // zonder Origin of Sec-Fetch-Site: geweigerd
  const c = await vraag('/contact', { form: { kaart: k, onderwerp: 'vraag', bericht: 'x'.repeat(30) }, zonderOrigin: true });
  assert.equal(c.status, 403);
  // honingpot: niets opgeslagen
  const voor = (await q('SELECT COUNT(*) AS n FROM berichten'))[0].n;
  const p = await vraag('/contact', { form: { kaart: k, onderwerp: 'vraag', bericht: 'Een vraag over het spel, lang genoeg.', url: 'http://spam.test' } });
  assert.equal(p.status, 400);
  assert.equal((await q('SELECT COUNT(*) AS n FROM berichten'))[0].n, voor);
  // een kapotte kaart
  const kk = await vraag('/contact', { form: { kaart: '123.abc', onderwerp: 'vraag', bericht: 'Een vraag over het spel, lang genoeg.' } });
  assert.equal(kk.status, 400);
  assert.match(kk.html, /Je bericht is niet verstuurd/);
});

let ingelogd;
test('versturen: uitgelogd als formulier, ingelogd als JSON met technische gegevens; de vierde in een uur geremd', async () => {
  const k = kaartUit((await vraag('/contact')).html);
  const r = await vraag('/contact', { form: { kaart: k, onderwerp: 'werkt-niet', bericht: 'Het spel blijft hangen bij de bank, sinds gisteravond.', email: 'lezer@example.test' } });
  assert.equal(r.status, 200);
  const m = /Je nummer is <strong>H-(\d+)<\/strong>\. Je krijgt antwoord op l\*+@example\.test/.exec(r.html);
  assert.ok(m, 'bevestiging met nummer en gemaskeerd adres');
  const [b] = await q('SELECT * FROM berichten WHERE nr = ?', [+m[1]]);
  assert.equal(b.onderwerp, 'fout');
  assert.equal(b.email, 'lezer@example.test');
  const ctx1 = typeof b.context === 'string' ? JSON.parse(b.context) : b.context;
  assert.deepEqual(ctx1, { keuze: 'werkt-niet' });

  ingelogd = await account();
  const g = await vraag('/contact', { id: ingelogd.id });
  assert.match(g.html, /We antwoorden naar c\*+@example\.test\./);
  const a = await vraag('/api/contact', { id: ingelogd.id, json: { onderwerp: 'speler', speler: 'Iemand', bericht: 'Deze speler scheldt in de familiechat, elke avond.', techniek: true } });
  assert.equal(a.status, 201, JSON.stringify(a.json));
  assert.match(a.json.nr, /^H-\d+$/);
  const [b2] = await q('SELECT * FROM berichten WHERE nr = ?', [+a.json.nr.slice(2)]);
  assert.equal(b2.account_id, ingelogd.id);
  assert.equal(b2.email, `${ingelogd.naam}@example.test`);
  assert.match(b2.tekst, /^Speler: Iemand\n\n/);
  const c2 = typeof b2.context === 'string' ? JSON.parse(b2.context) : b2.context;
  assert.equal(c2.techniek.naam, ingelogd.naam);
  assert.equal(c2.techniek.lid, 'gratis');
  assert.ok(!JSON.stringify(c2).includes('127.0.0.1'), 'nooit het IP');

  const derde = await vraag('/api/contact', { json: { onderwerp: 'vraag', bericht: 'Komt er ooit een tweede seizoen van het verhaal?' } });
  assert.equal(derde.status, 201);
  const vierde = await vraag('/api/contact', { json: { onderwerp: 'vraag', bericht: 'En nog een vraag over het tweede seizoen dan.' } });
  assert.equal(vierde.status, 429);
  assert.match(vierde.json.tekst, /^Je hebt het afgelopen uur al drie berichten gestuurd\. Over \d+ minuten kun je er weer een sturen\.$/);
  assert.ok(+vierde.kop.get('retry-after') > 0);
});

// ---------------------------------------------------------------- melden

test('melden: ingelogd verplicht; speler, naam en fout; één per speler per dag, tien per dag', async () => {
  const melder = await account();
  const over = await account();
  const g = await vraag(`/melden?soort=speler&over=${over.straatnaam}`);
  assert.equal(g.status, 303);
  assert.match(g.kop.get('location'), /^\/inloggen\?terug=/);

  const p = await vraag(`/melden?soort=naam&over=${over.straatnaam}&plek=ranglijst`, { id: melder.id });
  assert.equal(p.status, 200);
  assert.match(p.html, new RegExp(`Waarom meld je ${over.straatnaam}\\?`));
  assert.match(p.html, /value="naam" checked/);
  assert.deepEqual(C.controleerHtml(p.html, '/melden', {}).vondsten.map(x => `${x.regel} ${x.stuk}`), []);

  // als formulier, zonder script
  const f = await vraag('/melden', { id: melder.id, form: { soort: 'naam', over: over.straatnaam, reden: 'naam', plek: 'ranglijst', kaart: kaartUit(p.html), tekst: '' } });
  assert.equal(f.status, 200);
  assert.match(f.html, /Bedankt\. We kijken ernaar en laten je weten of we iets hebben gedaan\./);
  const [m] = await q('SELECT * FROM meldingen_speler WHERE melder_id = ?', [melder.id]);
  assert.equal(m.over_id, over.id);
  assert.equal(m.reden, 'naam');
  assert.equal(m.plek, 'ranglijst');

  const dubbel = await vraag('/api/melden', { id: melder.id, json: { soort: 'speler', over: over.straatnaam, reden: 'valsspelen' } });
  assert.equal(dubbel.status, 409);
  assert.equal(dubbel.json.tekst, 'Je hebt deze speler vandaag al gemeld. We kijken ernaar.');
  const zelf = await vraag('/api/melden', { id: melder.id, json: { soort: 'speler', over: melder.straatnaam, reden: 'naam' } });
  assert.equal(zelf.status, 400);
  assert.equal(zelf.json.veld, 'over');
  const onbekend = await vraag('/api/melden', { id: melder.id, json: { soort: 'speler', over: 'Bestaatnietxyz', reden: 'naam' } });
  assert.equal(onbekend.status, 400);
  const geenReden = await vraag('/api/melden', { id: melder.id, json: { soort: 'speler', over: (await account()).straatnaam } });
  assert.equal(geenReden.json.veld, 'reden');

  const bug = await vraag('/api/melden', { id: melder.id, json: { soort: 'bug', tekst: 'De knop Ophalen doet niets op de bank.', plek: 'geld-bank' } });
  assert.equal(bug.status, 201);
  assert.match(bug.json.nr, /^H-\d+$/);
  const [bb] = await q('SELECT onderwerp, context FROM berichten WHERE nr = ?', [+bug.json.nr.slice(2)]);
  assert.equal(bb.onderwerp, 'fout');

  // tien per dag (de rest erbij in de database)
  for (let i = 0; i < 8; i++) {
    const x = await account();
    await q("INSERT INTO meldingen_speler (melder_id, over_id, reden, t) VALUES (?, ?, 'naam', ?)", [melder.id, x.id, new Date()]);
  }
  const elfde = await vraag('/api/melden', { id: melder.id, json: { soort: 'speler', over: (await account()).straatnaam, reden: 'naam' } });
  assert.equal(elfde.status, 429);
  assert.equal(elfde.json.tekst, 'Je hebt vandaag al tien meldingen gedaan. Morgen kun je weer melden.');
});

// ---------------------------------------------------------------- beheer

test('beheer: lijst met filter, openen en afhandelen met reden, alles in beheer_log', async () => {
  const baas = await account({ rol: 'beheer' });
  const speler = ingelogd;
  assert.equal((await vraag('/api/beheer/meldingen', { id: speler.id })).status, 401);
  const l = await vraag('/api/beheer/meldingen', { id: baas.id });
  assert.equal(l.status, 200);
  assert.ok(l.json.meldingen.some(x => x.bron === 'bericht') && l.json.meldingen.some(x => x.bron === 'melding'));
  assert.ok(l.json.open.melding >= 1);
  const alleenSpelers = await vraag('/api/beheer/meldingen?bron=melding', { id: baas.id });
  assert.ok(alleenSpelers.json.meldingen.every(x => x.bron === 'melding'));
  const m = alleenSpelers.json.meldingen.find(x => x.soort === 'naam' && x.over);

  const o = await vraag(`/api/beheer/meldingen/melding/${m.id}`, { id: baas.id });
  assert.equal(o.status, 200);
  assert.equal(o.json.over.id, m.over.id);
  assert.ok(Array.isArray(o.json.eerder));
  const zonder = await vraag('/api/beheer/meldingen/afhandelen', { id: baas.id, json: { bron: 'melding', id: m.id, reden: 'bekeken' } });
  assert.equal(zonder.status, 400);
  const kortReden = await vraag('/api/beheer/meldingen/afhandelen', { id: baas.id, json: { bron: 'melding', id: m.id, besluit: 'niets', reden: 'x' } });
  assert.equal(kortReden.status, 400);
  const af = await vraag('/api/beheer/meldingen/afhandelen', { id: baas.id, json: { bron: 'melding', id: m.id, besluit: 'naam', regel: 1, reden: 'naam ging in tegen regel 1' } });
  assert.equal(af.status, 200, JSON.stringify(af.json));
  const [rij] = await q('SELECT besluit, regel, door, klaar_op FROM meldingen_speler WHERE id = ?', [m.id]);
  assert.equal(rij.besluit, 'naam');
  assert.equal(rij.door, baas.id);
  assert.ok(rij.klaar_op);

  const b = l.json.meldingen.find(x => x.bron === 'bericht');
  assert.equal((await vraag('/api/beheer/meldingen/afhandelen', { id: baas.id, json: { bron: 'bericht', id: b.id, status: 'bezig', reden: 'ik pak hem op' } })).status, 200);
  assert.equal((await q('SELECT status FROM berichten WHERE id = ?', [b.id]))[0].status, 'bezig');
  assert.equal((await vraag('/api/beheer/meldingen/afhandelen', { id: baas.id, json: { bron: 'bericht', id: b.id, status: 'klaar', reden: 'beantwoord per mail' } })).status, 200);
  const log = await q('SELECT actie, reden FROM beheer_log WHERE door = ? ORDER BY id', [baas.id]);
  assert.deepEqual(log.map(x => x.actie), ['melding_open', 'melding_af', 'melding_bezig', 'melding_af']);
  const open = await vraag('/api/beheer/meldingen?status=open', { id: baas.id });
  assert.ok(!open.json.meldingen.some(x => x.sleutel === `melding/${m.id}` || x.sleutel === `bericht/${b.id}`));

  // zonder bevestiging met de code: geweigerd
  await q("UPDATE sessies SET bevestigd_tot = NULL WHERE account_id = ? AND soort = 'beheer'", [baas.id]);
  assert.equal((await vraag('/api/beheer/meldingen/afhandelen', { id: baas.id, json: { bron: 'bericht', id: b.id, status: 'klaar', reden: 'nog een keer' } })).status, 403);
});

// ---------------------------------------------------------------- betalen op de site

async function koop(id, plan) {
  const k = await vraag('/api/betaal/koop', { id, json: { plan, direct: true } });
  assert.equal(k.status, 200, JSON.stringify(k.json));
  return { betaling: k.json.betaling, pid: new globalThis.URL(k.json.url, URL).pathname.split('/').pop() };
}
async function uitkomst(pid, u) {
  const r = await vraag('/dev/betaal', { form: { pid, uitkomst: u } });
  assert.equal(r.status, 303);
  return r.kop.get('location');
}

test('betaald: open (ververst), betaald (wat je hebt, tot wanneer, volgende afschrijving), mislukt, onbekend', async () => {
  const s = await account();
  const k = await koop(s.id, 'vip_maand');
  const open = await vraag(`/lidmaatschap/betaald?betaling=${k.betaling}`, { id: s.id });
  assert.equal(open.status, 200);
  assert.match(open.html, /We wachten nog op je bank/);
  assert.equal(open.kop.get('refresh'), '5');
  assert.match(open.html, /data-tab="lidmaatschap"/);

  const naar = await uitkomst(k.pid, 'betaald');
  assert.equal(naar, `/lidmaatschap/betaald?betaling=${k.betaling}`);
  const b = await vraag(naar, { id: s.id });
  assert.equal(b.status, 200);
  assert.match(b.html, /<h1 id="h1">Je bent nu VIP<\/h1>/);
  assert.match(b.html, /Je volgende afschrijving is op \d+ \w+ \d{4}\./);
  assert.match(b.html, /Dit heb je nu/);
  assert.match(b.html, /Lid tot en met/);
  assert.match(b.html, /OW-\d{4}-\d{6}/);
  assert.match(b.html, /href="\/game">Naar het spel/);
  assert.deepEqual(C.controleerHtml(b.html, '/lidmaatschap/betaald', {}).vondsten.map(x => `${x.regel} ${x.stuk}`), []);

  const s2 = await account();
  const k2 = await koop(s2.id, 'hr_maand_los');
  await uitkomst(k2.pid, 'mislukt');
  const m = await vraag(`/lidmaatschap/betaald?betaling=${k2.betaling}`, { id: s2.id });
  assert.match(m.html, /Je betaling is niet gelukt/);
  assert.match(m.html, /href="\/lidmaatschap">Opnieuw proberen/);
  // andermans betaling of onzin: niet gevonden
  assert.equal((await vraag(`/lidmaatschap/betaald?betaling=${k.betaling}`, { id: s2.id })).status, 404);
  assert.equal((await vraag('/lidmaatschap/betaald?betaling=abc', { id: s2.id })).status, 404);
  assert.equal((await vraag(`/lidmaatschap/betaald?betaling=${k.betaling}`)).status, 303);
});

test('account: opzeggen in twee klikken, Toch doorgaan, herroepen met het bedrag vooraf', async () => {
  const s = await account();
  const k = await koop(s.id, 'hr_maand');
  await uitkomst(k.pid, 'betaald');
  const acc = await vraag('/account', { id: s.id });
  assert.match(acc.html, /href="\/account\/lidmaatschap\/opzeggen">Lidmaatschap opzeggen</);
  assert.match(acc.html, /href="\/account\/lidmaatschap\/herroepen">Aankoop herroepen</);

  const v = await vraag('/account/lidmaatschap/opzeggen', { id: s.id });
  assert.match(v.html, /Lidmaatschap opzeggen\?/);
  assert.match(v.html, /Je blijft High roller tot \d+ \w+ \d{4}\. Daarna speel je gratis verder/);
  assert.match(v.html, /value="opzeggen"[^>]*>Opzeggen<\/button>[\s\S]*value="blijven">Lid blijven<\/button>/);
  const blijf = await vraag('/account/lidmaatschap/opzeggen', { id: s.id, form: { doe: 'blijven' } });
  assert.equal(blijf.kop.get('location'), '/account#lidmaatschap');
  assert.equal((await q("SELECT status FROM abonnementen WHERE account_id = ?", [s.id]))[0].status, 'actief');

  const z = await vraag('/account/lidmaatschap/opzeggen', { id: s.id, form: { doe: 'opzeggen' } });
  assert.equal(z.status, 303);
  assert.equal((await q("SELECT status FROM abonnementen WHERE account_id = ?", [s.id]))[0].status, 'opgezegd');
  const na = await vraag(z.kop.get('location'), { id: s.id });
  assert.match(na.html, /<h1 id="h1">Opgezegd<\/h1>/);
  assert.match(na.html, /action="\/account\/lidmaatschap\/doorgaan"[\s\S]*Toch doorgaan/);
  const d = await vraag('/account/lidmaatschap/doorgaan', { id: s.id, form: {} });
  assert.equal(d.kop.get('location'), '/account?gedaan=lid-door#lidmaatschap');
  assert.equal((await q("SELECT status FROM abonnementen WHERE account_id = ?", [s.id]))[0].status, 'actief');
  assert.match((await vraag(d.kop.get('location'), { id: s.id })).html, /Je lidmaatschap loopt weer door\./);

  const h = await vraag('/account/lidmaatschap/herroepen', { id: s.id });
  const m = /Je herroept je aankoop van High roller van [^.]+\. Je lidmaatschap stopt meteen\. Je betaalt alleen de 1 dag dat je lid was\. Binnen 14 dagen krijg je (€ [\d,]+) terug/.exec(h.html);
  assert.ok(m, 'bedrag vooraf');
  assert.match(h.html, /Je betaalde €\u00a07,99\. Voor 1 dag lidmaatschap houden we €\u00a00,\d\d in\./);
  const r = await vraag('/account/lidmaatschap/herroepen', { id: s.id, form: { doe: 'herroepen', betaling: String(k.betaling) } });
  assert.equal(r.status, 200);
  assert.match(r.html, new RegExp(`Je krijgt ${m[1]} terug\\.`));
  const [bt] = await q('SELECT herroepen_op, terug_cent FROM betalingen WHERE id = ?', [k.betaling]);
  assert.ok(bt.herroepen_op);
  // nog eens: niets meer te herroepen
  const leeg = await vraag('/account/lidmaatschap/herroepen', { id: s.id });
  assert.match(leeg.html, /Er is geen aankoop die je nog kunt herroepen/);
  const opnieuw = await vraag('/account/lidmaatschap/herroepen', { id: s.id, form: { doe: 'herroepen', betaling: String(k.betaling) } });
  assert.equal(opnieuw.status, 409);
  assert.match(opnieuw.html, /Deze aankoop heb je al herroepen\./);
  // zonder lidmaatschap: er is niets op te zeggen
  assert.match((await vraag('/account/lidmaatschap/opzeggen', { id: (await account()).id })).html, /Je speelt gratis\. Er is niets om op te zeggen\./);
});

test('betalen uit (de standaard): kan nog niet, geen koopknop', async () => {
  const s = await account();
  const k = await koop(s.id, 'vip_maand_los');
  await uitkomst(k.pid, 'betaald');
  const g = await account();
  await server.stop();
  server = await start(await vrijePoort(Number(new globalThis.URL(URL).port) + 1), {});
  URL = server.url;
  const b = await vraag('/lidmaatschap/betaald?betaling=999999', { id: g.id });
  assert.equal(b.status, 200);
  assert.match(b.html, /<h1 id="h1">Betalen kan nog niet<\/h1>/);
  assert.doesNotMatch(b.html.slice(b.html.indexOf('<main')), /Word VIP|Word High roller|Betalen en lid worden|Opnieuw proberen/);
  const a = await vraag('/account', { id: g.id });
  assert.match(a.html, /Lid worden kan nog niet\./);
  // een betaling van vroeger blijft te zien
  const oud = await vraag(`/lidmaatschap/betaald?betaling=${k.betaling}`, { id: s.id });
  assert.match(oud.html, /Je bent nu VIP/);
  const koop2 = await vraag('/api/betaal/koop', { id: g.id, json: { plan: 'vip_maand', direct: true } });
  assert.equal(koop2.status, 409);
});
