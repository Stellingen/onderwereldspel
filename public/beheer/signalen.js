'use strict';
// Beheer › Signalen (M2-13): open signalen van de bewaker en de routes, met de getallen; afhandelen, verdacht aan of uit,
// en door naar de speler (daar staat terugdraaien).

(function () {
  var B = window.OW.beheer, h = B.h;
  var t = null, soortSel = null, tellers = null;

  B.tab({ id: 'signalen', naam: 'Signalen', volgorde: 20, toon: toon, opnieuw: laad });

  B.signaalAf = function (s, daarna) {
    B.bevestig({
      titel: 'Signaal afhandelen',
      uitleg: s.soort + (s.straatnaam ? ' bij ' + s.straatnaam : '') + ', ' + s.aantal + ' keer. Komt het opnieuw, dan staat het weer open.',
      knop: 'Afhandelen',
      doe: function (r) { return B.api('/api/beheer/signalen/afhandelen', { id: s.id, reden: r }); },
      klaar: function () { return 'Signaal afgehandeld.'; },
      daarna: daarna
    });
  };

  function getallen(g) {
    if (!g) return '';
    var x = B.kortJson(g);
    return h('code', { class: 'getallen', title: JSON.stringify(g, null, 1) }, x.length > 140 ? x.slice(0, 140) + '…' : x);
  }

  function toon(p) {
    soortSel = h('select', { 'aria-label': 'Soort' }, h('option', { value: '' }, 'Alle soorten'));
    soortSel.addEventListener('change', laad);
    tellers = h('div', { class: 'tegels' });
    t = B.tabel({
      leeg: 'Geen open signalen. Alles rustig.', sort: 'laatst', richting: -1, class: 'signalen',
      extra: [soortSel, B.knop('Vernieuwen', laad)],
      kolommen: [
        { k: 'laatst', kop: 'Laatst', soort: 'tijd', toon: function (r) { return h('span', { title: 'eerst ' + B.tijd(r.eerst) }, B.tijd(r.laatst)); } },
        { k: 'straatnaam', kop: 'Speler', toon: function (r) {
          if (!r.accountId) return h('span', { class: 'zacht', tekst: 'server' });
          return h('a', { href: '#spelers/' + r.accountId, class: 'speler' }, h('b', { tekst: r.straatnaam || '?' }), h('small', { tekst: '#' + r.accountId }));
        }, zoek: function (r) { return (r.straatnaam || '') + ' ' + r.accountId; } },
        { k: 'soort', kop: 'Soort', toon: function (r) { return B.label(r.soort, r.gedrag ? 'stil' : r.soort === 'invariant' ? 'gevaar' : 'let'); } },
        { k: 'aantal', kop: 'Keer', soort: 'getal' },
        { k: 'detail', kop: 'Detail', class: 'breed' },
        { k: 'getallen', kop: 'Getallen', class: 'breed', sorteer: false, toon: function (r) { return getallen(r.getallen); } },
        { k: 'verdacht', kop: 'Verdacht', toon: function (r) { return r.verdacht ? B.label('ja', 'let') : h('span', { class: 'zacht', tekst: 'nee' }); } },
        { k: 'x', kop: '', sorteer: false, class: 'knoppen-cel', toon: function (r) {
          return [
            B.knop('Afhandelen', function () { B.signaalAf(r, laad); }, 'klein'),
            r.accountId ? B.knop(r.verdacht ? 'Verdacht uit' : 'Verdacht aan', function () { verdacht(r); }, 'klein') : null
          ];
        } }
      ]
    });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Signalen' }),
      h('p', { class: 'zacht', tekst: 'Open signalen, nieuwste eerst. Gedrag (score, reactie, bot) handel je één keer per week af; de rest meteen.' })));
    p.appendChild(tellers);
    p.appendChild(B.kaart(null, t.el));
    laad();
  }

  function verdacht(s) {
    var aan = !s.verdacht;
    B.bevestig({
      titel: (aan ? 'Verdacht aan voor ' : 'Verdacht uit voor ') + (s.straatnaam || '#' + s.accountId),
      uitleg: aan ? 'De speler verdwijnt van de ranglijsten; spelen gaat door.' : 'De speler komt terug op de ranglijsten.',
      knop: aan ? 'Verdacht aan' : 'Verdacht uit',
      doe: function (r) { return B.api('/api/beheer/speler/verdacht', { account: s.accountId, aan: aan, reden: r }); },
      klaar: function () { return aan ? 'Verdacht staat aan.' : 'Verdacht staat uit.'; },
      daarna: laad
    });
  }

  function laad() {
    if (!t) return;
    var q = soortSel.value ? '?soort=' + encodeURIComponent(soortSel.value) : '';
    B.api('/api/beheer/signalen' + q).then(function (j) {
      if (soortSel.options.length === 1) j.soorten.forEach(function (s) { soortSel.appendChild(h('option', { value: s }, s)); });
      t.zet(j.signalen);
      if (!q) {
        var per = {};
        j.signalen.forEach(function (s) { per[s.soort] = (per[s.soort] || 0) + 1; });
        B.leeg(tellers);
        tellers.appendChild(tegel('Open', j.signalen.length));
        tellers.appendChild(tegel('Invariant', per.invariant || 0, per.invariant ? 'gevaar' : null));
        tellers.appendChild(tegel('Verdacht', j.signalen.filter(function (s) { return s.verdacht; }).reduce(function (m, s) { m[s.accountId] = 1; return m; }, {}), 'let'));
        tellers.appendChild(tegel('Gedrag', j.signalen.filter(function (s) { return s.gedrag; }).length));
      }
    }, function (e) { B.melding(e.fout, 'fout'); });
  }
  function tegel(naam, n, soort) { return B.tegel(naam, n, soort); }
})();
