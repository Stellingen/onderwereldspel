/* kern/mg-persoon.js (afwerkronde 2, koude start): het laatste bestand van de bundel mg.
 *
 * De tekenaar van het personage (bundel persoon, met de spritebladen) zit niet meer in kern.js maar laadt na het eerste
 * beeld. Een minigame kan dus beginnen voordat hij er is. Daarom wacht MG.speel (en MG.klus, dat MG.speel gebruikt) eerst
 * op OW.laad('persoon'); is hij er al, dan meteen. Verder verandert er niets aan het raamwerk.
 */
(function (w) {
  'use strict';
  const MG = w.MG, OW = w.OW;
  if (!MG || !OW || typeof OW.laad !== 'function') return;
  const klaar = () => !!(OW.Persoon && typeof OW.Persoon.sprites === 'function');
  const wacht = () => (klaar() ? Promise.resolve(true) : OW.laad('persoon'));
  for (const naam of ['speel', 'klus']) {
    const f = MG[naam];
    if (typeof f !== 'function' || f.__wachtOpPersoon) continue;
    const omhulsel = function (...a) {
      if (klaar()) return f.apply(this, a);
      return wacht().then(() => f.apply(this, a));
    };
    omhulsel.__wachtOpPersoon = true;
    MG[naam] = omhulsel;
  }
  if (!klaar()) OW.laad('persoon');
})(globalThis);
