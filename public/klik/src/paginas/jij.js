/* paginas/jij.js (M2-20; eenvoudronde 19 december, pakket Jij): de pagina Jij op /game/jij, de kaart van het hele spel.
 *
 * Van boven naar onder: de grote kop JIJ in de kleur van de plek; je personage met naam, rang en lidlabel in één compact
 * blok (hooguit 220 px op de telefoon); dan het raster met elke plek van het spel die voor jou open is, in groepen met een
 * eigen kleur zoals Meer in het oude spel. Elke tegel heeft een naam, een pictogram en één regel stand uit echte gegevens
 * ("4 stuks aan", "klaar over 0:40", "#13"). Wat nog dicht is staat als hooguit één rij dichte tegels met de rang waarop
 * het opengaat; de rest niet. Onderaan zoeken naar alles in het spel, ook wat dieper zit (kliniek, codes, roulette).
 *
 * Gegevens: T en S (geld, energie, bajes, bezit, lid), OW.klussen (wat nu kan), OW.kleding (wat je draagt), OW.doelen,
 * en bij het openen GET /api/training, /api/klusje, /api/autos en /api/huurmoord (alleen als die plek open is),
 * OW.familie.haal() en OW.ranglijst.mijnPlek(). Zolang iets er niet is, staat de vaste regel er, zodat niets verspringt.
 * Toetsen: / zet de focus in het zoekveld (niet als je al typt of een spel speelt), Enter gaat naar de eerste uitkomst,
 * pijl omlaag naar de lijst, Escape maakt het veld leeg.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.jij) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // ---------------------------------------------------------------- de plekken
  // Dezelfde grenzen als de schil (ui/schil.js) en Misdaden (paginas/straat-klussen.js, BLOKKEN).
  const R_BANK = () => (OW.regels && OW.regels.bank && OW.regels.bank.SPAAR.vanafRang) || 2;   // Loopjongen
  const R_TRAIN = () => (OW.regels && OW.regels.vaardigheid && OW.regels.vaardigheid.TRAINING.VANAF_RANG) || 1;
  const R_FAM = () => {                                   // de eerste familie waar je bij kunt
    const F = OW.data && OW.data.families;
    return F && F.FAMILIES ? Math.min(...F.FAMILIES.map(f => f.vanafRang)) : 2;
  };
  const GROEPEN = ['misdaden', 'casino', 'geld', 'leven', 'macht', 'overig'];
  // [id, pad, icoon, groep, vanaf rang]
  const PLEKKEN = [
    ['klussen', '/game/straat/klussen', 'straat', 'misdaden', 0],
    ['werk', '/game/straat/werk', 'zak', 'misdaden', 0],
    ['autos', '/game/straat/autos', 'auto', 'misdaden', 3],
    ['huurmoord', '/game/straat/huurmoord', 'vizier', 'misdaden', 10],
    ['bajes', '/game/bajes', 'tralies', 'misdaden', 0],
    ['casino', '/game/casino', 'casino', 'casino', 2],
    ['bank', '/game/geld/bank', 'bank', 'geld', R_BANK],
    ['beurs', '/game/geld/beurs', 'beleggen', 'geld', 3],
    ['bezit', '/game/geld/bezit', 'zaak', 'geld', R_BANK],
    ['witwassen', '/game/geld/witwassen', 'witwassen', 'geld', R_BANK],
    ['uitrusting', '/game/jij/uitrusting', 'hanger', 'leven', 0],
    ['uiterlijk', '/game/jij/uiterlijk', 'pet', 'leven', 0],
    ['trainen', '/game/jij/trainen', 'halter', 'leven', R_TRAIN],
    ['familie', '/game/jij/familie', 'familie', 'macht', R_FAM],
    ['ranglijst', '/game/jij/ranglijst', 'trofee', 'macht', 0],
    ['doelen', '/game/jij/doelen', 'doel', 'macht', 0],
    ['lid', '/game/jij/lid', 'kroon', 'overig', 0],
    ['instellingen', '/game/jij/instellingen', 'tandwiel', 'overig', 0],
    ['stad', '/game/stad', 'stad', 'overig', 0],
    ['verhaal', '/verhaal/start', 'boek', 'overig', 0],
    ['hulp', '/hulp', 'info', 'overig', 0]
  ];
  const STRAKS_MAX = 3;                                    // dichte tegels: hooguit één rij
  const vanafVan = x => (typeof x === 'function' ? x() : x);

  const tegoed = () => (w.T && w.T.tegoed) || {};
  const R = () => OW.regels && OW.regels.rangen;
  const rangNu = () => R().stand(+tegoed().xp || 0).rang;
  const naam = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
  const tier = () => (w.T && w.T.tier) || 0;
  const euro = c => OW.geld.tekst(Math.max(0, +c || 0), { soort: 'bezit', ruimte: 'krap' });
  const casinoMag = () => !(OW.casino && OW.casino.mag && !OW.casino.mag());

  // ---------------------------------------------------------------- gegevens die de pagina zelf ophaalt
  const srv = { training: null, werk: null, autos: null, huurmoord: null, plek: null };
  function haal(sleutel, pad) {
    OW.api.get(pad).then(a => { srv[sleutel] = a; OW.na(false); }, () => {});
  }
  function haalAlles() {
    const r = rangNu();
    if (r >= R_TRAIN()) haal('training', '/api/training');
    haal('werk', '/api/klusje');
    if (r >= 3) haal('autos', '/api/autos');
    if (r >= 10) haal('huurmoord', '/api/huurmoord');
    if (OW.familie) OW.familie.haal().catch(() => {});
    if (OW.ranglijst) OW.ranglijst.mijnPlek().then(p => { srv.plek = p; OW.na(false); }, () => {});
    if (OW.doelen && OW.doelen.haal) OW.doelen.haal('d').catch(() => {});
  }

  // ---------------------------------------------------------------- de stand per tegel
  // {tekst, tot (ms, als afteller achter de tekst), let (true: er wacht iets op je)}
  function klussenStand(t) {
    const K = OW.klussen;
    if (!K || !OW.regels.misdaden) return { tekst: t.klussen };
    const i = K.info();
    if (i.cel) return { tekst: t.vast, let: true };
    let n = 0, eerst = Infinity;
    for (const k of OW.regels.misdaden.KLUSSEN) {
      if (k.rang > i.rang) continue;
      const d = K.doel(k, i);
      if (d.kan) n++;
      else if (d.reden && d.reden.tot > i.nu) eerst = Math.min(eerst, d.reden.tot);
    }
    if (n) return { tekst: t.klussenKan(n) };
    return eerst < Infinity ? { tekst: t.klussenWacht, tot: eerst } : { tekst: t.klussen };
  }
  function celTot() {
    const b = (w.T && w.T.bron) || {}, j = (w.T && w.T.justitie) || {};
    const tot = (b.cel && b.cel.tot) || j.cel_tot || 0;
    return tot > OW.nu() ? tot : 0;
  }
  function stand(id) {
    const t = TX().hub.stand, nu = OW.nu();
    const tg = tegoed(), wit = (w.T && w.T.wit) || {};
    switch (id) {
      case 'klussen': return klussenStand(t);
      case 'werk': {
        const d = srv.werk;
        if (!d) return { tekst: t.werk };
        const lopend = d.lopend || [];
        if (lopend.some(l => l.klaar <= nu)) return { tekst: t.werkKlaar, let: true };
        if (lopend.length) return { tekst: t.werkBezig, tot: Math.min(...lopend.map(l => l.klaar)) };
        return { tekst: t.werkLoon(euro(d.loonPerUur)) };
      }
      case 'autos': {
        const d = srv.autos;
        return d && d.garage ? { tekst: t.garage(d.garage.bezet, d.garage.max) } : { tekst: t.autos };
      }
      case 'huurmoord': {
        const d = srv.huurmoord;
        if (!d) return { tekst: t.huurmoord };
        if (d.opdracht) return { tekst: t.opdracht, let: true };
        return { tekst: t.contracten((d.contracten || []).filter(c => c.open).length) };
      }
      case 'bajes': { const c = celTot(); return c ? { tekst: t.celTot, tot: c, let: true } : { tekst: t.vrij }; }
      case 'casino': return { tekst: t.spellen(OW.casino && OW.casino.lobby ? OW.casino.lobby.IDS.length : 12) };
      case 'bank': return { tekst: t.bank(euro((+tg.bank || 0) + (+wit.spaar || 0) + (+wit.deposito || 0))) };
      case 'beurs': return { tekst: +wit.beleggen > 0 ? t.belegd(euro(wit.beleggen)) : t.nietsBelegd };
      case 'bezit': return { tekst: t.bezit(((w.T && w.T.bezit) || []).length) };
      case 'witwassen': return { tekst: t.zwart(euro(tg.zwart)) };
      case 'uitrusting': {
        const k = OW.kleding && OW.kleding.stand();
        return { tekst: t.stuks(k && k.aan ? Object.keys(k.aan).filter(p => k.aan[p]).length : 0) };
      }
      case 'uiterlijk': {
        const ch = w.S && w.S.profiel && w.S.profiel.char, E = OW.teksten.eersteDag;
        if (!ch || !OW.Persoon || !E || !E.namen) return { tekst: TX().hub.namen.uiterlijk };
        const k = OW.Persoon.keuzes(ch);
        return { tekst: t.uiterlijk(E.namen.snit[k.snit] || k.snit, E.namen.baard[k.baard] || k.baard) };
      }
      case 'trainen': {
        const d = srv.training;
        const bezig = d ? (d.plekken || []).filter(x => x.bezig) : [];
        if (bezig.some(x => x.bezig.klaar <= nu)) return { tekst: t.trainenKlaar, let: true };
        if (bezig.length) return { tekst: t.trainenBezig, tot: Math.min(...bezig.map(x => x.bezig.klaar)) };
        const b = (w.T && w.T.bron) || {};
        return { tekst: t.gezond(typeof b.gezondheid === 'number' ? Math.round(b.gezondheid) : 100) };
      }
      case 'familie': {
        const d = OW.familie && OW.familie.data();
        const f = d && d.jij && d.jij.familie && d.families.find(x => x.id === d.jij.familie);
        return f ? { tekst: f.naam, wapen: f.id } : { tekst: t.familie };
      }
      case 'ranglijst': {
        const p = srv.plek;
        return p ? { tekst: p.geschat ? t.plekOngeveer(p.plek) : t.plek(p.plek) } : { tekst: t.ranglijst };
      }
      case 'doelen': {
        const s = OW.doelen && OW.doelen.stand ? OW.doelen.stand() : null;
        if (!s) return { tekst: t.doelen };
        return s.ophalen ? { tekst: t.doelenOphalen, let: true } : { tekst: t.doelenStand(s.af, s.n) };
      }
      case 'lid': {
        const tt = w.T && w.T.tier_tot;
        if (tier() && tt) { const d = OW.tijd.delen(tt); return { tekst: t.lidTot(t.lid[tier()], d.d + ' ' + TX().maanden[d.m - 1]) }; }
        return { tekst: t.lid[tier()] || t.lid[0] };
      }
      case 'instellingen': return { tekst: t.thema[document.documentElement.getAttribute('data-thema') === 'dag' ? 'dag' : 'nacht'] };
      case 'stad': {
        const L = OW.regels && OW.regels.lid, opent = L && +L.STAD_OPENT;
        if (opent && nu < opent) { const d = OW.tijd.delen(opent); return { tekst: t.stadDicht(d.d, TX().hub.maandVol[d.m - 1]) }; }
        return { tekst: tier() ? t.stadOpen : t.stadLid };
      }
      default: return { tekst: t[id] || '' };
    }
  }

  // het raster: open plekken per groep, en hooguit één rij met wat het eerst opengaat
  function model() {
    const rang = rangNu();
    const open = [], dicht = [];
    for (const [id, pad, ic, groep, v] of PLEKKEN) {
      if (id === 'casino' && !casinoMag()) continue;
      const vanaf = vanafVan(v);
      if (rang >= vanaf) open.push(Object.assign({ id, pad, ico: ic, groep }, stand(id)));
      else dicht.push({ id, pad, ico: ic, groep, vanaf });
    }
    dicht.sort((a, b) => a.vanaf - b.vanaf);
    return { groepen: GROEPEN.map(g => ({ id: g, tegels: open.filter(x => x.groep === g) })).filter(g => g.tegels.length),
      straks: dicht.slice(0, STRAKS_MAX) };
  }
  const modelSleutel = m => JSON.stringify(m);

  const buiten = pad => !pad.startsWith('/game');
  function tegelHtml(x) {
    const t = TX().hub;
    const nav = buiten(x.pad) ? '' : OW.ruw(' data-nav');
    return h`<li><a class="jij-tegel${x.let ? ' is-let' : ''}" href="${x.pad}"${nav} data-k="${x.id}">
      <span class="jij-tegel__ico">${x.wapen && OW.familie ? OW.familie.wapen(x.wapen, 22) : ico(x.ico)}</span>
      <b class="jij-tegel__naam">${t.namen[x.id]}</b>
      <span class="jij-tegel__stand">${x.tekst}${x.tot ? h` ${OW.tot(x.tot)}` : ''}</span></a></li>`;
  }
  function dichtHtml(x) {
    const t = TX().hub;
    // een tik zegt in één regel vanaf welke rang het kan en hoeveel XP je nog nodig hebt
    return h`<li><button type="button" class="jij-tegel is-dicht" data-k="${x.id}" data-groep="${x.groep}" data-actie="jij-dicht" data-arg="${x.id}|${x.vanaf}">
      <span class="jij-tegel__ico">${ico('slot')}</span>
      <b class="jij-tegel__naam">${t.namen[x.id]}</b>
      <span class="jij-tegel__stand">${t.vanaf(R().RANGEN[x.vanaf].naam)}</span></button></li>`;
  }
  function groepHtml(id, titel, tegels, teken) {
    const n = Math.min(3, tegels.length), nb = Math.min(6, tegels.length);
    return h`<section class="jij-groep" data-groep="${id}" style="--n:${n};--nb:${nb}" aria-labelledby="jij-g-${id}">
      <h2 class="jij-groep__kop" id="jij-g-${id}">${titel}</h2>
      <ul class="jij-groep__tegels" role="list">${tegels.map(teken)}</ul></section>`;
  }
  function rasterHtml(m) {
    const t = TX().hub;
    return h`${m.groepen.map(g => groepHtml(g.id, t.groepen[g.id], g.tegels, tegelHtml))}
      ${m.straks.length ? groepHtml('straks', t.straks, m.straks, dichtHtml) : ''}`;
  }

  // ---------------------------------------------------------------- zoeken
  function zoekUit(q) {
    const t = TX();
    const rang = rangNu();
    const woorden = q.toLowerCase().split(/\s+/).filter(Boolean);
    return t.index.filter(x => {
      const tekst = (x[1] + ' ' + x[4]).toLowerCase();
      return woorden.every(wd => tekst.includes(wd));
    }).filter(x => x[0] !== 'casino' && x[0] !== 'roulette' && x[0] !== 'blackjack' || casinoMag())
      .map(x => ({ id: x[0], naam: x[1], naar: x[2], ico: x[3], dicht: x[5] != null && rang < x[5], vanaf: x[5] }));
  }
  function rijHtml(r) {
    const t = TX().hub;
    const nav = buiten(r.naar) ? '' : OW.ruw(' data-nav');
    return h`<li data-k="${r.id}"><a class="rij jij-rij${r.dicht ? ' is-dicht' : ''}" href="${r.naar}"${nav}>
      <span class="rij__icoon">${ico(r.ico)}</span>
      <span class="rij__tekst"><span class="rij__titel">${r.naam}</span>${r.dicht ? h`<span class="rij__sub">${t.vanafLang(R().RANGEN[r.vanaf].naam)}</span>` : ''}</span>
      ${r.dicht ? h`<span class="chip chip--slot">${ico('slot', 'ico ico--s')}${t.vanaf(R().RANGEN[r.vanaf].naam)}</span>` : ''}
      ${ico(buiten(r.naar) ? 'extern' : 'pijl-r', 'ico rij__pijl')}</a></li>`;
  }
  function uitkomstHtml(q) {
    const t = TX().hub;
    q = q.trim();
    if (!q) return '';
    const uit = zoekUit(q);
    if (!uit.length) return h`<div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('zoek')}</span><h2 class="leeg__titel">${t.niets(q)}</h2><p>${t.nietsTekst}</p></div>`;
    return h`<ul class="lijst jij-lijst" role="list" aria-label="${t.gevonden(uit.length)}">${uit.map(rijHtml)}</ul>`;
  }

  // ---------------------------------------------------------------- jij zelf: personage, naam, rang en lidlabel
  function heldHtml() {
    const t = TX(), r = R().RANGEN[rangNu()];
    const lid = tier();
    return h`<p class="jij-held__naam">${naam()}</p>
      <p class="jij-held__rang">${r.naam}</p>
      <div class="jij-held__chips">
        <span class="chip ${lid === 2 ? 'chip--hr' : lid ? 'chip--vip' : ''}" data-lid>${lid ? ico('kroon', 'ico ico--s') : ''}${t.lidNamen[lid]}</span>
        ${OW.aanzien ? OW.aanzien.chip(OW.aanzien.mijn()) : ''}
        ${OW.opstart && OW.opstart.testfase ? h`<span class="chip chip--messing" data-testfase>Testversie</span>` : ''}
      </div>`;
  }

  function geraamte() {
    const t = TX().hub;
    return h`<div class="jij-pagina">
      <header class="plekkop jij-kop"><h1 tabindex="-1" id="jij-t">${t.titel}</h1></header>
      <section class="jij-held" aria-label="${naam() || t.titel}">
        <canvas class="jij-held__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
        <span data-vak="jij-beeld" hidden></span>
        <div class="jij-held__tekst" data-vak="jij-held"></div>
      </section>
      <h2 class="vh">${t.raster}</h2>
      <div class="jij-raster" data-vak="jij-raster"></div>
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
      p.vak('jij-held', () => [rangNu(), tier(), naam(), OW.aanzien ? JSON.stringify(OW.aanzien.mijn()) : ''], heldHtml);
      let m = null;
      p.vak('jij-raster', () => { m = model(); return modelSleutel(m); }, () => rasterHtml(m || model()));
      p.vak('jij-lijst', () => [p.ui.q.trim(), rangNu()], () => uitkomstHtml(p.ui.q));
      p.vak('jij-tel', () => p.ui.q.trim(), () => { const q = p.ui.q.trim(); if (!q) return ''; const n = zoekUit(q).length; return n ? TX().hub.gevonden(n) : TX().hub.niets(q); });
      const pop = root.querySelector('.jij-held__pop');
      p.vak('jij-beeld', () => [w.S && w.S.profiel && w.S.profiel.char ? JSON.stringify(w.S.profiel.char) : '', OW.leeftijd ? OW.leeftijd.trapNu() : ''], () => {
        if (OW.schil && OW.schil.tekenPersoon) { try { OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 420 }).catch(() => {}); } catch (e) { pop.hidden = true; } }
        return '';
      });
      p.actie('jij-dicht', arg => {
        const [id, vanaf] = String(arg).split('|'), r = R().RANGEN[+vanaf], t = TX().hub;
        if (!r) return;
        const nog = Math.max(0, r.xp - (+tegoed().xp || 0));
        OW.meld({ soort: 'info', titel: t.dichtUitleg(t.namen[id] || id, r.naam, nog.toLocaleString('nl-NL')), postvak: false });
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
      haalAlles();
    }
  });

  // pijlen binnen de uitkomsten, en / om te zoeken (aangemeld met p.toets in bouw; weg bij het verlaten)
  function opToets(e) {
    const doel = e.target;
    const typt = doel && (doel.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(doel.tagName));
    if (e.key === '/' && !typt && !e.ctrlKey && !e.metaKey && !e.altKey && !(w.MG && w.MG.bezig) && !(OW.venster && OW.venster.open)) {
      const veld = document.getElementById('jij-zoek');
      if (veld) { e.preventDefault(); veld.focus({ preventScroll: true }); veld.scrollIntoView({ block: 'center' }); veld.select(); }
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
