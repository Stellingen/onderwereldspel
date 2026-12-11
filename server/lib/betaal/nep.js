'use strict';
// Nep-provider (M5-06, ontwerp 02 §6.6): voor lokaal en de tests. Praat met niemand; alles staat in het geheugen van dit
// proces. De betaalpagina is /dev/betaal/<pid> (routes/betaal.js) met de knoppen Betaald, Mislukt, Verlopen en
// Teruggeboekt. In productie start de server niet met deze provider (lib/betaal/index.js).
//
// Zelfde vorm als elke provider (lib/betaal/index.js). Statussen zijn al de onze: open, betaald, mislukt, verlopen,
// geannuleerd. Extra voor tests en de dev-pagina:
//   zet(pid, status)            de uitkomst kiezen (zoals de klant bij de bank)
//   terugboeken(pid)            een terugboeking door de bank (chargeback)
//   incassoUitkomst(status)     wat de volgende incasso's worden ('betaald' standaard, of 'mislukt')
//   lijst()                     alle betalingen (kopie)

const crypto = require('crypto');

const STATUSSEN = ['open', 'betaald', 'mislukt', 'verlopen', 'geannuleerd'];

function maakNep() {
  const betalingen = new Map();
  const mandaten = new Map();         // mandaat → {klant, geldig}
  const idems = new Map();            // idempotentiesleutel → pid
  let incassoStatus = 'betaald';
  const nieuwId = v => `${v}_nep${crypto.randomBytes(6).toString('hex')}`;

  function maak(o, extra) {
    if (o.idem && idems.has(o.idem)) return betalingen.get(idems.get(o.idem));
    if (!Number.isInteger(o.bedrag_cent) || o.bedrag_cent <= 0) throw new Error('nep: bedrag_cent ontbreekt');
    const b = Object.assign({
      pid: nieuwId('tr'), status: 'open', bedrag_cent: o.bedrag_cent, valuta: 'EUR', meta: o.meta || {},
      methode: null, terug_cent: 0, teruggeboekt: false, klant: o.klant || null, mandaat: o.mandaat || null,
      eerste: !!o.eerste, omschrijving: String(o.omschrijving || '')
    }, extra);
    betalingen.set(b.pid, b);
    if (o.idem) idems.set(o.idem, b.pid);
    return b;
  }

  const kopie = b => ({
    pid: b.pid, status: b.status, bedrag_cent: b.bedrag_cent, valuta: b.valuta, meta: Object.assign({}, b.meta),
    methode: b.methode, terug_cent: b.terug_cent, teruggeboekt: b.teruggeboekt, klant: b.klant,
    mandaat: b.status === 'betaald' ? b.mandaat : null
  });

  return {
    naam: 'nep',
    async checkout(o) {
      const klant = o.eerste ? (o.klant || nieuwId('cst')) : null;
      const b = maak(Object.assign({}, o, { klant }));
      return { pid: b.pid, url: `/dev/betaal/${b.pid}`, klant: b.klant };
    },
    async haal(pid) {
      const b = betalingen.get(pid);
      if (!b) { const e = new Error('nep: onbekende betaling'); e.status = 404; throw e; }
      return kopie(b);
    },
    async incasso(o) {
      const m = mandaten.get(o.mandaat);
      if (!m || !m.geldig || m.klant !== o.klant) throw new Error('nep: geen geldige machtiging');
      const b = maak(o, { status: incassoStatus, methode: 'incasso', klant: o.klant, mandaat: o.mandaat });
      return { pid: b.pid };
    },
    async mandaatGeldig(klant, mandaat) { const m = mandaten.get(mandaat); return !!(m && m.geldig && m.klant === klant); },
    async trekIn(klant, mandaat) { const m = mandaten.get(mandaat); if (m && m.klant === klant) m.geldig = false; },
    async terug(pid, bedrag_cent, o = {}) {
      const b = betalingen.get(pid);
      if (!b || b.status !== 'betaald') throw new Error('nep: niet terug te betalen');
      if (o.idem && b['terug_' + o.idem]) return { id: b['terug_' + o.idem] };
      if (!Number.isInteger(bedrag_cent) || bedrag_cent <= 0 || b.terug_cent + bedrag_cent > b.bedrag_cent) throw new Error('nep: ongeldig bedrag');
      b.terug_cent += bedrag_cent;
      const id = nieuwId('re');
      if (o.idem) b['terug_' + o.idem] = id;
      return { id };
    },
    // de inhoud van een webhook is alleen een kenmerk; de status halen we altijd zelf op
    leesWebhook(req) {
      const b = req.body || {};
      const id = typeof b.id === 'string' ? b.id : '';
      return /^tr_nep[0-9a-f]{12}$/.test(id) ? [id] : [];
    },
    // ---------------------------------------------------------------- alleen nep
    zet(pid, status) {
      const b = betalingen.get(pid);
      if (!b || !STATUSSEN.includes(status)) return false;
      if (b.status !== 'open') return false;            // net als bij een echte provider: alleen vanuit open
      b.status = status;
      if (status === 'betaald') {
        b.methode = b.methode || 'ideal';
        if (b.eerste) { b.mandaat = b.mandaat || nieuwId('mdt'); mandaten.set(b.mandaat, { klant: b.klant, geldig: true }); }
      }
      return true;
    },
    terugboeken(pid) { const b = betalingen.get(pid); if (!b || b.status !== 'betaald') return false; b.teruggeboekt = true; return true; },
    incassoUitkomst(s) { if (STATUSSEN.includes(s)) incassoStatus = s; },
    lijst: () => [...betalingen.values()].map(kopie),
    bestaat: pid => betalingen.has(pid)
  };
}

module.exports = { maakNep, STATUSSEN };
