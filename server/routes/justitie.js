'use strict';
// Justitie en bronnen (M1-06, ontwerp 01 §7, 02 §6.2).
//
//   GET  /api/justitie                         energie, gezondheid, hitte, sterren, cel met borg, ziekenhuis, wachttijden
//   POST /api/justitie/borg {opdracht, rekening: 'bank'|'zwart'}   vrij tegen borg; zwart gaat via een advocaat (×1,5)
//   POST /api/justitie/ziekenhuis {opdracht}  direct ontslag tegen 60 × W(r) van de bank
//   POST /api/justitie/onderduiken {minuten: 15|30|60|120, opdracht}   (M1-25) onderduiken tegen 0,2 × W(r) per minuut zwart
//   POST /api/justitie/controle {keuze: 'meewerken'|'omkopen', opdracht} (M1-25) een open controle afhandelen
//
// Alles rekent met de klok van de server (ctx.klok() als die er is, anders Date.now()); tijden die de browser meestuurt,
// tellen niet. Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking.
// Wie de speler is, zet de sessielaag (M0-06, mw/sessie.js) in req.account; zonder sessie 401. Schrijven mag alleen
// vanaf het actieve apparaat (mw/apparaat.js). CSRF zet routes/auth.js voor alle routes.
//
// Onderduiken (01 §7.1, M1-25): 15, 30, 60 of 120 minuten, kost 0,2 × W(r) per minuut (zwart), hitte −2 per minuut
// × 1 / 1,25 / 1,5 (Gratis, VIP, High roller). De hitte gaat er bij het onderduiken in één keer af (de bron hitte is een
// rechte lijn {w, t} en heeft geen tweede snelheid); de tijd zelf staat als eindtijd in `wacht` onder 'onderduiken'. Niet
// in de cel of het ziekenhuis, niet twee keer tegelijk, niet zonder hitte. Dat je ondergedoken geen klus, dealronde of
// witwasronde mag doen, controleert de route van die actie met ondergedoken() hieronder (vraag aan M1-06 en M1-07: één
// regel in wacht.eisKlus).
// Controle (01 §7.1, M1-25): staat als eindtijd in `wacht` onder 'controle' (zetControle hieronder; de klus zet hem bij
// ★ en hoger met kans 3% × sterren). Keuzes: Meewerken (boete 5% van het zwart in je zak, hitte −10) en Omkopen
// (3 × W(r) × sterren², zwart; tot ★★★ altijd raak, daarboven 70%). Mislukt omkopen: het geld is weg en je gaat mee,
// cel 5 × sterren minuten (dezelfde straf als een mislukte vlucht, 01 §7.1), met beslag. Vluchten komt als ticket met
// het minigame (M2-MG), net als ontsnappen uit de cel.
// De bedragen die de speler kan kiezen staan in het overzicht onder `keuzes`; de browser rekent ze niet zelf uit.
// Nog niet hier: ontsnappen en vluchten (ticket, minigame), bajeswerk en verhoor (minigames M2).

const crypto = require('crypto');
const express = require('express');
const R = require('../../gedeeld/bronnen');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const TIJDEN = require('../../gedeeld/regels/tijden');
const { SpelFout } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// Getallen van onderduiken en controle (01 §7.1). Ze staan nog nergens anders; de browser krijgt ze via `keuzes`.
const J = Object.freeze({
  ONDERDUIK_MINUTEN: Object.freeze([15, 30, 60, 120]),
  ONDERDUIK_PRIJS_W: 0.2,                                   // × W(r) per minuut, zwart
  ONDERDUIK_HITTE: 2,                                       // hitte − per minuut
  ONDERDUIK_FACTOR: Object.freeze({ gratis: 1, vip: 1.25, hr: 1.5 }),
  CONTROLE_MS: 10 * 60 * 1000,                              // zo lang staat een controle open
  OMKOOP_W: 3,                                              // 3 × W(r) × sterren²
  OMKOOP_ZEKER_TOT: 3, OMKOOP_KANS: 0.7,                    // tot ★★★ altijd, daarboven 70%
  MEEWERK_BOETE: 0.05, MEEWERK_HITTE: -10,                  // 5% van het zwart in je zak, hitte −10
  OMKOOP_CEL_PER_STER: 5                                    // mislukt: cel 5 × sterren minuten
});

