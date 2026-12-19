/*
 * gedeeld/mg/persoon-in-spel.js (M3-11; ontwerp 06 v2 §9 "welke weergave waar", advies 06-06 §3.6 en §3.10)
 * PERSOON_IN_SPEL: per minigame welk beeld van jou het spel nodig heeft, als gegevens.
 *
 *   jij:     { rijen, hoogte }   wat het spel nu bij MG.registreer vraagt (persoon.rijen, persoon.hoogte in spel-eenheden);
 *                                de test eigen-persoon.test.js vergelijkt dit met de registratie, dus beide samen aanpassen
 *   doek:    [breed, hoog]       spel-eenheden van het doek
 *   H:       [telefoon, computer] bladmaat in apparaatpixels volgens het ontwerp (06 §9), ter controle van Persoon.spriteMaat
 *   buste:   true als het spel jou ook als borstbeeld toont (Persoon.beeld buste of de sprite-rij 'borst')
 *   anderen: wie er verder in beeld komt (uit hetzelfde model, Persoon.willekeurig of een vaste persoon); geen sleutel van jou
 *   straks:  rijen uit het ontwerp die het spel nog niet gebruikt (de sprites bestaan al: Persoon.SPRITE_RIJNAMEN)
 *
 * Persoon.vooraf(spel) leest deze tabel (of de registratie) om je blad te bouwen zodra het klusblad opengaat.
 * Alleen gegevens, geen DOM. Node (CommonJS) en browser (OW.mg.persoonInSpel).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.persoonInSpel = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var D = [360, 640];
  var SPELLEN = {
    proef: { jij: { rijen: ['staan'], hoogte: 300 }, doek: D, H: [192, 320] },
    grab: { jij: { rijen: ['grab-rust', 'grab-pak', 'grab-raak', 'grab-mis', 'grab-klaar'], hoogte: 224 }, doek: D, H: [192, 320], anderen: ['doelwit zij'] },
    sneak: { jij: { rijen: ['sneak-rust', 'sneak-stap', 'sneak-mis', 'sneak-klaar'], hoogte: 196 }, doek: D, H: [160, 256] },
    talk: { jij: { rijen: ['talk-rust', 'talk-zeg', 'talk-raak', 'talk-mis', 'talk-klaar'], hoogte: 420 }, doek: D, H: [192, 320], anderen: ['gesprekspartner talk-hij (van voren)'] },
    call: { jij: { rijen: ['call-rust', 'call-zeg', 'call-raak', 'call-mis', 'call-klaar'], hoogte: 300 }, doek: [360, 720], H: [192, 320], buste: true, anderen: ['beller buste'] },
    lock: { jij: { rijen: ['lock-rust', 'lock-draai', 'lock-raak', 'lock-mis', 'lock-klaar'], hoogte: 168 }, doek: [360, 720], H: [192, 320] },
    lookout: { jij: { rijen: ['lookout-rust', 'lookout-wijs', 'lookout-raak', 'lookout-mis', 'lookout-klaar'], hoogte: 176 }, doek: [360, 720], H: [160, 256], anderen: ['4 opduikers heel'] },
    deal: { jij: { rijen: ['deal-rust', 'deal-sla', 'deal-raak', 'deal-mis', 'deal-klaar'], hoogte: 196 }, doek: D, H: [192, 320], anderen: ['koper zij'] },
    sort: { jij: { rijen: ['sort-rust', 'sort-weg', 'sort-goed', 'sort-raak', 'sort-mis', 'sort-klaar'], hoogte: 184 }, doek: D, H: [72, 96] },
    peek: { jij: { rijen: ['peek-rust', 'peek-tik', 'peek-raak', 'peek-mis', 'peek-klaar'], hoogte: 178 }, doek: D, H: [192, 320], anderen: ['typer zij'] },
    route: { jij: { rijen: ['rennen-achter', 'route-wissel', 'route-raak', 'route-stop', 'route-klaar'], hoogte: 90 }, doek: D, H: [160, 256] },
    safe: { jij: { rijen: ['safe-rust', 'safe-draai', 'safe-raak', 'safe-mis', 'safe-klaar', 'safe-dicht'], hoogte: 214 }, doek: D, H: [192, 320] },
    follow: { jij: { rijen: ['follow-rust', 'follow-opzij', 'follow-mid', 'follow-raak', 'follow-mis'], hoogte: 176 }, doek: D, H: [72, 96] },
    check: { jij: { rijen: ['check-rust', 'check-wijs', 'check-raak', 'check-mis', 'check-klaar'], hoogte: 140 }, doek: D, H: [72, 96] },
    memory: { jij: { rijen: ['memory-rust', 'memory-denk', 'memory-tik', 'memory-raak', 'memory-mis', 'memory-klaar'], hoogte: 262 }, doek: D, H: [72, 96] },
    hack: { jij: { rijen: ['hack-rust', 'hack-tik', 'hack-mis', 'hack-klaar'], hoogte: 204 }, doek: D, H: [72, 96] },
    heist: { jij: { rijen: ['heist-rust', 'heist-grijp', 'heist-handen', 'heist-buk', 'heist-deur', 'heist-mis', 'heist-klaar'], hoogte: 226 }, doek: D, H: [192, 320], anderen: ['bewaker staan'] },
    saw: { jij: { rijen: ['saw-slag', 'saw-raak', 'saw-mis', 'saw-klaar'], hoogte: 262 }, doek: D, H: [192, 320] },
    wire: { jij: { rijen: ['wire-rust', 'wire-knip', 'wire-raak', 'wire-mis', 'wire-klaar'], hoogte: 226 }, doek: D, H: [192, 320] },
    rennen: { jij: { rijen: ['rennen', 'staan', 'ren-sprong', 'ren-land', 'ren-duik', 'ren-wijk', 'ren-struikel'], hoogte: 132 }, doek: D, H: [192, 352],
      anderen: ['agent rennen, ren-grijp'] },
    plankgas: { jij: { rijen: ['staan', 'gas-stuur'], hoogte: 140 }, doek: D, H: [128, 192] },
    ontsnap: { jij: { rijen: ['staan', 'rennen', 'on-duik', 'on-op', 'on-aankom', 'on-betrapt', 'on-weg'], hoogte: 150 }, doek: D, H: [160, 256],
      anderen: ['bewaker zij'] },
    oefen: { jij: { rijen: ['staan', 'oe-dek', 'oe-hoog', 'oe-laag'], hoogte: 196 }, doek: D, H: [192, 320] },
    opdracht: { jij: { rijen: ['staan', 'op-volg', 'op-sla', 'op-weg'], hoogte: 200 }, doek: D, H: [160, 256] },
    slag: { jij: { rijen: ['staan', 'sl-dek', 'sl-stoot', 'sl-ontwijk', 'sl-incasseer'], hoogte: 180 }, doek: D, H: [192, 320] },
    verhoor: { jij: { rijen: ['staan', 'vh-zit', 'vh-leun', 'vh-schuif'], hoogte: 400 }, doek: D, H: [192, 320], anderen: ['rechercheur vh-hij (van voren)'], straks: ['borst'] }
  };
  // Varianten met dezelfde persoon: carjacken (6) en bajeswerk (4)
  // per aanpak zijn eigen handelingen (bewegingen uit public/klik/src/mg/teken/carjack.js, B3)
  var CJ_RIJEN = {
    tank: ['staan', 'sluipen', 'cj-gebukt', 'cj-trek', 'cj-schrik', 'cj-instap'],
    bezorger: ['staan', 'cj-loer', 'cj-trek', 'cj-inleun', 'cj-schrik', 'cj-instap'],
    licht: ['staan', 'cj-loer', 'cj-trek', 'cj-schrik', 'cj-instap'],
    garage: ['staan', 'cj-loer', 'cj-pruts', 'cj-draai', 'cj-schrik', 'cj-instap'],
    tik: ['staan', 'cj-loer', 'cj-trek', 'cj-schrik', 'cj-instap'],
    oprit: ['staan', 'cj-houd', 'cj-wijs', 'cj-schrik', 'cj-instap']
  };
  ['tank', 'bezorger', 'licht', 'garage', 'tik', 'oprit'].forEach(function (v) {
    SPELLEN['carjack-' + v] = { jij: { rijen: CJ_RIJEN[v], hoogte: 112 }, doek: D, H: [160, 288], anderen: ['bestuurder zij'] };
  });
  // het werk met het hele lijf (bewegingen uit public/klik/src/mg/teken/bajeswerk.js, B3)
  var BW_RIJEN = { was: ['staan', 'bw-klaar', 'bw-gooi'], keuken: ['staan', 'bw-schep'], werk: ['staan', 'bw-pers'],
    boek: ['staan', 'bw-klaar', 'bw-lees', 'bw-boek'] };
  ['was', 'keuken', 'werk', 'boek'].forEach(function (v) {
    SPELLEN['bajes-' + v] = { jij: { rijen: BW_RIJEN[v], hoogte: 172 }, doek: D, H: [160, 256] };
  });
  // Alle rijen die een spel vraagt (nu en straks), voor de test op de rijnamen.
  function rijen(id) {
    var s = SPELLEN[id];
    if (!s) return [];
    return s.jij.rijen.concat(s.straks || []).filter(function (r, i, a) { return a.indexOf(r) === i; });
  }
  return Object.freeze({ SPELLEN: SPELLEN, rijen: rijen, ids: Object.keys(SPELLEN) });
});
