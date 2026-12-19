/* ui/doelen.js (M2-22, ontwerp 01 §2.1 en §9.7, 03 §3.4, §3.5 en §7): dagdoelen, reeks, extra XP, contracten,
 * gebeurtenissen en het seizoenspad in beeld.
 *
 * De server beslist alles (server/routes/doelen.js, contracten.js, seizoen.js). Dit bestand houdt één voorraad bij met
 * wat de server laatst zei, tekent de onderdelen als HTML (de pagina Jij › Doelen) en geeft Start de stand voor de chip; het
 * doet de acties. Elke knop reageert in dezelfde handler: het beeld toont meteen de nieuwe stand (opgehaald, gekozen,
 * extra XP aan) en het antwoord van de server vervangt dat. Lukt het niet, dan valt het beeld terug en zegt een melding
 * waarom, in de woorden van de server.
 *
 * Voortgang telt zichtbaar mee na een klus: zodra de doelen één keer geladen zijn, kijkt een vak buiten de pagina naar
 * T (XP, contant, bank, kluis) en naar de speldag. Verandert daar iets (een klus, witwassen, de dagwissel om 05:00), dan
 * haalt hij de doelen opnieuw op. Een doel dat meer voortgang kreeg, krijgt even een gloed op zijn getal; een doel dat
 * net gehaald is, geeft een melding met de knop Ophalen. Zonder verandering in T doet dit niets (geen verzoek op een klok).
 * Het volgende doel in de HUD (kern/doel.js) krijgt de bron "dagdoel": een gehaald doel om op te halen, of een doel dat
 * voor 60% of meer af is.
 *
 *   OW.doelen.st                       de voorraad: {d, c, s, g} = antwoorden van /api/doelen, /api/contracten,
 *                                      /api/seizoen en /api/gebeurtenissen; fout, laden; voor tests
 *   OW.doelen.haal(welk)               'd' | 'c' | 's' | 'g' (of een lijst); geeft een belofte
 *   OW.doelen.sleutel.<deel>()         sleutel voor een vak (OW.vak): dag, reeks, boost, contracten, gebeurtenissen, seizoen
 *   OW.doelen.html.<deel>()            de HTML van dat deel (Ruw)
 *   OW.doelen.stand()                  {af, n, ophalen} voor de chip "Doelen 1/3" op Start, of null (eerst haal('d'))
 *
 * Acties (data-actie): doel-ophalen "dag|vak", doel-ruil vak, doel-focus focus, doel-extra bron, contract-kies nr,
 * contract-ophalen "week|nr", seizoen-ophalen, doelen-opnieuw. Geluid bij ophalen: OW.geluid.speel('geld-erbij'), bij
 * de bonus voor alle drie en bij treden 'rang-omhoog'. Animaties alleen met transform en opacity; bij minder beweging uit.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.doelen;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = c => OW.geld.tekst(c, { soort: 'gewoon' });
  const getal = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const URL = { d: '/api/doelen', c: '/api/contracten', s: '/api/seizoen', g: '/api/gebeurtenissen' };

  const FOCUS_ICO = { klussen: 'masker', autos: 'auto', dealen: 'handel', familie: 'familie', training: 'halter', wit: 'witwassen', afwisseling: 'ruit' };
  const FOCUS_KLEUR = { klussen: 'messing', autos: 'energie', dealen: 'zwart', familie: 'gezocht', training: 'geld', wit: 'geld', afwisseling: '' };
  const GEBEURT_ICO = { razzia: 'politie', transport: 'auto', stroomstoring: 'let-op', feestavond: 'bekers', beurspaniek: 'daling',
    grote_vangst: 'boeien', veiling: 'hamer', havenstaking: 'boot', nieuwe_week: 'envelop', marktdag: 'handel', uitgaansavond: 'bekers', rustdag: 'bed' };
  const TREDE_ICO = { geld: 'munt', kleding: 'shirt', kleur: 'ster', rand: 'ruit', titel: 'kroon' };
  const MIJL_ICO = { boost: 'xp', kleur: 'ster', geld: 'munt', kleding: 'shirt', titel: 'kroon' };

  // ---------------------------------------------------------------- de voorraad
  const st = {
    d: null, c: null, s: null, g: null,
    fout: {}, bezig: {}, versie: { d: 0, c: 0, s: 0, g: 0 },
    lv: 0,                                  // versie van het voorlopige beeld
    lok: { op: new Set(), ruil: new Set(), focus: null, extraTot: 0, kies: new Set(), cop: new Set(), treden: false },
    klap: new Set(),                        // contracten die open staan (Doelen kort: één regel per contract)
    gloed: new Map(),                       // 'dag:vak' → tijdstip waarop de voortgang steeg
    innen: new Map(),                       // sleutel → tijdstip van ophalen (animatie)
    eerste: true
  };
  const bump = () => { st.lv++; OW.na(false); };

  function sleutelDoel(x) { return x.dag + ':' + x.vak; }

  const inZachteStart = () => {
    const i = OW.klussen && OW.klussen.info ? OW.klussen.info() : null;
    return !!(i && i.klusNr != null && i.klusNr <= 5);
  };

  // nieuwe doelen: wat steeg er, wat is net gehaald
  function vergelijk(oud, nieuw) {
    if (!oud || !nieuw) return;
    const voor = new Map((oud.doelen || []).map(x => [sleutelDoel(x), x]));
    for (const x of nieuw.doelen || []) {
      const v = voor.get(sleutelDoel(x));
      if (!v) continue;
      const a = (+v.voortgang || 0) + (v.alt ? +v.alt.voortgang || 0 : 0);
      const b = (+x.voortgang || 0) + (x.alt ? +x.alt.voortgang || 0 : 0);
      if (b > a || (x.af && !v.af)) st.gloed.set(sleutelDoel(x), OW.nu());
      // dagdoelen zie je pas na de eerste vijf klussen (Start toont de chip vanaf klus 6): daarvoor ook geen melding
      if (x.af && !v.af && !x.opgehaald && !inZachteStart()) {
        OW.meld({ soort: 'winst', ico: 'doel', titel: TX().dag.meldGehaald, tekst: x.tekst,
          actie: { tekst: TX().dag.ophalen, naam: 'doel-ophalen', arg: x.dag + '|' + x.vak } });
      }
    }
  }

  function neem(welk, a) {
    if (!a || typeof a !== 'object') return;
    if (welk === 'd') {
      vergelijk(st.d, a);
      st.d = a;
      if (a.volgendeWissel) OW.wekker(a.volgendeWissel);
      if (a.boost && a.boost.actief) OW.wekker(a.boost.actief.tot);
    } else if (welk === 'c') {
      st.c = a;
      if (a.weekTot) OW.wekker(a.weekTot);
    } else if (welk === 'g') {
      st.g = a;
      for (const x of (a.actief || []).concat(a.straks || [])) { OW.wekker(x.start); OW.wekker(x.eind); }
    } else st[welk] = a;
    st.fout[welk] = null;
    st.versie[welk]++;
    kijker();
    OW.na(false);
  }

  function haalEen(welk) {
    if (st.bezig[welk]) { st.bezig[welk].nog = true; return st.bezig[welk].p; }
    const b = { nog: false, p: null };
    st.bezig[welk] = b;
    b.p = OW.api.get(URL[welk]).then(a => neem(welk, a), e => {
      st.fout[welk] = e || true;
      st.versie[welk]++;
      OW.na(false);
    }).finally(() => {
      st.bezig[welk] = null;
      if (b.nog) haalEen(welk);
    });
    return b.p;
  }
  function haal(welk) {
    const lijst = Array.isArray(welk) ? welk : [welk];
    return Promise.all(lijst.map(haalEen));
  }

  // ---------------------------------------------------------------- de kijker: na een klus of de dagwissel opnieuw ophalen
  let kijkEl = null, kijkSleutel = null;
  const paginaOpen = () => !!document.querySelector('[data-doelen-pagina]');
  function tSleutel() {
    const t = (w.T && w.T.tegoed) || {};
    return [t.xp, t.zwart, t.bank, t.kluis, OW.tijd.dag(OW.nu())].join('|');
  }
  function kijker() {
    if (kijkEl && kijkEl.isConnected) return;
    kijkEl = document.createElement('span');
    kijkEl.hidden = true;
    kijkEl.setAttribute('data-doelen-kijker', '');
    document.body.append(kijkEl);
    kijkSleutel = tSleutel();
    OW.vak(kijkEl, tSleutel, () => {
      const nu = tSleutel();
      if (nu !== kijkSleutel) {
        const nieuweDag = nu.split('|')[4] !== String(kijkSleutel).split('|')[4];
        kijkSleutel = nu;
        const welk = ['d'];
        if (st.c && (paginaOpen() || nieuweDag)) welk.push('c');
        if (st.s && (paginaOpen() || nieuweDag)) welk.push('s');
        if (st.g && nieuweDag) welk.push('g');
        haal(welk);
      }
      return '';
    });
  }

  // ---------------------------------------------------------------- hulp voor het tekenen
  function meter(v, n, o) {
    o = o || {};
    const deel = n > 0 ? Math.max(0, Math.min(1, v / n)) : 0;
    return h`<div class="meter ${o.klasse || 'meter--messing'}" role="meter" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Math.min(v, n)}"
      aria-label="${o.label || ''}"><i style="--w:${deel.toFixed(3)}"></i></div>`;
  }
  const stand = (x, v, n) => (x.geld ? TX().voortgang(euro(v), euro(n)) : TX().voortgang(getal(v), getal(n)));
  // wie achterloopt op het seizoen krijgt dubbele punten (de server zegt het: seizoen.inhaal); dat staat dan ook op de kaart
  const inhaal = () => !!(st.s && st.s.inhaal);
  function beloningChips(b, o) {
    o = o || {};
    if (!b) return '';
    return h`<span class="chips doel-loon">${b.geld ? h`<span class="chip chip--geld">${ico('munt', 'ico ico--s')}${euro(b.geld)}</span>` : ''}${b.xp ? h`<span class="chip chip--messing">${ico('xp', 'ico ico--s')}${TX().xp(b.xp)}</span>` : ''}${b.punten && !o.zonderPunten ? h`<span class="chip" title="${inhaal() ? TX().seizoen.inhaal : ''}">${ico('ster', 'ico ico--s')}${TX().punten(b.punten)}${inhaal() ? h`<b class="doel-dubbel">${TX().seizoen.inhaalKort}</b>` : ''}</span>` : ''}</span>`;
  }
  function munten() {
    return OW.ruw('<span class="doel-munten" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>');
  }
  const laadHtml = () => h`<div class="doel-laden" role="status"><span class="skelet"></span><span class="skelet"></span><span class="skelet"></span><span class="vh">${TX().laden}</span></div>`;
  const foutHtml = () => h`<div class="doel-fout"><p>${TX().fout}</p><button type="button" class="knop knop--klein" data-actie="doelen-opnieuw">${ico('draai', 'ico ico--s')}${TX().opnieuw}</button></div>`;
  const vers = t => t && OW.nu() - t < 1600;
  function opruimAnimaties() {
    const nu = OW.nu();
    for (const [k, t] of st.gloed) if (nu - t > 4000) st.gloed.delete(k);
    for (const [k, t] of st.innen) if (nu - t > 4000) st.innen.delete(k);
  }

  // ---------------------------------------------------------------- dagdoelen
  function doelStaat(x) {
    const k = sleutelDoel(x);
    return { opgehaald: x.opgehaald || st.lok.op.has(k), ruilt: st.lok.ruil.has(x.vak) && x.dag === (st.d && st.d.dag) };
  }

  function doelRij(x, o) {
    o = o || {};
    const t = TX().dag, k = sleutelDoel(x), s = doelStaat(x);
    const ruilOver = st.d ? Math.max(0, st.d.ruil.max - st.d.ruil.gedaan) : 0;
    const kanRuil = (!o.kort || o.ruil) && !x.af && !x.gestapeld && ruilOver > 0 && !s.ruilt;
    const kl = FOCUS_KLEUR[x.focus] || '';
    const v = Math.min(+x.voortgang || 0, x.n);
    const soort = x.gestapeld ? null : x.vak === 2 && st.d ? t.focussen[st.d.focus] || t.vakken[2] : t.vakken[x.vak];
    let actie = '';
    const bedrag = o.kort && x.beloning && x.beloning.geld ? ' ' + euro(x.beloning.geld) : '';
    if (x.af && !s.opgehaald) actie = h`<button type="button" class="knop knop--geld ${o.kort ? 'knop--klein' : ''}" data-actie="doel-ophalen" data-arg="${x.dag}|${x.vak}">${ico('munt', 'ico ico--s')}${t.ophalen}${bedrag}</button>`;
    else if (s.opgehaald) actie = h`<span class="doel__klaar">${ico('vink', 'ico ico--s')}${t.opgehaald}</span>`;
    else if (kanRuil && !o.kort) actie = h`<button type="button" class="knop knop--stil knop--klein doel__ruil" data-actie="doel-ruil" data-arg="${x.vak}">${ico('draai', 'ico ico--s')}${t.ruil}<span class="vh"> ${t.ruilVh(x.tekst)}</span></button>`;
    // kort: ruilen als klein icoon naast het getal
    const ruilKort = o.kort && kanRuil ? h`<button type="button" class="knop knop--stil knop--icoon doel__ruil" data-actie="doel-ruil" data-arg="${x.vak}" title="${t.ruil}">${ico('draai', 'ico ico--s')}<span class="vh">${t.ruilVh(x.tekst)}</span></button>` : '';
    const klassen = ['doel', x.af ? 'is-af' : '', s.opgehaald ? 'is-binnen' : '', vers(st.gloed.get(k)) ? 'is-erbij' : '',
      vers(st.innen.get('d:' + k)) ? 'is-innen' : '', s.ruilt ? 'is-ruilt' : '', o.kort ? 'doel--kort' : ''].filter(Boolean).join(' ');
    if (o.kort) {
      // de weg die het verst is (een doel met een andere weg telt die ook)
      let kv = v, kn = x.n, kg = x.geld;
      if (x.alt && x.alt.n && (+x.alt.voortgang || 0) / x.alt.n > v / Math.max(1, x.n)) { kv = Math.min(+x.alt.voortgang || 0, x.alt.n); kn = x.alt.n; kg = false; }
      return h`<li class="${klassen}" data-k="${k}">
        <span class="doel__ico rij__icoon ${kl ? 'rij__icoon--' + kl : ''}">${ico(x.af ? 'vink' : FOCUS_ICO[x.focus] || 'doel')}</span>
        <div class="doel__tekst"><span class="doel__titel">${s.ruilt ? t.ruilen : x.tekst}</span>
          ${x.af ? '' : meter(kv, kn, { klasse: 'meter--dun meter--messing', label: kg ? stand(x, kv, kn) : TX().voortgang(getal(kv), getal(kn)) })}</div>
        <div class="doel__actie">${actie || h`<span class="doel__getal">${kg ? Math.round(100 * kv / Math.max(1, kn)) + '%' : getal(kv) + '/' + getal(kn)}</span>`}${ruilKort}</div>
        ${munten()}
      </li>`;
    }
    return h`<li class="${klassen}" data-k="${k}">
      <span class="doel__ico rij__icoon ${kl ? 'rij__icoon--' + kl : ''}">${ico(x.af ? 'vink' : FOCUS_ICO[x.focus] || 'doel')}</span>
      <div class="doel__tekst">
        <span class="doel__soort">${soort || ''}${x.gestapeld && !x.af ? h`${t.telt} ${OW.tot(x.tot)}` : ''}</span>
        <b class="doel__titel">${s.ruilt ? t.ruilen : x.tekst}</b>
        <div class="meter__rij doel__stand"><span>${stand(x, v, x.n)}</span><b class="doel__pct">${Math.round(100 * v / Math.max(1, x.n))}%</b></div>
        ${meter(v, x.n, { label: stand(x, v, x.n) })}
        ${x.alt && !x.af ? h`<p class="doel__ander">${t.ander(getal(x.alt.voortgang || 0), getal(x.alt.n))}</p>` : ''}
        <div class="doel__onder">${beloningChips(x.beloning)}<div class="doel__actie">${actie}</div></div>
      </div>
      ${munten()}
    </li>`;
  }

  function dagSleutel() {
    const d = st.d;
    return ['dag', st.versie.d, st.lv, !!st.fout.d, d ? d.doelen.length : -1, st.gloed.size, st.innen.size, inhaal()];
  }

  function dagHtml() {
    const d = st.d, t = TX().dag;
    opruimAnimaties();
    if (!d) return st.fout.d ? foutHtml() : laadHtml();
    const vandaag = d.doelen.filter(x => x.dag === d.dag);
    const eerder = d.doelen.filter(x => x.dag !== d.dag);
    const op = vandaag.filter(x => x.opgehaald || st.lok.op.has(sleutelDoel(x))).length;
    const bonusBinnen = d.alleDrie.opgehaald || (op === 3 && vandaag.length === 3);
    const ruilOver = Math.max(0, d.ruil.max - d.ruil.gedaan - st.lok.ruil.size);
    const focus = st.lok.focus || d.focus;
    return h`${vandaag.length ? h`<ul class="doelen" role="list">${vandaag.map(x => doelRij(x))}</ul>` : h`<p class="doel-leeg">${t.leeg}</p>`}
      <div class="doel-alle ${bonusBinnen ? 'is-binnen' : ''} ${vers(st.innen.get('alle')) ? 'is-innen' : ''}">
        <div class="doel-alle__stippen" aria-hidden="true">${[0, 1, 2].map(i => h`<i class="${i < op ? 'is-aan' : ''}"></i>`)}</div>
        <div class="krimp"><b>${t.alle}</b><span>${bonusBinnen ? t.alleKlaar : t.alleZin(euro(d.alleDrie.beloning.geld), TX().punten(d.alleDrie.beloning.punten))}</span></div>
        ${munten()}
      </div>
      ${eerder.length ? h`<h3 class="doel-sub">${t.eerder}</h3><ul class="doelen doelen--eerder" role="list">${eerder.map(x => doelRij(x))}</ul>` : ''}
      <div class="doel-voet">
        <p class="kleur-2">${t.ruilOver(ruilOver)}</p>
        <fieldset class="doel-focus">
          <legend>${t.focus}</legend>
          <p class="kleur-2">${t.focusZin}</p>
          <div class="doel-focus__keuzes">${d.focussen.map(f => h`<button type="button" class="doel-focus__knop" aria-pressed="${f === focus ? 'true' : 'false'}" data-actie="doel-focus" data-arg="${f}">${ico(FOCUS_ICO[f] || 'doel', 'ico ico--s')}${t.focussen[f] || f}</button>`)}</div>
        </fieldset>
        ${plafondHtml(d.plafond)}
      </div>`;
  }

  // Doelen kort (speeltest eenvoud punt 13): de drie doelen als regels, de bonus voor alle drie en wat één doel oplevert,
  // allemaal uit de getallen van de server (dezelfde die ophalen uitbetaalt)
  function dagKortHtml() {
    const d = st.d, t = TX().dag;
    opruimAnimaties();
    if (!d) return st.fout.d ? foutHtml() : laadHtml();
    const vandaag = d.doelen.filter(x => x.dag === d.dag);
    const eerder = d.doelen.filter(x => x.dag !== d.dag);
    const op = vandaag.filter(x => x.opgehaald || st.lok.op.has(sleutelDoel(x))).length;
    const bonusBinnen = d.alleDrie.opgehaald || (op === 3 && vandaag.length === 3);
    const open = vandaag.find(x => !x.af) || vandaag[0];
    const b = open && open.beloning;
    const ab = d.alleDrie.beloning || {};
    return h`${vandaag.length ? h`<ul class="doelen doelen--kort" role="list">${vandaag.map(x => doelRij(x, { kort: true, ruil: true }))}</ul>` : h`<p class="doel-leeg">${t.leeg}</p>`}
      <div class="doel-alle doel-alle--kort ${bonusBinnen ? 'is-binnen' : ''} ${vers(st.innen.get('alle')) ? 'is-innen' : ''}">
        <div class="doel-alle__stippen" aria-hidden="true">${[0, 1, 2].map(i => h`<i class="${i < op ? 'is-aan' : ''}"></i>`)}</div>
        <span class="krimp">${bonusBinnen ? t.alleKlaar : t.alleKort(ab.geld ? euro(ab.geld) : '')}</span>
        ${munten()}
      </div>
      ${b && !bonusBinnen ? h`<p class="doel-per kleur-2">${t.perDoel(b.geld ? euro(b.geld) : '', b.xp ? TX().xp(b.xp) : '')}</p>` : ''}
      ${eerder.length ? h`<h3 class="doel-sub">${t.eerder}</h3><ul class="doelen doelen--eerder doelen--kort" role="list">${eerder.map(x => doelRij(x, { kort: true }))}</ul>` : ''}`;
  }
  function focusSleutel() { return ['focus', st.versie.d, st.lv, !!st.d]; }
  function focusHtml() {
    const d = st.d, t = TX().dag;
    if (!d) return '';
    const focus = st.lok.focus || d.focus;
    const ruilOver = Math.max(0, d.ruil.max - d.ruil.gedaan - st.lok.ruil.size);
    return h`<fieldset class="doel-focus">
        <legend>${t.focus}</legend>
        <p class="kleur-2">${t.focusZin} ${t.ruilOver(ruilOver)}</p>
        <div class="doel-focus__keuzes">${d.focussen.map(f => h`<button type="button" class="doel-focus__knop" aria-pressed="${f === focus ? 'true' : 'false'}" data-actie="doel-focus" data-arg="${f}">${ico(FOCUS_ICO[f] || 'doel', 'ico ico--s')}${t.focussen[f] || f}</button>`)}</div>
      </fieldset>
      ${plafondHtml(d.plafond)}`;
  }

  function plafondHtml(p) {
    if (!p || !p.plafond) return '';
    return h`<p class="doel-plafond">${ico('info', 'ico ico--s')}<span>${p.ruimte > 0 ? TX().plafond(euro(p.ruimte), euro(p.plafond)) : TX().plafondVol(euro(p.plafond))}</span></p>`;
  }

  // ---------------------------------------------------------------- reeks
  function reeksSleutel() { const r = st.d && st.d.reeks; return ['reeks', st.versie.d, !!st.fout.d, r ? r.lengte : -1]; }
  function reeksHtml() {
    const d = st.d, t = TX().reeks;
    if (!d) return st.fout.d ? foutHtml() : laadHtml();
    const r = d.reeks;
    const M = (OW.data && OW.data.doelen && OW.data.doelen.MIJLPALEN) || [];
    const volgende = M.find(m => m.dagen > r.beste);
    const gebruikt = Math.max(0, 2 - r.pauzeOver);
    return h`<div class="reeks__kop">
        <div class="reeks__getal"><span class="reeks__vlam" aria-hidden="true">${ico('ster-vol', 'ico ico--l')}</span><b>${getal(r.lengte)}</b><span>${t.eenheid(r.lengte)}</span></div>
        <div class="krimp"><p>${t.zin}</p><p class="${r.vandaagGeteld ? 'kleur-geld' : 'kleur-messing'}">${r.vandaagGeteld ? t.vandaagJa : t.vandaagNee}</p></div>
      </div>
      <div class="reeks__vrij">
        <span class="reeks__vrij-titel">${t.vrij}</span>
        <span class="reeks__vrij-dagen">${[0, 1].map(i => h`<span class="reeks__vrijdag ${i < gebruikt ? 'is-gebruikt' : ''}">${ico(i < gebruikt ? 'pauze' : 'bed', 'ico ico--s')}<span>${i < gebruikt ? t.vrijGebruikt : t.vrijOpen}</span></span>`)}</span>
      </div>
      <p class="reeks__uitleg">${t.vrijOver(r.pauzeOver)} ${t.uitleg}</p>
      <ol class="reeks__mijl" role="list" aria-label="${t.mijlpalen}">${M.map(m => {
        const binnen = r.beste >= m.dagen;
        return h`<li class="${binnen ? 'is-binnen' : m === volgende ? 'is-volgende' : ''}"><span class="reeks__mijl-ico">${ico(binnen ? 'vink' : MIJL_ICO[m.soort] || 'ster', 'ico ico--s')}</span><b>${m.dagen}</b><span class="vh"> dagen: ${t.soorten[m.soort] || m.soort}${binnen ? ', ' + t.binnen : ''}</span></li>`;
      })}</ol>
      <p class="kleur-2 reeks__volgende">${volgende ? t.volgende(volgende.dagen, volgende.dagen - r.beste, t.soorten[volgende.soort] || volgende.soort) : t.alles}${r.beste > r.lengte ? h` · ${t.beste(r.beste)}` : ''}</p>`;
  }

  // ---------------------------------------------------------------- extra XP
  function extraNu() {
    const b = st.d && st.d.boost;
    const tot = Math.max(b && b.actief ? b.actief.tot : 0, st.lok.extraTot || 0);
    return tot > OW.nu() ? tot : 0;
  }
  function boostSleutel() { const b = st.d && st.d.boost; return ['boost', st.versie.d, st.lv, !!st.fout.d, extraNu() > 0, b ? b.reeks + ':' + b.lid : '']; }
  function boostHtml() {
    const d = st.d, t = TX().boost;
    if (!d) return st.fout.d ? foutHtml() : laadHtml();
    const b = d.boost, tot = extraNu();
    if (tot) {
      const begin = tot - (b.duurMs || 1800000);
      return h`<div class="extra extra--aan">
        <span class="extra__ico" aria-hidden="true">${ico('xp', 'ico ico--l')}</span>
        <div class="krimp"><span class="extra__label">${t.loopt}</span><b class="extra__tijd getal">${OW.tot(tot)}</b>
          <span class="extra__balk" aria-hidden="true"><i ${OW.cdBalk(begin, tot)}></i></span></div>
      </div><p class="kleur-2">${t.zin}</p>`;
    }
    const n = (b.reeks || 0) + (b.lid || 0);
    if (!n) return h`<div class="extra"><span class="extra__ico" aria-hidden="true">${ico('xp', 'ico ico--l')}</span><p class="krimp">${t.geen}</p></div>`;
    const delen = [b.reeks ? t.reeks(b.reeks) : '', b.lid ? t.lid(b.lid) : ''].filter(Boolean).join(' en ');
    return h`<div class="extra"><span class="extra__ico" aria-hidden="true">${ico('xp', 'ico ico--l')}</span>
        <div class="krimp"><span class="extra__label">${t.voorraad}</span><b>${delen}</b><p class="kleur-2">${t.zin}</p></div></div>
      <button type="button" class="knop knop--breed extra__knop" data-actie="doel-extra" data-arg="${b.reeks ? 'reeks' : 'lid'}">${ico('xp', 'ico ico--s')}${t.knop}</button>`;
  }

  // ---------------------------------------------------------------- contracten
  const OPDRACHTGEVER_KLEUR = { 'Ome Joop': 'messing', Kees: 'geld', 'Madame Lin': 'gezocht', Sjaak: 'energie', 'Advocaat Brouwer': 'zwart' };
  const letters = n => String(n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();

  // Een contract als één regel (speeltest eenvoud punt 13): wie, naam en stand; een tik klapt de delen en de beloning uit
  function contractKort(x, o) {
    const t = TX().contract, k = x.week + ':' + x.nr;
    const opgehaald = x.opgehaald || st.lok.cop.has(k);
    const open = st.klap.has(k);
    let actie = '';
    if (o.aanbod) {
      const vol = st.c && (st.c.kiezen.gedaan + st.lok.kies.size) >= st.c.kiezen.max;
      actie = vol ? '' : h`<button type="button" class="knop knop--klein" data-actie="contract-kies" data-arg="${x.nr}">${t.neem}<span class="vh"> ${t.neemVh(x.naam)}</span></button>`;
    } else if (x.af && !opgehaald) actie = h`<button type="button" class="knop knop--geld knop--klein" data-actie="contract-ophalen" data-arg="${x.week}|${x.nr}">${ico('munt', 'ico ico--s')}${t.ophalen}</button>`;
    else if (opgehaald) actie = h`<span class="doel__klaar">${ico('vink', 'ico ico--s')}${t.opgehaald}</span>`;
    const kl = OPDRACHTGEVER_KLEUR[x.opdrachtgever] || 'messing';
    const klaar = x.delen.filter(dl => (+dl.voortgang || 0) >= dl.n).length;
    const sub = o.aanbod ? h`${x.opdrachtgever} · ${x.beloning && x.beloning.geld ? euro(x.beloning.geld) : ''}`
      : x.af ? h`<span class="kleur-geld">${t.af}</span>` : t.delenKlaar(klaar, x.delen.length);
    return h`<li class="contract contract--kort ${x.af ? 'is-af' : ''} ${opgehaald ? 'is-binnen' : ''} ${vers(st.innen.get('c:' + k)) ? 'is-innen' : ''}" data-k="${k}">
      <button type="button" class="contract__klap" data-actie="contract-klap" data-arg="${k}" aria-expanded="${open ? 'true' : 'false'}">
        <span class="contract__wie contract__wie--${kl}" aria-hidden="true">${letters(x.opdrachtgever)}</span>
        <span class="contract__regel"><b class="doel__titel">${x.naam}</b><small>${sub}</small></span>
        ${ico('pijl-o', 'ico ico--s contract__pijl')}
      </button>
      <div class="doel__actie">${actie}</div>
      ${open ? h`<div class="contract__meer">
        <ul class="contract__delen" role="list">${x.delen.map((dl, i) => h`<li data-k="${i}"><div class="meter__rij"><span>${dl.tekst}</span>${o.aanbod ? '' : h`<b>${getal(Math.min(+dl.voortgang || 0, dl.n))}/${getal(dl.n)}</b>`}</div>${o.aanbod ? '' : meter(Math.min(+dl.voortgang || 0, dl.n), dl.n, { klasse: 'meter--dun meter--messing', label: dl.tekst })}</li>`)}</ul>
        ${o.aanbod || x.af ? '' : h`<p class="contract__status">${x.doorgeschoven ? h`${t.door} · ` : ''}${t.loopt} ${OW.tot(x.tot)}</p>`}
        ${beloningChips(x.beloning)}
      </div>` : ''}
      ${munten()}
    </li>`;
  }
  function contractKortHtml() {
    const c = st.c, t = TX().contract;
    if (!c) return st.fout.c ? foutHtml() : laadHtml();
    const gekozen = c.kiezen.gedaan + st.lok.kies.size;
    const lopend = c.lopend.slice();
    const aanbod = [];
    for (const x of c.aanbod) (st.lok.kies.has(x.nr) ? lopend : aanbod).push(x);
    const vol = gekozen >= c.kiezen.max;
    return h`<p class="contract-stand contract-stand--kort"><span class="contract-stand__stippen" aria-hidden="true">${Array.from({ length: c.kiezen.max }, (_, i) => h`<i class="${i < gekozen ? 'is-aan' : ''}"></i>`)}</span>
        <b>${t.gekozen(Math.min(gekozen, c.kiezen.max), c.kiezen.max)}</b><span class="kleur-2 duw">${t.weekEind} ${OW.tot(c.weekTot)}</span></p>
      ${lopend.length ? h`<ul class="doelen" role="list">${lopend.map(x => contractKort(x, {}))}</ul>` : ''}
      ${aanbod.length && !vol ? h`<ul class="doelen doelen--aanbod" role="list">${aanbod.map(x => contractKort(x, { aanbod: true }))}</ul>` : ''}`;
  }

  function contractRij(x, o) {
    const t = TX().contract, k = x.week + ':' + x.nr;
    const gekozen = x.gekozen || st.lok.kies.has(x.nr) && x.week === (st.c && st.c.week);
    const opgehaald = x.opgehaald || st.lok.cop.has(k);
    let actie = '';
    if (o.aanbod) {
      const vol = st.c && (st.c.kiezen.gedaan + st.lok.kies.size) >= st.c.kiezen.max;
      actie = vol ? '' : h`<button type="button" class="knop knop--klein" data-actie="contract-kies" data-arg="${x.nr}">${ico('plus', 'ico ico--s')}${t.neem}<span class="vh"> ${t.neemVh(x.naam)}</span></button>`;
    } else if (x.af && !opgehaald) actie = h`<button type="button" class="knop knop--geld knop--klein" data-actie="contract-ophalen" data-arg="${x.week}|${x.nr}">${ico('munt', 'ico ico--s')}${t.ophalen}</button>`;
    else if (opgehaald) actie = h`<span class="doel__klaar">${ico('vink', 'ico ico--s')}${t.opgehaald}</span>`;
    const kl = OPDRACHTGEVER_KLEUR[x.opdrachtgever] || 'messing';
    const status = o.aanbod ? '' : x.af ? h`<span class="kleur-geld">${t.af}</span>`
      : h`${x.doorgeschoven ? h`${t.door} · ` : ''}${t.loopt} ${OW.tot(x.tot)}`;
    return h`<li class="contract ${x.af ? 'is-af' : ''} ${opgehaald ? 'is-binnen' : ''} ${gekozen && o.aanbod ? 'is-gekozen' : ''} ${vers(st.innen.get('c:' + k)) ? 'is-innen' : ''}" data-k="${k}">
      <span class="contract__wie contract__wie--${kl}" aria-hidden="true">${letters(x.opdrachtgever)}</span>
      <div class="contract__tekst">
        <span class="doel__soort">${x.opdrachtgever}</span>
        <b class="doel__titel">${x.naam}</b>
        <ul class="contract__delen" role="list">${x.delen.map((dl, i) => h`<li data-k="${i}"><div class="meter__rij"><span>${dl.tekst}</span>${o.aanbod ? '' : h`<b>${getal(Math.min(+dl.voortgang || 0, dl.n))}/${getal(dl.n)}</b>`}</div>${o.aanbod ? '' : meter(Math.min(+dl.voortgang || 0, dl.n), dl.n, { klasse: 'meter--dun meter--messing', label: dl.tekst })}</li>`)}</ul>
        ${status ? h`<p class="contract__status">${status}</p>` : ''}
        <div class="doel__onder">${beloningChips(x.beloning)}<div class="doel__actie">${actie}</div></div>
      </div>
      ${munten()}
    </li>`;
  }

  function contractSleutel() { return ['c', st.versie.c, st.lv, !!st.fout.c, inhaal()]; }
  function contractHtml() {
    const c = st.c, t = TX().contract;
    if (!c) return st.fout.c ? foutHtml() : laadHtml();
    const gekozen = c.kiezen.gedaan + st.lok.kies.size;
    const lopend = c.lopend.slice();
    const aanbod = [];
    for (const x of c.aanbod) (st.lok.kies.has(x.nr) ? lopend : aanbod).push(x);
    const rep = Object.entries(c.reputatie || {});
    return h`<div class="contract-stand">
        <div class="contract-stand__stippen" aria-hidden="true">${Array.from({ length: c.kiezen.max }, (_, i) => h`<i class="${i < gekozen ? 'is-aan' : ''}"></i>`)}</div>
        <b>${t.gekozen(Math.min(gekozen, c.kiezen.max), c.kiezen.max)}</b>
        <span class="kleur-2 duw">${t.weekEind} ${OW.tot(c.weekTot)}</span>
      </div>
      <h3 class="doel-sub">${t.jouw}</h3>
      ${lopend.length ? h`<ul class="doelen" role="list">${lopend.map(x => contractRij(x, {}))}</ul>` : h`<p class="doel-leeg">${t.leegJouw}</p>`}
      ${aanbod.length ? h`<h3 class="doel-sub">${t.aanbod}</h3>${gekozen >= c.kiezen.max ? h`<p class="doel-leeg">${t.vol}</p>` : h`<ul class="doelen doelen--aanbod" role="list">${aanbod.map(x => contractRij(x, { aanbod: true }))}</ul>`}` : ''}
      <p class="kleur-2 contract-uitleg">${t.uitleg} ${t.bonus}</p>
      ${rep.length ? h`<div class="contract-rep"><span class="kleur-2">${t.rep}</span><span class="chips">${rep.map(([naam, n]) => h`<span class="chip">${naam}: ${t.repN(n)}</span>`)}</span></div>` : ''}`;
  }

  // ---------------------------------------------------------------- gebeurtenissen
  function gebeurtSleutel() {
    const g = st.g, nu = OW.nu();
    if (!g) return ['g', st.versie.g, !!st.fout.g];
    const lijst = (g.actief || []).concat(g.straks || []);
    return ['g', st.versie.g, lijst.map(x => (x.start <= nu ? 'a' : 's') + (x.eind > nu ? 1 : 0)).join('')];
  }
  // de tekst van een gebeurtenis begint soms met de naam ("Rustdag: training 25% goedkoper."); die staat er al boven
  function zonderNaam(x) {
    const t = String(x.tekst || ''), n = String(x.naam || '');
    if (!n || !t.startsWith(n + ':')) return t;
    const rest = t.slice(n.length + 1).trim();
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  function gebeurtHtml() {
    const g = st.g, t = TX().gebeurt;
    if (!g) return st.fout.g ? foutHtml() : laadHtml();
    const nu = OW.nu();
    const lijst = (g.actief || []).concat(g.straks || []).filter(x => x.eind > nu);
    const nuBezig = lijst.filter(x => x.start <= nu), straks = lijst.filter(x => x.start > nu);
    if (!lijst.length) return h`<p class="doel-leeg">${t.leeg}</p>`;
    const rij = (x, bezig) => h`<li class="gebeurt ${bezig ? 'is-bezig' : ''}" data-k="${x.ref}">
      <span class="rij__icoon ${bezig ? 'rij__icoon--gezocht' : ''}">${ico(GEBEURT_ICO[x.soort] || 'krant')}</span>
      <div class="krimp"><b class="doel__titel">${x.naam}</b><span class="gebeurt__tekst">${zonderNaam(x)}</span></div>
      <span class="gebeurt__tijd">${bezig ? t.nog : t.begint}<b class="getal">${OW.tot(bezig ? x.eind : x.start)}</b></span>
    </li>`;
    return h`${nuBezig.length ? h`<h3 class="doel-sub">${t.nu}</h3><ul class="gebeurten" role="list">${nuBezig.map(x => rij(x, true))}</ul>` : ''}
      ${straks.length ? h`<h3 class="doel-sub">${t.straks}</h3><ul class="gebeurten" role="list">${straks.map(x => rij(x, false))}</ul>` : ''}`;
  }

  // ---------------------------------------------------------------- seizoenspad
  function seizoenSleutel() { return ['s', st.versie.s, st.lv, !!st.fout.s]; }
  function openTreden() { return st.s ? st.s.spoor.filter(x => x.gehaald && !x.opgehaald) : []; }
  function seizoenKopHtml() {
    const s = st.s, t = TX().seizoen;
    if (!s) return '';
    const sz = s.seizoen;
    return h`<div class="seizoen__kop">
      <div class="krimp"><span class="seizoen__label">${t.label}</span><h2 class="seizoen__naam" id="dg-seizoen-t">${sz.naam}</h2>
        <p class="kleur-2">${t.week(sz.week, sz.weken)} · ${t.eind} ${OW.tot(sz.eind)}</p></div>
      <div class="seizoen__stand"><b class="getal">${s.treden}</b><span>${t.van(s.spoor.length)}</span><small>${t.punten(s.punten)}</small></div>
    </div>`;
  }
  function seizoenHtml() {
    const s = st.s, t = TX().seizoen;
    if (!s) return st.fout.s ? h`<h2 class="kaart__titel" id="dg-seizoen-t">${t.titel}</h2>${foutHtml()}` : h`<h2 class="kaart__titel" id="dg-seizoen-t">${t.titel}</h2>${laadHtml()}`;
    const n = s.spoor.length, tp = s.tredePunten;
    const binnenTrede = s.treden >= n ? tp : s.punten - s.treden * tp;
    const open = openTreden();
    const volgende = s.spoor.find(x => !x.gehaald);
    const bezig = st.lok.treden;
    const stand = x => (x.opgehaald || (bezig && x.gehaald) ? 'binnen' : x.gehaald ? 'klaar' : 'open');
    return h`${seizoenKopHtml()}
      <div class="meter__rij"><span>${s.treden >= n ? t.vol : t.tot(tp - binnenTrede)}</span><b>${getal(binnenTrede)}/${tp}</b></div>
      ${meter(binnenTrede, tp, { klasse: 'meter--dik meter--messing', label: t.tot(tp - binnenTrede) })}
      <ol class="pad" role="list" aria-label="${t.titel}">${s.spoor.map(x => {
        const sd = stand(x);
        const wat = (x.soort === 'geld' && x.geld ? euro(x.geld) + ' ' : '') + (t.soorten[x.soort] || x.soort);
        return h`<li class="trede trede--${x.soort} is-${sd} ${x.trede === s.treden + 1 ? 'is-nu' : ''} ${x.trede % 10 === 0 ? 'is-tien' : ''}" data-k="${x.trede}">
          ${ico(sd === 'binnen' ? 'vink' : TREDE_ICO[x.soort] || 'ster', 'ico trede__ico')}<span class="trede__nr" aria-hidden="true">${x.trede}</span>
          <span class="vh">${t.tredeVh(x.trede, wat, t.standen[sd])}</span></li>`;
      })}</ol>
      <div class="pad-legenda" aria-hidden="true">${['geld', 'kleding', 'kleur', 'rand', 'titel'].map(k => h`<span>${ico(TREDE_ICO[k], 'ico ico--s')}${t.soorten[k]}</span>`)}</div>
      <div class="seizoen__voet">
        ${open.length && !bezig ? h`<button type="button" class="knop knop--geld" data-actie="seizoen-ophalen">${ico('munt', 'ico ico--s')}${t.ophalen(open.length)}</button>` : ''}
        ${volgende ? h`<p class="kleur-2">${t.volgende(volgende.trede, (volgende.soort === 'geld' && volgende.geld ? euro(volgende.geld) + ' ' : '') + (t.soorten[volgende.soort] || volgende.soort))}</p>` : ''}
      </div>
      ${s.inhaal ? h`<p class="seizoen__inhaal">${ico('raket', 'ico ico--s')}<span>${t.inhaal}</span></p>` : ''}
      <p class="seizoen__gelijk">${ico('schild', 'ico ico--s')}<span>${t.gelijk} ${t.hoe}</span></p>`;
  }

  // ---------------------------------------------------------------- de stand voor de chip op Start
  // "Doelen 1/3": hoeveel doelen van vandaag gehaald zijn, en of er een beloning klaarstaat. Null zolang er niets geladen is.
  function chipStand() {
    const d = st.d;
    if (!d) return null;
    const vandaag = d.doelen.filter(x => x.dag === d.dag);
    if (!vandaag.length) return null;
    const af = vandaag.filter(x => x.af).length;
    const ophalen = d.doelen.some(x => x.af && !doelStaat(x).opgehaald);
    return { af, n: vandaag.length, ophalen };
  }

  // ---------------------------------------------------------------- het volgende doel in de HUD
  function hudDoel() {
    const d = st.d;
    if (!d) return null;
    const t = TX().dag;
    const op = d.doelen.find(x => x.af && !x.opgehaald && !st.lok.op.has(sleutelDoel(x)));
    if (op) return { id: 'dagdoel', tekst: t.ophalenHud, sub: op.tekst, voortgang: 1, naar: '/game/jij/doelen' };
    let beste = null;
    for (const x of d.doelen) {
      if (x.af || x.dag !== d.dag) continue;
      const v = Math.max((+x.voortgang || 0) / Math.max(1, x.n), x.alt ? (+x.alt.voortgang || 0) / Math.max(1, x.alt.n) : 0);
      if (v >= 0.6 && (!beste || v > beste.v)) beste = { x, v };
    }
    if (!beste) return null;
    const x = beste.x;
    const viaAnder = x.alt && (+x.alt.voortgang || 0) / Math.max(1, x.alt.n) > (+x.voortgang || 0) / Math.max(1, x.n);
    const sub = viaAnder ? t.hudSub(getal(x.alt.voortgang), getal(x.alt.n)) : x.geld ? t.hudSub(euro(x.voortgang), euro(x.n)) : t.hudSub(getal(x.voortgang), getal(x.n));
    return { id: 'dagdoel', tekst: x.tekst, sub, voortgang: beste.v, naar: '/game/jij/doelen' };
  }
  if (OW.doel && OW.doel.meld) OW.doel.meld(OW.doel.PRIO.dagdoel, 'dagdoel', hudDoel);

  // ---------------------------------------------------------------- acties
  const geluid = n => { try { if (OW.geluid) OW.geluid.speel(n); } catch (e) { /* stil */ } };
  const post = (url, lijf) => OW.api.post(url, lijf || {});

  OW.actie('doel-ophalen', async arg => {
    const [dag, vak] = String(arg || '').split('|');
    const k = dag + ':' + vak;
    if (!st.d || st.lok.op.has(k)) return;
    const x = st.d.doelen.find(y => sleutelDoel(y) === k);
    st.lok.op.add(k);
    st.innen.set('d:' + k, OW.nu());
    geluid('geld-erbij');
    bump();
    try {
      const a = await post('/api/doelen/ophalen', { dag, vak: +vak });
      const b = a.opgehaald && a.opgehaald.beloning;
      // het feest van een klus (ui/teller.js): een banner onder de HUD met het bedrag; voorlezen apart (speeltest eenvoud 13)
      const geld = (b && b.geld || 0) + (a.bonus && a.bonus.geld || 0);
      const regel = [b && b.xp ? TX().xp(b.xp + (a.bonus && a.bonus.xp || 0)) : '', a.bonus ? TX().dag.meldBonus : ''].filter(Boolean).join(' · ');
      const titel = TX().dag.meldOpgehaald(geld ? euro(geld) : '');
      if (!(OW.uitslagLos && OW.uitslagLos({ soort: a.bonus ? 'perfect' : 'goed', tekst: titel, regel }))) {
        OW.meld({ postvak: false, soort: 'winst', ico: 'munt', titel, tekst: regel });
      } else OW.zeg([titel, regel].filter(Boolean).join('. '));
      if (a.bonus) {
        st.innen.set('alle', OW.nu());
        geluid('rang-omhoog');
      }
      st.lok.op.delete(k);
      neem('d', a);
      if (st.s) haal('s');
    } catch (e) {
      st.lok.op.delete(k);
      st.innen.delete('d:' + k);
      bump();
      throw e;
    }
  });

  OW.actie('doel-ruil', async arg => {
    const vak = +arg;
    if (!st.d || st.lok.ruil.has(vak)) return;
    st.lok.ruil.add(vak);
    bump();
    try {
      const a = await post('/api/doelen/ruil', { vak });
      st.lok.ruil.delete(vak);
      neem('d', a);
      st.gloed.set(st.d.dag + ':' + vak, OW.nu());
    } catch (e) { st.lok.ruil.delete(vak); bump(); throw e; }
  });

  OW.actie('doel-focus', async arg => {
    if (!st.d || !st.d.focussen.includes(arg)) return;
    if ((st.lok.focus || st.d.focus) === arg) return;
    const voor = st.lok.focus;
    st.lok.focus = arg;
    // meteen zichtbaar in dezelfde handler, niet pas bij het volgende frame (dat kan op een drukke telefoon later komen)
    for (const b of document.querySelectorAll('[data-actie="doel-focus"]')) b.setAttribute('aria-pressed', String(b.getAttribute('data-arg') === arg));
    bump();
    try {
      const a = await post('/api/doelen/focus', { focus: arg });
      st.lok.focus = null;
      neem('d', a);
      OW.meld({ postvak: false, soort: 'info', ico: FOCUS_ICO[arg] || 'doel', titel: TX().dag.meldFocus(TX().dag.focussen[arg] || arg) });
    } catch (e) { st.lok.focus = voor; bump(); throw e; }
  });

  OW.actie('doel-extra', async arg => {
    if (!st.d || extraNu()) return;
    st.lok.extraTot = OW.nu() + ((st.d.boost && st.d.boost.duurMs) || 1800000);
    OW.wekker(st.lok.extraTot);
    geluid('bevestiging');
    bump();
    try {
      const a = await post('/api/doelen/boost', { bron: arg === 'lid' ? 'lid' : 'reeks' });
      st.lok.extraTot = 0;
      neem('d', a);
      OW.meld({ postvak: false, soort: 'winst', ico: 'xp', titel: TX().boost.meld });
    } catch (e) { st.lok.extraTot = 0; bump(); throw e; }
  });

  OW.actie('contract-kies', async arg => {
    const nr = +arg;
    if (!st.c || st.lok.kies.has(nr)) return;
    const x = st.c.aanbod.find(y => y.nr === nr);
    if (!x) return;
    st.lok.kies.add(nr);
    geluid('bevestiging');
    bump();
    try {
      const a = await post('/api/contracten/kies', { nr });
      st.lok.kies.delete(nr);
      neem('c', a);
      OW.meld({ postvak: false, soort: 'info', ico: 'handel', titel: TX().contract.meldGekozen(x.naam) });
    } catch (e) { st.lok.kies.delete(nr); bump(); throw e; }
  });

  OW.actie('contract-klap', arg => {
    const k = String(arg || '');
    if (st.klap.has(k)) st.klap.delete(k); else st.klap.add(k);
    bump();
  });

  OW.actie('contract-ophalen', async arg => {
    const [week, nr] = String(arg || '').split('|');
    const k = week + ':' + nr;
    if (!st.c || st.lok.cop.has(k)) return;
    const x = st.c.lopend.find(y => y.week === week && String(y.nr) === nr);
    st.lok.cop.add(k);
    st.innen.set('c:' + k, OW.nu());
    geluid('geld-erbij');
    bump();
    try {
      const a = await post('/api/contracten/ophalen', { week, nr: +nr });
      const b = a.opgehaald && a.opgehaald.beloning;
      const titel = TX().dag.meldOpgehaald(b && b.geld ? euro(b.geld) : '');
      const regel = [x ? x.naam : '', b && b.xp ? TX().xp(b.xp) : ''].filter(Boolean).join(' · ');
      if (!(OW.uitslagLos && OW.uitslagLos({ soort: 'goed', tekst: titel, regel }))) OW.meld({ postvak: false, soort: 'winst', ico: 'munt', titel, tekst: regel });
      else OW.zeg([titel, regel].filter(Boolean).join('. '));
      if (a.bonusPunten) geluid('rang-omhoog');
      st.lok.cop.delete(k);
      neem('c', a);
      haal(st.s ? ['d', 's'] : ['d']);
    } catch (e) { st.lok.cop.delete(k); st.innen.delete('c:' + k); bump(); throw e; }
  });

  OW.actie('seizoen-ophalen', async () => {
    if (!st.s || st.lok.treden) return;
    const open = openTreden();
    if (!open.length) return;
    st.lok.treden = true;
    geluid('rang-omhoog');
    bump();
    let n = 0, a = null;
    try {
      for (const x of open) {
        a = await post('/api/seizoen/ophalen', { trede: x.trede, seizoen: st.s.seizoen.nr });
        n++;
      }
    } finally {
      st.lok.treden = false;
      if (a) neem('s', a); else bump();
      if (n) {
        OW.meld({ soort: 'winst', ico: 'trofee', titel: TX().seizoen.meld(n) });
        haal('d');
      }
    }
  });

  OW.actie('doelen-opnieuw', () => haal(['d', 'c', 's', 'g'].filter(k => st.fout[k] || !st[k]).filter(k => k === 'd' || paginaOpen())));

  OW.doelen = {
    st, haal, stand: chipStand, hud: hudDoel,
    sleutel: { dag: dagSleutel, reeks: reeksSleutel, boost: boostSleutel, contracten: contractSleutel, gebeurtenissen: gebeurtSleutel, seizoen: seizoenSleutel, focus: focusSleutel },
    html: { dag: dagHtml, reeks: reeksHtml, boost: boostHtml, contracten: contractHtml, gebeurtenissen: gebeurtHtml, seizoen: seizoenHtml,
      dagKort: dagKortHtml, contractenKort: contractKortHtml, focus: focusHtml },
    extraNu
  };
})(globalThis);
