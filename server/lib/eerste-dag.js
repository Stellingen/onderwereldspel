'use strict';
// "Wie ben jij?" en Mo's eerste dag op de server (M1-24; ontwerp 01 §3.1, 03 §6, 06 §5.3 tot §5.5; adviezen 03-ui/09 §3.1,
// 06-karakter/01 §3.6, 01-spel/09 §3.1).
//
// Wat hier staat:
//   straatnaamVorm(n)                  null of 'vorm' (3 tot 16 tekens, letters met accent, cijfers, spatie, ' en -, begint met
//                                      een letter, geen dubbele spatie; FEITEN §4)
//   straatnaamOordeel(n)               null, 'vorm', 'ongepast' of 'gereserveerd' (zonder database)
//   sleutel(n)                         de genormaliseerde sleutel (routes/auth.js straatSleutel, één bron)
//   voorstellen(q, basis, {zaad, n})   n vrije, nette namen rond `basis` ("Kees de Mol", "Stille Kees", "Kees van Zuid")
//   bekijk(q, accountId, n)            {vrij, reden?, voorstel?} voor de controle tijdens het typen
//   heeftPersoon(stand)                of de spelstand al een gekozen personage heeft
//   gratisTot(gemaaktOp)               ms: tot wanneer het uiterlijk gratis te veranderen is (account + 24 uur)
//   bewaarPersoon(db, account, lijf, nu)  het personage en de straatnaam in één transactie (zie onder)
//   stand(q, accountId, nu)            Mo's opdrachten met wat er al klaar is
//   OPDRACHTEN                         ids op volgorde (gelijk aan teksten/eerste-dag.js mo.opdrachten)
//
// Opslag: het personage staat in de spelstand (spelstand.stand.profiel.char, gedeeld/stand-schema.js), de straatnaam in
// accounts.straatnaam met de unieke sleutel accounts.straatnaam_sleutel. Mo's voortgang rekent de server uit wat er echt
// gebeurde (afgeronde kluskaartjes, trainingen, XP); de browser onthoudt alleen het nummer van de opdracht in
// S.profiel.gids, zodat de doelstrook zonder extra verzoek kan tekenen.
//
// Gratis veranderen: tot 24 uur na het maken van het account (06 §5.4: "gratis tot 24 u na het maken"); daarna weigert
// bewaarPersoon een ander uiterlijk (dan zijn kapper en Uiterlijk van M3 aan de beurt). Een andere straatnaam mag daarna
// eens per 30 dagen (wachtsleutel 'straatnaam').
// De achtergrond kiest de speler pas na de eerste vlucht (06 §5.3): die neemt deze route nooit over uit de browser.

const crypto = require('crypto');
const Persoon = require('../../gedeeld/persoon/persoon');
const SCHEMA = require('../../gedeeld/stand-schema');
const RANG = require('../../gedeeld/regels/rangen');
const REGELS = require('../../gedeeld/teksten/regels');
const TEKST = require('../../public/klik/src/teksten/eerste-dag');
const tegoed = require('./tegoed');
const E = require('../../gedeeld/regels/eenheden');
const { rijen } = require('./boek');
const { straatSleutel } = require('../routes/auth');

