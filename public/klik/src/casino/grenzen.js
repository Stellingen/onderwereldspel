/* casino/grenzen.js (M4-05, ontwerp 07 v2 §7, FEITEN §4 en §6): verantwoord spelen in het casino.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Staat in de bundel `klik` (na lobby.js): de router moet het pad /game/casino/grenzen bij het opstarten kennen. De stijl
 * zit in css/grenzen.css (bundel casino) en komt mee met C.laad().
 *
 *   - Leeftijd: onder de 18 (OW.opstart.ik.casino === false) is het casino weg uit het menu (lobby.js) en geeft elke
 *     casinopagina alleen een nette weigering. De server weigert elke route met 403 leeftijd.
 *   - Eerste bezoek: C.grenzen.eersteBezoekHtml() met de eerlijke uitleg en de echte terugbetaling per spel. De knop
 *     "Naar het casino" heeft data-lobby-bevestig; lobby.js stuurt POST /api/casino/bevestig.
 *   - Dicht: C.grenzen.dichtHtml(sp) bij pauze, voor altijd uit of te lage rang.
 *   - Pagina /game/casino/grenzen: vandaag, eigen grenzen (verlies per dag, inzet per ronde, speeltijd per dag, herinnering),
 *     pauze (1 uur, 24 uur, 7 dagen, 30 dagen) en het casino voor altijd uit. Strenger werkt meteen, ruimer na 24 uur.
 *     De server dwingt alles af (POST /api/casino/{grenzen,pauze,uit}); deze pagina toont alleen.
 *   - Herinnering: na je ingestelde speeltijd (standaard 60 min) en één keer na 2 uur een vraag met je netto deze sessie,
 *     "Stoppen" en "Doorgaan". Eén setTimeout op het volgende moment, alleen op een casinopad.
 *   - C.pag: kleine gedeelde stukken voor de casinopagina's van M4-05 tot M4-07 (kop, wachten, weigering, tijden).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const REGEL = 'Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen.';
  const HULP = 'Merk je dat spelen je meer kost dan plezier oplevert, ook met spelgeld? Praten over gokken kan op openovergokken.nl.';
  const MIN = 60000, UUR = 60 * MIN, DAG = 24 * UUR;
  const nu = () => OW.nu();
  // tot op de cent als het geen hele euro's zijn, gelijk aan de statistieken (geen euro verschil door afronden)
  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'gewoon', centen: Math.round(c) % 100 !== 0 }, o || {}));
  const mag = () => (C.mag ? C.mag() : !(OW.opstart && OW.opstart.ik && OW.opstart.ik.casino === false));

  // ---------------------------------------------------------------- tijden in gewone woorden
  const WEEKDAG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
  const MAAND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const T = () => OW.tijd;
  function kalender(ms) {                    // kalenderdag in Amsterdam als getal (j·10000 + m·100 + d)
    const d = T().delen(ms);
    return d.j * 10000 + d.m * 100 + d.d;
  }
  // "vandaag 14:00", "morgen 09:30", "zaterdag 14:00", "zaterdag 19 december 14:00"
  function wanneer(ms) {
    const d = T().delen(ms), k = kalender(ms), n = nu();
    const vandaag = kalender(n), morgen = kalender(n + DAG);
    const klok = T().klok(ms);
    if (k === vandaag) return 'vandaag ' + klok;
    if (k === morgen) return 'morgen ' + klok;
    const wd = WEEKDAG[d.wd % 7];
    if (ms - n < 6 * DAG) return wd + ' ' + klok;
    return wd + ' ' + d.d + ' ' + MAAND[d.m - 1] + ' ' + klok;
  }
  function datum(ms) { const d = T().delen(ms); return d.d + ' ' + MAAND[d.m - 1] + ' ' + d.j; }
  // casino uit: vanaf wanneer weer aanzetten via hulp kan (weer_aan_vanaf van de server: uit_sinds + 7 dagen)
  function weerAan(sp) {
    return sp.weer_aan_vanaf ? (sp.weer_aan_vanaf > nu() ? `Weer aanzetten kan alleen via hulp, vanaf ${datum(sp.weer_aan_vanaf)}.` : 'Weer aanzetten kan alleen via hulp.')
      : 'Weer aanzetten kan alleen via hulp, en pas na minstens 7 dagen.';
  }
  function minuten(m) {
    if (m < 60) return m + ' min';
    const u = Math.floor(m / 60), r = m % 60;
    return u + ' uur' + (r ? ' ' + r + ' min' : '');
  }

  // ---------------------------------------------------------------- gedeelde pagina-onderdelen (M4-05 tot M4-07)
  // Spellen, Casinokaart en Grenzen staan al in de tabs van de plek Casino; hier wat daar niet staat
  const NAV = [['/game/casino/stats', 'Statistieken', 'daling'], ['/game/casino/eerlijk', 'Eerlijk spel', 'schild'], ['/game/casino/grenzen', 'Grenzen', 'slot'],
    ['/game/casino/kaart', 'Kaart', 'fiche']];
  function kopHtml(titel, zin, pad, beeld) {
    return h`<header class="cpag__kop">
      ${beeld ? h`<span class="cpag__beeld" aria-hidden="true">${ico(beeld)}</span>` : ''}
      <div class="cpag__titels"><h1 tabindex="-1">${titel}</h1>${zin ? h`<p>${zin}</p>` : ''}</div>
    </header>
    <nav class="cpag__nav" aria-label="Casino">${NAV.filter(([p]) => p !== pad).map(([p, n, i]) => h`<a href="${p}" data-nav>${ico(i, 'ico ico--s')}<span>${n}</span></a>`)}</nav>`;
  }
  function geenToegang(root) {
    OW.morph(root, h`<div class="stapel stapel--ruim"><header class="paginakop"><div><h1 tabindex="-1">Casino</h1></div></header>
      <section class="kaart leeg"><span class="leeg__ico">${ico('slot')}</span><h2 class="leeg__titel">Het casino is voor 18 jaar en ouder</h2>
      <p>De rest van het spel speel je gewoon.</p><a class="knop" href="/game" data-nav>Naar Start</a></section></div>`.html);
  }
  function wachtHtml() {
    return h`<div class="casino-wacht"><p class="vh">Even geduld, we halen je gegevens op.</p>
      <div class="skelet" style="block-size:72px"></div><div class="skelet" style="block-size:140px"></div><div class="skelet" style="block-size:220px"></div></div>`;
  }
  function kapotHtml(tekst, pad) {
    return h`<section class="kaart leeg"><span class="leeg__ico">${ico('info')}</span><h2 class="leeg__titel">Dit deel gaat niet open</h2>
      <p>${tekst || 'Er ging iets mis bij het laden. Probeer het nog eens.'}</p><a class="knop" href="${pad || '/game/casino'}" data-nav>Opnieuw proberen</a></section>`;
  }
  /*
   * Een casinopagina openen: 18+, casinostijl en casino-data laden, speler halen; daarna tekent het vak met teken().
   *   C.pag.open(root, p, { pad, sleutel(), teken(), klaar(doos), extra: 'eerlijk' })
   * Geeft een object { doos, ververs() } of null bij geen toegang.
   */
  function openPagina(root, p, o) {
    if (!mag()) { geenToegang(root); return null; }
    OW.morph(root, '<div class="cpag" data-vak="cpag"></div>');
    const doos = root.firstElementChild;
    const st = { klaar: false, fout: null, doos };
    const sleutel = () => (st.fout ? 'fout:' + st.fout : !st.klaar ? 'wacht' : 'ok|' + o.sleutel());
    const teken = () => (st.fout ? kapotHtml(st.fout, o.pad) : !st.klaar ? wachtHtml() : o.teken());
    p.vak(doos, sleutel, teken);
    Promise.all([C.laad(o.extra), C.haalSpeler(true)]).then(([ok]) => {
      if (!doos.isConnected) return;
      if (!ok) st.fout = 'Het casino gaat niet open. Probeer het nog eens.';
      st.klaar = true;
      OW.na(false);
      if (!st.fout && o.klaar) o.klaar(doos);
    }).catch(e => {
      if (e && e.status === 403) { geenToegang(root); return; }
      st.fout = (e && e.message) || 'Er ging iets mis. Probeer het nog eens.';
      OW.na(false);
    });
    // drukbeeld meteen bij aanraken (de actie volgt bij click, ook met het toetsenbord)
    doos.addEventListener('pointerdown', e => { const b = e.target.closest('button,.knop,a'); if (b) b.classList.add('is-druk'); });
    const los = () => { for (const b of doos.querySelectorAll('.is-druk')) b.classList.remove('is-druk'); };
    doos.addEventListener('pointerup', los);
    doos.addEventListener('pointercancel', los);
    doos.addEventListener('pointerleave', los);
    st.ververs = () => OW.na(false);
    return st;
  }
  // een knop bezig zetten tot de belofte klaar is (zichtbaar in dezelfde handler)
  function bezig(knop, belofte) {
    if (knop) knop.setAttribute('aria-busy', 'true');
    return Promise.resolve(belofte).finally(() => { if (knop) knop.removeAttribute('aria-busy'); });
  }
  C.pag = { kopHtml, geenToegang, wachtHtml, open: openPagina, wanneer, datum, minuten, bezig, geld, ico, REGEL, HULP };

  // ---------------------------------------------------------------- foutcodes in gewone zinnen
  function zin(f) {
    const l = (f && f.lijf) || {};
    switch (f && f.code) {
      case 'pauze': return l.tot ? `Je casino is dicht tot ${wanneer(l.tot)}. Eerder openen kan niet.` : 'Je casino is dicht tot het einde van je pauze.';
      case 'uit': return 'Je hebt het casino uitgezet. Weer aanzetten kan alleen via hulp, na minstens 7 dagen.';
      case 'speeltijd': return `Je speeltijd voor vandaag zit erop (${minuten(l.grens || 0)}). Morgen om 05:00 kun je weer spelen.`;
      case 'dagverlies_vol': return l.eigen ? `Je hebt je eigen verliesgrens van ${geld(l.grens)} voor vandaag bereikt. Morgen om 05:00 kun je weer spelen.`
        : 'Je kunt vandaag niet meer verliezen. Morgen om 05:00 kun je weer spelen.';
      case 'leeftijd': return 'Het casino is voor 18 jaar en ouder.';
      default: return (f && f.message) || 'Er ging iets mis. Probeer het nog eens.';
    }
  }

  // ---------------------------------------------------------------- eerste bezoek en dicht (vroeger in lobby.js)
  function terugTekst(rtp) {
    const c = Math.round(rtp);              // rtp in basispunten = centen per € 100
    return '€\u00a0' + Math.floor(c / 100) + (c % 100 ? ',' + String(c % 100).padStart(2, '0') : '');
  }
  function eersteBezoekHtml() {
    const spellen = (C.data ? C.data.SPELLEN : []).filter(s => s.rtp > 0).slice().sort((a, b) => b.rtp - a.rtp);
    return h`<div class="lobby lobby--ingang"><section class="vg-ingang" aria-labelledby="vg-in-t">
      <div class="vg-ingang__kop">
        ${C.covers ? h`<img class="vg-ingang__beeld" src="${C.covers.url('sfeer')}" alt="" width="1600" height="400">` : ''}
        <div class="vg-ingang__titel"><p class="vg-ingang__boven">18+ · alleen spelgeld</p><h1 id="vg-in-t" tabindex="-1">Welkom in Casino Royaal</h1></div>
      </div>
      <div class="vg-ingang__lijf">
        <p class="vg-ingang__intro">Voor je naar binnen gaat, zo zit het hier.</p>
        <ul class="vg-punten" role="list">
          <li>${ico('munt', 'ico vg-punten__ico')}<div><h2>Je speelt met spelgeld</h2><p>Het casino is voor 18 jaar en ouder. Je speelt met spelgeld. Dat heeft geen waarde: je kunt het niet kopen, niet uitbetalen en niet aan iemand anders geven.</p></div></li>
          <li>${ico('schild', 'ico vg-punten__ico')}<div><h2>Er is niets echts te winnen</h2><p>Wat je hier wint blijft spelgeld in het spel. Je kunt niets opnemen, ook niet met een lidmaatschap. Een lidmaatschap verandert niets aan je kansen.</p></div></li>
          <li>${ico('daling', 'ico vg-punten__ico')}<div><h2>Het huis wint op de lange duur</h2><p>Elk spel betaalt gemiddeld minder uit dan je inzet. Van elke ${geld(10000)} inzet krijg je over veel rondes terug:</p>
            <ul class="vg-rtp" role="list">${spellen.map(s => h`<li><span>${s.naam}</span><b>${terugTekst(s.rtp)}</b></li>`)}</ul>
            <p class="vg-klein">In één sessie kan het veel meer of veel minder zijn. Dat is toeval, geen kunst.</p></div></li>
          <li>${ico('slot', 'ico vg-punten__ico')}<div><h2>Jij bepaalt de grenzen</h2><p>Stel een verliesgrens, inzetgrens of speeltijd in, neem pauze of zet het casino helemaal uit. Dat kan altijd onder Grenzen.</p></div></li>
        </ul>
        <p class="vg-klein">${HULP}</p>
        <div class="knoppen knoppen--vol vg-ingang__knoppen"><a class="knop knop--groot" href="/game" data-nav>Liever niet</a><button type="button" class="knop knop--hoofd knop--groot" data-lobby-bevestig>Naar het casino</button></div>
      </div>
    </section></div>`;
  }
  function dichtHtml(sp) {
    let titel = 'Het casino is dicht', tekst = '', extra = '';
    if (sp.uit) {
      tekst = 'Je hebt het casino uitgezet. ' + weerAan(sp);
      extra = 'Goed dat je die keuze maakte. De rest van het spel speel je gewoon.';
    } else if (sp.pauze_tot) {
      titel = 'Je neemt pauze';
      tekst = `Je casino is dicht tot ${wanneer(sp.pauze_tot)}. Eerder openen kan niet. De rest van het spel speel je gewoon.`;
    } else if (!sp.open) { titel = 'Het casino gaat open vanaf Loopjongen'; tekst = 'Speel nog wat klussen. Bij de rang Loopjongen mag je naar binnen.'; }
    return h`<section class="kaart leeg vg-dicht"><span class="leeg__ico">${ico(sp.pauze_tot && !sp.uit ? 'pauze' : 'slot')}</span><h1 class="leeg__titel" tabindex="-1">${titel}</h1><p>${tekst}</p>
      ${extra ? h`<p class="kleur-2">${extra}</p>` : ''}
      <div class="knoppen"><a class="knop knop--hoofd" href="/game" data-nav>Naar Start</a>${sp.open ? h`<a class="knop" href="/game/casino/grenzen" data-nav>Je grenzen</a>` : ''}</div>
      ${sp.uit || sp.pauze_tot ? h`<p class="vg-klein">${HULP}</p>` : ''}</section>`;
  }

  // ---------------------------------------------------------------- pagina Grenzen
  const DEFS = {
    verlies: { titel: 'Verlies per dag', zin: 'Hoeveel je per dag hooguit verliest. Daarna stopt het casino tot 05:00.', soort: 'geld' },
    inzet: { titel: 'Inzet per ronde', zin: 'De hoogste inzet die je jezelf toestaat, in elk spel.', soort: 'geld' },
    speeltijd: { titel: 'Speeltijd per dag', zin: 'Hoe lang je per dag speelt. Daarna stopt het casino tot 05:00.', soort: 'min' },
    herinnering: { titel: 'Herinnering', zin: 'Na hoeveel minuten spelen we je vragen of je door wilt.', soort: 'her' }
  };
  const VOLGORDE = ['verlies', 'inzet', 'speeltijd', 'herinnering'];
  const waardeTekst = (k, v) => (v === null || v === undefined ? 'Geen eigen grens'
    : DEFS[k].soort === 'geld' ? geld(v) : k === 'herinnering' ? 'Elke ' + v + ' minuten' : minuten(v));
  // strenger of gelijk (zoals de server): kleiner, en null = geen grens = oneindig
  function strenger(nieuw, oud) {
    if (nieuw === null) return oud === null;
    if (oud === null || oud === undefined) return true;
    return nieuw <= oud;
  }
  function snelkeuzes(k, sp) {
    const lim = sp.limieten || {};
    const ladder = (C.data && C.data.LADDER) || [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    if (k === 'verlies') {
      const st = lim.eigenVerliesStandaard || 100000;
      const r = c => Math.max(100, (C.data ? C.data.omlaag(Math.floor(c / 100)) : Math.floor(c / 100)) * 100);
      return Array.from(new Set([r(st / 10), r(st / 4), r(st / 2), r(st)])).map(c => [c, geld(c)]);
    }
    if (k === 'inzet') {
      const min = lim.minInzet || 100;
      const max = Math.max(...Object.values(lim.maxInzet || { x: 10000 }));
      const op = ladder.map(e => e * 100).filter(c => c >= min && c <= max);
      const kies = [op[0], op[Math.floor(op.length * 0.25)], op[Math.floor(op.length * 0.5)], op[Math.floor(op.length * 0.75)]];
      return Array.from(new Set(kies.filter(Boolean))).map(c => [c, geld(c)]);
    }
    if (k === 'speeltijd') return [30, 60, 120, 240].map(m => [m, minuten(m)]);
    return [15, 30, 60].map(m => [m, m + ' min']);
  }

  const pg = { keus: {}, laatste: null };       // invoer die nog niet bewaard is, per grens

  function grensRij(k, sp) {
    const g = (sp.grenzen && sp.grenzen.nu) || {};
    const wacht = sp.grenzen && sp.grenzen.wacht;
    const komt = wacht && wacht.waarden && Object.prototype.hasOwnProperty.call(wacht.waarden, k) ? wacht.waarden[k] : undefined;
    return h`<li class="vg-grens">
      <div class="vg-grens__tekst"><h3>${DEFS[k].titel}</h3><p>${DEFS[k].zin}</p>
        ${komt !== undefined ? h`<p class="vg-wacht">${ico('klok', 'ico ico--s')}<span>Wordt ${waardeTekst(k, komt).toLowerCase() === 'geen eigen grens' ? 'geen eigen grens' : waardeTekst(k, komt)} op ${wanneer(wacht.vanaf)}</span></p>` : ''}</div>
      <div class="vg-grens__waarde"><b>${waardeTekst(k, g[k])}</b>
        <button type="button" class="knop vg-wijzig" data-vg-wijzig="${k}">Wijzigen<span class="vh"> ${DEFS[k].titel.toLowerCase()}</span></button></div>
    </li>`;
  }

  function meter(nuW, grens) {
    if (!grens) return '';
    const d = Math.max(0, Math.min(1, nuW / grens));
    return h`<span class="meter meter--dun ${d >= 0.8 ? 'meter--gezocht' : 'meter--messing'}" aria-hidden="true"><i style="--w:${d.toFixed(3)}"></i></span>`;
  }

  function grenzenHtml() {
    const sp = C.speler || {};
    const g = (sp.grenzen && sp.grenzen.nu) || {};
    const v = sp.vandaag || { netto: 0, ingezet: 0, terug: 0, rondes: 0, speeltijd_s: 0 };
    const verlies = Math.max(0, -v.netto);
    const speelMin = Math.floor((v.speeltijd_s || 0) / 60);
    const lim = sp.limieten || {};
    const status = sp.uit ? h`<div class="vg-status vg-status--uit">${ico('slot')}<p><b>Je casino staat uit.</b> ${weerAan(sp)}</p></div>`
      : sp.pauze_tot ? h`<div class="vg-status">${ico('pauze')}<p><b>Je neemt pauze tot ${wanneer(sp.pauze_tot)}.</b> Eerder openen kan niet.</p></div>` : '';
    return h`${kopHtml('Je grenzen', 'Jij bepaalt hoeveel en hoe lang. Strenger werkt meteen, ruimer pas na 24 uur.', '/game/casino/grenzen', 'slot')}
    ${status}
    <div class="cpag__raster">
      <section class="cpag__kaart vg-vandaag" aria-labelledby="vg-v-t">
        <h2 id="vg-v-t" class="cpag__sectie">Vandaag</h2>
        <div class="vg-vandaag__rij">
          <div class="vg-stand"><span class="vg-stand__label">Verlies vandaag</span><span class="vg-stand__getal">${geld(verlies)}</span>
            <span class="vg-stand__van">${g.verlies != null ? 'van ' + geld(g.verlies) : 'geen eigen grens'}</span>${meter(verlies, g.verlies)}</div>
          <div class="vg-stand"><span class="vg-stand__label">Speeltijd vandaag</span><span class="vg-stand__getal">${minuten(speelMin)}</span>
            <span class="vg-stand__van">${g.speeltijd != null ? 'van ' + minuten(g.speeltijd) : 'geen eigen grens'}</span>${meter(speelMin, g.speeltijd)}</div>
        </div>
        <p class="vg-klein">${v.rondes ? `Ingezet ${geld(v.ingezet)}, terug ${geld(v.terug)}, ${v.rondes} ${v.rondes === 1 ? 'ronde' : 'rondes'}. ` : 'Je hebt vandaag nog niet gespeeld. '}De dag begint om 05:00.${lim.dagVerlies ? ` Los van je eigen grenzen stopt het casino altijd bij ${geld(lim.dagVerlies)} verlies op een dag.` : ''}</p>
      </section>

      <section class="cpag__kaart" aria-labelledby="vg-g-t">
        <h2 id="vg-g-t" class="cpag__sectie">Je eigen grenzen</h2>
        <ul class="vg-grenzen" role="list">${VOLGORDE.map(k => grensRij(k, sp))}</ul>
      </section>

      <section class="cpag__kaart" aria-labelledby="vg-p-t">
        <h2 id="vg-p-t" class="cpag__sectie">Pauze nemen</h2>
        <p>Het casino gaat dicht voor de tijd die je kiest. Eerder openen kan niet. De rest van het spel speel je gewoon.</p>
        <div class="vg-pauze">${[['1u', '1 uur'], ['24u', '24 uur'], ['7d', '7 dagen'], ['30d', '30 dagen']].map(([d, t]) => h`<button type="button" class="knop" data-vg-pauze="${d}"${sp.uit ? OW.ruw(' disabled') : ''}>${t}</button>`)}</div>
      </section>

      <section class="cpag__kaart vg-uit" aria-labelledby="vg-u-t">
        <h2 id="vg-u-t" class="cpag__sectie">Casino voor altijd uit</h2>
        <p>Wil je er helemaal vanaf? Dan zet je het casino uit. Je ziet het niet meer in je menu en je kunt er niet meer spelen. Weer aanzetten kan alleen via hulp, en pas na minstens 7 dagen.</p>
        ${sp.uit ? h`<p class="vg-klaar">${ico('vink', 'ico ico--s')} Je casino staat uit.</p>` : h`<button type="button" class="knop knop--gevaar" data-vg-uit>Casino uitzetten</button>`}
      </section>
    </div>
    <p class="cpag__voet">${HULP} ${REGEL}</p>`;
  }

  // een grens wijzigen in een blad: snelkeuzes, een eigen bedrag of "Geen eigen grens", en of hij meteen ingaat
  function wijzig(k, opener) {
    const sp = C.speler || {};
    const oud = ((sp.grenzen && sp.grenzen.nu) || {})[k];
    const def = DEFS[k];
    let keus = oud === undefined ? null : oud;
    const opties = snelkeuzes(k, sp);
    const metGeen = k !== 'herinnering';
    const invoer = def.soort === 'geld' || def.soort === 'min';
    const uitleg = () => {
      if (keus === oud) return 'Dit is je huidige grens.';
      return strenger(keus, oud) ? 'Strenger: gaat meteen in.' : `Ruimer: gaat pas over 24 uur in, op ${wanneer(nu() + DAG)}. Tot dan blijft je huidige grens gelden.`;
    };
    OW.venster({
      titel: def.titel, uitleg: def.zin, opener, klasse: 'blad--casino vg-blad',
      inhoud: doos => {
        const teken = () => {
          OW.morph(doos, h`<div class="vg-kies">
            <p class="vg-kies__nu">Nu: <b>${waardeTekst(k, oud)}</b></p>
            <div class="vg-kies__opties" role="radiogroup" aria-label="${def.titel}">
              ${opties.map(([v, t]) => h`<button type="button" role="radio" class="vg-optie" aria-checked="${keus === v ? 'true' : 'false'}" data-v="${v}">${t}</button>`)}
              ${metGeen ? h`<button type="button" role="radio" class="vg-optie" aria-checked="${keus === null ? 'true' : 'false'}" data-v="geen">Geen eigen grens</button>` : ''}
            </div>
            ${invoer ? h`<div class="veld"><label class="veld__label" for="vg-eigen">Of kies zelf ${def.soort === 'geld' ? 'een bedrag' : 'het aantal minuten'}</label>
              <div class="invoer-groep">${def.soort === 'geld' ? h`<span class="invoer-groep__voor" aria-hidden="true">€</span>` : ''}
              <input class="invoer" id="vg-eigen" inputmode="numeric" autocomplete="off" pattern="[0-9.]*" value="${keus === null ? '' : String(def.soort === 'geld' ? Math.floor(keus / 100) : keus)}">
              ${def.soort === 'min' ? h`<span class="invoer-groep__voor vg-na" aria-hidden="true">min</span>` : ''}</div>
              <p class="veld__hulp" data-vg-fout>${def.soort === 'min' ? 'Van 15 tot 1440 minuten.' : 'In hele euro’s.'}</p></div>` : ''}
            <p class="vg-kies__gevolg ${keus !== oud && !strenger(keus, oud) ? 'is-later' : ''}" data-vg-gevolg aria-live="polite">${uitleg()}</p>
          </div>`.html);
        };
        teken();
        doos.addEventListener('click', e => {
          const b = e.target.closest('[data-v]');
          if (!b) return;
          const v = b.getAttribute('data-v');
          keus = v === 'geen' ? null : +v;
          for (const x of doos.querySelectorAll('[data-v]')) x.setAttribute('aria-checked', x === b ? 'true' : 'false');
          const i = doos.querySelector('#vg-eigen');
          if (i) i.value = keus === null ? '' : String(def.soort === 'geld' ? Math.floor(keus / 100) : keus);
          zetGevolg();
        });
        doos.addEventListener('input', e => {
          if (e.target.id !== 'vg-eigen') return;
          const ruw = e.target.value.replace(/[^0-9]/g, '');
          const fout = doos.querySelector('[data-vg-fout]');
          if (!ruw) { keus = metGeen ? null : oud; } else {
            const n = Number(ruw);
            keus = def.soort === 'geld' ? n * 100 : n;
          }
          let ok = true;
          if (keus !== null && def.soort === 'geld' && keus < 100) ok = false;
          if (keus !== null && def.soort === 'min' && (keus < 15 || keus > 1440)) ok = false;
          if (fout) { fout.textContent = ok ? (def.soort === 'min' ? 'Van 15 tot 1440 minuten.' : 'In hele euro’s.') : (def.soort === 'min' ? 'Kies 15 tot 1440 minuten.' : 'Kies minstens ' + geld(100) + '.'); fout.className = ok ? 'veld__hulp' : 'veld__fout'; }
          for (const x of doos.querySelectorAll('[data-v]')) x.setAttribute('aria-checked', String((x.getAttribute('data-v') === 'geen' ? null : +x.getAttribute('data-v')) === keus));
          zetGevolg(ok);
        });
        function zetGevolg(ok) {
          const g = doos.querySelector('[data-vg-gevolg]');
          if (!g) return;
          g.textContent = ok === false ? 'Deze waarde kan niet.' : uitleg();
          g.classList.toggle('is-later', ok !== false && keus !== oud && !strenger(keus, oud));
        }
      },
      knoppen: [
        { tekst: 'Annuleren', soort: 'stil' },
        { tekst: 'Bewaren', soort: 'hoofd', blijf: true, doe: (v, knop) => {
          if (keus !== null && ((def.soort === 'geld' && keus < 100) || (def.soort === 'min' && (keus < 15 || keus > 1440)))) { OW.melding('Deze waarde kan niet.', 'fout'); return; }
          if (keus === oud) { v.sluit(); return; }
          const later = !strenger(keus, oud);
          bezig(knop, C.haal('/api/casino/grenzen', { [k]: keus })).then(r => {
            if (C.speler) C.speler.grenzen = r.grenzen;
            v.sluit();
            OW.melding(later ? `${def.titel}: wordt ${waardeTekst(k, keus).toLowerCase() === 'geen eigen grens' ? 'geen eigen grens' : waardeTekst(k, keus)} op ${wanneer(r.grenzen.wacht ? r.grenzen.wacht.vanaf : nu() + DAG)}.`
              : `${def.titel}: ${waardeTekst(k, keus)}. Gaat meteen in.`, 'info');
            herinnering.plan();
            OW.na(false);
          }).catch(f => OW.melding(f.message, 'fout'));
        } }
      ]
    });
  }

  function pauze(duur, opener) {
    const ms = { '1u': UUR, '24u': DAG, '7d': 7 * DAG, '30d': 30 * DAG }[duur];
    const naam = { '1u': '1 uur', '24u': '24 uur', '7d': '7 dagen', '30d': '30 dagen' }[duur];
    const sp = C.speler || {};
    const tot = Math.max(sp.pauze_tot || 0, nu() + ms);
    OW.venster({
      vorm: 'midden', titel: 'Pauze van ' + naam, opener, veilig: 0,
      uitleg: `Je casino gaat dicht tot ${wanneer(tot)}. Eerder openen kan niet. De rest van het spel speel je gewoon.`,
      knoppen: [{ tekst: 'Annuleren', soort: 'stil' }, { tekst: 'Pauze nemen', soort: 'hoofd', blijf: true, doe: (v, knop) => {
        bezig(knop, C.haal('/api/casino/pauze', { duur })).then(r => {
          if (C.speler) C.speler.pauze_tot = r.pauze_tot;
          v.sluit();
          OW.melding(`Pauze tot ${wanneer(r.pauze_tot)}.`, 'info');
          OW.na(false);
        }).catch(f => OW.melding(zin(f), 'fout'));
      } }]
    });
  }

  function uitzetten(opener) {
    OW.venster({
      vorm: 'midden', titel: 'Casino voor altijd uitzetten', opener, veilig: 0,
      inhoud: doos => {
        OW.morph(doos, h`<div class="vg-kies"><p>Na het uitzetten kun je niet meer spelen in het casino. Je saldo blijft gewoon van jou. Weer aanzetten kan alleen via hulp, en pas na minstens 7 dagen.</p>
          <label class="vg-zeker"><input type="checkbox" data-vg-zeker><span>Ik begrijp dat ik het casino pas na minstens 7 dagen, via hulp, weer aan kan zetten.</span></label>
          <p class="veld__fout" data-vg-zeker-fout hidden>Zet eerst het vinkje.</p></div>`.html);
      },
      knoppen: [{ tekst: 'Annuleren', soort: 'stil' }, { tekst: 'Uitzetten', soort: 'gevaar', blijf: true, doe: (v, knop) => {
        const vink = v.el.querySelector('[data-vg-zeker]');
        if (!vink || !vink.checked) { const f = v.el.querySelector('[data-vg-zeker-fout]'); if (f) f.hidden = false; if (vink) vink.focus(); return; }
        bezig(knop, C.haal('/api/casino/uit', { zeker: true })).then(() => {
          if (C.speler) C.speler.uit = true;
          v.sluit();
          OW.melding('Je casino staat uit.', 'info');
          OW.na(false);
        }).catch(f => OW.melding(zin(f), 'fout'));
      } }]
    });
  }

  OW.pagina('casino-grenzen', {
    pad: '/game/casino/grenzen', titel: 'Grenzen · Casino',
    bouw(root, p) {
      const sleutel = () => {
        const sp = C.speler || {};
        return JSON.stringify([sp.grenzen, sp.pauze_tot, sp.uit, sp.vandaag, sp.limieten && sp.limieten.dagVerlies]);
      };
      const st = openPagina(root, p, { pad: '/game/casino/grenzen', sleutel, teken: grenzenHtml });
      if (!st) return;
      st.doos.addEventListener('click', e => {
        const k = e.target.closest('[data-vg-wijzig]');
        if (k) { wijzig(k.getAttribute('data-vg-wijzig'), k); return; }
        const pz = e.target.closest('[data-vg-pauze]');
        if (pz) { pauze(pz.getAttribute('data-vg-pauze'), pz); return; }
        const u = e.target.closest('[data-vg-uit]');
        if (u) uitzetten(u);
      });
    }
  });

  // ---------------------------------------------------------------- herinnering na speeltijd
  const TIJD_SLEUTEL = 'ow_casino_tijd';
  const GAT = 15 * MIN;                          // langer weg uit het casino: de sessie begint opnieuw
  const herinnering = {
    timer: null,
    lees() { try { return JSON.parse(w.sessionStorage.getItem(TIJD_SLEUTEL) || 'null'); } catch (e) { return null; } },
    zet(s) { try { w.sessionStorage.setItem(TIJD_SLEUTEL, JSON.stringify(s)); } catch (e) { /* uit */ } },
    opCasino() { return mag() && OW.router && OW.router.huidig && /^\/game\/casino(\/|$)/.test(OW.router.huidig.pad || ''); },
    elke() { const g = C.speler && C.speler.grenzen && C.speler.grenzen.nu; return (g && [15, 30, 60].includes(g.herinnering) ? g.herinnering : 60) * MIN; },
    // sessie bijhouden: binnenkomen, weggaan, terugkomen na een gat
    tik() {
      const t = OW.nu();
      let s = herinnering.lees();
      const op = herinnering.opCasino();
      if (!s || (s.weg && t - s.weg > GAT)) {
        if (!op) return;
        s = { begin: t, volgende: t + herinnering.elke(), twee: false, weg: null };
      }
      if (op) s.weg = null; else if (!s.weg) s.weg = t;
      herinnering.zet(s);
      herinnering.plan();
    },
    plan() {
      clearTimeout(herinnering.timer);
      herinnering.timer = null;
      const s = herinnering.lees();
      if (!s || s.weg || !herinnering.opCasino()) return;
      const eerst = Math.min(s.volgende, s.twee ? Infinity : s.begin + 2 * UUR);
      herinnering.timer = setTimeout(herinnering.wek, Math.max(1000, Math.min(eerst - OW.nu(), 2147483000)));
    },
    wek() {
      herinnering.timer = null;
      const s = herinnering.lees();
      if (!s || s.weg || !herinnering.opCasino()) return;
      const schil = C.schil && C.schil.huidig && C.schil.huidig();
      if (document.hidden || OW.venster.open || (schil && schil.bezig)) { herinnering.timer = setTimeout(herinnering.wek, 5000); return; }
      const t = OW.nu();
      const isTwee = !s.twee && t >= s.begin + 2 * UUR;
      if (!isTwee && t < s.volgende) { herinnering.plan(); return; }
      if (isTwee) s.twee = true;
      s.volgende = t + herinnering.elke();
      herinnering.zet(s);
      herinnering.toon(t - s.begin);
      herinnering.plan();
    },
    toon(ms) {
      let netto = 0, rondes = 0;
      try { const x = JSON.parse(w.sessionStorage.getItem('ow_casino_sessie') || '{}'); netto = x.netto || 0; rondes = x.rondes || 0; } catch (e) { /* leeg */ }
      const m = Math.round(ms / MIN);
      const tijd = m >= 60 && m % 60 === 0 ? (m / 60) + ' uur' : minuten(m);
      const nettoTekst = rondes ? OW.geld.tekst(netto, { soort: 'gewoon', teken: true }) + ' spelgeld' : 'je hebt nog niet gespeeld';
      herinnering.laatste = { tijd, netto, rondes };
      OW.venster({
        vorm: 'midden', titel: `Je speelt nu ${tijd}`, klasse: 'vg-herinnering', veilig: 0,
        inhoud: h`<p class="vg-herinnering__netto">Netto deze sessie: <b class="${netto < 0 ? 'kleur-gezocht' : ''}">${nettoTekst}</b>.</p><p>Doorgaan of even stoppen?</p>`,
        knoppen: [
          { tekst: 'Stoppen', soort: 'hoofd', doe: () => { if (OW.ga) OW.ga('/game'); } },
          { tekst: 'Doorgaan' }
        ]
      });
    }
  };
  C.grenzen = { eersteBezoekHtml, dichtHtml, zin, herinnering, wanneer, strenger };

  // na elke tekenronde (lobby.js haakt ook in OW.ververs): sessietijd bijhouden als het pad wisselt
  let vorigPad = null;
  const vorigeVervers = OW.ververs;
  OW.ververs = function () {
    vorigeVervers.apply(this, arguments);
    const pad = OW.router && OW.router.huidig ? OW.router.huidig.pad : null;
    if (pad !== vorigPad) { vorigPad = pad; herinnering.tik(); }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) herinnering.plan(); });
})(globalThis);
