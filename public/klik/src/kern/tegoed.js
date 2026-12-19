/* kern/tegoed.js (M1-02, ontwerp 02 §3.1): de enige plek die T schrijft.
 *
 * T komt alleen van de server en wordt door de browser nooit opgeslagen of gewijzigd:
 *   T = { tegoed: {zwart, kluis, bank, fiches, xp, rang}, tier, tier_tot, bron: {energie, gezondheid, hitte, cel, …},
 *         wacht: {'klus:zakken': t, …}, justitie, vaardig, bezit, verdacht }
 * Bedragen in hele centen, tijden in ms servertijd.
 *
 *   OW.tegoed.neem(antw)   na elk serverantwoord (kern/api.js doet dat zelf): neemt over wat erin zit en roept OW.na()
 *                          als er iets veranderde. `bronnen` uit een antwoord wordt T.bron.
 *
 * T is bevroren en de globale naam heeft alleen een getter: `T.tegoed.zwart = 5` of `T = {}` gooit een fout. Zo kan geen
 * oude of nieuwe code stiekem geld of xp in de browser zetten (de server beslist toch, maar het scherm zou liegen).
 */
(function (w) {
  'use strict';
  const OW = w.OW;

  // veld in het antwoord → veld in T
  const VELDEN = {
    tegoed: 'tegoed', tier: 'tier', tier_tot: 'tier_tot', bronnen: 'bron', bron: 'bron', wacht: 'wacht',
    justitie: 'justitie', vaardig: 'vaardig', bezit: 'bezit', verdacht: 'verdacht',
    wit: 'wit'                      // {spaar, deposito, beleggen}: wit geld buiten je betaalrekening (opstart en bank)
  };

  function vries(x) {
    if (x && typeof x === 'object' && !Object.isFrozen(x)) {
      Object.freeze(x);
      for (const k of Object.keys(x)) vries(x[k]);
    }
    return x;
  }

  let huidig = vries({ tegoed: null, tier: 0, tier_tot: null, bron: null, wacht: {}, justitie: null, vaardig: null, bezit: [], verdacht: false, wit: null });
  const json = new Map();          // veld → laatst gezien JSON, om "niets veranderd" goedkoop te zien

  Object.defineProperty(w, 'T', {
    configurable: false,
    enumerable: true,
    get() { return huidig; },
    set() { throw new TypeError('T komt alleen van de server (kern/tegoed.js)'); }
  });

  OW.tegoed = {
    neem(antw) {
      if (!antw || typeof antw !== 'object') return false;
      let nieuw = null;
      for (const [van, naar] of Object.entries(VELDEN)) {
        if (!Object.prototype.hasOwnProperty.call(antw, van) || antw[van] === undefined) continue;
        // `tier` in T is het nummer 0, 1 of 2; GET /api/lid (en lib/lid.js) noemt de naam ('vip') ook `tier`: die hoort
        // niet in T (anders hangt T.tier af van welk antwoord het laatst binnenkwam)
        if (van === 'tier' && !(Number.isInteger(antw.tier) && antw.tier >= 0 && antw.tier <= 2)) continue;
        const j = JSON.stringify(antw[van]);
        if (json.get(naar) === j) continue;
        json.set(naar, j);
        if (!nieuw) nieuw = Object.assign({}, huidig);
        nieuw[naar] = vries(JSON.parse(j));       // eigen kopie: niemand houdt een verwijzing naar T vast
      }
      if (!nieuw) return false;
      huidig = vries(nieuw);
      OW.na(false);                                // T is geen deel van S: niets op te slaan
      return true;
    }
  };
})(globalThis);