const OPDRACHTEN = ['persoon', 'klus1', 'klus3', 'rang1', 'train1', 'familie1', 'casino1', 'bank1', 'kluis1', 'zaak1'];
// Mo gaat verder (besluit groepseigenaar 12 dec, A2-9): na de eerste training één opdracht per onderdeel dat opengaat, in de
// volgorde waarin het vrijkomt, tot en met het eerste bezit. Elke opdracht vanaf kluis1 geeft één keer een kleine beloning in
// XP (BELONING_X × X(r) op de rang van het moment; geen geld), geboekt door de server zodra hij klaar is. Het casino is alleen
// voor 18+: wie jonger is, slaat die opdracht over (nvt).
const BELOONDE = ['kluis1', 'bank1', 'familie1', 'casino1', 'zaak1'];
const BELONING_X = 20;                         // 20 × X(r) XP: zoveel als 20 energie aan klussen; 5 samen ±100 tegen ±1.000 per dag
// Vanaf welke rang een opdracht echt kan (hertest punt 4, besluit groepseigenaar 18 dec: Mo vraagt alleen iets dat op jouw
// rang al kan, in de volgorde waarin het opengaat). De kluis staat in de regels op Straatschoffie, maar hij kost € 2.000
// van je bank en wit geld krijg je pas bij Ome Kees vanaf Loopjongen; casino, familie, sparen en zaken gaan ook daar open.
// Binnen dezelfde rang: wat meteen kan eerst (familie, casino), dan wat wit geld vraagt (sparen, kluis), de zaak het laatst.
const VANAF_RANG = { familie1: 2, casino1: 2, bank1: 2, kluis1: 2, zaak1: 2 };
const KLUSSEN_VOOR = { klus1: 1, klus3: 3 };
const GRATIS_MS = 24 * 60 * 60 * 1000;
const NAAM_MS = 30 * 24 * 60 * 60 * 1000;     // straatnaam gratis eens per 30 dagen (FEITEN §4, 06 §5.5)
const NAAM_WACHT = 'straatnaam';              // wachtsleutel in `wacht`: vanaf wanneer de naam weer anders mag
const VOORSTELLEN = 3;

