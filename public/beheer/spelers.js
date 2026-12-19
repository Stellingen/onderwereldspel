'use strict';
// Beheer › Spelers (M2-13): zoeken, profiel, stand, tegoed, lidmaatschap, sessies, signalen, grootboek met filter en de
// handelingen verdacht, blokkeren (ban), sessies intrekken, terugdraaien, lidmaatschap toekennen en intrekken, geld
// bijboeken of afhalen en de rang zetten (19 december).

(function () {
  var B = window.OW.beheer, h = B.h;
  var NIET_TERUG = ['terugdraai', 'correctie', 'beheer'];
  var VOORAF_TERUG = ['klus', 'klus_xp'];

  B.tab({ id: 'spelers', naam: 'Spelers', volgorde: 10, toon: toon, opnieuw: function (arg) { if (arg) open(arg); } });

  var st = null;     // {lijst, detail, zoek, tabel, id}

  function toon(p, arg) {
    var zoek = h('input', { type: 'search', class: 'groot', placeholder: 'Straatnaam, gebruikersnaam of #nummer', 'aria-label': 'Zoek een speler', autocomplete: 'off' });
    var t = B.tabel({
      zoek: false, leeg: 'Geen spelers gevonden.', sort: 'gezien_op', richting: -1, class: 'spelerlijst',
      kolommen: [
        { k: 'straatnaam', kop: 'Speler', soort: 'tekst', toon: function (r) {
          return h('span', { class: 'speler' }, h('b', { tekst: r.straatnaam }), h('small', { tekst: '#' + r.id + ' · ' + r.naam }));
        }, zoek: function (r) { return r.straatnaam + ' ' + r.naam + ' ' + r.id; } },
        { k: 'rang', kop: 'Rang', soort: 'getal' },
        { k: 'geld', kop: 'Geld', soort: 'geld' },
        { k: 'tier', kop: 'Lid', soort: 'getal', toon: function (r) { return r.tier ? B.label(B.tierNaam(r.tier), r.tier === 2 ? 'hr' : 'vip') : ''; } },
        { k: 'status', kop: 'Status', soort: 'tekst', toon: statusLabels },
        { k: 'gezien_op', kop: 'Gezien', soort: 'tijd', toon: function (r) { return h('span', { title: B.tijd(r.gezien_op) }, r.gezien_op ? B.geleden(r.gezien_op) : 'nooit'); } }
      ],
      rijKlas: function (r) { return st && String(r.id) === String(st.id) ? 'gekozen' : ''; },
      rijKlik: function (r) { B.ga('spelers', r.id); }
    });
    var lijst = h('section', { class: 'lijst-kolom' },
      h('div', { class: 'zoekbalk' }, zoek, B.knop('Zoeken', function () { laadLijst(zoek.value); }, 'hoofd')),
      t.el);
    var detail = h('section', { class: 'detail-kolom', 'aria-live': 'polite' },
      h('div', { class: 'leeg-detail' }, h('p', { tekst: 'Kies een speler in de lijst om zijn stand, geld en sessies te zien.' })));
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Spelers' }),
      h('p', { tekst: 'Zoek een speler. Bij de speler geef je lidmaatschap, pas je geld of rang aan of blokkeer je het account.' })));
    p.appendChild(h('div', { class: 'spelers' }, lijst, detail));
    st = { lijst: lijst, detail: detail, zoek: zoek, tabel: t, id: null };
    B.opEnter(zoek, function () { laadLijst(zoek.value); });
    laadLijst('');
    if (arg) open(arg);
  }

  function statusLabels(r) {
    var x = [];
    if (r.status !== 'actief') x.push(B.label(r.status === 'verbannen' ? 'Geblokkeerd' : 'Verwijderd', 'gevaar'));
    if (r.verdacht) x.push(B.label('Verdacht', 'let'));
    if (r.rol !== 'speler') x.push(B.label(r.rol === 'eigenaar' ? 'Eigenaar' : 'Beheer', 'stil'));
    if (!x.length) x.push(h('span', { class: 'zacht', tekst: 'actief' }));
    return x;
  }

  function laadLijst(q) {
    q = (q || '').trim();
    if (q) st.lijst.parentNode.classList.remove('gekozen');
    B.api('/api/beheer/spelers?' + (q ? 'q=' + encodeURIComponent(q) : 'lijst=recent')).then(function (j) {
      st.tabel.zet(j.spelers);
      if (q && j.spelers.length === 1) B.ga('spelers', j.spelers[0].id);
    }, function (e) { B.melding(e.fout, 'fout'); });
  }

  // ------------------------------------------------------------------------------------------------ detail
  function open(id) {
    id = String(id).replace('#', '');
    st.id = id;
    st.tabel.zet(st.tabel.rijen());
    st.lijst.parentNode.classList.add('gekozen');
    var d = st.detail;
    d.classList.add('laadt');
    Promise.all([B.api('/api/beheer/speler/' + id), B.api('/api/beheer/lid/' + id)]).then(function (x) {
      if (st.id !== id) return;
      d.classList.remove('laadt');
      B.leeg(d);
      tekenDetail(d, x[0], x[1]);
      if (window.innerWidth < 1024) d.scrollIntoView({ block: 'start' });
    }, function (e) { d.classList.remove('laadt'); B.foutIn(d)(e); });
  }
  function herlaad() { if (st && st.id) open(st.id); }

  function tekenDetail(d, s, l) {
    var a = s.account, t = s.tegoed || {}, j = s.justitie, id = a.id;
    var kop = h('div', { class: 'detail-kop' },
      h('div', null,
        h('h2', null, a.straatnaam, h('span', { class: 'nr', tekst: '#' + a.id })),
        h('p', { class: 'zacht' }, 'Gebruikersnaam ' + a.naam + ' · ' + (a.rol === 'speler' ? 'speler' : a.rol) + ' · sinds ' + B.datum(a.gemaakt))),
      h('div', { class: 'labels' },
        s.lid.tier !== 'gratis' ? B.label(B.tierNaam(s.lid.tier) + ' tot ' + B.datum(s.lid.tot), s.lid.tier) : B.label('Gratis', 'stil'),
        statusLabels({ status: a.status, verdacht: a.verdacht, rol: a.rol })));
    var acties = h('div', { class: 'acties' },
      B.knop(a.verdacht ? 'Verdacht uit' : 'Verdacht aan', function () { verdacht(a, !a.verdacht); }, a.verdacht ? null : 'let'),
      B.knop('Lidmaatschap geven', function () { toekennen(a); }),
      a.status !== 'verwijderd' ? B.knop('Geld aanpassen', function () { geldAanpassen(a, t); }, 'geld') : null,
      a.status !== 'verwijderd' && s.tegoed ? B.knop('Rang zetten', function () { rangZetten(a, t, s.rangen); }) : null,
      a.rol === 'speler' && a.status !== 'verwijderd'
        ? B.knop(a.status === 'verbannen' ? 'Blokkade opheffen' : 'Blokkeren', function () { ban(a, a.status !== 'verbannen'); }, a.status === 'verbannen' ? null : 'gevaar') : null,
      B.knop('Alle sessies intrekken', function () { sessie(a, null); }),
      B.knop('Terugdraaien', function () { terugdraai(a); }));
    if (a.banReden) acties.appendChild(h('p', { class: 'ban-reden' }, 'Geblokkeerd: ' + a.banReden));

    var tegoed = B.kaart('Tegoed', B.lijst([
      ['Contant (zwart)', B.geld(t.zwart)], ['Kluis', B.geld(t.kluis)], ['Bank (wit)', B.geld(t.bank)],
      ['Vermogen', B.geld(t.vermogen)], ['XP', B.getal(t.xp)], ['Rang', t.rang == null ? '' : rangNaam(s.rangen, t.rang)],
      ['Op ranglijst', t.zichtbaar ? 'ja' : 'nee'], ['Grootboekregels', B.getal(s.tellers.regels)]
    ]));
    var account = B.kaart('Account', B.lijst([
      ['Gezien', a.gezien ? B.tijd(a.gezien) : 'nooit'], ['Geboren', a.geboren], ['E-mail', a.email ? a.email + (a.emailBevestigd ? ' (bevestigd)' : '') : ''],
      ['Verdacht sinds', a.verdachtOp ? B.tijd(a.verdachtOp) : ''], ['Proefweek', a.proefGebruikt ? 'gebruikt' : 'nog niet'],
      ['Profiel publiek', a.profielPubliek ? 'ja' : 'nee'], ['TOTP', a.heeftTotp ? 'ja' : 'nee']
    ]));
    var nu = s.nu;
    var stand = B.kaart('Stand', B.lijst([
      ['Cel', j && j.celTot > nu ? 'tot ' + B.klok(j.celTot) + (j.celReden ? ' (' + j.celReden + ')' : '') : ''],
      ['Ziekenhuis', j && j.ziekenhuisTot > nu ? 'tot ' + B.klok(j.ziekenhuisTot) : ''],
      ['FIOD', j ? String(j.fiod) : ''], ['Klussen 24 uur', B.getal(s.tellers.klussen24)], ['Casinorondes 24 uur', B.getal(s.tellers.casino24)],
      ['Spelstand', s.stand ? B.getal(s.stand.bytes) + ' bytes, rev ' + s.stand.rev : ''],
      ['Stand bijgewerkt', s.stand ? B.tijd(s.stand.bijgewerkt) : '']
    ]));

    // lidmaatschap
    var per = B.tabel({
      zoek: false, leeg: 'Nooit lid geweest.', titel: 'Lidmaatschap', sort: 'van', richting: -1, max: 100,
      kolommen: [
        { k: 'tier', kop: 'Soort', toon: function (r) { return B.label(B.tierNaam(r.tier), r.tier); } },
        { k: 'van', kop: 'Van', soort: 'tijd' }, { k: 'tot', kop: 'Tot', soort: 'tijd' },
        { k: 'bron', kop: 'Bron' }, { k: 'reden', kop: 'Reden', class: 'breed' },
        { k: 'status', kop: '', sorteer: false, toon: function (r) {
          if (r.ingetrokken) return h('span', { class: 'zacht', tekst: 'ingetrokken ' + B.datum(r.ingetrokken) });
          if (r.tot <= l.nu || r.tot <= Date.now()) return h('span', { class: 'zacht', tekst: 'voorbij' });
          return B.knop('Intrekken', function () { intrekken(a, r); }, 'klein');
        } }
      ]
    });
    per.zet(l.periodes);

    var ses = B.tabel({
      zoek: false, leeg: 'Geen open sessies.', titel: 'Sessies', sort: 'gezien', richting: -1, max: 50,
      kolommen: [
        { k: 'soort', kop: 'Soort' }, { k: 'apparaat', kop: 'Apparaat' },
        { k: 'gemaakt', kop: 'Gemaakt', soort: 'tijd' }, { k: 'gezien', kop: 'Gezien', soort: 'tijd' }, { k: 'verloopt', kop: 'Verloopt', soort: 'tijd' },
        { k: 'x', kop: '', sorteer: false, toon: function (r) {
          return r.hier ? h('span', { class: 'zacht', tekst: 'deze sessie' }) : B.knop('Intrekken', function () { sessie(a, r); }, 'klein');
        } }
      ]
    });
    ses.zet(s.sessies);

    var sig = B.tabel({
      zoek: false, leeg: 'Geen open signalen.', titel: 'Open signalen', sort: 'laatst', richting: -1,
      kolommen: [
        { k: 'soort', kop: 'Soort', toon: function (r) { return B.label(r.soort, r.gedrag ? 'stil' : 'let'); } },
        { k: 'aantal', kop: 'Keer', soort: 'getal' }, { k: 'laatst', kop: 'Laatst', soort: 'tijd' },
        { k: 'detail', kop: 'Detail', class: 'breed' },
        { k: 'x', kop: '', sorteer: false, toon: function (r) { return B.knop('Afhandelen', function () { B.signaalAf(r, herlaad); }, 'klein'); } }
      ]
    });
    sig.zet(s.signalen);

    var log = B.tabel({
      zoek: false, leeg: 'Nog geen beheerhandelingen voor deze speler.', titel: 'Beheer bij deze speler', sort: 't', richting: -1,
      kolommen: [{ k: 't', kop: 'Tijd', soort: 'tijd' }, { k: 'door', kop: 'Door' }, { k: 'actie', kop: 'Actie' }, { k: 'reden', kop: 'Reden', class: 'breed' }]
    });
    log.zet(s.log);

    d.appendChild(kop);
    d.appendChild(acties);
    d.appendChild(h('div', { class: 'kaarten' }, tegoed, stand, account));
    d.appendChild(B.kaart(null, per.el));
    d.appendChild(grootboek(id));
    d.appendChild(h('div', { class: 'twee' }, B.kaart(null, sig.el), B.kaart(null, ses.el)));
    d.appendChild(B.kaart(null, log.el));
  }

  // ------------------------------------------------------------------------------------------------ grootboek
  function grootboek(id) {
    var munt = h('select', null, h('option', { value: '' }, 'Alle munten'), ['zwart', 'kluis', 'bank', 'xp'].map(function (m) { return h('option', { value: m }, m); }));
    var soort = h('select', null, h('option', { value: '' }, 'Alle soorten'));
    var herkomst = h('select', null, h('option', { value: '' }, 'Elke herkomst'), ['speler', 'server', 'beheer'].map(function (m) { return h('option', { value: m }, m); }));
    var van = h('input', { type: 'datetime-local', 'aria-label': 'Vanaf' }), tot = h('input', { type: 'datetime-local', 'aria-label': 'Tot' });
    var meer = B.knop('Meer laden', function () { laad(true); });
    meer.hidden = true;
    var t = B.tabel({
      zoekTekst: 'Zoek in deze regels', leeg: 'Geen regels met dit filter.', sort: 'id', richting: -1, max: 2000,
      kolommen: [
        { k: 'id', kop: 'Nr', soort: 'getal', klein: true },
        { k: 't', kop: 'Tijd', soort: 'tijd' },
        { k: 'soort', kop: 'Soort' },
        { k: 'munt', kop: 'Munt' },
        { k: 'bedrag', kop: 'Bedrag', soort: 'geld', toon: function (r) {
          return h('span', { class: r.bedrag < 0 ? 'min' : 'plus' }, r.munt === 'xp' ? (r.bedrag > 0 ? '+' : '') + B.getal(r.bedrag) + ' XP' : (r.bedrag > 0 ? '+' : '') + B.geld(r.bedrag));
        } },
        { k: 'saldo', kop: 'Saldo na', soort: 'geld', toon: function (r) { return r.munt === 'xp' ? B.getal(r.saldo) : B.geld(r.saldo); } },
        { k: 'herkomst', kop: 'Herkomst', toon: function (r) { return r.herkomst === 'beheer' ? B.label('beheer', 'let') : r.herkomst; } },
        { k: 'ref', kop: 'Ref', klein: true },
        { k: 'detail', kop: 'Detail', class: 'breed klein', toon: function (r) { var x = B.kortJson(r.detail); return h('span', { title: x }, x.length > 80 ? x.slice(0, 80) + '…' : x); } }
      ]
    });
    var rijen = [], laatste = null;
    function q() {
      var p = [];
      if (munt.value) p.push('munt=' + munt.value);
      if (soort.value) p.push('soort=' + soort.value);
      if (herkomst.value) p.push('herkomst=' + herkomst.value);
      var a = B.uitLokaal(van.value), b = B.uitLokaal(tot.value);
      if (a) p.push('van=' + new Date(a).toISOString());
      if (b) p.push('tot=' + new Date(b).toISOString());
      return p;
    }
    function laad(verder) {
      var p = q();
      if (verder && laatste) p.push('voor=' + laatste);
      B.api('/api/beheer/speler/' + id + '/grootboek?' + p.join('&')).then(function (j) {
        if (soort.options.length === 1) j.soorten.forEach(function (s) { soort.appendChild(h('option', { value: s }, s)); });
        rijen = verder ? rijen.concat(j.regels) : j.regels;
        laatste = rijen.length ? rijen[rijen.length - 1].id : null;
        t.zet(rijen);
        meer.hidden = !j.meer;
      }, function (e) { B.melding(e.fout, 'fout'); });
    }
    [munt, soort, herkomst, van, tot].forEach(function (x) { x.addEventListener('change', function () { laad(false); }); });
    laad(false);
    var filters = h('div', { class: 'filters' }, munt, soort, herkomst,
      h('label', { class: 'kort' }, 'Van', van), h('label', { class: 'kort' }, 'Tot', tot));
    return B.kaart('Grootboek', filters, t.el, h('div', { class: 'onder' }, meer));
  }

  // ------------------------------------------------------------------------------------------------ handelingen
  function verdacht(a, aan) {
    B.bevestig({
      titel: (aan ? 'Verdacht aan voor ' : 'Verdacht uit voor ') + a.straatnaam,
      uitleg: aan ? 'De speler verdwijnt van de ranglijsten. Spelen, geld en bezit blijven zoals ze zijn.' : 'De speler komt terug op de ranglijsten (als zijn account actief is).',
      knop: aan ? 'Verdacht aan' : 'Verdacht uit',
      doe: function (r) { return B.api('/api/beheer/speler/verdacht', { account: a.id, aan: aan, reden: r }); },
      klaar: function () { return aan ? 'Verdacht staat aan.' : 'Verdacht staat uit.'; },
      daarna: herlaad
    });
  }
  function ban(a, aan) {
    B.bevestig({
      titel: (aan ? 'Account blokkeren: ' : 'Blokkade opheffen: ') + a.straatnaam,
      uitleg: aan ? 'Alle sessies gaan dicht en de speler kan niet meer inloggen. Hij verdwijnt van de ranglijsten. De reden staat bij het account.' : 'De speler kan weer inloggen.',
      knop: aan ? 'Blokkeren' : 'Blokkade opheffen', gevaar: aan,
      doe: function (r) { return B.api('/api/beheer/speler/ban', { account: a.id, aan: aan, reden: r }); },
      klaar: function (u) { return aan ? 'Geblokkeerd; ' + u.sessies + (u.sessies === 1 ? ' sessie' : ' sessies') + ' dicht.' : 'Blokkade opgeheven.'; },
      daarna: herlaad
    });
  }
  function sessie(a, s) {
    B.bevestig({
      titel: s ? 'Sessie intrekken' : 'Alle sessies van ' + a.straatnaam + ' intrekken',
      uitleg: s ? s.soort + ' op ' + (s.apparaat || 'onbekend apparaat') + ', gezien ' + B.tijd(s.gezien) + '.' : 'De speler moet overal opnieuw inloggen.',
      knop: 'Intrekken', gevaar: true,
      doe: function (r) { return B.api('/api/beheer/speler/sessies', { account: a.id, sessie: s ? s.sleutel : null, reden: r }); },
      klaar: function (u) { return u.ingetrokken + (u.ingetrokken === 1 ? ' sessie' : ' sessies') + ' ingetrokken.'; },
      daarna: herlaad
    });
  }
  function terugdraai(a) {
    var van = h('input', { type: 'datetime-local', value: B.naarLokaal(Date.now() - 864e5) });
    var tot = h('input', { type: 'datetime-local' });
    var vak = h('div', { class: 'vinkjes', role: 'group', 'aria-label': 'Soorten' });
    B.api('/api/beheer/speler/' + a.id + '/grootboek?n=1').then(function (j) {
      j.soorten.filter(function (s) { return NIET_TERUG.indexOf(s) < 0; }).forEach(function (s) {
        vak.appendChild(h('label', null, h('input', { type: 'checkbox', value: s, checked: VOORAF_TERUG.indexOf(s) >= 0 }), s));
      });
    });
    B.bevestig({
      titel: 'Terugdraaien voor ' + a.straatnaam,
      uitleg: 'Elke gekozen boeking in de periode krijgt een tegenboeking. Wat al is uitgegeven, gaat niet onder nul; het tekort komt in de uitkomst. Twee keer terugdraaien boekt niets dubbel.',
      velden: h('div', { class: 'velden' },
        h('div', { class: 'rij2' }, B.veld('td_van', 'Vanaf', van), B.veld('td_tot', 'Tot (leeg is nu)', tot)),
        h('p', { class: 'veldkop', tekst: 'Soorten' }), vak),
      knop: 'Terugdraaien', gevaar: true,
      doe: function (r) {
        var soorten = [].slice.call(vak.querySelectorAll('input:checked')).map(function (x) { return x.value; });
        var v = B.uitLokaal(van.value), t = B.uitLokaal(tot.value);
        if (!soorten.length) return Promise.reject({ fout: 'Kies minstens één soort.' });
        if (!v) return Promise.reject({ fout: 'Kies vanaf wanneer.' });
        return B.api('/api/beheer/speler/terugdraai', { account: a.id, vanaf: new Date(v).toISOString(), tot: t ? new Date(t).toISOString() : null, soorten: soorten, reden: r });
      },
      klaar: function (u) {
        var tk = Object.keys(u.tekort).filter(function (m) { return u.tekort[m]; });
        return u.regels + ' regels teruggedraaid' + (u.overgeslagen ? ', ' + u.overgeslagen + ' al eerder' : '') +
          (tk.length ? '. Tekort: ' + tk.map(function (m) { return m + ' ' + (m === 'xp' ? B.getal(u.tekort[m]) : B.geld(u.tekort[m])); }).join(', ') : '') + '.';
      },
      daarna: herlaad
    });
  }
  function rangNaam(rangen, nr) {
    var x = (rangen || []).find(function (r) { return r.nr === nr; });
    return x ? nr + ' · ' + x.naam : String(nr);
  }
  // euro's als tekst ("1.250", "12,50", "1250") naar hele centen; null als het geen bedrag is
  function centen(tekst) {
    var v = String(tekst || '').replace(/[€\s]/g, '');
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(v)) return null;
    var d = v.replace(/\./g, '').split(',');
    return Number(d[0]) * 100 + (d[1] ? Number((d[1] + '0').slice(0, 2)) : 0);
  }
  var MUNT = { zwart: 'Contant (zwart)', bank: 'Bank (wit)', kluis: 'Kluis' };
  function geldAanpassen(a, t) {
    var munt = h('select', null, Object.keys(MUNT).map(function (m) { return h('option', { value: m }, MUNT[m] + ': ' + B.geld(t[m] || 0)); }));
    var richting = h('select', null, h('option', { value: '1' }, 'Erbij'), h('option', { value: '-1' }, 'Eraf'));
    var bedrag = h('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: '1.000' });
    var snel = h('div', { class: 'snel' }, [1000, 10000, 100000, 1000000].map(function (e) {
      return B.knop(B.geld(e * 100), function () { bedrag.value = B.getal(e); }, 'klein');
    }));
    B.bevestig({
      titel: 'Geld aanpassen voor ' + a.straatnaam,
      uitleg: 'Eén regel in het grootboek (soort beheer). Eraf gaat nooit onder nul.',
      velden: h('div', { class: 'velden' },
        h('div', { class: 'rij2' }, B.veld('ga_munt', 'Rekening', munt), B.veld('ga_richting', 'Erbij of eraf', richting)),
        B.veld('ga_bedrag', 'Bedrag in euro', bedrag), snel),
      focus: bedrag, knop: 'Geld boeken',
      doe: function (r) {
        var c = centen(bedrag.value);
        if (!c) return Promise.reject({ fout: 'Vul een bedrag in euro in, bijvoorbeeld 1.000 of 12,50.' });
        return B.api('/api/beheer/speler/geld', { account: a.id, munt: munt.value, bedrag: c * Number(richting.value), reden: r });
      },
      klaar: function (u) { return (u.bedrag > 0 ? '+' : '') + B.geld(u.bedrag) + ' ' + MUNT[u.munt].toLowerCase() + '; nu ' + B.geld(u.saldo) + '.'; },
      daarna: herlaad
    });
  }
  function rangZetten(a, t, rangen) {
    var rang = h('select', null, (rangen || []).map(function (r) {
      return h('option', { value: String(r.nr), selected: r.nr === t.rang }, r.nr + ' · ' + r.naam + ' (vanaf ' + B.getal(r.xp) + ' XP)');
    }));
    B.bevestig({
      titel: 'Rang zetten voor ' + a.straatnaam,
      uitleg: 'Nu ' + rangNaam(rangen, t.rang) + ' met ' + B.getal(t.xp) + ' XP. De XP gaat naar het begin van de gekozen rang (omhoog of omlaag); dat staat in het grootboek. Beloningen van rangen ertussen komen niet vanzelf.',
      velden: h('div', { class: 'velden' }, B.veld('rz_rang', 'Nieuwe rang', rang)),
      focus: rang, knop: 'Rang zetten',
      doe: function (r) { return B.api('/api/beheer/speler/rang', { account: a.id, rang: Number(rang.value), reden: r }); },
      klaar: function (u) { return u.veranderd ? 'Rang ' + u.rang + ' · ' + u.naam + ', ' + B.getal(u.xp) + ' XP.' : 'Stond al op ' + u.naam + '.'; },
      daarna: herlaad
    });
  }
  function toekennen(a) {
    var tier = h('select', null, h('option', { value: 'vip' }, 'VIP'), h('option', { value: 'hr' }, 'High roller'));
    var dagen = h('input', { type: 'number', min: '1', max: '3660', value: '30', inputmode: 'numeric' });
    var tot = h('input', { type: 'date' });
    B.bevestig({
      titel: 'Lidmaatschap geven aan ' + a.straatnaam,
      uitleg: 'Vul dagen in, of een einddatum. Met dagen sluit de periode aan op wat al loopt; met een einddatum begint hij nu en loopt hij tot het eind van die dag.',
      velden: h('div', { class: 'velden' }, h('div', { class: 'rij3' }, B.veld('lt_tier', 'Soort', tier), B.veld('lt_dagen', 'Dagen', dagen), B.veld('lt_tot', 'Of tot', tot))),
      knop: 'Lidmaatschap geven',
      doe: function (r) {
        var b = { account: a.id, tier: tier.value, reden: r };
        if (tot.value) b.tot = new Date(tot.value + 'T23:59:00').toISOString();
        else b.dagen = parseInt(dagen.value, 10);
        return B.api('/api/beheer/lid/toekennen', b);
      },
      klaar: function (u) { return B.tierNaam(u.periode.tier) + ' tot ' + B.datum(u.periode.tot) + '.'; },
      daarna: herlaad
    });
  }
  function intrekken(a, p) {
    B.bevestig({
      titel: 'Periode intrekken',
      uitleg: B.tierNaam(p.tier) + ' van ' + B.datum(p.van) + ' tot ' + B.datum(p.tot) + ' (' + p.bron + ') telt vanaf nu niet meer. Bezit en geld blijven.',
      knop: 'Intrekken', gevaar: true,
      doe: function (r) { return B.api('/api/beheer/lid/intrekken', { periode: p.id, reden: r }); },
      klaar: function () { return 'Periode ingetrokken.'; },
      daarna: function () { if (a) herlaad(); if (B.lidHerlaad) B.lidHerlaad(); }
    });
  }
  B.periodeIntrekken = intrekken;
})();
