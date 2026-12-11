/*
 * gedeeld/mg/slag.js (pakket M2-MG groep 5): de logica van de slag en het duel van de families (ontwerp 01 §11,
 * gedeeld/data/families.js). Een reactiespel van zes korte rondes.
 *
 * Het spel: op een plein bij nacht staan twee families tegenover elkaar, jij vooraan voor de jouwe. Midden op het plein
 * hangt een lamp. Per ronde: de lamp brandt rood, en op een onverwacht moment springt hij op groen. Druk (spatie, Enter of
 * tik) zodra hij groen is, sneller dan de voorman van de andere familie. Te vroeg (voor groen of sneller dan een mens kan)
 * is een valse start: die ronde is verloren. Eén druk per ronde.
 *
 * De regels zijn die van de server (families.js), zodat hij met hetzelfde zaad kan naspelen:
 *   - per ronde: signaal (ms na het begin van de ronde) en de reactie van de tegenpartij (ms) uit FAM.rondes(zaad);
 *   - een ronde is gewonnen als je druk minstens 120 ms na het signaal komt en niet later dan tegen + marge;
 *   - de tikken (ms na het begin van elke ronde, null zonder druk) gaan naar POST /api/familie/slag/eind of /duel/eind;
 *   - slag: 4 of meer gewonnen is winst, 3 gelijk, minder verlies; duel: meer gewonnen dan teVerslaan.
 * Het begin van elke ronde kiest dit spel zelf (na een pauze); de server kijkt alleen naar tijden binnen de ronde.
 *
 * Opties (MG.speel): zaad (van de server), marge (van de server, ms), teVerslaan (alleen bij een duel), tegen (naam of
 * familie, alleen beeld). Tabelstand: `lock` op rang 0 (6 rondes; s telt alleen voor het eindscherm, nooit voor de server).
 * Ruime timing verandert hier niets aan het venster (dat is de regel van de server en eerlijk tegenover iedereen); de pauze
 * tussen de rondes wordt wel langer.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx, opties) → { stap, invoer, staat, open, lamp }. Geen DOM, geen canvas (OW.mg.slag).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.slag = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  var SPELING = 400;
  var PAUZE = 1000;                 // ms tussen twee rondes (de uitslag van de ronde blijft zo lang staan)
  var PAUZE_RUIM = 1400;
  var MENS_MIN = 120;               // sneller dan dit na het signaal kan een mens niet (families.js speelNa)

  // de regels van de families: in Node uit het bestand, in de browser uit de bundel kern (OW.data.families)
  function fam() {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('../data/families');
    var F = wortel.OW && wortel.OW.data && wortel.OW.data.families;
    if (!F) throw new Error('slag: OW.data.families ontbreekt (bundel kern)');
    return F;
  }

  function maak(ctx, opties) {
    opties = opties || ctx.opties || {};
    var FAM = fam();
    var N = FAM.F.RONDES;
    var rs = FAM.rondes(ctx.zaad >>> 0);
    var marge = typeof opties.marge === 'number' && isFinite(opties.marge) ? opties.marge : 0;
    var teVerslaan = typeof opties.teVerslaan === 'number' && isFinite(opties.teVerslaan) ? opties.teVerslaan : null;
    var pauze = ctx.st && ctx.st.ruim ? PAUZE_RUIM : PAUZE;

    var ronde = 0, begin = pauze;
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var tikken = [], uitslagen = [], tijden = [];
    var laatste = null;

    function grens(i) { return Math.max(MENS_MIN, rs[i].tegen + marge); }
    function signaal() { return begin + rs[ronde].signaal; }

    function volgende(tEind) {
      ronde++;
      if (ronde >= N) {
        klaar = true;
        ctx.einde({
          treffers: treffers, missers: N - treffers, fouten: 0, precies: precies,
          reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
        });
        return;
      }
      begin = Math.round(Math.max(begin, tEind)) + pauze;
    }

    function uitslag(soort, tik, reactie, fout, ev) {
      var raak = soort === 'precies' || soort === 'raak';
      if (raak) { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'tijd') tijd++;
      tikken[ronde] = tik;
      uitslagen.push(soort);
      tijden[ronde] = { jij: reactie, zij: grens(ronde), raak: raak };
      laatste = { soort: soort, t: ctx.t, fout: fout, id: ev ? ev.id : null, ronde: ronde, reactie: reactie, zij: grens(ronde),
        gewonnen: treffers, verloren: ronde + 1 - treffers };
      ctx.melding(soort, fout);
      ctx.geluid(raak ? 'raak' : 'mis');
    }

    // de lamp op tijd t: 'uit' (pauze), 'rood' (wachten), 'groen' (nu); deel = hoe ver de tegenpartij al is (0..1)
    function lamp(t) {
      if (klaar || t < begin) return { fase: 'uit', deel: 0 };
      var s = signaal();
      if (t < s) return { fase: 'rood', deel: 0 };
      return { fase: 'groen', deel: Math.min(1, (t - s) / grens(ronde)) };
    }

    return {
      lamp: lamp,
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, gewonnen: treffers, verloren: ronde - treffers };
          ctx.melding('wacht', 0);
          return;
        }
        var tik = Math.round(ev.t - begin);
        var reactie = tik - rs[ronde].signaal;
        var G = grens(ronde);
        if (reactie < MENS_MIN) uitslag('vroeg', tik, reactie, reactie < 0 ? reactie : reactie - MENS_MIN, ev);
        else if (reactie <= G) uitslag(reactie <= rs[ronde].tegen ? 'precies' : 'raak', tik, reactie, reactie, ev);
        else uitslag('laat', tik, reactie, reactie - G, ev);
        volgende(ev.t);
      },
      stap: function () {
        if (klaar) return;
        var eind = signaal() + grens(ronde);
        if (ctx.t > eind + SPELING) {
          uitslag('tijd', null, null, 0, null);
          volgende(eind);
        }
      },
      // wat de server met dezelfde tikken uitrekent (families.js): {gewonnen, uitslag, punten}
      naspelen: function () { return FAM.speelNa(ctx.zaad >>> 0, tikken.slice(), marge); },
      staat: function () {
        var i = Math.min(ronde, N - 1);
        var uit = FAM.speelNa(ctx.zaad >>> 0, tikken.slice(), marge);
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : ctx.t < begin + rs[i].signaal ? 'rood' : 'groen',
          ronde: ronde, rondes: N, begin: begin, signaal: begin + rs[i].signaal, zij: grens(i), tegen: rs[i].tegen,
          marge: marge, teVerslaan: teVerslaan, duel: teVerslaan != null,
          treffers: treffers, precies: precies, tijd: tijd, gewonnen: treffers, verloren: uitslagen.length - treffers,
          tikken: tikken.slice(), tijden: tijden.slice(), uitslag: uit.uitslag, punten: uit.punten,
          duelGewonnen: teVerslaan != null ? treffers > teVerslaan : null,
          laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'lock', SPELING: SPELING, PAUZE: PAUZE, MENS_MIN: MENS_MIN });
});
