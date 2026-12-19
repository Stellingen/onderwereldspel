'use strict';
// Beheerpaneel, de kern (M2-13, ontwerp 02 §8.10). Laadt als eerste; daarna laadt de server elk ander .js-bestand in
// public/beheer/ op naam. Zo'n bestand meldt een tab aan met OW.beheer.tab({id, naam, volgorde, toon(paneel, arg)}).
//
// Wat hier staat en wat de tabs gebruiken (OW.beheer):
//   h(tag, attrs, ...kinderen)  een element; attrs: class, tekst, on: {soort: fn}, en verder gewone attributen
//   api(pad, lijf?)             GET (zonder lijf) of POST met X-OW en JSON; gooit {status, code, fout}
//   bij(el, fn)                 drukken: pointerdown (hoofdknop) en Enter of spatie (e.code); reactie in dezelfde handler
//   tabel({kolommen, zoek, leeg, rijKlik, sleutel})  tabel met zoeken en sorteren → {el, zet(rijen)}
//   bevestig({titel, uitleg, knop, gevaar, velden, doe(reden) → uitkomst, klaar(uitkomst) → tekst})
//                               elke handeling die iets verandert: reden, eventueel de code, en een knop. In de pagina zelf.
//   melding(tekst, soort)       korte melding bovenaan
//   geld(cent), getal(n), tijd(ms), datum(ms), duur(ms), tierNaam(t), ga(tab, arg)
// Geen globals buiten OW. Geen dialogen van de browser (confirm, alert, prompt).

