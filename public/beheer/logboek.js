'use strict';
// Beheer › Logboek (M2-13): elke beheerhandeling uit beheer_log, nieuwste eerst, te filteren op actie en speler.
// Het logboek is vanuit het paneel niet te wijzigen of te wissen.

(function () {
  var B = window.OW.beheer, h = B.h;
  var st = null;

  B.tab({ id: 'logboek', naam: 'Logboek', volgorde: 70, toon: toon, opnieuw: laad });

  function toon(p) {
    var actie = h('select', { 'aria-label': 'Actie' }, h('option', { value: '' }, 'Alle acties'));
    var speler = h('input', { type: 'search', placeholder: '#nummer speler', inputmode: 'numeric', 'aria-label': 'Nummer van de speler', class: 'kort' });
    actie.addEventListener('change', laad);
    B.opEnter(speler, laad);
    var t = B.tabel({
      leeg: 'Nog niets in het logboek.', sort: 'id', richting: -1, max: 1000,
      extra: [actie, speler],
      kolommen: [
        { k: 'id', kop: 'Nr', soort: 'getal', klein: true },
        { k: 't', kop: 'Tijd', soort: 'tijd' },
        { k: 'door', kop: 'Door' },
        { k: 'actie', kop: 'Actie', toon: function (r) { return h('code', { tekst: r.actie }); } },
        { k: 'straatnaam', kop: 'Speler', toon: function (r) { return r.account ? h('a', { href: '#spelers/' + r.account }, (r.straatnaam || '?') + ' #' + r.account) : ''; } },
        { k: 'reden', kop: 'Reden', class: 'breed' },
        { k: 'detail', kop: 'Detail', class: 'breed klein', toon: function (r) { var x = B.kortJson(r.detail); return h('span', { title: x }, x.length > 100 ? x.slice(0, 100) + '…' : x); } }
      ]
    });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Logboek' }),
      h('p', { class: 'zacht', tekst: 'Elke handeling in dit paneel, met wie, wanneer en waarom. Niet te wissen.' })));
    p.appendChild(B.kaart(null, t.el));
    st = { actie: actie, speler: speler, t: t };
    laad();
  }

  function laad() {
    if (!st) return;
    var q = [];
    if (st.actie.value) q.push('actie=' + encodeURIComponent(st.actie.value));
    var nr = st.speler.value.replace(/\D/g, '');
    if (nr) q.push('account=' + nr);
    B.api('/api/beheer/log' + (q.length ? '?' + q.join('&') : '')).then(function (j) {
      if (st.actie.options.length === 1) j.acties.forEach(function (a) { st.actie.appendChild(h('option', { value: a }, a)); });
      st.t.zet(j.log);
    }, function (e) { B.melding(e.fout, 'fout'); });
  }
})();
