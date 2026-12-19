/* paginas/bajes.js (M1-25, ontwerp 03 §3.6 en §4.10, 01 §7.3 en §7.4, adviezen 03-ui/09 en 10): de pagina Bajes.
 *
 * De bajes is een toestand, geen plek: zolang je vastzit heet de tab Straat "Bajes" (ui/schil.js) en gaat hij hierheen.
 * Wat je hier ziet: je celdeur met je personage, hoe lang nog (groot, per seconde), wanneer je vrij bent, waarvoor je
 * vastzit, wat borg kost (van je bank, of via een advocaat met zwart geld) en wat je intussen kunt doen: ontsnappen,
 * werken in je cel (vier klusjes) en het verhoor, elk een spel van M2-MG groep 5 met een ticket van de server
 * (POST /api/justitie/{ontsnap,bajeswerk,verhoor}/start, einde, stop; server/routes/justitie.js). De pagina start het
 * spel en toont de uitslag; Overslaan of Stoppen in het spel gaat naar /stop (vaste uitkomst). Staat er bij het openen nog
 * een spel open (verversen midden in het spel), dan rondt de pagina het af als gestopt en toont de uitslag.
 *
 * Voor andere pagina's (zelfde bundel): OW.mgTicket.laad() laadt de bundel mg; OW.mgTicket.speel({start, einde, stop,
 * tekst}) speelt het spel van een ticket en geeft {u, antwoord} (einde of stop altijd naar de server, ook na een fout).
 *
 * Zonder herladen: de afteller is een [data-tot] van kern/klok.js en zet een wekker op het einde; op dat moment tekent het
 * vak opnieuw ("Je bent vrij") en halen we één keer de stand van de server op (hitte −20). Borg betalen gaat via
 * POST /api/justitie/borg; het antwoord zet T (geld, bronnen, justitie) en daarmee de schil en deze pagina.
 * De borg loopt per minuut omlaag: de prijs komt van de server en wordt per hele minuut die voorbij is opnieuw gerekend
 * met dezelfde verhouding (borg per minuut); afrekenen doet de server met zijn eigen klok.
 *
 * Teksten: teksten/bajes.js (OW.teksten.bajes). De regel over het lidmaatschap alleen via OW.aanbod.mag (ui/gezocht.js).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.bajes) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const MIN = 60 * 1000;
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'kosten' });
  const met = (f, ...a) => OW.ruw(f(...a.map(x => (x instanceof OW.Ruw ? x.html : OW.esc(x)))));

  const bron = () => (w.T && w.T.bron) || {};
  const jus = () => (w.T && w.T.justitie) || {};
  const geld = () => (w.T && w.T.tegoed) || {};
  function cel() {
    const b = bron(), j = jus();
    const tot = (b.cel && b.cel.tot) || j.cel_tot || 0;
    if (!(tot > OW.nu())) return null;
    return { tot, sinds: (b.cel && b.cel.sinds) || j.cel_sinds || null, reden: (b.cel && b.cel.reden) || null };
  }

  // in een zin: "4 minuten", "1 minuut", "1 uur 5 min"
  function minutenZin(ms) {
    const m = Math.max(1, Math.round(ms / MIN));
    if (m >= 60) return OW.tijd.duur(m * MIN);
    return m === 1 ? '1 minuut' : m + ' minuten';
  }

  function redenTekst(t, reden) {
    // de server schrijft 'klus:<id>', 'vlucht:<id>', 'auto', 'deal:<product>', 'opdracht:<contract>', 'controle'
    const r = String(reden || '');
    const soort = r.split(':')[0], id = r.slice(soort.length + 1);
    if (soort === 'klus' || soort === 'vlucht') {
      const k = id && OW.regels && OW.regels.misdaden && OW.regels.misdaden.klus(id);
      if (k) return (soort === 'vlucht' ? t.reden.vlucht : t.reden.klus)(k.naam);
      return t.reden.anders;
    }
    const x = t.reden[soort];
    return typeof x === 'string' ? x : t.reden.anders;
  }

  /*
   * Borg nu, in hele centen, voor de bank en de advocaat. Van de server: T.bron.cel.borg (antwoord van /api/justitie) of
   * T.justitie.borg (opstart, alleen bank), geldig op T.bron.nu. Per hele minuut die sindsdien voorbij is gaat er een
   * minuut af. Geeft ook de borg per minuut en het moment waarop de prijs de volgende keer zakt.
   */
  function borgNu(c) {
    const b = bron(), j = jus(), nu = OW.nu();
    const opServer = (b.cel && b.cel.borg) || (j.borg ? { bank: j.borg, zwart: null } : null);
    if (!opServer) return null;
    const t0 = b.nu || nu;
    const m0 = Math.max(1, Math.ceil((c.tot - t0) / MIN));
    const m = Math.max(1, Math.ceil((c.tot - nu) / MIN));
    const per = opServer.bank / m0;
    const perZwart = opServer.zwart == null ? null : opServer.zwart / m0;
    return {
      minuten: m, perMinuut: per,
      bank: Math.round(per * m), zwart: perZwart == null ? null : Math.round(perZwart * m),
      zakt: c.tot - (m - 1) * MIN
    };
  }

  // ---------------------------------------------------------------- stukken van de pagina
  function celHtml(t, c) {
    const straf = c.sinds ? c.tot - c.sinds : 0;
    return h`<div class="bajes__info">
        <p class="bajes__label">${t.nogVast}</p>
        <p class="bajes__teller">${OW.tot(c.tot)}</p>
        <p class="bajes__vrij">${t.vrijOm(OW.tijd.klok(c.tot))}</p>
        ${c.sinds ? h`<span class="bajes__balk" aria-hidden="true"><i ${OW.cdBalk(c.sinds, c.tot)}></i></span>` : h`<span class="bajes__balk bajes__balk--leeg" aria-hidden="true"></span>`}
        <p class="bajes__reden">${ico('boeien', 'ico ico--s')}<span>${redenTekst(t, c.reden)}${straf ? h`. ${t.straf(minutenZin(straf))}` : ''}</span></p>
      </div>`;
  }

  function borgHtml(t, c) {
    const b = borgNu(c);
    const g = geld();
    const bank = +g.bank || 0, zwart = +g.zwart || 0;
    if (!b) return h`<h2 class="kaart__titel">${t.borgTitel}</h2><p class="kleur-2">${t.borgLaden}</p>`;
    const kanBank = bank >= b.bank, kanZwart = b.zwart != null && zwart >= b.zwart;
    return h`<h2 class="kaart__titel">${t.borgTitel}</h2>
      <p class="kleur-2">${t.borgUitleg(euro(b.perMinuut))}</p>
      <div class="bajes__knoppen">
        <button type="button" class="knop knop--hoofd knop--groot bajes__knop" data-actie="bajes-borg" data-arg="bank" aria-describedby="borg-bank"${kanBank ? '' : OW.ruw(' aria-disabled="true"')}>
          <b>${t.borgBank(euro(b.bank))}</b><small>${t.borgBankSub}</small></button>
        ${kanBank ? '' : h`<p class="bajes__reden-knop" id="borg-bank">${t.borgTeWeinigBank(euro(bank, 'bezit'), euro(b.bank))}</p>`}
        ${b.zwart == null ? h`<p class="kleur-2 bajes__reden-knop">${t.borgLaden}</p>` : h`
        <button type="button" class="knop knop--groot bajes__knop" data-actie="bajes-borg" data-arg="zwart" aria-describedby="borg-zwart"${kanZwart ? '' : OW.ruw(' aria-disabled="true"')}>
          <b>${t.borgZwart(euro(b.zwart))}</b><small>${t.borgZwartSub}</small></button>
        ${kanZwart ? '' : h`<p class="bajes__reden-knop" id="borg-zwart">${t.borgTeWeinigZwart(euro(zwart, 'bezit'), euro(b.zwart))}</p>`}`}
      </div>
      ${!kanBank && b.zwart != null && !kanZwart && t.borgGeen ? h`<p class="tipvak bajes__borg-geen">${ico('info')}<span class="tipvak__tekst">${t.borgGeen}</span></p>` : ''}`;
  }

  function intussenHtml(t) {
    return h`<h2 class="sectie__kop">${t.intussenTitel}</h2>
      <ul class="lijst">${t.intussen.map(r => h`<li><a class="rij" href="${r.naar}" data-nav>
        <span class="rij__icoon">${ico(r.ico)}</span>
        <span class="rij__tekst"><span class="rij__titel">${r.titel}</span><span class="rij__sub">${r.sub}</span></span>
        ${ico('pijl-r', 'ico rij__pijl')}</a></li>`)}</ul>
      <p class="kleur-2 bajes__energie">${ico('energie', 'ico ico--s kleur-energie')}<span>${t.energieHalf}</span></p>`;
  }

  // één rustige regel: wat een lidmaatschap aan deze cel had gescheeld (alleen als OW.aanbod.mag)
  function lidRegel(c) {
    const j = jus(), L = OW.regels && OW.regels.lid && OW.regels.lid.L;
    const tier = (j.lid && j.lid.tier) || ['gratis', 'vip', 'hr'][(w.T && w.T.tier) || 0];
    if (!c || !c.sinds || !L || tier === 'hr' || !(j.lid && j.lid.L)) return null;
    if (!OW.aanbod || !OW.aanbod.mag('bajes', { sinds: j.account_sinds, arrestatie: Math.max(+j.arrestatie || 0, c.sinds) })) return null;
    const basis = (c.tot - c.sinds) / j.lid.L;
    return { tier, vip: basis * L.vip, hr: basis * L.hr };
  }
  function lidHtml(t, r) {
    const duur = ms => minutenZin(ms);
    return h`<p class="lidregel">${ico('kroon', 'ico ico--s')}<span>${r.tier === 'vip' ? t.lidVip(duur(r.hr)) : t.lidGratis(duur(r.vip), duur(r.hr))}</span>
      <a class="link" href="/game/jij/lid" data-nav>${t.lidKnop}</a>
      <button type="button" class="knop knop--klein knop--stil" data-actie="aanbod-weg" data-arg="bajes">${t.lidWeg}</button></p>`;
  }

  function deurHtml(t) {
    return h`<div class="bajes__deur" role="img" aria-label="${t.celdeur}">
      <canvas class="bajes__pop" width="1" height="1" aria-hidden="true"></canvas>
      <span class="bajes__tralies" aria-hidden="true"></span></div>`;
  }

  // ---------------------------------------------------------------- spellen met een ticket (gedeeld met andere pagina's)
  let mgLaden = null;
  function laadMg() {
    if (w.MG && typeof w.MG.speel === 'function') return Promise.resolve(true);
    const url = OW.opstart && OW.opstart.bundels && OW.opstart.bundels.mg;
    if (!url) return Promise.resolve(false);
    if (!mgLaden) {
      mgLaden = new Promise(klaar => {
        const sc = document.createElement('script');
        sc.src = url;
        sc.onload = () => klaar(true);
        sc.onerror = () => { mgLaden = null; klaar(false); };
        document.head.append(sc);
      });
    }
    return mgLaden;
  }
  // een verzoek dat altijd een antwoord geeft: een 422 met uitslag telt als gewoon antwoord, anders {fout, code}
  async function vang(fn) {
    try { return await fn(); } catch (e) {
      const lijf = e && e.lijf;
      if (lijf && OW.tegoed) OW.tegoed.neem(lijf);
      if (lijf && lijf.uitslag) return lijf;
      return { fout: (e && e.fout) || null, code: (e && e.code) || null, status: e && e.status };
    }
  }
  /*
   * Het spel van een ticket spelen. o = { start (antwoord van de server met spel, zaad, ticket, tabel, mg), einde(u) → Promise,
   * stop(keuze) → Promise, tekst(antwoord) → tekst of {tekst, buit, gelukt} voor het eindscherm, opties (extra voor MG.speel) }.
   * Overslaan of Stoppen in het spel, of een fout in het spel: stop('overslaan' | 'opgeven'). Geeft { u, antwoord }.
   */
  async function speelTicket(o) {
    const start = o.start;
    let antwoord = null, u = null;
    try {
      u = await w.MG.speel(start.spel, Object.assign({}, start.mg || {}, { zaad: start.zaad, ticket: start.ticket, mg: start.tabel || start.spel },
        o.opties || {}, {
          naAfloop: async uit => {
            antwoord = await vang(() => o.einde(uit));
            return o.tekst(antwoord);
          }
        }));
    } catch (e) {
      if (OW.fout) OW.fout(e, 'spel ' + start.spel);
      u = { ok: false, overslaan: false };
    }
    if (!u || !u.ok || !antwoord) antwoord = await vang(() => o.stop(u && u.overslaan ? 'overslaan' : 'opgeven'));
    return { u, antwoord };
  }
  // Terwijl een spel open is, is de pagina erachter inert: Tab blijft in het spel en springt niet naar body, de zijbalk of
  // de klussenlijst (speeltest desktop punt 16). Live-gebieden (meldingen, voorlezen) blijven hoorbaar.
  async function binnen(fn) {
    const uit = [...document.body.children].filter(e => !e.inert && !e.matches('.mg-overlay, script, [aria-live], .meldingen, .vh'));
    uit.forEach(e => { e.inert = true; });
    // Tab loopt rond binnen het spel (anders gaat de focus na de laatste knop naar body)
    const weg = OW.toets ? OW.toets(e => {
      if (e.code !== 'Tab') return;
      const doos = document.querySelector('.mg-overlay');
      if (!doos) return;
      const lijst = [...doos.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter(x => !x.disabled && x.getClientRects().length);
      if (!lijst.length) return;
      const eerste = lijst[0], laatste = lijst[lijst.length - 1], nu = document.activeElement;
      if (e.shiftKey && (nu === eerste || !doos.contains(nu))) { e.preventDefault(); laatste.focus(); }
      else if (!e.shiftKey && (nu === laatste || !doos.contains(nu))) { e.preventDefault(); eerste.focus(); }
    }) : null;
    try { return await fn(); } finally { uit.forEach(e => { e.inert = false; }); if (weg) weg(); }
  }
  OW.mgTicket = { laad: laadMg, speel: o => binnen(() => speelTicket(o)), vang, binnen };

  // ---------------------------------------------------------------- ontsnappen, werken en verhoor
  const sp = { stand: null, uitslag: null, n: 0, bezig: false, gehaald: false };
  function neemStand(a) {
    if (a && a.spelStand) sp.stand = a.spelStand;
    OW.na(false);
    return a;
  }
  async function haalSpel() {
    const a = await vang(() => OW.api.get('/api/justitie'));
    neemStand(a);
    if (a && a.afgerond) toon({ uitslag: a.afgerond }, true);
    // nog een spel open en hier draait niets (verversen midden in het spel): afronden als gestopt
    const open = sp.stand && sp.stand.open;
    if (open && !sp.bezig && !(w.MG && w.MG.bezig)) {
      const b = await vang(() => OW.api.post(`/api/justitie/${open.soort}/stop`, { ticket: open.ticket, keuze: 'opgeven' }));
      neemStand(b);
      if (b && b.uitslag) toon(b, true);
    }
  }
  function toon(a, onderbroken) {
    // elke 422 met uitslag (te snel, te laat, opname klopt niet) zegt waarom
    sp.uitslag = Object.assign({ onderbroken: !!onderbroken }, a.uitslag, { fout: a.fout || null });
    sp.n++;
    OW.na(false);
    OW.naTekenen(() => { const k = document.querySelector('.bajes-uitslag .uitslag__kop'); if (k) k.focus({ preventScroll: false }); });
  }
  function kopSleutel(u) {
    if (u.alVrij) return 'alVrij';
    if (u.soort === 'bajeswerk') return u.gelukt ? 'werkGoed' : 'werkMis';
    return u.soort + (u.gelukt ? 'Gelukt' : 'Mis');
  }
  const restZin = u => minutenZin(Math.max(0, (u.cel && u.cel.na ? u.cel.na : 0) - OW.nu()));
  function kortTekst(a) {
    const t = TX().spel;
    if (!a || !a.uitslag) return { tekst: (a && a.fout) || t.geenSpel };
    const u = a.uitslag, k = kopSleutel(u);
    const zin = k === 'werkGoed' ? t.kort.werkGoed(euro(u.loon, 'bezit')) : t.kort[k] || t.uitslagKop[k];
    return { tekst: (a.fout ? a.fout + ' ' : '') + zin, buit: u.loon || 0, gelukt: !!u.gelukt };
  }
  function uitslagHtml() {
    const t = TX().spel, u = sp.uitslag;
    if (!u) return '';
    const k = kopSleutel(u);
    const regels = [];
    if (u.onderbroken && u.telt !== 'weggelopen') regels.push(t.onderbroken);
    if (u.fout) regels.push(u.fout);
    else if (t.telt[u.telt]) regels.push(t.telt[u.telt]);
    if (k === 'ontsnapGelukt') regels.push(t.ontsnapGelukt);
    else if (k === 'ontsnapMis') regels.push(t.ontsnapMis(restZin(u)));
    else if (k === 'verhoorGelukt') regels.push(t.verhoorGelukt);
    else if (k === 'verhoorMis') regels.push(t.verhoorMis(restZin(u)));
    else if (k === 'werkGoed') regels.push(t.werkGoed(euro(u.loon, 'bezit')));
    else if (k === 'werkMis') regels.push(t.werkMis);
    if (u.kans != null) regels.push(t.kans(Math.round(u.kans)));
    if (u.telt === 'gespeeld' && u.s != null) regels.push(t.score(Math.round(u.s * 100)));
    const goed = u.gelukt && !u.alVrij;
    return h`<section class="kaart uitslag uitslag--${goed ? 'goed' : 'mis'} bajes-uitslag" data-k="u${sp.n}" aria-live="polite">
      <h2 class="uitslag__kop" tabindex="-1">${t.uitslagKop[k]}</h2>
      <ul class="uitslag__regels" role="list">${regels.map(z => h`<li>${z}</li>`)}</ul>
      <div class="knoppen"><button type="button" class="knop" data-actie="bajes-uitslag-weg">${t.sluiten}</button></div></section>`;
  }
  function spelSleutel() {
    const s = sp.stand;
    const g = !!TX() && !!TX().spel;
    if (!s) return ['laden', g];
    return [g, sp.bezig, s.ontsnap.gedaan, s.verhoor.gedaan, s.ontsnap.kans, s.verhoor.kans, s.bajeswerk.tot || 0,
      (s.bajeswerk.tot || 0) > OW.nu(), s.bajeswerk.loon, !!s.open];
  }
  function spelHtml() {
    const t = TX() && TX().spel, s = sp.stand;
    if (!t || !s) return '';
    const wachtTot = (s.bajeswerk.tot || 0) > OW.nu() ? s.bajeswerk.tot : 0;
    if (wachtTot) OW.wekker(wachtTot);
    const uit = sp.bezig ? OW.ruw(' aria-disabled="true"') : '';
    const rij = (soort, titel, sub, gevolg, knop, gedaan) => h`<div class="stapel stapel--klein bajes__spel" data-spel="${soort}">
      <h3 class="kaart__titel">${titel}</h3><p class="kleur-2">${sub}</p><p class="kleur-2">${gevolg}</p>
      <button type="button" class="knop${soort === 'ontsnap' ? ' knop--hoofd' : ''}" data-actie="bajes-spel" data-arg="${soort}"${gedaan ? OW.ruw(` aria-disabled="true" aria-describedby="bajes-${soort}-r"`) : uit}>${ico(soort === 'ontsnap' ? 'sleutel' : 'info')}${knop}</button>
      ${gedaan ? h`<p class="bajes__reden-knop" id="bajes-${soort}-r">${t.alGedaan}</p>` : ''}</div>`;
    return h`<h2 class="kaart__titel">${t.titel}</h2><p class="kleur-2">${t.zin}</p>
      ${rij('ontsnap', t.ontsnapTitel, t.ontsnapSub(Math.round(s.ontsnap.kans), Math.round(s.ontsnap.kansMax)), t.ontsnapGevolg, t.ontsnapKnop, s.ontsnap.gedaan)}
      <div class="stapel stapel--klein bajes__spel" data-spel="bajeswerk">
        <h3 class="kaart__titel">${t.werkTitel}</h3><p class="kleur-2">${t.werkSub(euro(s.bajeswerk.loon, 'bezit'))}</p>
        <div class="knoppen">${s.bajeswerk.varianten.map(v => h`<button type="button" class="knop" data-actie="bajes-spel" data-arg="${'bajeswerk:' + v}"${wachtTot ? OW.ruw(' aria-disabled="true" aria-describedby="bajes-werk-r"') : uit}>${t.varianten[v] || v}</button>`)}</div>
        ${wachtTot ? h`<p class="bajes__reden-knop" id="bajes-werk-r">${t.werkWacht} ${OW.tot(wachtTot)}</p>` : ''}
      </div>
      ${rij('verhoor', t.verhoorTitel, t.verhoorSub(Math.round(s.verhoor.kans), Math.round(s.verhoor.kansMax)), t.verhoorGevolg, t.verhoorKnop, s.verhoor.gedaan)}`;
  }

  async function speelBajes(arg, el) {
    const t = TX().spel;
    if (sp.bezig || (el && el.getAttribute('aria-disabled') === 'true')) return;
    const [soort, variant] = String(arg).split(':');
    if (!['ontsnap', 'verhoor', 'bajeswerk'].includes(soort)) return;
    sp.bezig = true;
    OW.na(false);
    try {
      if (!(await laadMg())) { OW.meld({ soort: 'fout', titel: t.geenSpel }); return; }
      let start;
      try { start = await OW.api.post(`/api/justitie/${soort}/start`, variant ? { variant } : {}); } catch (e) {
        const lijf = e && e.lijf;
        neemStand(lijf);
        if (lijf && lijf.afgerond) toon({ uitslag: lijf.afgerond }, true);
        if (e && e.fout) OW.meld({ soort: 'fout', titel: e.fout });
        return;
      }
      neemStand(start);
      sp.uitslag = null;
      const { antwoord } = await speelTicket({
        start,
        einde: u => OW.api.post(`/api/justitie/${soort}/einde`, { ticket: start.ticket, s: u.s, duur_ms: u.duur_ms, treffers: u.treffers,
          missers: u.missers, fouten: u.fouten, precies: u.precies, invoer: u.voorServer ? u.voorServer.invoer : null,
          drukken: u.voorServer ? u.voorServer.drukken : null, kalibratie: u.voorServer ? u.voorServer.kalibratie : null }),
        stop: keuze => OW.api.post(`/api/justitie/${soort}/stop`, { ticket: start.ticket, keuze }),
        tekst: kortTekst
      });
      neemStand(antwoord);
      if (antwoord && antwoord.uitslag) toon(antwoord, false);
      else if (antwoord && antwoord.fout) OW.meld({ soort: 'fout', titel: antwoord.fout });
    } finally {
      sp.bezig = false;
      OW.na(false);
      if (!sp.uitslag) haalSpel().catch(() => {});
    }
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('bajes', {
    pad: '/game/bajes', titel: 'Bajes',
    bouw(root, p) {
      p.ui.wasVast = !!cel();
      if (!sp.bezig) sp.uitslag = null;
      p.ui.getekend = false;

      p.vak(root, () => [!!TX(), cel() ? 'vast' : p.ui.wasVast || sp.uitslag ? 'vrij' : 'niet', cel() ? 0 : sp.n], () => {
        const t = TX();
        if (!t) return '';
        OW.naTekenen(() => { if (OW.kopbeeld) OW.kopbeeld.teken(root); });
        const c = cel();
        if (!c) {
          const vrij = p.ui.wasVast || !!sp.uitslag;
          // vrij zonder herladen: op het moment dat de cel om is één keer de stand van de server ophalen (hitte −20)
          if (vrij && !p.ui.opgehaald && OW.gezocht) { p.ui.opgehaald = true; setTimeout(() => OW.gezocht.haal().catch(() => {}), 0); }
          return h`<div class="stapel stapel--ruim bajes">
            <header class="paginakop kopbeeld kopbeeld--bajes">${OW.kopbeeld ? OW.kopbeeld.doek(41) : ''}<div><h1 tabindex="-1">${t.titel}</h1></div></header>
            ${sp.uitslag && TX().spel ? uitslagHtml() : ''}
            <section class="kaart leeg${vrij ? ' bajes__vrij-kaart' : ''}">
              <span class="leeg__ico">${ico(vrij ? 'vink' : 'tralies')}</span>
              <h2 class="leeg__titel">${vrij ? t.vrijTitel : t.nietVastTitel}</h2>
              <p>${vrij ? (sp.uitslag && sp.uitslag.gelukt && sp.uitslag.soort === 'ontsnap' ? t.spel.ontsnapGelukt : t.vrijTekst) : t.nietVastTekst}</p>
              <a class="knop${vrij ? ' knop--hoofd' : ''}" href="/game/straat/klussen" data-nav>${vrij ? t.vrijKnop : t.nietVastKnop}</a>
            </section></div>`;
        }
        return h`<div class="stapel stapel--ruim bajes">
          <header class="paginakop kopbeeld kopbeeld--bajes">${OW.kopbeeld ? OW.kopbeeld.doek(41) : ''}<div><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header>
          <div class="kolommen">
            <div class="stapel">
              <section class="kaart bajes__cel" aria-label="${t.nogVast}">${deurHtml(t)}<div data-vak="bajes-cel"></div></section>
              <div data-vak="bajes-uitslag"></div>
              <section class="kaart stapel stapel--klein bajes__borg" data-vak="bajes-borg"></section>
              <section class="kaart stapel bajes__spellen" data-vak="bajes-spel"></section>
              <div data-vak="bajes-lid"></div>
            </div>
            <section class="stapel stapel--klein bajes__intussen" data-vak="bajes-intussen"></section>
          </div></div>`;
      });

      p.vak('bajes-cel', () => { const c = cel(); return c ? [c.tot, c.sinds || 0, c.reden || '', !!TX()] : 0; }, () => {
        const t = TX(), c = cel();
        if (!t || !c) return '';
        // het personage achter de deur: één keer tekenen na dit frame (een canvas tekent niet opnieuw bij elke ronde)
        OW.naTekenen(() => tekenPop(root));
        return celHtml(t, c);
      });
      p.vak('bajes-borg', () => {
        const c = cel();
        if (!c) return 0;
        const b = borgNu(c);
        if (b) OW.wekker(b.zakt);
        const g = geld();
        return [b ? b.bank : -1, b && b.zwart != null ? b.zwart : -1, +g.bank || 0, +g.zwart || 0, !!TX()];
      }, () => { const t = TX(), c = cel(); return t && c ? borgHtml(t, c) : ''; });
      p.vak('bajes-lid', () => { const c = cel(); const r = lidRegel(c); return r ? [r.tier, Math.round(r.vip / 1000), Math.round(r.hr / 1000), !!TX()] : 0; }, () => {
        const t = TX(), r = lidRegel(cel());
        return t && r ? lidHtml(t, r) : '';
      });
      p.vak('bajes-intussen', () => !!TX(), () => { const t = TX(); return t ? intussenHtml(t) : ''; });

      p.vak('bajes-uitslag', () => [sp.n, !!sp.uitslag, !!TX()], () => (TX() && TX().spel ? uitslagHtml() : ''));
      p.vak('bajes-spel', spelSleutel, spelHtml);
      p.actie('bajes-spel', (arg, el) => speelBajes(arg, el));
      p.actie('bajes-uitslag-weg', () => { sp.uitslag = null; sp.n++; OW.na(false); });
      if (!sp.bezig) haalSpel().catch(() => {});

      if (OW.gezocht) OW.gezocht.haal().then(() => { if (cel()) p.ui.wasVast = true; }).catch(() => { /* de pagina toont wat T al weet */ });

      p.actie('bajes-borg', async (arg, el) => {
        const t = TX();
        const rekening = arg === 'zwart' ? 'zwart' : 'bank';
        if (el && el.getAttribute('aria-disabled') === 'true') return;
        const a = await OW.api.post('/api/justitie/borg', { rekening });
        if (a && a.betaald) OW.meld({ soort: 'info', titel: rekening === 'zwart' ? t.advocaatBetaald : t.borgBetaald, tekst: '', ico: 'vink' });
      });
    }
  });

  function tekenPop(root) {
    const doek = root.querySelector('.bajes__pop');
    if (!doek || doek.__getekend) return;
    doek.__getekend = true;
    if (OW.schil && OW.schil.tekenPersoon) OW.schil.tekenPersoon(doek, { beeld: 'heel', maat: 150 });
  }
})(globalThis);