(function () {
  var OW = window.OW = window.OW || {};
  var B = OW.beheer = { tabs: [], ik: null, huidig: null };
  var NBSP = ' ', MIN = '−';

  // ---------------------------------------------------------------------------------------------- elementen
  function h(tag, a) {
    var el = document.createElement(tag);
    if (a) {
      for (var k in a) {
        var v = a[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'tekst') el.textContent = v;
        else if (k === 'on') { for (var s in v) el.addEventListener(s, v[s]); }
        else if (k === 'waarde') el.value = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (var i = 2; i < arguments.length; i++) voeg(el, arguments[i]);
    return el;
  }
  function voeg(el, x) {
    if (x == null || x === false) return;
    if (Array.isArray(x)) { x.forEach(function (y) { voeg(el, y); }); return; }
    el.appendChild(typeof x === 'object' ? x : document.createTextNode(String(x)));
  }
  function leeg(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  // drukken: direct bij pointerdown of de toets; een volgende click doet niets meer
  function bij(el, fn) {
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || el.disabled) return;
      e.preventDefault();
      fn(e);
    });
    el.addEventListener('keydown', function (e) {
      if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !el.disabled) { e.preventDefault(); fn(e); }
    });
    return el;
  }
  function knop(tekst, fn, soort) {
    return bij(h('button', { type: 'button', class: 'knop' + (soort ? ' knop-' + soort : '') }, tekst), fn);
  }
  // Enter in een invoerveld
  function opEnter(el, fn) {
    el.addEventListener('keydown', function (e) { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); fn(e); } });
    return el;
  }

  // ---------------------------------------------------------------------------------------------- getallen en tijd
  function groepen(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function geld(cent) {
    if (cent == null || !isFinite(cent)) return '';
    var neg = cent < 0, c = Math.abs(Math.round(cent));
    var e = Math.floor(c / 100), r = c % 100;
    return (neg ? MIN : '') + '€' + NBSP + groepen(e) + (r ? ',' + (r < 10 ? '0' : '') + r : '');
  }
  function getal(n) {
    if (n == null || !isFinite(n)) return '';
    return (n < 0 ? MIN : '') + groepen(Math.abs(Math.round(n)));
  }
  function procent(x, d) { return x == null || !isFinite(x) ? '' : x.toFixed(d == null ? 1 : d).replace('.', ',') + '%'; }
  var fmtTijd = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  var fmtDatum = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: '2-digit', month: '2-digit', year: 'numeric' });
  var fmtKlok = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' });
  function ms(x) { return x == null ? null : typeof x === 'number' ? x : new Date(x).getTime(); }
  function tijd(x) { var t = ms(x); return t == null || !isFinite(t) ? '' : fmtTijd.format(t).replace(',', ''); }
  function datum(x) { var t = ms(x); return t == null || !isFinite(t) ? '' : fmtDatum.format(t); }
  function klok(x) { var t = ms(x); return t == null || !isFinite(t) ? '' : fmtKlok.format(t); }
  function duur(m) {
    if (m == null || !isFinite(m)) return '';
    var s = Math.round(m / 1000);
    if (m < 1000) return m + ' ms';
    if (s < 60) return s + ' s';
    var min = Math.floor(s / 60);
    if (min < 60) return min + ' min';
    var u = Math.floor(min / 60);
    if (u < 48) return u + ' uur' + (min % 60 ? ' ' + (min % 60) + ' min' : '');
    return Math.floor(u / 24) + ' dagen';
  }
  function geleden(x) {
    var t = ms(x);
    if (t == null) return '';
    var d = Date.now() - t;
    if (d < 0) return 'over ' + duur(-d);
    if (d < 60e3) return 'net';
    return duur(d) + ' geleden';
  }
  var TIER = { gratis: 'Gratis', vip: 'VIP', hr: 'High roller', 0: 'Gratis', 1: 'VIP', 2: 'High roller' };
  function tierNaam(t) { return TIER[t] || String(t); }
  // datetime-local (Amsterdam is de klok van het paneel; de browser rekent met zijn eigen zone, die in beheer gelijk is)
  function uitLokaal(v) { if (!v) return null; var t = new Date(v).getTime(); return isFinite(t) ? t : null; }
  function naarLokaal(t) {
    var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function kortJson(o) {
    if (o == null) return '';
    if (typeof o !== 'object') return String(o);
    return Object.keys(o).map(function (k) {
      var v = o[k];
      return k + ' ' + (v && typeof v === 'object' ? JSON.stringify(v) : String(v));
    }).join(' · ');
  }

  // ---------------------------------------------------------------------------------------------- api
  function api(pad, lijf) {
    var o = { credentials: 'same-origin', headers: { 'X-OW': '1' } };
    if (lijf !== undefined) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(lijf); }
    return fetch(pad, o).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) {
          var f = { status: r.status, code: (j && j.code) || 'fout', fout: (j && j.fout) || 'Dat ging niet (' + r.status + ').', data: j };
          if (r.status === 401 && f.code === 'beheer_inloggen') { B.ik = null; toonInloggen(); }
          throw f;
        }
        return j;
      });
    });
  }
  B.bevestigd = function () { return !!(B.ik && B.ik.bevestigd_tot && ms(B.ik.bevestigd_tot) > Date.now() + 5000); };

  // ---------------------------------------------------------------------------------------------- tabel
  // kolommen: {k, kop, soort: 'tekst'|'getal'|'geld'|'tijd', waarde(r) → sorteerwaarde, toon(r) → node|tekst, klein}
  function tabel(o) {
    var kolommen = o.kolommen, rijen = [], sort = o.sort || null, richting = o.richting || (sort ? -1 : 1), filter = '';
    var MAX = o.max || 500;
    var el = h('div', { class: 'tabel' + (o.class ? ' ' + o.class : '') });
    var kop = h('div', { class: 'tabel-kop' });
    var zoek = o.zoek === false ? null : h('input', { type: 'search', class: 'zoek', placeholder: o.zoekTekst || 'Zoek in deze lijst', 'aria-label': o.zoekTekst || 'Zoek in deze lijst' });
    var teller = h('span', { class: 'teller' });
    if (o.titel) kop.appendChild(h('h3', { tekst: o.titel }));
    if (zoek) kop.appendChild(zoek);
    kop.appendChild(teller);
    if (o.extra) voeg(kop, o.extra);
    var tbl = h('table'), thead = h('thead'), tbody = h('tbody'), tr = h('tr');
    kolommen.forEach(function (k) {
      var th = h('th', { scope: 'col', class: (k.soort === 'geld' || k.soort === 'getal' ? 'r' : '') + (k.klein ? ' klein' : '') });
      if (k.sorteer === false) th.textContent = k.kop;
      else {
        var b = bij(h('button', { type: 'button', class: 'sorteer' }, k.kop), function () {
          if (sort === k.k) richting = -richting; else { sort = k.k; richting = k.soort === 'tekst' || !k.soort ? 1 : -1; }
          teken();
        });
        th.appendChild(b);
        k._th = th;
      }
      tr.appendChild(th);
    });
    thead.appendChild(tr); tbl.appendChild(thead); tbl.appendChild(tbody);
    var omhul = h('div', { class: 'tabel-omhul' }, tbl);
    var leegEl = h('p', { class: 'leeg', tekst: o.leeg || 'Niets gevonden.' });
    el.appendChild(kop); el.appendChild(omhul); el.appendChild(leegEl);
    if (zoek) zoek.addEventListener('input', function () { filter = zoek.value.trim().toLowerCase(); teken(); });

    function waarde(k, r) { return k.waarde ? k.waarde(r) : r[k.k]; }
    function tekstVan(r) {
      if (r._zoek == null) {
        r._zoek = kolommen.map(function (k) {
          var v = k.zoek ? k.zoek(r) : waarde(k, r);
          if (k.soort === 'tijd') v = tijd(v);
          return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
        }).join(' ').toLowerCase();
      }
      return r._zoek;
    }
    function teken() {
      var lijst = filter ? rijen.filter(function (r) { return tekstVan(r).indexOf(filter) >= 0; }) : rijen.slice();
      if (sort) {
        var k = kolommen.find(function (x) { return x.k === sort; });
        lijst.sort(function (a, b) {
          var x = waarde(k, a), y = waarde(k, b);
          if (k.soort === 'tijd') { x = ms(x); y = ms(y); }
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'nl')) * richting;
        });
      }
      kolommen.forEach(function (k) { if (k._th) k._th.setAttribute('aria-sort', sort === k.k ? (richting > 0 ? 'ascending' : 'descending') : 'none'); });
      leeg(tbody);
      var frag = document.createDocumentFragment();
      lijst.slice(0, MAX).forEach(function (r) {
        var rij = h('tr');
        if (o.rijKlas) { var kl = o.rijKlas(r); if (kl) rij.className = kl; }
        kolommen.forEach(function (k) {
          var v = k.toon ? k.toon(r) : waarde(k, r);
          if (!k.toon) {
            if (k.soort === 'geld') v = geld(v);
            else if (k.soort === 'getal') v = getal(v);
            else if (k.soort === 'tijd') v = tijd(v);
          }
          var td = h('td', { 'data-kop': k.kop, class: (k.soort === 'geld' || k.soort === 'getal' ? 'r' : '') + (k.klein ? ' klein' : '') + (k.class ? ' ' + k.class : '') });
          voeg(td, v);
          rij.appendChild(td);
        });
        if (o.rijKlik) {
          rij.classList.add('klikbaar');
          rij.tabIndex = 0;
          rij.addEventListener('pointerdown', function (e) { if (e.button === 0 && !e.target.closest('button, a, input, select')) o.rijKlik(r, rij); });
          rij.addEventListener('keydown', function (e) { if (e.code === 'Enter' && e.target === rij) o.rijKlik(r, rij); });
        }
        frag.appendChild(rij);
      });
      tbody.appendChild(frag);
      teller.textContent = lijst.length > MAX ? MAX + ' van ' + lijst.length : (filter ? lijst.length + ' van ' + rijen.length : rijen.length + (rijen.length === 1 ? ' regel' : ' regels'));
      leegEl.hidden = lijst.length > 0;
      omhul.hidden = lijst.length === 0;
    }
    teken();
    return { el: el, zet: function (r) { rijen = r || []; teken(); }, rijen: function () { return rijen; } };
  }

  // ---------------------------------------------------------------------------------------------- bevestigen in de pagina
  var laag = null;
  function sluitLaag() {
    if (!laag) return;
    var l = laag;
    laag = null;
    l.el.classList.remove('open');
    document.removeEventListener('keydown', l.esc);
    setTimeout(function () { if (l.el.parentNode) l.el.parentNode.removeChild(l.el); if (l.terug && l.terug.focus) l.terug.focus(); }, 160);
  }
  function bevestig(o) {
    sluitLaag();
    var terug = document.activeElement;
    var reden = h('textarea', { id: 'bev_reden', rows: '3', maxlength: '300', placeholder: 'Waarom? Dit komt in het logboek.' });
    var code = h('input', { id: 'bev_code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]{6}', placeholder: '123456' });
    var codeVeld = h('div', { class: 'veld' }, h('label', { for: 'bev_code', tekst: 'Code uit je app' }), code,
      h('small', { tekst: 'Eén keer per 15 minuten. Daarna gaat het zonder code.' }));
    var fout = h('p', { class: 'fout', role: 'alert' });
    var doeKnop = knop(o.knop || 'Bevestigen', verstuur, o.gevaar ? 'gevaar' : 'hoofd');
    var annuleer = knop('Annuleren', sluitLaag);
    var paneel = h('div', { class: 'laag-paneel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bev_titel' },
      h('h2', { id: 'bev_titel', tekst: o.titel }),
      o.uitleg ? h('p', { class: 'uitleg' }, o.uitleg) : null,
      o.velden || null,
      h('div', { class: 'veld' }, h('label', { for: 'bev_reden', tekst: 'Reden' }), reden),
      codeVeld, fout,
      h('div', { class: 'knoppen' }, annuleer, doeKnop));
    var achter = h('div', { class: 'laag-achter' });
    bij(achter, sluitLaag);
    var el = h('div', { class: 'laag' }, achter, paneel);
    codeVeld.hidden = B.bevestigd();
    document.body.appendChild(el);
    var esc = function (e) { if (e.code === 'Escape') sluitLaag(); };
    document.addEventListener('keydown', esc);
    laag = { el: el, esc: esc, terug: terug };
    opEnter(code, verstuur);
    requestAnimationFrame(function () { el.classList.add('open'); (o.focus || reden).focus(); });
    var bezig = false;
    function verstuur() {
      if (bezig) return;
      var r = reden.value.trim();
      fout.textContent = '';
      if (r.length < 3) { fout.textContent = 'Geef een reden van minstens 3 tekens.'; reden.focus(); return; }
      if (!codeVeld.hidden && !/^\d{6}$/.test(code.value.trim())) { fout.textContent = 'Vul de 6 cijfers uit je app in.'; code.focus(); return; }
      bezig = true;
      doeKnop.disabled = true; doeKnop.classList.add('bezig');
      var stap = codeVeld.hidden ? Promise.resolve() : api('/api/beheer/bevestig', { code: code.value.trim() }).then(function (j) {
        B.ik.bevestigd_tot = j.bevestigd_tot; tekenStatus();
      });
      stap.then(function () { return o.doe(r); }).then(function (uit) {
        sluitLaag();
        melding(o.klaar ? o.klaar(uit) : 'Gedaan.', 'goed');
        if (o.daarna) o.daarna(uit);
      }, function (e) {
        bezig = false;
        doeKnop.disabled = false; doeKnop.classList.remove('bezig');
        if (e && e.code === 'bevestig') { B.ik.bevestigd_tot = null; tekenStatus(); codeVeld.hidden = false; code.focus(); }
        if (e && e.code === 'code_fout') { code.value = ''; code.focus(); }
        fout.textContent = (e && e.fout) || 'Dat ging niet.';
      });
    }
  }

  // ---------------------------------------------------------------------------------------------- meldingen
  var meldTimer = null;
  function melding(tekst, soort) {
    var m = document.getElementById('melding');
    if (!m) return;
    m.textContent = tekst;
    m.className = 'melding zicht ' + (soort || '');
    clearTimeout(meldTimer);
    meldTimer = setTimeout(function () { m.classList.remove('zicht'); }, soort === 'fout' ? 7000 : 3500);
  }
  function foutIn(el) { return function (e) { leeg(el); el.appendChild(h('p', { class: 'fout', tekst: (e && e.fout) || 'Laden ging niet.' })); }; }

  // ---------------------------------------------------------------------------------------------- inloggen
  // Inloggen: naam, wachtwoord en code. Heeft het account nog geen app gekoppeld (beheerder geworden via OW_BEHEER), dan
  // geeft de server de sleutel (409 totp_koppelen) en volgt hier één scherm om de app te koppelen; de eerste code logt in.
  function toonInloggen() {
    var app = leeg(document.getElementById('app'));
    document.body.className = 'uit';
    document.body.removeAttribute('data-tab');
    var naam = h('input', { id: 'in_naam', autocomplete: 'username', required: true });
    var ww = h('input', { id: 'in_ww', type: 'password', autocomplete: 'current-password', required: true });
    var code = h('input', { id: 'in_code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6' });
    var fout = h('p', { class: 'fout', role: 'alert' });
    var ga = knop('Inloggen', stuur, 'hoofd');
    [naam, ww, code].forEach(function (x) { opEnter(x, stuur); });
    var kaart = h('div', { class: 'inlog-kaart' },
      h('p', { class: 'merk' }, 'Onderwereld', h('span', { tekst: 'Beheer' })),
      h('h1', { tekst: 'Inloggen als beheerder' }),
      h('div', { class: 'veld' }, h('label', { for: 'in_naam', tekst: 'Gebruikersnaam' }), naam),
      h('div', { class: 'veld' }, h('label', { for: 'in_ww', tekst: 'Wachtwoord' }), ww),
      h('div', { class: 'veld' }, h('label', { for: 'in_code', tekst: 'Code uit je app' }), code,
        h('small', { tekst: 'Eerste keer als beheerder? Laat de code leeg; je koppelt je app na het wachtwoord.' })),
      fout, ga);
    app.appendChild(h('main', { class: 'inlog' }, kaart));
    naam.focus();
    var bezig = false, koppel = null;
    function stuur() {
      if (bezig) return;
      fout.textContent = '';
      if (!naam.value || !ww.value) { fout.textContent = 'Vul je naam en wachtwoord in.'; return; }
      if (koppel && !/^\d{6}$/.test(code.value.trim())) { fout.textContent = 'Vul de 6 cijfers uit je app in.'; code.focus(); return; }
      bezig = true; ga.disabled = true;
      var lijf = { naam: naam.value.trim(), ww: ww.value, code: code.value.trim() };
      if (koppel) lijf.koppel = koppel;
      api('/api/beheer/inloggen', lijf).then(function () {
        ww.value = '';
        return start();
      }, function (e) {
        bezig = false; ga.disabled = false;
        if (e.code === 'totp_koppelen' && e.data && e.data.koppel) { koppelScherm(e.data); return; }
        fout.textContent = e.fout; code.value = ''; code.focus();
      });
    }
    function koppelScherm(d) {
      koppel = d.koppel;
      leeg(kaart);
      code.value = '';
      ga.textContent = 'Koppelen en inloggen';
      var sleutel = d.sleutel.replace(/(.{4})/g, '$1 ').trim();
      kaart.appendChild(h('p', { class: 'merk' }, 'Onderwereld', h('span', { tekst: 'Beheer' })));
      kaart.appendChild(h('h1', { tekst: 'Koppel je app' }));
      kaart.appendChild(h('p', { tekst: 'Je bent beheerder, maar er hangt nog geen authenticator-app aan je account. Dat doe je één keer.' }));
      kaart.appendChild(h('ol', null,
        h('li', { tekst: 'Open je authenticator-app (bijvoorbeeld Google Authenticator, Microsoft Authenticator of 1Password).' }),
        h('li', null, 'Kies "sleutel invoeren" en neem deze over, of ', h('a', { href: d.adres, tekst: 'open hem direct in je app' }), ' op deze telefoon.'),
        h('li', { tekst: 'Vul de code van 6 cijfers in die de app nu toont.' })));
      kaart.appendChild(h('p', { class: 'sleutel', 'aria-label': 'Sleutel voor je app', tekst: sleutel }));
      kaart.appendChild(h('div', { class: 'veld' }, h('label', { for: 'in_code', tekst: 'Code uit je app' }), code));
      kaart.appendChild(h('small', { class: 'zacht', tekst: 'Deze sleutel zie je maar één keer en hij werkt 15 minuten. Lukt het niet, log dan opnieuw in voor een nieuwe.' }));
      kaart.appendChild(fout);
      kaart.appendChild(ga);
      code.focus();
    }
  }

  // ---------------------------------------------------------------------------------------------- de schil
  var statusEl = null;
  function tekenStatus() {
    if (!statusEl) return;
    leeg(statusEl);
    if (B.bevestigd()) statusEl.appendChild(h('span', { class: 'stip goed', title: 'Handelingen gaan zonder code tot deze tijd' }, 'Code geldig tot ' + klok(B.ik.bevestigd_tot)));
    else statusEl.appendChild(h('span', { class: 'stip', title: 'Bij de volgende handeling vraagt het paneel je code' }, 'Code nodig bij een handeling'));
  }
  setInterval(function () { if (statusEl && B.ik && B.ik.bevestigd_tot && !B.bevestigd()) { B.ik.bevestigd_tot = null; tekenStatus(); } }, 15000);

  function schil() {
    var app = leeg(document.getElementById('app'));
    document.body.className = 'in';
    var nav = h('nav', { class: 'tabs', 'aria-label': 'Onderdelen' });
    B.tabs.sort(function (a, b) { return (a.volgorde || 50) - (b.volgorde || 50); });
    B.tabs.forEach(function (t) {
      t.knop = bij(h('a', { href: '#' + t.id, class: 'tab', role: 'tab', 'aria-selected': 'false' }, t.naam), function () { B.ga(t.id); });
      nav.appendChild(t.knop);
    });
    statusEl = h('div', { class: 'status' });
    tekenStatus();
    var uit = knop('Uitloggen', function () {
      api('/api/beheer/uitloggen', {}).then(function () { B.ik = null; toonInloggen(); }, function () { toonInloggen(); });
    }, 'stil');
    app.appendChild(h('header', { class: 'balk' },
      h('p', { class: 'merk' }, 'Onderwereld', h('span', { tekst: 'Beheer' })),
      nav,
      h('div', { class: 'wie' }, statusEl, h('span', { class: 'naam', tekst: B.ik.naam }), uit)));
    app.appendChild(h('div', { id: 'melding', class: 'melding', role: 'status' }));
    app.appendChild(h('main', { id: 'paneel', class: 'paneel', tabindex: '-1' }));
  }

  B.tab = function (t) { B.tabs.push(t); };
  B.ga = function (id, arg) {
    var hash = '#' + id + (arg != null ? '/' + arg : '');
    if (location.hash !== hash) history.pushState(null, '', hash);
    toon(id, arg);
  };
  function toon(id, arg) {
    var t = B.tabs.find(function (x) { return x.id === id; }) || B.tabs[0];
    if (!t || !B.ik) return;
    B.tabs.forEach(function (x) { if (x.knop) { x.knop.setAttribute('aria-selected', x === t ? 'true' : 'false'); x.knop.classList.toggle('actief', x === t); } });
    document.body.setAttribute('data-tab', t.id);
    var p = document.getElementById('paneel');
    if (B.huidig === t && t.opnieuw) { t.opnieuw(arg); return; }
    B.huidig = t;
    leeg(p);
    t.toon(p, arg);
  }
  function uitHash() {
    var m = /^#([a-z-]+)(?:\/(.+))?$/.exec(location.hash || '');
    return m ? { id: m[1], arg: m[2] ? decodeURIComponent(m[2]) : null } : { id: null, arg: null };
  }
  window.addEventListener('hashchange', function () { var x = uitHash(); toon(x.id, x.arg); });

  function start() {
    return api('/api/beheer/ik').then(function (ik) {
      B.ik = ik;
      B.huidig = null;
      schil();
      var x = uitHash();
      toon(x.id || (B.tabs[0] && B.tabs[0].id), x.arg);
    }, function (e) { if (e.status !== 401) foutIn(document.getElementById('app'))(e); });
  }

  Object.assign(B, {
    h: h, voeg: voeg, leeg: leeg, bij: bij, knop: knop, opEnter: opEnter, api: api, tabel: tabel, bevestig: bevestig,
    melding: melding, foutIn: foutIn, geld: geld, getal: getal, procent: procent, tijd: tijd, datum: datum, klok: klok,
    duur: duur, geleden: geleden, tierNaam: tierNaam, uitLokaal: uitLokaal, naarLokaal: naarLokaal, kortJson: kortJson,
    tekenStatus: tekenStatus, ms: ms
  });
  // badge: klein label met een kleur
  B.label = function (tekst, soort) { return h('span', { class: 'label' + (soort ? ' label-' + soort : '') }, tekst); };
  // tegel met een getal; soort kleurt hem alleen als het getal niet 0 is
  B.tegel = function (naam, n, soort) {
    if (n && typeof n === 'object') n = Object.keys(n).length;
    return h('div', { class: 'tegel' + (soort && n ? ' ' + soort : '') }, h('span', { tekst: naam }), h('b', { tekst: typeof n === 'number' ? getal(n) : n }));
  };
  // een veld met label
  B.veld = function (id, label, invoer, hulp) {
    invoer.id = id;
    return h('div', { class: 'veld' }, h('label', { for: id, tekst: label }), invoer, hulp ? h('small', { tekst: hulp }) : null);
  };
  B.kaart = function (titel) {
    var k = h('section', { class: 'kaart' }, titel ? h('h3', { tekst: titel }) : null);
    for (var i = 1; i < arguments.length; i++) voeg(k, arguments[i]);
    return k;
  };
  // definitielijst: [[term, waarde], ...]
  B.lijst = function (paren) {
    var dl = h('dl', { class: 'paren' });
    paren.forEach(function (p) { if (p) { dl.appendChild(h('dt', { tekst: p[0] })); dl.appendChild(h('dd', null, p[1] == null || p[1] === '' ? h('span', { class: 'zacht', tekst: 'geen' }) : p[1])); } });
    return dl;
  };

  document.addEventListener('DOMContentLoaded', start);
})();
