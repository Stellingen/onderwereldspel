'use strict';
// Beheer › Cijfers (M2-13): het casino per spel per speldag (rondes, inzet, uitbetaling, resultaat, gemeten RTP tegen het
// doel) en de markt per speldag (handel, koop, verkoop, kosten). Speldag wisselt om 05:00.

(function () {
  var B = window.OW.beheer, h = B.h;
  var st = null;

  B.tab({ id: 'cijfers', naam: 'Cijfers', volgorde: 60, toon: toon, opnieuw: laad });

  function rtp(r) { return r.inzet > 0 ? (r.uit / r.inzet) * 100 : null; }
  function rtpCel(r) {
    var x = rtp(r);
    if (x == null) return h('span', { class: 'zacht', tekst: 'geen inzet' });
    var doel = r.rtpDoel ? r.rtpDoel / 100 : null;
    return h('span', { title: doel ? 'doel ' + B.procent(doel, 2) : '' }, B.procent(x), doel ? h('small', { class: 'zacht', tekst: ' / ' + B.procent(doel, 1) }) : null);
  }

  function toon(p) {
    var dagen = h('select', { 'aria-label': 'Periode' }, [7, 14, 30, 60].map(function (n) { return h('option', { value: String(n), selected: n === 14 }, n + ' dagen'); }));
    dagen.addEventListener('change', laad);
    var kolSpel = [
      { k: 'naam', kop: 'Spel' },
      { k: 'rondes', kop: 'Rondes', soort: 'getal' },
      { k: 'inzet', kop: 'Inzet (omzet)', soort: 'geld' },
      { k: 'uit', kop: 'Uitbetaald', soort: 'geld' },
      { k: 'resultaat', kop: 'Resultaat casino', soort: 'geld', waarde: function (r) { return r.inzet - r.uit; },
        toon: function (r) { var x = r.inzet - r.uit; return h('span', { class: x < 0 ? 'min' : 'plus' }, B.geld(x)); } },
      { k: 'rtp', kop: 'RTP gemeten / doel', soort: 'getal', waarde: rtp, toon: rtpCel },
      { k: 'gratis', kop: 'Gratis rondes', soort: 'getal' }
    ];
    var perSpel = B.tabel({ titel: 'Casino per spel', leeg: 'Geen casinorondes in deze periode.', sort: 'inzet', richting: -1, kolommen: kolSpel });
    var perDag = B.tabel({ titel: 'Casino per spel per dag', leeg: 'Geen casinorondes in deze periode.', sort: 'dag', richting: -1, max: 1000,
      kolommen: [{ k: 'dag', kop: 'Dag', toon: function (r) { return dagTekst(r.dag); } }].concat(kolSpel.filter(function (k) { return k.k !== 'gratis'; })) });
    var markt = B.tabel({ titel: 'Markt per dag', leeg: 'Geen handel in deze periode.', sort: 'dag', richting: -1, zoek: false,
      kolommen: [
        { k: 'dag', kop: 'Dag', toon: function (r) { return dagTekst(r.dag); } },
        { k: 'handel', kop: 'Orders', soort: 'getal' }, { k: 'koop', kop: 'Gekocht', soort: 'geld' },
        { k: 'verkoop', kop: 'Verkocht', soort: 'geld' }, { k: 'kosten', kop: 'Kosten (omzet)', soort: 'geld' }
      ] });
    var tegels = h('div', { class: 'tegels' });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Casino en markt in cijfers' }), dagen));
    p.appendChild(tegels);
    p.appendChild(B.kaart(null, perSpel.el));
    p.appendChild(h('div', { class: 'twee breed-links' }, B.kaart(null, perDag.el), B.kaart(null, markt.el)));
    st = { dagen: dagen, perSpel: perSpel, perDag: perDag, markt: markt, tegels: tegels };
    laad();
  }

  function dagTekst(d) { var x = d.split('-'); return x[2] + '-' + x[1] + '-' + x[0]; }

  function laad() {
    if (!st) return;
    B.api('/api/beheer/cijfers?dagen=' + st.dagen.value).then(function (j) {
      var som = {};
      j.casino.forEach(function (r) {
        var s = som[r.spel] || (som[r.spel] = { spel: r.spel, naam: r.naam, rtpDoel: r.rtpDoel, rondes: 0, inzet: 0, uit: 0, gratis: 0 });
        s.rondes += r.rondes; s.inzet += r.inzet; s.uit += r.uit; s.gratis += r.gratis;
      });
      var spellen = Object.keys(som).map(function (k) { return som[k]; });
      st.perSpel.zet(spellen);
      st.perDag.zet(j.casino);
      st.markt.zet(j.markt);
      var c = spellen.reduce(function (a, s) { a.inzet += s.inzet; a.uit += s.uit; a.rondes += s.rondes; return a; }, { inzet: 0, uit: 0, rondes: 0 });
      var m = j.markt.reduce(function (a, s) { a.kosten += s.kosten; a.handel += s.handel; return a; }, { kosten: 0, handel: 0 });
      B.leeg(st.tegels);
      [['Casino inzet', B.geld(c.inzet)], ['Uitbetaald', B.geld(c.uit)], ['Resultaat casino', B.geld(c.inzet - c.uit)],
        ['RTP gemeten', c.inzet ? B.procent(c.uit / c.inzet * 100) : 'geen'], ['Rondes', B.getal(c.rondes)],
        ['Marktorders', B.getal(m.handel)], ['Marktkosten', B.geld(m.kosten)]].forEach(function (x) {
        st.tegels.appendChild(h('div', { class: 'tegel' }, h('span', { tekst: x[0] }), h('b', { tekst: x[1] })));
      });
    }, function (e) { B.melding(e.fout, 'fout'); });
  }
})();
