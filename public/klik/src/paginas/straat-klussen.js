/* paginas/straat-klussen.js (M1-23, ontwerp 03 §4.2, 01 §6, adviezen 03-ui/06, 08, 09 en 10): Straat › Klussen.
 *
 * De lijst met klussen (standaard "Kan nu", keuze onthouden in S.ui.ingeklapt), het klusblad (telefoon: blad van onderen
 * via OW.venster; computer: vast paneel rechts) en de uitslag in hetzelfde blad.
 *
 * Regels voor het tekenen (advies 03-ui/08 §3.4):
 *   - de lijst wordt alleen opnieuw opgebouwd als de speler een andere keuze maakt (Kan nu of Alles) of een nieuwe rang
 *     haalt; welke rijen erin staan, ligt dan vast. Een klus die op wacht gaat, blijft op zijn plek en toont zijn afteller;
 *   - elke rij is een eigen vak met een sleutel (kans, reden, afteller): alleen de rij die verandert, tekent;
 *   - geld, energie en XP in de schil komen uit het serverantwoord (kern/api.js → OW.tegoed.neem); de pagina zelf
 *     tekent daarvoor niets opnieuw.
 *
 * De server beslist (server/routes/klus.js): POST /api/klus/overslaan (snel doen) of /api/klus/start en daarna het
 * minigame-raamwerk (MG.klus uit de bundel mg, die deze pagina in de achtergrond laadt). Overslaan of Stoppen in het spel
 * gaat naar POST /api/klus/stop; die uitslag tonen we net als elke andere. Een 422 (te snel, te laat) heeft
 * de uitslag in het antwoord: die tonen we gewoon, met de reden erbij. Zolang er voor een klus geen spel is (MG.def),
 * kan alleen "snel doen", met de eerlijke kans en buit.
 *
 *   OW.klussen   gedeeld met paginas/start.js:
 *     info()               toestand van de speler uit T (rang, energie, wacht, cel, ziekenhuis, contant)
 *     doel(k, i)           {k, kan, reden, kans, kansVoor, spelVan, spelTot, kansSnel, spel}
 *     beste(i, behalve)    de klus die nu het meest oplevert per energiepunt (of null)
 *     waarom(i)            als er geen klus kan: {soort: 'op'|'wacht'|'geld', tot}
 *     kies(id)             open deze klus bij het volgende bezoek aan de pagina (Start → "Doe deze klus")
 *     icoon(k), kansKlasse(kans), metSpel(k), isEerste(i), goedkoopsteEnergie(i)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.klussen;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, soort) => OW.geld.tekst(c, { soort: soort || 'gewoon' });
  const R = () => OW.regels;
  const SOORTEN = ['straat', 'kraak', 'geweld', 'fraude', 'smokkel', 'invloed'];
  const SOORT_ICO = { straat: 'zak', kraak: 'koevoet', geweld: 'masker', fraude: 'kaarten', smokkel: 'handel', invloed: 'kroon' };
  const KLUS_ICO = { fiets: 'fiets', autokraak: 'auto', tikkie: 'bel', hoimam: 'bel', juwelier: 'diamant', antwerpen: 'diamant',
    bankoverval: 'kluis', casinokraak: 'kluis', centralebank: 'kluis', geldtransport: 'munt', goudtransport: 'munt', villa: 'start' };
  const OUD = 5;                       // rangen ver onder je (≥ 5) gaan in "Oudere klussen"
  const VOORUIT = 2;                   // sloten van de volgende twee rangen zijn zichtbaar
  const FILTER = 'klussen:alles';

  // ---------------------------------------------------------------- toestand (alleen lezen)
  const lokaal = { srv: null, srvRev: 0, open: null, wacht: {}, klusNr: null, keuze: null, meteen: false, mg: 'nee', mgWacht: [], laatsteOpen: null, laatsteStart: -Infinity };
  const RUST_MS = 2100;                // de server weigert meer dan één klus per 2 s (429); de knop wacht dat zelf af
  const tegoed = () => (w.T && w.T.tegoed) || {};
  const bron = () => (w.T && w.T.bron) || {};

  function energieNu() {
    if (OW.schil && OW.schil.energieNu) { const e = OW.schil.energieNu(); if (e) return e; }
    const b = bron();
    return { e: Math.floor(+b.energie || 0), tank: +b.tank || 0 };
  }

  function info() {
    const nu = OW.nu(), b = bron(), t = tegoed(), j = (w.T && w.T.justitie) || {};
    const xp = +t.xp || 0;
    const st = R().rangen.stand(xp);
    const cel = (b.cel && b.cel.tot) || j.cel_tot || 0;
    const zh = (b.ziekenhuis && b.ziekenhuis.tot) || j.ziekenhuis_tot || 0;
    const wacht = Object.assign({}, (w.T && w.T.wacht) || {});
    for (const [s, tot] of Object.entries(lokaal.wacht)) if (!(wacht[s] >= tot)) wacht[s] = tot;
    return {
      nu, xp, rang: st.rang, stap: st.stap, zwart: +t.zwart || 0, energie: energieNu(), b,
      cel: cel > nu ? cel : 0, zh: zh > nu ? zh : 0, wacht, tier: (w.T && w.T.tier) || 0,
      hitte: +b.hitte || 0, gezondheid: typeof b.gezondheid === 'number' ? b.gezondheid : 100,
      klusNr: lokaal.klusNr || (xp === 0 ? 1 : null)
    };
  }

  // wanneer heb je weer genoeg energie voor `kost` (ms servertijd); null als dat niet te zeggen is
  function energieTot(i, kost) {
    const b = i.b, iv = +b.energiePerPuntS;
    if (!(iv > 0) || typeof b.energie !== 'number') return null;
    return (b.nu || i.nu) + Math.max(0, kost - b.energie) * iv * 1000;
  }

  function metSpel(k) { return !!(w.MG && typeof w.MG.def === 'function' && w.MG.def(k.spel) && typeof w.MG.klus === 'function'); }

  // Wat de server per klus meestuurt (GET /api/klus, veld `klussen`; afspraak met A2-9 in overleg/klikspel-schermen.md):
  // kans, buit, celstraf en beslag zoals de server ze bij de klus echt gebruikt. Zonder dat veld rekent de browser met
  // dezelfde regels (gedeeld/regels/kans.js), maar zonder je sterren, training en uitrusting.
  const srvVan = k => (lokaal.srv && lokaal.srv[k.id]) || null;
  const rondOf = (x, f) => (typeof x === 'number' && isFinite(x) ? Math.round(x) : f());
  function doel(k, i) {
    const K = R().kans, sv = srvVan(k) || {};
    const o = { klus: k, rang: i.rang, stap: i.stap, hitte: i.hitte, gezondheid: i.gezondheid, klusNr: i.klusNr == null ? undefined : i.klusNr };
    const kansVoor = rondOf(sv.kansVoor, () => K.kansVoor(o));
    const kansSnel = rondOf(sv.kansSnel, () => K.kans(Object.assign({}, o, { overslaan: true })));
    const spelVan = rondOf(sv.spelVan, () => K.kans(Object.assign({}, o, { s: 0 })));
    const spelTot = rondOf(sv.spelTot, () => K.kans(Object.assign({}, o, { s: 1 })));
    const spel = metSpel(k);
    let reden = null;
    const wt = i.wacht['klus:' + k.id] || 0;
    const vooraf = k.inleg + k.steekpenning;
    if (i.rang < k.rang) reden = { code: 'rang' };
    else if (i.cel) reden = { code: 'cel', tot: i.cel };
    else if (i.zh) reden = { code: 'ziekenhuis', tot: i.zh };
    else if (wt > i.nu) reden = { code: 'wacht', tot: wt };
    else if (i.energie.e < k.en) reden = { code: 'energie', heb: i.energie.e, kost: k.en, tot: energieTot(i, k.en) };
    else if (vooraf > i.zwart) reden = { code: 'geld', heb: i.zwart, nodig: vooraf, soort: k.inleg ? 'inleg' : 'steekpenning' };
    // de kans die lijst en Start tonen hoort bij dezelfde keuze als de buit ernaast (met het spel als de klus er een heeft),
    // ook als de bundel met spellen nog laadt; zo noemen Start, lijst en blad hetzelfde getal
    return { k, kan: !reden, reden, kans: k.spel ? kansVoor : kansSnel, kansVoor, kansSnel, spelVan, spelTot, spel };
  }

  // wat een klus nu oplevert per energiepunt, bij gemiddeld spel (of snel doen als er geen spel is)
  function waarde(d, i) {
    const K = R().kans;
    const o = { klus: d.k, rang: i.rang, stap: i.stap };
    const buit = d.spel ? K.verwachteBuit(Object.assign(o, { s: 0.6 })) : K.verwachteBuit(Object.assign(o, { overslaan: true }));
    return (d.kans / 100) * (buit - d.k.inleg - d.k.steekpenning) / d.k.en;
  }

  function eigen(i) { return R().misdaden.KLUSSEN.filter(k => k.rang <= i.rang); }

  function beste(i, behalve) {
    let top = null, topW = -Infinity;
    for (const k of eigen(i)) {
      if (k.id === behalve) continue;
      const d = doel(k, i);
      if (!d.kan) continue;
      const v = waarde(d, i);
      if (v > topW) { topW = v; top = d; }
    }
    return top;
  }

  // er kan niets: waarom, en wanneer het eerst weer kan. Per klus telt wat het laatst klaar is (wachttijd of energie);
  // de vroegste klus bepaalt het antwoord, en wat bij die klus het langst duurt is de reden.
  function waarom(i) {
    let best = Infinity, soort = null, geldTekort = false;
    for (const k of eigen(i)) {
      const d = doel(k, i);
      if (!d.reden) continue;
      if (d.reden.code === 'geld') { geldTekort = true; continue; }
      if (d.reden.code !== 'wacht' && d.reden.code !== 'energie') continue;
      const wt = i.wacht['klus:' + k.id] > i.nu ? i.wacht['klus:' + k.id] : 0;
      const et = i.energie.e < k.en ? energieTot(i, k.en) || Infinity : 0;
      const tot = Math.max(wt, et);
      if (tot < best) { best = tot; soort = et >= wt ? 'op' : 'wacht'; }
    }
    if (soort && best < Infinity) return { soort, tot: best };
    return { soort: geldTekort ? 'geld' : 'op', tot: 0 };
  }

  function goedkoopsteEnergie(i) { let m = 0; for (const k of eigen(i)) if (!m || k.en < m) m = k.en; return m; }
  const isEerste = i => (i.klusNr === 1);
  const icoon = k => KLUS_ICO[k.id] || SOORT_ICO[k.soort] || 'zak';
  const kansKlasse = k => (k >= 70 ? 'kans--hoog' : k >= 50 ? 'kans--mid' : 'kans--laag');

  // klusnummer, wachttijden en wat de server per klus rekent (kans, buit, cel, beslag); ook voor Start
  function haalServer() {
    return OW.api.get('/api/klus').then(r => {
      if (!r) return r;
      if (r.klusNr) lokaal.klusNr = r.klusNr;
      if (r.klussen && typeof r.klussen === 'object') { lokaal.srv = r.klussen; lokaal.srvRev++; }
      lokaal.open = r.open || null;                     // een open vlucht of klus (na verversen of een gesloten blad)
      if (r.wacht) for (const [s, tot] of Object.entries(r.wacht)) lokaal.wacht[s] = tot;
      OW.na(false);
      return r;
    }).catch(() => null);                      // zonder antwoord blijft het een schatting; de server beslist toch
  }

  // Een open vlucht (de politie wacht op je keuze) staat in de doelstrook, op elk scherm, met een knop naar Klussen.
  if (OW.doel && OW.doel.meld) {
    OW.doel.meld(OW.doel.PRIO.vast + 1, 'vlucht', () => {
      const o = lokaal.open && lokaal.open.soort === 'vlucht' ? lokaal.open : (vluchtOpen() ? { verloopt: null } : null);
      if (!o || !TX()) return null;
      const t = TX().vlucht;
      return { id: 'vlucht', tekst: t.openKort, sub: t.openSub, voortgang: null, naar: '/game/straat/klussen', tot: null };
    });
  }

  OW.klussen = {
    haalServer, info, doel, buit: (k, i) => buitBereik(k, i || info(), k.spel ? 'spel' : 'snel'), beste, waarom, metSpel, icoon, kansKlasse, isEerste, goedkoopsteEnergie, lokaal, laadMg, eersteKlus,
    // open deze klus bij het volgende bezoek; meteen: true start het spel direct (de eerste klus vanaf Start)
    kies(id, o) { lokaal.keuze = id; lokaal.meteen = !!(o && o.meteen); }
  };

  // ---------------------------------------------------------------- de bundel mg (minigames) in de achtergrond laden
  // ook vanaf Start en "Wie ben jij?" (alvast laden, zodat de eerste klus meteen kan beginnen); geeft een belofte
  // die waar wordt als MG.klus er is (of onwaar zonder bundel)
  function laadMg() {
    if (w.MG && typeof w.MG.klus === 'function') { lokaal.mg = 'ja'; return Promise.resolve(true); }
    const url = OW.opstart && OW.opstart.bundels && OW.opstart.bundels.mg;
    if (!url) return Promise.resolve(false);
    const belofte = new Promise(r => lokaal.mgWacht.push(r));
    if (lokaal.mg !== 'nee') return belofte;
    lokaal.mg = 'laden';
    const klaarMet = ok => { lokaal.mg = ok ? 'ja' : 'nee'; for (const r of lokaal.mgWacht.splice(0)) r(ok); OW.na(false); };
    const s = document.createElement('script');
    s.src = url;
    s.onload = () => klaarMet(!!(w.MG && typeof w.MG.klus === 'function'));
    s.onerror = () => klaarMet(false);
    document.head.append(s);
    return belofte;
  }

  // de eerste klus van een nieuwe speler: Mo vraagt om te bedelen bij Centraal (teksten/eerste-dag.js); kan dat niet,
  // dan de beste klus met een spel, anders de beste
  function eersteKlus(i) {
    i = i || info();
    if (!isEerste(i)) return null;
    const mo = R().misdaden.klus('bedelen');
    if (mo) { const d = doel(mo, i); if (d.kan) return d; }
    return beste(i);
  }

  // ---------------------------------------------------------------- teksten met getallen
  // Celstraf en beslag zijn getallen van de server (GET /api/klus, `celS` en `beslag`): precies wat je krijgt als je bij deze
  // klus wordt opgepakt (de start legt het vast). Zolang ze er niet zijn, noemt het blad geen getal in plaats van een gok.
  function celMin(k) {
    const sv = srvVan(k);
    return sv && sv.celS > 0 ? Math.max(1, Math.round(sv.celS / 60)) : null;
  }
  function beslagVooraf(k) {
    const sv = srvVan(k);
    return sv && sv.beslag > 0 ? sv.beslag : 0;
  }
  function gevolg(k, i) {
    const g = TX().gevolg;
    let z;
    if (zacht(i)) z = k.weggestuurd ? g.zachtWeg : k.inleg ? g.zachtInleg(geld(k.inleg)) : g.zachtNiets;
    else if (k.weggestuurd) z = g.weggestuurd(geld(k.boete));
    else if (k.soort === 'fraude') z = g.fraude(geld(k.boete));
    else if (k.soort === 'invloed') z = g.invloed(geld(k.steekpenning));
    else if (k.soort === 'smokkel') z = g.smokkel(geld(k.inleg), celMin(k));
    else if (k.soort === 'geweld') z = g.geweld(celMin(k));
    else z = g.cel(celMin(k));
    if (!zacht(i) && (k.pak || k.cel) && !k.weggestuurd) { const b = beslagVooraf(k); if (b > 0) z += ' ' + g.beslag(geld(b)); }
    return z;
  }
  function zacht(i) { return i.klusNr != null && R().kans.zacht(i.klusNr).geenStraf; }

  // de reden in de rij: kort, met afteller of tekort
  function redenKort(r) {
    const t = TX().reden;
    if (r.code === 'rang') return '';
    if (r.code === 'wacht' || r.code === 'cel' || r.code === 'ziekenhuis') return h`<span class="teller">${ico('klok')}${r.code === 'wacht' ? t.wachtKort + ' ' : ''}${OW.tot(r.tot)}</span>`;
    if (r.code === 'energie') return h`<span class="kleur-energie">${ico('energie')}${t.energieKort(r.heb, r.kost)}</span>`;
    if (r.code === 'geld') return h`<span class="kleur-zwart">${t.geldKort(geld(r.nodig - r.heb, 'kosten'))}</span>`;
    return '';
  }
  // de reden in het blad: in gewone woorden, met het tekort en wanneer het wel kan
  function redenLang(r, k) {
    const t = TX().reden;
    const RG = R().rangen;
    if (r.code === 'rang') return h`${t.rang(RG.RANGEN[k.rang].naam, punten(RG.RANGEN[k.rang].xp - (+tegoed().xp || 0)))}`;
    if (r.code === 'cel') return h`${t.cel} ${OW.tot(r.tot)}.`;
    if (r.code === 'ziekenhuis') return h`${t.ziekenhuis} ${OW.tot(r.tot)}.`;
    if (r.code === 'wacht') return h`${t.wacht} ${OW.tot(r.tot)}.`;
    if (r.code === 'energie') return h`${t.energie(r.heb, r.kost)}${r.tot ? h` ${t.energieWanneer} ${OW.tot(r.tot)}.` : ''}`;
    if (r.code === 'geld') return h`${t[r.soort](geld(r.nodig, 'kosten'), geld(r.heb, 'bezit'), geld(r.nodig - r.heb, 'kosten'))}`;
    return '';
  }
  const punten = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // ---------------------------------------------------------------- de lijst
  const pagina = { blad: null, lijstVersie: 0, venster: null, root: null };
  const filterAlles = () => !!(w.S && w.S.ui && w.S.ui.ingeklapt && w.S.ui.ingeklapt[FILTER]);
  const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);

  // wat er gebeurt als het misgaat, voor precies de klussen in deze groep: geen cel beloven waar geen cel is
  function groepGevolg(soort, klussen) {
    const s = TX().soorten[soort], g = TX().groepGevolg;
    if (zacht(info())) return g.zacht;
    if (klussen.length && klussen.every(k => !k.cel && !k.pak)) {
      if (klussen.every(k => k.weggestuurd)) return klussen.some(k => k.boete) ? g.wegOfBoete : g.weg;
    }
    return s.mislukt;
  }
  function groepHtml(soort, klussen) {
    const s = TX().soorten[soort];
    return h`<div class="klus-groep" data-k="g-${soort}">
      <h3 class="groep-kop">${ico(SOORT_ICO[soort], 'ico ico--s')}<span>${s.naam}</span><span class="lijn" aria-hidden="true"></span><span class="groep-kop__gevolg">${groepGevolg(soort, klussen)}</span></h3>
      <ul class="lijst klus-lijst" role="list">${klussen.map(k => h`<li data-vak="klus-${k.id}" data-k="${k.id}"></li>`)}</ul></div>`;
  }
  function perSoort(klussen) {
    return SOORTEN.map(s => [s, klussen.filter(k => k.soort === s).sort((a, b) => b.rang - a.rang || a.nr - b.nr)]).filter(x => x[1].length);
  }

  // welke rijen er staan, vastgelegd op het moment van tekenen
  function lijstHtml() {
    const t = TX(), i = info(), alles = filterAlles();
    const M = R().misdaden, RG = R().rangen.RANGEN;
    let mijn = eigen(i);
    if (!alles) mijn = mijn.filter(k => doel(k, i).kan);
    const recent = mijn.filter(k => k.rang > i.rang - OUD), oud = mijn.filter(k => k.rang <= i.rang - OUD);
    const delen = [];
    if (!mijn.length) delen.push(leegHtml(i));
    for (const [s, l] of perSoort(recent)) delen.push(groepHtml(s, l));
    if (oud.length) {
      delen.push(h`<details class="klus-oud" data-k="oud"><summary class="klus-oud__kop">${ico('pijl-r', 'ico ico--s klus-oud__pijl')}${t.oud(oud.length)}</summary>
        ${perSoort(oud).map(([s, l]) => groepHtml(s, l))}</details>`);
    }
    if (alles) {
      const xp = +tegoed().xp || 0;
      for (let r = i.rang + 1; r <= Math.min(RG.length - 1, i.rang + VOORUIT); r++) {
        const l = M.vanRang(r);
        delen.push(h`<details class="klus-oud klus-rang" data-k="r${r}"><summary class="klus-oud__kop">${ico('slot', 'ico ico--s')}<span>${t.rangGroep(RG[r].naam, l.length)}</span><span class="lijn" aria-hidden="true"></span><span class="groep-kop__gevolg">${t.slotSub(punten(RG[r].xp - xp), 0)}</span></summary>
          <ul class="lijst klus-lijst" role="list">${l.map(k => h`<li data-vak="klus-${k.id}" data-k="${k.id}"></li>`)}</ul></details>`);
      }
      const verder = RG.length - 1 - (i.rang + VOORUIT);
      if (verder > 0) delen.push(h`<p class="klus-rest kleur-2">${ico('slot', 'ico ico--s')}${t.rest(verder, M.KLUSSEN.filter(k => k.rang > i.rang + VOORUIT).length)}</p>`);
    }
    return h`${delen}`;
  }

  function leegHtml(i) {
    const t = TX().leeg;
    let zin, knop;
    if (i.cel) { zin = h`${t.cel} ${OW.tot(i.cel)}.`; knop = h`<a class="knop knop--hoofd" href="/game/bajes" data-nav>${t.knopBajes}</a>`; }
    else if (i.zh) { zin = h`${t.ziekenhuis} ${OW.tot(i.zh)}.`; knop = h`<a class="knop knop--hoofd" href="/game/jij/trainen" data-nav>${t.knopTrainen}</a>`; }
    else {
      const wz = waarom(i);
      if (wz.soort === 'op') { zin = h`${t.energie} ${wz.tot ? OW.tot(wz.tot) : ''}.`; knop = h`<a class="knop knop--hoofd" href="/game/jij/trainen" data-nav>${t.knopTrainen}</a>`; }
      else if (wz.soort === 'wacht') { zin = h`${t.wacht} ${OW.tot(wz.tot)}.`; knop = ''; }
      else { zin = t.geld; knop = ''; }
    }
    return h`<div class="kaart leeg" data-k="leeg"><span class="leeg__ico">${ico('klok')}</span><h3>${t.titel}</h3><p>${zin}</p>
      <div class="knoppen">${knop}<button type="button" class="knop" data-actie="klus-filter" data-arg="alles">${t.knopAlles}</button></div></div>`;
  }

  // één rij; tekent alleen als zijn sleutel verandert
  function rijSleutel(id) {
    const k = R().misdaden.klus(id), i = info(), d = doel(k, i), r = d.reden;
    const gekozen = pagina.blad && pagina.blad.id === id && breed();
    return [gekozen, lokaal.srvRev, d.kans, d.spel, i.rang, i.stap, r ? r.code : '', r && r.tot ? Math.round(r.tot / 1000) : 0, r && r.code === 'energie' ? r.heb : 0, r && r.code === 'geld' ? r.heb : 0];
  }
  function rijHtml(id) {
    const t = TX(), k = R().misdaden.klus(id), i = info(), d = doel(k, i), r = d.reden;
    const gekozen = pagina.blad && pagina.blad.id === id && breed();
    const slot = r && r.code === 'rang';
    const RG = R().rangen.RANGEN;
    return h`<button type="button" class="rij klus-rij${gekozen ? ' is-gekozen' : ''}${slot ? ' is-op-slot' : ''}${r && !slot ? ' is-kan-niet' : ''}" data-actie="klus-kies" data-arg="${k.id}"${gekozen ? OW.ruw(' aria-current="true"') : ''}>
      <span class="rij__icoon">${ico(slot ? 'slot' : icoon(k), 'ico ico--l')}</span>
      <span class="rij__tekst"><span class="rij__titel">${k.naam}</span>
        <span class="feiten"><span>${ico('zak')}<span class="vh">Buit </span>${buitBereik(k, i, k.spel ? 'spel' : 'snel')}</span><span>${ico('energie')}${k.en}<span class="vh"> energie</span></span>${k.inleg ? h`<span class="kleur-zwart">inleg ${geld(k.inleg)}</span>` : k.steekpenning ? h`<span class="kleur-zwart">steekpenning ${geld(k.steekpenning)}</span>` : ''}${r ? redenKort(r) : ''}</span></span>
      ${slot ? h`<span class="chip chip--slot">${RG[k.rang].naam}</span>` : h`<span class="rij__meta"><b class="${kansKlasse(d.kans)}">${d.kans}%</b><span class="kleur-2">${t.kans}</span></span>`}
    </button>`;
  }

  // ---------------------------------------------------------------- het klusblad en de uitslag
  // de buit die je echt kunt krijgen: snel doen × 0,80; met het spel van s = 0 tot s = 1 (plus de bonus van je stap)
  function buitBereik(k, i, keuze) {
    const sv = srvVan(k), b = sv && (keuze === 'spel' ? sv.buitSpel : sv.buitSnel);
    if (Array.isArray(b) && b.length === 2) return TX().blad.bereik(geld(b[0]), geld(b[1]));
    const K = R().kans, o = { klus: k, rang: i.rang, stap: i.stap };
    const lo = keuze === 'spel' ? K.buitFactor(Object.assign({ s: 0 }, o)) : K.buitFactor(Object.assign({ overslaan: true }, o));
    const hi = keuze === 'spel' ? K.buitFactor(Object.assign({ s: 1 }, o)) : lo;
    return TX().blad.bereik(geld(k.lo * lo), geld(k.hi * hi));
  }
  // een vaste wachttijd in een zin: "2 min 55 s", "18 min" (niet "2:55", dat is een afteller)
  function duurZin(s) {
    s = Math.max(0, Math.round(s));
    if (!(s % 60) || s >= 3600) return OW.tijd.duurWoorden(s * 1000);
    return (s >= 60 ? Math.floor(s / 60) + ' min ' : '') + (s % 60) + ' s';
  }
  function soortZin(k) { return TX().soorten[k.soort].zin; }

  function bladKies(k, i) {
    const t = TX().blad, d = doel(k, i), b = pagina.blad;
    const spel = d.spel;
    const keuze = spel ? b.keuze : 'snel';
    const wachtS = R().tijden.duur('klusWacht', i.tier, { klus: k });
    const kansNu = keuze === 'spel' ? d.kansVoor : d.kansSnel;
    const spelNaam = spel ? (w.MG.def(k.spel).titel || k.spel) : '';
    const hitteKost = Math.floor(Math.min(100, i.hitte) / 5);
    return h`<div class="klusblad__plek"><canvas width="1200" height="330" aria-hidden="true" data-eigen data-zaad="${SOORTEN.indexOf(k.soort) * 13 + 3}"></canvas>
        <span class="chip">${ico(SOORT_ICO[k.soort])}${TX().soorten[k.soort].naam}</span></div>
      <p class="kleur-2">${soortZin(k)}</p>
      <div class="uitkomst">
        <div class="uitkomst__vak"><small>${ico('kans', 'ico ico--s')}${t.kans}</small><b class="${kansKlasse(kansNu)}" data-s="kans">${kansNu}%</b><span>${spel && keuze === 'spel' ? t.metSpel(d.spelVan, d.spelTot) : t.zonderSpel}</span></div>
        <div class="uitkomst__vak"><small>${ico('zak', 'ico ico--s')}${t.buit}</small><b>${buitBereik(k, i, keuze)}</b><span>${t.zwart}</span></div>
        <div class="uitkomst__vak"><small>${ico('energie', 'ico ico--s')}${t.kost}</small><b>${t.energie(k.en)}</b><span>${k.inleg ? t.inleg(geld(k.inleg)) : k.steekpenning ? t.steek(geld(k.steekpenning)) : t.daarna(duurZin(wachtS))}</span></div>
      </div>
      ${spel ? h`<fieldset class="keuze-spel"><legend class="vh">${t.hoe}</legend>
          <label class="rij${keuze === 'spel' ? ' is-gekozen' : ''}"><input type="radio" name="klus-keuze" value="spel" data-actie-change="klus-keuze" data-arg="spel"${keuze === 'spel' ? OW.ruw(' checked') : ''}><span class="rij__icoon rij__icoon--messing">${ico('speel')}</span><span class="rij__tekst"><span class="rij__titel">${t.speelTitel(spelNaam)}</span><span class="rij__sub">${t.speelSub}</span></span></label>
          <label class="rij${keuze === 'snel' ? ' is-gekozen' : ''}"><input type="radio" name="klus-keuze" value="snel" data-actie-change="klus-keuze" data-arg="snel"${keuze === 'snel' ? OW.ruw(' checked') : ''}><span class="rij__icoon">${ico('snel')}</span><span class="rij__tekst"><span class="rij__titel">${t.snelTitel}</span><span class="rij__sub">${t.snelSub(d.kansSnel)}</span></span></label>
        </fieldset>`
      : h`<p class="tipvak klusblad__geenspel">${ico('snel')}<span class="tipvak__tekst">${t.geenSpel(d.kansSnel)}</span></p>`}
      <p class="risico-regel">${ico('gezocht', 'ico ico--s')}<span>${(k.pak || k.cel) && !zacht(i) ? t.risico : t.risicoZonderCel}${hitteKost ? ' ' + t.hitteNu(hitteKost) : ''}</span></p>
      ${zacht(i) ? h`<p class="risico-regel risico-regel--zacht">${ico('info', 'ico ico--s')}<span>${TX().gevolg.zacht}</span></p>` : ''}
      ${b.fout ? h`<p class="foutvak" role="alert">${ico('info')}<span>${b.fout}</span></p>` : ''}
      ${d.reden ? h`<p class="foutvak klusblad__reden" id="klus-reden">${ico('info')}<span>${redenLang(d.reden, k)}</span></p>` : ''}`;
  }

  function bladVoetKies(k, i) {
    const t = TX(), d = doel(k, i), b = pagina.blad;
    const keuze = d.spel ? b.keuze : 'snel';
    const tekst = keuze === 'spel' ? t.blad.knopSpel : t.blad.knopSnel;
    const extra = d.reden && d.reden.code === 'energie' ? h`<a class="knop" href="/game/jij/trainen" data-actie="klus-naar" data-arg="/game/jij/trainen">${t.reden.oplossenEnergie}</a>`
      : d.reden && d.reden.code === 'cel' ? h`<a class="knop" href="/game/bajes" data-actie="klus-naar" data-arg="/game/bajes">${t.reden.oplossenBajes}</a>` : '';
    return h`${extra}<button type="button" class="knop knop--hoofd knop--groot" data-actie="klus-doe" data-arg="${k.id}"${d.reden ? OW.ruw(' aria-disabled="true" aria-describedby="klus-reden"') : ''}>${tekst}</button>`;
  }

  function uitslagKop(u) {
    const kk = TX().uitslag.koppen;
    if (u.opgepakt) return { kop: kk.gepakt, soort: 'gepakt' };
    if (u.gelukt && u.klusNr === 1) return { kop: kk.eerste, soort: 'goed' };
    if (u.gelukt) return { kop: !u.overslaan && u.s >= 0.9 ? kk.schoon : kk.gelukt, soort: 'goed' };
    if (u.weggestuurd) return { kop: kk.weggestuurd, soort: 'mis' };
    return { kop: kk.mislukt, soort: 'mis' };
  }

  // ---------------------------------------------------------------- vluchten (01 §7.2; POST /api/klus/vlucht/*)
  function autoNaam(id) {
    const k = OW.data && OW.data.autos && OW.data.autos.klasse(id);
    return k ? k.naam.toLowerCase() : 'auto';
  }
  function vluchtHtml(u, a) {
    const t = TX().vlucht, v = u.vlucht, x = a.vluchtUitslag;
    if (x) {
      const r = [];
      r.push(x.meegegaan ? t.meegegaan : x.ontsnapt ? t.ontkomen : t.gepakt);
      if (x.kans != null) r.push(x.kansVoor != null && Math.round(x.kansVoor) !== Math.round(x.kans) ? t.kansSpel(Math.round(x.kansVoor), Math.round(x.kans)) : t.kans(Math.round(x.kans)));
      if (x.cel) r.push(TX().uitslag.cel(Math.max(1, Math.round(x.cel.duurS / 60))));
      if (x.cel && x.cel.beslag) r.push(TX().uitslag.beslag(geld(x.cel.beslag)));
      if (x.gezondheid < 0) r.push(TX().uitslag.gezondheid(x.gezondheid));
      return h`<div class="vlucht vlucht--${x.ontsnapt ? 'goed' : 'mis'}" data-k="v-${x.ticket}"><h4 class="vlucht__kop">${x.ontsnapt ? t.meldOntkomen : t.meldGepakt}</h4>
        <ul class="uitslag__regels" role="list">${r.map(z => h`<li>${z}</li>`)}</ul></div>`;
    }
    const uit = pagina.vluchtBezig ? OW.ruw(' aria-disabled="true"') : '';
    // de server zegt hoe lang meegaan duurt (celMeegaanS); anders de straf × 0,8 zonder hitte en herhaling
    const minuten = Math.max(1, Math.round(typeof v.celMeegaanS === 'number' ? v.celMeegaanS / 60 : (v.straf || 1) * 0.8));
    if (a.vluchtSpel) {
      return h`<div class="vlucht" data-k="v-${v.ticket}"><h4 class="vlucht__kop">${t.kop}</h4><p class="kleur-2">${t.uitleg}</p>
        <div class="vlucht__keuzes"><button type="button" class="knop knop--hoofd" data-actie="klus-vlucht" data-arg="${a.vluchtSpel}"${uit}>${t.verder}</button></div></div>`;
    }
    // de band van de server (slechtst tot best gespeeld); de uitslag valt er altijd in en noemt de kans die het werd
    const kv = v.kansVoor || { rennen: 45, plankgas: [] };
    const banden = v.kans && typeof v.kans === 'object' ? v.kans : null;
    const band = (b, voor) => (b && typeof b.min === 'number' ? t.band(Math.round(b.min), Math.round(b.max)) : String(voor));
    const autos = (v.autos || []).slice(0, 3);
    const misMin = typeof v.celMisS === 'number' ? Math.max(1, Math.round(v.celMisS / 60)) : 0;
    return h`<div class="vlucht" data-k="v-${v.ticket}"><h4 class="vlucht__kop">${t.kop}</h4><p>${t.zin(minuten, autos.length > 0)}</p><p class="kleur-2">${misMin ? t.uitlegMin(misMin) : t.uitleg} ${banden ? t.bandUitleg : ''}</p>
      <div class="vlucht__keuzes">
        <button type="button" class="knop knop--hoofd" data-actie="klus-vlucht" data-arg="rennen"${uit}>${ico('gezocht')}${t.rennen(band(banden && banden.rennen, kv.rennen))}</button>
        ${autos.map(x => { const p = (kv.plankgas || []).find(y => y.auto === x.id), pb = banden && (banden.plankgas || []).find(y => y.auto === x.id); return h`<button type="button" class="knop" data-actie="klus-vlucht" data-arg="${'plankgas:' + x.id}"${uit}>${t.plankgas(autoNaam(x.klasse), band(pb, p ? p.kansVoor : kv.rennen + x.bonus))}</button>`; })}
        <button type="button" class="knop" data-actie="klus-vlucht-mee"${uit}>${t.meegaan}</button>
      </div></div>`;
  }
  const vluchtOpen = () => { const a = pagina.blad && pagina.blad.a; return !!(a && a.uitslag && a.uitslag.vlucht && !a.vluchtUitslag); };

  async function vlucht(arg) {
    const a = pagina.blad && pagina.blad.a;
    if (!a || !a.uitslag || !a.uitslag.vlucht || a.vluchtUitslag || pagina.vluchtBezig) return;
    const t = TX().vlucht, ticket = a.uitslag.vlucht.ticket;
    const [spel, auto] = String(arg).split(':');
    pagina.vluchtBezig = true;
    pagina.blad.rev++;
    OW.na(false);
    let antwoord = null;
    try {
      if (spel === 'meegaan') {
        antwoord = await OW.mgTicket.vang(() => OW.api.post('/api/klus/vlucht/stop', { ticket, keuze: 'meegaan' }));
      } else {
        if (!(await laadMg())) { OW.meld({ soort: 'fout', titel: TX().fout.algemeen }); return; }
        const lijf = spel === 'plankgas' ? { ticket, spel, auto: Number(auto) } : { ticket, spel: 'rennen' };
        const start = await OW.mgTicket.vang(() => OW.api.post('/api/klus/vlucht/start', lijf));
        if (!start || !start.zaad) { if (start && start.uitslag) antwoord = start; else { OW.meld({ soort: 'fout', titel: (start && start.fout) || TX().fout.algemeen }); return; } }
        else {
          a.vluchtSpel = start.spel;
          pagina.mgBezig = true;
          sluitVenster();
          try {
            const r = await OW.mgTicket.speel({
              start,
              einde: u => OW.api.post('/api/klus/vlucht/einde', { ticket, s: u.s, duur_ms: u.duur_ms, treffers: u.treffers, missers: u.missers,
                fouten: u.fouten, precies: u.precies, invoer: u.voorServer ? u.voorServer.invoer : null,
                drukken: u.voorServer ? u.voorServer.drukken : null, kalibratie: u.voorServer ? u.voorServer.kalibratie : null }),
              stop: keuze => OW.api.post('/api/klus/vlucht/stop', { ticket, keuze }),
              tekst: x => ({ tekst: t.eind(x), gelukt: !!(x && x.uitslag && x.uitslag.ontsnapt) })
            });
            antwoord = r.antwoord;
          } finally { pagina.mgBezig = false; }
        }
      }
      if (antwoord && antwoord.uitslag) {
        a.vluchtUitslag = antwoord.uitslag;
        lokaal.open = null;
        const x = antwoord.uitslag;
        OW.meld({ soort: x.ontsnapt ? 'winst' : 'verlies', titel: x.ontsnapt ? t.meldOntkomen : t.meldGepakt, groep: 'klus' });
      } else if (antwoord && antwoord.fout) OW.meld({ soort: 'fout', titel: antwoord.fout });
    } finally {
      pagina.vluchtBezig = false;
      if (pagina.blad) pagina.blad.rev++;
      OW.na(false);
      if (!breed() && !pagina.venster && pagina.root && pagina.root.isConnected && pagina.blad) toonVenster();
    }
  }

  // na verversen: een open vlucht (GET /api/klus) opent het blad van die klus met alleen de keuze
  function openVlucht(open) {
    const k = R().misdaden.klus(open.klus);
    if (!k || !open.vlucht) return;
    const oud = pagina.blad;
    pagina.blad = { id: k.id, keuze: 'spel', fase: 'uitslag', fout: null, rev: (oud ? oud.rev : 0) + 1,
      a: { uitslag: { ticket: open.ticket, klus: k.id, opgepakt: true, alleenVlucht: true, vlucht: open.vlucht }, vluchtSpel: open.spel || null } };
    if (breed()) OW.na(false); else toonVenster();
  }

  // Na verversen midden in een klus staat het kaartje nog open: zonder spel kan het niet verder. We ronden het af zoals
  // Stoppen in het spel (POST /api/klus/stop, opgeven) en tonen meteen de uitslag, met wat er gebeurde.
  async function rondWegAf(open) {
    const k = R().misdaden.klus(open.klus);
    if (!k || pagina.mgBezig || (w.MG && w.MG.bezig)) return;
    const a = await (OW.mgTicket ? OW.mgTicket.vang(() => OW.api.post('/api/klus/stop', { ticket: open.ticket, keuze: 'opgeven' }))
      : OW.api.post('/api/klus/stop', { ticket: open.ticket, keuze: 'opgeven' }).catch(e => ({ fout: e && e.fout })));
    if (!a || !a.uitslag) { if (a && a.fout) OW.meld({ soort: 'fout', titel: a.fout }); return; }
    await Promise.race([laadMg(), new Promise(r => setTimeout(r, 1500))]);   // voor MG.TEKST; nooit lang wachten
    lokaal.open = null;
    pagina.blad = { id: k.id, keuze: 'spel', fase: 'kies', a: null, fout: null, rev: (pagina.blad ? pagina.blad.rev : 0) + 1 };
    verwerk(k, Object.assign({ weggelopen: true }, a));
    if (breed()) OW.na(false); else toonVenster();
    OW.naTekenen(() => { const kop = document.querySelector('.klusblad .uitslag__kop'); if (kop) kop.focus({ preventScroll: false }); });
  }

  function bladUitslag(k) {
    const t = TX().uitslag, a = pagina.blad.a, u = a.uitslag;
    if (u.alleenVlucht) {
      return h`<div class="uitslag uitslag--gepakt" data-k="u-${u.ticket}"><h3 class="uitslag__kop" tabindex="-1">${t.koppen.gepakt}</h3>${vluchtHtml(u, a)}</div>`;
    }
    const kop = uitslagKop(u);
    const groot = u.gelukt && u.buit >= 5 * k.gem;
    const regels = [];
    // terug na herladen of weggaan midden in het spel: de zin van het raamwerk, als de server de klus ook mislukt noemt
    const weg = !u.gelukt && w.MG && w.MG.TEKST && w.MG.TEKST.weggelopen ? w.MG.TEKST.weggelopen : t.weggelopen;
    regels.push(u.overslaan ? t.snel : a.weggelopen ? weg : u.telt === 'opgegeven' ? t.opgegeven : u.telt === 'weggelopen' ? t.weggelopen : u.oordeel ? t.gespeeld(u.oordeel) : '');
    if (u.klusNr === R().kans.G.BEGIN_KANS_TOT) regels.push(t.zachtVoorbij);   // de extra kans van de eerste klussen stopt hier
    regels.push(t.kans(Math.round(u.kans)));
    if (u.uitgerust) regels.push(t.uitgerust);
    if (u.xpExtra > 0) regels.push(t.xpExtra(u.xpExtra));
    if (u.cel) regels.push(t.cel(Math.max(1, Math.round(u.cel.duurS / 60))));
    if (u.cel && u.cel.beslag) regels.push(t.beslag(geld(u.cel.beslag)));
    if (u.boete) regels.push(t.boete(geld(u.boete)));
    if (u.aangifte) regels.push(t.aangifte(geld(u.aangifte.bedrag)));
    if (u.weggestuurd) regels.push(t.weggestuurd);
    if (u.gezondheid < 0) regels.push(t.gezondheid(u.gezondheid));
    if (u.ziekenhuis) regels.push(t.ziekenhuis);
    if (u.fiod) regels.push(t.fiod(u.fiod));
    if (u.familie && u.familie.afdracht) regels.push(t.familie(geld(u.familie.afdracht)));
    const hitte = Math.round(u.hitte * 10) / 10;
    return h`<div class="uitslag uitslag--${groot ? 'groot' : kop.soort}" data-k="u-${u.ticket}">
      <h3 class="uitslag__kop" tabindex="-1">${kop.kop}</h3>
      <p class="uitslag__buit"><span class="vh">${t.buit}: </span><span class="uitslag__bedrag getal${u.buit ? ' kleur-zwart' : ''}" data-eigen data-buit="${u.buit}">${u.buit ? geld(0) : t.geenBuit}</span></p>
      <p class="chips uitslag__chips"><span class="chip chip--messing">${ico('ster')}${t.xp(u.xp)}</span>${hitte ? h`<span class="chip chip--gezocht">${ico('gezocht')}${t.hitte(String(hitte).replace('.', ','))}</span>` : ''}</p>
      ${a.fout ? h`<p class="foutvak">${ico('info')}<span>${a.fout}</span></p>` : ''}
      <ul class="uitslag__regels" role="list">${regels.filter(Boolean).map(z => h`<li>${z}</li>`)}</ul>
      ${a.afgerond ? h`<p class="kleur-2 uitslag__vorige">${t.vorige}</p>` : ''}
      ${u.vlucht ? vluchtHtml(u, a) : ''}
    </div>`;
  }

  function bladVoetUitslag(k, i) {
    const t = TX().uitslag, a = pagina.blad.a, u = a.uitslag;
    if (vluchtOpen()) return '';                         // eerst kiezen: rennen, plankgas of meegaan (in de inhoud)
    if ((u.opgepakt && !(a.vluchtUitslag && a.vluchtUitslag.ontsnapt)) || i.cel) {
      return h`<a class="knop knop--hoofd knop--groot" href="/game/bajes" data-actie="klus-naar" data-arg="/game/bajes">${t.bajes}</a>`;
    }
    const volgende = beste(i, k.id);
    const d = doel(k, i);
    const wacht = d.reden && d.reden.code === 'wacht' ? d.reden.tot : 0;
    const nog = h`<button type="button" class="knop${volgende ? '' : ' knop--hoofd knop--groot'}" data-actie="klus-nog" data-arg="${k.id}"${wacht ? OW.ruw(' aria-disabled="true"') : ''}>${wacht ? h`${t.nogEensOver} ${OW.tot(wacht)}` : t.nogEens}</button>`;
    if (!volgende) return nog;
    return h`${nog}<button type="button" class="knop knop--hoofd knop--groot" data-actie="klus-volgende" data-arg="${volgende.k.id}">${t.volgende}</button>`;
  }

  function bladSleutel() {
    const b = pagina.blad;
    if (!b || !b.id) return 'leeg';
    const k = R().misdaden.klus(b.id), i = info();
    if (b.fase === 'uitslag') {
      const v = beste(i, k.id), d = doel(k, i);
      return ['u', b.id, b.rev, !!pagina.vluchtBezig, v ? v.k.id : '', d.reden ? d.reden.code + (d.reden.tot ? Math.round(d.reden.tot / 1000) : '') : '', !!i.cel];
    }
    const d = doel(k, i), r = d.reden;
    return ['k', b.id, b.keuze, b.rev, lokaal.srvRev, d.kans, d.kansVoor, d.spel, i.hitte >= 5 ? Math.floor(i.hitte / 5) : 0, zacht(i), r ? r.code : '',
      r && r.tot ? Math.round(r.tot / 1000) : 0, r && r.heb != null ? r.heb : '', b.fout || ''];
  }

  // breed: kop en voet zelf; smal: OW.venster heeft de kop, de voet staat onderaan in de inhoud
  function bladHtml(metKop) {
    const b = pagina.blad;
    if (!b || !b.id) return '';
    const k = R().misdaden.klus(b.id), i = info();
    const uit = b.fase === 'uitslag';
    const kop = metKop ? h`<div class="blad__kop"><div class="blad__titels"><h2 id="klusblad-t" tabindex="-1">${k.naam}</h2><p class="blad__uitleg">${TX().soorten[k.soort].naam}. ${gevolg(k, i)}</p></div></div>` : '';
    return h`${kop}<div class="blad__inhoud klusblad__inhoud">${uit ? bladUitslag(k) : bladKies(k, i)}</div>
      <div class="blad__voet klusblad__voet">${uit ? bladVoetUitslag(k, i) : bladVoetKies(k, i)}</div>`;
  }

  // na elk tekenen: het plekbeeld en de buit die optelt
  function naBlad(doos) {
    const c = doos.querySelector('.klusblad__plek canvas');
    if (c && OW.straatbeeld) OW.straatbeeld.teken(c, { zaad: +c.getAttribute('data-zaad') || 3 });
    const bedrag = doos.querySelector('[data-buit]');
    if (bedrag && !bedrag.__geteld) {
      bedrag.__geteld = true;
      const n = +bedrag.getAttribute('data-buit');
      if (n > 0 && OW.teller) { OW.teller.zet(bedrag, 0, x => geld(x)); OW.teller(bedrag, n, { opmaak: x => geld(x) }); }
    }
  }

  function openBlad(id, opties) {
    opties = opties || {};
    if (vluchtOpen() && id !== pagina.blad.id) {
      OW.meld({ soort: 'fout', titel: TX().vlucht.eerst });
      if (breed()) OW.na(false); else toonVenster();
      return;
    }
    const oud = pagina.blad;
    pagina.blad = { id, keuze: oud && oud.id === id ? oud.keuze : 'spel', fase: 'kies', a: null, fout: null, rev: (oud ? oud.rev : 0) + 1 };
    lokaal.laatsteOpen = id;
    // de sprites van je eigen personage alvast klaarzetten, zodat het spel meteen met jou begint; pas na het tekenen van
    // het blad (dat klaarzetten kost op een telefoon zo 100 ms, en het blad moet meteen open zijn)
    const kv = R().misdaden.klus(id);
    if (kv && kv.spel && OW.Persoon && typeof OW.Persoon.vooraf === 'function') {
      requestAnimationFrame(() => setTimeout(() => { try { OW.Persoon.vooraf(kv.spel); } catch (e) { /* alleen voorbereiding */ } }, 0));
    }
    if (breed()) {
      OW.naTekenen(() => {
        const kop = document.getElementById('klusblad-t');
        if (kop && opties.focus !== false) kop.focus({ preventScroll: false });
      });
      OW.na(false);
      return;
    }
    toonVenster(opties.opener);
  }

  function toonVenster(opener) {
    if (pagina.venster) { werkVensterKopBij(); OW.na(false); return; }
    const k = R().misdaden.klus(pagina.blad.id), i = info();
    const rijKnop = opener || document.querySelector(`[data-vak="klus-${CSS.escape(k.id)}"] button`);
    pagina.venster = OW.venster({
      titel: k.naam, uitleg: `${TX().soorten[k.soort].naam}. ${gevolg(k, i)}`, klasse: 'blad--klus', opener: rijKnop,
      inhoud: doos => {
        doos.classList.add('klusblad');
        OW.morph(doos, String(bladHtml(false)));            // meteen inhoud: een leeg blad verbergt OW.venster
        doos.__weg = OW.vak(doos, bladSleutel, () => {
          werkVensterKopBij();
          OW.naTekenen(() => naBlad(doos));
          return bladHtml(false);
        });
      },
      bijSluiten: v => {
        if (v.doos.__weg) v.doos.__weg();
        if (pagina.venster === v) pagina.venster = null;
        // een open vlucht kan niet stil verdwijnen: het blad blijft bewaard, bovenaan de lijst en in de doelstrook staat
        // "Kies nu" en de volgende tik op een klus opent eerst weer de vlucht
        if (!pagina.mgBezig && !vluchtOpen()) pagina.blad = null;
        if (!pagina.mgBezig) OW.na(false);
      }
    });
    OW.nuTekenen();
  }
  function werkVensterKopBij() {
    const v = pagina.venster;
    if (!v || !pagina.blad) return;
    const k = R().misdaden.klus(pagina.blad.id), i = info();
    const kop = v.el.querySelector('h2'), uitleg = v.el.querySelector('.blad__uitleg');
    if (kop && kop.textContent !== k.naam) kop.textContent = k.naam;
    const u = `${TX().soorten[k.soort].naam}. ${gevolg(k, i)}`;
    if (uitleg && uitleg.textContent !== u) uitleg.textContent = u;
  }
  function sluitVenster() { if (pagina.venster) pagina.venster.sluit(); }
  // de terugknop tijdens een spel is van het raamwerk (het vraagt "Weglopen?"); dan het blad eronder niet sluiten
  w.addEventListener('popstate', () => { if (w.MG && w.MG.bezig) return; if (pagina.venster) { pagina.mgBezig = false; sluitVenster(); } });

  // ---------------------------------------------------------------- een klus doen
  // de uitslag staat groot in het klusblad: de melding gaat alleen naar het postvak (geen kaart over de lijst), met geluid
  function meldUitslag(k, u) {
    const t = TX().uitslag;
    const toon = !(pagina.root && pagina.root.isConnected) ? undefined : false;
    if (u.opgepakt) OW.meld({ soort: 'verlies', titel: t.meldGepakt, tekst: t.meldTekst(k.naam, u.xp), ico: 'boeien', toon, groep: 'klus' });
    // een gewone klus (gelukt of mislukt) komt niet in de bel: de uitslag stond al groot in beeld. Gepakt wel, dat telt.
    else if (u.gelukt) OW.meld({ soort: 'winst', titel: t.meldGelukt(geld(u.buit)), tekst: t.meldTekst(k.naam, u.xp), ico: 'zak', toon, groep: 'klus', postvak: false });
    else OW.meld({ soort: 'verlies', titel: t.meldMislukt, tekst: t.meldTekst(k.naam, u.xp), toon, groep: 'klus', postvak: false });
    geluid(u.opgepakt ? 'fout' : u.gelukt ? 'geld-erbij' : 'klus.mislukt', u.gelukt ? { groot: u.buit >= 5 * k.gem || u.klusNr === 1 } : undefined);
  }
  function geluid(naam, o) { try { if (OW.geluid && OW.geluid.speel) OW.geluid.speel(naam, o); } catch (e) { /* geen geluid is geen fout */ } }

  function verwerk(k, a) {
    const u = a.uitslag;
    if (u.wachtTot) lokaal.wacht['klus:' + k.id] = u.wachtTot;
    if (u.klusNr) lokaal.klusNr = u.klusNr + 1;
    if (lokaal.srv) haalServer();                   // hitte en herhaling veranderden: cel en kans opnieuw van de server
    pagina.blad = Object.assign({}, pagina.blad, { id: k.id, fase: 'uitslag', a, fout: null, rev: pagina.blad.rev + 1 });
    meldUitslag(k, u);
    // na je eerste klus weet je hoe het werkt: de uitleg bovenaan de lijst hoeft niet meer (en maakt plaats)
    if (OW.uitleg && !OW.uitleg.gezien('klussen')) OW.doe('uitleg-gezien', 'klussen');
  }

  function foutTekst(e) {
    if (e && e.code === 'geen_verbinding') return TX().fout.offline;
    const lijf = (e && e.lijf) || {};
    if (e && e.code === 'wacht' && lijf.tot > OW.nu()) return TX().reden.wachtZin(OW.tijd.duur(lijf.tot - OW.nu()));
    if (e && e.code === 'ander_ticket') return lijf.soort === 'auto' ? TX().reden.anderAuto : lijf.soort === 'vlucht' ? TX().vlucht.eerst : TX().reden.anderTicket;
    return (e && e.status && e.status < 500 && e.fout) || TX().fout.algemeen;
  }

  async function doeKlus(id) {
    const k = R().misdaden.klus(id);
    if (!k || !pagina.blad) return;
    const i = info(), d = doel(k, i);
    if (d.reden) {
      // een knop die niet kan, zegt waarom (geen stille knop)
      pagina.blad.fout = null;
      OW.meld({ soort: 'fout', titel: String(redenLang(d.reden, k)).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;|&#160;/g, ' ') });
      return;
    }
    const spel = d.spel && pagina.blad.keuze === 'spel';
    pagina.blad.fout = null;
    // twee klussen vlak na elkaar: de server wil 2 s rust; wacht dat hier af in plaats van "Rustig aan" te tonen
    const rust = RUST_MS - (performance.now() - lokaal.laatsteStart);
    if (rust > 0) await new Promise(r => setTimeout(r, rust));
    lokaal.laatsteStart = performance.now();
    let a = null;
    try {
      if (spel) {
        const start = await OW.api.post('/api/klus/start', { klus: k.id, bron: 'klik' });
        // het spel komt boven alles: een blad van onderen gaat zolang dicht
        pagina.mgBezig = true;
        sluitVenster();
        let r;
        try { r = await (OW.mgTicket ? OW.mgTicket.binnen(() => w.MG.klus(start)) : w.MG.klus(start)); } finally { pagina.mgBezig = false; }
        if (r && r.antwoord && r.antwoord.uitslag) {
          a = r.antwoord;
          if (start.afgerond) a = Object.assign({ afgerond: start.afgerond }, a);
        } else if (r && r.antwoord) {
          pagina.blad.fout = r.antwoord.fout || TX().fout.algemeen;
        } else {
          // Overslaan of Stoppen in het spel: de server rondt het ticket meteen af (POST /api/klus/stop) en we tonen de uitslag
          const keuze = r && r.u && r.u.overslaan ? 'overslaan' : 'opgeven';
          try {
            a = await OW.api.post('/api/klus/stop', { ticket: start.ticket, keuze });
            if (start.afgerond) a = Object.assign({ afgerond: start.afgerond }, a);
          } catch (e2) {
            pagina.blad.fout = TX().uitslag.gestopt;
          }
        }
      } else {
        a = await OW.api.post('/api/klus/overslaan', { klus: k.id, bron: 'klik' });
      }
    } catch (e) {
      const lijf = e && e.lijf;
      if (lijf && OW.tegoed) OW.tegoed.neem(lijf);           // een 4xx kan toch tegoed en bronnen hebben (oud ticket afgerond)
      if (lijf && lijf.uitslag) a = lijf;                    // 422: de uitslag telt, met de reden erbij
      else {
        if (e && e.code === 'wacht' && lijf && lijf.tot) lokaal.wacht['klus:' + k.id] = lijf.tot;
        pagina.blad.fout = foutTekst(e);
        if (e && e.code === 'ander_ticket') {
          // er staat nog iets open: een vlucht openen we meteen weer, voor een poging bij Auto's krijg je een knop erheen
          haalServer().then(r => { if (r && r.open && r.open.soort === 'vlucht') openVlucht(r.open); });
          if (lijf && lijf.soort === 'auto') OW.meld({ soort: 'fout', titel: pagina.blad.fout, naar: '/game/straat/autos' });
          else if (!(lijf && lijf.soort === 'vlucht')) OW.meld({ soort: 'fout', titel: pagina.blad.fout });
        } else if (e && e.code !== 'ander_apparaat') OW.meld({ soort: 'fout', titel: pagina.blad.fout });
      }
    }
    if (a && a.uitslag) verwerk(k, a);
    else pagina.blad.rev++;
    if (!breed() && !pagina.venster && pagina.root && pagina.root.isConnected) toonVenster();
    OW.naTekenen(() => {
      const kop = document.querySelector('.klusblad .uitslag__kop');
      if (kop && pagina.blad && pagina.blad.fase === 'uitslag') kop.focus({ preventScroll: false });
    });
  }

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    const t = TX();
    return h`<div class="klussen">
      <header class="paginakop kopbeeld kopbeeld--klussen">${OW.kopbeeld ? OW.kopbeeld.doek(3) : ''}<div><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header>
      <div data-vak="klus-vluchtbalk"></div>
      <div data-vak="klus-tip"></div>
      <div class="klus-indeling">
        <div class="klus-hoofd krimp">
          <div class="filterbalk">
            <div class="schakel" role="group" aria-label="${t.toon}" data-vak="klus-schakel"></div>
            <span class="chip chip--energie duw">${ico('energie')}<span data-vak="klus-energie"></span></span>
          </div>
          <div class="klus-lijsten" data-vak="klus-lijst"></div>
        </div>
        <aside class="klusblad klusblad--vast alleen-breed" aria-labelledby="klusblad-t" data-vak="klus-blad"></aside>
      </div>
    </div>`;
  }

  OW.pagina('straat-klussen', {
    pad: ['/game/straat/klussen', '/game/straat'], titel: 'Klussen',
    bouw(root, p) {
      const t = TX();
      pagina.root = root;
      pagina.venster = null;
      pagina.lijstVersie++;
      OW.morph(root, geraamte().html);
      OW.naTekenen(() => { if (OW.kopbeeld) OW.kopbeeld.teken(root); });
      laadMg();
      // klusnummer en de wachttijden van de server; tot het antwoord er is, tekent alles met wat T al weet
      haalServer().then(r => {
        if (!r || !r.open || pagina.mgBezig) return;
        if (r.open.soort === 'vlucht' && !vluchtOpen()) openVlucht(r.open);
        else if (r.open.soort === 'klus') rondWegAf(r.open);
      });

      const i0 = info();
      const keuze = lokaal.keuze, meteen = lokaal.meteen && !!keuze;
      lokaal.keuze = null;
      lokaal.meteen = false;
      const b0 = beste(i0);
      const eerst = keuze || (b0 ? b0.k.id : null) || (eigen(i0)[0] || {}).id || null;
      pagina.blad = eerst ? { id: eerst, keuze: 'spel', fase: 'kies', a: null, fout: null, rev: 1 } : null;

      p.vak('klus-vluchtbalk', () => [vluchtOpen(), !!pagina.venster], () => (vluchtOpen() && !(pagina.venster && !breed())
        ? h`<p class="tipvak klus-vluchtbalk" role="status">${ico('gezocht')}<span class="tipvak__tekst">${TX().vlucht.open}</span>
          <button type="button" class="knop knop--hoofd knop--klein" data-actie="klus-vlucht-open">${TX().vlucht.openKnop}</button></p>` : ''));
      p.actie('klus-vlucht-open', () => { if (!vluchtOpen()) return; if (breed()) { OW.na(false); const kop = document.getElementById('klusblad-t'); if (kop) kop.focus(); } else toonVenster(); });
      p.vak('klus-tip', () => [OW.uitleg && OW.uitleg.gezien('klussen')], () => (OW.uitleg ? OW.uitleg.tipvak('klussen', t.tip) : ''));
      p.vak('klus-schakel', () => [filterAlles()], () => {
        const a = filterAlles();
        return h`<button type="button" aria-pressed="${a ? 'false' : 'true'}" data-actie="klus-filter" data-arg="nu">${t.kanNu} <small data-vak="klus-n-nu"></small></button>
          <button type="button" aria-pressed="${a ? 'true' : 'false'}" data-actie="klus-filter" data-arg="alles">${t.alles} <small data-vak="klus-n-alles"></small></button>`;
      });
      p.tekst('klus-n-nu', () => { const i = info(); return String(eigen(i).filter(k => doel(k, i).kan).length); });
      p.tekst('klus-n-alles', () => String(eigen(info()).length));
      p.tekst('klus-energie', () => t.energie(energieNu().e));

      // de lijst: alleen opnieuw bij een andere keuze of een nieuwe rang; de rijen melden zich daarna zelf aan
      const rijen = new Set();
      p.vak('klus-lijst', () => [filterAlles(), info().rang, pagina.lijstVersie, zacht(info())], () => {
        const html = lijstHtml();
        const ids = String(html).match(/data-vak="klus-([a-z0-9]+)"/g) || [];
        for (const m of ids) {
          const id = m.slice(15, -1);
          if (rijen.has(id)) continue;
          rijen.add(id);
          p.vak('klus-' + id, () => rijSleutel(id), () => rijHtml(id));
        }
        return html;
      });

      // het vaste blad op de computer
      p.vak('klus-blad', () => (breed() ? bladSleutel() : 'smal'), () => {
        if (!breed()) return '';
        OW.naTekenen(() => { const el = root.querySelector('.klusblad--vast'); if (el) naBlad(el); });
        return bladHtml(true);
      });
      p.actie('klus-filter', arg => {
        if (!w.S || !w.S.ui) return;
        w.S.ui.ingeklapt = w.S.ui.ingeklapt || {};
        if (arg === 'alles') w.S.ui.ingeklapt[FILTER] = true; else delete w.S.ui.ingeklapt[FILTER];
        pagina.lijstVersie++;
        OW.na();
      });
      p.actie('klus-kies', (id, el) => { if (R().misdaden.klus(id)) openBlad(id, { opener: el }); });
      p.actie('klus-keuze', arg => { if (pagina.blad) { pagina.blad.keuze = arg === 'snel' ? 'snel' : 'spel'; pagina.blad.fout = null; OW.na(false); } });
      p.actie('klus-doe', id => doeKlus(id));
      p.actie('klus-vlucht', arg => vlucht(arg));
      p.actie('klus-vlucht-mee', () => vlucht('meegaan'));
      p.actie('klus-nog', id => { const i = info(), d = doel(R().misdaden.klus(id), i); if (d.reden && d.reden.code === 'wacht') return; openBlad(id); });
      p.actie('klus-volgende', id => openBlad(id));
      // een link in het blad (bajes, trainen): eerst het blad dicht, anders blijft het open boven de nieuwe pagina
      p.actie('klus-naar', pad => { if (!/^\/game\//.test(pad)) return; pagina.mgBezig = false; sluitVenster(); OW.ga(pad); });

      // de eerste klus vanaf Start: meteen het spel, zonder blad ertussen (binnen een halve minuut na "Wie ben jij?").
      // Is het spel er niet op tijd (geen bundel, trage lijn), dan gewoon het blad.
      if (meteen) {
        const tot = new Promise(r => setTimeout(() => r(false), 6000));
        Promise.race([laadMg(), tot]).then(ok => {
          if (pagina.root !== root || !root.isConnected || !pagina.blad || pagina.blad.id !== keuze) return;
          const k = R().misdaden.klus(keuze), d = k && doel(k, info());
          if (ok && d && d.kan && d.spel) { pagina.blad.keuze = 'spel'; doeKlus(keuze); return; }
          if (!breed()) toonVenster(); else { const kop = document.getElementById('klusblad-t'); if (kop) kop.focus(); }
        });
        return;
      }
      // eerst gekozen op Start: meteen het blad (op de telefoon als blad van onderen)
      // na de paginawissel: OW.ga zet de focus eerst op de pagina, daarna pas het blad
      if (keuze) w.requestAnimationFrame(() => {
        if (pagina.root !== root || !root.isConnected) return;
        if (!breed()) toonVenster();
        else { const kop = document.getElementById('klusblad-t'); if (kop) kop.focus(); }
      });
    }
  });

  // van smal naar breed: het blad van onderen dicht, het vaste paneel neemt het over
  if (w.matchMedia) {
    const mq = w.matchMedia('(min-width: 1024px)');
    const wissel = () => { if (mq.matches && pagina.venster) { pagina.mgBezig = true; sluitVenster(); pagina.mgBezig = false; } OW.na(false); };
    if (mq.addEventListener) mq.addEventListener('change', wissel);
  }
})(globalThis);
