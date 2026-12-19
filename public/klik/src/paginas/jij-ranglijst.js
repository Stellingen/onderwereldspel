/* paginas/jij-ranglijst.js (M2-20, ontwerp 03 §4.8, 01 §11 "Ranglijst", advies 03-ui/08 H): Jij › Ranglijst.
 *
 * Vijf lijsten van de server (Seizoen, Altijd, Week, Vermogen, Families) als tabs, met het filter "Alleen gratis
 * spelers". Bovenaan het podium (de eerste drie), daarnaast of daaronder jouw plek met de vijf boven en onder je (de
 * `buurt` van de server, altijd, ook als je nog niet geteld bent). Daaronder de lijst per 50; de volgende 50 komen erbij
 * zodra je bij het einde komt (of met de knop "Meer laden"), zonder dat er iets verspringt: elke rij heeft een vaste
 * hoogte en nieuwe rijen komen alleen onderaan. Op de telefoon blijft jouw rij onderin staan met "Naar mij".
 * Rivalen: de twaalf namen van de computer, in een eigen paneel met het label "computer", nooit tussen de spelers.
 *
 * Portretten: klein, als bitmap van de tekenaar (OW.portret uit jij-familie.js). De server stuurt het uiterlijk van
 * andere spelers nog niet mee; tot die tijd krijgt elke naam een vaste persoon uit zijn naam (zie het eindverslag M2-20).
 *
 *   OW.ranglijst.mijnPlek()   → Promise {plek, van, geschat} van de seizoenslijst (voor Jij)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.jij) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const LIJSTEN = ['seizoen', 'altijd', 'week', 'vermogen', 'aanzien', 'families'];
  const LID_CHIP = ['', 'chip--vip', 'chip--hr'];
  // meldknop per speler (M5-07): naar het meldformulier van de site, met de straatnaam ingevuld
  const meld = naam => h`<a class="rl-meld" href="${'/melden?soort=speler&over=' + encodeURIComponent(naam)}" aria-label="${'Meld ' + naam}">${TX().meld}</a>`;

  // ---------------------------------------------------------------- gegevens per lijst en filter
  const st = { lijst: 'seizoen', gratis: false };
  const lijsten = new Map();         // 'seizoen|0' → {rijen, volgende, jij, buurt, aantal, t, bezig, fout, meerBezig}
  const sl = (l, g) => l + '|' + (l !== 'families' && g ? 1 : 0);
  const nu = () => lijsten.get(sl(st.lijst, st.gratis));
  let rivalen = null, rivalenBezig = null;

  function url(l, g, na) {
    return '/api/ranglijst?lijst=' + l + (g && l !== 'families' ? '&gratis=1' : '') + (na != null ? '&na=' + na : '');
  }
  function haal(l, g, vers) {
    const k = sl(l, g);
    let x = lijsten.get(k);
    if (x && (x.bezig || (!vers && x.rijen && OW.nu() - x.geladen < 60000))) return x.bezig || Promise.resolve(x);
    if (!x) { x = { rijen: null, fout: null }; lijsten.set(k, x); }
    x.fout = null;
    x.bezig = OW.api.get(url(l, g)).then(a => {
      Object.assign(x, { rijen: a.rijen || [], eerste: (a.rijen || []).length, volgende: a.volgende, jij: a.jij, buurt: a.buurt || [], aantal: a.aantal || 0, t: a.t, geladen: OW.nu() });
      return x;
    }, e => { x.fout = e; throw e; }).finally(() => { x.bezig = null; OW.na(false); });
    return x.bezig;
  }
  function meer() {
    const x = nu();
    if (!x || !x.rijen || x.volgende == null || x.meerBezig) return;
    const k = sl(st.lijst, st.gratis), l = st.lijst, g = st.gratis;
    x.meerBezig = OW.api.get(url(l, g, x.volgende)).then(a => {
      if (lijsten.get(k) !== x) return;
      const al = new Set(x.rijen.map(r => r.plek));
      for (const r of a.rijen || []) if (!al.has(r.plek)) x.rijen.push(r);
      x.volgende = a.volgende;
    }, e => { x.meerFout = e; }).finally(() => { x.meerBezig = null; OW.na(false); });
    OW.na(false);
  }
  // je XP in de rivalen: hetzelfde getal als de lijst Altijd (de momentopname van de server), zodat er op één scherm nooit
  // twee getallen staan; zolang die er niet is je XP van nu
  function jouwXp() {
    const a = lijsten.get(sl('altijd', false));
    if (a && a.jij && Number.isFinite(+a.jij.waarde) && !a.jij.geschat) return +a.jij.waarde;
    return +((w.T && w.T.tegoed && w.T.tegoed.xp) || 0);
  }
  function haalRivalen() {
    haal('altijd', false).catch(() => {});
    if (!rivalen && !rivalenBezig) {
      rivalenBezig = OW.api.get('/api/ranglijst/rivalen').then(a => { rivalen = a.rivalen || []; }, () => {})
        .finally(() => { rivalenBezig = null; OW.na(false); });
    }
  }
  OW.ranglijst = {
    mijnPlek() {
      return haal('seizoen', false).then(x => (x && x.jij ? { plek: x.jij.plek, van: x.jij.van, geschat: x.jij.geschat } : null));
    },
    data: (l, g) => lijsten.get(sl(l || 'seizoen', g))
  };

  // ---------------------------------------------------------------- rijen
  function waarde(l, r) {
    const t = TX().rl;
    if (l === 'seizoen' || l === 'altijd') return t.xp(r.waarde);
    if (l === 'families') return t.macht(r.macht);
    return OW.geld.tekst(r.waarde, { soort: 'bezit', ruimte: 'krap' });
  }
  function rijHtml(l, r, waar) {
    const t = TX().rl;
    const lid = Number.isInteger(r.lid) ? r.lid : ['gratis', 'vip', 'hr'].indexOf(r.lid);
    if (l === 'families') {
      return h`<li class="rl-rij${r.jij ? ' is-jij' : ''}${r.plek <= 3 ? ' rl-rij--p' + r.plek : ''}" data-k="${waar}${r.id}">
        <span class="rl-rij__plek">${r.plek}</span>
        <span class="rl-rij__beeld rl-rij__beeld--wapen">${OW.familie.wapen(r.id, 30)}</span>
        <span class="rl-rij__wie"><span class="rl-rij__naam">${r.naam}</span><span class="rl-rij__sub">${t.leden(r.leden)}</span></span>
        <span class="rl-rij__chips">${r.jij ? h`<span class="chip chip--klein chip--messing">${t.jij}</span>` : ''}</span>
        <span class="rl-rij__waarde">${waarde(l, r)}</span></li>`;
    }
    const sub = [r.rangNaam, r.familie].filter(Boolean).join(' · ');
    // VIP en High roller staan als label bij de naam, op elke breedte (de chips rechts vallen op de telefoon weg)
    const lidLabel = lid > 0 ? h`<span class="chip chip--klein ${LID_CHIP[lid]} rl-rij__lid">${TX().lidNamen[lid]}</span>` : '';
    return h`<li class="rl-rij${r.jij ? ' is-jij' : ''}${r.plek <= 3 ? ' rl-rij--p' + r.plek : ''}" data-k="${waar}${r.plek}"${r.jij ? h` id="rl-${waar}-mij"` : ''}${randAttr(r)}>
      <span class="rl-rij__plek">${r.plek}</span>
      <canvas class="rl-rij__beeld" width="48" height="48" aria-hidden="true" data-eigen data-portret="${r.naam}" data-rang="${r.rang == null ? '' : String(r.rang)}"${r.jij ? OW.ruw(' data-jij') : ''}></canvas>
      <span class="rl-rij__wie"><span class="rl-rij__naamregel"><span class="rl-rij__naam">${r.naam}</span>${lidLabel}</span><span class="rl-rij__sub">${r.titel ? h`${OW.aanzien.chip(r, true)}${sub ? ' · ' : ''}` : ''}${sub}</span></span>
      <span class="rl-rij__chips">${r.nieuw ? h`<span class="chip chip--klein" title="${t.nieuwUitleg}">${t.nieuw}</span>` : ''}${r.jij ? h`<span class="chip chip--klein chip--messing">${t.jij}</span>` : meld(r.naam)}</span>
      <span class="rl-rij__waarde">${waarde(l, r)}</span></li>`;
  }
  function skeletRijen(n) { return h`${Array.from({ length: n }, (x, i) => h`<li class="rl-rij rl-rij--skelet" data-k="sk${i}"><span class="skelet"></span></li>`)}`; }

  // rand van statusbezit (brons tot diamant) als ring om het portret; null = geen rand
  const randAttr = r => (r && r.rand && OW.aanzien.RANDEN.includes(r.rand) ? h` data-rand="${r.rand}"` : '');

  // ---------------------------------------------------------------- podium
  // een lege plek op het podium: een silhouet (hoofd en schouders), zodat het podium nooit kaal oogt
  const SILHOUET = OW.ruw('<svg class="rl-podium__silhouet" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
    '<circle cx="32" cy="24" r="11"/><path d="M10 64c0-14 9.8-23 22-23s22 9 22 23z"/></svg>');
  function podiumHtml() {
    const t = TX().rl, x = nu(), l = st.lijst;
    // het podium zijn de eerste drie van de lijst eronder, voor elke lijst (hertest punt 7, besluit 18 dec); eerder sloeg het
    // nieuwe accounts en Aanzien van € 0 over, en dan stonden er boven en onder andere namen
    const top = x && x.rijen ? x.rijen.slice(0, 3) : null;
    const vak = (r, i) => {
      if (!r) {
        return h`<li class="rl-podium__plek rl-podium__plek--${i + 1} is-leeg"><span class="rl-podium__beeld">${SILHOUET}</span>
          <span class="rl-podium__naam">${t.podiumVrij}</span><span class="rl-podium__waarde">${x && x.rijen && x.rijen.length && i === 0 ? t.podiumWie : ''}</span>
          <span class="rl-podium__trede"><b>${i + 1}</b></span></li>`;
      }
      return h`<li class="rl-podium__plek rl-podium__plek--${i + 1}${r.jij ? ' is-jij' : ''}" data-k="p${l}${i}"${l === 'families' ? '' : randAttr(r)}>
        <span class="rl-podium__beeld">${l === 'families' ? OW.familie.wapen(r.id, 64) : h`<canvas width="48" height="48" aria-hidden="true" data-eigen data-portret="${r.naam}" data-rang="${r.rang == null ? '' : String(r.rang)}"${r.jij ? OW.ruw(' data-jij') : ''}></canvas>`}</span>
        <span class="rl-podium__naam">${r.naam}</span>
        <span class="rl-podium__waarde">${waarde(l, r)}</span>
        <span class="rl-podium__trede"><b>${i + 1}</b></span></li>`;
    };
    const p = top || [];
    return h`<ol class="rl-podium__rij" role="list" aria-label="${t.titel}: 1, 2 en 3">${[1, 0, 2].map(i => vak(p[i], i))}</ol>`;
  }

  // ---------------------------------------------------------------- jouw plek en buurt
  function mijnHtml() {
    const t = TX().rl, x = nu(), l = st.lijst;
    if (!x || !x.rijen) return h`<div class="rl-mij__kop"><h2 class="kaart__titel">${t.jouwPlek}</h2></div><ol class="rl-lijst" role="list">${skeletRijen(5)}</ol>`;
    const j = x.jij;
    if (l === 'families') {
      return h`<div class="rl-mij__kop"><h2 class="kaart__titel" id="rl-mij-t">${t.jouwPlek}</h2>
          ${j ? h`<p class="rl-mij__plek"><b>${j.plek}</b> <span>${t.van(x.aantal)}</span></p>` : ''}</div>
        ${j ? h`<ol class="rl-lijst" role="list">${rijHtml(l, j, 'b')}</ol>`
          : h`<p class="kleur-2">${TX().hub.geenFamilie}. <a class="link" href="/game/jij/familie" data-nav>${TX().fam.alleFamilies}</a></p>`}`;
    }
    const notities = [];
    if (j.nietInDezeLijst) notities.push(t.nietInLijst);
    else if (j.geschat) notities.push(t.ongeveer);
    if (j.zichtbaar === false) notities.push(t.verborgen);
    return h`<div class="rl-mij__kop"><h2 class="kaart__titel" id="rl-mij-t">${t.jouwPlek}</h2>
        ${j.nietInDezeLijst ? '' : h`<p class="rl-mij__plek"><b>${j.geschat ? '±' : ''}${TX().punten(j.plek)}</b> <span>${t.van(j.van)}</span></p>`}</div>
      ${notities.map(n => h`<p class="rl-notitie">${ico('info', 'ico ico--s')}<span>${n}</span></p>`)}
      ${x.buurt.length && !buurtInLijst(x) ? h`<h3 class="rl-mij__sub">${t.jouwBuurt}</h3><ol class="rl-lijst rl-lijst--buurt" role="list">${x.buurt.map(r => rijHtml(l, r, 'b'))}</ol>`
        : x.buurt.length ? h`<p class="kleur-2 rl-zin">${t.inLijst}</p>` : ''}`;
  }

  // staan jij en je buren al in het geladen deel van de lijst, dan herhaalt Jouw plek ze niet
  // (alleen de eerste bladzijde telt: verder laden mag Jouw plek niet laten krimpen, anders verspringt de lijst)
  const buurtInLijst = x => { const eerste = x.rijen.slice(0, x.eerste || x.rijen.length); return x.buurt.every(b => eerste.some(r => r.plek === b.plek)); };

  // ---------------------------------------------------------------- de lijst
  function lijstHtml() {
    const t = TX().rl, x = nu(), l = st.lijst;
    if (x && x.fout && !x.rijen) {
      return h`<div class="foutvak" role="alert">${ico('let-op')}<div class="krimp"><p>${TX().fout}</p>
        <button type="button" class="knop knop--klein" data-actie="rl-opnieuw">${TX().opnieuw}</button></div></div>`;
    }
    if (!x || !x.rijen) return h`<ol class="rl-lijst" role="list">${skeletRijen(10)}</ol>`;
    // Aanzien: wie nog niets aan statusbezit uitgaf, staat er met € 0; staat iedereen op 0, dan de uitleg
    if (l === 'aanzien' && !x.rijen.some(r => +r.waarde > 0)) {
      const R = OW.regels && OW.regels.rangen, S = OW.data && OW.data.status;
      const eerste = S ? S.lijst()[0] : null;
      return h`<div class="leeg leeg--klein"><span class="leeg__ico">${ico('diamant')}</span><h3>${t.leegAanzien}</h3>
        <p>${t.leegAanzienZin(eerste ? eerste.naam.toLowerCase() : '', eerste && R ? R.RANGEN[eerste.rang].naam : '')}</p>
        <a class="knop" href="/game/geld/bezit" data-nav>${t.naarBezit}</a></div>`;
    }
    if (!x.rijen.length) {
      return h`<div class="leeg leeg--klein"><span class="leeg__ico">${ico('trofee')}</span><h3>${t.leeg}</h3><p>${t.leegZin}</p></div>`;
    }
    const einde = x.volgende == null;
    return h`<ol class="rl-lijst" role="list" aria-describedby="rl-uitleg">${x.rijen.map(r => rijHtml(l, r, 'l'))}${x.meerBezig ? skeletRijen(3) : ''}</ol>
      ${einde ? (x.rijen.length > 10 ? h`<p class="rl-eind kleur-3">${t.eind}</p>` : '')
        : h`<button type="button" class="knop knop--breed rl-meer" data-actie="rl-meer"${x.meerBezig ? OW.ruw(' aria-busy="true"') : ''}>${t.meer}</button>`}`;
  }

  // ---------------------------------------------------------------- rivalen
  function rivalenHtml() {
    const t = TX().rl;
    if (!rivalen) return h`<ol class="rl-lijst" role="list">${skeletRijen(4)}</ol>`;
    const mijnXp = jouwXp();
    const voorbij = rivalen.filter(r => r.xp < mijnXp).length;
    const naam = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || t.jij;
    const rij = rivalen.map(r => Object.assign({ jij: false }, r));
    let i = rij.findIndex(r => r.xp <= mijnXp);
    if (i < 0) i = rij.length;
    rij.splice(i, 0, { jij: true, naam, xp: mijnXp });
    return h`<p class="kleur-2 rl-zin">${t.rivalenZin}</p>
      ${voorbij ? h`<p class="rl-notitie rl-notitie--goed">${ico('vink', 'ico ico--s')}<span>${t.rivaalVoor(voorbij)}</span></p>` : ''}
      <ol class="rl-lijst rl-lijst--rivalen" role="list">${rij.map((r, n) => h`<li class="rl-rij${r.jij ? ' is-jij' : ''}" data-k="r${r.jij ? 'jij' : r.naam}">
        <span class="rl-rij__plek">${n + 1}</span>
        <canvas class="rl-rij__beeld" width="48" height="48" aria-hidden="true" data-eigen data-portret="${r.naam}" data-rang="${r.rang == null ? '' : String(r.rang)}"${r.jij ? OW.ruw(' data-jij') : ''}></canvas>
        <span class="rl-rij__wie"><span class="rl-rij__naam">${r.naam}</span><span class="rl-rij__sub">${r.jij ? '' : r.rangNaam}</span></span>
        <span class="rl-rij__chips">${r.jij ? h`<span class="chip chip--klein chip--messing">${t.jij}</span>` : h`<span class="chip chip--klein rl-computer">${t.computer}</span>`}</span>
        <span class="rl-rij__waarde">${t.xp(r.xp)}</span></li>`)}</ol>`;
  }

  // ---------------------------------------------------------------- plakbalk (telefoon)
  function plakHtml() {
    const t = TX().rl, x = nu();
    if (!x || !x.rijen || !x.jij || x.jij.nietInDezeLijst) return '';
    const j = x.jij;
    const w8 = st.lijst === 'families' ? t.macht(j.macht) : st.lijst === 'seizoen' || st.lijst === 'altijd' ? t.xp(j.waarde) : OW.geld.tekst(j.waarde, { soort: 'bezit', ruimte: 'krap' });
    return h`<div class="rl-plak__rij"><span class="rl-plak__plek"><span class="vh">${t.jouwPlek}: </span>${j.geschat ? '±' : ''}${TX().punten(j.plek)}</span>
      <span class="rl-plak__naam">${j.naam || ''}</span><span class="rl-plak__waarde">${w8}</span>
      <button type="button" class="knop knop--klein" data-actie="rl-naar-mij">${ico('pijl-op', 'ico ico--s')}${t.naarMij}</button></div>`;
  }

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    const t = TX().rl;
    return h`<div class="rl">
      <header class="rl-kop">
        <div class="rl-kop__tekst"><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div>
        <div class="rl-podium" data-vak="rl-podium"></div>
      </header>
      <div class="rl-keuze">
        <div class="rl-tabs" role="tablist" aria-label="${t.titel}" data-vak="rl-tabs"></div>
        <div class="rl-filter" data-vak="rl-filter"></div>
      </div>
      <p class="rl-uitleg kleur-2" id="rl-uitleg" data-vak="rl-uitleg"></p>
      <div class="rl-raster">
        <div class="rl-zij">
          <section class="kaart kaart--ruim rl-mij" aria-labelledby="rl-mij-t" data-vak="rl-mij" tabindex="-1"></section>
          <details class="kaart kaart--ruim rl-rivalen" data-eigen>
            <summary class="rl-rivalen__kop"><h2 class="kaart__titel">${t.rivalen}</h2><span class="chip chip--klein rl-computer">${t.computer}</span>${ico('pijl-neer', 'ico rl-rivalen__pijl')}</summary>
            <div data-vak="rl-rivalen"></div>
          </details>
        </div>
        <section class="kaart kaart--ruim rl-hoofd" aria-labelledby="rl-l-t" role="tabpanel" id="rl-paneel">
          <div class="sectie__kop"><h2 class="kaart__titel" id="rl-l-t">${t.top}</h2><span class="kleur-3 rl-tijd" data-vak="rl-tijd"></span></div>
          <div data-vak="rl-lijst"></div>
          <span data-vak="rl-kijk" hidden></span>
        </section>
      </div>
      <div class="rl-plak" data-vak="rl-plak"></div>
    </div>`;
  }

  let kijker = null;
  OW.pagina('jij-ranglijst', {
    pad: '/game/jij/ranglijst', titel: 'Ranglijst',
    bouw(root, p) {
      if (!TX()) { p.vak(root, () => !!TX(), () => ''); return; }
      OW.morph(root, geraamte().html);
      const x = () => nu();
      const sleutel = () => { const a = x(); return [st.lijst, st.gratis, a && a.rijen ? a.rijen.length : -1, a ? a.geladen || 0 : 0, !!(a && a.meerBezig), !!(a && a.fout)]; };
      const metPortret = f => () => { portret(); return f(); };
      const portret = () => OW.portret.straks(root);
      p.vak('rl-tabs', () => st.lijst, () => {
        const t = TX().rl;
        return h`${LIJSTEN.map(l => h`<button type="button" role="tab" class="rl-tab" id="rl-tab-${l}" aria-controls="rl-paneel" aria-selected="${l === st.lijst}" tabindex="${l === st.lijst ? 0 : -1}"
          data-actie="rl-lijst" data-arg="${l}" data-actie-keydown="rl-tabtoets">${t.lijsten[l]}</button>`)}`;
      });
      p.vak('rl-filter', () => [st.gratis, st.lijst === 'families'], () => {
        const t = TX().rl;
        return h`<button type="button" class="rl-schakel" role="switch" aria-checked="${st.gratis}" data-actie="rl-gratis"${st.lijst === 'families' ? OW.ruw(' aria-disabled="true" tabindex="-1" data-uit') : ''}>
          <span class="schakelaar" aria-checked="${st.gratis}" aria-hidden="true"></span><span>${t.gratis}</span></button>`;
      });
      p.vak('rl-uitleg', () => st.lijst, () => TX().rl.uitleg[st.lijst]);
      p.vak('rl-tijd', () => { const a = x(); return [a && a.t ? a.t : 0]; }, () => { const a = x(); return a && a.t ? TX().rl.bijgewerkt(OW.tijd.klok(a.t)) : ''; });
      p.vak('rl-podium', sleutel, metPortret(podiumHtml));
      p.vak('rl-mij', sleutel, metPortret(mijnHtml));
      p.vak('rl-lijst', sleutel, metPortret(lijstHtml));
      p.vak('rl-plak', sleutel, plakHtml);
      p.vak('rl-rivalen', () => [!!rivalen, jouwXp()], metPortret(rivalenHtml));

      const det = root.querySelector('.rl-rivalen');
      if (det && w.matchMedia && w.matchMedia('(width >= 1024px)').matches) det.open = true;

      // verder laden bij het einde: de knop "Meer laden" komt in beeld
      if (kijker) kijker.disconnect();
      if ('IntersectionObserver' in w) {
        kijker = new IntersectionObserver(items => {
          if (!root.isConnected || !root.querySelector('.rl')) { kijker.disconnect(); kijker = null; return; }
          if (items.some(i => i.isIntersecting)) meer();
        }, { rootMargin: '0px 0px 600px 0px' });
        const kijk = () => { const k = root.querySelector('.rl-meer'); if (k && kijker && !k.__gekeken) { k.__gekeken = true; kijker.observe(k); } };
        p.vak('rl-kijk', sleutel, () => { w.requestAnimationFrame(kijk); return ''; });
      }
      // de plakbalk hoeft niet als je eigen plek al in beeld is
      if ('IntersectionObserver' in w) {
        const mij = root.querySelector('.rl-mij'), plak = root.querySelector('.rl-plak');
        const zicht = new IntersectionObserver(items => {
          if (!mij.isConnected) { zicht.disconnect(); return; }
          plak.classList.toggle('is-weg', items[items.length - 1].isIntersecting);
        }, { rootMargin: '0px 0px -120px 0px' });
        zicht.observe(mij);
      }
      haal(st.lijst, st.gratis).catch(() => {});
      haalRivalen();
    }
  });

  // ---------------------------------------------------------------- acties
  function kies(l) {
    if (!LIJSTEN.includes(l)) return;
    st.lijst = l;
    haal(l, st.gratis).catch(() => {});
  }
  OW.actie('rl-lijst', arg => kies(String(arg)));
  OW.actie('rl-tabtoets', (arg, el, e) => {
    const i = LIJSTEN.indexOf(st.lijst);
    let n = null;
    if (e.code === 'ArrowRight') n = (i + 1) % LIJSTEN.length;
    else if (e.code === 'ArrowLeft') n = (i + LIJSTEN.length - 1) % LIJSTEN.length;
    else if (e.code === 'Home') n = 0;
    else if (e.code === 'End') n = LIJSTEN.length - 1;
    if (n == null) return;
    e.preventDefault();
    kies(LIJSTEN[n]);
    OW.ververs();
    const knop = document.getElementById('rl-tab-' + LIJSTEN[n]);
    if (knop) knop.focus();
  });
  OW.actie('rl-gratis', (arg, el) => {
    if (st.lijst === 'families') return;
    st.gratis = !st.gratis;
    if (el) { el.setAttribute('aria-checked', String(st.gratis)); const s = el.querySelector('.schakelaar'); if (s) s.setAttribute('aria-checked', String(st.gratis)); }
    haal(st.lijst, st.gratis).catch(() => {});
  });
  OW.actie('rl-meer', () => meer());
  OW.actie('rl-opnieuw', () => haal(st.lijst, st.gratis, true));
  OW.actie('rl-naar-mij', () => {
    const doel = document.getElementById('rl-l-mij') || document.querySelector('#rl-b-mij') || document.querySelector('.rl-mij');
    if (!doel) return;
    const minder = document.documentElement.getAttribute('data-beweging') === 'weinig';
    doel.scrollIntoView({ block: 'center', behavior: minder ? 'auto' : 'smooth' });
    const mij = document.querySelector('.rl-mij');
    if (mij) mij.focus({ preventScroll: true });
  });
})(globalThis);
