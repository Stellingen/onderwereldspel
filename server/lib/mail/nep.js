'use strict';
// Nep-verzender (M5-05): voor lokaal en de tests. Verstuurt nooit iets. Elke mail komt in het geheugen (de laatste 200)
// en, als er een map is, als JSON-bestand in die map: <tijd>-<soort>-<volgnummer>.json met {aan, soort, onderwerp, tekst, html}.
// Tests met een eigen serverproces lezen die map; tests in hetzelfde proces lezen verzonden().

const fs = require('fs');
const path = require('path');

function maakNep({ map = null } = {}) {
  const lijst = [];
  let n = 0;
  if (map) fs.mkdirSync(map, { recursive: true });
  return {
    naam: 'nep',
    async stuur(m) {
      n++;
      const rij = Object.assign({ t: new Date().toISOString(), nr: n }, m);
      lijst.push(rij);
      if (lijst.length > 200) lijst.shift();
      if (map) {
        const bestand = path.join(map, `${Date.now()}-${m.soort || 'mail'}-${String(n).padStart(4, '0')}.json`);
        await fs.promises.writeFile(bestand, JSON.stringify(rij, null, 2));
      }
      return { ok: true, id: `nep-${n}` };
    },
    verzonden: () => lijst.slice(),
    leeg: () => { lijst.length = 0; }
  };
}

module.exports = { maakNep };
