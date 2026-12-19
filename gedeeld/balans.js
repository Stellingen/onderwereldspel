/*
 * gedeeld/balans.js (pakket M2-25)
 * De doelen van de balanspoort (`npm run sim -- --streng`): wat de simulatie over het hele klikspel moet halen.
 * Alleen getallen die nergens anders staan; de rest leest de poort waar het staat (tempo uit gedeeld/regels/rangen.js en
 * FEITEN §2, het plafond op bijverdiensten uit gedeeld/data/doelen.js G.PLAFOND_DEEL).
 *
 * Bronnen: ontwerp 01 §3 (tempo, test 4), §2.1 (bijverdiensten ≤ 15%), §12.2 (vermogen per dag, de geldband), §0.10 en
 * besluit C (leden kopen tempo, geen kans of buit), besluit groepseigenaar (tolerantie 3%), BOUWPLAN M2-25.
 * Een getal hier veranderen: FEITEN §12b en dit bestand in dezelfde commit, met de poort groen.
 *
 * Draait in Node (CommonJS) en in de browser (OW.balans). Geen DOM. Niet in een bundel: alleen de poort leest het.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.balans = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  function vries(o) {
    Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') vries(o[k]); });
    return Object.freeze(o);
  }

  var B = {
    // Leden halen per energiepunt hooguit zoveel meer buit dan een gratis speler van hetzelfde type (deel van gratis).
    // Meer is gekochte buit (besluit C); de marge dekt het tempo-effect van de kortere wachttijd (besluit groepseigenaar).
    TOLERANTIE: 0.03,

    // Klussen leveren een gewone speler gemiddeld hooguit zoveel × W(r) per energiepunt, netto (inleg en boete eraf), tot
    // Peetvader (besluit groepseigenaar 12 dec). Het gezamenlijke plafond op de buitbonussen staat in kans.js BONUS_MAX.
    KLUS_W_MAX: 1.10,

    // Geen bron behalve klussen levert in een fase meer dan dit deel van het bruto inkomen (anders maakt hij de rest
    // overbodig). Klussen zelf: minstens KLUS_MIN, zodat de kern van het spel de kern blijft. Fasen als 01 §12.1.
    AANDEEL_MAX: 0.40,
    KLUS_MIN: 0.40,
    FASEN: [
      { id: 'begin', naam: 'begin (rang 0 tot 5)', van: 0, tot: 5 },
      { id: 'midden', naam: 'midden (rang 6 tot 13)', van: 6, tot: 13 },
      { id: 'laat', naam: 'laat (rang 14 tot 19)', van: 14, tot: 19 }
    ],

    // Dag van Peetvader per spelerstype. `gewoon` is de speler van FEITEN §2 (5 keer per dag de tank leeg, ±1 uur):
    // gratis dag 82 tot 88 (FEITEN 85, besluit 12 dec), VIP en High roller als verhouding tot gratis (01 test 4: 18% en 31% sneller).
    // Voor de andere twee noemt FEITEN geen dag; de poort toetst dan de verhoudingen:
    // `gelegenheid` (20 minuten per dag): haalt Peetvader binnen GRATIS_MAX dagen; een lid is niet trager en hooguit zo
    //   veel sneller als bij de gewone speler (met korte sessies kan hij zijn extra energie maar deels kwijt).
    // `fanatiek` (4 uur, alles perfect): sneller dan de gewone speler, hooguit `sneller[1]` ×. Die grens is het product
    //   van wat het ontwerp hem bewust geeft: perfect spel (XP ×1,07 en ±11% vaker raak), alle opkikkers (+8% energie),
    //   het volle kledingplafond (XP en energie +5% meer dan half) en vaker een opdracht: samen ±1,45.
    TEMPO: {
      // leden: de lijn 100 / 120 / 140% (besluit eigenaar 19 dec); de top hooguit ongeveer een derde sneller (lid-lijn.md)
      // XP per klus gelijk, energie × 1,1 / 1,2: de ondergrens volgt de energie (gemeten 1,07 en 1,14; besluit 19 dec avond)
      gewoon: { gratis: [82, 88], vip: [1.05, 1.25], hr: [1.10, 1.35] },   // 82 tot 88: besluit groepseigenaar 12 dec
      gelegenheid: { gratisMax: 240, vip: [1.00, 1.25], hr: [1.00, 1.35] },
      fanatiek: { sneller: [1.00, 1.50], vip: [1.05, 1.25], hr: [1.10, 1.35] }
    },

    // De geldband (01 §12.2 × 1,30): vermogen = zwart + wit + bank en beleggen + panden + 60% van wat in zaken zit, in
    // euro, voor de gewone speler. De poort toetst dat de geldhoeveelheid niet harder groeit dan RUIMTE × de band (gewone speler) en
    // RUIMTE_FANATIEK × de band (fanatiekeling). Lager mag; dat staat als informatie in het rapport.
    // De band is die van 01 §12.2 × BIJBRONNEN (1,30): 01 rekende zonder baantje, bijverdiensten en opdrachten, die bewust
    // ontworpen zijn en blijven (besluit groepseigenaar 12 dec). VERMOGEN_01 is de tabel van 01 zelf.
    VERMOGEN_01: {
      gratis: [0.1e6, 2.9e6, 18e6, 38e6, 142e6, 269e6, 330e6],
      vip: [0.2e6, 4.9e6, 27e6, 57e6, 175e6, 307e6, 366e6],
      hr: [0.3e6, 7.3e6, 38e6, 76e6, 207e6, 343e6, 402e6]
    },
    BIJBRONNEN: 1.30,
    VERMOGEN: null,                // hieronder ingevuld: VERMOGEN_01 × BIJBRONNEN
    // ±25%: boven hooguit RUIMTE × de band; op dag ONDER_DAG (84) ook minstens ONDER × de band (besluit groepseigenaar)
    RUIMTE: 1.25,
    ONDER: 0.75,
    ONDER_DAG: 84,
    // Fanatiekeling: perfect spel geeft 1,33 × de buit per energiepunt (poort 'spelen': perfect 20 tot 40% meer), hij is
    // 1,34 × zo snel bij de hogere rangen (W(r) groeit 1,3 per rang) en heeft ±10% meer energie (alle opkikkers, vol
    // kledingplafond). Samen ±3 tot 4 × het vermogen van de gewone speler op dag 30 tot 84; grens 4,5 × de band
    // (M2-25, gemeten 2,6 tot 4,0; ter bevestiging aan de groepseigenaar).
    RUIMTE_FANATIEK: 4.5,

    // Een geldlus (heen en weer handelen, kopen en verkopen, lenen en sparen, witwassen in een kring) levert per ronde
    // hooguit dit op (deel van de inleg). Positief is een fout; 0 mag (geld terug binnen de bedenktijd).
    // Geen enkele weg van zwart naar wit kost minder dan 12%: dat getal staat in gedeeld/grenzen.js (WITWAS_MAX_DEEL).
    LUS_MAX: 0
  };
  B.VERMOGEN = { dagen: [7, 30, 60, 84, 180, 365, 730] };
  ['gratis', 'vip', 'hr'].forEach(function (t) {
    B.VERMOGEN[t] = B.VERMOGEN_01[t].map(function (v) { return Math.round(v * B.BIJBRONNEN); });
  });
  return vries(B);
});
