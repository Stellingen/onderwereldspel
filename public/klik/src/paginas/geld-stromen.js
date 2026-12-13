/* paginas/geld-stromen.js (M2-17, ontwerp 03 §4.5, 01 §14.3): Geld › Bank › Alle geldstromen op /game/geld/stromen.
 *
 * Alles wat vanzelf binnenkomt en vanzelf afgaat, met wanneer het volgende moment is. Bovenaan het sfeerbeeld (de haven)
 * met drie getallen: wat er per dag binnenkomt, wat er per dag afgaat en je vermogen. Daaronder chips per soort (Alles,
 * Zaken, Panden, Bank, Witwassen, Vaste lasten) en twee lijsten, "Komt binnen" en "Gaat eraf", gesorteerd op het eerste
 * moment. Aftellers zijn [data-tot] van kern/klok.js; de kas van zaken en panden loopt per tik mee (OW.bezitReken.klok).
 *
 * Bronnen (alleen lezen): GET /api/bezit (zaken, panden, woning, auto's, belasting), GET /api/bank (spaarrente,
 * deposito's, leningen) en GET /api/witwas (lopende rondes). Gedeelde hulp staat in paginas/geld-bezit.js.
 *
 * Onderaan "Wat er gebeurde" (01 §14.3): wat er per munt bij kwam en af ging vandaag, in 7, 30 of 90 dagen (de samenvatting
 * van GET /api/grootboek) en de boekingen zelf, nieuwste eerst, per 50 met "Toon oudere boekingen" (cursor `volgende`).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.stromen) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'gewoon' });
  const bron = () => OW.geldbron;
  const DATA = n => (OW.data && OW.data[n]) || null;
  const BRONHEFFING = 0.2;           // 01 §9.10; alleen voor een oudere server zonder spaar.renteMorgen
  const ZAAK_ICO = { fietsenmaker: 'fiets', snackbar: 'pizzadoos', wasserette: 'witwassen', belwinkel: 'telefoon', autowas: 'auto', cafe: 'beker',
    kleding: 'hanger', nachtclub: 'kaarten', garage: 'gereedschap', bouw: 'hamer', transport: 'pakket', hotel: 'bed', jachthaven: 'boot',
    overslag: 'koffer', casino: 'fiche', rederij: 'boot' };

  // ---------------------------------------------------------------- de stromen uit de drie overzichten
  // { id, soort, richting: 'in'|'uit', ico, titel, sub, bedrag, perDag, tot (ms) | loopt, kas: {k0, n} }
  function stromen(t) {
    const b = bron().data('bezit'), k = bron().data('bank'), ww = bron().data('witwas');
    const uit = [];
    if (b) {
      const wissel = b.belasting.dagWissel;
      for (const z of b.zaken.lijst.filter(x => x.van)) {
        uit.push({ id: 'z:' + z.id, soort: 'zaken', richting: 'in', ico: ZAAK_ICO[z.id] || 'zaak', titel: t.zaak(z.naam),
          sub: z.bouwt ? t.zaakBouwt : null, kas: { k0: z.kas, n: z.netto }, bedrag: z.netto, perDag: z.netto, loopt: true });
      }
      for (const p of b.panden.van) {
        const s = b.panden.soorten.find(x => x.id === p.pand) || { naam: p.pand };
        uit.push({ id: 'p:' + p.id, soort: 'panden', richting: 'in', ico: 'pand', titel: t.pand(s.naam), kas: { k0: p.kas, n: p.netto },
          bedrag: p.netto, perDag: p.netto, loopt: true });
      }
      const wn = b.woning.nu;
      const ws = b.woning.soorten.find(x => x.id === wn.id);
      if (ws && wn.wijze === 'huur') {
        uit.push({ id: 'huur', soort: 'lasten', richting: 'uit', ico: 'deur', titel: t.huur(ws.naam), bedrag: ws.huur, perDag: ws.huur, tot: wissel, elkeDag: true });
      } else if (ws && wn.wijze === 'koop' && DATA('woningen')) {
        const l = DATA('woningen').lasten(DATA('woningen').woning(ws.id) || ws);
        if (l > 0) uit.push({ id: 'lasten', soort: 'lasten', richting: 'uit', ico: 'deur', titel: t.lasten(ws.naam), bedrag: l, perDag: l, tot: wissel, elkeDag: true });
      }
      if (b.autos.van.length && DATA('autos')) {
        const st = b.autos.van.reduce((s, a) => s + DATA('autos').stalling(a.waarde), 0);
        if (st > 0) uit.push({ id: 'stalling', soort: 'lasten', richting: 'uit', ico: 'auto', titel: t.stalling(b.autos.van.length), bedrag: st, perDag: st, tot: wissel, elkeDag: true });
      }
      if (b.belasting.morgen > 0) {
        uit.push({ id: 'belasting', soort: 'lasten', richting: 'uit', ico: 'bank', titel: t.belasting,
          sub: t.belastingSub(OW.geld.tekst(b.belasting.vermogen, { soort: 'bezit', ruimte: 'krap' }), OW.geld.tekst(b.belasting.vrijstelling, { soort: 'bezit', ruimte: 'krap' })),
          bedrag: b.belasting.morgen, perDag: b.belasting.morgen, tot: wissel, elkeDag: true });
      }
    }
    if (k) {
      if (k.spaar && k.spaar.laagste > 0) {
        // dezelfde netto rente als op de Bank-pagina: die van de server
        const r = typeof k.spaar.renteMorgen === 'number' ? k.spaar.renteMorgen : Math.floor(Math.min(k.spaar.laagste, k.spaar.plafond) * k.spaar.rentePerDag * (1 - BRONHEFFING));
        if (r > 0) uit.push({ id: 'spaar', soort: 'bank', richting: 'in', ico: 'rente', titel: t.spaar, sub: t.spaarSub(euro(k.spaar.laagste, 'bezit')),
          bedrag: r, perDag: r, tot: k.spaar.volgendeRente, elkeDag: true, ongeveer: true });
      }
      for (const d of (k.deposito && k.deposito.lopend) || []) {
        uit.push({ id: 'd:' + d.id, soort: 'bank', richting: 'in', ico: 'deposito', titel: t.deposito(d.dagen),
          sub: t.depositoSub(euro(d.bedrag, 'bezit'), euro(d.uitkering, 'bezit')), bedrag: d.uitkering, perDag: Math.floor(d.uitkering / Math.max(1, d.dagen)), tot: d.eind });
      }
      for (const l of k.leningen || []) {
        if (!(l.open > 0)) continue;
        const r = Math.ceil(l.open * l.rentePerDag);
        uit.push({ id: 'l:' + l.id, soort: 'bank', richting: 'uit', ico: l.soort === 'woeker' ? 'let-op' : 'bank', titel: t.lening(l.soort),
          sub: t.leningSub(euro(l.open, 'kosten')), aflossen: l.eind, bedrag: r, perDag: r, loopt: true });
      }
    }
    if (ww) {
      for (const r of ww.rondes.filter(x => x.status === 'loopt')) {
        const rt = ww.routes.find(x => x.id === r.route);
        uit.push({ id: 'w:' + r.id, soort: 'witwas', richting: 'in', ico: 'witwassen', titel: t.witwas(rt ? rt.naam : r.route),
          sub: t.witwasSub(euro(r.bedrag, 'bezit')), bedrag: r.verwacht, perDag: 0, tot: r.klaar, naar: '/game/geld/witwassen' });
      }
    }
    // eerst wat het eerst komt; wat steeds oploopt bovenaan
    uit.sort((a, b) => (a.loopt ? 0 : a.tot || 9e15) - (b.loopt ? 0 : b.tot || 9e15) || b.bedrag - a.bedrag);
    return uit;
  }

  // ---------------------------------------------------------------- stukken
  function kopHtml(t) {
    const s = stromen(t);
    const b = bron().data('bezit');
    const binnen = s.filter(x => x.richting === 'in').reduce((a, x) => a + x.perDag, 0);
    const eraf = s.filter(x => x.richting === 'uit').reduce((a, x) => a + x.perDag, 0);
    const verm = b ? b.belasting.vermogen : (+(w.T.tegoed || {}).bank || 0) + (+(w.T.tegoed || {}).zwart || 0);
    return h`<div class="stat"><span class="stat__label">${t.binnenPerDag}</span><span class="stat__getal getal st-in">${OW.geld.tekst(binnen, { teken: true, soort: 'bezit', ruimte: 'krap' })}</span></div>
      <div class="stat"><span class="stat__label">${t.uitPerDag}</span><span class="stat__getal getal st-uit">${OW.geld.tekst(-eraf, { soort: 'kosten', ruimte: 'krap' })}</span></div>
      <div class="stat"><span class="stat__label">${t.vermogen}</span><span class="stat__getal getal">${OW.geld.tekst(verm, { soort: 'bezit', ruimte: 'krap' })}</span></div>`;
  }

  function wanneer(t, x) {
    if (x.kas) {
      const d = bron().data('bezit');
      const kas = OW.bezitReken.kasNu(x.kas.k0, x.kas.n, d);
      return h`<span class="st-wanneer">${ico('zak', 'ico ico--s')}<span data-kas="s:${x.id}" data-k0="${x.kas.k0}" data-n="${x.kas.n}">${euro(kas, 'bezit')}</span> ${t.inKas}</span>`;
    }
    if (x.aflossen) return h`<span class="st-wanneer">${ico('klok', 'ico ico--s')}${OW.tot(x.aflossen)}</span>`;
    if (x.loopt) return h`<span class="st-wanneer">${t.loopt}</span>`;
    if (x.tot && x.tot <= OW.nu()) return h`<span class="st-wanneer kleur-geld">${t.nu}</span>`;
    if (x.tot) return h`<span class="st-wanneer">${ico('klok', 'ico ico--s')}${x.elkeDag ? h`${t.om(OW.tijd.klok(x.tot))}, ${t.over} ` : h`${t.over} `}${OW.tot(x.tot)}</span>`;
    return '';
  }

  function rij(t, x) {
    const teken = x.richting === 'in' ? OW.geld.tekst(x.bedrag, { teken: true, soort: 'bezit' }) : OW.geld.tekst(-x.bedrag, { soort: 'kosten' });
    const binnen = h`<span class="rij__icoon rij__icoon--${x.richting === 'in' ? 'geld' : 'gezocht'}">${ico(x.ico)}</span>
      <span class="rij__tekst"><span class="rij__titel">${x.titel}</span>
        ${x.sub ? h`<span class="rij__sub">${x.sub}${x.aflossen ? ' ' : ''}</span>` : ''}
        ${wanneer(t, x)}</span>
      <span class="rij__meta"><b class="getal ${x.richting === 'in' ? 'kleur-geld' : 'kleur-gezocht'}">${x.ongeveer ? t.ongeveer(teken) : teken}</b>
        <span class="kleur-2">${x.elkeDag || x.loopt ? t.perDagKort : t.eenmalig}</span></span>`;
    const naar = x.naar || (x.soort === 'zaken' || x.soort === 'panden' || x.soort === 'lasten' && x.id !== 'belasting' ? (x.id === 'stalling' ? '/game/straat/autos' : '/game/geld/bezit') : x.soort === 'bank' ? '/game/geld/bank' : null);
    return naar ? h`<li><a class="rij st-rij" href="${naar}" data-nav>${binnen}</a></li>` : h`<li><div class="rij st-rij">${binnen}</div></li>`;
  }

  function lijstenHtml(t, filter) {
    const alle = stromen(t);
    const s = filter === 'alles' ? alle : alle.filter(x => x.soort === filter);
    const binnen = s.filter(x => x.richting === 'in'), eraf = s.filter(x => x.richting === 'uit');
    const leegIn = filter === 'alles'
      ? h`<div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('munt')}</span><h3>${t.geenBinnen}</h3><p>${t.geenBinnenZin}</p>
          <a class="knop" href="/game/geld/bezit" data-nav>${t.naarBezit}</a></div>`
      : h`<p class="kleur-2 st-leeg">${t.geenFilter}</p>`;
    return h`<section class="bz-sectie" aria-labelledby="st-in-t">
        <div class="sectie__kop"><h2 id="st-in-t">${t.binnen}</h2></div>
        ${binnen.length ? h`<ul class="lijst" role="list">${binnen.map(x => rij(t, x))}</ul>` : leegIn}
      </section>
      <section class="bz-sectie" aria-labelledby="st-uit-t">
        <div class="sectie__kop"><h2 id="st-uit-t">${t.uit}</h2></div>
        ${eraf.length ? h`<ul class="lijst" role="list">${eraf.map(x => rij(t, x))}</ul>` : h`<p class="kleur-2 st-leeg">${filter === 'alles' ? t.geenUit : t.geenFilter}</p>`}
      </section>`;
  }

  function filtersHtml(t, filter) {
    const alle = stromen(t);
    if (!alle.length) return '';
    return h`<div class="chips st-filters" role="group" aria-label="${t.titel}">${Object.keys(t.filters).map(f => {
      const n = f === 'alles' ? alle.length : alle.filter(x => x.soort === f).length;
      return h`<button type="button" class="chip st-filter" data-actie="stromen-filter" data-arg="${f}" aria-pressed="${f === filter}">${t.filters[f]}<small>${n}</small></button>`;
    })}</div>`;
  }

  // ---------------------------------------------------------------- wat er gebeurde (grootboek)
  const boek = { regels: [], volgende: null, samen: null, fout: null, bezig: null, periode: 'vandaag', versie: 0 };
  function haalBoek(meer) {
    if (boek.bezig) return boek.bezig;
    const url = '/api/grootboek' + (meer && boek.volgende ? '?na=' + encodeURIComponent(boek.volgende) : '');
    boek.bezig = OW.api.get(url).then(a => {
      const nieuw = (a && a.regels) || [];
      boek.regels = meer ? boek.regels.concat(nieuw) : nieuw;
      boek.volgende = (a && a.volgende) || null;
      if (!meer) boek.samen = (a && a.samenvatting) || null;
      boek.fout = null;
    }, e => { boek.fout = e; }).finally(() => { boek.bezig = null; boek.versie++; OW.na(false); });
    return boek.bezig;
  }
  const DATUM = (() => { try { return new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }); } catch (e) { return null; } })();
  const dagVan = x => (DATUM ? DATUM.format(x) : new Date(x).toDateString());
  const MUNTEN = ['bank', 'zwart', 'kluis'];

  function boekHtml(t) {
    const kop = h`<div class="sectie__kop"><h2 id="st-boek-t">${t.boekTitel}</h2></div><p class="bz-zin kleur-2">${t.boekZin}</p>`;
    if (!boek.samen && !boek.regels.length) {
      if (boek.fout) return h`${kop}<div class="foutvak">${ico('info')}<div class="stapel stapel--klein"><p>${t.boekFout} ${boek.fout.fout || ''}</p><button type="button" class="knop knop--klein" data-actie="stromen-boek">${t.opnieuw}</button></div></div>`;
      return h`${kop}<div class="geld-laden" aria-busy="true"><span class="vh">${t.laden}</span><span class="skelet geld-laden__balk"></span><span class="skelet geld-laden__balk"></span></div>`;
    }
    const sm = boek.samen && boek.samen[boek.periode];
    const samen = sm ? h`<div class="schakel st-periode" role="group" aria-label="${t.boekPeriodeLabel}">${Object.keys(t.boekPeriode).map(k => h`<button type="button" data-actie="stromen-periode" data-arg="${k}" aria-pressed="${String(boek.periode === k)}">${t.boekPeriode[k]}</button>`)}</div>
      <div class="tabel-wrap"><table class="tabel st-samen"><caption class="vh">${t.boekTitel}: ${t.boekPeriode[boek.periode]}</caption>
        <thead><tr><th scope="col"></th><th scope="col" class="r">${t.boekIn}</th><th scope="col" class="r">${t.boekUit}</th></tr></thead>
        <tbody>${MUNTEN.map(m => { const x = sm.munten[m] || { in: 0, uit: 0 }; return h`<tr><th scope="row">${t.boekMunt[m]}</th>
          <td class="r ${x.in ? 'kleur-geld' : 'kleur-2'}">${x.in ? OW.geld.tekst(x.in, { teken: true, soort: 'bezit' }) : OW.geld.tekst(0, { soort: 'bezit' })}</td><td class="r ${x.uit ? 'kleur-gezocht' : 'kleur-2'}">${x.uit ? OW.geld.tekst(-x.uit, { soort: 'kosten' }) : OW.geld.tekst(0, { soort: 'bezit' })}</td></tr>`; })}</tbody></table></div>` : '';
    const regels = boek.regels.filter(r => r.munt !== 'xp');
    let dag = '';
    const items = [];
    for (const r of regels) {
      const d = dagVan(r.t);
      if (d !== dag) { dag = d; items.push(h`<li class="st-dag">${d}</li>`); }
      const plus = r.bedrag > 0;
      items.push(h`<li class="st-boeking"><span class="st-boeking__tijd">${OW.tijd.klok(r.t)}</span>
        <span class="st-boeking__wat">${r.soort === 'belasting' && r.detail && r.detail.soort === 'overdracht' ? t.boekOverdracht : t.boekSoort[r.soort] || t.boekOverig}<span class="chip st-boeking__munt st-boeking__munt--${r.munt}">${t.boekMunt[r.munt] || r.munt}</span></span>
        <span class="st-boeking__bedrag"><b class="getal ${plus ? 'kleur-geld' : 'kleur-gezocht'}">${Math.abs(r.bedrag) < 100 ? OW.geld.tekst(r.bedrag, { teken: true, centen: true }) : plus ? OW.geld.tekst(r.bedrag, { teken: true, soort: 'bezit' }) : OW.geld.tekst(r.bedrag, { soort: 'kosten' })}</b>
          <small class="kleur-2">${t.boekSaldo(OW.geld.tekst(r.saldo, { soort: 'bezit' }))}</small></span></li>`);
    }
    return h`${kop}${samen}
      ${items.length ? h`<ul class="st-boekingen" role="list">${items}</ul>` : h`<p class="kleur-2 st-leeg">${t.boekLeeg}</p>`}
      ${boek.volgende ? h`<button type="button" class="knop knop--stil knop--breed" data-actie="stromen-boek-meer">${t.boekMeer}</button>` : ''}`;
  }

  // ---------------------------------------------------------------- de pagina
  let filter = 'alles';
  OW.pagina('geld-stromen', {
    pad: '/game/geld/stromen', titel: 'Alle geldstromen',
    bouw(root, p) {
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="stromen geldpagina">
          <section class="geldbeeld geldbeeld--haven" aria-labelledby="st-t">
            <canvas class="geldbeeld__doek" width="1200" height="320" aria-hidden="true" data-eigen></canvas>
            <canvas class="geldbeeld__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
            <span data-vak="st-beeld" hidden></span>
            <div class="geldbeeld__tekst"><a class="terug" href="/game/geld/bank" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a>
              <h1 id="st-t" tabindex="-1">${t.titel}</h1><p>${t.zin}</p>
              <div class="geldbeeld__stats st-stats" data-vak="st-kop"></div></div>
          </section>
          <div data-vak="st-filters"></div>
          <div class="st-lijsten" data-vak="st-lijsten"></div>
          <section class="bz-sectie st-boek" aria-labelledby="st-boek-t" data-vak="st-boek"></section>
        </div>`;
      });
      p.vak('st-beeld', () => document.documentElement.getAttribute('data-dagdeel') || '', () => {
        OW.geldbeeld.teken(root.querySelector('.geldbeeld__doek'), 'haven');
        OW.geldbeeld.persoon(root);
        return '';
      });
      const S = () => ['bezit', 'bank', 'witwas'].map(x => bron().sleutel(x)).join('|');
      const klaar = () => ['bezit', 'bank', 'witwas'].every(x => bron().data(x));
      const laden = t => OW.geldLaden(t, ['bezit', 'bank', 'witwas'].find(x => bron().fout(x) && !bron().data(x)) || 'bezit');
      const voorbij = () => { const t = TX(), nu = OW.nu(); return t && klaar() ? stromen(t).filter(x => x.tot && x.tot <= nu).length : 0; };
      p.vak('st-kop', () => [S(), JSON.stringify(w.T.tegoed || {})], () => { const t = TX(); return t && klaar() ? kopHtml(t) : ''; });
      p.vak('st-filters', () => [S(), filter], () => { const t = TX(); return t && klaar() ? filtersHtml(t, filter) : ''; });
      p.vak('st-lijsten', () => [S(), filter, voorbij()], () => {
        const t = TX();
        if (!t) return '';
        if (!klaar()) return laden(t);
        return lijstenHtml(t, filter);
      });
      // elke geldbeweging hierboven (rente, kas, een witwasronde) is ook een boeking: na een nieuw overzicht opnieuw
      p.vak('st-boek', () => [boek.versie, boek.periode, !!TX()], () => { const t = TX(); return t ? boekHtml(t) : ''; });
      OW.bezitReken.klok('geld-stromen');
      for (const x of ['bezit', 'bank', 'witwas']) bron().haal(x).catch(() => {});
      boek.periode = 'vandaag';
      haalBoek(false);
    }
  });

  OW.actie('stromen-periode', arg => {
    if (!(TX() && TX().boekPeriode[arg])) return;
    boek.periode = String(arg); boek.versie++;
    // de gekozen knop meteen in dezelfde handler, niet pas bij het volgende frame
    for (const b of document.querySelectorAll('[data-actie="stromen-periode"]')) b.setAttribute('aria-pressed', String(b.getAttribute('data-arg') === boek.periode));
  });
  OW.actie('stromen-boek', () => haalBoek(false));
  OW.actie('stromen-boek-meer', () => haalBoek(true));
  OW.actie('stromen-filter', arg => {
    const t = TX();
    if (t && t.filters[arg]) filter = String(arg);
  });
})(globalThis);