const W = st => E.W(st.rang);
const onderduikPrijs = (st, minuten) => E.centen(minuten * J.ONDERDUIK_PRIJS_W * W(st));
const onderduikHitte = (st, minuten) => J.ONDERDUIK_HITTE * minuten * J.ONDERDUIK_FACTOR[st.tier];
const sterrenNu = st => Math.max(1, R.sterren(st.hitte.w));
const omkoopPrijs = st => E.centen(J.OMKOOP_W * W(st) * sterrenNu(st) ** 2);
const omkoopKans = st => (sterrenNu(st) <= J.OMKOOP_ZEKER_TOT ? 1 : J.OMKOOP_KANS);

// De dobbelsteen van de server: u in [0, 1), uit crypto (tests zetten ctx.worp).
const veiligeWorp = () => crypto.randomInt(0, 2 ** 32) / 2 ** 32;

/*
 * Wat de speler ziet: bronnen, cel met borg en begin, ziekenhuis met ontslag, wachttijden, tegoed, en onder `justitie`
 * (T.justitie in de browser) de toestand plus wat elke keuze nu kost. cel_tot, ziekenhuis_tot en borg hebben dezelfde
 * vorm als in de opstartgegevens (routes/spel.js).
 */
function overzicht(st, t, w, nu) {
  const b = R.beeld(st, nu);
  if (b.cel) {
    b.cel.borg = { bank: R.borg(st, nu, 'bank'), zwart: R.borg(st, nu, 'zwart') };
    b.cel.sinds = st.cel.sinds || null;
  }
  if (b.ziekenhuis) b.ziekenhuis.ontslag = R.ontslag(st);
  const arrestaties = (st.arrestaties || []).filter(x => x <= nu);
  const L = LID.L[st.tier];
  const justitieUit = {
    cel_tot: b.cel ? b.cel.tot : null,
    ziekenhuis_tot: b.ziekenhuis ? b.ziekenhuis.tot : null,
    borg: b.cel ? b.cel.borg.bank : 0,
    cel_sinds: b.cel ? b.cel.sinds : null,
    ondergedoken: w.onderduiken || null,
    controle: w.controle ? { tot: w.controle, sterren: sterrenNu(st) } : null,
    arrestatie: arrestaties.length ? Math.max(...arrestaties) : null,
    account_sinds: st.beginnersdagTot ? st.beginnersdagTot - 24 * 3600 * 1000 : null,
    lid: { tier: st.tier, L },
    keuzes: {
      onderduiken: J.ONDERDUIK_MINUTEN.map(m => ({ minuten: m, prijs: onderduikPrijs(st, m), hitte: Math.min(Math.ceil(b.hitte), Math.round(onderduikHitte(st, m))) })),
      omkopen: { prijs: omkoopPrijs(st), kans: omkoopKans(st), sterren: sterrenNu(st) },
      meewerken: { boete: Math.floor((t ? t.zwart : 0) * J.MEEWERK_BOETE), hitte: J.MEEWERK_HITTE },
      hitteMinS: TIJDEN.duur('hitte', st.tier)
    }
  };
  return { nu, bronnen: b, wacht: w, tegoed: tegoed.voorBrowser(t), justitie: justitieUit };
}

// Is deze speler nu ondergedoken? Geeft de eindtijd (ms) of 0. Voor de routes van klus, dealen en witwassen.
async function ondergedoken(q, accountId, nu) {
  const t = await wacht.tot(q, accountId, 'onderduiken');
  return t > nu ? t : 0;
}

// Een controle openzetten (de klus bij ★ en hoger, 01 §7.1). Binnen een opdracht; geeft de eindtijd.
async function zetControle(c, accountId, nu) {
  return wacht.zet(c, accountId, 'controle', nu + J.CONTROLE_MS);
}

