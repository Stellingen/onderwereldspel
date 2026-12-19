/*
 * gedeeld/data/status.js (A2-9, besluit groepseigenaar 12 dec: voorstel A uit docs/revamp/bouw/late-spel-voorstel.md)
 * Statusbezit: dure dingen die alleen laten zien wie je bent. Ze leveren niets op (geen kans, buit, XP of inkomen), tellen
 * niet als vermogen voor de belasting en zijn niet te verkopen (het geld is uitgegeven). Ze geven een titel op je profiel,
 * een rand op de ranglijst en tellen voor de ranglijst "Aanzien" (wat je er dit seizoen aan uitgaf).
 * Prijs = maal × I(rang waar het opengaat), in hele centen: vast, niet afhankelijk van je eigen rang. Voor iedereen gelijk.
 * Draait in Node (CommonJS) en in de browser (OW.data.status). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.status = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';
  var inNode = typeof module === 'object' && module && module.exports && typeof require === 'function';
  function E() { return inNode ? require('../regels/eenheden') : wortel.OW.regels.eenheden; }

  // [id, naam, vanaf rang, maal × I(vanaf rang), hooguit, titel, rand]. Prijs en rand lopen samen op: elk ding is duurder
  // dan het ding erboven en heeft een hogere rand (hertest punt 10, besluit 18 dec; het kunstwerk was 20 × I(16) en daarmee
  // goedkoper dan het renpaard met een lagere rand). De prijs is rond: twee cijfers en dan nullen (€ 4.700.000, geen € 4.659.617).
  var RIJEN = [
    ['speedboot', 'Speedboot', 12, 20, 1, 'Kapitein', 'brons'],
    ['renpaard', 'Renpaard', 14, 40, 1, 'Stalhouder', 'zilver'],
    ['kunst', 'Kunstwerk voor je collectie', 16, 40, 5, 'Verzamelaar', 'goud'],
    ['jacht', 'Jacht', 18, 100, 1, 'Reder', 'platina'],
    ['eiland', 'Eigen eiland', 19, 400, 1, 'Eilandbezitter', 'diamant']
  ];
  var S = Object.freeze({
    TERUG: 0,                 // niet te verkopen: het geld is uitgegeven (besluit 12 dec, vastgelegd in FEITEN §13)
    SOORT: 'status'           // soort in `bezit` en in het grootboek
  });
  var LIJST = null, PER_ID = null;
  // een bedrag in centen naar twee significante cijfers in hele euro's (€ 4.659.617,02 → € 4.700.000)
  function rond(c) {
    var e = c / 100;
    if (!(e >= 100)) return Math.round(e) * 100;
    var stap = Math.pow(10, Math.floor(Math.log10(e)) - 1);
    return Math.round(e / stap) * stap * 100;
  }
  function lijst() {
    if (LIJST) return LIJST;
    LIJST = Object.freeze(RIJEN.map(function (x, i) {
      return Object.freeze({ id: x[0], naam: x[1], rang: x[2], maal: x[3], max: x[4], titel: x[5], rand: x[6], volgorde: i,
        prijs: rond(E().centen(x[3] * E().I(x[2]))) });
    }));
    PER_ID = Object.create(null);
    LIJST.forEach(function (d) { PER_ID[d.id] = d; });
    return LIJST;
  }
  function ding(id) { lijst(); return (typeof id === 'string' && PER_ID[id]) || null; }
  // De titel en de rand van wie deze dingen heeft: die van het duurste (de hoogste in de lijst), of null.
  function hoogste(ids) {
    var best = null;
    (ids || []).forEach(function (id) { var d = ding(id); if (d && (!best || d.volgorde > best.volgorde)) best = d; });
    return best ? { id: best.id, titel: best.titel, rand: best.rand } : null;
  }
  return { S: S, lijst: lijst, ding: ding, hoogste: hoogste };
});
