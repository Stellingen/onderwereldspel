/* kern/staat.js (M1-02, ontwerp 02 §3.1 en §3.3, advies 02-techniek/04 §3.1).
 *
 * S is de stand zonder waarde (profiel, instellingen, ui, log, casinovoorkeur); de vorm staat in gedeeld/stand-schema.js.
 * Wijzigen mag overal waar het om zo'n keuze gaat; daarna OW.na(). Wat waarde heeft staat in T (kern/tegoed.js).
 *
 *   OW.staat.laad(stand)   S zetten uit de opstartgegevens (gemigreerd naar de huidige versie)
 *   OW.rev                 telt de wijzigingen (niet de kloktik)
 *   OW.na()                rev++, in het volgende frame alle vakken langs (kern/vak.js), OW.bewaar.later().
 *                          Hooguit één keer per frame; meer aanroepen in hetzelfde frame kosten niets.
 *   OW.na(false)           hetzelfde zonder OW.bewaar.later(): voor wat S niet raakt (serverantwoord, wekker)
 *   OW.eens(fn)            afgeleide waarde, hooguit één keer per rev gerekend
 *   OW.naTekenen(fn)       één keer na het volgende tekenen (flits, focus, scrollIntoView)
 *   OW.log(m, c)           regel in S.log (hooguit 30)
 */
(function (w) {
  'use strict';
  const OW = w.OW;

  w.S = w.S || null;
  OW.rev = 0;

  OW.staat = {
    laad(stand) {
      w.S = OW.standSchema.migreer(stand);
      return w.S;
    }
  };

  let gepland = false;
  let raf = 0;
  const naTekenen = [];

  function frame() {
    gepland = false;
    raf = 0;
    if (OW.ververs) OW.ververs();
    if (naTekenen.length) {
      const lijst = naTekenen.splice(0);
      for (const fn of lijst) { try { fn(); } catch (e) { OW.fout(e, 'naTekenen'); } }
    }
  }

  // opslaan = false: er veranderde niets in S (antwoord van de server, wekker, opgeslagen), alleen opnieuw kijken
  OW.na = function (opslaan) {
    if (!gepland) {
      gepland = true;
      OW.rev++;
      raf = w.requestAnimationFrame(frame);
    }
    if (opslaan !== false && OW.bewaar) OW.bewaar.later();
  };

  // meteen tekenen (opstarten, paginawissel): een gepland frame vervalt
  OW.nuTekenen = function () {
    if (raf) { w.cancelAnimationFrame(raf); raf = 0; gepland = false; }
    frame();
  };

  OW.naTekenen = fn => { naTekenen.push(fn); OW.na(false); };

  OW.eens = function (fn) {
    if (fn.__rev !== OW.rev) { fn.__waarde = fn(); fn.__rev = OW.rev; }
    return fn.__waarde;
  };

  OW.log = function (m, c) {
    if (!w.S) return;
    w.S.log.push({ m: String(m).slice(0, 200), c: String(c || '').slice(0, 16), t: Math.floor(OW.nu()) });
    if (w.S.log.length > 30) w.S.log.splice(0, w.S.log.length - 30);
    OW.na();
  };
})(globalThis);
