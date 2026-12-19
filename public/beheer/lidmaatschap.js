'use strict';
// Beheer › Lidmaatschap (M2-13): leden per soort, de laatste periodes, intrekken en compensatie voor iedereen.
// Toekennen aan één speler zit bij Spelers. De routes zelf staan in server/routes/lid.js (M2-12).

(function () {
  var B = window.OW.beheer, h = B.h;
  var t = null, tegels = null, lijnRegel = null;

  B.tab({ id: 'lidmaatschap', naam: 'Lidmaatschap', volgorde: 30, toon: toon, opnieuw: laad });
  B.lidHerlaad = function () { if (t && B.huidig && B.huidig.id === 'lidmaatschap') laad(); };

  function toon(p) {
    tegels = h('div', { class: 'tegels' });
    t = B.tabel({
      titel: 'Laatste periodes', leeg: 'Nog geen periodes.', sort: 'id', richting: -1,
      kolommen: [
        { k: 'id', kop: 'Nr', soort: 'getal', klein: true },
        { k: 'straatnaam', kop: 'Speler', toon: function (r) { return h('a', { href: '#spelers/' + r.account, class: 'speler' }, h('b', { tekst: r.straatnaam }), h('small', { tekst: '#' + r.account })); } },
        { k: 'tier', kop: 'Soort', toon: function (r) { return B.label(B.tierNaam(r.tier), r.tier); } },
        { k: 'van', kop: 'Van', soort: 'tijd' }, { k: 'tot', kop: 'Tot', soort: 'tijd' },
        { k: 'bron', kop: 'Bron' }, { k: 'reden', kop: 'Reden', class: 'breed' }, { k: 'door', kop: 'Door' },
        { k: 'x', kop: '', sorteer: false, toon: function (r) {
          if (r.ingetrokken) return h('span', { class: 'zacht', tekst: 'ingetrokken' });
          if (r.tot <= Date.now()) return h('span', { class: 'zacht', tekst: 'voorbij' });
          return B.knop('Intrekken', function () { B.periodeIntrekken(null, r); }, 'klein');
        } }
      ]
    });
    var dagen = h('input', { type: 'number', min: '1', max: '31', value: '3', inputmode: 'numeric' });
    var comp = B.kaart('Compensatie na een storing',
      h('p', { class: 'zacht', tekst: 'Iedereen met een lopend lidmaatschap krijgt dit aantal dagen erbij, in zijn eigen soort en achter zijn eigen periode.' }),
      h('div', { class: 'rij-in' }, B.veld('comp_dagen', 'Dagen (1 tot 31)', dagen),
        B.knop('Compensatie geven', function () {
          var n = parseInt(dagen.value, 10);
          if (!(n >= 1 && n <= 31)) { B.melding('Kies 1 tot 31 dagen.', 'fout'); return; }
          B.bevestig({
            titel: n + (n === 1 ? ' dag' : ' dagen') + ' compensatie voor alle leden',
            uitleg: 'Dit geldt voor elk account met een lopend lidmaatschap en is niet in één keer terug te draaien.',
            knop: 'Compensatie geven', gevaar: true,
            doe: function (r) { return B.api('/api/beheer/lid/compensatie', { dagen: n, reden: r }); },
            klaar: function (u) { return u.accounts + ' accounts kregen ' + u.dagen + ' dagen erbij.'; },
            daarna: laad
          });
        }, 'let')));
    lijnRegel = h('p', { class: 'zacht', tekst: '' });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Lidmaatschap' }),
      h('p', { class: 'zacht', tekst: 'Toekennen aan één speler doe je bij Spelers. Betalen staat in deze fase uit.' }), lijnRegel));
    p.appendChild(h('div', { class: 'twee smal-links' }, tegels, comp));
    p.appendChild(B.kaart(null, t.el));
    laad();
  }

  function laad() {
    B.api('/api/beheer/lidmaatschap').then(function (j) {
      B.leeg(tegels);
      tegels.appendChild(B.tegel('VIP nu', j.leden.vip));
      tegels.appendChild(B.tegel('High roller nu', j.leden.hr));
      tegels.appendChild(B.tegel('Lopende periodes', j.periodes.filter(function (x) { return x.loopt; }).length));
      // wat een lid krijgt, in één zin (de lijn uit gedeeld/regels/lid.js)
      if (lijnRegel && j.lijn) {
        var p = function (x) { return Math.round(x * 100) + '%'; };
        lijnRegel.textContent = 'Voordeel: Gratis ' + p(j.lijn.gratis) + ', VIP ' + p(j.lijn.vip) + ', High roller ' + p(j.lijn.hr) +
          '. Geld per klus, loon per uur en casinogrenzen maal dat getal, wachttijden gedeeld erdoor, energie maal de helft' +
          (j.energie ? ' (' + p(j.energie.vip) + ' en ' + p(j.energie.hr) + ')' : '') + '. Kans en XP per klus zijn gelijk.';
      }
      t.zet(j.periodes);
    }, function (e) { B.melding(e.fout, 'fout'); });
  }
})();
