#!/usr/bin/env node
'use strict';
// Eerste beheerder maken (M0-07, 02 §8.3). Rechten komen alleen uit accounts.rol; zonder dit script is er geen beheer.
//
//   node scripts/maak-beheerder.js <gebruikersnaam> [--eigenaar] [--geboren JJJJ-MM]
//
// - Bestaat het account, dan krijgt het de rol beheer (of eigenaar) en een nieuw TOTP-geheim.
// - Bestaat het niet, dan maakt het script het aan. Daarvoor zijn --geboren (maand en jaar; accounts.geboren is verplicht en
//   valt op dag 1, en een beheerder is 18 of ouder) en een wachtwoord nodig. Het wachtwoord komt uit OW_BEHEER_WW of
//   wordt gevraagd (niet zichtbaar tijdens het typen). Het script drukt dan ook de herstelcode af.
// - Het TOTP-geheim wordt versleuteld met OW_SLEUTEL; de herstelcode gehasht met OW_GEHEIM. Gebruik dus dezelfde waarden
//   als de server (in productie: railway run node scripts/maak-beheerder.js ...). Zonder die twee stopt het script.
// - Uitvoer: de koppeling voor de authenticator-app (otpauth-adres en de sleutel), één keer. Zet die meteen in je app;
//   ze komen nergens anders terecht. Daarna inloggen met POST /api/beheer/inloggen {naam, ww, code}.
// De database komt uit dezelfde variabelen als de server (server/config.js, dbConfig).

const { dbConfig, leesGeheim, testfaseAan } = require('../server/config');
const { maakPool } = require('../server/db/pool');
const WW = require('../server/lib/wachtwoord');
const HERSTEL = require('../server/lib/herstel');
const TOTP = require('../server/lib/totp');
const S = require('../server/mw/sessie');
const auth = require('../server/routes/auth');

function args(argv) {
  const a = { naam: null, rol: 'beheer', geboren: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--eigenaar') a.rol = 'eigenaar';
    else if (argv[i] === '--geboren') a.geboren = argv[++i];
    else if (!a.naam) a.naam = argv[i];
    else throw new Error(`onbekend argument: ${argv[i]}`);
  }
  return a;
}

function vraagVerborgen(vraag) {
  return new Promise((ja, nee) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return nee(new Error('geen terminal: geef het wachtwoord mee in OW_BEHEER_WW'));
    process.stdout.write(vraag);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let ww = '';
    const op = c => {
      if (c === '\r' || c === '\n' || c === '\u0004') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', op); process.stdout.write('\n'); ja(ww); }
      else if (c === '\u0003') { stdin.setRawMode(false); process.exit(130); }
      else if (c === '\u007f') ww = ww.slice(0, -1);
      else ww += c;
    };
    stdin.on('data', op);
  });
}

