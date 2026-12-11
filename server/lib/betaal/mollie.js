'use strict';
// Mollie-adapter (M5-06, ontwerp 02 §6.6). Werkt alleen met OW_MOLLIE_SLEUTEL in de omgeving; de sleutel staat nooit in
// code, logs of antwoorden. De HTTP-laag (`fetch`) is in te voeren, zodat de tests een nagemaakte laag gebruiken en er
// nooit een verzoek naar Mollie gaat.
//
// Mollie API v2: POST /payments, GET /payments/:id, POST /payments/:id/refunds, POST /customers,
// GET en DELETE /customers/:klant/mandates/:mandaat. Bedragen gaan als tekst met twee decimalen ("5.99"); wij rekenen in
// centen en zetten pas aan de rand om. De webhook bevat alleen `id=tr_…`; de status halen we altijd zelf op (haal).
// We slaan alleen het kenmerk op (tr_…, cst_…, mdt_…), nooit kaart- of rekeninggegevens; haal() geeft die ook niet door.

const BASIS = 'https://api.mollie.com/v2';

// Mollie → onze status (betalingen.status)
const STATUS = {
  open: 'open', pending: 'open', authorized: 'open',
  paid: 'betaald', failed: 'mislukt', expired: 'verlopen', canceled: 'geannuleerd'
};

const naarBedrag = cent => {
  if (!Number.isInteger(cent) || cent <= 0) throw new Error('mollie: bedrag moet een positief aantal centen zijn');
  return { currency: 'EUR', value: (cent / 100).toFixed(2) };
};
const naarCent = a => {
  if (!a || typeof a.value !== 'string' || !/^\d+\.\d{2}$/.test(a.value)) return 0;
  const [e, c] = a.value.split('.');
  return Number(e) * 100 + Number(c);
};

function instellingen(env = process.env) {
  const sleutel = env.OW_MOLLIE_SLEUTEL;
  if (!sleutel || !/^(test|live)_[A-Za-z0-9]{20,}$/.test(sleutel)) return null;
  return { sleutel };
}

/*
 * o = { sleutel, site (https://…, voor redirect en webhook), fetch (standaard globalThis.fetch), basis, timeoutMs }
 */
function maakMollie(o) {
  if (!o || !o.sleutel) throw new Error('mollie: geen sleutel');
  const doeFetch = o.fetch || globalThis.fetch;
  const basis = o.basis || BASIS;
  const site = String(o.site || '').replace(/\/+$/, '');
  const timeoutMs = o.timeoutMs || 15000;

  async function api(methode, pad, lijf, idem) {
    const kop = { authorization: `Bearer ${o.sleutel}`, accept: 'application/json' };
    if (lijf) kop['content-type'] = 'application/json';
    if (idem) kop['idempotency-key'] = String(idem).slice(0, 64);
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    let r;
    try {
      r = await doeFetch(basis + pad, { method: methode, headers: kop, body: lijf ? JSON.stringify(lijf) : undefined, signal: ctl ? ctl.signal : undefined });
    } finally { if (t) clearTimeout(t); }
    if (r.status === 204) return null;
    let d = null;
    try { d = await r.json(); } catch (e) { d = null; }
    if (!r.ok) {
      // geen inhoud van het antwoord in de fout: alleen de status
      const e = new Error(`mollie: ${methode} ${pad.split('/')[1]} gaf ${r.status}`);
      e.status = r.status;
      throw e;
    }
    return d;
  }

  return {
    naam: 'mollie',
    async checkout({ bedrag_cent, omschrijving, eerste, klant, idem, meta, terugUrl }) {
      let cst = klant || null;
      if (eerste && !cst) cst = (await api('POST', '/customers', { metadata: { account: meta && meta.account } }, idem && idem + '-k')).id;
      const lijf = {
        amount: naarBedrag(bedrag_cent),
        description: String(omschrijving || 'Onderwereld').slice(0, 255),
        redirectUrl: site + (terugUrl || '/lidmaatschap'),
        webhookUrl: `${site}/api/betaal/webhook/mollie`,
        metadata: meta || {}
      };
      if (eerste) { lijf.sequenceType = 'first'; lijf.customerId = cst; }
      const p = await api('POST', '/payments', lijf, idem);
      const url = p && p._links && p._links.checkout && p._links.checkout.href;
      if (!p || typeof p.id !== 'string' || !url) throw new Error('mollie: onvolledig antwoord bij checkout');
      return { pid: p.id, url, klant: cst };
    },
    async haal(pid) {
      if (!/^tr_[A-Za-z0-9]{4,40}$/.test(String(pid))) { const e = new Error('mollie: ongeldig kenmerk'); e.status = 404; throw e; }
      const p = await api('GET', `/payments/${pid}`);
      return {
        pid: p.id,
        status: STATUS[p.status] || 'open',
        bedrag_cent: naarCent(p.amount),
        valuta: p.amount && p.amount.currency,
        meta: p.metadata || {},
        methode: typeof p.method === 'string' ? p.method.slice(0, 20) : null,
        terug_cent: naarCent(p.amountRefunded),
        teruggeboekt: naarCent(p.amountChargedBack) > 0,
        klant: p.customerId || null,
        mandaat: p.mandateId || null
      };
    },
    async incasso({ mandaat, klant, bedrag_cent, omschrijving, idem, meta }) {
      const p = await api('POST', '/payments', {
        amount: naarBedrag(bedrag_cent), description: String(omschrijving || 'Onderwereld').slice(0, 255),
        sequenceType: 'recurring', customerId: klant, mandateId: mandaat,
        webhookUrl: `${site}/api/betaal/webhook/mollie`, metadata: meta || {}
      }, idem);
      return { pid: p.id };
    },
    async mandaatGeldig(klant, mandaat) {
      try { const m = await api('GET', `/customers/${klant}/mandates/${mandaat}`); return !!m && m.status === 'valid'; } catch (e) {
        if (e.status === 404) return false;
        throw e;
      }
    },
    async trekIn(klant, mandaat) { await api('DELETE', `/customers/${klant}/mandates/${mandaat}`); },
    async terug(pid, bedrag_cent, o = {}) {
      const r = await api('POST', `/payments/${pid}/refunds`, { amount: naarBedrag(bedrag_cent), description: 'Herroeping Onderwereld' }, o.idem);
      return { id: r && r.id };
    },
    // Mollie stuurt application/x-www-form-urlencoded met alleen id=tr_…
    leesWebhook(req) {
      const b = req.body || {};
      const id = typeof b.id === 'string' ? b.id : '';
      return /^tr_[A-Za-z0-9]{4,40}$/.test(id) ? [id] : [];
    }
  };
}

module.exports = { maakMollie, instellingen, STATUS, naarBedrag, naarCent, BASIS };
