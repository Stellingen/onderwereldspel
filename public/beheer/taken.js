'use strict';
// Beheer › Taken (M2-13): elke taak van de planner met de laatste run, de duur, de uitkomst en de fout; daaronder de
// laatste fouten uit fout_log (browser, server, CSP).

(function () {
  var B = window.OW.beheer, h = B.h;
  var taken = null, fouten = null, tegels = null;

  B.tab({ id: 'taken', naam: 'Taken', volgorde: 50, toon: toon, opnieuw: laad });

  function toon(p) {
    tegels = h('div', { class: 'tegels' });
    taken = B.tabel({
      titel: 'Taken van de planner', leeg: 'Geen taken gevonden.', sort: 'naam', richting: 1, zoek: false,
      extra: B.knop('Vernieuwen', laad),
      rijKlas: function (r) { return r.ok === false ? 'rij-fout' : r.laat ? 'rij-let' : ''; },
      kolommen: [
        { k: 'naam', kop: 'Taak', toon: function (r) { return h('code', { tekst: r.naam }); } },
        { k: 'elkeMs', kop: 'Elke', soort: 'getal', toon: function (r) { return r.elkeMs ? B.duur(r.elkeMs) : ''; } },
        { k: 'laatst', kop: 'Laatste run', soort: 'tijd', toon: function (r) { return r.laatst ? h('span', { title: B.tijd(r.laatst) }, B.geleden(r.laatst)) : h('span', { class: 'zacht', tekst: 'nog nooit' }); } },
        { k: 'ms', kop: 'Duur', soort: 'getal', toon: function (r) { return r.ms == null ? '' : B.duur(r.ms); } },
        { k: 'ok', kop: 'Uitslag', toon: function (r) {
          if (r.ok === null) return h('span', { class: 'zacht', tekst: 'geen' });
          if (!r.ok) return B.label('fout', 'gevaar');
          return r.laat ? B.label('te laat', 'let') : B.label('goed', 'goed');
        }, waarde: function (r) { return r.ok === false ? 0 : r.laat ? 1 : r.ok ? 2 : 3; } },
        { k: 'fout', kop: 'Fout', class: 'breed', toon: function (r) { return r.fout ? h('span', { class: 'min', tekst: r.fout }) : ''; } },
        { k: 'uit', kop: 'Uitkomst', class: 'breed klein', sorteer: false, toon: function (r) { var x = B.kortJson(r.uit); return h('span', { title: x }, x.length > 90 ? x.slice(0, 90) + '…' : x); } }
      ]
    });
    fouten = B.tabel({
      titel: 'Laatste fouten', leeg: 'Geen fouten genoteerd.', sort: 'laatst', richting: -1,
      kolommen: [
        { k: 'laatst', kop: 'Laatst', soort: 'tijd' }, { k: 'bron', kop: 'Bron' }, { k: 'aantal', kop: 'Keer', soort: 'getal' },
        { k: 'bericht', kop: 'Bericht', class: 'breed' }, { k: 'plek', kop: 'Bestand en regel', class: 'klein' }, { k: 'versie', kop: 'Versie', klein: true }
      ]
    });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Taken en fouten' }),
      h('p', { class: 'zacht', tekst: 'Rood is een fout bij de laatste run, oranje een taak die meer dan drie keer zijn ritme niet draaide.' })));
    p.appendChild(tegels);
    p.appendChild(B.kaart(null, taken.el));
    p.appendChild(B.kaart(null, fouten.el));
    laad();
  }

  function laad() {
    B.api('/api/beheer/taken').then(function (j) {
      taken.zet(j.taken); fouten.zet(j.fouten);
      B.leeg(tegels);
      tegels.appendChild(B.tegel('Taken', j.taken.length));
      tegels.appendChild(B.tegel('Met fout', j.taken.filter(function (t) { return t.ok === false; }).length, 'gevaar'));
      tegels.appendChild(B.tegel('Te laat', j.taken.filter(function (t) { return t.laat; }).length, 'let'));
      tegels.appendChild(B.tegel('Fouten (100 laatst)', j.fouten.length));
    }, function (e) { B.melding(e.fout, 'fout'); });
  }
})();