module.exports = function justitie(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const lezen = [sessie(ctx)];
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];

  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }

  // één handler voor fouten van het spel; de rest naar de gewone foutafhandeling
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.get('/api/justitie', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    const st = await bron.bekijk(ctx.db, id, nu);
    const t = await tegoed.lees(ctx.db, id);
    const w = await wacht.lees(ctx.db, id, nu);
    res.set('Cache-Control', 'no-store').json(overzicht(st, t, w, nu));
  }));

  app.post('/api/justitie/borg', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    const rekening = body.rekening === undefined ? 'bank' : body.rekening;
    if (rekening !== 'bank' && rekening !== 'zwart') throw new SpelFout(400, 'ongeldig', 'Kies de bank of zwart geld.');
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/borg', verzoek: { rekening }, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!st.cel) throw new SpelFout(409, 'niet_in_cel', 'Je zit niet in de cel.');
      const bedrag = R.borg(st, o.nu, rekening);
      if (bedrag > 0) {
        await o.boek(rekening, -bedrag, rekening === 'zwart' ? 'advocaat' : 'borg', { detail: { tot: st.cel.tot } });
        o.tegoed[rekening] -= bedrag;
      }
      bron.vrijlaten(st);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening, bedrag } }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/ziekenhuis', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/ziekenhuis', verzoek: {}, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!st.ziekenhuis) throw new SpelFout(409, 'niet_in_ziekenhuis', 'Je ligt niet in het ziekenhuis.');
      const bedrag = R.ontslag(st);
      await o.boek('bank', -bedrag, 'ontslag');
      o.tegoed.bank -= bedrag;
      st.ziekenhuis = null;
      st.hp = { w: R.B.HP_NA_ZIEKENHUIS, t: o.nu };
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening: 'bank', bedrag } }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/onderduiken', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    const minuten = body.minuten;
    if (!J.ONDERDUIK_MINUTEN.includes(minuten)) throw new SpelFout(400, 'ongeldig', 'Kies 15, 30, 60 of 120 minuten.');
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/onderduiken', verzoek: { minuten }, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      bron.eisVrij(st, o.nu);
      const al = await ondergedoken(o.c, id, o.nu);
      if (al) throw new SpelFout(409, 'al_ondergedoken', 'Je bent al ondergedoken.', { tot: al });
      if (!(st.hitte.w > 0)) throw new SpelFout(409, 'geen_hitte', 'Niemand zoekt je. Onderduiken is nu niet nodig.');
      const prijs = onderduikPrijs(st, minuten);
      await o.boek('zwart', -prijs, 'onderduiken', { detail: { minuten } });
      o.tegoed.zwart -= prijs;
      const hitte = Math.min(st.hitte.w, onderduikHitte(st, minuten));
      R.hitteErbij(st, -hitte);
      const tot = await wacht.zet(o.c, id, 'onderduiken', o.nu + minuten * 60 * 1000);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening: 'zwart', bedrag: prijs }, ondergedoken: { tot, minuten, hitte: Math.round(hitte * 100) / 100 } },
        overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/controle', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    const keuze = body.keuze;
    if (keuze !== 'meewerken' && keuze !== 'omkopen') throw new SpelFout(400, 'ongeldig', 'Kies meewerken of omkopen.');
    const worp = typeof ctx.worp === 'function' ? ctx.worp : veiligeWorp;
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/controle', verzoek: { keuze }, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!(await wacht.tot(o.c, id, 'controle') > o.nu)) throw new SpelFout(409, 'geen_controle', 'Er is geen controle.');
      bron.eisVrij(st, o.nu);
      const sterren = sterrenNu(st);
      let afloop;
      if (keuze === 'meewerken') {
        const boete = Math.floor(o.tegoed.zwart * J.MEEWERK_BOETE);
        if (boete > 0) { await o.boek('zwart', -boete, 'controle', { detail: { keuze, sterren } }); o.tegoed.zwart -= boete; }
        R.hitteErbij(st, J.MEEWERK_HITTE);
        afloop = { keuze, gelukt: true, betaald: boete, hitte: J.MEEWERK_HITTE, cel: null };
      } else {
        const prijs = omkoopPrijs(st);
        const kans = omkoopKans(st);
        await o.boek('zwart', -prijs, 'omkoop', { detail: { sterren, kans } });
        o.tegoed.zwart -= prijs;
        const gelukt = kans >= 1 || worp() < kans;
        let cel = null;
        if (!gelukt) {
          // 5 × sterren minuten is de straf zelf; de celformule (hitte, recidive, lidmaatschap) gaat erover heen
          const c = await bron.zetCel(o, st, { straf: J.OMKOOP_CEL_PER_STER * sterren, reden: 'controle' });
          cel = { tot: c.celTot, duurS: Math.round(c.duurS), beslag: c.beslag };
        }
        afloop = { keuze, gelukt, betaald: prijs, kans, hitte: 0, cel };
      }
      await wacht.zet(o.c, id, 'controle', o.nu);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ controle: afloop }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));
};

module.exports.J = J;
module.exports.ondergedoken = ondergedoken;
module.exports.zetControle = zetControle;
