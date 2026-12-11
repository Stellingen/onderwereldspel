'use strict';
// Beheer › Meldingen (M5-07, ontwerp 08 §10): berichten van het contactformulier, meldingen van spelers (meldknop) en
// meldingen van het systeem (zoals terugbetalen dat niet vanzelf lukte) in één lijst. Filter op bron en status, openen
// (staat in het logboek), oppakken, afhandelen met reden (bij een gemelde speler met besluit en regel), en door naar de
// speler: daar staan waarschuwen, bannen en terugdraaien. Routes: server/routes/contact.js.

(function () {
  var B = window.OW.beheer, h = B.h;
  var t = null, bronSel = null, statusSel = null, tellers = null, detail = null, besluiten = [];
  var BRON = { bericht: 'Bericht', melding: 'Speler gemeld', systeem: 'Systeem' };
  var BESLUIT = { niets: 'Niets gevonden', naam: 'Naam veranderd', waarschuwing: 'Waarschuwing', terugzetten: 'Teruggezet',
    uitsluiten: 'Tijdelijk uitgesloten', ban: 'Account gesloten' };

  B.tab({ id: 'meldingen', naam: 'Meldingen', volgorde: 25, toon: toon, opnieuw: function (arg) { if (arg) open(arg); else laad(); } });

  function speler(id, naam) {
    if (!id) return h('span', { class: 'zacht', tekst: 'geen account' });
    return h('a', { href: '#spelers/' + id, class: 'speler' }, h('b', { tekst: naam || '?' }), h('small', { tekst: '#' + id }));
  }
  function statusLabel(s) { return B.label(s === 'klaar' ? 'klaar' : s === 'bezig' ? 'bezig' : 'open', s === 'klaar' ? 'stil' : s === 'bezig' ? 'let' : null); }

  function toon(p, arg) {
    bronSel = h('select', { 'aria-label': 'Bron' }, h('option', { value: '' }, 'Alles'),
      Object.keys(BRON).map(function (k) { return h('option', { value: k }, BRON[k]); }));
    statusSel = h('select', { 'aria-label': 'Status' }, h('option', { value: 'open' }, 'Open'), h('option', { value: 'klaar' }, 'Afgehandeld'), h('option', { value: 'alles' }, 'Alles'));
    bronSel.addEventListener('change', laad);
    statusSel.addEventListener('change', laad);
    tellers = h('div', { class: 'tegels' });
    detail = h('div');
    t = B.tabel({
      leeg: 'Geen meldingen. Alles rustig.', sort: 't', richting: -1, class: 'meldingen',
      extra: [bronSel, statusSel, B.knop('Vernieuwen', laad)],
      rijKlik: function (r) { B.ga('meldingen', r.sleutel); },
      rijKlas: function (r) { return r.melders >= 3 && r.status !== 'klaar' ? 'let' : null; },
      kolommen: [
        { k: 't', kop: 'Binnen', soort: 'tijd' },
        { k: 'bron', kop: 'Bron', toon: function (r) { return B.label(BRON[r.bron] || r.bron, r.bron === 'melding' ? 'let' : r.bron === 'systeem' ? 'stil' : null); } },
        { k: 'wat', kop: 'Wat' },
        { k: 'straatnaam', kop: 'Van', toon: function (r) { return r.account ? speler(r.account, r.straatnaam) : h('span', { class: 'zacht', tekst: r.email || 'uitgelogd' }); },
          zoek: function (r) { return (r.straatnaam || '') + ' ' + (r.email || ''); } },
        { k: 'over', kop: 'Over', waarde: function (r) { return r.over ? r.over.straatnaam : ''; }, toon: function (r) {
          if (!r.over) return '';
          return [speler(r.over.id, r.over.straatnaam), r.melders >= 3 ? B.label(r.melders + ' melders', 'gevaar') : null];
        } },
        { k: 'tekst', kop: 'Tekst', class: 'breed' },
        { k: 'status', kop: 'Status', toon: function (r) { return statusLabel(r.status); } }
      ]
    });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Meldingen' }),
      h('p', { class: 'zacht', tekst: 'Berichten, gemelde spelers en meldingen van het systeem. Klik een regel om hem te openen. Een maatregel neem je bij de speler; hier leg je vast wat je besloot.' })));
    p.appendChild(tellers);
    p.appendChild(detail);
    p.appendChild(B.kaart(null, t.el));
    laad();
    if (arg) open(arg);
  }

  function laad() {
    if (!t) return;
    var q = '?status=' + encodeURIComponent(statusSel.value) + (bronSel.value ? '&bron=' + encodeURIComponent(bronSel.value) : '');
    B.api('/api/beheer/meldingen' + q).then(function (j) {
      besluiten = j.besluiten || besluiten;
      t.zet(j.meldingen);
      B.leeg(tellers);
      tellers.appendChild(B.tegel('Berichten open', j.open.bericht, 'let'));
      tellers.appendChild(B.tegel('Spelers gemeld', j.open.melding, 'let'));
      tellers.appendChild(B.tegel('Systeem', j.open.systeem, 'gevaar'));
      tellers.appendChild(B.tegel('Drie of meer melders', j.meldingen.filter(function (m) { return m.melders >= 3 && m.status !== 'klaar'; })
        .reduce(function (s, m) { s[m.over.id] = 1; return s; }, {}), 'gevaar'));
    }, function (e) { B.melding(e.fout, 'fout'); });
  }

  // één melding open, boven de lijst
  function open(sleutel) {
    var m = /^(bericht|melding|systeem)\/(\d+)$/.exec(sleutel || '');
    if (!m || !detail) return;
    B.leeg(detail);
    detail.appendChild(h('p', { class: 'laden', tekst: 'Laden…' }));
    B.api('/api/beheer/meldingen/' + m[1] + '/' + m[2]).then(function (r) { tekenDetail(r); }, B.foutIn(detail));
  }

  function tekenDetail(r) {
    B.leeg(detail);
    var paren = [
      ['Binnen', B.tijd(r.t)],
      ['Bron', BRON[r.bron]],
      ['Wat', r.wat],
      ['Van', r.account ? speler(r.account, r.straatnaam) : (r.email || 'uitgelogd, zonder account')],
      r.email && r.account ? ['Antwoord naar', r.email] : null,
      r.over ? ['Over', speler(r.over.id, r.over.straatnaam)] : null,
      r.over && r.getoond ? ['Naam bij het melden', r.getoond.straatnaam] : null,
      r.plek ? ['Plek', r.plek] : null,
      r.melders ? ['Melders rond die dag', String(r.melders)] : null,
      ['Status', statusLabel(r.status)],
      r.besluit ? ['Besluit', (BESLUIT[r.besluit] || r.besluit) + (r.regel ? ', regel ' + r.regel : '')] : null,
      r.klaar ? ['Afgehandeld', B.tijd(r.klaar)] : null
    ];
    var knoppen = [];
    if (r.status !== 'klaar') {
      if (r.bron !== 'melding' && r.status !== 'bezig') knoppen.push(B.knop('Oppakken', function () { zet(r, 'bezig'); }));
      knoppen.push(B.knop('Afhandelen', function () { zet(r, 'klaar'); }, 'hoofd'));
    }
    var naar = r.over ? r.over.id : r.account;
    if (naar) knoppen.push(B.knop(r.over ? 'Naar de gemelde speler' : 'Naar de speler', function () { B.ga('spelers', naar); }));
    knoppen.push(B.knop('Sluiten', function () { B.leeg(detail); history.replaceState(null, '', '#meldingen'); }, 'stil'));
    var inhoud = [B.lijst(paren), h('h3', { tekst: 'Tekst' }), h('div', { class: 'uitleg' }, String(r.tekst || '(leeg)').split('\n').map(function (x) { return h('p', { tekst: x }); }))];
    if (r.context) inhoud.push(h('h3', { tekst: 'Meegestuurd' }), h('code', { class: 'getallen' }, B.kortJson(r.context.techniek || r.context)));
    if (r.eerder && r.eerder.length) {
      inhoud.push(h('h3', { tekst: 'Eerdere meldingen over deze speler' }),
        h('ul', { class: 'eerder' }, r.eerder.map(function (x) {
          return h('li', null, B.tijd(x.t) + ' · ' + x.reden + ' · door ' + (x.melder || '?') + (x.besluit ? ' · ' + (BESLUIT[x.besluit] || x.besluit) : x.klaar ? '' : ' · open'));
        })));
    }
    inhoud.push(h('div', { class: 'knoppen' }, knoppen));
    detail.appendChild(B.kaart((BRON[r.bron] || '') + ': ' + r.wat, inhoud));
  }

  function zet(r, status) {
    var velden = null, besluit = null, regel = null;
    if (r.bron === 'melding') {
      besluit = h('select', null, h('option', { value: '' }, 'Kies wat je besloot'),
        (besluiten.length ? besluiten : Object.keys(BESLUIT)).map(function (b) { return h('option', { value: b }, BESLUIT[b] || b); }));
      regel = h('input', { type: 'number', min: '1', max: '50', inputmode: 'numeric', placeholder: 'bijvoorbeeld 1' });
      velden = [B.veld('mld_besluit', 'Besluit', besluit, 'De maatregel zelf neem je bij de speler.'), B.veld('mld_regel', 'Regel uit de spelregels', regel, 'Mag leeg bij Niets gevonden.')];
    }
    B.bevestig({
      titel: status === 'bezig' ? 'Oppakken' : 'Afhandelen',
      uitleg: r.wat + (r.over ? ' over ' + (r.over.straatnaam || '#' + r.over.id) : ''),
      knop: status === 'bezig' ? 'Oppakken' : 'Afhandelen',
      velden: velden,
      doe: function (reden) {
        var lijf = { bron: r.bron, id: r.id, status: status, reden: reden };
        if (besluit) { lijf.besluit = besluit.value; if (regel.value) lijf.regel = +regel.value; }
        return B.api('/api/beheer/meldingen/afhandelen', lijf);
      },
      klaar: function () { return status === 'bezig' ? 'Opgepakt.' : 'Afgehandeld.'; },
      daarna: function () { laad(); open(r.sleutel); }
    });
  }
})();
