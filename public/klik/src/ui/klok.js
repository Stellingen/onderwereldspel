/* ui/klok.js (M1-20, ontwerp 03 §2.2 "Dagdeel" en §4.1): het dagdeel van de echte dag, in servertijd.
 *
 *   OW.dagdeel(ms)        'nacht' (0 tot 6 uur), 'ochtend' (6 tot 12), 'middag' (12 tot 18), 'avond' (18 tot 24),
 *                         in Amsterdamse tijd; zonder ms: nu
 *   OW.groet(ms)          'Goedemorgen', 'Goedemiddag', 'Goedenavond' of 'Goedenacht'
 *   OW.klok.dagdeel.start()  zet <html data-dagdeel> (de lucht-tokens in 02-tokens.css) en zet een wekker op de
 *                         volgende grens; de schil roept dit één keer aan na het opstarten
 *
 * Geen eigen timer: de wekker van kern/klok.js roept OW.na(false) en de schil kijkt dan opnieuw. Tussen twee grenzen
 * verandert er niets in het document.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const GRENZEN = [[0, 'nacht'], [6, 'ochtend'], [12, 'middag'], [18, 'avond']];
  const GROET = { nacht: 'Goedenacht', ochtend: 'Goedemorgen', middag: 'Goedemiddag', avond: 'Goedenavond' };

  function uur(ms) { return OW.tijd.delen(ms == null ? OW.nu() : ms).u; }

  OW.dagdeel = function (ms) {
    const u = uur(ms);
    let deel = 'nacht';
    for (const [g, n] of GRENZEN) if (u >= g) deel = n;
    return deel;
  };
  OW.groet = ms => GROET[OW.dagdeel(ms)];

  // ms tot het volgende hele uur dat een grens is (wandklok; zomer- en wintertijd rekent OW.tijd)
  function volgendeGrens(nu) {
    const d = OW.tijd.delen(nu);
    let u = d.u + 1;
    while (u % 6) u++;
    return nu + ((u - d.u) * 3600 - d.min * 60 - d.s) * 1000 + 50;
  }

  let laatste = null;
  function zet() {
    const nu = OW.nu();
    const deel = OW.dagdeel(nu);
    if (deel !== laatste) {
      laatste = deel;
      document.documentElement.setAttribute('data-dagdeel', deel);
    }
    OW.wekker(volgendeGrens(nu));
  }
  OW.klok.dagdeel = { start: zet, bijwerken: zet };
})(globalThis);
