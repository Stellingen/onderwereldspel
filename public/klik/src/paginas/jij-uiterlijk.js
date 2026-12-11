/* paginas/jij-uiterlijk.js (M3-09, ontwerp 06 §5.4, FEITEN §7.5 en §8): kapper, kliniek en tatoeëerder op
 * /game/jij/uiterlijk?zaak=kapper|kliniek|tatoeeerder.
 *
 * Wat je ziet: bovenaan de zaak bij nacht (kapsalon met een draaipaal, de kliniek met een groen lichtbord, de tattooshop met
 * rood neon), drie tabs voor de drie zaken, je eigen personage groot met de nieuwe look, en de keuzes van deze zaak. Onderaan
 * de kassa: wat het kost en één knop met het bedrag ("Betalen € 250"). Vasthouden op "oude look" laat zien hoe je was.
 *
 * Tekenen alleen via de publieke API (Persoon.spec, Persoon.beeldNu). Een tik zet de keuze meteen aan (in dezelfde handler);
 * de pop tekent in het volgende beeld. De prijs rekent de pagina voor met gedeeld/data/uiterlijk.js; afrekenen doet de server
 * (POST /api/uiterlijk/<zaak>) met dezelfde regels, via OW.api.post (één opdrachtsleutel, dubbel tikken boekt niet dubbel).
 * Na het betalen neemt de pagina rev en personage van de server over (OW.bewaar.zetRev).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/jij/uiterlijk';
  const ZAKEN = ['kapper', 'kliniek', 'tatoeeerder'];
  const TX = () => OW.teksten.uiterlijk;
  const NM = () => Object.assign({}, OW.teksten.eersteDag.namen, OW.teksten.maker.namen);
  const GR = () => Object.assign({}, OW.teksten.eersteDag.groepen, OW.teksten.maker.groepen);
  const U = () => OW.data.uiterlijk;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const kopie = x => JSON.parse(JSON.stringify(x));
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = c => OW.geld.tekst(c, { soort: 'kosten' });
  const heeftPersoon = S => !!(S && isObj(S.profiel) && isObj(S.profiel.char) && Object.keys(S.profiel.char).length);
  const dpr = () => Math.min(2, w.devicePixelRatio || 1);
  const ZAAK_ICO = { kapper: 'gereedschap', kliniek: 'hart', tatoeeerder: 'mes' };

  // ---------------------------------------------------------------- de keuzes per zaak
  // soort: chip (woord), bol (kleur). waarden(p) → lijst; lees(p) → waarde; zet(p, v).
  const km = (p, soort) => p.kenmerken.filter(k => k.soort === soort);
  const zonder = (p, soort, plek) => { p.kenmerken = p.kenmerken.filter(k => !(k.soort === soort && (plek === undefined || k.plek === plek))); };
  function vrijePlek(p) { return p.kenmerken.length < P().KENMERK_MAX; }
  function veld(pad) {
    const d = pad.split('.');
    return { lees: p => d.reduce((x, k) => (x == null ? x : x[k]), p), zet: (p, v) => { let x = p; for (let i = 0; i < d.length - 1; i++) x = x[d[i]]; x[d[d.length - 1]] = v; } };
  }
  function groepen(zaak) {
    const M = P(), nm = NM();
    if (zaak === 'kapper') {
      return [
        Object.assign({ id: 'kapsel', soort: 'chip', waarden: p => M.kapselVolgorde(p.lijf.figuur).filter(k => M.KAPSELS[k].pakket <= M.PAKKET),
          naam: v => nm.kapsel[v] || v }, veld('haar.kapsel'), { zet: (p, v) => { p.haar.kapsel = v; if (!M.KAPSELS[v].texturen.includes(p.haar.textuur)) p.haar.textuur = M.KAPSELS[v].texturen[0]; } }),
        Object.assign({ id: 'textuur', soort: 'chip', waarden: p => M.KAPSELS[p.haar.kapsel].texturen, naam: v => nm.textuur[v] || v }, veld('haar.textuur')),
        Object.assign({ id: 'haarkleur', soort: 'bol', waarden: () => Object.keys(M.HAAR), kleur: v => M.HAAR[v].b, naam: v => nm.haarkleur[v] || v },
          veld('haar.kleur'), { zet: (p, v) => { p.haar.kleur = v; p.haar.verf = null; } }),
        Object.assign({ id: 'tint', soort: 'chip', waarden: () => ['geen', 'uitgroei', 'punten', 'grijze-slapen'], naam: v => nm.tint[v] || v }, veld('haar.tint')),
        Object.assign({ id: 'baard', soort: 'chip', waarden: () => M.BAARDEN, naam: v => nm.baard[v] || v, alleen: p => p.lijf.figuur !== 'v' }, veld('haar.baard'))
      ];
    }
    if (zaak === 'kliniek') {
      const gz = Object.keys(M.GEZICHTEN);
      return [
        { id: 'gezicht', soort: 'chip', waarden: () => gz, naam: v => TX().gezicht(gz.indexOf(v) + 1), lees: p => p.gezicht.preset,
          zet: (p, v) => { for (const k of M.VORM_VELDEN) p.gezicht[k] = M.GEZICHTEN[v][k]; p.gezicht.preset = v; } },
        Object.assign({ id: 'oogKleur', soort: 'bol', waarden: () => Object.keys(M.OOG), kleur: v => M.OOG[v], naam: v => nm.oogKleur[v] || v }, veld('gezicht.oogKleur')),
        Object.assign({ id: 'neus', soort: 'chip', waarden: () => Object.keys(nm.neus), naam: v => nm.neus[v] }, veld('gezicht.neus')),
        Object.assign({ id: 'kaak', soort: 'chip', waarden: () => Object.keys(nm.kaak), naam: v => nm.kaak[v] }, veld('gezicht.kaak')),
        Object.assign({ id: 'figuur', soort: 'chip', waarden: () => ['m', 'v', 'n'], naam: v => nm.figuur[v] }, veld('lijf.figuur'),
          { zet: (p, v) => { p.lijf.figuur = v; if (v === 'v') p.haar.baard = 'geen'; } }),
        Object.assign({ id: 'bouw', soort: 'chip', waarden: () => ['smal', 'gemiddeld', 'stevig', 'breed'], naam: v => nm.bouw[v] }, veld('lijf.bouw')),
        { id: 'litteken', soort: 'chip', veel: true, waarden: () => M.KENMERKEN.litteken.plek, naam: v => nm.litteken[v],
          aan: (p, v) => km(p, 'litteken').some(k => k.plek === v),
          zet: (p, v) => { if (km(p, 'litteken').some(k => k.plek === v)) zonder(p, 'litteken', v); else if (vrijePlek(p)) p.kenmerken.push({ soort: 'litteken', plek: v }); else throw new Error(TX().vol); } },
        { id: 'sproeten', soort: 'chip', waarden: () => ['geen', 'licht', 'veel'], naam: v => nm.sproeten[v],
          lees: p => { const k = km(p, 'sproeten')[0]; return k ? k.mate : 'geen'; },
          zet: (p, v) => { const had = km(p, 'sproeten').length; zonder(p, 'sproeten'); if (v !== 'geen') { if (!had && !vrijePlek(p)) throw new Error(TX().vol); p.kenmerken.push({ soort: 'sproeten', mate: v }); } } }
      ];
    }
    // tatoeëerder
    return [
      { id: 'tattoo', soort: 'tattoo' },
      { id: 'piercing', soort: 'chip', veel: true, waarden: () => M.KENMERKEN.piercing.plek, naam: v => nm.piercing[v],
        aan: (p, v) => km(p, 'piercing').some(k => k.plek === v),
        zet: (p, v) => { if (km(p, 'piercing').some(k => k.plek === v)) zonder(p, 'piercing', v); else if (vrijePlek(p)) p.kenmerken.push({ soort: 'piercing', plek: v, metaal: st.metaal }); else throw new Error(TX().vol); } },
      { id: 'metaal', soort: 'chip', waarden: () => M.KENMERKEN.piercing.metaal, naam: v => nm.metaal[v], lees: () => st.metaal,
        zet: (p, v) => { st.metaal = v; for (const k of km(p, 'piercing')) k.metaal = v; } }
    ];
  }

  // ---------------------------------------------------------------- sfeerbeeld per zaak (canvas 1200 × 330)
  function tekenZaak(doek, zaak) {
    const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
    const sl = zaak + '|' + dagdeel;
    if (doek.__zaak === sl) return;
    doek.__zaak = sl;
    if (OW.straatbeeld) { doek.__straat = null; OW.straatbeeld.teken(doek, { zaad: { kapper: 61, kliniek: 67, tatoeeerder: 71 }[zaak] }); }
    const g = doek.getContext('2d');
    const KADE = 262, x = 700, bb = 440, top = KADE - 176;
    const kl = { kapper: ['#3A2A24', '#F4C86A'], kliniek: ['#25343A', '#7FE0B4'], tatoeeerder: ['#1E1518', '#FF4D5E'] }[zaak];
    // de gevel
    g.fillStyle = kl[0]; g.fillRect(x, top, bb, KADE - top);
    const sch = g.createLinearGradient(x, top, x + bb, KADE);
    sch.addColorStop(0, 'rgba(255,255,255,.08)'); sch.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = sch; g.fillRect(x, top, bb, KADE - top);
    // het bord
    g.fillStyle = '#0D0E12'; g.fillRect(x + 20, top + 14, bb - 40, 44);
    g.save();
    g.shadowColor = kl[1]; g.shadowBlur = 18; g.fillStyle = kl[1];
    g.font = zaak === 'kapper' ? '700 26px Georgia, "Times New Roman", serif' : '700 26px "Arial Black", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(TX().zaken[zaak].bord.toLocaleUpperCase('nl-NL'), x + bb / 2, top + 37);
    g.restore();
    // de etalage met warm of koel licht
    const rx = x + 30, ry = top + 70, rb = 280, rh = 92;
    const raam = g.createLinearGradient(0, ry, 0, ry + rh);
    if (zaak === 'kliniek') { raam.addColorStop(0, '#E9F5F2'); raam.addColorStop(1, '#9CC7BC'); }
    else if (zaak === 'tatoeeerder') { raam.addColorStop(0, '#5A2230'); raam.addColorStop(1, '#2A1018'); }
    else { raam.addColorStop(0, '#FFE3A0'); raam.addColorStop(1, '#D99640'); }
    g.fillStyle = raam; g.fillRect(rx, ry, rb, rh);
    g.fillStyle = 'rgba(20,14,12,.6)'; g.fillRect(rx + rb / 2 - 1, ry, 2, rh);
    if (zaak === 'kapper') {
      // een stoel en een spiegel in de zaak, een draaipaal naast de deur
      g.fillStyle = 'rgba(40,24,16,.7)'; g.fillRect(rx + 40, ry + 24, 56, 40); g.fillRect(rx + 52, ry + 64, 32, 30); g.fillRect(rx + 62, ry + 94, 12, 16);
      g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(rx + 170, ry + 16, 70, 50);
      const px = x + bb - 40, py = top + 72;
      g.fillStyle = '#ECEBE6'; g.fillRect(px - 9, py, 18, 88);
      g.save(); g.beginPath(); g.rect(px - 9, py, 18, 96); g.clip();
      for (let i = -6; i < 12; i++) { g.fillStyle = i % 2 ? '#A3262A' : '#2F5596'; g.beginPath(); g.moveTo(px - 12, py + i * 14); g.lineTo(px + 12, py + i * 14 + 14); g.lineTo(px + 12, py + i * 14 + 21); g.lineTo(px - 12, py + i * 14 + 7); g.fill(); }
      g.restore();
      g.fillStyle = '#C9A54A'; g.fillRect(px - 11, py - 6, 22, 6); g.fillRect(px - 11, py + 96, 22, 6);
    } else if (zaak === 'kliniek') {
      // hartlijn in groen licht boven het raam, een behandelstoel erachter
      g.save(); g.strokeStyle = kl[1]; g.shadowColor = kl[1]; g.shadowBlur = 12; g.lineWidth = 3;
      g.beginPath(); const hy = ry + 30;
      g.moveTo(rx + 20, hy); g.lineTo(rx + 90, hy); g.lineTo(rx + 104, hy - 22); g.lineTo(rx + 118, hy + 24); g.lineTo(rx + 130, hy); g.lineTo(rx + 260, hy);
      g.stroke(); g.restore();
      g.fillStyle = 'rgba(31,74,53,.45)'; g.fillRect(rx + 60, ry + 70, 150, 16); g.fillRect(rx + 190, ry + 50, 18, 36);
    } else {
      // een zwaluw en een anker in neon, flash op de muur
      g.save(); g.strokeStyle = kl[1]; g.shadowColor = kl[1]; g.shadowBlur = 14; g.lineWidth = 3; g.lineCap = 'round';
      const zx = rx + 70, zy = ry + 54;
      g.beginPath(); g.moveTo(zx - 44, zy - 12); g.quadraticCurveTo(zx - 14, zy - 4, zx, zy + 8); g.quadraticCurveTo(zx + 14, zy - 4, zx + 44, zy - 12);
      g.moveTo(zx, zy + 8); g.lineTo(zx - 8, zy + 30); g.moveTo(zx, zy + 8); g.lineTo(zx + 8, zy + 30); g.stroke();
      g.strokeStyle = '#F4C86A'; g.shadowColor = '#F4C86A';
      const ax = rx + 200, ay = ry + 22;
      g.beginPath(); g.arc(ax, ay, 7, 0, Math.PI * 2); g.moveTo(ax, ay + 7); g.lineTo(ax, ay + 70); g.moveTo(ax - 16, ay + 24); g.lineTo(ax + 16, ay + 24);
      g.moveTo(ax - 30, ay + 52); g.quadraticCurveTo(ax - 26, ay + 74, ax, ay + 72); g.quadraticCurveTo(ax + 26, ay + 74, ax + 30, ay + 52); g.stroke();
      g.restore();
    }
    // de deur
    g.fillStyle = '#141619'; g.fillRect(x + bb - 130, top + 74, 60, KADE - top - 74);
    g.fillStyle = kl[1]; g.globalAlpha = 0.35; g.fillRect(x + bb - 124, top + 82, 48, 30); g.globalAlpha = 1;
    // licht op de stoep en in het water
    const gl = g.createRadialGradient(rx + rb / 2, KADE, 10, rx + rb / 2, KADE, 260);
    gl.addColorStop(0, zaak === 'kliniek' ? 'rgba(127,224,180,.22)' : zaak === 'tatoeeerder' ? 'rgba(255,77,94,.22)' : 'rgba(255,200,110,.28)');
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gl; g.fillRect(rx - 240, KADE - 140, rb + 480, 200);
    g.fillStyle = kl[1];
    for (let i = 0; i < 8; i++) { g.globalAlpha = 0.08 + (i % 3) * 0.06; g.fillRect(rx + 6 + i * 34, KADE + 14 + (i % 4) * 9, 20, 4); }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- toestand en tekenen
  let st = null;

  function prijsNu() {
    if (!st || !st.info) return { stukken: 0, prijs: 0, ok: true, niets: true };
    const v = U().verschil(st.oud, st.nieuw, st.zaak);
    const prijs = st.info.gratis ? 0 : U().prijs(st.zaak, st.info.rang, v.stukken);
    return Object.assign(v, { prijs });
  }

  function popOpties() {
    const doos = st.el.querySelector('[data-popdoos]');
    const hh = Math.max(220, Math.min(460, Math.round((doos && doos.clientHeight) || 360)));
    return { beeld: st.zaak === 'tatoeeerder' ? 'heel' : 'buste', maat: hh, dpr: dpr(), lod: 'hoog', houding: st.zaak === 'tatoeeerder' ? 'armen' : 'rust' };
  }
  function tekenPop() {
    if (!st || !st.el.isConnected) return;
    st.gepland = false;
    const doek = st.el.querySelector('[data-pop]');
    const p = st.toonOud ? st.oud : st.nieuw;
    const o = popOpties();
    const sl = [P().sleutel(p), st.zaak, o.maat, o.dpr].join('|');
    if (doek.__sl === sl) return;
    doek.__sl = sl;
    let bron = st.cache.get(sl);
    if (!bron) { bron = P().beeldNu(P().spec(p), o); st.cache.set(sl, bron); if (st.cache.size > 24) st.cache.delete(st.cache.keys().next().value); }
    const b = Math.round(bron.width / o.dpr), hh = Math.round(bron.height / o.dpr);
    if (doek.width !== bron.width || doek.height !== bron.height) { doek.width = bron.width; doek.height = bron.height; }
    doek.style.inlineSize = b + 'px'; doek.style.blockSize = hh + 'px';
    const g = doek.getContext('2d');
    g.clearRect(0, 0, doek.width, doek.height);
    g.drawImage(bron, 0, 0);
  }
  function planPop() {
    if (st.gepland) return;
    st.gepland = true;
    requestAnimationFrame(() => setTimeout(tekenPop, 0));
  }

  function zaakTabsHtml() {
    const t = TX();
    return h`<nav class="ui-tabs" aria-label="Zaken">${ZAKEN.map(z => h`<a class="ui-tab${z === st.zaak ? ' is-aan' : ''}" href="${PAD}?zaak=${z}"
      data-actie="ui-zaak" data-arg="${z}" aria-current="${z === st.zaak ? 'page' : 'false'}">${ico(ZAAK_ICO[z], 'ico ico--s')}${t.zaken[z].naam}</a>`)}</nav>`;
  }

  function keuzeHtml(gr) {
    const p = st.nieuw, gn = GR();
    if (gr.alleen && !gr.alleen(p)) return '';
    if (gr.soort === 'tattoo') return tattooHtml();
    const waarden = gr.waarden(p);
    const nu = gr.lees ? gr.lees(p) : null;
    return h`<fieldset class="ui-groep"><legend>${gn[gr.id] || TX().groepen[gr.id] || gr.id}</legend>
      <div class="ui-keuzes${gr.soort === 'bol' ? ' ui-keuzes--bol' : ''}">${waarden.map(v => {
        const aan = gr.veel ? gr.aan(p, v) : nu === v;
        const naam = gr.naam(v);
        return gr.soort === 'bol'
          ? h`<button type="button" class="ui-bol${aan ? ' is-aan' : ''}" data-actie="ui-kies" data-arg="${gr.id + '|' + v}" aria-pressed="${aan}" title="${naam}" aria-label="${naam}"><i style="--bol:${gr.kleur(v)}"></i></button>`
          : h`<button type="button" class="ui-chip${aan ? ' is-aan' : ''}" data-actie="ui-kies" data-arg="${gr.id + '|' + v}" aria-pressed="${aan}">${naam}</button>`;
      })}</div></fieldset>`;
  }

  function tattooHtml() {
    const t = TX(), nm = NM(), M = P();
    const heb = km(st.nieuw, 'tattoo').concat(km(st.nieuw, 'piercing'));
    return h`<fieldset class="ui-groep"><legend>${t.nieuwe}</legend>
        <p class="ui-sub">${t.plek}</p>
        <div class="ui-keuzes">${M.KENMERKEN.tattoo.plek.map(v => h`<button type="button" class="ui-chip${st.tatPlek === v ? ' is-aan' : ''}" data-actie="ui-tplek" data-arg="${v}" aria-pressed="${st.tatPlek === v}">${nm.tattoo[v]}</button>`)}</div>
        <p class="ui-sub">${t.motief}</p>
        <div class="ui-keuzes">${M.KENMERKEN.tattoo.motief.map(v => h`<button type="button" class="ui-chip${st.tatMotief === v ? ' is-aan' : ''}" data-actie="ui-tmotief" data-arg="${v}" aria-pressed="${st.tatMotief === v}">${nm.motief[v]}</button>`)}</div>
      </fieldset>
      <fieldset class="ui-groep"><legend>${t.jouwInkt}</legend>
        ${heb.length ? h`<ul class="ui-inkt">${heb.map(k => h`<li><span>${k.soort === 'tattoo' ? nm.motief[k.motief] + ', ' + nm.tattoo[k.plek].toLowerCase() : GR().piercing + ': ' + nm.piercing[k.plek].toLowerCase()}</span>
          <button type="button" class="knop knop--stil knop--klein" data-actie="ui-weg" data-arg="${k.soort + '|' + k.plek}">${t.weg}</button></li>`)}</ul>`
          : h`<p class="ui-sub">${t.geenInkt}</p>`}
      </fieldset>`;
  }

  function keuzesHtml() { return h`${groepen(st.zaak).map(keuzeHtml)}`; }

  function kassaHtml() {
    const t = TX(), pr = prijsNu(), info = st.info;
    if (!info) return h`<div class="ui-kassa"><p class="ui-kassa__prijs">${t.niets}</p></div>`;
    const munten = info.munten[st.zaak];
    const knopTekst = pr.niets ? t.niets : pr.prijs ? t.betalen(euro(pr.prijs)) : t.gratisKnop;
    return h`<div class="ui-kassa">
      <div class="ui-kassa__links">
        <span class="ui-kassa__label">${t.totaal}${pr.stukken > 1 ? ' · ' + t.stukken(pr.stukken) : ''}</span>
        <span class="ui-kassa__prijs">${euro(pr.niets ? 0 : pr.prijs)}</span>
      </div>
      ${munten.length > 1 && pr.prijs ? h`<div class="ui-munt" role="group" aria-label="${t.munt}">${munten.map(m => h`<button type="button" class="ui-chip${st.munt === m ? ' is-aan' : ''}" data-actie="ui-munt" data-arg="${m}" aria-pressed="${st.munt === m}">${t.munten[m]} ${euro(info.tegoed[m] || 0)}</button>`)}</div>` : ''}
      <div class="ui-kassa__knoppen">
        <button type="button" class="knop knop--stil knop--klein ui-kassa__terug" data-actie="ui-reset" ${pr.niets ? 'disabled' : ''}>${t.terugOud}</button>
        <button type="button" class="knop knop--hoofd ui-kassa__betaal" data-actie="ui-betaal" ${pr.niets ? 'disabled' : ''}>${knopTekst}</button>
      </div>
    </div>`;
  }

  function prijsRegel() {
    const t = TX(), info = st.info;
    if (!info) return '';
    if (info.gratis) return h`<span class="chip">${ico('vink', 'ico ico--s')}${t.gratis(OW.tijd.klok(info.gratis_tot))}</span>`;
    const p = info.prijzen[st.zaak];
    return h`<span class="chip">${ico('geld', 'ico ico--s')}${info.perStuk[st.zaak] ? t.prijsStuk(euro(p)) : t.prijsBezoek(euro(p))}</span>`;
  }

  function geraamte() {
    const t = TX(), z = t.zaken[st.zaak];
    return h`<div class="ui" data-uiterlijk-pagina data-zaak="${st.zaak}">
      <section class="ui-kop" aria-labelledby="ui-t">
        <canvas class="ui-kop__beeld" width="1200" height="330" aria-hidden="true" data-eigen></canvas>
        <span data-vak="ui-beeld" hidden></span>
        <div class="ui-kop__tekst">
          <a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a>
          <h1 id="ui-t" tabindex="-1" data-vak="ui-titel">${z.titel}</h1>
          <p data-vak="ui-zin">${z.zin}</p>
          <div class="ui-kop__chips" data-vak="ui-prijs"></div>
        </div>
      </section>
      <div data-vak="ui-tabs"></div>
      <div class="ui-raster">
        <section class="ui-toneel kaart" aria-label="Je personage">
          <div class="ui-toneel__pop" data-popdoos><canvas data-pop aria-hidden="true"></canvas></div>
          <button type="button" class="knop ui-oud" data-oud>${ico('oog', 'ico ico--s')}${t.oud}</button>
        </section>
        <section class="ui-keuzes-kaart kaart" aria-label="Keuzes" data-vak="ui-keuzes"></section>
      </div>
      <div class="ui-kassa-plek" data-vak="ui-kassa"></div>
    </div>`;
  }

  function wissel() { st.versie++; planPop(); OW.na(); }

  OW.pagina('jij-uiterlijk', {
    pad: PAD, titel: 'Uiterlijk',
    bouw(root, p) {
      if (!U() || !TX() || !P()) { OW.fout(new Error('uiterlijk: gegevens ontbreken'), 'jij-uiterlijk'); return; }
      const S = w.S;
      const vraag = new URLSearchParams(location.search).get('zaak');
      const zaak = ZAKEN.includes(vraag) ? vraag : 'kapper';
      const persoon = heeftPersoon(S) ? P().schoon(S.profiel.char) : P().VOORBEELDEN[0];
      st = { el: null, zaak, oud: persoon, nieuw: kopie(persoon), info: null, munt: 'bank', versie: 0, toonOud: false, cache: new Map(),
        gepland: false, tatPlek: 'onderarm-l', tatMotief: null, metaal: 'zilver' };
      const mijn = st;
      OW.morph(root, geraamte().html);
      st.el = root.querySelector('[data-uiterlijk-pagina]');
      const beeld = root.querySelector('.ui-kop__beeld');
      p.vak('ui-titel', () => [mijn.zaak], () => TX().zaken[mijn.zaak].titel);
      p.vak('ui-zin', () => [mijn.zaak], () => TX().zaken[mijn.zaak].zin);
      p.vak('ui-prijs', () => [mijn.zaak, mijn.info ? 1 : 0], prijsRegel);
      p.vak('ui-tabs', () => [mijn.zaak], zaakTabsHtml);
      p.vak('ui-keuzes', () => [mijn.zaak, mijn.versie], keuzesHtml);
      p.vak('ui-kassa', () => [mijn.zaak, mijn.versie, mijn.info ? 1 : 0, mijn.munt], kassaHtml);
      p.vak('ui-beeld', () => [mijn.zaak, document.documentElement.getAttribute('data-dagdeel') || ''], () => {
        OW.naTekenen(() => { if (beeld.isConnected) tekenZaak(beeld, mijn.zaak); });
        return '';
      });

      p.actie('ui-zaak', (z, el, e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (!ZAKEN.includes(z) || z === st.zaak) return;
        st.zaak = z; st.nieuw = kopie(st.oud);
        st.el.setAttribute('data-zaak', z);
        history.replaceState(history.state, '', PAD + '?zaak=' + z);
        wissel();
      });
      p.actie('ui-kies', arg => {
        const [id, v] = String(arg).split('|');
        const gr = groepen(st.zaak).find(g => g.id === id);
        if (!gr) return;
        const x = kopie(st.nieuw);
        gr.zet(x, v);
        st.nieuw = P().schoon(x);
        wissel();
      });
      const zetTattoo = () => {
        if (!st.tatPlek || !st.tatMotief) return;
        const x = kopie(st.nieuw);
        const had = km(x, 'tattoo').some(k => k.plek === st.tatPlek);
        zonder(x, 'tattoo', st.tatPlek);
        if (!had && !vrijePlek(x)) throw new Error(TX().vol);
        x.kenmerken.push({ soort: 'tattoo', plek: st.tatPlek, motief: st.tatMotief });
        st.nieuw = P().schoon(x);
      };
      p.actie('ui-tplek', v => { st.tatPlek = v; if (st.tatMotief) zetTattoo(); wissel(); });
      p.actie('ui-tmotief', v => { st.tatMotief = v; zetTattoo(); wissel(); });
      p.actie('ui-weg', arg => {
        const [soort, plek] = String(arg).split('|');
        const x = kopie(st.nieuw); zonder(x, soort, plek); st.nieuw = P().schoon(x);
        wissel();
      });
      p.actie('ui-munt', m => { st.munt = m; OW.na(); });
      p.actie('ui-reset', () => { st.nieuw = kopie(st.oud); st.tatMotief = null; wissel(); });
      p.actie('ui-betaal', async () => {
        const pr = prijsNu();
        if (pr.niets) return;
        const munten = st.info ? st.info.munten[st.zaak] : ['bank'];
        const munt = munten.includes(st.munt) ? st.munt : 'bank';
        const a = await OW.api.post('/api/uiterlijk/' + st.zaak, { persoon: st.nieuw, munt });
        if (st !== mijn) return;
        const S2 = w.S;
        S2.profiel.char = a.stand.profiel.char;
        OW.bewaar.zetRev(a.rev, JSON.stringify(a.stand));
        st.oud = a.persoon; st.nieuw = kopie(a.persoon); st.tatMotief = null;
        if (st.info && a.tegoed) st.info.tegoed = a.tegoed;
        OW.meld({ soort: 'winst', titel: TX().klaar(st.zaak), tekst: a.betaald ? TX().betaald(euro(a.betaald)) : '', ico: 'vink' });
        wissel();
      });

      // vasthouden: je oude look (muis, vinger en toetsenbord)
      const oud = st.el.querySelector('[data-oud]');
      const toon = aan => { if (st.toonOud === aan) return; st.toonOud = aan; oud.classList.toggle('is-aan', aan); tekenPop(); };
      oud.addEventListener('pointerdown', e => { e.preventDefault(); toon(true); });
      for (const n of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) oud.addEventListener(n, () => toon(false));
      oud.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); toon(true); } });
      oud.addEventListener('keyup', () => toon(false));

      planPop();
      if (w.ResizeObserver) {
        const ro = new ResizeObserver(() => { if (!mijn.el.isConnected) { ro.disconnect(); return; } planPop(); });
        ro.observe(st.el.querySelector('[data-popdoos]'));
      }
      OW.api.get('/api/uiterlijk').then(i => {
        if (st !== mijn) return;
        st.info = i;
        if (i.persoon) { st.oud = i.persoon; if (P().sleutel(st.nieuw) === P().sleutel(persoon)) st.nieuw = kopie(i.persoon); }
        st.munt = (i.tegoed.bank || 0) >= i.prijzen[st.zaak] ? 'bank' : 'zwart';
        const pc = km(st.oud, 'piercing')[0];
        if (pc) st.metaal = pc.metaal;
        wissel();
      }, () => {});
    }
  });

  OW.uiterlijk = { PAD, get st() { return st; } };
})(globalThis);