async function hoofd() {
  const a = args(process.argv);
  if (!a.naam) throw new Error('Gebruik: node scripts/maak-beheerder.js <gebruikersnaam> [--eigenaar] [--geboren JJJJ-MM]');
  const cfg = dbConfig(process.env);
  if (!cfg) throw new Error('Geen database ingesteld (MYSQL_URL, OW_DB_URL of OW_DB_SOCKET met OW_DB_NAAM).');
  // testfase (OW_TESTFASE=aan): ontbrekende sleutels komen net als bij de server uit de database (server/lib/sleutels.js)
  const env = Object.assign({}, process.env);
  const ontbreekt = ['OW_SLEUTEL', 'OW_GEHEIM'].filter(n => !env[n]);
  if (ontbreekt.length && testfaseAan(env)) {
    const p0 = maakPool(cfg, { connectionLimit: 1 });
    try { Object.assign(env, await require('../server/lib/sleutels').haalOfMaak(p0, ontbreekt)); } finally { await p0.end().catch(() => {}); }
  }
  if (!env.OW_SLEUTEL || !env.OW_GEHEIM) throw new Error('OW_SLEUTEL en OW_GEHEIM ontbreken; gebruik dezelfde waarden als de server');
  const sleutel = leesGeheim('OW_SLEUTEL', env.OW_SLEUTEL);
  const geheim = leesGeheim('OW_GEHEIM', env.OW_GEHEIM);

  const pool = maakPool(cfg, { connectionLimit: 1 });
  try {
    const klein = a.naam.trim().toLowerCase();
    const [rijen] = await pool.query('SELECT id, naam, geboren FROM accounts WHERE naam_klein = ?', [klein]);
    let id, herstelcode = null, geboren;
    if (rijen.length) {
      id = rijen[0].id;
      geboren = rijen[0].geboren;
      if (a.geboren) console.log('Let op: het account bestaat al; --geboren wordt genegeerd (geboren verander je alleen via hulp).');
    } else {
      const nf = auth.naamVorm(a.naam);
      if (nf) throw new Error(auth.TEKST[nf]);
      const m = /^(\d{4})-(\d{1,2})$/.exec(a.geboren || '');
      if (!m) throw new Error('Nieuw account: geef --geboren JJJJ-MM mee (geboortemaand en -jaar).');
      const g = auth.geborenUit(+m[2], m[1]);
      if (g.code) throw new Error(auth.TEKST[g.code]);
      geboren = g.geboren;
      if (!S.magVanaf(geboren, 18)) throw new Error('Een beheerder moet 18 jaar of ouder zijn.');
      const ww = process.env.OW_BEHEER_WW || await vraagVerborgen('Wachtwoord voor het nieuwe account: ');
      const wf = WW.controleer(ww, a.naam);
      if (wf) throw new Error(typeof auth.TEKST[wf.code] === 'function' ? auth.TEKST[wf.code](wf.n) : auth.TEKST[wf.code]);
      herstelcode = HERSTEL.maakCode();
      const naam = a.naam.trim();
      const straat = auth.straatnaamKandidaten(naam)[0];
      const [r] = await pool.query(
        `INSERT INTO accounts (naam, naam_klein, straatnaam, straatnaam_sleutel, ww_hash, herstel_hash, geboren, voorwaarden_versie, rol)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'speler')`,
        [naam, klein, straat, auth.straatSleutel(straat), await WW.maakHash(ww), HERSTEL.hash(herstelcode, geheim), g.tekst]);
      id = r.insertId;
    }
    if (!S.magVanaf(geboren, 18)) throw new Error('Een beheerder moet 18 jaar of ouder zijn.');

    const totp = TOTP.maakGeheim();
    await pool.query('UPDATE accounts SET rol = ?, totp_geheim = ? WHERE id = ?', [a.rol, TOTP.versleutel(totp, sleutel), id]);
    // bestaande beheersessies vervallen: het oude geheim werkt niet meer
    await pool.query("DELETE FROM sessies WHERE account_id = ? AND soort = 'beheer'", [id]);
    await pool.query(
      "INSERT INTO beheer_log (door, account_id, actie, reden, t) VALUES (?, ?, 'rol', ?, ?)",
      [id, id, `maak-beheerder.js: rol ${a.rol} en nieuw TOTP-geheim`, new Date()]);

    console.log(`Account ${a.naam} (nummer ${id}) heeft nu de rol ${a.rol}.`);
    console.log('Zet deze koppeling nu in je authenticator-app. Hij wordt niet bewaard en niet nog eens getoond.');
    console.log(`  adres:   ${TOTP.otpauth(a.naam, totp)}`);
    console.log(`  sleutel: ${TOTP.base32(totp)}`);
    if (herstelcode) console.log(`  herstelcode van het nieuwe account: ${herstelcode}`);
  } finally {
    await pool.end().catch(() => {});
  }
}

if (require.main === module) {
  hoofd().then(() => process.exit(0), e => { console.error(`Niet gelukt: ${e.message}`); process.exit(1); });
}

module.exports = { args };