// ---------------------------------------------------------------- straatnaam
const NAAM_RE = /^\p{L}[\p{L}\p{N} '’\-]{2,15}$/u;

function straatnaamVorm(n) {
  if (typeof n !== 'string') return 'vorm';
  if (n !== n.trim() || /\s{2}/.test(n) || /[\t\n\r]/.test(n)) return 'vorm';
  if (!NAAM_RE.test(n)) return 'vorm';
  if (straatSleutel(n).length < 3) return 'vorm';
  return null;
}

// Zware woorden tellen als stukje van een woord (ook "K4nker de Mol"), de ergste ook over de hele sleutel (ook "Kan Ker");
// lichte alleen als heel woord. Witte lijst voor bekende valse treffers (het Scunthorpe-probleem, 06-karakter/01 §1 punt 8):
// die stukjes gaan er eerst uit. Over de hele sleutel alleen wat nergens in een gewone naam voorkomt ("Peter Ingram" bevat
// over de woordgrens heen "tering", dus dat woord telt alleen binnen één woord).
const ZWAAR_OVERAL = ['kanker', 'kenker', 'tyfus', 'tiefus', 'klerelijer', 'teringlijer', 'kankerlijer', 'hoerenzoon', 'hoerenjong',
  'nikker', 'nigger', 'faggot', 'jodenhater', 'spleetoog', 'kutmarokkaan', 'verkracht'];
const ZWAAR = ZWAAR_OVERAL.concat(['kankr', 'tering', 'kolere', 'neger', 'hitler', 'pedofiel', 'pedo', 'fuck', 'cunt', 'nigga', 'whore',
  'mongool', 'pokke', 'slet', 'klootzak', 'mietje', 'flikker', 'rapist']);
const LICHT = ['kut', 'lul', 'hoer', 'homo', 'sex', 'seks', 'piemel', 'pik', 'tits', 'dick', 'shit', 'kech', 'kkr', 'tyf', 'eikel',
  'debiel', 'idioot', 'mongol', 'nazi', 'bitch', 'porno', 'porn', 'anaal', 'penis', 'vagina', 'tiet', 'tieten', 'drol', 'poep',
  'klere', 'kakker', 'jood', 'moslim', 'god', 'allah', 'jezus'].concat(REGELS.AFKOMST);
const WIT = ['catering', 'katering', 'scunthorpe', 'torpedo', 'slettenhaar'];

// Gereserveerd: het spel zelf, merken, beheer, vaste figuren uit het verhaal en de rangnamen (06 §5.5).
const GERESERVEERD_DEEL = ['onderwereld', 'beheer', 'admin', 'moderator', 'systeem', 'support', 'helpdesk', 'officieel'];
const GERESERVEERD_HEEL = ['hulp', 'politie', 'mo', 'luca', 'omejoop', 'omekees', 'bot', 'niemand', 'iedereen']
  .concat(REGELS.MERKEN)
  .concat(RANG.RANGEN.map(r => r.naam));

const woordSleutels = n => String(n).split(/[\s'\u2019\-]+/).map(straatSleutel).filter(Boolean);
const zonderWit = s => { for (const w of WIT) s = s.split(w).join(''); return s; };

function straatnaamOordeel(n) {
  if (straatnaamVorm(n)) return 'vorm';
  const heel = straatSleutel(n);
  const woorden = woordSleutels(n);
  for (const g of GERESERVEERD_DEEL) if (heel.includes(g)) return 'gereserveerd';
  for (const g of GERESERVEERD_HEEL) {
    const k = straatSleutel(g);
    if (heel === k || woorden.includes(k)) return 'gereserveerd';
  }
  const schoonHeel = zonderWit(heel);
  for (const z of ZWAAR_OVERAL) if (schoonHeel.includes(z)) return 'ongepast';
  for (const w of woorden.map(zonderWit)) for (const z of ZWAAR) if (w.includes(z)) return 'ongepast';
  for (const l of LICHT) { const k = straatSleutel(l); if (woorden.includes(k)) return 'ongepast'; }
  return null;
}

const sleutel = n => straatSleutel(n);

// Kandidaten rond een basis. Een bruikbaar eerste woord van de getypte naam blijft staan; anders een voornaam uit de lijst.
function kandidaten(basis, zaad) {
  const M = TEKST.namenMaker;
  const r = Persoon.stroom(zaad == null ? crypto.randomInt(1e9) : zaad);
  const eerste = typeof basis === 'string' ? basis.trim().split(/\s+/)[0] : '';
  const voornaam = /^\p{L}{2,9}$/u.test(eerste) && !straatnaamOordeel(`${eerste} de Mol`)
    ? eerste[0].toUpperCase() + eerste.slice(1) : null;
  const uit = [];
  for (let i = 0; i < 40 && uit.length < 24; i++) {
    const vn = voornaam && i < 18 ? voornaam : r.kies(M.voornamen);
    const vorm = i % 3;
    const naam = vorm === 0 ? `${vn} de ${r.kies(M.dieren)}` : vorm === 1 ? `${r.kies(M.bijnamen)} ${vn}` : `${vn} ${r.kies(M.plekken)}`;
    if (naam.length <= 16 && !straatnaamOordeel(naam) && !uit.includes(naam)) uit.push(naam);
  }
  return uit;
}

// q: db of verbinding. Geeft n vrije namen (nooit de eigen naam van `zonder`).
async function voorstellen(q, basis, { zaad, n = VOORSTELLEN, zonder = null } = {}) {
  const lijst = kandidaten(basis, zaad);
  if (!lijst.length) return [];
  const sleutels = lijst.map(sleutel);
  const bezet = new Set((await rijen(q, 'SELECT straatnaam_sleutel AS s FROM accounts WHERE straatnaam_sleutel IN (?)', [sleutels])).map(x => x.s));
  const uit = [];
  const gezien = new Set();
  for (let i = 0; i < lijst.length && uit.length < n; i++) {
    const s = sleutels[i];
    if (bezet.has(s) || gezien.has(s) || (zonder && s === zonder)) continue;
    gezien.add(s);
    uit.push(lijst[i]);
  }
  return uit;
}

// Controle tijdens het typen: {vrij: true, eigen?} of {vrij: false, reden, voorstel}
async function bekijk(q, accountId, n) {
  const oordeel = straatnaamOordeel(n);
  if (oordeel === 'vorm') return { vrij: false, reden: 'vorm', voorstel: [] };
  if (oordeel) return { vrij: false, reden: oordeel, voorstel: await voorstellen(q, n) };
  const s = sleutel(n);
  const r = await rijen(q, 'SELECT id FROM accounts WHERE straatnaam_sleutel = ?', [s]);
  if (!r.length) return { vrij: true };
  if (Number(r[0].id) === Number(accountId)) return { vrij: true, eigen: true };
  return { vrij: false, reden: 'bezet', voorstel: await voorstellen(q, n) };
}

// ---------------------------------------------------------------- personage
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function heeftPersoon(stand) {
  const c = isObj(stand) && isObj(stand.profiel) ? stand.profiel.char : null;
  return isObj(c) && Object.keys(c).length > 0;
}
const gratisTot = gemaaktOp => new Date(gemaaktOp).getTime() + GRATIS_MS;

class EersteDagFout extends Error {
  constructor(status, code, tekst, extra) { super(tekst); this.status = status; this.code = code; this.tekst = tekst; this.extra = extra || {}; }
}

// Uiterlijk: alleen wat de speler kiest (huid, haar, baard, litteken, tattoo). Naam, achtergrond en de leeftijd (die volgt
// de rang) tellen niet mee. Besluit eigenaar 18 december: één model.
const uiterlijkGelijk = (a, b) => Persoon.zelfdeKeuzes(a, b);
// De leeftijdstrap van nu (uit de xp in het tegoed); zonder tegoed rang 0.
async function trapNu(q, id) {
  const t = await tegoed.lees(q, id);
  return Persoon.trapVanRang(t ? RANG.stand(Number(t.xp) || 0).rang : 0);
}

/*
 * lijf = { persoon, straatnaam, naam_auto }. In één transactie:
 *   1. het personage wordt de ene man uit de keuzes van de speler (Persoon.controleMan: oude of onbekende waarden vallen stil
 *      terug op de standaard); naam, achtergrond en leeftijd (uit de rang) zet de server
 *      zelf (de straatnaam van stap 2, de achtergrond die er al stond)
 *   2. de straatnaam: vorm, ongepast, gereserveerd; bezet = 409 met voorstellen. Bij naam_auto (de vooraf ingevulde naam)
 *      kiest de server zelf een vrije naam, zodat één druk op de hoofdknop altijd verder komt.
 *   3. na 24 uur geen ander uiterlijk meer (403 te_laat); een andere straatnaam eens per 30 dagen (403 naam_te_vroeg met
 *      `vanaf`), met dezelfde controle als bij het maken. De eerste 24 uur telt niet mee (dan kies je je naam nog).
 *   4. spelstand: char erin, profiel.gids minstens 1, rev + 1 (de browser neemt de nieuwe rev over)
 * Geeft { rev, stand, straatnaam, gratis_tot, gekozen_naam }.
 */
async function bewaarPersoon(db, account, lijf, nu = Date.now()) {
  const id = account.id;
  if (!isObj(lijf) || !isObj(lijf.persoon)) throw new EersteDagFout(422, 'persoon', TEKST.persoonFout, { fouten: [{ pad: '', reden: 'geen object' }] });
  const gevraagd = typeof lijf.straatnaam === 'string' ? lijf.straatnaam.normalize('NFC') : null;
  const oordeel = gevraagd == null ? 'vorm' : straatnaamOordeel(gevraagd);
  if (oordeel && !lijf.naam_auto) {
    throw new EersteDagFout(422, oordeel, TEKST.naam[oordeel], { voorstel: oordeel === 'vorm' ? [] : await voorstellen(db, gevraagd || '') });
  }

  return db.tx(async c => {
    const [a] = await rijen(c, 'SELECT straatnaam, straatnaam_sleutel, gemaakt_op FROM accounts WHERE id = ? FOR UPDATE', [id]);
    if (!a) throw new EersteDagFout(404, 'geen_account', 'Dit account bestaat niet.');
    const [ss] = await rijen(c, 'SELECT stand, rev FROM spelstand WHERE account_id = ? FOR UPDATE', [id]);
    let oud = null;
    if (ss) { try { oud = JSON.parse(ss.stand); } catch (e) { oud = null; } }
    const stand = SCHEMA.migreer(oud);
    const had = heeftPersoon(stand) ? Persoon.schoon(stand.profiel.char) : null;
    const tot = gratisTot(a.gemaakt_op);

    // 2. naam: eigen naam blijft, anders kijken of hij vrij is
    let naam = oordeel ? null : gevraagd;
    let gekozen = false;
    if (naam && sleutel(naam) !== a.straatnaam_sleutel) {
      const bezet = await rijen(c, 'SELECT id FROM accounts WHERE straatnaam_sleutel = ?', [sleutel(naam)]);
      if (bezet.length) {
        if (!lijf.naam_auto) throw new EersteDagFout(409, 'bezet', TEKST.naam.bezet, { voorstel: await voorstellen(c, naam, { zonder: a.straatnaam_sleutel }) });
        naam = null;
      }
    }
    if (!naam) {
      const vrij = await voorstellen(c, gevraagd || '', { n: 1, zonder: a.straatnaam_sleutel });
      if (!vrij.length) throw new EersteDagFout(409, 'bezet', TEKST.naam.bezet, { voorstel: [] });
      naam = vrij[0];
      gekozen = true;
    }

    // 1. personage: naam en achtergrond van de server, de rest moet precies kloppen
    const ctl = Persoon.controleMan(lijf.persoon);
    if (!ctl.ok) throw new EersteDagFout(422, 'persoon', TEKST.persoonFout, { fouten: ctl.fouten.slice(0, 8) });
    ctl.persoon = Persoon.manMet(Object.assign({}, had || {}, { naam, achtergrond: had ? had.achtergrond : null }), lijf.persoon);
    ctl.persoon.lijf.leeftijd = await trapNu(c, id);

    // 3. na 24 uur hetzelfde uiterlijk; een andere straatnaam eens per 30 dagen (FEITEN §4), met dezelfde naamcontrole
    const naamAnders = sleutel(naam) !== a.straatnaam_sleutel;
    if (had && nu > tot && !uiterlijkGelijk(had, ctl.persoon)) throw new EersteDagFout(403, 'te_laat', TEKST.teLaat);
    if (had && nu > tot && naamAnders) {
      // na de eerste dag kiest de server nooit zelf een nieuwe naam voor je: dan alleen een voorstel
      if (gekozen) throw new EersteDagFout(409, 'bezet', TEKST.naam.bezet, { voorstel: [naam] });
      const [w] = await rijen(c, 'SELECT tot FROM wacht WHERE account_id = ? AND sleutel = ? FOR UPDATE', [id, NAAM_WACHT]);
      const vanaf = w ? new Date(w.tot).getTime() : 0;
      if (vanaf > nu) throw new EersteDagFout(403, 'naam_te_vroeg', TEKST.naam.teVroeg, { vanaf });
      await rijen(c, 'INSERT INTO wacht (account_id, sleutel, tot) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE tot = VALUES(tot)',
        [id, NAAM_WACHT, new Date(nu + NAAM_MS)]);
    }

    if (naamAnders) {
      try {
        await rijen(c, 'UPDATE accounts SET straatnaam = ?, straatnaam_sleutel = ? WHERE id = ?', [naam, sleutel(naam), id]);
      } catch (e) {
        // tegelijk door een ander gekozen (unieke sleutel)
        if (e.errno === 1062) throw new EersteDagFout(409, 'bezet', TEKST.naam.bezet, { voorstel: await voorstellen(c, naam, { zonder: a.straatnaam_sleutel }) });
        throw e;
      }
    }

    // 4. spelstand
    stand.profiel.char = ctl.persoon;
    stand.profiel.gids = Math.max(stand.profiel.gids | 0, 1);
    const tekst = JSON.stringify(stand);
    const sc = SCHEMA.controleer(stand, tekst);
    if (!sc.ok) throw new EersteDagFout(422, 'stand', 'Je voortgang kon niet worden opgeslagen. Laad de pagina opnieuw.', { pad: sc.pad });
    let rev;
    if (ss) {
      rev = Number(ss.rev) + 1;
      await rijen(c, 'UPDATE spelstand SET versie = ?, stand = ?, bytes = ?, rev = ?, bijgewerkt_op = ? WHERE account_id = ?',
        [SCHEMA.VERSIE, tekst, sc.bytes, rev, new Date(nu), id]);
    } else {
      rev = 1;
      await rijen(c, 'INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, ?, 1, ?)',
        [id, SCHEMA.VERSIE, tekst, sc.bytes, new Date(nu)]);
    }
    return { rev, stand, straatnaam: naam, gratis_tot: tot, gekozen_naam: gekozen };
  });
}

// ---------------------------------------------------------------- Mo's eerste dag
/*
 * Wat er al gebeurde, alleen lezen. q: db of verbinding.
 * Geeft { stap, klaar, opdracht, opdrachten: [{id, klaar}], tellers: {klussen, trainingen, xp, rang}, persoon, gratis_tot }.
 * stap = index van de eerste opdracht die nog niet klaar is (gelijk aan het aantal klare opdrachten op een rij);
 * klaar = alles gedaan (stap === OPDRACHTEN.length).
 */
async function stand(q, accountId) {
  const [kl, tr, ss, ac, t, x] = await Promise.all([
    rijen(q, "SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status <> 'open'", [accountId]),
    rijen(q, `SELECT (SELECT COUNT(*) FROM training WHERE account_id = ?) +
      (SELECT COALESCE(SUM(niveau), 0) FROM vaardigheid WHERE account_id = ? AND soort = 'training') AS n`, [accountId, accountId]),
    rijen(q, 'SELECT stand FROM spelstand WHERE account_id = ?', [accountId]),
    rijen(q, 'SELECT gemaakt_op FROM accounts WHERE id = ?', [accountId]),
    tegoed.lees(q, accountId),
    rijen(q, `SELECT
      EXISTS(SELECT 1 FROM grootboek WHERE account_id = ? AND soort = 'kluis_in') AS kluis,
      EXISTS(SELECT 1 FROM grootboek WHERE account_id = ? AND soort = 'stort') AS bank,
      EXISTS(SELECT 1 FROM familie_lid WHERE account_id = ?) AS familie,
      EXISTS(SELECT 1 FROM casino_ronde WHERE account_id = ?) AS casino,
      EXISTS(SELECT 1 FROM grootboek WHERE account_id = ? AND soort IN ('zaak_koop', 'pand_koop')) AS zaak,
      (SELECT geboren FROM accounts WHERE id = ?) AS geboren`, [accountId, accountId, accountId, accountId, accountId, accountId]),
  ]);
  const ex = x[0] || {};
  const volwassen = ex.geboren ? Date.now() >= (d => Date.UTC(d.getUTCFullYear() + 18, d.getUTCMonth() + 1, 1))(new Date(ex.geboren)) : false;
  const beloond = new Set((await rijen(q, "SELECT ref FROM grootboek WHERE account_id = ? AND soort = 'mo'", [accountId])).map(r => String(r.ref).slice(3)));
  let st = null;
  if (ss[0]) { try { st = JSON.parse(ss[0].stand); } catch (e) { st = null; } }
  const tellers = { klussen: Number(kl[0].n), trainingen: Number(tr[0].n), xp: t ? Number(t.xp) : 0, rang: t ? Number(t.rang) : 0 };
  const persoon = heeftPersoon(st);
  const klaarVan = {
    persoon,
    klus1: tellers.klussen >= KLUSSEN_VOOR.klus1,
    klus3: tellers.klussen >= KLUSSEN_VOOR.klus3,
    rang1: tellers.rang >= 1,
    train1: tellers.trainingen >= 1,
    kluis1: !!Number(ex.kluis), bank1: !!Number(ex.bank), familie1: !!Number(ex.familie),
    casino1: !!Number(ex.casino) || !volwassen, zaak1: !!Number(ex.zaak)
  };
  const opdrachten = OPDRACHTEN.map(id => {
    const o = { id, klaar: !!klaarVan[id] };
    if (BELOONDE.includes(id)) Object.assign(o, { vanafRang: VANAF_RANG[id], beloning: { xp: Math.round(BELONING_X * E.X(tellers.rang)) },
      beloond: beloond.has(id), nvt: id === 'casino1' && !volwassen });
    return o;
  });
  let stap = 0;
  while (stap < opdrachten.length && opdrachten[stap].klaar) stap++;
  // Mo vraagt alleen wat op jouw rang al kan: de eerste opdracht die nog niet klaar is én open is. Is er niets open (je rang
  // is te laag voor wat nog komt), dan is de opdracht een rang: `wachtRang` (de rang waarop het volgende opengaat).
  let nu_ = null, wachtRang = null;
  for (let i = stap; i < opdrachten.length; i++) {
    const o = opdrachten[i];
    if (o.klaar) continue;
    if ((VANAF_RANG[o.id] || 0) <= tellers.rang) { nu_ = i; break; }
    if (wachtRang == null) wachtRang = VANAF_RANG[o.id];
  }
  if (nu_ != null) wachtRang = null;
  const klaar = stap === OPDRACHTEN.length;
  return {
    stap, klaar, opdracht: nu_ != null ? OPDRACHTEN[nu_] : null, opdrachtNr: nu_, wachtRang: klaar ? null : wachtRang,
    opdrachten, tellers, persoon, gratis_tot: ac[0] ? gratisTot(ac[0].gemaakt_op) : null, klussen_voor: KLUSSEN_VOOR
  };
}

/*
 * De beloningen van Mo uitbetalen voor wat klaar is en nog niet beloond (binnen opdracht.voer, tegoed vergrendeld): één keer
 * per opdracht (ref 'mo:<id>' in het grootboek; het slot op tegoed houdt twee verzoeken tegelijk tegen). Alleen opdrachten
 * met een beloning (BELOONDE), en alleen als ze echt gedaan zijn (een overgeslagen casino-opdracht geeft niets).
 * Geeft [{id, xp}].
 */
async function beloon(o) {
  const st = await stand(o.c, o.accountId);
  const uit = [];
  for (const x of st.opdrachten) {
    if (!BELOONDE.includes(x.id) || !x.klaar || x.beloond || x.nvt) continue;
    const xp = Math.round(BELONING_X * E.X(o.tegoed.rang));
    if (xp > 0) {
      const b = await o.boek('xp', xp, 'mo', { ref: 'mo:' + x.id, detail: { opdracht: x.id } });
      o.tegoed.xp = b.saldo;
      o.tegoed.rang = RANG.stand(b.saldo).rang;
    }
    uit.push({ id: x.id, xp });
  }
  return uit;
}

module.exports = {
  VANAF_RANG, BELOONDE, BELONING_X, beloon,
  OPDRACHTEN, KLUSSEN_VOOR, GRATIS_MS, NAAM_MS, NAAM_WACHT, EersteDagFout,
  straatnaamVorm, straatnaamOordeel, sleutel, kandidaten, voorstellen, bekijk,
  heeftPersoon, gratisTot, bewaarPersoon, stand
};
