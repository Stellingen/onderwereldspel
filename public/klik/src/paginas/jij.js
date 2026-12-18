/* paginas/jij.js (M2-20, ontwerp 03 §3.1 en §4.7, STIJL §3): de pagina Jij op /game/jij.
 *
 * Bovenaan je personage groot op een avondgracht, met je straatnaam, rang en stap, de meter naar de volgende stap, je
 * familie en je lidmaatschap. Daaronder zoeken naar alles in het spel (bestemmingen en handelingen, ook wat nog dicht is,
 * met de rang waarop het opengaat) en de zes onderdelen van Jij, elk met een statusregel ("Er loopt een training tot
 * 14:32", "Plek 13 van 412 dit seizoen", "Je zit bij De Neonclub"). Onderaan Pixelstad, Verhaal en Hulp.
 *
 * De enige pagina 'jij' (de tijdelijke lijst van M1-26 in jij-trainen.js is weg).
 * Toetsen: / zet de focus in het zoekveld (niet als je al typt of een spel speelt), Enter gaat naar de eerste uitkomst,
 * pijl omlaag naar de lijst, Escape maakt het veld leeg.
 * Statusregels komen van GET /api/training, /api/familie (OW.familie) en /api/ranglijst (OW.ranglijst); zolang die er niet
 * zijn staat de vaste zin er, zodat niets verspringt.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.jij) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const ONDERDELEN = [
    ['uitrusting', 'Uitrusting', '/game/jij/uitrusting', 'hanger', 'messing'],
    ['achtergrond', 'Achtergrond', '/game/jij/achtergrond', 'boek', 'jij'],
    ['uiterlijk', 'Uiterlijk', '/game/jij/uiterlijk', 'pet', 'messing'],
    ['trainen', 'Trainen en bijkomen', '/game/jij/trainen', 'halter', 'geld'],
    ['doelen', 'Doelen', '/game/jij/doelen', 'doel', 'messing'],
    ['familie', 'Familie', '/game/jij/familie', 'familie', 'jij'],
    ['ranglijst', 'Ranglijst', '/game/jij/ranglijst', 'trofee', 'messing'],
    ['lid', 'Lidmaatschap', '/game/jij/lid', 'kroon', 'vip'],
    ['instellingen', 'Profiel en instellingen', '/game/jij/instellingen', 'tandwiel', '']
  ];

  const tegoed = () => (w.T && w.T.tegoed) || {};
  const R = () => OW.regels && OW.regels.rangen;
  function rangStand() {
    const xp = +tegoed().xp || 0;
    const r = R();
    const s = r.stand(xp);
    const van = r.stapBegin(s.rang, s.stap);
    const tot = s.volgendeXp;
    return { xp, rang: s.rang, naam: s.naam, stap: s.stap, van, tot, deel: Math.max(0, Math.min(1, (xp - van) / Math.max(1, tot - van))) };
  }
  const naam = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
  const tier = () => (w.T && w.T.tier) || 0;

  // ---------------------------------------------------------------- statusregels
  const training = { data: null, bezig: null };
  function haalTraining() {
    if (!training.bezig && R() && rangStand().rang >= 1) {
      training.bezig = OW.api.get('/api/training').then(a => { training.data = a; }, () => {})
        .finally(() => { training.bezig = null; OW.na(false); });
    }
  }
  let plek = null;
  function haalPlek() {
    if (OW.ranglijst) OW.ranglijst.mijnPlek().then(p => { plek = p; OW.na(false); }, () => {});
  }

  function status(id) {
    const t = TX().hub;
    if (id === 'lid') return { tekst: t.lid[tier()] || t.lid[0] };
    if (id === 'trainen' && training.data) {
      const bezig = (training.data.plekken || []).filter(x => x.bezig);
      const nu = OW.nu();
      if (bezig.some(x => x.bezig.klaar <= nu)) return { tekst: t.rijen.trainen, chip: t.trainenKlaar, chipKlasse: 'chip--geld' };
      if (bezig.length) return { tekst: t.trainenBezig(OW.tijd.klok(Math.min(...bezig.map(x => x.bezig.klaar)))) };
    }
    if (id === 'familie' && OW.familie && OW.familie.data()) {
      const d = OW.familie.data();
      const f = d.jij && d.jij.familie && d.families.find(x => x.id === d.jij.familie);
      if (f) return { tekst: OW.nu() >= d.periode.oorlogVan ? t.familieOorlog(f.naam) : t.familieIn(f.naam), wapen: f.id };
    }
    if (id === 'ranglijst' && plek) return { tekst: plek.geschat ? t.plekOngeveer(plek.plek) : t.plek(plek.plek, plek.van) };
    return { tekst: t.rijen[id] };
  }
  function statusSleutel() {
    const f = OW.familie && OW.familie.data();
    return [tier(), training.data ? JSON.stringify((training.data.plekken || []).map(x => x.bezig ? x.bezig.klaar : 0)) : '',
      f && f.jij ? f.jij.familie || '' : '', f ? OW.nu() >= f.periode.oorlogVan : false, plek ? plek.plek + '/' + plek.van : ''];
  }

  // ---------------------------------------------------------------- zoeken
  function zoekUit(q) {
    const t = TX();
    const rang = rangStand().rang;
    const woorden = q.toLowerCase().split(/\s+/).filter(Boolean);
    return t.index.filter(x => {
      const tekst = (x[1] + ' ' + x[4]).toLowerCase();
      return woorden.every(wd => tekst.includes(wd));
    }).map(x => ({ id: x[0], naam: x[1], naar: x[2], ico: x[3], dicht: x[5] != null && rang < x[5], vanaf: x[5] }));
  }
  const buiten = pad => !pad.startsWith('/game');

  function rijHtml(r) {
    const t = TX().hub;
    const nav = buiten(r.naar) ? '' : OW.ruw(' data-nav');
    return h`<li data-k="${r.id}"><a class="rij jij-rij${r.dicht ? ' is-dicht' : ''}" href="${r.naar}"${nav}>
      <span class="rij__icoon${r.kleur ? ' rij__icoon--' + r.kleur : ''}">${r.wapen && OW.familie ? OW.familie.wapen(r.wapen, 30) : ico(r.ico)}</span>
      <span class="rij__tekst"><span class="rij__titel">${r.naam}</span>${r.tekst ? h`<span class="rij__sub">${r.tekst}</span>` : ''}</span>
      ${r.dicht ? h`<span class="chip chip--slot">${ico('slot', 'ico ico--s')}${t.vanaf(R().RANGEN[r.vanaf].naam)}</span>` : ''}
      ${r.chip ? h`<span class="chip ${r.chipKlasse || 'chip--geld'}">${r.chip}</span>` : ''}
      ${ico(buiten(r.naar) ? 'extern' : 'pijl-r', 'ico rij__pijl')}</a></li>`;
  }

  function lijstHtml(q) {
    const t = TX().hub;
    q = q.trim();
    if (q) {
      const uit = zoekUit(q);
      if (!uit.length) {
        return h`<div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('zoek')}</span><h2 class="leeg__titel">${t.niets(q)}</h2><p>${t.nietsTekst}</p></div>`;
      }
      return h`<ul class="lijst jij-lijst" role="list" aria-label="${t.gevonden(uit.length)}">${uit.map(r => rijHtml(Object.assign(r, { tekst: r.dicht ? t.vanafLang(R().RANGEN[r.vanaf].naam) : '' })))}</ul>`;
    }
    const gratis = !tier();
    return h`<h2 class="vh">${t.onderdelen}</h2>
      <ul class="jij-tegels" role="list">${ONDERDELEN.map(([id, nm, naar, ic, kleur]) => {
        const s = status(id);
        return rijHtml({ id, naam: nm, naar, ico: ic, kleur, tekst: s.tekst, chip: s.chip, chipKlasse: s.chipKlasse, wapen: s.wapen });
      })}</ul>
      <h2 class="jij-verder">${t.verder}</h2>
      <ul class="lijst jij-lijst" role="list">
        ${rijHtml(stadRij(t, gratis))}
        ${rijHtml({ id: 'verhaal', naam: t.verhaal, naar: '/verhaal/start', ico: 'boek', tekst: t.verhaalSub })}
        ${rijHtml({ id: 'hulp', naam: t.hulp, naar: '/hulp', ico: 'info', tekst: t.hulpSub })}
      </ul>`;
  }

  // de Pixelstad: tot STAD_OPENT (gedeeld/regels/lid.js) de pagina "in aanbouw" op /game/stad, met de datum
  function stadRij(t, gratis) {
    const L = OW.regels && OW.regels.lid;
    const opent = L && +L.STAD_OPENT;
    if (opent && OW.nu() < opent) {
      const d = OW.tijd.delen(opent);
      return { id: 'stad', naam: t.stad, naar: '/game/stad', ico: 'stad', tekst: t.stadDicht(d.d, t.maandVol[d.m - 1]) };
    }
    return { id: 'stad', naam: t.stad, naar: '/game/stad', ico: 'stad', tekst: t.stadSub, chip: gratis ? 'VIP' : null, chipKlasse: 'chip--vip' };
  }

  // ---------------------------------------------------------------- bovenstuk
  function heldHtml() {
    const t = TX().hub, r = rangStand(), RG = R();
    const volgende = RG.RANGEN[r.rang + 1];
    const f = OW.familie && OW.familie.data();
    const mijnF = f && f.jij && f.jij.familie && f.families.find(x => x.id === f.jij.familie);
    const lid = tier();
    return h`<p class="jij-held__boven">${t.titel}</p>
      <h1 tabindex="-1" id="jij-t">${naam() || t.titel}</h1>
      <p class="jij-held__rang">${ico('ster', 'ico ico--s')}${t.rang(r.naam, r.stap, RG.STAPPEN)}</p>
      <div class="jij-held__meter">
        <div class="meter__rij"><span>${t.meter(r.xp - r.van, r.tot - r.van)}</span><b>${Math.round(r.deel * 100)}%</b></div>
        <div class="meter meter--messing meter--dik" aria-hidden="true"><i style="--w:${r.deel.toFixed(3)}"></i></div>
        <p class="jij-held__volgende">${volgende ? t.volgende(volgende.naam) : t.top}</p>
      </div>
      <div class="jij-held__chips">
        ${lid ? h`<span class="chip ${lid === 2 ? 'chip--hr' : 'chip--vip'}">${ico('kroon', 'ico ico--s')}${TX().lidNamen[lid]}</span>` : ''}
        ${OW.aanzien ? OW.aanzien.chip(OW.aanzien.mijn()) : ''}
        ${OW.opstart && OW.opstart.testfase ? h`<span class="chip chip--messing" data-testfase>Testversie</span>` : ''}
        <a class="chip jij-held__fam" href="/game/jij/familie" data-nav>${mijnF ? h`${OW.familie.wapen(mijnF.id, 18)}${mijnF.naam}` : h`${ico('familie', 'ico ico--s')}${t.geenFamilie}`}</a>
      </div>
      <a class="knop jij-held__knop" href="/game/jij/uitrusting" data-nav>${ico('hanger', 'ico ico--s')}${t.aanpassen}</a>`;
  }

  function geraamte() {
    const t = TX().hub;
    return h`<div class="jij-pagina">
      <section class="jij-held" aria-labelledby="jij-t">
        <canvas class="jij-held__beeld" width="1200" height="330" aria-hidden="true" data-eigen></canvas>
        <div class="jij-held__podium" aria-hidden="true"></div>
        <canvas class="jij-held__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
        <span data-vak="jij-beeld" hidden></span>
        <div class="jij-held__tekst" data-vak="jij-held"></div>
      </section>
      <div class="jij-zoek" role="search">
        <label class="vh" for="jij-zoek">${t.zoekLabel}</label>${ico('zoek', 'ico jij-zoek__ico')}
        <input class="invoer jij-zoek__veld" id="jij-zoek" type="search" autocomplete="off" spellcheck="false" placeholder="${t.zoek}"
          data-actie-input="jij-q" data-actie-keydown="jij-q-toets" aria-describedby="jij-zoek-tip">
        <kbd class="jij-zoek__toets" id="jij-zoek-tip" aria-label="${t.zoekTip}">/</kbd>
      </div>
      <p class="vh" aria-live="polite" data-vak="jij-tel"></p>
      <div class="jij-inhoud" data-vak="jij-lijst"></div>
    </div>`;
  }

  OW.pagina('jij', {
    pad: '/game/jij', titel: 'Jij',
    bouw(root, p) {
      if (!TX()) { p.vak(root, () => !!TX(), () => ''); return; }
      p.ui.q = '';
      OW.morph(root, geraamte().html);
      p.vak('jij-held', () => { const r = rangStand(); const f = OW.familie && OW.familie.data(); return [r.rang, r.stap, r.xp, tier(), naam(), f && f.jij ? f.jij.familie || '' : '', OW.aanzien ? JSON.stringify(OW.aanzien.mijn()) : '']; }, heldHtml);
      p.vak('jij-lijst', () => [p.ui.q.trim(), rangStand().rang].concat(statusSleutel()), () => lijstHtml(p.ui.q));
      p.vak('jij-tel', () => p.ui.q.trim(), () => { const q = p.ui.q.trim(); if (!q) return ''; const n = zoekUit(q).length; return n ? TX().hub.gevonden(n) : TX().hub.niets(q); });
      const beeld = root.querySelector('.jij-held__beeld');
      const pop = root.querySelector('.jij-held__pop');
      p.vak('jij-beeld', () => [document.documentElement.getAttribute('data-dagdeel') || '', w.S && w.S.profiel && w.S.profiel.char ? JSON.stringify(w.S.profiel.char) : '', OW.leeftijd ? OW.leeftijd.trapNu() : ''], () => {
        if (OW.straatbeeld) OW.straatbeeld.teken(beeld, { zaad: 19 });
        if (OW.schil && OW.schil.tekenPersoon) { try { OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 420 }).catch(() => {}); } catch (e) { pop.hidden = true; } }
        return '';
      });
      p.actie('jij-q', (arg, el) => { p.ui.q = String((el && el.value) || '').slice(0, 40); });
      p.actie('jij-q-toets', (arg, el, e) => {
        if (e.code === 'Escape' && el.value) { e.preventDefault(); el.value = ''; p.ui.q = ''; return; }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          const eerste = root.querySelector('.jij-inhoud a.rij');
          if (eerste) eerste.click();
          return;
        }
        if (e.code === 'ArrowDown') {
          const eerste = root.querySelector('.jij-inhoud a.rij');
          if (eerste) { e.preventDefault(); eerste.focus(); }
        }
      });
      p.toets(opToets);
      haalTraining();
      if (OW.familie) OW.familie.haal().catch(() => {});
      haalPlek();
    }
  });

  // pijlen binnen de lijst van Jij, en / om te zoeken (aangemeld met p.toets in bouw; weg bij het verlaten)
  function opToets(e) {
    const doel = e.target;
    const typt = doel && (doel.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(doel.tagName));
    if (e.key === '/' && !typt && !e.ctrlKey && !e.metaKey && !e.altKey && !(w.MG && w.MG.bezig) && !(OW.venster && OW.venster.open)) {
      const veld = document.getElementById('jij-zoek');
      if (veld) { e.preventDefault(); veld.focus(); veld.select(); }
      return;
    }
    if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && doel && doel.matches && doel.matches('.jij-inhoud a.rij')) {
      const alle = Array.from(document.querySelectorAll('.jij-inhoud a.rij'));
      const i = alle.indexOf(doel) + (e.code === 'ArrowDown' ? 1 : -1);
      e.preventDefault();
      if (i < 0) { const veld = document.getElementById('jij-zoek'); if (veld) veld.focus(); return; }
      if (alle[i]) alle[i].focus();
    }
  }
})(globalThis);
