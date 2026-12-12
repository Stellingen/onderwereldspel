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
 * Verborgen rondes (balansronde 12 dec): in het echte spel kent de browser het zaad van de server niet. Per ronde vraagt het
 * spel het signaal pas op als de ronde begint: opties.ronde(i) → Promise<{signaal, tegen}> (de pagina roept daarvoor
 * POST /api/familie/slag/ronde of /duel/ronde aan). Zolang het antwoord er niet is, blijft de lamp uit; de ronde begint pas
 * als het binnen is. Zo kan een script de signalen niet vooraf uitrekenen. Zonder opties.ronde (oefenen, tests) volgen de
 * rondes uit FAM.rondes(zaad), zoals de server ze naspeelt.
 *
 * Opties (MG.speel): zaad (beeld; zonder opties.ronde ook de rondes), ronde (zie boven), marge (van de server, ms),
 * teVerslaan (alleen bij een duel), tegen (naam of familie, alleen beeld). Tabelstand: `lock` op rang 0 (6 rondes; s telt alleen voor het eindscherm, nooit voor de server).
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
    var vraag = typeof opties.ronde === 'function' ? opties.ronde : null;
    var rs = vraag ? [] : FAM.rondes(ctx.zaad >>> 0);
    var gevraagd = [], binnen = [], pogingen = [], opnieuwNa = 0;
    var marge = typeof opties.marge === 'number' && isFinite(opties.marge) ? opties.marge : 0;
    var teVerslaan = typeof opties.teVerslaan === 'number' && isFinite(opties.teVerslaan) ? opties.teVerslaan : null;
    var pauze = ctx.st && ctx.st.ruim ? PAUZE_RUIM : PAUZE;

    var ronde = 0, begin = pauze;
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var tikken = [], uitslagen = [], tijden = [];
    var laatste = null;

    function grens(i) { return rs[i] ? Math.max(MENS_MIN, rs[i].tegen + marge) : 0; }
    function signaal() { return begin + rs[ronde].signaal; }
    function bekend(i) { return !!rs[i]; }
    // verborgen rondes: het signaal van deze ronde ophalen zodra hij begint; de ronde start pas als het er is
    function haal() {
      if (!vraag || klaar || bekend(ronde) || ctx.t < begin) return;
      if (binnen[ronde] && binnen[ronde] !== 'mis') { rs[ronde] = binnen[ronde]; begin = Math.max(begin, Math.round(ctx.t)); return; }
      if (gevraagd[ronde] || ctx.t < opnieuwNa) return;
      var i = ronde;
      gevraagd[i] = true;
      pogingen[i] = (pogingen[i] || 0) + 1;
      Promise.resolve().then(function () { return vraag(i); }).then(function (r) {
        if (r && typeof r.signaal === 'number' && typeof r.tegen === 'number') binnen[i] = { signaal: r.signaal, tegen: r.tegen };
        else throw new Error('slag: ronde zonder signaal');
      }).catch(function () {
        gevraagd[i] = false;
        opnieuwNa = ctx.t + 800;
        if (pogingen[i] >= 3) binnen[i] = 'mis';
      });
    }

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

    // wat de server met deze tikken uitrekent (de regel van FAM.speelNa, met de rondes die dit spel kent)
    function speelNa() {
      if (!vraag) return FAM.speelNa(ctx.zaad >>> 0, tikken.slice(), marge);
      var g = 0;
      for (var k = 0; k < N; k++) {
        var t = tikken[k], r = rs[k];
        if (typeof t !== 'number' || !r || r.mis) continue;
        var re = t - r.signaal;
        if (re >= MENS_MIN && re <= r.tegen + marge) g++;
      }
      var u = g >= 4 ? 'winst' : g === 3 ? 'gelijk' : 'verlies';
      return { gewonnen: g, uitslag: u, punten: FAM.F.PUNTEN[u] };
    }

    // de lamp op tijd t: 'uit' (pauze), 'rood' (wachten), 'groen' (nu); deel = hoe ver de tegenpartij al is (0..1)
    function lamp(t) {
      if (klaar || t < begin || !bekend(ronde)) return { fase: 'uit', deel: 0 };
      var s = signaal();
      if (t < s) return { fase: 'rood', deel: 0 };
      return { fase: 'groen', deel: Math.min(1, (t - s) / grens(ronde)) };
    }

    return {
      lamp: lamp,
      open: function (t) { return !klaar && t >= begin && bekend(ronde); },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin || !bekend(ronde)) {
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
        if (!bekend(ronde)) {
          haal();
          // drie keer geen antwoord: deze ronde is verloren (de server telt hem ook niet)
          if (binnen[ronde] === 'mis') { rs[ronde] = { signaal: 0, tegen: 0, mis: true }; uitslag('tijd', null, null, 0, null); volgende(ctx.t); }
          return;
        }
        var eind = signaal() + grens(ronde);
        if (ctx.t > eind + SPELING) {
          uitslag('tijd', null, null, 0, null);
          volgende(eind);
        }
      },
      // wat de server met dezelfde tikken uitrekent (families.js): {gewonnen, uitslag, punten}
      naspelen: function () { return speelNa(); },
      staat: function () {
        var i = Math.min(ronde, N - 1);
        var uit = speelNa();
        var r = rs[i] || null;
        return {
          fase: klaar ? 'klaar' : ctx.t < begin || !r ? 'pauze' : ctx.t < begin + r.signaal ? 'rood' : 'groen',
          ronde: ronde, rondes: N, begin: begin, signaal: r ? begin + r.signaal : null, zij: grens(i), tegen: r ? r.tegen : null,
          wacht: !klaar && !r && ctx.t >= begin,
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
