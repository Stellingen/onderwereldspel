/* paginas/jij-familie.js (M2-20, ontwerp 03 §4.8, 01 §11, FEITEN §7.6, advies 01-spel/08 §3.2 tot §3.5): Jij › Familie.
 *
 * Wat er staat: je familie met wapen, eer en stoel (of, zonder familie, de uitnodiging om er een te kiezen), de strijd om
 * de stad in de lopende periode van 48 uur met afteller naar de oorlog of het einde, de stand van de twaalf families,
 * de slag en het duel, de stoelen (Baas en twee Onderbazen; leeg is de computer), de familiekas met je uitbetalingen,
 * en alle twaalf families met hun eis en de knop om lid te worden of over te stappen.
 *
 * Alles komt van GET /api/familie (server/routes/familie.js); de browser rekent geen stand of bedrag. Lid worden en weggaan
 * gaan via POST /api/familie/kies en /verlaat; een fout van de server komt als gewone zin in de melding (kern/actie.js).
 * Slag en duel: POST /api/familie/{slag,duel}/start, dan het spel `slag` (M2-MG groep 5) met MG.speel('slag', {zaad: beeld,
 * marge, teVerslaan, ronde}); het zaad van de rondes blijft op de server: per ronde haalt het spel het signaal op met
 * POST .../ronde {nr}. Na afloop gaan de tikken (MG.huidig.staat().tikken) naar .../eind; de server speelt ze na.
 * Overslaan of Stoppen in het spel stuurt een lege lijst (verloren). Loopt er bij het openen nog een slag of duel
 * (verversen midden in het spel), dan rondt de pagina die af als verloren en zegt dat.
 *
 * Voor Jij en de ranglijst (zelfde bundel, dit bestand laadt eerst):
 *   OW.familie.haal()           → Promise met het overzicht (gedeeld; hooguit één verzoek tegelijk)
 *   OW.familie.data()           het laatste overzicht of null
 *   OW.familie.wapen(id, maat)  Ruw: het wapen van een familie als klein SVG-schild met het teken van wat ze doen
 *   OW.familie.datum(ms)        "18 dec om 14:32"
 *   OW.portret.teken(doek, {naam, jij, computer})  klein portret in een canvas (bitmap van de tekenaar, nooit levende SVG)
 *   OW.portret.allen(wortel)    tekent alle canvas[data-portret] binnen wortel die nog niet (of iets anders) tonen
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.jij) || null;
  const FAM = () => (OW.data && OW.data.families) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, soort) => OW.geld.tekst(c, { soort: soort || 'bezit' });
  const rangNaam = r => { const R = OW.regels && OW.regels.rangen; return (R && R.RANGEN[r] && R.RANGEN[r].naam) || ''; };
  function mijnRang() {
    const t = (w.T && w.T.tegoed) || {};
    if (Number.isInteger(t.rang)) return t.rang;
    const R = OW.regels && OW.regels.rangen;
    return R ? R.stand(+t.xp || 0).rang : 0;
  }

  const lidTier = () => (w.T && w.T.tier) || 0;

  // ---------------------------------------------------------------- datum
  function datum(ms) {
    const t = TX(), d = OW.tijd.delen(ms);
    const vandaag = OW.tijd.delen(OW.nu());
    if (d.j === vandaag.j && d.m === vandaag.m && d.d === vandaag.d) return OW.tijd.klok(ms);
    return t.datum(d.d, t.maanden[d.m - 1], OW.tijd.klok(ms));
  }

  function dag(ms) { const t = TX(), d = OW.tijd.delen(ms); return t.datumKort(d.d, t.maanden[d.m - 1]); }

  // ---------------------------------------------------------------- wapens
  // per familie twee tonen (boven, onder) en een teken uit de iconen dat zegt wat ze doen
  const WAPEN = {
    garde: ['#D2562F', '#7A2414', 'snel'],
    kurogumi: ['#C23C9A', '#5C1648', 'bekers'],
    colombra: ['#4C8E66', '#1D4430', 'boek'],
    volkov: ['#75838F', '#2E3740', 'hamer'],
    halcones: ['#3A86AA', '#153D52', 'boot'],
    lucchetti: ['#7F5BC8', '#38236A', 'gleufhoed'],
    gambrino: ['#B58138', '#5A3A12', 'pand'],
    cupola: ['#A0303F', '#4A0E18', 'kroon'],
    schaduw: ['#4A5060', '#15171D', 'mes'],
    nachtwacht: ['#3B5F98', '#14244A', 'verrekijker'],
    tafel: ['#36937D', '#123F35', 'munt'],
    erven: ['#A89443', '#4A3F14', 'zegelring']
  };
  function wapen(id, maat, klasse) {
    const k = WAPEN[id] || ['#5A6470', '#262C34', 'familie'];
    const m = Math.round(maat || 40);
    const hg = Math.round(m * 72 / 64);
    return OW.ruw(`<svg class="wapen${klasse ? ' ' + klasse : ''}" viewBox="0 0 64 72" width="${m}" height="${hg}" aria-hidden="true" focusable="false">` +
      `<defs><linearGradient id="wg-${id}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${k[0]}"/><stop offset="1" stop-color="${k[1]}"/></linearGradient></defs>` +
      `<path d="M32 3.5 58.5 10.5V33c0 18-12.6 29.6-26.5 35.5C18.1 62.6 5.5 51 5.5 33V10.5z" fill="url(#wg-${id})"/>` +
      `<path d="M32 3.5 5.5 10.5V33c0 18 12.6 29.6 26.5 35.5z" fill="#fff" fill-opacity=".09"/>` +
      `<path d="M32 3.5 58.5 10.5V33c0 18-12.6 29.6-26.5 35.5C18.1 62.6 5.5 51 5.5 33V10.5z" fill="none" stroke="#E7BE68" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M32 9.5 52.5 15V33c0 14.2-9.4 23.6-20.5 28.8C20.9 56.6 11.5 47.2 11.5 33V15z" fill="none" stroke="#F6E3B0" stroke-opacity=".3" stroke-width="1.2"/>` +
      `<svg x="16" y="18" width="32" height="32" viewBox="0 0 24 24" overflow="visible" style="color:#F7E6B8;--ico-lijn:1.6"><use href="#i-${k[2]}"/></svg>` +
      `</svg>`);
  }

  // ---------------------------------------------------------------- kleine portretten (ook voor de ranglijst)
  function zaadVan(s) {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
    return x >>> 0;
  }
  // Een ander: dezelfde man als iedereen (één model, besluit eigenaar 18 december), vast per naam, op de leeftijd van zijn rang.
  const specs = new Map();
  function specVoor(naam, rang) {
    const P = OW.Persoon;
    if (!P || !P.willekeurigMan) return null;
    const r = rang === '' || rang == null || !Number.isFinite(+rang) ? null : +rang;
    const k = naam + '|' + (r == null ? '' : r);
    let s = specs.get(k);
    if (!s) {
      try { s = P.spec(P.willekeurigMan(zaadVan(String(naam))), {}, r == null ? {} : { rang: r }); } catch (e) { s = P.VOORBEELDEN ? P.VOORBEELDEN[zaadVan(String(naam)) % P.VOORBEELDEN.length] : null; }
      if (specs.size > 400) specs.clear();
      specs.set(k, s);
    }
    return s;
  }
  // als de tekenaar (nog) niet kan: de beginletters op een vlak, zodat er nooit een gat in de lijst staat
  function letters(doek, naam) {
    const dpr = Math.min(3, Math.max(1, Math.round(w.devicePixelRatio || 1)));
    const m = 48 * dpr;
    if (doek.width !== m) doek.width = m;
    if (doek.height !== m) doek.height = m;
    const g = doek.getContext('2d');
    const z = zaadVan(String(naam));
    g.clearRect(0, 0, m, m);
    g.fillStyle = `hsl(${z % 360} 28% 34%)`;
    g.fillRect(0, 0, m, m);
    const l = String(naam).split(/\s+/).filter(Boolean).slice(0, 2).map(x => x.charAt(0).toUpperCase()).join('');
    g.fillStyle = '#F3EBD8';
    g.font = `600 ${Math.round(m * 0.4)}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(l, m / 2, m / 2 + dpr);
  }
  function tekenPortret(doek, o) {
    const P = OW.Persoon;
    const sleutel = (o.jij ? '\u0001jij' + (OW.leeftijd ? OW.leeftijd.trapNu() : '') : '') + o.naam + '|' + (o.rang == null ? '' : o.rang);
    if (doek.__portret === sleutel) return;
    doek.__portret = sleutel;
    if (o.jij && OW.schil && OW.schil.tekenPersoon) {
      let b = null;
      try { b = OW.schil.tekenPersoon(doek, { beeld: 'hoofd', maat: 48 }); } catch (e) { b = Promise.resolve(false); }
      b.then(ok => { if (!ok && doek.__portret === sleutel) { doek.hidden = false; letters(doek, o.naam); } }, () => {});
      return;
    }
    const spec = specVoor(o.naam, o.rang);
    if (!P || !spec || typeof P.portret !== 'function') { letters(doek, o.naam); return; }
    const dpr = Math.min(3, Math.max(1, Math.round(w.devicePixelRatio || 1)));
    let belofte;
    try { belofte = P.portret(spec, { maat: 48, dpr }); } catch (e) { letters(doek, o.naam); return; }
    belofte.then(bm => {
      if (!doek.isConnected || doek.__portret !== sleutel) return;
      if (doek.width !== bm.width) doek.width = bm.width;
      if (doek.height !== bm.height) doek.height = bm.height;
      const g = doek.getContext('2d');
      g.clearRect(0, 0, doek.width, doek.height);
      g.drawImage(bm, 0, 0);
    }, () => { if (doek.__portret === sleutel) letters(doek, o.naam); });
  }
  function allePortretten(wortel) {
    if (!wortel) return;
    for (const c of wortel.querySelectorAll('canvas[data-portret]')) {
      tekenPortret(c, { naam: c.getAttribute('data-portret'), jij: c.hasAttribute('data-jij'), rang: c.getAttribute('data-rang') });
    }
  }
  // na het tekenen van de vakken (volgend frame): portretten bijwerken
  function portrettenStraks(wortel) { w.requestAnimationFrame(() => allePortretten(wortel)); }
  OW.portret = { teken: tekenPortret, allen: allePortretten, straks: portrettenStraks, specVoor };

  // ---------------------------------------------------------------- aanzien: titel en rand van statusbezit (A2-9)
  // De server geeft per speler de titel en de rand van zijn duurste statusding (of null). Een rustig label: een ruitje in de
  // kleur van de rand en de titel, geen schreeuwerige badge. Je eigen titel komt van GET /api/profiel/<jouw straatnaam>.
  const RANDEN = ['brons', 'zilver', 'goud', 'platina', 'diamant'];
  const az = { mijn: null, naam: null, bezig: null };
  function aanzienChip(x, klein) {
    if (!x || !x.titel) return '';
    const r = RANDEN.includes(x.rand) ? x.rand : 'brons';
    return h`<span class="aztitel aztitel--${r}${klein ? ' aztitel--klein' : ''}" title="${(TX() && TX().aanzien ? TX().aanzien.rand[r] : '')}">${ico('ruit', 'ico ico--s aztitel__ruit')}${x.titel}</span>`;
  }
  OW.aanzien = {
    RANDEN,
    chip: aanzienChip,
    mijn() {
      const n = mijnNaamNu();
      // zonder personage heeft niemand een openbaar profiel (404): dan ook geen titel om op te halen
      const ch = w.S && w.S.profiel && w.S.profiel.char;
      if (!ch || typeof ch !== 'object' || !Object.keys(ch).length) return null;
      if (n && az.naam !== n && !az.bezig) {
        az.bezig = OW.api.get('/api/profiel/' + encodeURIComponent(n)).then(a => { az.mijn = a && a.titel ? { titel: a.titel, rand: a.rand } : null; az.naam = n; },
          () => { az.naam = n; }).finally(() => { az.bezig = null; OW.na(false); });
      }
      return az.naam === n ? az.mijn : null;
    },
    vergeet() { az.naam = null; }
  };
  function mijnNaamNu() { return (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || null; }

  // ---------------------------------------------------------------- gegevens
  const gd = { data: null, fout: null, bezig: null, t: 0 };
  function neem(a) {
    if (a && Array.isArray(a.families)) { gd.data = a; gd.fout = null; gd.t = OW.nu(); }
    OW.na(false);
    return a;
  }
  function haal() {
    if (!gd.bezig) {
      gd.bezig = OW.api.get('/api/familie').then(neem, e => { gd.fout = e; OW.na(false); throw e; }).finally(() => { gd.bezig = null; });
    }
    return gd.bezig;
  }
  OW.familie = { haal, data: () => gd.data, fout: () => gd.fout, wapen, datum, dag, WAPEN };

  const fam = id => gd.data && gd.data.families.find(f => f.id === id);
  const lidVan = () => (gd.data && gd.data.jij && gd.data.jij.familie) || null;

  // ---------------------------------------------------------------- bovenstuk
  function kopHtml() {
    const t = TX().fam, d = gd.data;
    const mijn = lidVan() && fam(lidVan());
    if (!d) {
      return h`<div class="fam-kop__tekst"><h1 tabindex="-1" id="fam-t">${t.titel}</h1><p>${t.zin}</p></div>`;
    }
    if (!mijn) {
      const kan = d.families.filter(f => f.vanafRang <= mijnRang()).slice(0, 3);
      const toon = kan.length ? kan : d.families.slice(0, 3);
      const eerste = d.families.reduce((m, f) => Math.min(m, f.vanafRang), Infinity);
      return h`<div class="fam-kop__tekst"><h1 tabindex="-1" id="fam-t">${t.titel}</h1><p>${t.zin}</p>
          <p class="fam-kop__klein">${kan.length ? t.kiesZin : t.nogGeen(rangNaam(eerste))}</p></div>
        <div class="fam-kop__wapens" aria-hidden="true">${toon.map((f, i) => h`<span class="fam-kop__w fam-kop__w--${i}">${wapen(f.id, 84)}</span>`)}</div>`;
    }
    const j = d.jij;
    return h`<div class="fam-kop__wapen" aria-hidden="true">${wapen(mijn.id, 112)}</div>
      <div class="fam-kop__tekst">
        <p class="fam-kop__boven">${t.jouwFamilie}</p>
        <h1 tabindex="-1" id="fam-t">${mijn.naam}</h1>
        <p>${t.sterk(mijn.sterk)}</p>
        <div class="fam-kop__chips">
          <span class="chip">${ico('ster')}${t.jouwEer} ${TX().punten(j.eer)}</span>
          <span class="chip">${ico('trofee')}${t.plek(mijn.plek)}</span>
          ${j.stoel ? h`<span class="chip chip--messing">${ico('kroon')}${t.stoel[j.stoel]}</span>` : ''}
          ${lidTier() ? h`<span class="chip ${lidTier() === 2 ? 'chip--hr' : 'chip--vip'}">${ico('kroon')}${TX().lidNamen[lidTier()]}</span>` : ''}
          ${OW.aanzien.chip(OW.aanzien.mijn())}
        </div>
        <p class="fam-kop__klein">${t.sinds(dag(j.sinds))} · <button type="button" class="link fam-kop__weg" data-actie="fam-weg">${t.weggaan}</button></p>
      </div>`;
  }

  // ---------------------------------------------------------------- periode en stand
  function periodeHtml() {
    const t = TX().fam, d = gd.data;
    if (!d) return skelet(5);
    const p = d.periode, nu = OW.nu();
    const oorlog = nu >= p.oorlogVan;
    const mijn = lidVan();
    const tegen = d.jij && d.jij.tegen;
    const max = Math.max(1, ...d.families.map(f => f.macht));
    // fase-balk: eerste helft voorbereiding, tweede helft oorlog
    const deel = Math.max(0, Math.min(1, (nu - p.start) / Math.max(1, p.eind - p.start)));
    return h`<div class="sectie__kop"><h2 class="kaart__titel" id="fam-p">${t.periode}</h2>
        <span class="chip ${oorlog ? 'chip--gezocht' : 'chip--messing'}">${ico(oorlog ? 'vizier' : 'klok')}${oorlog ? t.oorlog : t.vrede}</span></div>
      <p class="kaart__sub">${t.periodeZin}</p>
      <div class="fam-fase">
        <div class="fam-fase__tijd"><span>${oorlog ? t.eindOver : t.oorlogOver}</span><b class="teller">${OW.tot(oorlog ? p.eind : p.oorlogVan)}</b></div>
        <div class="fam-fase__balk" aria-hidden="true"><i style="--w:${deel.toFixed(3)}"></i><span class="fam-fase__helft"></span></div>
        <div class="fam-fase__labels" aria-hidden="true"><span>${t.vrede}</span><span>${t.oorlog}</span></div>
      </div>
      <ol class="fam-stand" role="list">${d.families.map(f => h`<li class="fam-stand__rij${f.id === mijn ? ' is-jij' : ''}${f.id === tegen ? ' is-tegen' : ''}" data-k="${f.id}">
        <span class="fam-stand__plek">${f.plek}</span>
        ${wapen(f.id, 26)}
        <span class="fam-stand__naam"><span class="krimp">${f.naam}</span>${f.id === mijn ? h`<span class="chip chip--klein">${t.jouw}</span>` : f.id === tegen ? h`<span class="chip chip--klein chip--gezocht">${t.tegen}</span>` : ''}</span>
        <span class="fam-stand__balk" aria-hidden="true"><i style="--w:${(f.macht / max).toFixed(3)}"></i></span>
        <span class="fam-stand__macht"><b>${TX().punten(f.macht)}</b><span class="vh"> ${t.macht}</span></span>
      </li>`)}</ol>`;
  }

  // ---------------------------------------------------------------- slag en duel
  function slagHtml() {
    const t = TX().fam, d = gd.data;
    if (!d || !d.jij || !d.jij.familie) return '';
    const p = d.periode, j = d.jij, nu = OW.nu();
    const oorlog = nu >= p.oorlogVan;
    const gespeeld = j.slagen || [];
    const stippen = [];
    for (let i = 0; i < d.regels.slagen; i++) {
      const s = gespeeld[i];
      const u = !s ? 'open' : s.status === 'klaar' ? (s.punten >= 3 ? 'winst' : s.punten >= 1 ? 'gelijk' : 'verlies') : s.status;
      stippen.push(h`<li class="fam-slag__stip fam-slag__stip--${u}"><span class="vh">${s ? t.slagGespeeld[u] || '' : ''}</span></li>`);
    }
    const slagReden = !oorlog ? h`${t.slagWachtOorlog} ${t.oorlogOver} ${OW.tot(p.oorlogVan)}.` : j.slagenOver <= 0 ? t.slagGeenOver : null;
    const rangOk = mijnRang() >= d.regels.stoelRang;
    const vanaf = j.stoelVanaf || (d.account && d.account.stoelVanaf) || 0;
    const duelReden = j.duelVandaag ? t.duelVandaag : !rangOk ? t.duelEis(rangNaam(d.regels.stoelRang)) : vanaf > nu ? t.duelAccount(datum(vanaf)) : null;
    const uit = slagSpel.bezig ? OW.ruw(' aria-disabled="true"') : '';
    const knop = (actie, reden, id, tekst) => (reden
      ? h`<button type="button" class="knop" aria-disabled="true" aria-describedby="${id}">${ico('slot', 'ico ico--s')}${tekst}</button>`
      : h`<button type="button" class="knop knop--hoofd" data-actie="${actie}"${uit}>${ico(actie === 'fam-slag' ? 'vizier' : 'kroon', 'ico ico--s')}${tekst}</button>`);
    return h`<div class="fam-acties">
      <div class="fam-actie">
        <span class="rij__icoon rij__icoon--gezocht">${ico('vizier')}</span>
        <div class="krimp"><h3 class="fam-actie__titel">${t.slag}</h3>
          <p class="kleur-2">${t.slagZin(d.regels.slagen, d.regels.energie)}</p>
          <div class="fam-slag"><ol class="fam-slag__stippen" role="list">${stippen}</ol><span>${t.slagenOver(j.slagenOver, d.regels.slagen)}</span></div>
          ${knop('fam-slag', slagReden, 'fam-slag-r', t.slagKnop)}
          <p class="fam-reden" id="fam-slag-r">${slagReden || t.slagKlaarZin}</p>
          ${slagSpel.uitslag && slagSpel.uitslag.soort === 'slag' ? h`<p class="tipvak fam-uitslag" role="status">${ico(slagSpel.uitslag.goed ? 'vink' : 'info')}<span class="tipvak__tekst">${slagSpel.uitslag.tekst}</span></p>` : ''}
        </div>
      </div>
      <div class="fam-actie">
        <span class="rij__icoon rij__icoon--messing">${ico('kroon')}</span>
        <div class="krimp"><h3 class="fam-actie__titel">${t.duel}</h3>
          <p class="kleur-2">${t.duelZin}</p>
          ${knop('fam-duel', duelReden, 'fam-duel-r', t.duelKnop)}
          ${duelReden ? h`<p class="fam-reden" id="fam-duel-r">${duelReden}</p>` : ''}
          ${slagSpel.uitslag && slagSpel.uitslag.soort === 'duel' ? h`<p class="tipvak fam-uitslag" role="status">${ico(slagSpel.uitslag.goed ? 'vink' : 'info')}<span class="tipvak__tekst">${slagSpel.uitslag.tekst}</span></p>` : ''}
        </div>
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------- het spel van de slag en het duel
  const slagSpel = { bezig: false, uitslag: null, n: 0, geruimd: '' };
  function slagTekst(soort, a, extra) {
    const t = TX().fam;
    if (!a || a.fout) return { tekst: (a && a.fout) || t.geenSpel, goed: false };
    let z;
    // de server telde de rondes niet (te gelijk of te snel): eerst dat, in gewone woorden (hertest punt 6)
    const waarom = x => (x && x.geenMens ? t.geenMens + ' ' : x && x.teSnel ? t.teSnel + ' ' : '');
    if (soort === 'slag') {
      const x = a.uitslag;
      z = x.telt === false ? t.slagUit.telt : t.slagUit[x.uitslag](x.gewonnen, x.eer);
      return { tekst: (extra ? extra + ' ' : '') + waarom(x) + z, goed: x.uitslag !== 'verlies', kort: x.telt === false ? t.slagUit.telt : waarom(x) + t.slagKort[x.uitslag] };
    }
    const x = a.duel;
    z = x.uitslag === 'gewonnen' ? t.duelUit.gewonnen(x.gewonnen) : x.uitslag === 'verloren' ? t.duelUit.verloren(x.gewonnen, x.teVerslaan)
      : x.uitslag === 'te_laat' ? t.duelUit.te_laat(x.gewonnen) : t.duelUit.verlopen;
    return { tekst: (extra ? extra + ' ' : '') + waarom(x) + z, goed: x.uitslag === 'gewonnen', kort: waarom(x) + z };
  }
  function toonSlag(soort, a, extra) {
    const r = slagTekst(soort, a, extra);
    slagSpel.uitslag = { soort, tekst: r.tekst, goed: r.goed };
    slagSpel.n++;
    OW.meld({ soort: r.goed ? 'winst' : 'info', titel: r.tekst, ico: soort === 'slag' ? 'vizier' : 'kroon' });
    OW.na(false);
  }
  async function speelSlag(soort) {
    const t = TX().fam, M = OW.mgTicket;
    if (slagSpel.bezig) return;
    slagSpel.bezig = true;
    OW.na(false);
    try {
      if (!M || !(await M.laad()) || !(w.MG.laadSpel ? await w.MG.laadSpel('slag') : w.MG.def('slag'))) { OW.meld({ soort: 'fout', titel: t.geenSpel }); return; }
      let start;
      try { start = await OW.api.post(`/api/familie/${soort}/start`, {}); } catch (e) {
        if (e && e.fout) OW.meld({ soort: 'fout', titel: e.fout });
        haal().catch(() => {});
        return;
      }
      const x = start.slag || start.duel;
      const f = lidVan() && fam(lidVan());
      // correctie: wat het raamwerk van de tik aftrok voor de bron van de drukken (de server meet "geen mens" op de ruwe tijd)
      const correctieVan = uit => {
        const v = uit && uit.voorServer, d = (v && v.drukken) || [], k = (v && v.kalibratie) || {};
        const b = { k: 'toets', t: 'tik', m: 'muis' }[(d[0] || [])[3]] || 'toets';
        return k[b] && typeof k[b].ms === 'number' ? k[b].ms : 0;
      };
      const eind = (tikken, uit) => M.vang(() => OW.api.post(`/api/familie/${soort}/eind`, uit ? { tikken, correctie: correctieVan(uit) } : { tikken }));
      let antwoord = null, u = null;
      try {
        u = await w.MG.speel('slag', {
          zaad: x.beeld, marge: x.marge, teVerslaan: soort === 'duel' ? x.teVerslaan : undefined,
          tegen: soort === 'duel' ? (x.tegen && x.tegen.naam) || '' : (fam(x.tegen) || {}).naam || '',
          familie: f ? f.naam : '',
          ronde: i => OW.api.post(`/api/familie/${soort}/ronde`, { nr: i }).then(a => a.ronde),
          naAfloop: async uit => {
            const tikken = (w.MG.huidig && w.MG.huidig.staat().tikken) || [];
            antwoord = await eind(Array.from({ length: Math.min(6, tikken.length) }, (v, i) => (typeof tikken[i] === 'number' ? tikken[i] : null)), uit);
            const r = slagTekst(soort, antwoord);
            const x = antwoord && (antwoord.duel || antwoord.uitslag);
            return { tekst: r.kort || r.tekst, gelukt: r.goed, nietGeteld: !!(x && (x.geenMens || x.teSnel)) };
          }
        });
      } catch (e) { if (OW.fout) OW.fout(e, 'spel slag'); }
      let extra = '';
      if (!u || !u.ok || !antwoord) {
        // overslaan, stoppen of een fout: een lege lijst is de vaste uitkomst (verloren)
        antwoord = await eind([]);
        extra = u && u.overslaan ? t.overgeslagen : '';
      }
      toonSlag(soort, antwoord, extra);
    } finally {
      slagSpel.bezig = false;
      haal().catch(() => {});
    }
  }
  // verversen midden in een slag of duel: afronden als verloren (lege lijst) en zeggen waarom
  async function ruimSlag(d) {
    const j = d && d.jij;
    if (!j || slagSpel.bezig || (w.MG && w.MG.bezig) || !OW.mgTicket) return;
    const wat = j.slagLoopt ? 'slag' : j.duelVandaag === 'loopt' ? 'duel' : null;
    if (!wat || slagSpel.geruimd === wat + gd.t) return;
    slagSpel.geruimd = wat + gd.t;
    const a = await OW.mgTicket.vang(() => OW.api.post(`/api/familie/${wat}/eind`, { tikken: [] }));
    toonSlag(wat, a, TX().fam.onderbroken);
    haal().catch(() => {});
  }

  // ---------------------------------------------------------------- stoelen en kas
  // meldknop per speler (M5-07): naar het meldformulier van de site, met de straatnaam ingevuld; niet bij jezelf
  const mijnNaam = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || null;
  const meld = naam => h`<a class="rl-meld" href="${'/melden?soort=speler&over=' + encodeURIComponent(naam)}" aria-label="${'Meld ' + naam}">${TX().meld}</a>`;
  // een vrije Onderbaas-stoel nemen (POST /api/familie/stoel): lid, Rechterhand, account een week oud, nog geen stoel
  function stoelReden(rang) {
    const t = TX().fam, d = gd.data, j = d && d.jij;
    if (!j || !j.familie) return t.stoelEis(rangNaam(rang));
    if (j.stoel) return t.stoelAl;
    if (mijnRang() < rang) return t.stoelEis(rangNaam(rang));
    const vanaf = j.stoelVanaf || (d.account && d.account.stoelVanaf) || 0;
    if (vanaf > OW.nu()) return t.duelAccount(datum(vanaf));
    return null;
  }
  const lidNr = z => (Number.isInteger(z.lid) ? z.lid : ['gratis', 'vip', 'hr'].indexOf(z.lid));
  function stoelRij(titel, z, rang, onder, knop = true) {
    const t = TX().fam;
    if (!z) {
      const reden = onder ? stoelReden(rang) : t.stoelEis(rangNaam(rang));
      return h`<li class="fam-stoel fam-stoel--vrij"><span class="fam-stoel__beeld">${ico('slot-open')}</span>
        <span class="fam-stoel__wie"><span class="fam-stoel__rol">${titel}</span><b>${t.vrij}</b>${reden ? h`<span class="kleur-3">${reden}</span>` : ''}</span>
        ${onder && knop && !reden ? h`<button type="button" class="knop knop--klein knop--hoofd" data-actie="fam-stoel"${stoelBezig ? OW.ruw(' aria-busy="true"') : ''}>${t.stoelNeem}</button>` : ''}</li>`;
    }
    const ln = z.computer ? 0 : lidNr(z);
    const beschermd = z.beschermdTot && z.beschermdTot > OW.nu();
    return h`<li class="fam-stoel">
      ${z.computer ? h`<span class="fam-stoel__beeld fam-stoel__beeld--computer">${ico('gleufhoed')}</span>`
        : h`<canvas class="fam-stoel__beeld" width="48" height="48" aria-hidden="true" data-eigen data-portret="${z.naam}" data-rang="${z.rang == null ? '' : String(z.rang)}"></canvas>`}
      <span class="fam-stoel__wie"><span class="fam-stoel__rol">${titel}</span><span class="fam-stoel__naam"><b>${z.naam}</b>${ln > 0 ? h`<span class="chip chip--klein ${ln === 2 ? 'chip--hr' : 'chip--vip'} rl-rij__lid">${TX().lidNamen[ln]}</span>` : ''}</span>
        ${beschermd ? h`<span class="kleur-3">${t.beschermd} ${OW.tot(z.beschermdTot)}</span>` : ''}</span>
      ${z.computer ? h`<span class="chip chip--klein">${t.computer}</span>` : z.naam === mijnNaam() ? '' : meld(z.naam)}
    </li>`;
  }
  function stoelenHtml() {
    const t = TX().fam, d = gd.data;
    const f = lidVan() && fam(lidVan());
    if (!f) return '';
    const o = f.onderbazen || [];
    return h`<div class="sectie__kop"><h2 class="kaart__titel">${t.stoelen}</h2></div>
      <ul class="fam-stoelen" role="list">${stoelRij(t.baas, f.baas, d.regels.stoelRang)}${stoelRij(t.onderbaas, o[0] || null, d.regels.stoelRang, true)}${o[0] ? stoelRij(t.onderbaas, o[1] || null, d.regels.stoelRang, true) : stoelRij(t.onderbaas, null, d.regels.stoelRang, true, false)}</ul>`;
  }
  function kasHtml() {
    const t = TX().fam, d = gd.data;
    const f = lidVan() && fam(lidVan());
    const bel = (d && d.jij && d.jij.beloningen) || [];
    if (!f && !bel.length) return '';
    return h`<div class="sectie__kop"><h2 class="kaart__titel">${t.kas}</h2>${ico('kluis', 'ico ico--l kleur-messing')}</div>
      ${f ? h`<p class="fam-kas__bedrag">${geld(f.kas)}</p><p class="kaart__sub">${t.kasZin}</p>` : ''}
      ${bel.length ? h`<h3 class="fam-kas__kop">${t.beloningen}</h3>
        <ul class="fam-kas__lijst" role="list">${bel.map(b => h`<li><span>${t.beloning[b.soort] || b.soort}<span class="kleur-3"> · ${t.periodeNr(b.periode)}</span></span>
          <span class="getal kleur-zwart">${OW.geld.tekst(b.bedrag, { soort: 'bezit', teken: true })}</span>
          <span class="chip chip--klein${b.betaald ? ' chip--geld' : ''}">${b.betaald ? t.betaald : t.komt}</span></li>`)}</ul>` : ''}`;
  }

  // ---------------------------------------------------------------- alle families
  function knopVoor(f) {
    const t = TX().fam, d = gd.data;
    const j = d.jij, nu = OW.nu();
    if (j && j.familie === f.id) return h`<span class="chip chip--messing fam-kaart__mijn">${ico('vink')}${t.jouwFamilie}</span>`;
    if (mijnRang() < f.vanafRang) {
      return h`<button type="button" class="knop knop--breed" aria-disabled="true">${ico('slot', 'ico ico--s')}${t.teLaag(rangNaam(f.vanafRang))}</button>`;
    }
    if (j && j.familie && j.wisselenVanaf > nu) return '';     // één regel boven de lijst zegt tot wanneer
    if (!eisenGehaald(f)) return h`<button type="button" class="knop knop--breed" aria-disabled="true">${ico('slot', 'ico ico--s')}${t.eisenNog}</button>`;
    if (j && j.familie) return h`<button type="button" class="knop knop--breed" data-actie="fam-kies" data-arg="${f.id}">${t.overstappen}</button>`;
    return h`<button type="button" class="knop knop--breed" data-actie="fam-kies" data-arg="${f.id}">${t.lidWorden}</button>`;
  }
  // extra eisen van een familie (klussen, dagen, gewassen): op de kaart, met wat je al hebt, voordat je klikt
  const eisen = f => (Array.isArray(f.eisen) ? f.eisen : []);
  const eisenGehaald = f => eisen(f).every(e => e.gehaald !== false);
  function eisHeb(e) {
    const t = TX().fam;
    if (e.heb == null) return '';
    if (e.soort === 'gewassen') return t.eisHeb(OW.geld.tekst(e.heb, { soort: 'bezit' }));
    if (e.soort === 'dagen') return t.eisHebDagen(e.heb);
    return t.eisHeb(TX().punten(e.heb));
  }
  function eisenHtml(f) {
    if (!eisen(f).length || lidVan() === f.id) return '';
    return h`<ul class="fam-eisen" role="list" aria-label="${TX().fam.eisenLabel}">${eisen(f).map(e => h`<li class="${e.gehaald ? 'is-gehaald' : ''}">
      ${ico(e.gehaald ? 'vink' : 'slot', 'ico ico--s')}<span>${e.tekst}${!e.gehaald && e.heb != null ? h`<span class="kleur-3"> · ${eisHeb(e)}</span>` : ''}</span></li>`)}</ul>`;
  }
  function alleHtml() {
    const t = TX().fam, d = gd.data;
    if (!d) return h`<div class="sectie__kop"><h2>${t.alleFamilies}</h2></div><div class="fam-alle">${Array.from({ length: 6 }, () => h`<div class="kaart fam-kaart skelet"></div>`)}</div>`;
    const lijst = d.families.slice().sort((a, b) => a.vanafRang - b.vanafRang || FAM().familie(a.id).nr - FAM().familie(b.id).nr);
    const j = d.jij;
    const vast = j && j.familie && j.wisselenVanaf > OW.nu();
    return h`<div class="sectie__kop"><h2 id="fam-a">${t.alleFamilies}</h2></div>
      <p class="kleur-2 fam-zin">${t.alleZin}</p>
      ${vast ? h`<p class="tipvak fam-vast">${ico('klok')}<span class="tipvak__tekst">${t.wisselVanafZin(datum(j.wisselenVanaf))}</span></p>` : ''}
      <ul class="fam-alle${j && j.familie ? ' fam-alle--lid' : ''}" role="list">${lijst.map(f => h`<li class="kaart fam-kaart${lidVan() === f.id ? ' is-jij' : ''}${mijnRang() < f.vanafRang ? ' is-dicht' : ''}" data-k="${f.id}">
        <div class="fam-kaart__kop">${wapen(f.id, 52)}
          <div class="krimp"><h3 class="fam-kaart__naam">${f.naam}</h3><p class="fam-kaart__sterk">${f.sterk.charAt(0).toUpperCase() + f.sterk.slice(1)}</p></div></div>
        <div class="fam-kaart__feiten">
          ${mijnRang() < f.vanafRang ? '' : h`<span>${ico('ster', 'ico ico--s')}${t.vanaf(rangNaam(f.vanafRang))}</span>`}
          <span>${ico('familie', 'ico ico--s')}${t.leden(f.leden)}</span>
          <span>${ico('stad', 'ico ico--s')}${t.delen[f.deel] || ''}</span>
        </div>
        ${eisenHtml(f)}
        ${knopVoor(f)}
      </li>`)}</ul>`;
  }

  function skelet(n) {
    return h`<div class="stapel stapel--klein">${Array.from({ length: n }, (x, i) => h`<div class="skelet fam-skelet" style="--i:${i}"></div>`)}</div>`;
  }
  function foutHtml() {
    const t = TX();
    return h`<div class="foutvak" role="alert">${ico('let-op')}<div class="krimp"><p>${t.fout}</p>
      <button type="button" class="knop knop--klein" data-actie="fam-opnieuw">${t.opnieuw}</button></div></div>`;
  }

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    return h`<div class="fam">
      <section class="fam-kop" aria-labelledby="fam-t">
        <canvas class="fam-kop__beeld" width="1200" height="330" aria-hidden="true" data-eigen></canvas>
        <canvas class="fam-kop__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
        <span data-vak="fam-beeld" hidden></span><span data-vak="fam-lidstand" hidden></span>
        <div class="fam-kop__inhoud" data-vak="fam-kop"></div>
      </section>
      <div data-vak="fam-fout"></div>
      <div class="fam-raster">
        <div class="kolom">
          <section class="fam-blok fam-blok--alle" aria-labelledby="fam-a" data-vak="fam-alle"></section>
          <section class="kaart kaart--ruim fam-periode" aria-labelledby="fam-p" data-vak="fam-periode"></section>
          <section class="kaart kaart--ruim fam-slagkaart" data-vak="fam-slag"></section>
        </div>
        <div class="kolom">
          <section class="kaart kaart--ruim fam-stoelkaart" data-vak="fam-stoelen"></section>
          <section class="kaart kaart--ruim fam-kas" data-vak="fam-kas"></section>
        </div>
      </div>
    </div>`;
  }

  OW.pagina('jij-familie', {
    pad: '/game/jij/familie', titel: 'Familie',
    bouw(root, p) {
      OW.morph(root, geraamte().html);
      const klaar = () => !!(TX() && FAM());
      const sleutelData = () => [klaar(), gd.t, !!gd.data];
      p.vak('fam-kop', () => sleutelData().concat(mijnRang(), JSON.stringify(OW.aanzien.mijn())), () => (klaar() ? kopHtml() : ''));
      p.vak('fam-fout', () => [!!gd.fout && !gd.data, klaar()], () => (gd.fout && !gd.data && klaar() ? foutHtml() : ''));
      // zonder familie staat de keuze bovenaan, met familie onderaan (alleen de volgorde wisselt, in css)
      const raster = root.querySelector('.fam-raster');
      // op de computer: zonder familie staat de stand rechts naast de keuze, met familie onder Aan tafel en de kas, zodat
      // geen kolom half leeg blijft (op de telefoon bepaalt de css de volgorde)
      p.vak('fam-lidstand', () => !!lidVan(), () => {
        raster.classList.toggle('is-lid', !!lidVan());
        const rechts = raster.children[1], stand = root.querySelector('.fam-periode');
        if (rechts && stand) { if (lidVan()) rechts.appendChild(stand); else rechts.prepend(stand); }
        return '';
      });
      p.vak('fam-periode', () => {
        const d = gd.data;
        return sleutelData().concat(d ? OW.nu() >= d.periode.oorlogVan : false, d ? d.periode.nr : 0);
      }, () => (klaar() ? periodeHtml() : ''));
      p.vak('fam-slag', () => sleutelData().concat(mijnRang(), gd.data ? OW.nu() >= gd.data.periode.oorlogVan : false, slagSpel.bezig, slagSpel.n),
        () => (klaar() ? slagHtml() : ''));
      p.vak('fam-stoelen', () => sleutelData().concat(stoelBezig, mijnRang()), () => {
        if (!klaar()) return '';
        portrettenStraks(root);
        return stoelenHtml();
      });
      p.vak('fam-kas', () => sleutelData(), () => (klaar() ? kasHtml() : ''));
      p.vak('fam-alle', () => sleutelData().concat(mijnRang()), () => (klaar() ? alleHtml() : ''));

      // sfeerbeeld: grachtengevels (uit Start) met een zweem van je familie, en je personage ernaast
      const beeld = root.querySelector('.fam-kop__beeld');
      const pop = root.querySelector('.fam-kop__pop');
      p.vak('fam-beeld', () => [document.documentElement.getAttribute('data-dagdeel') || '', lidVan() || ''], () => {
        if (OW.straatbeeld) OW.straatbeeld.teken(beeld, { zaad: 53 });
        const f = lidVan();
        const k = WAPEN[f] || null;
        const kop = root.querySelector('.fam-kop');
        if (kop) kop.style.setProperty('--fam-kleur', k ? k[1] : 'transparent');
        if (f && OW.schil && OW.schil.tekenPersoon) { try { OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 300 }).catch(() => {}); } catch (e) { pop.hidden = true; } }
        else pop.hidden = true;
        return '';
      });
      haal().then(ruimSlag).catch(() => {});
    }
  });

  // ---------------------------------------------------------------- acties
  OW.actie('fam-opnieuw', () => haal());
  OW.actie('fam-slag', () => speelSlag('slag'));
  OW.actie('fam-duel', () => speelSlag('duel'));
  async function kies(id) {
    const t = TX().fam;
    let a;
    try { a = await OW.api.post('/api/familie/kies', { familie: id }); } catch (e) {
      // 409 eisen: de server stuurt de eisen mee; de kaart toont ze meteen (de melding met de zin komt van kern/actie.js)
      if (e && e.code === 'eisen') {
        const f = fam(id), ei = (e.lijf && e.lijf.eisen) || (e.extra && e.extra.eisen);
        if (f && Array.isArray(ei)) { f.eisen = ei; gd.t = OW.nu(); OW.na(false); }
      }
      throw e;
    }
    await haal().catch(() => {});
    const f = fam(id);
    if (a && !a.al) OW.meld({ soort: 'winst', titel: t.welkom(f ? f.naam : ''), ico: 'familie' });
    w.scrollTo({ top: 0, behavior: 'auto' });
  }
  OW.actie('fam-kies', async (arg, el) => {
    const t = TX().fam;
    const id = String(arg || '');
    const f = fam(id);
    if (!f) return;
    if (lidVan()) {
      OW.venster({
        titel: t.overstappenVraag(f.naam), uitleg: t.overstappenUitleg, vorm: 'midden', opener: el, veilig: 0,
        knoppen: [{ tekst: 'Annuleren', soort: 'stil' }, { tekst: t.overstappen, soort: 'hoofd', actie: 'fam-kies-ja', arg: id }]
      });
      return;
    }
    // ook de eerste keer een vraag: daarna zit je een week vast
    OW.venster({
      titel: t.lidWordenVraag(f.naam), uitleg: t.lidWordenUitleg, vorm: 'midden', opener: el, veilig: 0,
      knoppen: [{ tekst: 'Annuleren', soort: 'stil' }, { tekst: t.lidWorden, soort: 'hoofd', actie: 'fam-kies-ja', arg: id }]
    });
  });
  OW.actie('fam-kies-ja', arg => kies(String(arg || '')));
  // een vrije Onderbaas-stoel: de server kent onder1 en onder2; de lijst zegt niet welke vrij is, dus bij "bezet" de andere
  let stoelBezig = false;
  OW.actie('fam-stoel', async () => {
    if (stoelBezig) return;
    stoelBezig = true; OW.na(false);
    try {
      try { await OW.api.post('/api/familie/stoel', { stoel: 'onder1' }); } catch (e) {
        if (!(e && e.code === 'bezet')) throw e;
        await OW.api.post('/api/familie/stoel', { stoel: 'onder2' });
      }
      OW.meld({ soort: 'winst', titel: TX().fam.stoelGenomen, ico: 'kroon' });
    } finally {
      stoelBezig = false;
      await haal().catch(() => {});
    }
  });
  OW.actie('fam-weg', (arg, el) => {
    const t = TX().fam, f = fam(lidVan());
    if (!f) return;
    OW.venster({
      titel: t.weggaanVraag(f.naam), uitleg: t.weggaanUitleg, vorm: 'midden', opener: el, veilig: 0,
      knoppen: [{ tekst: 'Annuleren', soort: 'stil' }, { tekst: t.weggaanJa, soort: 'gevaar', actie: 'fam-weg-ja' }]
    });
  });
  OW.actie('fam-weg-ja', async () => {
    const t = TX().fam, f = fam(lidVan());
    await OW.api.post('/api/familie/verlaat', {});
    await haal().catch(() => {});
    OW.meld({ soort: 'info', titel: t.weggegaan(f ? f.naam : ''), ico: 'familie' });
  });
})(globalThis);
