'use strict';
// Een testaccount een personage geven zoals "Wie ben jij?" dat doet: POST /api/persoon (de server controleert het
// personage en zet naam en achtergrond). Sinds de integratie (M1-27) weigert POST /api/spel/bewaar een personage dat de
// browser zelf in S.profiel.char zet; tests gebruiken daarom deze route.
//
//   await geefPersoon(request, URL)          request = Playwright APIRequestContext (context.request) met de sessiecookie
//   await geefPersoon(request, URL, { persoon, straatnaam })
// Geeft het antwoord van de server ({rev, stand, straatnaam, ...}).

const Persoon = require('../../gedeeld/persoon/persoon');

async function geefPersoon(request, URL, { persoon, straatnaam } = {}) {
  const p = Object.assign({}, persoon || Persoon.schoon(Persoon.VOORBEELDEN[0]));
  const h = { Origin: URL, 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
  // het eerste schrijfverzoek claimt het apparaat (mw/apparaat.js); /api/spel/claim maakt dit apparaat het actieve
  await request.post(URL + '/api/spel/claim', { headers: h });
  // zonder opgegeven naam: de straatnaam die het account al heeft (die blijft van hem)
  let naam = straatnaam;
  if (!naam) {
    const ik = await request.get(URL + '/api/ik');
    naam = ik.ok() ? (await ik.json()).straatnaam : null;
  }
  const r = await request.post(URL + '/api/persoon', {
    headers: h, data: { persoon: p, straatnaam: naam || 'x', naam_auto: !naam }
  });
  if (r.status() !== 200) throw new Error(`personage geven mislukt: ${r.status()} ${await r.text()}`);
  return r.json();
}

module.exports = { geefPersoon };
