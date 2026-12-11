/* paginas/bajes.js (M1-25, ontwerp 03 §3.6 en §4.10, 01 §7.3 en §7.4, adviezen 03-ui/09 en 10): de pagina Bajes.
 *
 * De bajes is een toestand, geen plek: zolang je vastzit heet de tab Straat "Bajes" (ui/schil.js) en gaat hij hierheen.
 * Wat je hier ziet: je celdeur met je personage, hoe lang nog (groot, per seconde), wanneer je vrij bent, waarvoor je
 * vastzit, wat borg kost (van je bank, of via een advocaat met zwart geld) en wat je intussen kunt doen. Ontsnappen,
 * werken in je cel en het verhoor komen erbij zodra hun minigame er is (M2-MG); tot dan staan alleen de keuzes die al
 * werken op de pagina.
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
    const r = String(reden || '');
    if (r.startsWith('klus:')) {
      const k = OW.regels && OW.regels.misdaden && OW.regels.misdaden.klus(r.slice(5));
      return k ? t.reden.klus(k.naam) : t.reden.anders;
    }
    return t.reden[r] || t.reden.anders;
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
      </div>`;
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

  // ---------------------------------------------------------------- de pagina
  OW.pagina('bajes', {
    pad: '/game/bajes', titel: 'Bajes',
    bouw(root, p) {
      p.ui.wasVast = !!cel();
      p.ui.getekend = false;

      p.vak(root, () => [!!TX(), cel() ? 'vast' : p.ui.wasVast ? 'vrij' : 'niet'], () => {
        const t = TX();
        if (!t) return '';
        OW.naTekenen(() => { if (OW.kopbeeld) OW.kopbeeld.teken(root); });
        const c = cel();
        if (!c) {
          const vrij = p.ui.wasVast;
          // vrij zonder herladen: op het moment dat de cel om is één keer de stand van de server ophalen (hitte −20)
          if (vrij && !p.ui.opgehaald && OW.gezocht) { p.ui.opgehaald = true; setTimeout(() => OW.gezocht.haal().catch(() => {}), 0); }
          return h`<div class="stapel stapel--ruim bajes">
            <header class="paginakop kopbeeld kopbeeld--bajes">${OW.kopbeeld ? OW.kopbeeld.doek(41) : ''}<div><h1 tabindex="-1">${t.titel}</h1></div></header>
            <section class="kaart leeg${vrij ? ' bajes__vrij-kaart' : ''}">
              <span class="leeg__ico">${ico(vrij ? 'vink' : 'tralies')}</span>
              <h2 class="leeg__titel">${vrij ? t.vrijTitel : t.nietVastTitel}</h2>
              <p>${vrij ? t.vrijTekst : t.nietVastTekst}</p>
              <a class="knop${vrij ? ' knop--hoofd' : ''}" href="/game/straat/klussen" data-nav>${vrij ? t.vrijKnop : t.nietVastKnop}</a>
            </section></div>`;
        }
        return h`<div class="stapel stapel--ruim bajes">
          <header class="paginakop kopbeeld kopbeeld--bajes">${OW.kopbeeld ? OW.kopbeeld.doek(41) : ''}<div><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header>
          <div class="kolommen">
            <div class="stapel">
              <section class="kaart bajes__cel" aria-label="${t.nogVast}">${deurHtml(t)}<div data-vak="bajes-cel"></div></section>
              <section class="kaart stapel stapel--klein bajes__borg" data-vak="bajes-borg"></section>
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

      if (OW.gezocht) OW.gezocht.haal().then(() => { if (cel()) p.ui.wasVast = true; }).catch(() => { /* de pagina toont wat T al weet */ });

      p.actie('bajes-borg', async (arg, el) => {
        const t = TX();
        const rekening = arg === 'zwart' ? 'zwart' : 'bank';
        if (el && el.getAttribute('aria-disabled') === 'true') return;
        const a = await OW.api.post('/api/justitie/borg', { rekening });
        if (a && a.betaald) OW.meld({ soort: 'info', titel: t.borgBetaald, tekst: '', ico: 'vink' });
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
