'use strict';
// Echte verzender (M5-05): een mailprovider met een HTTPS-API die JSON aanneemt (zoals de meeste providers).
// Werkt alleen als alle drie de omgevingsvariabelen er zijn:
//   OW_MAIL_API_URL     https-adres van de verzendroute van de provider
//   OW_MAIL_API_SLEUTEL sleutel, gaat mee als Authorization: Bearer (nooit in een log)
//   OW_MAIL_VAN         afzender, "Onderwereld <hulp@…>" (nooit een noreply-adres, 16-mails.md)
// Lijf: {from, to, subject, text, html, attachments?}. Geen klik- of opentracking: dat zetten we uit bij de provider.
// Welke provider het wordt, is een open punt van de eigenaar (mailprovider in feiten.js).

function instellingen(env) {
  const url = env.OW_MAIL_API_URL, sleutel = env.OW_MAIL_API_SLEUTEL, van = env.OW_MAIL_VAN;
  if (!url || !sleutel || !van) return null;
  if (!/^https:\/\//.test(url)) throw new Error('OW_MAIL_API_URL moet met https:// beginnen');
  return { url, sleutel, van };
}

function maakEcht(inst, { tijdMs = 10000 } = {}) {
  return {
    naam: 'echt',
    async stuur(m) {
      const r = await fetch(inst.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${inst.sleutel}` },
        body: JSON.stringify({
          from: inst.van, to: [m.aan], subject: m.onderwerp, text: m.tekst, html: m.html,
          attachments: (m.bijlagen || []).map(b => ({ filename: b.naam, content: Buffer.from(b.inhoud).toString('base64') }))
        }),
        signal: AbortSignal.timeout(tijdMs)
      });
      if (!r.ok) return { ok: false, status: r.status };
      const d = await r.json().catch(() => ({}));
      return { ok: true, id: d.id || null };
    }
  };
}

module.exports = { instellingen, maakEcht };
