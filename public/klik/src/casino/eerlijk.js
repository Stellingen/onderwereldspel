/* casino/eerlijk.js (M4-06, ontwerp 07 v2 §4.2, §4.3 en §7): Eerlijk spel.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Staat in de bundel `klik` (na grenzen.js, die C.pag geeft). Pagina /game/casino/eerlijk:
 *   - de zaden in gewone woorden: de vingerafdruk (hash) van het geheime serverzaad, jouw eigen zaad, het rondenummer
 *     (nonce) en de vingerafdruk van het volgende zaad (GET /api/casino/zaad);
 *   - je eigen zaad wijzigen (POST /api/casino/zaad): het oude serverzaad wordt zichtbaar en we controleren meteen of het
 *     bij de vingerafdruk past;
 *   - een afgelopen ronde narekenen (GET /api/casino/controle/:id) in de browser met dezelfde motor als de server:
 *     bundel `casino-eerlijk` (rng.js, poker.js en alle motoren), via C.laad('eerlijk').
 * Een ronde openen vanuit de geschiedenis: C.eerlijk.ga(ronde_id) of een link met data-controleer="<id>".
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;
  const P = () => C.pag;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const VRAAG = 'ow_casino_controleer';

  const st = { zaad: null, zaadFout: null, onthuld: null, rondes: null, keuze: null, uitslag: null, bezig: false, voorstel: '' };

  function nieuwVoorstel() {
    const b = new Uint8Array(8);
    (w.crypto || {}).getRandomValues ? w.crypto.getRandomValues(b) : b.forEach((x, i) => { b[i] = (Math.random() * 256) | 0; });
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  const naam = spel => { const s = C.data && C.data.SPELLEN.find(x => x.id === spel); return s ? s.naam : spel; };

  // ---------------------------------------------------------------- narekenen
  // zelfde motor, zelfde stroom als de server: HMAC-SHA256(serverzaad, "klant_zaad:nonce:blok")
  function reken(c) {
    const R = C.rng, M = C.motoren && C.motoren.motor(c.motor);
    const [spel, versie] = c.motor.split('@');
    const params = C.data && (C.data.tabel ? C.data.tabel(+versie, spel, c.inzet) : C.data['v' + versie] && C.data['v' + versie][spel]);
    if (!R || !M || !params) return { kan: false };
    const hashOk = R.zaadHash(c.server_zaad) === c.hash;
    const stroom = () => R.stroom(R.hmacBron(c.server_zaad, c.klant_zaad, c.nonce));
    let t = M.start(stroom(), params, c.inzet, c.keuze);
    for (const a of c.acties || []) t = a.a && a.a.afronden ? M.afronden(t, stroom()) : M.actie(t, a.a, stroom());
    return { kan: true, hashOk, uit: t.uit, klopt: hashOk && t.uit === c.uit, zicht: M.zicht ? M.zicht(t) : t };
  }

  // bedragen hier tot op de cent: narekenen moet precies kunnen ('€ 2' of '€ 0,50')
  const cent = c => OW.geld.tekst(c, { centen: true });
  // kaart: waarde = id % 13 (0 = twee … 12 = aas), kleur = floor(id / 13) (♠ ♥ ♦ ♣), zoals gedeeld/casino/poker.js
  const WAARDE = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
  const kaart = id => WAARDE[(id % 52) % 13] + '♠♥♦♣'[Math.floor((id % 52) / 13)];
  const kaarten = l => (l || []).map(kaart).join(' ');
  const maal = x100 => (x100 / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
  const VP = { royal: 'Royal flush', straatKleur: 'Straat in kleur', carre: 'Carré', fullHouse: 'Full house', kleur: 'Kleur', straat: 'Straat',
    drieGelijk: 'Drie gelijk', tweePaar: 'Twee paar', boerenOfBeter: 'Paar boeren of hoger' };
  // wat er in de ronde gebeurde, in gewone woorden: dat kan een speler naast zijn eigen herinnering van de ronde leggen
  function uitkomst(spel, z, inzet) {
    if (!z) return '';
    switch (spel) {
      case 'roulette': {
        const rood = C.data.v1.roulette.rood.indexOf(z.getal) >= 0;
        return `De bal viel op ${z.getal} (${z.getal === 0 ? 'groen' : rood ? 'rood' : 'zwart'}).`;
      }
      case 'baccarat':
        return `Speler: ${kaarten(z.speler)} (${z.punten.speler} punten). Bank: ${kaarten(z.bank)} (${z.punten.bank} punten). ${z.winnaar === 'gelijk' ? 'Gelijkspel.' : z.winnaar === 'speler' ? 'Speler wint.' : 'Bank wint.'}`;
      case 'videopoker':
        return `Je eindhand: ${kaarten(z.hand)}. ${z.naam ? VP[z.naam] || z.naam : 'Geen hand die uitbetaalt'}.`;
      case 'blackjack':
        return `${(z.handen || []).map((x, i, a) => `${a.length > 1 ? 'Hand ' + (i + 1) : 'Jij'}: ${kaarten(x.k)} (${x.totaal})`).join('. ')}. Bank: ${kaarten(z.dealer)} (${z.dealerTotaal}).`;
      case 'holdem':
        return `Jij: ${kaarten(z.speler)}. Tafel: ${kaarten(z.tafel || z.flop)}. Bank: ${kaarten(z.dealer)}.${z.keuze === 'mee' ? ` Jouw hand: ${z.jouwHand}, bank: ${z.dealerHand}.` : ' Je paste.'}`;
      case 'kraslot': {
        const t = (z.vak || []).map(v => v + '×').join(' ');
        return `De vakjes (keer je inzet): ${t}. ${z.prijs ? `Drie keer ${z.prijs}×: prijs.` : 'Geen drie gelijke.'}`;
      }
      case 'mijnenveld':
        return `Bommen op vakje ${(z.bommen || []).map(v => v + 1).join(', ')}. Je opende ${z.open && z.open.length ? 'vakje ' + z.open.map(v => v + 1).join(', ') : 'geen vakje'}${z.bom != null ? ` en raakte de bom op vakje ${z.bom + 1}` : ''}. Vakjes tel je van links naar rechts, van boven naar beneden.`;
      case 'hoogvlieger':
        return `De motor viel uit bij ${maal(z.c)}. ${z.x != null ? `Je stapte uit bij ${maal(z.x)}.` : 'Je was nog niet uitgestapt.'}`;
      default:
        return inzet > 0 ? `De rollen geven ${maal(Math.floor((z.uit || 0) * 100 / inzet))} je inzet terug.` : '';
    }
  }

  function controleer(id) {
    st.keuze = id;
    st.uitslag = { bezig: true };
    OW.na(false);
    return C.haal('/api/casino/controle/' + encodeURIComponent(id)).then(c => C.laad('eerlijk').then(() => {
      let r;
      try { r = reken(c); } catch (e) { r = { kan: true, fout: true }; }
      st.uitslag = { c, r };
    })).catch(f => {
      st.uitslag = f.code === 'nog_niet_onthuld' ? { open: true } : { fout: f.message };
    }).finally(() => OW.na(false));
  }

  function haalZaad() {
    return C.haal('/api/casino/zaad').then(z => { st.zaad = z; st.zaadFout = null; })
      .catch(f => { st.zaadFout = f.message; }).finally(() => OW.na(false));
  }
  function haalRondes() {
    return C.haal('/api/casino/geschiedenis').then(l => { st.rondes = l.filter(r => r.status === 'klaar').slice(0, 12); })
      .catch(() => { st.rondes = []; }).finally(() => OW.na(false));
  }

  // ---------------------------------------------------------------- beeld
  function hashHtml(x) { return h`<code class="ee-hash">${x}</code>`; }

  function zaadHtml() {
    if (st.zaadFout) return h`<p class="veld__fout">${st.zaadFout}</p>`;
    const z = st.zaad;
    if (!z) return h`<div class="skelet" style="block-size:160px"></div>`;
    return h`<dl class="ee-zaden">
      <div><dt>Vingerafdruk van het geheime serverzaad</dt><dd>${hashHtml(z.actief.hash)}</dd></div>
      <div><dt>Jouw zaad</dt><dd>${hashHtml(z.actief.klant_zaad || 'nog geen')}</dd></div>
      <div><dt>Rondes met dit zaad</dt><dd><b class="getal">${z.actief.nonce}</b></dd></div>
      <div><dt>Vingerafdruk van het volgende serverzaad</dt><dd>${hashHtml(z.volgend.hash)}</dd></div>
    </dl>`;
  }

  function onthuldHtml() {
    const o = st.onthuld;
    if (!o) return '';
    return h`<div class="ee-onthuld" role="status">
      <p class="ee-goed">${ico(o.ok ? 'vink' : 'let-op', 'ico')}<span>${o.ok ? 'Je nieuwe zaad is actief. Het oude serverzaad past bij de vingerafdruk die je vooraf zag.' : 'Het oude serverzaad past niet bij de vingerafdruk. Meld dit via hulp.'}</span></p>
      <dl class="ee-zaden"><div><dt>Oud serverzaad (nu openbaar)</dt><dd>${hashHtml(o.server_zaad)}</dd></div>
      <div><dt>Gebruikt in</dt><dd>${o.nonce_tot} ${o.nonce_tot === 1 ? 'ronde' : 'rondes'}. Die kun je nu hieronder narekenen.</dd></div></dl>
    </div>`;
  }

  function uitslagHtml() {
    const u = st.uitslag;
    if (!u) return '';
    if (u.bezig) return h`<div class="ee-uitslag" aria-busy="true"><p>Laden…</p></div>`;
    if (u.open) return h`<div class="ee-uitslag"><p class="ee-stap">${ico('slot', 'ico')}<span>Deze ronde hoort bij je huidige zaad. Dat blijft geheim zolang je ermee speelt. Anders kon je de volgende uitkomst uitrekenen. Neem hierboven een nieuw zaad; daarna kun je deze ronde narekenen.</span></p></div>`;
    if (u.fout) return h`<div class="ee-uitslag"><p class="veld__fout">${u.fout}</p></div>`;
    const { c, r } = u;
    if (!r.kan) return h`<div class="ee-uitslag"><p>Narekenen lukt nu niet in je browser. Probeer het nog eens.</p></div>`;
    const stap = (ok, tekst) => h`<li class="ee-stap ${ok ? 'is-ok' : 'is-mis'}">${ico(ok ? 'vink' : 'kruis', 'ico')}<span>${tekst}</span></li>`;
    return h`<div class="ee-uitslag ${r.klopt ? 'is-ok' : 'is-mis'}">
      <p class="ee-uitslag__kop">${r.klopt ? 'Deze ronde klopt.' : 'Deze ronde klopt niet. Meld het via hulp, met de rondecode.'}</p>
      <ol class="ee-stappen" role="list">
        ${stap(r.hashOk, r.hashOk ? 'Het serverzaad past bij de vingerafdruk die je vooraf zag.' : 'Het serverzaad past niet bij de vingerafdruk.')}
        ${stap(!r.fout && r.uit === c.uit, r.fout ? 'De ronde kon niet opnieuw gespeeld worden.' : `Opnieuw gespeeld met dezelfde regels: ${cent(r.uit)} terug. De server betaalde ${cent(c.uit)}.`)}
      </ol>
      ${!r.fout && r.zicht ? h`<p class="ee-uitkomst"><b>Uitkomst.</b> ${uitkomst(c.spel, r.zicht, c.inzet)}</p>` : ''}
      <dl class="ee-gegevens">
        <div><dt>Spel</dt><dd>${naam(c.spel)} <span class="kleur-3">(${c.motor})</span></dd></div>
        <div><dt>Inzet</dt><dd>${cent(c.inzet)}</dd></div>
        <div><dt>Rondenummer</dt><dd>${c.nonce}</dd></div>
        <div><dt>Keuzes in de ronde</dt><dd>${(c.acties || []).length}</dd></div>
        <div class="is-breed"><dt>Rondecode</dt><dd>${hashHtml(c.ronde_id)}</dd></div>
        <div class="is-breed"><dt>Serverzaad</dt><dd>${hashHtml(c.server_zaad)}</dd></div>
        <div class="is-breed"><dt>Jouw zaad</dt><dd>${hashHtml(c.klant_zaad)}</dd></div>
      </dl>
      <details class="ee-zelf"><summary>Zelf narekenen, buiten deze pagina</summary>
        <p>De vingerafdruk is SHA-256 van het serverzaad (de 32 bytes, niet de tekst). De getallen van de ronde komen uit
        HMAC-SHA256 met het serverzaad als sleutel over de tekst <code>${c.klant_zaad}:${c.nonce}:0</code>, daarna <code>:1</code>,
        <code>:2</code> en verder; elk blok geeft acht getallen van 32 bits. Wat het spel met die getallen doet, staat in de
        rekenregels <code>${c.motor}</code> die deze pagina laadt; de server gebruikt dezelfde.</p></details>
    </div>`;
  }

  function rondesHtml() {
    if (!st.rondes) return h`<div class="skelet" style="block-size:120px"></div>`;
    if (!st.rondes.length) return h`<p class="kleur-2">Je hebt nog geen rondes gespeeld. Na je eerste ronde kun je hem hier narekenen.</p>`;
    const tijd = ms => (C.pag ? C.pag.wanneer(ms) : '');
    return h`<ul class="ee-rondes" role="list">${st.rondes.map(r => h`<li>
      <button type="button" class="ee-ronde${st.keuze === r.ronde_id ? ' is-gekozen' : ''}" data-ee-ronde="${r.ronde_id}" aria-pressed="${st.keuze === r.ronde_id ? 'true' : 'false'}">
        ${C.covers ? h`<img src="${C.covers.url(r.spel === 'rad' ? 'rad' : r.spel, 'mini')}" alt="" width="40" height="40">` : ''}
        <span class="ee-ronde__tekst"><span class="ee-ronde__naam">${naam(r.spel)}</span><span class="ee-ronde__tijd">${tijd(r.t)}</span></span>
        <span class="ee-ronde__geld">${cent(r.inzet)} in · ${cent(r.uit || 0)} terug</span>
        <span class="ee-ronde__doe">Controleer</span>
      </button></li>`)}</ul>`;
  }

  function paginaHtml() {
    const pag = P();
    return h`${pag.kopHtml('Eerlijk spel', 'Elke uitkomst ligt vast voordat je speelt. Je kunt het zelf narekenen.', '/game/casino/eerlijk', 'schild')}
    <div class="cpag__raster">
      <section class="cpag__kaart" aria-labelledby="ee-z-t">
        <h2 id="ee-z-t" class="cpag__sectie">Zo werkt het</h2>
        <ol class="ee-uitleg" role="list">
          <li><span class="ee-nr" aria-hidden="true">1</span><p><b>De server kiest een geheim zaad.</b> Dat is een lange willekeurige code. Je ziet er alleen een vingerafdruk van. Daardoor kan de server het zaad niet meer stiekem veranderen.</p></li>
          <li><span class="ee-nr" aria-hidden="true">2</span><p><b>Jij voegt je eigen zaad toe.</b> Het geheime zaad, jouw zaad en het rondenummer samen bepalen de uitkomst van elke ronde. De server kan dus niet kiezen wat jij krijgt.</p></li>
          <li><span class="ee-nr" aria-hidden="true">3</span><p><b>Neem je een nieuw zaad, dan wordt het oude openbaar.</b> Met dat zaad reken je elke oude ronde na, hier in je browser met precies dezelfde rekenregels als de server.</p></li>
        </ol>
      </section>

      <section class="cpag__kaart" aria-labelledby="ee-j-t">
        <h2 id="ee-j-t" class="cpag__sectie">Je zaden</h2>
        ${zaadHtml()}
        ${onthuldHtml()}
        <form class="ee-nieuw" data-ee-nieuw novalidate>
          <div class="veld"><label class="veld__label" for="ee-klant">Je nieuwe eigen zaad</label>
            <div class="ee-nieuw__rij"><input class="invoer ee-invoer" id="ee-klant" name="klant" autocomplete="off" spellcheck="false" maxlength="32" value="${st.voorstel}">
            <button type="button" class="knop knop--icoon" data-ee-willekeurig aria-label="Willekeurig zaad">${ico('draai')}</button></div>
            <p class="veld__hulp" data-ee-hulp>4 tot 32 tekens: letters, cijfers, koppelteken of liggend streepje. Kies wat je wilt. Je browser stelt er een voor.</p></div>
          <button type="submit" class="knop knop--hoofd">Nieuw zaad nemen</button>
        </form>
      </section>

      <section class="cpag__kaart ee-reken" aria-labelledby="ee-r-t">
        <h2 id="ee-r-t" class="cpag__sectie">Een ronde narekenen</h2>
        <p class="kleur-2">Kies een ronde. Rondes van je huidige zaad kun je narekenen zodra je een nieuw zaad neemt.</p>
        <div data-ee-uitslag>${uitslagHtml()}</div>
        ${rondesHtml()}
      </section>
    </div>
    <p class="cpag__voet">${pag.REGEL}</p>`;
  }

  OW.pagina('casino-eerlijk', {
    pad: '/game/casino/eerlijk', titel: 'Eerlijk spel · Casino',
    bouw(root, p) {
      if (!C.pag) return;
      st.onthuld = null; st.uitslag = null; st.keuze = null; st.rondes = null;
      if (!st.voorstel) st.voorstel = nieuwVoorstel();
      let vraag = null;
      try { vraag = new URLSearchParams(location.search).get('ronde') || w.sessionStorage.getItem(VRAAG); w.sessionStorage.removeItem(VRAAG); } catch (e) { vraag = null; }
      const sleutel = () => JSON.stringify([st.zaad, st.zaadFout, st.onthuld, st.rondes && st.rondes.map(r => r.ronde_id), st.keuze, st.uitslag && (st.uitslag.bezig ? 'b' : st.uitslag.r ? st.uitslag.r.klopt + ':' + st.uitslag.c.ronde_id : JSON.stringify(st.uitslag)), st.voorstel]);
      const pag = C.pag.open(root, p, { pad: '/game/casino/eerlijk', sleutel, teken: paginaHtml, klaar() {
        haalZaad();
        haalRondes();
        if (vraag && /^[0-9A-HJKMNP-TV-Z]{26}$/.test(vraag)) controleer(vraag);
        C.laad('eerlijk');                                   // de motoren alvast, in rust
      } });
      if (!pag) return;
      const doos = pag.doos;
      doos.addEventListener('click', e => {
        const r = e.target.closest('[data-ee-ronde]');
        if (r) { controleer(r.getAttribute('data-ee-ronde')); return; }
        if (e.target.closest('[data-ee-willekeurig]')) {
          st.voorstel = nieuwVoorstel();
          const i = doos.querySelector('#ee-klant');
          if (i) { i.value = st.voorstel; i.focus(); }
          OW.na(false);
        }
      });
      doos.addEventListener('input', e => { if (e.target.id === 'ee-klant') st.voorstel = e.target.value; });
      doos.addEventListener('submit', e => {
        if (!e.target.closest('[data-ee-nieuw]')) return;
        e.preventDefault();
        const knop = e.target.querySelector('[type="submit"]');
        const i = doos.querySelector('#ee-klant');
        const klant = (i ? i.value : st.voorstel).trim();
        const hulp = doos.querySelector('[data-ee-hulp]');
        if (!/^[A-Za-z0-9_-]{4,32}$/.test(klant)) {
          if (hulp) { hulp.textContent = 'Je zaad is 4 tot 32 tekens: letters, cijfers, koppelteken of liggend streepje. Geen spaties.'; hulp.className = 'veld__fout'; }
          if (i) i.focus();
          return;
        }
        C.pag.bezig(knop, C.haal('/api/casino/zaad', { klant_zaad: klant }).then(r => C.laad('eerlijk').then(() => {
          const R = C.rng;
          st.onthuld = Object.assign({}, r.onthuld, { ok: R ? R.zaadHash(r.onthuld.server_zaad) === r.onthuld.hash : true });
          st.zaad = { actief: r.actief, volgend: r.volgend, open: [] };
          st.voorstel = nieuwVoorstel();
          if (st.uitslag && st.uitslag.open && st.keuze) controleer(st.keuze);
          OW.melding('Je nieuwe zaad is actief.', 'info');
          OW.na(false);
        })).catch(f => {
          const open = f.code === 'zaad_open' && f.lijf && f.lijf.open ? f.lijf.open.map(naam).join(', ') : '';
          OW.melding(f.code === 'zaad_open' ? `Maak eerst je open ronde af${open ? ' bij ' + open : ''}. Daarna kun je een nieuw zaad nemen.` : f.message, 'fout');
        }));
      });
    }
  });

  // vanuit de geschiedenis of het ⋯-menu: deze ronde narekenen
  C.eerlijk = {
    reken,
    ga(id) { try { w.sessionStorage.setItem(VRAAG, id); } catch (e) { /* uit */ } OW.ga('/game/casino/eerlijk'); }
  };
  // via de centrale klikafhandeling (kern/actie.js OW.klik), vóór de link naar /game/casino/eerlijk
  OW.klik(e => {
    const a = e.target.closest && e.target.closest('[data-controleer]');
    if (a) { try { w.sessionStorage.setItem(VRAAG, a.getAttribute('data-controleer')); } catch (x) { /* uit */ } }
  });
})(globalThis);
