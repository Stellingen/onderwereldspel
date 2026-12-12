/*
 * gedeeld/tijd.js (pakket M1-02)
 * Speldag, dagwissel en week volgens Europe/Amsterdam, en hoe een tijdsduur op het scherm staat (FEITEN §1 en §10,
 * ontwerp 02 §3.6).
 *
 * - De dag wisselt om 05:00 Europe/Amsterdam, voor alles (FEITEN §1). De week begint maandag 05:00.
 * - Elke functie krijgt de tijd mee als ms (servertijd). Hier wordt nooit de klok gelezen: de server geeft zijn eigen
 *   klok, de browser OW.nu() (kern/klok.js).
 * - Zomertijd en wintertijd komen uit Intl; geen eigen tabel.
 * - duur(): `4:05` onder een uur, "3 uur 15 min", "2 dagen 4 uur" (FEITEN §10), voor een afteller. klok(): `14:32`.
 * - duurWoorden(): een vaste duur in een zin of op een knop: "7 min", "1 uur 10 min", "2 dagen 4 uur" (OW.tijd.duurWoorden).
 *
 * Draait in Node (CommonJS) en in de browser (OW.tijd). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.tijd = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var ZONE = 'Europe/Amsterdam';
  var WISSEL_UUR = 5;                       // dagwissel 05:00 (FEITEN §1)
  var MIN = 60000, UUR = 60 * MIN, DAG = 24 * UUR;

  var fmt = null;
  function formaat() {
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'
      });
    }
    return fmt;
  }
  var WEEKDAG = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

  // de wandklok in Amsterdam op tijdstip ms: {j, m (1-12), d, u, min, s, wd (1 = maandag)}
  function delen(ms) {
    var uit = {};
    var p = formaat().formatToParts(new Date(ms));
    for (var i = 0; i < p.length; i++) uit[p[i].type] = p[i].value;
    return { j: +uit.year, m: +uit.month, d: +uit.day, u: +uit.hour % 24, min: +uit.minute, s: +uit.second, wd: WEEKDAG[uit.weekday] };
  }

  // verschil tussen Amsterdam en UTC op tijdstip ms, in ms (winter 1 uur, zomer 2 uur)
  function verschil(ms) {
    var d = delen(ms);
    var alsUtc = Date.UTC(d.j, d.m - 1, d.d, d.u, d.min, d.s);
    return Math.round((alsUtc - Math.floor(ms / 1000) * 1000) / MIN) * MIN;
  }

  // het tijdstip (ms) waarop het in Amsterdam j-m-d u:00 is; m 1-12, d mag over de maand heen lopen
  function opWandklok(j, m, d, u) {
    var gok = Date.UTC(j, m - 1, d, u);
    var t = gok - verschil(gok);
    return gok - verschil(t);                 // tweede ronde vangt de nacht van de klokwissel
  }

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };

  // datum van de speldag als 'JJJJ-MM-DD': voor 05:00 hoort de tijd nog bij de dag ervoor
  function dag(ms) {
    var d = delen(ms);
    if (d.u < WISSEL_UUR) {
      var x = new Date(Date.UTC(d.j, d.m - 1, d.d - 1));
      return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate());
    }
    return d.j + '-' + pad(d.m) + '-' + pad(d.d);
  }

  // begin van de speldag (ms) waarin ms valt
  function dagBegin(ms) {
    var d = delen(ms);
    var t = opWandklok(d.j, d.m, d.d - (d.u < WISSEL_UUR ? 1 : 0), WISSEL_UUR);
    return t > ms ? opWandklok(d.j, d.m, d.d - 1, WISSEL_UUR) : t;
  }

  // de volgende dagwissel (ms), altijd later dan ms
  function volgendeWissel(ms) {
    var b = dagBegin(ms);
    var d = delen(b + UUR);                   // een uur na het begin: zeker op de goede kalenderdag
    var t = opWandklok(d.j, d.m, d.d + 1, WISSEL_UUR);
    return t > ms ? t : opWandklok(d.j, d.m, d.d + 2, WISSEL_UUR);
  }

  // begin van de week (maandag 05:00) waarin ms valt
  function weekBegin(ms) {
    var b = dagBegin(ms);
    var d = delen(b + UUR);
    return opWandklok(d.j, d.m, d.d - (d.wd - 1), WISSEL_UUR);
  }

  // ---------------------------------------------------------------- weergave

  // tijdsduur voor een afteller; rondt naar boven af zodat 0:00 pas staat als de tijd echt om is
  function duur(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    if (s < 3600) return Math.floor(s / 60) + ':' + pad(s % 60);
    var minuten = Math.ceil(s / 60);
    if (minuten < 24 * 60) {
      var u = Math.floor(minuten / 60), m = minuten % 60;
      return u + ' uur' + (m ? ' ' + m + ' min' : '');
    }
    var uren = Math.ceil(s / 3600);
    var dg = Math.floor(uren / 24), ur = uren % 24;
    return dg + (dg === 1 ? ' dag' : ' dagen') + (ur ? ' ' + ur + ' uur' : '');
  }

  // Een vaste duur in woorden, voor in een zin of op een knop ("Trainen, 7 min", "Duurt 1 uur 10 min", "3 uur geleden").
  // Niet voor een afteller die loopt; daarvoor is duur() ('4:05'). Afgerond op hele minuten, nooit minder dan "1 min"
  // (behalve bij 0 of minder: "0 min"). Vanaf een dag: dagen en uren.
  //   o.grof  alleen de grootste eenheid, afgerond: "45 min", "3 uur", "2 dagen" (voor "hoe lang geleden")
  function duurWoorden(ms, o) {
    ms = +ms || 0;
    if (ms <= 0) return '0 min';
    var grof = !!(o && o.grof);
    var m = Math.max(1, Math.round(ms / MIN));
    if (m < 60) return m + ' min';
    var dagen = function (n) { return n + (n === 1 ? ' dag' : ' dagen'); };
    if (grof) {
      var u0 = Math.round(ms / UUR);
      if (u0 < 24) return u0 + ' uur';
      return dagen(Math.round(ms / DAG));
    }
    if (m < 24 * 60) {
      var u = Math.floor(m / 60), r = m % 60;
      return u + ' uur' + (r ? ' ' + r + ' min' : '');
    }
    var uren = Math.round(ms / UUR);
    var dg = Math.floor(uren / 24), ur = uren % 24;
    return dagen(dg) + (ur ? ' ' + ur + ' uur' : '');
  }

  // kloktijd in Amsterdam: '14:32'
  function klok(ms) {
    var d = delen(ms);
    return pad(d.u) + ':' + pad(d.min);
  }

  // Seizoen (FEITEN §1): 8 weken, data vooraf bekend. Het eerste begint op maandag 4 januari 2027 om 05:00 Amsterdam
  // (besluit van de eigenaar). Eén functie voor doelen, ranglijst en families.
  //   seizoen(ms) → { nr (1 = het eerste; ervoor 0, −1, ...), begin, start (= begin), eind, week (1 tot 8) }
  var SEIZOEN_WEKEN = 8;
  var SEIZOEN_EERSTE = { j: 2027, m: 1, d: 4 };
  function seizoen(ms) {
    var e = SEIZOEN_EERSTE;
    var weken = Math.round((weekBegin(ms) - opWandklok(e.j, e.m, e.d, WISSEL_UUR)) / (7 * DAG));   // zomertijd: hooguit een uur
    var nr = Math.floor(weken / SEIZOEN_WEKEN) + 1;
    var eersteWeek = (nr - 1) * SEIZOEN_WEKEN;
    var b = opWandklok(e.j, e.m, e.d + eersteWeek * 7, WISSEL_UUR);
    var eind = opWandklok(e.j, e.m, e.d + (eersteWeek + SEIZOEN_WEKEN) * 7, WISSEL_UUR);
    return { nr: nr, begin: b, start: b, eind: eind, week: weken - eersteWeek + 1 };
  }

  return {
    ZONE: ZONE, WISSEL_UUR: WISSEL_UUR, MIN: MIN, UUR: UUR, DAG: DAG,
    SEIZOEN_WEKEN: SEIZOEN_WEKEN, SEIZOEN_EERSTE: SEIZOEN_EERSTE,
    delen: delen, verschil: verschil, opWandklok: opWandklok,
    dag: dag, dagBegin: dagBegin, volgendeWissel: volgendeWissel, weekBegin: weekBegin,
    duur: duur, duurWoorden: duurWoorden, klok: klok, seizoen: seizoen
  };
});
