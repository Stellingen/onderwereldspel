'use strict';
// Beheer › Codes (M2-13): promocodes en partijen cadeaucodes aanmaken en intrekken. De routes staan in
// server/routes/codes.js (M2-12). Cadeaucodes zijn één keer leesbaar: het paneel toont ze tot je ze opslaat en bewaart
// ze nergens.

(function () {
  var B = window.OW.beheer, h = B.h;
  var promo = null, partijen = null, uitvak = null;

  B.tab({ id: 'codes', naam: 'Codes', volgorde: 40, toon: toon, opnieuw: laad });

  function toon(p) {
    promo = B.tabel({
      titel: 'Promocodes', leeg: 'Nog geen promocodes.', sort: 'code', richting: 1,
      kolommen: [
        { k: 'code', kop: 'Code', toon: function (r) { return h('code', { tekst: r.code }); } },
        { k: 'soort', kop: 'Soort' },
        { k: 'waarde', kop: 'Waarde', zoek: function (r) { return wat(r); }, toon: function (r) { return wat(r); }, sorteer: false },
        { k: 'gebruikt', kop: 'Gebruikt', soort: 'getal', toon: function (r) { return B.getal(r.gebruikt) + (r.maxTotaal ? ' van ' + B.getal(r.maxTotaal) : ''); } },
        { k: 'minXp', kop: 'Min. XP', soort: 'getal' },
        { k: 'tot', kop: 'Geldig', soort: 'tijd', toon: function (r) { return (r.van ? 'van ' + B.datum(r.van) + ' ' : '') + (r.tot ? 'tot ' + B.datum(r.tot) : r.van ? '' : 'altijd'); } },
        { k: 'actief', kop: '', toon: function (r) {
          return r.actief ? B.knop('Uitzetten', function () { promoUit(r); }, 'klein') : B.label('uit', 'stil');
        } }
      ]
    });
    partijen = B.tabel({
      titel: 'Partijen cadeaucodes', leeg: 'Nog geen partijen.',
      kolommen: [
        { k: 'partij', kop: 'Partij', toon: function (r) { return h('code', { tekst: r.partij }); } },
        { k: 'tier', kop: 'Soort', toon: function (r) { return B.label(B.tierNaam(r.tier), r.tier); } },
        { k: 'dagen', kop: 'Dagen', soort: 'getal' },
        { k: 'aantal', kop: 'Codes', soort: 'getal' },
        { k: 'gebruikt', kop: 'Gebruikt', soort: 'getal' },
        { k: 'geblokkeerd', kop: 'Geblokkeerd', soort: 'getal' },
        { k: 'geldigTot', kop: 'Geldig tot', soort: 'tijd', toon: function (r) { return r.geldigTot ? B.datum(r.geldigTot) : 'altijd'; } },
        { k: 'x', kop: '', sorteer: false, toon: function (r) {
          var open = r.aantal - r.gebruikt - r.geblokkeerd;
          return open > 0 ? B.knop('Blokkeren', function () { blokkeer(r, open); }, 'klein') : h('span', { class: 'zacht', tekst: 'niets open' });
        } }
      ]
    });
    uitvak = h('div', { class: 'codes-uit', hidden: true });
    p.appendChild(h('div', { class: 'kop-rij' }, h('h1', { tekst: 'Codes' }),
      h('p', { class: 'zacht', tekst: 'Promocodes gelden voor iedereen, één keer per account. Cadeaucodes zijn uniek en werken één keer.' })));
    p.appendChild(h('div', { class: 'twee' }, promoForm(), partijForm()));
    p.appendChild(uitvak);
    p.appendChild(B.kaart(null, promo.el));
    p.appendChild(B.kaart(null, partijen.el));
    laad();
  }

  function wat(r) {
    var w = r.waarde || {};
    if (r.soort === 'geld') return B.geld(w.bedrag) + ' ' + (w.munt === 'bank' ? 'wit' : 'zwart');
    if (r.soort === 'lid') return B.tierNaam(w.tier) + ', ' + w.dagen + (w.dagen === 1 ? ' dag' : ' dagen');
    return B.kortJson(w);
  }

  function promoForm() {
    var code = h('input', { maxlength: '40', autocomplete: 'off', placeholder: 'ZOMER25' });
    var soort = h('select', null, h('option', { value: 'geld' }, 'Geld'), h('option', { value: 'lid' }, 'Lidmaatschap'));
    var bedrag = h('input', { type: 'number', min: '0.01', max: '1000', step: '0.01', value: '50', inputmode: 'decimal' });
    var munt = h('select', null, h('option', { value: 'zwart' }, 'Zwart'), h('option', { value: 'bank' }, 'Wit (bank)'));
    var tier = h('select', null, h('option', { value: '1' }, 'VIP'), h('option', { value: '2' }, 'High roller'));
    var dagen = h('input', { type: 'number', min: '1', max: '7', value: '3', inputmode: 'numeric' });
    var max = h('input', { type: 'number', min: '1', placeholder: 'geen', inputmode: 'numeric' });
    var minXp = h('input', { type: 'number', min: '0', value: '0', inputmode: 'numeric' });
    var van = h('input', { type: 'date' }), tot = h('input', { type: 'date' });
    var geldRij = h('div', { class: 'rij2' }, B.veld('pr_bedrag', 'Bedrag in euro (tot € 1.000)', bedrag), B.veld('pr_munt', 'Munt', munt));
    var lidRij = h('div', { class: 'rij2', hidden: true }, B.veld('pr_tier', 'Soort', tier), B.veld('pr_dagen', 'Dagen (tot 7)', dagen));
    soort.addEventListener('change', function () { geldRij.hidden = soort.value !== 'geld'; lidRij.hidden = soort.value !== 'lid'; });
    return B.kaart('Promocode maken',
      h('div', { class: 'rij2' }, B.veld('pr_code', 'Code', code), B.veld('pr_soort', 'Soort', soort)),
      geldRij, lidRij,
      h('div', { class: 'rij2' }, B.veld('pr_max', 'Hoe vaak in totaal', max), B.veld('pr_minxp', 'Minimale XP', minXp)),
      h('div', { class: 'rij2' }, B.veld('pr_van', 'Geldig vanaf', van), B.veld('pr_tot', 'Geldig tot', tot)),
      h('div', { class: 'onder' }, B.knop('Promocode maken', function () {
        var b = { code: code.value.trim(), soort: soort.value };
        if (!b.code) { B.melding('Vul een code in.', 'fout'); code.focus(); return; }
        if (b.soort === 'geld') b.waarde = { bedrag: Math.round(parseFloat(String(bedrag.value).replace(',', '.')) * 100), munt: munt.value };
        else b.waarde = { tier: parseInt(tier.value, 10), dagen: parseInt(dagen.value, 10) };
        if (max.value) b.max_totaal = parseInt(max.value, 10);
        if (minXp.value) b.min_xp = parseInt(minXp.value, 10);
        if (van.value) b.van = new Date(van.value + 'T00:00:00').toISOString();
        if (tot.value) b.tot = new Date(tot.value + 'T23:59:00').toISOString();
        B.bevestig({
          titel: 'Promocode ' + b.code.toUpperCase() + ' maken',
          uitleg: 'Iedereen die de code kent, kan hem gebruiken: ' + wat({ soort: b.soort, waarde: b.waarde }) + (b.max_totaal ? ', hooguit ' + b.max_totaal + ' keer' : ', zonder maximum') + '.',
          knop: 'Maken',
          doe: function (r) { b.reden = r; return B.api('/api/beheer/codes/promo', b); },
          klaar: function (u) { code.value = ''; return 'Promocode ' + u.code + ' staat aan.'; },
          daarna: laad
        });
      }, 'hoofd')));
  }

  function partijForm() {
    var partij = h('input', { maxlength: '40', autocomplete: 'off', placeholder: 'winactie-december' });
    var aantal = h('input', { type: 'number', min: '1', max: '1000', value: '10', inputmode: 'numeric' });
    var tier = h('select', null, h('option', { value: 'vip' }, 'VIP'), h('option', { value: 'hr' }, 'High roller'));
    var dagen = h('input', { type: 'number', min: '1', value: '30', inputmode: 'numeric' });
    var tot = h('input', { type: 'date' });
    return B.kaart('Partij cadeaucodes maken',
      h('div', { class: 'rij2' }, B.veld('pa_partij', 'Naam van de partij', partij, 'Kleine letters, cijfers en -'), B.veld('pa_aantal', 'Aantal codes', aantal)),
      h('div', { class: 'rij3' }, B.veld('pa_tier', 'Soort', tier), B.veld('pa_dagen', 'Dagen', dagen), B.veld('pa_tot', 'Te gebruiken tot', tot)),
      h('div', { class: 'onder' }, B.knop('Partij maken', function () {
        var b = { partij: partij.value.trim().toLowerCase(), aantal: parseInt(aantal.value, 10), tier: tier.value, dagen: parseInt(dagen.value, 10) };
        if (!b.partij) { B.melding('Geef de partij een naam.', 'fout'); partij.focus(); return; }
        if (tot.value) b.geldig_tot = new Date(tot.value + 'T23:59:00').toISOString();
        B.bevestig({
          titel: b.aantal + ' cadeaucodes maken',
          uitleg: 'Elke code geeft ' + B.tierNaam(b.tier) + ' voor ' + b.dagen + ' dagen. Je ziet de codes één keer; sla ze meteen op.',
          knop: 'Maken',
          doe: function (r) { b.reden = r; return B.api('/api/beheer/codes/partij', b); },
          klaar: function (u) { toonCodes(u); partij.value = ''; return u.codes.length + ' codes gemaakt. Sla ze nu op.'; },
          daarna: laad
        });
      }, 'hoofd')));
  }

  // de codes één keer laten zien; na "Ik heb ze bewaard" weg uit de pagina
  function toonCodes(u) {
    B.leeg(uitvak);
    var tekst = u.codes.join('\n');
    var opslaan = B.knop('Opslaan als bestand', function () {
      var a = h('a', { href: URL.createObjectURL(new Blob([tekst + '\n'], { type: 'text/plain' })), download: 'cadeaucodes-' + u.partij + '.txt' });
      document.body.appendChild(a); a.click(); a.remove();
    }, 'hoofd');
    uitvak.appendChild(B.kaart('Codes van ' + u.partij,
      h('p', { class: 'let', tekst: u.let }),
      h('textarea', { class: 'codes', readonly: true, rows: String(Math.min(12, u.codes.length)), 'aria-label': 'Cadeaucodes' }, tekst),
      h('div', { class: 'onder' }, opslaan, B.knop('Ik heb ze bewaard', function () { B.leeg(uitvak); uitvak.hidden = true; }))));
    uitvak.hidden = false;
  }

  function promoUit(r) {
    B.bevestig({
      titel: 'Promocode ' + r.code + ' uitzetten', uitleg: 'Daarna werkt de code voor niemand meer. Wat al is ingewisseld, blijft.',
      knop: 'Uitzetten', gevaar: true,
      doe: function (x) { return B.api('/api/beheer/codes/promo/uit', { code: r.code, reden: x }); },
      klaar: function () { return 'Promocode staat uit.'; }, daarna: laad
    });
  }
  function blokkeer(r, open) {
    B.bevestig({
      titel: 'Partij ' + r.partij + ' blokkeren', uitleg: open + ' ongebruikte codes werken daarna niet meer. Gebruikte codes blijven gelden.',
      knop: 'Blokkeren', gevaar: true,
      doe: function (x) { return B.api('/api/beheer/codes/blokkeer', { partij: r.partij, reden: x }); },
      klaar: function (u) { return u.geblokkeerd + ' codes geblokkeerd.'; }, daarna: laad
    });
  }

  function laad() {
    B.api('/api/beheer/codes').then(function (j) { promo.zet(j.promo); partijen.zet(j.partijen); }, function (e) { B.melding(e.fout, 'fout'); });
  }
})();
