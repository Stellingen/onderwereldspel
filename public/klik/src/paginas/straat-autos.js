/* paginas/straat-autos.js (M2-18, ontwerp 03 §4.3, 01 §9.9 en §11): Straat › Auto’s.
 *
 * Drie tabs op dezelfde plek (tablist met pijltjes): Stelen · Garage · Verkopen.
 *   Stelen:   GET /api/autos (kans, pogingen vandaag, wachttijd, garage); POST /api/autos/stelen. De uitslag staat in de
 *             kaart, met "Naar de heler voor € …" als het gelukt is.
 *   Garage:   de auto's uit GET /api/bezit (autos.van) als raster van kaarten 16:9 met een tekening per klasse.
 *   Verkopen: per auto heler en sloop (POST /api/bezit/auto/verkoop {id, via}), met een vraag vooraf; een auto met papieren
 *             ook aan een particulier. Papieren voor een gestolen auto regel je bij Witwassen.
 * Garage vol → "Verkoop of sloop er een" met een knop naar Verkopen. Sfeerbeeld en lidtabel uit OW.straatWerk
 * (paginas/straat-werk.js; die laadt later in de bundel, maar wordt pas bij het tekenen gebruikt).
 * Teksten: teksten/autos.js (OW.teksten.autos).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.autos) || null;
  const SW = () => OW.straatWerk;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, soort) => OW.geld.tekst(c, { soort: soort || 'bezit' });
  const AUTO_RANG = 3;
  const KLEUREN = ['#7A1F24', '#1F4E79', '#2F5D3A', '#C9A227', '#3A3F47', '#8A4B2A', '#5B2C6F', '#B8BEC4', '#0E6E6E', '#A33B2B'];
  const TABS = ['stelen', 'garage', 'verkopen'];

  const st = { autos: null, autosFout: null, bezit: null, bezitFout: null, tab: 'stelen', uitslag: null, n: 0 };

  function haalAutos() { return OW.api.get('/api/autos').then(a => { st.autos = a; st.autosFout = null; OW.na(false); }, e => { st.autosFout = e; OW.na(false); }); }
  function haalBezit() { return OW.api.get('/api/bezit').then(a => { st.bezit = a; st.bezitFout = null; OW.na(false); }, e => { st.bezitFout = e; OW.na(false); }); }

  const klasseNaam = id => {
    const k = OW.data && OW.data.autos && OW.data.autos.klasse(id);
    return k ? k.naam : id;
  };
  const autosVan = () => (st.bezit && st.bezit.autos && st.bezit.autos.van) || [];
  const garage = () => (st.autos ? st.autos.garage : st.bezit ? { max: st.bezit.autos.garage, bezet: autosVan().length } : null);

  // ---------------------------------------------------------------- tekening van een auto (canvas, één keer per kaart)
  function tekenKaarten(root) {
    for (const c of root.querySelectorAll('canvas[data-auto]')) {
      const sleutel = c.getAttribute('data-auto') + '|' + (document.documentElement.getAttribute('data-thema') || '');
      if (c.__auto === sleutel) continue;
      c.__auto = sleutel;
      const [klasse, nr] = c.getAttribute('data-auto').split(':');
      const g = c.getContext('2d');
      const B = c.width, H = c.height;
      const v = g.createLinearGradient(0, 0, 0, H);
      v.addColorStop(0, '#1B2733'); v.addColorStop(0.62, '#24323F'); v.addColorStop(0.63, '#141C23'); v.addColorStop(1, '#0B1015');
      g.fillStyle = v; g.fillRect(0, 0, B, H);
      // tl-licht en vloerstrepen van de garage
      const l = g.createRadialGradient(B / 2, 0, 0, B / 2, 0, B * 0.6);
      l.addColorStop(0, 'rgba(255,236,190,.28)'); l.addColorStop(1, 'rgba(255,236,190,0)');
      g.fillStyle = l; g.fillRect(0, 0, B, H);
      g.fillStyle = '#E9E2D2'; g.fillRect(B / 2 - 40, 6, 80, 4);
      g.fillStyle = 'rgba(233,185,73,.55)'; g.fillRect(14, H * 0.63, 4, H * 0.37); g.fillRect(B - 18, H * 0.63, 4, H * 0.37);
      const kleur = KLEUREN[(+nr || 0) % KLEUREN.length];
      const L = { brik: 170, stad: 175, midden: 215, sport: 225, luxe: 245, exoot: 240 }[klasse] || 210;
      const s = Math.min(1.2, (B * 0.78) / L);
      SW().tekenAuto(g, (B - L * s) / 2, H * 0.86, s, kleur, true, klasse);
    }
  }

  // ---------------------------------------------------------------- stelen
  function redenStelen(d, i) {
    const t = TX();
    if (i.rang < AUTO_RANG) return { code: 'rang' };
    if (i.cel) return { code: 'cel', html: h`${t.cel} ${OW.tot(i.cel)}.`, tekst: t.cel + ' ' + OW.tijd.duur(i.cel - OW.nu()) + '.' };
    if (i.zh) return { code: 'zh', html: h`${t.ziekenhuis} ${OW.tot(i.zh)}.`, tekst: t.ziekenhuis + ' ' + OW.tijd.duur(i.zh - OW.nu()) + '.' };
    if (d.vandaag >= d.perDag) return { code: 'op', html: h`${t.stelen.op(OW.tijd.duur(d.volgendeDag - OW.nu()))}`, tekst: t.stelen.op(OW.tijd.duur(d.volgendeDag - OW.nu())) };
    if (d.garage.bezet >= d.garage.max) return { code: 'vol', html: h`${t.stelen.vol}`, tekst: t.stelen.vol };
    if ((d.wachtTot || 0) > OW.nu()) return { code: 'wacht', html: h`${t.stelen.wacht} ${OW.tot(d.wachtTot)}.`, tekst: t.stelen.wacht + ' ' + OW.tijd.duur(d.wachtTot - OW.nu()) + '.' };
    return null;
  }

  function uitslagHtml(t) {
    const u = st.uitslag;
    if (!u) return '';
    const kop = u.opgepakt ? t.uitslag.gepakt : u.gelukt ? t.uitslag.gelukt : t.uitslag.mislukt;
    const soort = u.opgepakt ? 'gepakt' : u.gelukt ? 'goed' : 'mis';
    const verkocht = u.auto && !autosVan().some(a => a.id === u.auto.id) && st.bezit;
    return h`<div class="uitslag uitslag--${soort} auto-uitslag" data-k="u${st.n}">
      ${u.auto ? h`<canvas class="auto-uitslag__beeld" width="480" height="270" aria-hidden="true" data-eigen data-auto="${u.auto.klasse}:${u.auto.id}"></canvas>` : ''}
      <h3 class="uitslag__kop" tabindex="-1">${kop}</h3>
      <ul class="uitslag__regels" role="list">
        ${u.auto ? h`<li>${t.uitslag.auto(klasseNaam(u.auto.klasse), OW.geld.procent(u.auto.staat, { decimalen: 0 }))}</li><li>${t.uitslag.waarde(geld(u.auto.waarde), geld(u.auto.heler))}</li>` : ''}
        ${!u.gelukt && !u.opgepakt ? h`<li>${t.uitslag.misluktZin}</li>` : ''}
        ${u.opgepakt && u.cel ? h`<li>${t.uitslag.gepaktZin(Math.max(1, Math.round(u.cel.duurS / 60)))}</li>` : ''}
        ${u.cel && u.cel.beslag ? h`<li>${t.uitslag.beslag(geld(u.cel.beslag))}</li>` : ''}
        <li class="kleur-2">${t.uitslag.kans(OW.geld.procent(u.kans, { decimalen: 0 }))}</li></ul>
      <div class="knoppen">
        ${u.auto && !verkocht ? h`<button type="button" class="knop knop--geld" data-actie="auto-heler-nu" data-arg="${u.auto.id}">${t.uitslag.naarHeler(geld(u.auto.heler))}</button>` : ''}
        ${u.opgepakt ? h`<a class="knop knop--hoofd" href="/game/bajes" data-nav>${t.uitslag.naarBajes}</a>` : ''}
      </div></div>`;
  }

  function stelenSleutel() {
    const d = st.autos, i = SW().toestand();
    if (!d) return ['laad', !!st.autosFout, i.rang];
    const r = redenStelen(d, i);
    return ['s', JSON.stringify(d.garage), d.vandaag, d.kans, d.wachtTot || 0, r ? r.code : '', i.tier, i.rang, st.n, autosVan().length];
  }
  function stelenHtml() {
    const t = TX(), d = st.autos, i = SW().toestand();
    if (i.rang < AUTO_RANG) return SW().slotKaart(t.slot, AUTO_RANG, h`<p class="kleur-2">${t.slotGarage}</p>`);
    if (!d) return SW().laadHtml(t, st.autosFout, 'auto-opnieuw');
    const r = redenStelen(d, i);
    const L = OW.regels.tijden, LID = OW.regels.lid;
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--messing">${ico('auto')}</span>
        <div class="krimp"><h2 class="kaart__titel">${t.stelen.kop}</h2><p class="kaart__sub">${t.stelen.sub}</p></div></div>
      <div class="auto-stats">
        <div class="stat"><span class="stat__label">${ico('kans', 'ico ico--s')}${t.stelen.kans}</span><span class="stat__getal getal ${d.kans >= 0.7 ? 'kans--hoog' : d.kans >= 0.5 ? 'kans--mid' : 'kans--laag'}">${OW.geld.procent(d.kans, { decimalen: 0 })}</span><span class="stat__extra">${t.stelen.kansUitleg}</span></div>
        <div class="stat"><span class="stat__label">${ico('klok', 'ico ico--s')}${t.stelen.pogingen}</span><span class="stat__getal getal">${t.stelen.pogingenTekst(d.vandaag, d.perDag)}</span><span class="stat__extra">${t.stelen.pogingenUitleg}</span></div>
        <div class="stat"><span class="stat__label">${ico('pand', 'ico ico--s')}${t.stelen.garage}</span><span class="stat__getal getal${d.garage.bezet >= d.garage.max ? ' kleur-gezocht' : ''}">${t.stelen.garageTekst(d.garage.bezet, d.garage.max)}</span>
          <span class="meter meter--dun ${d.garage.bezet >= d.garage.max ? 'meter--gezocht' : 'meter--messing'}" style="--w:${Math.min(1, d.garage.bezet / d.garage.max)}"><i></i></span></div>
      </div>
      ${uitslagHtml(t)}
      ${r ? h`<p class="foutvak werk-reden" id="auto-reden">${ico(r.code === 'wacht' ? 'klok' : 'info')}<span>${r.html}</span></p>` : ''}
      <div class="knoppen auto-knoppen">
        ${r && r.code === 'vol' ? h`<button type="button" class="knop" data-actie="auto-tab" data-arg="verkopen">${t.stelen.naarVerkopen}</button>` : ''}
        <button type="button" class="knop knop--hoofd knop--groot" data-actie="auto-stelen"${r ? OW.ruw(' data-uit aria-describedby="auto-reden"') : ''}>${ico('auto')}${t.stelen.knop}</button></div>
      <p class="werk-risico">${ico('gezocht', 'ico ico--s')}<span>${t.stelen.risico}</span></p>
      <details class="werk-meer"><summary>${ico('pijl-r', 'ico ico--s werk-meer__pijl')}${t.stelen.lid}</summary>
        ${SW().lidTabel(t.stelen.lid, [[t.stelen.lidWacht, tr => SW().duur(L.duur('autoStelen', tr))], [t.stelen.lidGarage, tr => String(LID.garage[tr])]], t.lidNamen, t.jij)}</details>`;
  }

  // ---------------------------------------------------------------- garage
  function garageSleutel() {
    if (!st.bezit) return ['laad', !!st.bezitFout];
    return ['g', JSON.stringify(autosVan()), st.bezit.autos.garage, SW().toestand().rang];
  }
  function garageHtml() {
    const t = TX();
    if (!st.bezit) return SW().laadHtml(t, st.bezitFout, 'auto-opnieuw');
    const van = autosVan(), max = st.bezit.autos.garage, i = SW().toestand();
    if (!van.length) {
      const open = (st.bezit.autos.klassen || []).filter(k => k.vanafRang <= i.rang);
      const k = open[open.length - 1];
      return h`<div class="leeg"><span class="leeg__ico">${ico('auto')}</span><h3>${t.garage.leeg}</h3>
        <p>${i.rang >= AUTO_RANG && k ? t.garage.leegZin(k.naam) : t.garage.leegZinSlot(SW().rangNaam(AUTO_RANG))}</p>
        <div class="knoppen">${i.rang >= AUTO_RANG ? h`<button type="button" class="knop knop--hoofd" data-actie="auto-tab" data-arg="stelen">${t.garage.naarStelen}</button>` : h`<a class="knop" href="/game/geld/bezit" data-nav>${t.garage.naarBezit}</a>`}</div></div>`;
    }
    const vrij = Math.max(0, max - van.length);
    return h`<div class="garage-kop"><h2 class="kaart__titel">${t.garage.kop}</h2><span class="chip">${t.garage.plekken(van.length, max)}</span></div>
      <ul class="garage" role="list">${van.map(a => h`<li class="garage__auto" data-k="a${a.id}">
        <canvas width="480" height="270" aria-hidden="true" data-eigen data-auto="${a.klasse}:${a.id}"></canvas>
        <div class="garage__tekst"><b>${klasseNaam(a.klasse)}</b>
          <span class="chip ${a.gestolen ? 'chip--zwart' : 'chip--geld'}">${a.gestolen ? t.garage.gestolen : t.garage.papieren}</span></div>
        <dl class="garage__feiten"><div><dt>${t.garage.waarde}</dt><dd class="getal">${geld(a.waarde)}</dd></div>
          <div><dt>${t.verkopen.heler}</dt><dd class="getal kleur-zwart">${geld(a.heler)}</dd></div></dl></li>`)}
        ${Array.from({ length: Math.min(vrij, 4) }, (_, n) => h`<li class="garage__vrij" data-k="v${n}" aria-hidden="true"><span>${ico('plus')}${t.garage.vrij}</span></li>`)}</ul>
      <p class="kleur-2 garage__uitleg">${t.garage.stalling}</p>`;
  }

  // ---------------------------------------------------------------- verkopen
  function verkopenHtml() {
    const t = TX();
    if (!st.bezit) return SW().laadHtml(t, st.bezitFout, 'auto-opnieuw');
    const van = autosVan();
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--zwart">${ico('zwartgeld')}</span>
        <div class="krimp"><h2 class="kaart__titel">${t.verkopen.kop}</h2><p class="kaart__sub">${t.verkopen.sub}</p></div></div>
      ${van.length ? h`<ul class="lijst verkoop-lijst" role="list">${van.map(a => h`<li class="verkoop-rij" data-k="a${a.id}">
          <span class="rij__icoon">${ico('auto')}</span>
          <span class="verkoop-rij__tekst"><b>${klasseNaam(a.klasse)}</b><span class="kleur-2">${t.garage.waarde} ${geld(a.waarde)}${a.gestolen ? h` · ${t.garage.gestolen}` : ''}</span></span>
          <span class="verkoop-rij__knoppen">
            <button type="button" class="knop knop--klein" data-actie="auto-verkoop" data-arg="${a.id}:heler" aria-label="${t.verkopen.label(t.verkopen.heler.toLowerCase(), klasseNaam(a.klasse), geld(a.heler))}">${t.verkopen.knopHeler(geld(a.heler))}</button>
            <button type="button" class="knop knop--klein knop--stil" data-actie="auto-verkoop" data-arg="${a.id}:sloop" aria-label="${t.verkopen.label(t.verkopen.sloop.toLowerCase(), klasseNaam(a.klasse), geld(a.sloop))}">${t.verkopen.knopSloop(geld(a.sloop))}</button>
            ${a.particulier != null ? h`<button type="button" class="knop knop--klein knop--stil" data-actie="auto-verkoop" data-arg="${a.id}:particulier">${t.verkopen.knopParticulier(geld(a.particulier))}</button>` : ''}
          </span></li>`)}</ul>` : h`<p class="kleur-2 verkoop-leeg">${t.verkopen.leeg}</p>`}
      <dl class="verkoop-wegen">
        <div><dt>${ico('zwartgeld', 'ico ico--s')}${t.verkopen.heler}</dt><dd>${t.verkopen.helerZin}</dd></div>
        <div><dt>${ico('hamer', 'ico ico--s')}${t.verkopen.sloop}</dt><dd>${t.verkopen.sloopZin}</dd></div>
        <div><dt>${ico('bank', 'ico ico--s')}${t.verkopen.particulier}</dt><dd>${t.verkopen.particulierZin}</dd></div></dl>
      <p class="tipvak">${ico('witwassen')}<span class="tipvak__tekst">${t.verkopen.papieren} <a class="link" href="/game/geld/witwassen" data-nav>${t.verkopen.naarWitwassen}</a></span></p>`;
  }

  // ---------------------------------------------------------------- acties
  async function stelen() {
    const t = TX(), d = st.autos, i = SW().toestand();
    if (!d) return;
    const r = redenStelen(d, i);
    if (r) { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: r.tekst || t.slot(SW().rangNaam(AUTO_RANG), SW().punten(SW().xpTot(AUTO_RANG))) }); return; }
    try {
      const a = await OW.api.post('/api/autos/stelen', {});
      st.autos = a;
      st.uitslag = a.uitslag;
      st.n++;
      const u = a.uitslag;
      if (u.opgepakt) { SW().geluid('fout'); OW.meld({ soort: 'verlies', titel: t.uitslag.meldGepakt, ico: 'boeien', naar: '/game/bajes' }); }
      else if (u.gelukt) { SW().geluid('bevestiging'); OW.meld({ soort: 'winst', titel: t.uitslag.meldGelukt(klasseNaam(u.auto.klasse)), ico: 'auto' }); }
      else { SW().geluid('fout'); OW.meld({ soort: 'verlies', titel: t.uitslag.meldMislukt }); }
      haalBezit();
      OW.naTekenen(() => { const k = document.querySelector('.auto-uitslag .uitslag__kop'); if (k) k.focus({ preventScroll: true }); });
    } catch (e) { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: SW().foutTekst(e, t) }); haalAutos(); }
  }

  async function verkoop(id, via) {
    const t = TX();
    const a = autosVan().find(x => x.id === +id);
    try {
      const r = await OW.api.post('/api/bezit/auto/verkoop', { id: +id, via });
      st.bezit = r;
      const naam = a ? klasseNaam(a.klasse) : '';
      if (r.verkocht.bedrag > 0) SW().geluid('geld-erbij');
      OW.meld({ soort: 'winst', titel: via === 'sloop' ? t.verkopen.meldSloop(naam, geld(r.verkocht.bedrag)) : t.verkopen.meld(naam, geld(r.verkocht.bedrag)), ico: via === 'particulier' ? 'bank' : 'zwartgeld' });
      haalAutos();
    } catch (e) { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: SW().foutTekst(e, t) }); haalBezit(); }
  }
  function vraagVerkoop(arg, el) {
    const t = TX();
    const [id, via] = String(arg).split(':');
    const a = autosVan().find(x => x.id === +id);
    if (!a) return;
    const bedrag = a[via];
    OW.venster({
      vorm: 'midden', titel: t.verkopen.vraag(klasseNaam(a.klasse)), uitleg: t.verkopen.vraagZin(geld(bedrag), geld(a.waarde)), opener: el, veilig: 1,
      knoppen: [{ tekst: t.verkopen.vraagKnop(geld(bedrag)), soort: 'hoofd', actie: 'auto-verkoop-ja', arg: id + ':' + via }, { tekst: t.verkopen.houden, soort: 'stil' }]
    });
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('straat-autos', {
    pad: ['/game/straat/autos'], titel: 'Auto’s',
    bouw(root, p) {
      const t = TX();
      st.uitslag = null;
      OW.morph(root, h`<div class="autos">
        ${SW().sfeerHtml('autos', { titel: t.titel, zin: t.zin, chips: 'auto-chips' })}
        <div class="tabs auto-tabs" role="tablist" aria-label="${t.titel}" data-vak="auto-tabs"></div>
        <section class="kaart auto-paneel" role="tabpanel" id="auto-p-stelen" aria-labelledby="auto-t-stelen" data-vak="auto-stelen"></section>
        <section class="kaart auto-paneel auto-paneel--garage" role="tabpanel" id="auto-p-garage" aria-labelledby="auto-t-garage" data-vak="auto-garage" hidden></section>
        <section class="kaart auto-paneel" role="tabpanel" id="auto-p-verkopen" aria-labelledby="auto-t-verkopen" data-vak="auto-verkopen" hidden></section>
      </div>`.html);
      OW.naTekenen(() => SW().tekenSfeer(root));
      haalBezit();
      if (SW().toestand().rang >= AUTO_RANG) haalAutos();
      if (!TABS.includes(st.tab)) st.tab = 'stelen';

      p.vak('auto-chips', () => { const g = garage(), d = st.autos; return [g ? g.bezet : -1, g ? g.max : 0, d ? d.vandaag : -1, d ? d.perDag : 0]; }, () => {
        const g = garage(), d = st.autos, c = t.beeldChip;
        return h`${g ? h`<span class="chip${g.bezet >= g.max ? ' chip--gezocht' : ''}">${ico('auto')}${c.garage(g.bezet, g.max)}</span>` : ''}${d ? h`<span class="chip">${ico('klok')}${c.vandaag(d.vandaag, d.perDag)}</span>` : ''}`;
      });
      p.vak('auto-tabs', () => [st.tab, autosVan().length, st.bezit ? st.bezit.autos.garage : 0], () => h`${TABS.map(id => h`<button type="button" role="tab" class="tab" id="auto-t-${id}" aria-controls="auto-p-${id}"
        aria-selected="${id === st.tab ? 'true' : 'false'}" tabindex="${id === st.tab ? '0' : '-1'}" data-actie="auto-tab" data-arg="${id}">${t.tabs[id]}${id === 'garage' && st.bezit ? h` <small class="kleur-2">${autosVan().length}/${st.bezit.autos.garage}</small>` : ''}</button>`)}`);
      // panelen: alleen het gekozen paneel tekent
      const paneel = (id, sleutel, teken) => p.vak('auto-' + id, () => (st.tab === id ? ['ja'].concat(sleutel()) : 'nee'), () => {
        const el = root.querySelector(`#auto-p-${id}`);
        if (el) el.hidden = st.tab !== id;
        if (st.tab !== id) return '';
        OW.naTekenen(() => tekenKaarten(root));
        return teken();
      });
      paneel('stelen', stelenSleutel, stelenHtml);
      paneel('garage', garageSleutel, garageHtml);
      paneel('verkopen', garageSleutel, verkopenHtml);

      p.actie('auto-opnieuw', () => { haalBezit(); if (SW().toestand().rang >= AUTO_RANG) haalAutos(); });
      p.actie('auto-tab', id => {
        if (!TABS.includes(id)) return;
        st.tab = id;
        OW.na(false);
        OW.naTekenen(() => { const b = document.getElementById('auto-t-' + id); if (b && document.activeElement && document.activeElement.closest('.auto-tabs, .auto-knoppen, .leeg')) b.focus(); });
      });
      p.actie('auto-stelen', () => stelen());
      p.actie('auto-heler-nu', id => verkoop(id, 'heler'));
      p.actie('auto-verkoop', (arg, el) => vraagVerkoop(arg, el));
      p.actie('auto-verkoop-ja', arg => { const [id, via] = String(arg).split(':'); return verkoop(id, via); });
    }
  });

  // pijltjes tussen de tabs (tablist); één luisteraar voor altijd, alleen actief op deze pagina
  document.addEventListener('keydown', e => {
    if (!OW.router.huidig || OW.router.huidig.id !== 'straat-autos') return;
    const tab = e.target.closest && e.target.closest('.auto-tabs [role="tab"]');
    if (!tab || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.code)) return;
    e.preventDefault();
    const i = TABS.indexOf(st.tab);
    const n = e.code === 'Home' ? 0 : e.code === 'End' ? TABS.length - 1 : (i + (e.code === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
    st.tab = TABS[n];
    OW.nuTekenen();
    const b = document.getElementById('auto-t-' + st.tab);
    if (b) b.focus();
  });
})(globalThis);
