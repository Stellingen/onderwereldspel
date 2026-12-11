/* casino/stats.js (M4-06, ontwerp 07 v2 §3.5 en §7): statistieken en geschiedenis van het casino.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Staat in de bundel `klik` (na grenzen.js, die C.pag geeft). Pagina /game/casino/stats:
 *   - bovenaan één getal: je netto uitslag (Vandaag · 7 dagen · 30 dagen · Alles), rood als het negatief is en zonder
 *     feestkleur als het positief is; daaronder ingezet, terug, rondes en speeltijd, wat je bij deze inzetten gemiddeld
 *     verliest naast wat jij verloor, en wat je kreeg zonder inzet (telt niet mee);
 *   - netto per dag als staafjes met een zichtbare nullijn;
 *   - per spel: rondes, ingezet, terug, netto, jouw terugbetaling naast de echte, hoe vaak je meer dan je inzet terugkreeg
 *     en je grootste winst;
 *   - geschiedenis: de laatste rondes, per spel te filteren, met de uitslag terug te kijken, "Controleer" (Eerlijk spel)
 *     en downloaden als CSV.
 * Bron: GET /api/casino/stats als de server die heeft (per dag en per spel over altijd), anders uit de geschiedenis
 * (GET /api/casino/geschiedenis, 50 per pagina; de server bewaart rondes 30 dagen en daarna de laatste 50 per spel).
 * Vandaag komt altijd uit /api/casino/speler (de dagtabel van de server). Geen "raak %", geen aansporing.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'gewoon' }, o || {}));
  const DAG = 86400000, GAT = 5 * 60000;
  const MAX_PAGINAS = 20;
  const PERIODES = [['vandaag', 'Vandaag'], ['7', '7 dagen'], ['30', '30 dagen'], ['alles', 'Alles']];
  const nu = () => (OW.nu ? OW.nu() : Date.now());

  const st = { rondes: null, compleet: true, server: null, fout: null, periode: 'vandaag', filter: '', toon: 20, open: null, details: {} };
  try { st.periode = w.sessionStorage.getItem('ow_casino_periode') || 'vandaag'; } catch (e) { st.periode = 'vandaag'; }

  const info = id => (C.data && C.data.SPELLEN.find(s => s.id === id)) || { id, naam: id, rtp: 0 };
  const procent = x => (Math.round(x * 1000) / 10).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + '%';
  const minuten = m => (C.pag ? C.pag.minuten(m) : m + ' min');

  // ---------------------------------------------------------------- gegevens
  async function haalAlles() {
    st.fout = null;
    try { st.server = await C.haal('/api/casino/stats'); } catch (e) { st.server = null; }
    const rondes = [];
    let voor = null;
    st.compleet = true;
    try {
      for (let i = 0; i < MAX_PAGINAS; i++) {
        const l = await C.haal('/api/casino/geschiedenis' + (voor != null ? '?voor=' + voor : ''));
        rondes.push(...l);
        if (l.length < 50) break;
        voor = l[l.length - 1].t;
        if (i === MAX_PAGINAS - 1) st.compleet = false;
      }
      st.rondes = rondes;
    } catch (e) { st.fout = e.message; st.rondes = st.rondes || []; }
    OW.na(false);
  }

  function vanaf(periode) {
    const b = OW.tijd.dagBegin(nu());
    if (periode === 'vandaag') return b;
    if (periode === '7') return b - 6 * DAG;
    if (periode === '30') return b - 29 * DAG;
    return -Infinity;
  }

  // alles wat we tonen voor een periode, uit de rondes (en voor vandaag de dagtabel van de server)
  function reken(periode) {
    const van = vanaf(periode);
    const lijst = (st.rondes || []).filter(r => r.t >= van && r.status === 'klaar' && r.soort !== 'toernooi');
    const spel = lijst.filter(r => r.soort !== 'gratis');
    const s = { ingezet: 0, terug: 0, rondes: spel.length, verwacht: 0, gratis: 0, speeltijd_s: 0, perSpel: new Map(), perDag: new Map() };
    for (const r of lijst) if (r.soort === 'gratis') s.gratis += r.uit || 0;
    const tijden = [];
    for (const r of spel) {
      const uit = r.uit || 0;
      s.ingezet += r.inzet; s.terug += uit;
      const i = info(r.spel);
      s.verwacht += r.inzet * (10000 - (i.rtp || 10000)) / 10000;
      let p = s.perSpel.get(r.spel);
      if (!p) { p = { spel: r.spel, rondes: 0, ingezet: 0, terug: 0, meer: 0, grootste: 0 }; s.perSpel.set(r.spel, p); }
      p.rondes++; p.ingezet += r.inzet; p.terug += uit;
      if (uit > r.inzet) { p.meer++; p.grootste = Math.max(p.grootste, uit - r.inzet); }
      const d = OW.tijd.dag(r.t);
      s.perDag.set(d, (s.perDag.get(d) || 0) + uit - r.inzet);
      tijden.push(r.t);
    }
    // speeltijd zoals de server hem telt: de tijd tussen twee starts, als die korter is dan 5 minuten
    tijden.sort((a, b) => a - b);
    for (let i = 1; i < tijden.length; i++) { const g = tijden[i] - tijden[i - 1]; if (g <= GAT) s.speeltijd_s += g / 1000; }
    s.netto = s.terug - s.ingezet;
    s.verwacht = Math.round(s.verwacht);
    // vandaag: de dagtabel van de server is leidend voor de totalen
    const v = C.speler && C.speler.vandaag;
    if (periode === 'vandaag' && v) {
      s.ingezet = v.ingezet; s.terug = v.terug; s.netto = v.netto; s.rondes = v.rondes; s.speeltijd_s = v.speeltijd_s;
      if (typeof v.verwacht_verlies === 'number') s.verwacht = v.verwacht_verlies;
    }
    // de server heeft het volle overzicht (per dag, per spel): dan dat
    const S = st.server;
    if (S && periode !== 'vandaag' && Array.isArray(S.dagen)) {
      const dagen = S.dagen.filter(d => periode === 'alles' || d.dag >= OW.tijd.dag(van));
      const som = k => dagen.reduce((a, d) => a + (d[k] || 0), 0);
      s.ingezet = som('ingezet'); s.terug = som('terug'); s.netto = s.terug - s.ingezet; s.rondes = som('rondes');
      s.speeltijd_s = som('speeltijd_s'); s.verwacht = som('verwacht_verlies'); s.gratis = som('gratis_uit');
      s.perDag = new Map(dagen.map(d => [d.dag, (d.terug || 0) - (d.ingezet || 0)]));
      if (periode === 'alles' && Array.isArray(S.spellen)) s.perSpel = new Map(S.spellen.map(p => [p.spel, p]));
    }
    return s;
  }

  // ---------------------------------------------------------------- beeld
  function staafjesHtml(s, periode) {
    const n = periode === '7' ? 7 : 30;
    const eind = OW.tijd.dagBegin(nu());
    const dagen = [];
    for (let i = n - 1; i >= 0; i--) { const d = OW.tijd.dag(eind - i * DAG + 3600000); dagen.push([d, s.perDag.get(d) || 0]); }
    const max = Math.max(1, ...dagen.map(d => Math.abs(d[1])));
    const W = 320, H = 120, M = H / 2, b = W / n;
    const verlies = dagen.filter(d => d[1] < 0).length, plus = dagen.filter(d => d[1] > 0).length;
    const label = `Netto per dag over ${n} dagen: ${verlies} ${verlies === 1 ? 'dag' : 'dagen'} verlies, ${plus} ${plus === 1 ? 'dag' : 'dagen'} meer terug dan ingezet.`;
    return h`<figure class="st-dagen"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${label}">
      ${dagen.map(([d, v], i) => {
        const hgt = Math.max(v ? 2 : 0, Math.round(Math.abs(v) / max * (M - 6)));
        return OW.ruw(`<rect x="${(i * b + b * 0.18).toFixed(1)}" y="${v < 0 ? M : M - hgt}" width="${(b * 0.64).toFixed(1)}" height="${hgt}" rx="1.5" class="${v < 0 ? 'st-min' : 'st-plus'}"><title>${d}: ${OW.esc(geld(v, { teken: true }))}</title></rect>`);
      })}
      <line x1="0" x2="${W}" y1="${M}" y2="${M}" class="st-nul"/></svg>
      <figcaption><span>${n} dagen geleden</span><span>0-lijn</span><span>vandaag</span></figcaption></figure>`;
  }

  function perSpelHtml(s) {
    const lijst = Array.from(s.perSpel.values()).sort((a, b) => b.rondes - a.rondes);
    if (!lijst.length) return h`<p class="kleur-2">In deze periode heb je geen rondes gespeeld.</p>`;
    return h`<ul class="st-spellen" role="list">${lijst.map(p => {
      const i = info(p.spel), netto = p.terug - p.ingezet;
      return h`<li class="st-spel">
        <div class="st-spel__kop">${C.covers ? h`<img src="${C.covers.url(p.spel, 'mini')}" alt="" width="44" height="44">` : ''}
          <h3>${i.naam}</h3><b class="st-spel__netto ${netto < 0 ? 'is-min' : ''}">${geld(netto, { teken: true })}</b></div>
        <dl class="st-feiten">
          <div><dt>Rondes</dt><dd>${p.rondes.toLocaleString('nl-NL')}</dd></div>
          <div><dt>Ingezet</dt><dd>${geld(p.ingezet)}</dd></div>
          <div><dt>Terug</dt><dd>${geld(p.terug)}</dd></div>
          <div><dt>Jouw terugbetaling</dt><dd>${p.ingezet ? procent(p.terug / p.ingezet) : '–'} <span class="kleur-3">(echt ${procent(i.rtp / 10000)})</span></dd></div>
          <div><dt>Meer dan je inzet terug</dt><dd>${procent(p.meer / Math.max(1, p.rondes))} van je rondes</dd></div>
          <div><dt>Grootste winst</dt><dd>${p.grootste ? geld(p.grootste) : 'nog geen'}</dd></div>
        </dl></li>`;
    })}</ul>`;
  }

  const VP = { royal: 'Royal flush', straatKleur: 'Straat in kleur', carre: 'Carré', fullHouse: 'Full house', kleur: 'Kleur', straat: 'Straat',
    drieGelijk: 'Drie gelijk', tweePaar: 'Twee paar', boerenOfBeter: 'Paar boeren of hoger' };
  // de uitslag van één ronde in een zin, uit het zicht van de motor
  function uitslagZin(r, z) {
    if (!z) return '';
    const x = v => (v / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
    switch (r.spel) {
      case 'roulette': return `De bal viel op ${z.getal}.`;
      case 'hoogvlieger': return z.x ? `Je stapte uit op ${x(z.x)}. De motor viel uit op ${x(z.c)}.` : `De motor viel uit op ${x(z.c)}, voordat je uitstapte.`;
      case 'mijnenveld': return `${z.m} ${z.m === 1 ? 'bom' : 'bommen'}, ${(z.open || []).length} ${(z.open || []).length === 1 ? 'vakje' : 'vakjes'} open${z.bom != null ? ', daarna een bom geraakt' : ', daarna uitbetaald'}.`;
      case 'kraslot': return z.prijs === 1 ? 'Drie gelijke: inzet terug.' : z.prijs ? `Drie gelijke: ${z.prijs} keer je inzet.` : 'Geen drie gelijke bedragen.';
      case 'blackjack': return `Jij ${(z.handen || []).map(hd => hd.totaal).join(' en ')}, de bank ${z.dealerTotaal}.`;
      case 'videopoker': return z.naam ? `Je hand: ${VP[z.naam] || z.naam}.` : 'Geen winnende hand.';
      case 'baccarat': return z.punten ? `Speler ${z.punten.speler}, bank ${z.punten.bank}.` : '';
      case 'holdem': return z.jouwHand ? `Jouw hand: ${z.jouwHand}${z.dealerHand ? `, de bank: ${z.dealerHand}` : ''}.` : '';
      default: return r.inzet ? `${x(Math.floor((r.uit || 0) * 100 / r.inzet))} je inzet terug.` : '';
    }
  }

  function geschiedenisHtml() {
    const lijst = (st.rondes || []).filter(r => !st.filter || r.spel === st.filter);
    const gespeeld = Array.from(new Set((st.rondes || []).map(r => r.spel)));
    const tijd = ms => (C.pag ? C.pag.wanneer(ms) : '');
    return h`<div class="st-hist__balk">
        <label class="st-filter"><span class="vh">Toon spel</span><select class="st-filter__kies" data-st-filter>
          <option value="">Alle spellen</option>${gespeeld.map(s => h`<option value="${s}"${s === st.filter ? OW.ruw(' selected') : ''}>${info(s).naam}</option>`)}</select></label>
        <button type="button" class="knop" data-st-csv${lijst.length ? '' : OW.ruw(' disabled')}>${ico('pijl-neer')}<span>CSV</span></button>
      </div>
      ${!lijst.length ? h`<p class="kleur-2">Nog geen rondes.</p>` : h`<ol class="st-rondes" role="list">${lijst.slice(0, st.toon).map(r => {
        const netto = (r.uit || 0) - r.inzet, open = st.open === r.ronde_id, d = st.details[r.ronde_id];
        return h`<li class="st-ronde${open ? ' is-open' : ''}">
          <button type="button" class="st-ronde__knop" data-st-ronde="${r.ronde_id}" aria-expanded="${open ? 'true' : 'false'}" aria-controls="st-d-${r.ronde_id}">
            ${C.covers ? h`<img src="${C.covers.url(r.spel, 'mini')}" alt="" width="36" height="36">` : ''}
            <span class="st-ronde__tekst"><span class="st-ronde__naam">${info(r.spel).naam}${r.soort === 'gratis' ? ' · gratis' : ''}</span><span class="st-ronde__tijd">${tijd(r.t)}</span></span>
            <span class="st-ronde__geld"><span>${r.status === 'open' ? 'loopt nog' : geld(r.uit || 0) + ' terug'}</span><b class="${netto < 0 && r.status !== 'open' ? 'is-min' : ''}">${r.status === 'open' ? geld(r.inzet) + ' in' : geld(netto, { teken: true })}</b></span>
          </button>
          ${open ? h`<div class="st-ronde__detail" id="st-d-${r.ronde_id}">
            <p>${!d ? 'We halen de uitslag op…' : d.fout ? d.fout : uitslagZin(r, d.zicht) || 'Uitslag bekeken.'}</p>
            <dl class="st-feiten"><div><dt>Inzet</dt><dd>${geld(r.inzet)}</dd></div><div><dt>Terug</dt><dd>${geld(r.uit || 0)}</dd></div></dl>
            <p class="st-ronde__code">Rondecode <code>${r.ronde_id}</code></p>
            ${r.status === 'klaar' ? h`<a class="knop knop--klein" href="/game/casino/eerlijk" data-nav data-controleer="${r.ronde_id}">${ico('schild', 'ico ico--s')}<span>Controleer</span></a>` : ''}
          </div>` : ''}
        </li>`;
      })}</ol>
      ${lijst.length > st.toon ? h`<button type="button" class="knop knop--breed" data-st-meer>Meer rondes tonen</button>` : ''}`}`;
  }

  function paginaHtml() {
    const pag = C.pag;
    if (!st.rondes) return h`${pag.kopHtml('Statistieken', 'Wat het casino je kost en oplevert, eerlijk op een rij.', '/game/casino/stats', 'daling')}${pag.wachtHtml()}`;
    const s = reken(st.periode);
    const verloor = -s.netto;
    const vergelijk = s.rondes ? (verloor >= 0
      ? `Bij deze inzetten verlies je gemiddeld ${geld(s.verwacht)}. Jij verloor ${geld(verloor)}.`
      : `Bij deze inzetten verlies je gemiddeld ${geld(s.verwacht)}. Jij kreeg ${geld(-verloor)} meer terug dan je inzette. Dat is toeval: over veel rondes wint het huis.`) : '';
    return h`${pag.kopHtml('Statistieken', 'Wat het casino je kost en oplevert, eerlijk op een rij.', '/game/casino/stats', 'daling')}
    <div class="cpag__raster st-raster">
      <section class="cpag__kaart st-top" aria-labelledby="st-t">
        <div class="st-periodes" role="tablist" aria-label="Periode">${PERIODES.map(([id, n]) => h`<button type="button" role="tab" class="st-periode" aria-selected="${id === st.periode ? 'true' : 'false'}" tabindex="${id === st.periode ? '0' : '-1'}" data-st-periode="${id}">${n}</button>`)}</div>
        <h2 id="st-t" class="st-top__label">Netto ${PERIODES.find(p => p[0] === st.periode)[1].toLowerCase()}</h2>
        <p class="st-top__getal ${s.netto < 0 ? 'is-min' : ''}">${s.rondes ? geld(s.netto, { teken: true }) : geld(0)}</p>
        <dl class="st-rij">
          <div><dt>Ingezet</dt><dd>${geld(s.ingezet)}</dd></div><div><dt>Terug</dt><dd>${geld(s.terug)}</dd></div>
          <div><dt>Rondes</dt><dd>${s.rondes.toLocaleString('nl-NL')}</dd></div><div><dt>Speeltijd</dt><dd>${minuten(Math.floor(s.speeltijd_s / 60))}</dd></div>
        </dl>
        ${vergelijk ? h`<p class="st-zin">${vergelijk}</p>` : h`<p class="st-zin">In deze periode heb je niet gespeeld.</p>`}
        <p class="st-zin st-zin--stil">Gekregen zonder inzet (rad, uitdagingen, toernooi): ${geld(s.gratis)}. Dat telt niet mee in je uitslag.</p>
        ${st.periode !== 'vandaag' ? staafjesHtml(s, st.periode === '7' ? '7' : '30') : ''}
        ${!st.compleet || (!st.server && st.periode === 'alles') ? h`<p class="vg-klein">We bewaren je rondes 30 dagen, en daarna de laatste 50 per spel. Alles telt wat er nog is.</p>` : ''}
      </section>
      <section class="cpag__kaart" aria-labelledby="st-s-t">
        <h2 id="st-s-t" class="cpag__sectie">Per spel</h2>
        ${perSpelHtml(s)}
      </section>
      <section class="cpag__kaart st-hist" id="geschiedenis" aria-labelledby="st-g-t">
        <h2 id="st-g-t" class="cpag__sectie">Geschiedenis</h2>
        ${st.fout ? h`<p class="veld__fout">${st.fout}</p>` : ''}
        ${geschiedenisHtml()}
      </section>
    </div>
    <p class="cpag__voet">${pag.REGEL}</p>`;
  }

  function csv() {
    const lijst = (st.rondes || []).filter(r => !st.filter || r.spel === st.filter);
    const rij = a => a.map(x => /[";\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : String(x)).join(';');
    const eu = c => (c / 100).toFixed(2).replace('.', ',');
    const regels = [rij(['rondecode', 'tijd', 'spel', 'soort', 'status', 'inzet', 'terug', 'netto'])]
      .concat(lijst.map(r => rij([r.ronde_id, new Date(r.t).toISOString(), info(r.spel).naam, r.soort, r.status, eu(r.inzet), eu(r.uit || 0), eu((r.uit || 0) - r.inzet)])));
    const blob = new Blob(['﻿' + regels.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'casino-geschiedenis-' + OW.tijd.dag(nu()) + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function detail(id) {
    if (st.details[id]) return;
    C.haal('/api/casino/ronde/' + encodeURIComponent(id))
      .then(r => { st.details[id] = { zicht: r.zicht }; })
      .catch(f => { st.details[id] = { fout: f.message }; })
      .finally(() => OW.na(false));
  }

  OW.pagina('casino-stats', {
    pad: '/game/casino/stats', titel: 'Statistieken · Casino',
    bouw(root, p) {
      if (!C.pag) return;
      st.rondes = null; st.open = null; st.toon = 20;
      const sleutel = () => JSON.stringify([st.periode, st.filter, st.toon, st.open, st.rondes && st.rondes.length, st.rondes && st.rondes[0] && st.rondes[0].ronde_id,
        st.open && st.details[st.open] ? 1 : 0, st.fout, C.speler && C.speler.vandaag, !!st.server]);
      const pag = C.pag.open(root, p, { pad: '/game/casino/stats', sleutel, teken: paginaHtml, klaar: haalAlles });
      if (!pag) return;
      const doos = pag.doos;
      const zetPeriode = (id, focus) => {
        st.periode = id;
        try { w.sessionStorage.setItem('ow_casino_periode', id); } catch (e) { /* uit */ }
        OW.na(false);
        if (focus) { OW.nuTekenen ? OW.nuTekenen() : null; const t = doos.querySelector(`[data-st-periode="${id}"]`); if (t) t.focus(); }
      };
      doos.addEventListener('click', e => {
        const t = e.target.closest('[data-st-periode]');
        if (t) { zetPeriode(t.getAttribute('data-st-periode'), false); return; }
        const r = e.target.closest('[data-st-ronde]');
        if (r) { const id = r.getAttribute('data-st-ronde'); st.open = st.open === id ? null : id; if (st.open) detail(id); OW.na(false); return; }
        if (e.target.closest('[data-st-meer]')) { st.toon += 20; OW.na(false); return; }
        if (e.target.closest('[data-st-csv]')) csv();
      });
      doos.addEventListener('change', e => { if (e.target.matches('[data-st-filter]')) { st.filter = e.target.value; st.toon = 20; st.open = null; OW.na(false); } });
      doos.addEventListener('keydown', e => {
        const t = e.target.closest('[data-st-periode]');
        if (!t || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.code)) return;
        e.preventDefault();
        const i = PERIODES.findIndex(x => x[0] === t.getAttribute('data-st-periode'));
        const n = e.code === 'Home' ? 0 : e.code === 'End' ? PERIODES.length - 1 : (i + (e.code === 'ArrowRight' ? 1 : -1) + PERIODES.length) % PERIODES.length;
        zetPeriode(PERIODES[n][0], true);
      });
    }
  });

  C.stats = { reken, uitslagZin, haalAlles, st };

  // ---------------------------------------------------------------- ⋯-menu van de spelschil: Geschiedenis en Eerlijk spel
  // kern.js heeft (nog) geen haakje voor extra rijen; na de klik op ⋯ zetten we twee rijen in het open venster.
  document.addEventListener('click', e => {
    const k = e.target.closest && e.target.closest('[data-cs="meer"]');
    if (!k || !C.schil || !C.schil.huidig || !C.schil.huidig()) return;
    setTimeout(() => {
      const v = OW.venster.open;
      if (!v || v.doos.querySelector('[data-cs-extra]')) return;
      const stapel = v.doos.querySelector('.stapel') || v.doos;
      const voor = stapel.querySelector('a[href="/game/casino/grenzen"]');
      const t = document.createElement('div');
      OW.morph(t, h`<div class="cs-extra" data-cs-extra>
        <a class="rij" href="/game/casino/stats" data-nav data-cs-sluit>${ico('boek', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Geschiedenis</span><span class="rij__sub">Je laatste rondes en je statistieken</span></span></a>
        <a class="rij" href="/game/casino/eerlijk" data-nav data-cs-sluit>${ico('schild', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Eerlijk spel</span><span class="rij__sub">Zaden en een ronde narekenen</span></span></a>
      </div>`.html);
      const el = t.firstElementChild;
      if (voor) stapel.insertBefore(el, voor); else stapel.append(el);
    }, 0);
  });
  // een rij in een casinovenster die naar een andere pagina gaat: eerst het venster dicht
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('dialog [data-cs-sluit], dialog.blad--casino a[data-nav]');
    if (a && OW.venster.open) OW.venster.open.sluit();
  }, true);
})(globalThis);
