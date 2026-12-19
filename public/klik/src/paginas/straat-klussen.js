/* paginas/straat-klussen.js (M1-23; eenvoudronde E1, herontwerp "De weg naar een misdaad" in docs/revamp/bouw/oud-tegen-nieuw.md):
 * de pagina Misdaden en de kluskaart.
 *
 * Een klus is weer tik, spel, geld. Elke klus is een kaart met drie getallen (kans zonder spel, hoogste buit, energie) en
 * twee knoppen: Speel (de minigame begint meteen; de uitleg vooraf alleen de eerste keer per spel) en Snel (de klus gebeurt
 * meteen). De uitslag komt als banner op de kaart, de wachttijd als aftellende knop; de andere kaarten blijven speelbaar.
 * Alleen een mislukte klus met een keuze (wegrennen, plankgas, meegaan) opent een blad. Het klusblad met alle details
 * staat achter de i op de kaart, maar is niet nodig om te spelen.
 *
 * Op de pagina: de klussen van je eigen rang en de rang eronder, daarna de volgende rangen als dichte tegel, oudere
 * klussen achter één tik, en onderaan Werk, Auto's en Huurmoord als blokken zodra ze open zijn.
 *
 * De server beslist (server/routes/klus.js): POST /api/klus/overslaan (Snel) of /api/klus/start en daarna het
 * minigame-raamwerk (MG.klus uit de bundel mg). Overslaan of Stoppen in het spel gaat naar POST /api/klus/stop. Een 422
 * (te snel, te laat) heeft de uitslag in het antwoord: die tonen we gewoon. Geld, energie en XP in de HUD komen uit het
 * serverantwoord (kern/api.js → OW.tegoed.neem).
 *
 *   OW.klusKaart   de kaart als los onderdeel (ook voor Start):
 *     const kk = OW.klusKaart.koppel(p)   in bouw(root, p): acties en vakken van de kaarten op deze pagina
 *     kk.plek(id)                         Ruw: de plek van de kaart van klus `id`; tekent en werkt zichzelf bij
 *     OW.klusKaart.doe(id, 'spel'|'snel') een klus starten zonder knop
 *
 *   OW.klussen   gedeeld met paginas/start.js:
 *     info()               toestand van de speler uit T (rang, energie, wacht, cel, ziekenhuis, contant)
 *     doel(k, i)           {k, kan, reden, kans, kansVoor, spelVan, spelTot, kansSnel, spel}
 *     beste(i, behalve)    de klus die nu het meest oplevert per energiepunt (of null)
 *     waarom(i)            als er geen klus kan: {soort: 'op'|'wacht'|'geld', tot}
 *     kies(id, {meteen})   bij het volgende bezoek aan Misdaden: meteen spelen (meteen) of de kaart in beeld
 *     icoon(k), kansKlasse(kans), metSpel(k), isEerste(i), goedkoopsteEnergie(i), buit(k), laadMg(), eersteKlus(i)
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
  const VOORUIT = 2;                   // de volgende twee rangen als dichte tegel
  // de blokken onderaan Misdaden en vanaf welke rang ze open zijn (paginas/straat-werk.js, straat-autos.js, straat-huurmoord.js)
  const BLOKKEN = [['werk', '/game/straat/werk', 'zak', 0], ['autos', '/game/straat/autos', 'auto', 3], ['huurmoord', '/game/straat/huurmoord', 'vizier', 10]];

  // ---------------------------------------------------------------- toestand (alleen lezen)
  const lokaal = { srv: null, srvRev: 0, open: null, wacht: {}, klusNr: null, keuze: null, meteen: false, mg: 'nee', mgWacht: [], laatsteStart: -Infinity };
  const RUST_MS = 2100;                // de server weigert meer dan één klus per 2 s (429); de kaart wacht dat zelf af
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

  // Wat de server per klus meestuurt (GET /api/klus, veld `klussen`): kans, buit, celstraf en beslag zoals de server ze
  // bij de klus echt gebruikt. Zonder dat veld rekent de browser met dezelfde regels (gedeeld/regels/kans.js).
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

  // De klus voor Klus nu: de best betalende die nu kan van je eigen rang (speeltest eenvoud punt 24: nooit bedelen voor
  // een Onderbaas); kan daarvan nu geen, dan de best betalende van een lagere rang, hoogste rang eerst.
  function beste(i, behalve) {
    const per = new Map();
    for (const k of eigen(i)) {
      if (k.id === behalve) continue;
      const d = doel(k, i);
      if (!d.kan) continue;
      const v = waarde(d, i);
      const p = per.get(k.rang);
      if (!p || v > p.v) per.set(k.rang, { v, d });
    }
    for (let r = i.rang; r >= 0; r--) if (per.has(r)) return per.get(r).d;
    return null;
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
  // de allereerste klus van een nieuwe speler (rang 0); een speler die hoger begint, krijgt meteen een klus van zijn rang
  const isEerste = i => (i.klusNr === 1 && !(i.rang > 0));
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

  // Een open vlucht (de politie wacht op je keuze) staat in de doelstrook, op elk scherm, met een knop naar Misdaden.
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
    // bij het volgende bezoek aan Misdaden; meteen: true start het spel direct (de eerste klus vanaf Start)
    kies(id, o) { lokaal.keuze = id; lokaal.meteen = !!(o && o.meteen); }
  };

  // ---------------------------------------------------------------- de bundel mg (minigames) in de achtergrond laden
  // ook vanaf Start en "Wie ben jij?"; geeft een belofte die waar wordt als MG.klus er is (of onwaar zonder bundel)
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
  // dan de beste klus
  function eersteKlus(i) {
    i = i || info();
    if (!isEerste(i)) return null;
    const mo = R().misdaden.klus('bedelen');
    if (mo) { const d = doel(mo, i); if (d.kan) return d; }
    return beste(i);
  }

  // ---------------------------------------------------------------- teksten met getallen
  // Celstraf en beslag zijn getallen van de server (GET /api/klus, `celS` en `beslag`). Zolang ze er niet zijn, noemt het
  // blad geen getal in plaats van een gok.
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
    if (zacht(i)) z = k.inleg ? g.zachtInleg(geld(k.inleg)) : g.zachtNiets;
    else if (k.soort === 'fraude') z = g.fraude(geld(k.boete));
    else if (k.soort === 'invloed') z = g.invloed(geld(k.steekpenning));
    else if (k.soort === 'smokkel') z = g.smokkel(geld(k.inleg), celMin(k));
    else if (k.soort === 'geweld') z = g.geweld(celMin(k));
    else z = g.cel(celMin(k));
    if (!zacht(i) && (k.pak || k.cel)) { const b = beslagVooraf(k); if (b > 0) z += ' ' + g.beslag(geld(b)); }
    return z;
  }
  function zacht(i) { return i.klusNr != null && R().kans.zacht(i.klusNr).geenStraf; }

  // waarom het niet kan, in gewone woorden, met het tekort en wanneer het wel kan (klusblad en de melding bij een tik)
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
  const platteTekst = x => String(x).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;|&#160;/g, ' ');
  const punten = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // de buit die je echt kunt krijgen (K.buit): Snel in het onderste deel van het bereik, met het spel van s = 0 tot s = 1
  function buitGrenzen(k, i, keuze) {
    const sv = srvVan(k), b = sv && (keuze === 'spel' ? sv.buitSpel : sv.buitSnel);
    if (Array.isArray(b) && b.length === 2) return b;
    const K = R().kans, LD = R().lid, o = { klus: k, rang: i.rang, stap: i.stap, klusNr: i.klusNr == null ? undefined : i.klusNr,
      lijn: LD ? LD.lijn[LD.tier(+i.tier || 0)] : 1 };   // geld per klus × de lijn van het lidmaatschap
    // zonder het klusnummer (de server antwoordde nog niet) de bovenkant van de zachte start erbij, zodat "hoogste buit"
    // nooit overschreden wordt (speeltest eenvoud punt 24)
    const hoog = x => Math.max(K.buit(Object.assign({}, o, x), 1 - 1e-9), i.klusNr == null ? K.buit(Object.assign({}, o, x, { klusNr: 1 }), 1 - 1e-9) : 0);
    if (keuze === 'spel') return [K.buit(Object.assign({ s: 0 }, o), 0), hoog({ s: 1 })];
    const sn = Object.assign({ overslaan: true }, o);
    return [K.buit(sn, 0), hoog({ overslaan: true })];
  }
  function buitBereik(k, i, keuze) { const b = buitGrenzen(k, i, keuze); return TX().blad.bereik(geld(b[0]), geld(b[1])); }
  // een vaste wachttijd in een zin: "2 min 55 s", "18 min" (niet "2:55", dat is een afteller)
  function duurZin(s) {
    s = Math.max(0, Math.round(s));
    if (!(s % 60) || s >= 3600) return OW.tijd.duurWoorden(s * 1000);
    return (s >= 60 ? Math.floor(s / 60) + ' min ' : '') + (s % 60) + ' s';
  }

  // ================================================================ de kaart
  // Per klus: bezig (de knop wacht op de server of het spel) en de banner met de laatste uitslag. Blijft staan tussen
  // pagina's (Start en Misdaden tonen dezelfde kaart); een nieuwe klus op die kaart vervangt de banner.
  const kaarten = {};
  const kaart = id => kaarten[id] || (kaarten[id] = { bezig: null, banner: null, rev: 0 });
  const geraakt = id => { kaart(id).rev++; OW.na(false); };

  // bij een lid klein het voordeel van de lijn op de kaart ("VIP +20%", gedeeld/regels/lid.js); gratis: niets. Op de banner
  // staat het in de tekst bij het bedrag (maakBanner)
  function lidChip() {
    const L = R().lid, t = L ? L.tier(+((w.T && w.T.tier) || 0)) : 'gratis';
    if (t === 'gratis') return '';
    return h`<span class="chip chip--klein chip--${t} kk__lid" title="${L.naam[t]}: ${L.procent(t)}%">${L.naam[t]} +${L.plus(t)}%</span>`;
  }
  function bannerHtml(b) {
    if (!b) return '';
    return h`<p class="kk__uitslag kk__uitslag--${b.soort} feest feest--${b.vorm || b.soort}" data-k="u-${b.ticket || ''}">${ico(b.soort === 'goed' ? 'zak' : b.soort === 'gepakt' ? 'boeien' : 'kruis', 'ico ico--s')}<span><b>${b.tekst}</b>${b.regel ? h`<small>${b.regel}</small>` : ''}</span></p>`;
  }

  // de knoppen onderaan de kaart: Speel en Snel, of een (aftellende) knop die zegt waarom het nu niet kan. Die knop is niet
  // aria-disabled (dan doet kern/actie.js niets): een tik zegt het in een hele zin, geen stille knop
  function knoppenHtml(k, d, kk) {
    const t = TX().kaart, r = d.reden;
    if (keuze.a && keuze.a.klus === k.id && vluchtOpen()) {
      return h`<button type="button" class="knop knop--hoofd kk__knop" data-actie="kk-keuze">${ico('gezocht')}${t.kiesNu}</button>`;
    }
    if (kk.banner && kk.banner.bajes && r && r.code === 'cel') {
      return h`<a class="knop kk__knop" href="/game/bajes" data-nav>${ico('tralies')}${t.bajes}</a>`;
    }
    if (r) {
      const z = r.code === 'wacht' ? h`${t.weerOver} ${OW.tot(r.tot)}`
        : r.code === 'energie' ? (r.tot ? h`${t.energieOver} ${OW.tot(r.tot)}` : t.energieNodig(r.kost))
        : r.code === 'geld' ? t.tekort(geld(r.nodig - r.heb, 'kosten'))
        : r.code === 'cel' ? h`${t.vrijOver} ${OW.tot(r.tot)}`
        : r.code === 'ziekenhuis' ? h`${t.beterOver} ${OW.tot(r.tot)}` : '';
      return h`<button type="button" class="knop kk__knop kk__wacht" data-actie="kk-waarom" data-arg="${k.id}">${ico(r.code === 'energie' ? 'energie' : 'klok')}<span>${z}</span></button>`;
    }
    const bezig = kk.bezig;
    const druk = soort => (bezig === soort ? OW.ruw(' aria-busy="true" aria-disabled="true"') : bezig ? OW.ruw(' aria-disabled="true"') : '');
    return h`<button type="button" class="knop knop--hoofd kk__knop kk__speel" data-actie="kk-speel" data-arg="${k.id}"${druk('spel')}>${ico('speel')}${t.speel}</button>
      <button type="button" class="knop kk__knop kk__snel" data-actie="kk-snel" data-arg="${k.id}"${druk('snel')}>${ico('snel')}${t.snel}</button>`;
  }

  function kaartSleutel(id) {
    const k = R().misdaden.klus(id), i = info(), d = doel(k, i), r = d.reden, kk = kaart(id);
    return [kk.rev, lokaal.srvRev, d.kansSnel, i.rang, i.stap, r ? r.code : '', r && r.tot ? Math.round(r.tot / 1000) : 0,
      r && r.code === 'energie' ? r.heb : 0, r && r.code === 'geld' ? r.heb : 0, !!(keuze.a && keuze.a.klus === id && vluchtOpen())];
  }

  function kaartHtml(id) {
    const t = TX().kaart, k = R().misdaden.klus(id), i = info(), d = doel(k, i), kk = kaart(id);
    const hoogste = buitGrenzen(k, i, 'spel')[1];
    const kans = d.kansSnel;
    return h`<article data-k="${k.id}" class="kk${kk.banner ? ' kk--' + kk.banner.soort : ''}${d.reden ? ' kk--wacht' : ''}" aria-labelledby="kk-${k.id}-n">
      <div class="kk__kop"><span class="kk__ico">${ico(icoon(k))}</span><h3 class="kk__naam" id="kk-${k.id}-n">${k.naam}</h3>
        ${kk.banner ? '' : lidChip()}<button type="button" class="kk__i" data-actie="kk-info" data-arg="${k.id}" aria-label="${t.info(k.naam)}">${ico('info')}</button></div>
      <div class="kk__feiten">
        <p class="kk__feit"><b class="${kansKlasse(kans)}">${kans}%</b><small>${t.kans}</small></p>
        <p class="kk__feit"><b class="kleur-zwart">${OW.geld.tekst(hoogste, { soort: 'gewoon', ruimte: 'krap' })}</b><small>${t.buit}</small></p>
        <p class="kk__feit"><b class="kleur-energie">${k.en}</b><small>${t.energie}</small></p>
      </div>
      ${bannerHtml(kk.banner)}
      <div class="kk__knoppen">${knoppenHtml(k, d, kk)}</div>
    </article>`;
  }

  // ================================================================ de keuze na een mislukte klus (vluchten, 01 §7.2)
  // a = {klus, ticket, vlucht, vluchtSpel}; het blad gaat alleen open als er iets te kiezen valt
  const keuze = { a: null, venster: null, bezig: false };
  const vluchtOpen = () => !!(keuze.a && keuze.a.vlucht);

  function autoNaam(id) {
    const k = OW.data && OW.data.autos && OW.data.autos.klasse(id);
    return k ? k.naam.toLowerCase() : 'auto';
  }
  function keuzeHtml() {
    const a = keuze.a;
    if (!a) return '';
    const t = TX().vlucht, v = a.vlucht;
    const uit = keuze.bezig ? OW.ruw(' aria-disabled="true"') : '';
    if (a.vluchtSpel) {
      return h`<div class="vlucht" data-k="v-${v.ticket}"><p class="kleur-2">${t.uitleg}</p>
        <div class="vlucht__keuzes"><button type="button" class="knop knop--hoofd knop--groot" data-actie="klus-vlucht" data-arg="${a.vluchtSpel}"${uit}>${t.verder}</button></div></div>`;
    }
    // de server zegt hoe lang meegaan duurt (celMeegaanS); anders de straf × 0,8
    const minuten = Math.max(1, Math.round(typeof v.celMeegaanS === 'number' ? v.celMeegaanS / 60 : (v.straf || 1) * 0.8));
    // de band van de server (slechtst tot best gespeeld); de uitslag valt er altijd in
    const kv = v.kansVoor || { rennen: 45, plankgas: [] };
    const banden = v.kans && typeof v.kans === 'object' ? v.kans : null;
    const band = (b, voor) => (b && typeof b.min === 'number' ? t.band(Math.round(b.min), Math.round(b.max)) : String(voor));
    const autos = (v.autos || []).slice(0, 3);
    const misMin = typeof v.celMisS === 'number' ? Math.max(1, Math.round(v.celMisS / 60)) : 0;
    return h`<div class="vlucht" data-k="v-${v.ticket}"><p>${t.zin(minuten, autos.length > 0)}</p><p class="kleur-2">${misMin ? t.uitlegMin(misMin) : t.uitleg} ${banden ? t.bandUitleg : ''}</p>
      <div class="vlucht__keuzes">
        <button type="button" class="knop knop--hoofd knop--groot" data-actie="klus-vlucht" data-arg="rennen"${uit}>${ico('gezocht')}${t.rennen(band(banden && banden.rennen, kv.rennen))}</button>
        ${autos.map(x => { const p = (kv.plankgas || []).find(y => y.auto === x.id), pb = banden && (banden.plankgas || []).find(y => y.auto === x.id); return h`<button type="button" class="knop" data-actie="klus-vlucht" data-arg="${'plankgas:' + x.id}"${uit}>${t.plankgas(autoNaam(x.klasse), band(pb, p ? p.kansVoor : kv.rennen + x.bonus))}</button>`; })}
        <button type="button" class="knop" data-actie="klus-vlucht-mee"${uit}>${t.meegaan}</button>
      </div></div>`;
  }

  function toonKeuze() {
    if (!keuze.a) return;
    if (keuze.venster) { OW.na(false); return; }
    const k = R().misdaden.klus(keuze.a.klus);
    keuze.venster = OW.venster({
      titel: TX().vlucht.kop, uitleg: k ? k.naam : '', klasse: 'blad--klus blad--keuze',
      inhoud: doos => {
        doos.classList.add('klusblad');
        const html = () => h`<div class="blad__inhoud klusblad__inhoud">${keuzeHtml()}</div>`;
        OW.morph(doos, String(html()));
        doos.__weg = OW.vak(doos, () => [keuze.a ? keuze.a.ticket : '', !!keuze.bezig, keuze.a ? keuze.a.vluchtSpel || '' : ''], html);
      },
      bijSluiten: v => {
        if (v.doos.__weg) v.doos.__weg();
        if (keuze.venster === v) keuze.venster = null;
        // een open vlucht kan niet stil verdwijnen: de kaart zegt "Kies nu" en de doelstrook ook
        if (keuze.a) geraakt(keuze.a.klus);
      }
    });
    OW.nuTekenen();
  }
  function sluitKeuze() { if (keuze.venster) keuze.venster.sluit(); }

  async function vlucht(arg) {
    const a = keuze.a;
    if (!a || !a.vlucht || keuze.bezig) return;
    const t = TX().vlucht, ticket = a.vlucht.ticket, k = R().misdaden.klus(a.klus);
    const [spel, auto] = String(arg).split(':');
    keuze.bezig = true;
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
          keuze.spelBezig = true;
          sluitKeuze();
          try {
            const r = await OW.mgTicket.speel({
              start,
              einde: u => OW.api.post('/api/klus/vlucht/einde', { ticket, s: u.s, duur_ms: u.duur_ms, treffers: u.treffers, missers: u.missers,
                fouten: u.fouten, precies: u.precies, invoer: u.voorServer ? u.voorServer.invoer : null,
                drukken: u.voorServer ? u.voorServer.drukken : null, kalibratie: u.voorServer ? u.voorServer.kalibratie : null }),
              stop: kz => OW.api.post('/api/klus/vlucht/stop', { ticket, keuze: kz }),
              tekst: x => ({ tekst: t.eind(x), gelukt: !!(x && x.uitslag && x.uitslag.ontsnapt) })
            });
            antwoord = r.antwoord;
          } finally { keuze.spelBezig = false; }
        }
      }
      if (antwoord && antwoord.uitslag) {
        const x = antwoord.uitslag, tk = TX().kaart;
        const m = x.cel ? Math.max(1, Math.round(x.cel.duurS / 60)) : 0;
        const regels = [];
        if (x.cel && x.cel.beslag) regels.push(TX().uitslag.beslag(geld(x.cel.beslag)));
        if (x.gezondheid < 0) regels.push(TX().uitslag.gezondheid(x.gezondheid));
        keuze.a = null;
        lokaal.open = null;
        if (k) {
          const b = kaart(k.id).banner = { soort: x.ontsnapt ? 'goed' : 'gepakt', ticket: x.ticket || ticket, bajes: !x.ontsnapt,
            tekst: x.ontsnapt ? tk.ontkomen : x.meegegaan ? tk.meegegaan(m) : tk.tochGepakt(m), regel: regels[0] || '' };
          geraakt(k.id);
          // staat de kaart niet op de pagina (je ging weg tijdens de vlucht), dan een losse banner onder de HUD
          if (OW.uitslagLos) OW.uitslagLos({ soort: b.soort, tekst: b.tekst, regel: b.regel, klus: k.id });
        }
        if (k) OW.meld({ soort: x.ontsnapt ? 'winst' : 'verlies', titel: kaart(k.id).banner.tekst, groep: 'klus' });
        geluid(x.ontsnapt ? 'geld-erbij' : 'fout');
        sluitKeuze();
      } else if (antwoord && antwoord.fout) OW.meld({ soort: 'fout', titel: antwoord.fout });
    } finally {
      keuze.bezig = false;
      OW.na(false);
      if (keuze.a && !keuze.venster && !keuze.spelBezig) toonKeuze();
    }
  }

  // na verversen of een gesloten blad: een open vlucht (GET /api/klus) opent weer de keuze
  function openVlucht(open) {
    const k = R().misdaden.klus(open.klus);
    if (!k || !open.vlucht) return;
    keuze.a = { klus: k.id, ticket: open.ticket, vlucht: open.vlucht, vluchtSpel: open.spel || null };
    kaart(k.id).banner = { soort: 'gepakt', ticket: open.ticket, tekst: TX().kaart.gepaktKeuze, regel: '' };
    geraakt(k.id);
  }

  // ================================================================ het klusblad achter de i
  const blad = { id: null, venster: null };
  function bladHtml() {
    const k = R().misdaden.klus(blad.id);
    if (!k) return '';
    const t = TX().blad, i = info(), d = doel(k, i);
    const wachtS = R().tijden.duur('klusWacht', i.tier, { klus: k });
    const spelNaam = w.MG && w.MG.def && w.MG.def(k.spel) ? (w.MG.def(k.spel).titel || k.spel) : '';
    const hitteKost = Math.floor(Math.min(100, i.hitte) / 5);
    const zachtTot = R().kans.G.BEGIN_ZACHT_TOT;
    return h`<div class="blad__inhoud klusblad__inhoud">
      <p class="kleur-2">${TX().soorten[k.soort].zin}</p>
      <div class="uitkomst">
        <div class="uitkomst__vak"><small>${ico('kans', 'ico ico--s')}${t.kans}</small><b class="${kansKlasse(d.spelTot)}">${t.metSpel(d.spelVan, d.spelTot)}</b><span>${t.metSpelSub}</span></div>
        <div class="uitkomst__vak"><small>${ico('zak', 'ico ico--s')}${t.buit}</small><b>${buitBereik(k, i, 'spel')}</b><span>${t.zwart}</span></div>
        <div class="uitkomst__vak"><small>${ico('energie', 'ico ico--s')}${t.kost}</small><b>${t.energie(k.en)}</b><span>${k.inleg ? t.inleg(geld(k.inleg)) : k.steekpenning ? t.steek(geld(k.steekpenning)) : t.daarna(duurZin(wachtS))}</span></div>
      </div>
      <ul class="klusblad__regels" role="list">
        <li>${ico('speel', 'ico ico--s')}<span>${t.spel(spelNaam || TX().kaart.speel)}</span></li>
        <li>${ico('snel', 'ico ico--s')}<span>${t.snel(d.kansSnel)}</span></li>
        <li>${ico('gezocht', 'ico ico--s')}<span>${gevolg(k, i)} ${(k.pak || k.cel) && !zacht(i) ? t.risico : t.risicoZonderCel}${hitteKost ? ' ' + t.hitteNu(hitteKost) : ''}</span></li>
        ${zacht(i) ? h`<li>${ico('info', 'ico ico--s')}<span>${TX().gevolg.zacht(zachtTot)}</span></li>` : ''}
      </ul>
      ${d.reden ? h`<p class="foutvak klusblad__reden" id="klus-reden">${ico('info')}<span>${redenLang(d.reden, k)}</span></p>` : ''}
    </div>
    <div class="blad__voet klusblad__voet">${d.reden ? '' : h`<button type="button" class="knop knop--hoofd knop--groot" data-actie="kk-speel" data-arg="${k.id}">${ico('speel')}${t.knopSpel}</button>
      <button type="button" class="knop knop--groot" data-actie="kk-snel" data-arg="${k.id}">${ico('snel')}${t.knopSnel}</button>`}</div>`;
  }
  function bladSleutel() {
    const k = R().misdaden.klus(blad.id);
    if (!k) return 'leeg';
    const i = info(), d = doel(k, i), r = d.reden;
    return [blad.id, lokaal.srvRev, d.kansSnel, d.spelTot, zacht(i), Math.floor(i.hitte / 5), r ? r.code : '', r && r.tot ? Math.round(r.tot / 1000) : 0];
  }
  function openBlad(id, opener) {
    const k = R().misdaden.klus(id);
    if (!k) return;
    if (blad.venster) blad.venster.sluit();
    blad.id = id;
    if (k.spel && OW.Persoon && typeof OW.Persoon.vooraf === 'function') {
      requestAnimationFrame(() => setTimeout(() => { try { OW.Persoon.vooraf(k.spel); } catch (e) { /* alleen voorbereiding */ } }, 0));
    }
    blad.venster = OW.venster({
      titel: k.naam, uitleg: TX().soorten[k.soort].naam, klasse: 'blad--klus', opener,
      inhoud: doos => {
        doos.classList.add('klusblad');
        OW.morph(doos, String(bladHtml()));
        doos.__weg = OW.vak(doos, bladSleutel, () => bladHtml());
      },
      bijSluiten: v => { if (v.doos.__weg) v.doos.__weg(); if (blad.venster === v) { blad.venster = null; blad.id = null; } }
    });
    OW.nuTekenen();
  }
  function sluitBlad() { if (blad.venster) blad.venster.sluit(); }

  // ================================================================ een klus doen
  function geluid(naam, o) { try { if (OW.geluid && OW.geluid.speel) OW.geluid.speel(naam, o); } catch (e) { /* geen geluid is geen fout */ } }

  // de uitslag als banner op de kaart: wat er gebeurde, wat je kreeg, en hooguit één regel die ertoe doet
  function maakBanner(k, a) {
    const u = a.uitslag, tk = TX().kaart, tu = TX().uitslag, kk = tu.koppen;
    let soort, tekst;
    if (u.opgepakt) {
      const m = u.cel ? Math.max(1, Math.round(u.cel.duurS / 60)) : 0;
      soort = 'gepakt';
      tekst = u.vlucht ? tk.gepaktKeuze : m ? tk.gepakt(m) : kk.gepakt;
    } else if (u.gelukt) {
      soort = 'goed';
      const kop = u.klusNr === 1 ? kk.eerste.replace(/!$/, '') : !u.overslaan && u.s >= 0.9 ? kk.schoon.replace(/!$/, '') : kk.gelukt;
      const LD = R().lid, lid = LD && u.lid && u.lid !== 'gratis' && tk.geluktLid ? `${LD.naam[u.lid]}\u00a0+${LD.plus(u.lid)}%` : '';   // vaste spatie: VIP en +20% op één regel
      tekst = lid ? tk.geluktLid(kop, geld(u.buit), lid, u.xp) : tk.gelukt(kop, geld(u.buit), u.xp);
    } else {
      soort = 'mis';
      tekst = tk.mislukt(kk.mislukt, u.xp);
    }
    // één regel: eerst wat je kwijt bent, dan waarom het zo liep
    // de zin van het raamwerk zegt dat de klus mislukte: alleen als de server dat ook zegt
    const weg = !u.gelukt && w.MG && w.MG.TEKST && w.MG.TEKST.weggelopen ? w.MG.TEKST.weggelopen : tu.weggelopen;
    const regels = [];
    if (u.cel && u.cel.beslag) regels.push(tu.beslag(geld(u.cel.beslag)));
    if (u.boete) regels.push(tu.boete(geld(u.boete)));
    if (u.aangifte) regels.push(tu.aangifte(geld(u.aangifte.bedrag)));
    if (u.gezondheid < 0) regels.push(tu.gezondheid(u.gezondheid));
    if (u.ziekenhuis) regels.push(tu.ziekenhuis);
    if (u.fiod) regels.push(tu.fiod(u.fiod));
    if (a.code && a.fout) regels.push(a.fout);
    if (a.weggelopen) regels.push(weg);
    else if (u.telt === 'opgegeven') regels.push(tu.opgegeven);
    else if (u.telt === 'weggelopen') regels.push(tu.weggelopen);
    if (a.afgerond) regels.push(tu.vorige);
    if (u.klusNr === R().kans.G.BEGIN_ZACHT_TOT) regels.push(tu.zachtVoorbij(R().kans.G.BEGIN_ZACHT_TOT));
    if (u.familie && u.familie.afdracht) regels.push(tu.familie(geld(u.familie.afdracht)));
    // vorm van het feest (E5): perfect als hij schoon gespeeld is, anders de soort
    const vorm = soort === 'goed' && !u.overslaan && u.s >= 0.9 ? 'perfect' : soort;
    // goed spelen geeft zichtbaar meer: de buit komt dan uit het bovenste deel van het bereik (gedeeld/regels/kans.js)
    if (vorm === 'perfect') regels.unshift(tu.perfect);
    return { soort, vorm, tekst, regel: regels.slice(0, vorm === 'perfect' ? 2 : 1).join(' '), ticket: u.ticket, bajes: !!u.opgepakt && !u.vlucht, buit: u.gelukt ? u.buit : 0 };
  }

  function verwerk(k, a) {
    const u = a.uitslag;
    if (u.wachtTot) lokaal.wacht['klus:' + k.id] = u.wachtTot;
    if (u.klusNr) lokaal.klusNr = u.klusNr + 1;
    if (lokaal.srv) haalServer();                   // hitte en herhaling veranderden: cel en kans opnieuw van de server
    const kk = kaart(k.id);
    kk.banner = maakBanner(k, a);
    kk.bezig = null;
    geraakt(k.id);
    // de HUD: geld, energie en XP zette kern/api.js al met OW.tegoed.neem uit dit antwoord (het optellen maakt E5)
    // de banner is de uitslag; de schil leest hem alleen voor (groep klus: geen melding, niet in het postvak)
    OW.meld({ soort: u.gelukt ? 'winst' : 'verlies', titel: kk.banner.tekst, tekst: kk.banner.regel || undefined, groep: 'klus' });
    geluid(u.opgepakt ? 'fout' : u.gelukt ? 'geld-erbij' : 'klus.mislukt', u.gelukt ? (u.klusNr === 1 ? { groot: true } : { bedrag: u.buit, gewoon: k.gem }) : undefined);
    // de kaart staat niet op deze pagina (je ging weg terwijl de klus liep): de uitslag als losse banner onder de HUD
    if (OW.uitslagLos) OW.uitslagLos({ soort: kk.banner.vorm, tekst: kk.banner.tekst, regel: kk.banner.regel, klus: k.id });
    // mislukt met een keuze: alleen dan een blad
    if (u.vlucht) { keuze.a = { klus: k.id, ticket: u.ticket, vlucht: u.vlucht, vluchtSpel: null }; toonKeuze(); }
    // na je eerste klus weet je hoe het werkt
    if (OW.uitleg && !OW.uitleg.gezien('klussen')) OW.doe('uitleg-gezien', 'klussen');
  }

  function foutTekst(e) {
    if (e && e.code === 'geen_verbinding') return TX().fout.offline;
    const lijf = (e && e.lijf) || {};
    if (e && e.code === 'wacht' && lijf.tot > OW.nu()) return TX().reden.wachtZin(OW.tijd.duur(lijf.tot - OW.nu()));
    if (e && e.code === 'ander_ticket') return lijf.soort === 'auto' ? TX().reden.anderAuto : lijf.soort === 'vlucht' ? TX().vlucht.eerst : TX().reden.anderTicket;
    return (e && e.status && e.status < 500 && e.fout) || TX().fout.algemeen;
  }

  // De uitleg vooraf alleen de eerste keer per spel; daarna begint het spel meteen met één regel tijdens het aftellen.
  // Onthouden per speler in S.ui.uitleg (dezelfde plek als de andere uitleg, dus "Uitleg opnieuw tonen" zet hem terug).
  const spelSleutel = spel => 'spel:' + spel;
  function spelGezien(spel) { return !!(w.S && w.S.ui && w.S.ui.uitleg && w.S.ui.uitleg[spelSleutel(spel)]); }
  function spelMerk(spel) {
    if (!w.S || !w.S.ui) return;
    if (!w.S.ui.uitleg) w.S.ui.uitleg = {};
    if (!w.S.ui.uitleg[spelSleutel(spel)]) { w.S.ui.uitleg[spelSleutel(spel)] = Math.floor(OW.nu()); OW.na(); }
  }

  // Eén klus tegelijk naar de server (één open ticket, 2 s rust): een tik op een tweede kaart wacht in de rij.
  let rij = Promise.resolve();
  function doe(id, soort) {
    const k = R().misdaden.klus(id);
    if (!k) return;
    const kk = kaart(id);
    if (kk.bezig || (w.MG && w.MG.bezig)) return;
    if (vluchtOpen()) { toonKeuze(); OW.meld({ soort: 'fout', titel: TX().vlucht.eerst }); return; }
    const d = doel(k, info());
    if (d.reden) { OW.meld({ soort: 'fout', titel: platteTekst(redenLang(d.reden, k)), postvak: false }); return; }
    kk.bezig = soort === 'spel' && k.spel ? 'spel' : 'snel';
    kk.banner = null;
    sluitBlad();
    geraakt(id);
    rij = rij.then(() => voer(k, kk.bezig)).catch(e => OW.fout(e, 'klus')).then(() => { if (kk.bezig) { kk.bezig = null; geraakt(id); } });
    return rij;
  }

  async function voer(k, soort) {
    const d = doel(k, info());
    if (d.reden) { OW.meld({ soort: 'fout', titel: platteTekst(redenLang(d.reden, k)), postvak: false }); return; }
    // twee klussen vlak na elkaar: de server wil 2 s rust; wacht dat hier af in plaats van "Rustig aan" te tonen
    const rust = RUST_MS - (performance.now() - lokaal.laatsteStart);
    if (rust > 0) await new Promise(r => setTimeout(r, rust));
    let a = null;
    try {
      if (soort === 'spel') {
        if (!(await laadMg()) || !metSpel(k)) { OW.meld({ soort: 'fout', titel: TX().fout.algemeen }); return; }
        lokaal.laatsteStart = performance.now();
        const start = await OW.api.post('/api/klus/start', { klus: k.id, bron: 'klik' });
        const spel = start.spel || k.spel;
        const kort = spelGezien(spel);
        let r;
        try {
          const speel = () => w.MG.klus(start, { speel: { uitlegKort: kort } });
          r = await (OW.mgTicket ? OW.mgTicket.binnen(speel) : speel());
        } finally { spelMerk(spel); }
        if (r && r.antwoord && r.antwoord.uitslag) {
          a = r.antwoord;
          if (start.afgerond) a = Object.assign({ afgerond: start.afgerond }, a);
        } else if (r && r.antwoord) {
          OW.meld({ soort: 'fout', titel: r.antwoord.fout || TX().fout.algemeen });
        } else {
          // Overslaan of Stoppen in het spel: de server rondt het ticket meteen af (POST /api/klus/stop)
          const kz = r && r.u && r.u.overslaan ? 'overslaan' : 'opgeven';
          try {
            a = await OW.api.post('/api/klus/stop', { ticket: start.ticket, keuze: kz });
            if (start.afgerond) a = Object.assign({ afgerond: start.afgerond }, a);
          } catch (e2) { OW.meld({ soort: 'fout', titel: TX().uitslag.gestopt }); }
        }
      } else {
        lokaal.laatsteStart = performance.now();
        a = await OW.api.post('/api/klus/overslaan', { klus: k.id, bron: 'klik' });
      }
    } catch (e) {
      const lijf = e && e.lijf;
      if (lijf && OW.tegoed) OW.tegoed.neem(lijf);           // een 4xx kan toch tegoed en bronnen hebben (oud ticket afgerond)
      if (lijf && lijf.uitslag) a = Object.assign({ code: e.code, fout: e.fout }, lijf);   // 422: de uitslag telt, met de reden
      else {
        if (e && e.code === 'wacht' && lijf && lijf.tot) lokaal.wacht['klus:' + k.id] = lijf.tot;
        const fout = foutTekst(e);
        if (e && e.code === 'ander_ticket') {
          // er staat nog iets open: een vlucht openen we meteen weer, voor een poging bij Auto's een knop erheen
          haalServer().then(r => { if (r && r.open && r.open.soort === 'vlucht') { openVlucht(r.open); toonKeuze(); } });
          if (lijf && lijf.soort === 'auto') OW.meld({ soort: 'fout', titel: fout, naar: '/game/straat/autos' });
          else if (!(lijf && lijf.soort === 'vlucht')) OW.meld({ soort: 'fout', titel: fout });
        } else if (!(e && e.code === 'ander_apparaat')) OW.meld({ soort: 'fout', titel: fout });
      }
    }
    if (a && a.uitslag) verwerk(k, a);
  }

  // Na verversen midden in een klus staat het ticket nog open: zonder spel kan het niet verder. We ronden het af zoals
  // Stoppen in het spel (POST /api/klus/stop, opgeven) en zetten de uitslag op de kaart.
  async function rondWegAf(open) {
    const k = R().misdaden.klus(open.klus);
    if (!k || kaart(k.id).bezig || (w.MG && w.MG.bezig)) return;
    const a = await (OW.mgTicket ? OW.mgTicket.vang(() => OW.api.post('/api/klus/stop', { ticket: open.ticket, keuze: 'opgeven' }))
      : OW.api.post('/api/klus/stop', { ticket: open.ticket, keuze: 'opgeven' }).catch(e => ({ fout: e && e.fout })));
    if (!a || !a.uitslag) { if (a && a.fout) OW.meld({ soort: 'fout', titel: a.fout }); return; }
    await Promise.race([laadMg(), new Promise(r => setTimeout(r, 1500))]);   // voor MG.TEKST; nooit lang wachten
    lokaal.open = null;
    verwerk(k, Object.assign({ weggelopen: true }, a));
  }

  // ================================================================ het onderdeel voor elke pagina
  // De acties zijn van de pagina die koppel() aanroept (ze gaan weg als je de pagina verlaat); de toestand per kaart
  // blijft, zodat Start en Misdaden hetzelfde laten zien.
  function koppel(p) {
    const vakken = new Set();
    if (OW.laad && OW.laad.klaar && !OW.laad.klaar('klussen')) OW.laad('klussen');   // de stijl van de kaart (straat.css)
    p.actie('kk-speel', id => { doe(id, 'spel'); });
    p.actie('kk-snel', id => { doe(id, 'snel'); });
    p.actie('kk-info', (id, el) => openBlad(id, el));
    p.actie('kk-waarom', id => {
      const k = R().misdaden.klus(id);
      if (!k) return;
      const d = doel(k, info());
      if (d.reden) OW.meld({ soort: 'fout', titel: platteTekst(redenLang(d.reden, k)), postvak: false });
    });
    p.actie('kk-keuze', () => toonKeuze());
    p.actie('klus-vlucht', arg => { vlucht(arg); });
    p.actie('klus-vlucht-mee', () => { vlucht('meegaan'); });
    // de schil heeft een open klus of vlucht van de server: die eerst
    haalServer().then(r => {
      if (!r || !r.open || (w.MG && w.MG.bezig)) return;
      if (r.open.soort === 'vlucht' && !vluchtOpen()) { openVlucht(r.open); toonKeuze(); }
      else if (r.open.soort === 'klus') rondWegAf(r.open);
    });
    laadMg();
    return {
      plek(id) {
        if (!vakken.has(id)) { vakken.add(id); p.vak('kk-' + id, () => kaartSleutel(id), () => kaartHtml(id)); }
        // klus-lijst en data-k: een vinger op de kaart zet je personage alvast klaar voor het spel (persoon-sprites.js)
        return h`<div class="kk-plek klus-lijst" data-vak="kk-${id}" data-k="kk-${id}"></div>`;
      }
    };
  }
  OW.klusKaart = { koppel, doe, html: kaartHtml, sleutel: kaartSleutel };

  // ================================================================ de pagina Misdaden
  const pagina = { oud: false };

  function statusHtml() {
    const t = TX().status, i = info();
    if (i.cel) return h`<p class="tipvak misdaden__status" role="status">${ico('tralies')}<span class="tipvak__tekst">${t.cel} ${OW.tot(i.cel)}.</span><a class="knop knop--klein" href="/game/bajes" data-nav>${t.knopBajes}</a></p>`;
    if (i.zh) return h`<p class="tipvak misdaden__status" role="status">${ico('hart')}<span class="tipvak__tekst">${t.ziekenhuis} ${OW.tot(i.zh)}.</span></p>`;
    // gezocht (vier sterren of meer): één regel met hoe lang het afkoelen duurt en het blad met wat je kunt doen (punt 28)
    const heet = OW.gezocht && OW.gezocht.heet ? OW.gezocht.heet() : null;
    const tb = OW.teksten && OW.teksten.bajes;
    if (heet && tb) return h`<p class="tipvak misdaden__status misdaden__heet" role="status">${ico('gezocht')}<span class="tipvak__tekst">${OW.ruw(tb.misdadenHeet(OW.tot(heet.tot).html || String(OW.tot(heet.tot)), heet.n - 1))}</span><button type="button" class="knop knop--klein" data-actie="schil-gezocht">${tb.misdadenHeetKnop}</button></p>`;
    if (beste(i)) return '';
    const wz = waarom(i);
    if (wz.soort === 'op') return h`<p class="tipvak misdaden__status" role="status">${ico('energie')}<span class="tipvak__tekst">${t.energie} ${wz.tot ? OW.tot(wz.tot) : ''}.</span><a class="knop knop--klein" href="/game/jij/trainen" data-nav>${t.knopTrainen}</a></p>${lidRegelEnergie(i, wz)}`;
    if (wz.soort === 'geld') return h`<p class="tipvak misdaden__status" role="status">${ico('zak')}<span class="tipvak__tekst">${t.geld}</span></p>`;
    return '';
  }
  // één rustige regel als je energie op is: wat VIP (en High roller) daar scheelt. Alleen als OW.aanbod.mag (niet voor
  // High roller, niet in een spel, niet in de eerste dagen, hooguit één plek per dag) en nooit midden in een klus.
  function lidRegelEnergie(i, wz) {
    const L = R().lid, j = (w.T && w.T.justitie) || {}, t = TX().status;
    if (!L || !wz.tot || !t.lidGratis || !OW.aanbod || Object.values(kaarten).some(x => x.bezig)) return '';
    const mijn = L.tier(+i.tier || 0);
    if (mijn === 'hr' || !OW.aanbod.mag('energie', { sinds: j.account_sinds, arrestatie: +j.arrestatie || 0 })) return '';
    const rest = Math.max(0, wz.tot - i.nu) * L.energie[mijn];    // zo lang zou het als Gratis duren (energie × 1 / 1,1 / 1,2)
    const min = x => Math.max(1, Math.round(rest / L.energie[x] / 60000));
    return h`<p class="lidregel">${ico('kroon', 'ico ico--s')}<span>${mijn === 'vip' ? t.lidVip(min('hr')) : t.lidGratis(min('vip'), min('hr'))}</span>
      <a class="link" href="/game/jij/lid" data-nav>${t.lidKnop}</a>
      <button type="button" class="knop knop--klein knop--stil" data-actie="aanbod-weg" data-arg="energie">${t.lidWeg}</button></p>`;
  }
  function statusSleutel() {
    const i = info(), b = beste(i), wz = b ? null : waarom(i);
    const heet = OW.gezocht && OW.gezocht.heet ? OW.gezocht.heet() : null;
    if (heet) OW.wekker(heet.tot + 50);
    return [i.cel, i.zh, !!b, wz ? wz.soort + Math.round(wz.tot / 1000) : '', heet ? heet.n + ':' + Math.round(heet.tot / 1000) : '', !!(OW.teksten && OW.teksten.bajes)];
  }

  // de klussen van je rang en de rang eronder, de volgende rangen dicht, oudere achter één tik, en de blokken
  function lijstHtml(kk) {
    const t = TX(), i = info(), M = R().misdaden, RG = R().rangen.RANGEN;
    const groep = r => h`<section class="kk-rang" data-k="r${r}"><h2 class="kk-rang__kop">${t.rangKop(RG[r].naam)}</h2>
      <div class="kk-raster">${M.vanRang(r).map(k => kk.plek(k.id))}</div></section>`;
    const delen = [groep(i.rang)];
    if (i.rang > 0) delen.push(groep(i.rang - 1));
    const sloten = [];
    for (let r = i.rang + 1; r <= Math.min(RG.length - 1, i.rang + VOORUIT); r++) {
      sloten.push(h`<li class="kk-slot" data-k="s${r}">${ico('slot', 'ico')}<span><b>${t.slot(RG[r].naam, punten(RG[r].xp - i.xp))}</b><small>${t.slotSub(M.vanRang(r).length)}</small></span></li>`);
    }
    if (sloten.length) delen.push(h`<ul class="kk-sloten" role="list" data-k="sloten">${sloten}</ul>`);
    if (i.rang > 1) {
      const oud = [];
      for (let r = i.rang - 2; r >= 0; r--) oud.push(r);
      const n = oud.reduce((s, r) => s + M.vanRang(r).length, 0);
      delen.push(h`<button type="button" class="knop knop--stil kk-oud" data-actie="kk-oud" aria-expanded="${pagina.oud ? 'true' : 'false'}" data-k="oud">${ico(pagina.oud ? 'pijl-o' : 'pijl-r', 'ico ico--s')}${pagina.oud ? t.oudDicht : t.oudKnop(n)}</button>`);
      if (pagina.oud) delen.push(h`<div class="kk-oud__lijst" data-k="oud-lijst">${oud.map(groep)}</div>`);
    }
    const blokken = BLOKKEN.filter(b => i.rang >= b[3]);
    if (blokken.length) {
      delen.push(h`<section class="kk-blokken" data-k="blokken"><h2 class="kk-rang__kop">${t.blokken.kop}</h2>
        <div class="kk-blokken__rij">${blokken.map(([id, pad, ic]) => h`<a class="kk-blok" href="${pad}" data-nav data-k="b-${id}"><span class="kk-blok__ico">${ico(ic)}</span><span><b>${t.blokken[id].naam}</b><small>${t.blokken[id].zin}</small></span>${ico('pijl-r', 'ico ico--s kk-blok__pijl')}</a>`)}</div></section>`);
    }
    return h`${delen}`;
  }

  OW.pagina('straat-klussen', {
    pad: ['/game/straat/klussen', '/game/straat', '/game/misdaden'], titel: 'Misdaden',
    bouw(root, p) {
      const t = TX();
      pagina.oud = false;
      OW.morph(root, h`<div class="misdaden">
        <header class="plekkop misdaden__kop"><h1 tabindex="-1">${t.titel}</h1></header>
        <div data-vak="kk-status"></div>
        <div class="misdaden__lijst" data-vak="kk-lijst"></div>
      </div>`.html);
      const kk = koppel(p);
      p.vak('kk-status', statusSleutel, statusHtml);
      p.vak('kk-lijst', () => [info().rang, pagina.oud], () => lijstHtml(kk));
      p.actie('kk-oud', () => { pagina.oud = !pagina.oud; OW.na(false); });

      // vanaf Start: meteen spelen (de eerste klus), of de gekozen kaart in beeld
      const keuzeId = lokaal.keuze, meteen = lokaal.meteen && !!keuzeId;
      lokaal.keuze = null;
      lokaal.meteen = false;
      if (meteen) {
        const tot = new Promise(r => setTimeout(() => r(false), 6000));
        Promise.race([laadMg(), tot]).then(() => {
          if (!root.isConnected) return;
          const k = R().misdaden.klus(keuzeId);
          if (k && doel(k, info()).kan) doe(keuzeId, 'spel');
        });
      } else if (keuzeId) {
        OW.naTekenen(() => { const el = root.querySelector(`[data-vak="kk-${CSS.escape(keuzeId)}"]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); });
      }
    }
  });
})(globalThis);
