/* paginas/jij-uiterlijk.js (M3-09, ontwerp 06 §5.4, FEITEN §7.5 en §8): kapper, kliniek en tatoeëerder op
 * /game/jij/uiterlijk?zaak=kapper|kliniek|tatoeeerder.
 *
 * Wat je ziet: bovenaan de zaak bij nacht (kapsalon met een draaipaal, de kliniek met een groen lichtbord, de tattooshop met
 * rood neon), drie tabs voor de drie zaken, je eigen personage groot met de nieuwe look, en de keuzes van deze zaak. Onderaan
 * de kassa: wat het kost en één knop met het bedrag ("Betalen € 250"). Vasthouden op "oude look" laat zien hoe je was.
 *
 * Eén model (besluit eigenaar 18 december): de kapper doet haar, haarkleur en baard, de kliniek een litteken, de tatoeëerder
 * een tattoo. Tekenen alleen via de publieke API (Persoon.spec met je rang, Persoon.beeldNu). Een tik tekent de man meteen. De prijs rekent de pagina voor met gedeeld/data/uiterlijk.js; afrekenen doet de server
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
  const NM = () => OW.teksten.eersteDag.namen;
  const GR = () => OW.teksten.eersteDag.groepen;
  const U = () => OW.data.uiterlijk;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const kopie = x => JSON.parse(JSON.stringify(x));
  const rangNu = () => (OW.manKiezer ? OW.manKiezer.rangNu() : 0);
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = c => OW.geld.tekst(c, { soort: 'kosten' });
  const heeftPersoon = S => !!(S && isObj(S.profiel) && isObj(S.profiel.char) && Object.keys(S.profiel.char).length);
  const dpr = () => Math.min(2, w.devicePixelRatio || 1);
  const ZAAK_ICO = { kapper: 'gereedschap', kliniek: 'hart', tatoeeerder: 'mes' };

  // ---------------------------------------------------------------- de keuzes per zaak
  // Eén model (besluit eigenaar 18 december): de keuzes uit gedeeld/persoon/persoon.js (KEUZE). Kapper: haar, haarkleur en
  // baard. Kliniek: een litteken. Tatoeëerder: een tattoo en zijn motief. soort: chip (woord) of bol (kleur).
  const ZAAK_GROEPEN = { kapper: ['snit', 'haarkleur', 'baard'], kliniek: ['litteken'], tatoeeerder: ['tattoo', 'motief'] };
  function groepen(zaak) {
    const M = P(), nm = NM();
    return ZAAK_GROEPEN[zaak].map(id => ({
      id, soort: id === 'haarkleur' ? 'bol' : 'chip',
      waarden: () => M.KEUZE[id], naam: v => (nm[id] && nm[id][v]) || v,
      kleur: v => (M.HAAR[v] ? M.HAAR[v].b : null),
      lees: p => M.keuzes(p)[id],
      alleen: id === 'motief' ? (p => M.keuzes(p).tattoo !== 'geen') : null
    }));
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
  // Kapper en kliniek: de levende man op het toneel (OW.manToneel), ingezoomd op het hoofd; omdraaien met de pijltjes of vegen,
  // zodat je de snit ook van opzij en van achteren ziet. De tatoeëerder laat de hele man zien met de armen over elkaar.
  function kledingNu() {
    let k = null;
    try { k = OW.schil && OW.schil.kleding ? OW.schil.kleding() || null : null; } catch (e) { k = null; }
    // bij de kapper gaat je pet of hoed af in het voorbeeld, anders zie je je nieuwe haar niet (speeltest eenvoud 23)
    if (k && k.hoofd && st.zaak === 'kapper') { k = Object.assign({}, k); delete k.hoofd; }
    return k;
  }
  function tekenPop() {
    if (!st || !st.el.isConnected) return;
    st.gepland = false;
    const doek = st.el.querySelector('[data-pop]');
    const p = st.toonOud ? st.oud : st.nieuw;
    const o = popOpties();
    // de leeftijd volgt je rang (de tekenaar krijgt hem mee); het doek draagt wat naar de tekenaar ging (voor tests)
    const spec = P().spec(p, {}, { rang: rangNu() });
    if (st.zaak !== 'tatoeeerder' && OW.manToneel) {
      const doos = st.el.querySelector('[data-popdoos]');
      const vh = () => { const b = (doos && doos.clientWidth) || 300, hh = o.maat; return Math.max(0.5, Math.min(1, b / hh)); };
      if (!st.toneel || st.toneel.doek !== doek) {
        if (st.toneel) st.toneel.stop();
        st.toneel = OW.manToneel(doek, { maat: () => popOpties().maat, dpr, verhouding: vh });
        st.toneel.doek = doek;
      }
      const sl = [spec.sleutel, st.zaak, o.maat, o.dpr, vh().toFixed(2)].join('|');
      if (doek.__sl !== sl) {
        st.toneel.zet(spec, kledingNu(), { overgang: doek.__sl ? 'stuk' : 'geen', opnieuw: doek.__sl && doek.__sl.split('|').slice(2).join('|') !== sl.split('|').slice(2).join('|') });
        doek.__sl = sl;
        if (!st.toneel.zoomNu()) st.toneel.zoom(st.zaak === 'kliniek' ? 'gezicht' : 'hoofd');
      }
      doek.setAttribute('data-sleutel', spec.sleutel);
      doek.setAttribute('data-trap', String(spec.leeftijd));
      doek.setAttribute('data-man', JSON.stringify(spec.man));
      doek.style.inlineSize = Math.round(doek.width / o.dpr) + 'px'; doek.style.blockSize = Math.round(doek.height / o.dpr) + 'px';
      return;
    }
    doek.setAttribute('data-sleutel', spec.sleutel);
    doek.setAttribute('data-trap', String(spec.leeftijd));
    doek.setAttribute('data-man', JSON.stringify(spec.man));
    const sl = [spec.sleutel, st.zaak, o.maat, o.dpr].join('|');
    if (doek.__sl === sl) return;
    doek.__sl = sl;
    let bron = st.cache.get(sl);
    if (!bron) { bron = P().beeldNu(spec, o); st.cache.set(sl, bron); if (st.cache.size > 24) st.cache.delete(st.cache.keys().next().value); }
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
    const waarden = gr.waarden(p);
    const nu = gr.lees(p);
    return h`<fieldset class="ui-groep"><legend>${gn[gr.id] || gr.id}</legend>
      <div class="ui-keuzes${gr.soort === 'bol' ? ' ui-keuzes--bol' : ''}">${waarden.map(v => {
        const aan = nu === v;
        const naam = gr.naam(v);
        return gr.soort === 'bol'
          ? h`<button type="button" class="ui-bol${aan ? ' is-aan' : ''}" data-actie="ui-kies" data-arg="${gr.id + '|' + v}" aria-pressed="${aan}" title="${naam}" aria-label="${naam}"><i style="--bol:${gr.kleur(v)}"></i></button>`
          : h`<button type="button" class="ui-chip${aan ? ' is-aan' : ''}" data-actie="ui-kies" data-arg="${gr.id + '|' + v}" aria-pressed="${aan}">${naam}</button>`;
      })}</div></fieldset>`;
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
    if (info.gratis) return h`<span class="chip">${ico('vink', 'ico ico--s')}${t.gratis(OW.tijd.klok(info.gratis_tot), new Date(info.gratis_tot).toDateString() !== new Date(OW.nu()).toDateString())}</span>`;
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
          <div class="ui-toneel__pop" data-popdoos><canvas data-pop aria-hidden="true"></canvas>
            ${st.zaak !== 'tatoeeerder' ? h`<div class="ui-draai" role="group" aria-label="Bekijk je man">
              <button type="button" class="ui-draai__knop" data-actie="ui-draai" data-arg="-1" title="Draai naar links">${ico('pijl-l', 'ico ico--s')}<span class="vh">Draai naar links</span></button>
              <button type="button" class="ui-draai__knop" data-actie="ui-draai" data-arg="1" title="Draai naar rechts">${ico('pijl-r', 'ico ico--s')}<span class="vh">Draai naar rechts</span></button></div>` : ''}</div>
          <button type="button" class="knop ui-oud" data-oud>${ico('oog', 'ico ico--s')}${t.oud}</button>
        </section>
        <section class="ui-keuzes-kaart kaart" aria-label="Keuzes" data-vak="ui-keuzes"></section>
      </div>
      <div class="ui-kassa-plek" data-vak="ui-kassa"></div>
    </div>`;
  }

  // een keuze tekent de man meteen opnieuw (in dezelfde taak); de rest van de pagina volgt in het volgende beeld
  function wissel() { st.versie++; tekenPop(); OW.na(); }

  OW.pagina('jij-uiterlijk', {
    pad: PAD, titel: 'Uiterlijk',
    bouw(root, p) {
      if (!U() || !TX() || !P()) { OW.fout(new Error('uiterlijk: gegevens ontbreken'), 'jij-uiterlijk'); return; }
      const S = w.S;
      const vraag = new URLSearchParams(location.search).get('zaak');
      const zaak = ZAKEN.includes(vraag) ? vraag : 'kapper';
      const persoon = heeftPersoon(S) ? P().man(S.profiel.char) : P().VOORBEELDEN[0];
      st = { el: null, zaak, oud: persoon, nieuw: kopie(persoon), info: null, munt: 'bank', versie: 0, toonOud: false, cache: new Map(),
        gepland: false };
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
        if (!groepen(st.zaak).some(g => g.id === id)) return;
        st.nieuw = P().manMet(st.nieuw, { [id]: v });
        wissel();
      });
      p.actie('ui-munt', m => { st.munt = m; OW.na(); });
      p.actie('ui-draai', arg => { if (st.toneel) st.toneel.draai(+arg < 0 ? -1 : 1); });
      p.actie('ui-reset', () => { st.nieuw = kopie(st.oud); wissel(); });
      p.actie('ui-betaal', async () => {
        const pr = prijsNu();
        if (pr.niets) return;
        const munten = st.info ? st.info.munten[st.zaak] : ['bank'];
        const munt = munten.includes(st.munt) ? st.munt : 'bank';
        const a = await OW.api.post('/api/uiterlijk/' + st.zaak, { persoon: P().keuzes(st.nieuw), munt });
        if (st !== mijn) return;
        const S2 = w.S;
        S2.profiel.char = a.stand.profiel.char;
        OW.bewaar.zetRev(a.rev, JSON.stringify(a.stand));
        st.oud = a.persoon; st.nieuw = kopie(a.persoon);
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
        // de server geeft de man met de leeftijd van je rang; wat je al koos blijft staan
        if (i.persoon) { st.oud = i.persoon; st.nieuw = P().manMet(i.persoon, P().keuzes(st.nieuw)); }
        st.munt = (i.tegoed.bank || 0) >= i.prijzen[st.zaak] ? 'bank' : 'zwart';
        wissel();
      }, () => {});
    }
  });

  OW.uiterlijk = { PAD, get st() { return st; } };
})(globalThis);
