/* paginas/geld-beurs.js (M2-15, ontwerp 03 §4.4, 01 §9.4 tot §9.6): de pagina Geld › Beurs op /game/geld/beurs.
 *
 * Bovenaan het sfeerbeeld (haven met het koersbord, canvas; het bord toont de echte koersen van nu). Dan je beleggingen
 * (waarde, winst of verlies, plafond van je rang), het filter Alles · Mijn · Aandelen · Crypto en de lijst met per rij
 * code, naam, vonklijntje van een dag, koers en dag%. Memecoins staan in een eigen blok met het woord gokken. Nieuws en
 * geruchten onderaan. Detail: een blad op de telefoon, een kolom naast de lijst op de computer, met koers, periode,
 * grafiek (ui/grafiek.js), kans op verlies, jouw positie, nieuws over dit product en Kopen en Verkopen.
 *
 * De server beslist (server/routes/markt.js). Elke minuut is er een nieuwe koers: vlak na die tik haalt de pagina het
 * overzicht opnieuw (voor iedereen gelijk, de server rekent het één keer per tik) en zet het nieuwe punt achter de
 * grafiek en de vonklijntjes; alleen wat verandert tekent opnieuw. Kopen en verkopen gaat met het bedragblad: het blad
 * gaat meteen dicht, je positie en je bank staan voorlopig al goed, en het antwoord van de server vervangt dat. Is de
 * koers intussen meer dan 2% anders, dan vraagt de pagina of het toch moet tegen de nieuwe koers.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.beurs) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'bezit' });
  const euroHtml = (c, o) => OW.ruw(OW.geld.html(c, Object.assign({ soort: 'bezit' }, o)));
  const regels = n => (OW.regels && OW.regels[n]) || null;
  const rang = () => +((w.T && w.T.tegoed && w.T.tegoed.rang) || 0);
  const rangNaam = r => { const R = regels('rangen'); return R && R.RANGEN[r] ? R.RANGEN[r].naam : 'rang ' + r; };
  const xpNodig = r => { const R = regels('rangen'); return R && R.RANGEN[r] ? Math.max(0, R.RANGEN[r].xp - (+((w.T && w.T.tegoed && w.T.tegoed.xp) || 0))) : 0; };
  const I = () => { const E = regels('eenheden'); return E ? Math.round(E.I(rang()) * 100) : 1e6; };
  const TIERS = ['gratis', 'vip', 'hr'];
  const MIN = 6e4, UUR = 36e5, DAG = 864e5;
  const PERIODES = [{ ms: UUR, res: '1m' }, { ms: DAG, res: '1m' }, { ms: 7 * DAG, res: '15m' }, { ms: 30 * DAG, res: '15m' }];
  const NB = ' ', MINT = '−';
  const punten = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // ---------------------------------------------------------------- getallen op het scherm
  // koers in euro's: twee decimalen, onder € 1 vier ("€ 0,0123"); de notatie staat in kern/geld.js
  const koers = p => OW.geld.koers(p);
  // aantal stukken uit '12.34560000': hoe groter, hoe minder decimalen
  function stuks(x) {
    const n = +x || 0;
    const d = n >= 100 ? 0 : n >= 1 ? 2 : 4;
    const m = Math.pow(10, d);
    const r = Math.round(n * m);
    let s = punten(Math.floor(r / m));
    if (d && r % m) s += ',' + String(r % m).padStart(d, '0').replace(/0+$/, '');
    return s;
  }
  const procent = (x, d) => OW.geld.procent(x, { teken: true, decimalen: d == null ? 1 : d });
  const richting = x => (x > 0 ? 'op' : x < 0 ? 'neer' : 'gelijk');
  const pijl = x => ico(x > 0 ? 'pijl-op' : x < 0 ? 'pijl-neer' : 'min', 'ico ico--s');
  // memecoins heten MEME13 bij de server; op het scherm de eerste letters van hun naam
  const code = f => (f.soort === 'memecoin' ? f.naam.replace(/munt$/i, '').slice(0, 4).toUpperCase() : f.id);
  const isCrypto = f => f.soort === 'munt' || f.soort === 'memecoin';
  const DATUM = (() => { try { return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', timeZone: 'Europe/Amsterdam' }); } catch (e) { return null; } })();
  const tijd = (t, lang) => (lang && DATUM ? DATUM.format(t).replace('.', '') + ' ' : '') + OW.tijd.klok(t);
  function sinds(t) {
    const ms = OW.nu() - t;
    if (ms < UUR) return Math.max(1, Math.round(ms / MIN)) + ' min';
    if (ms < DAG) return Math.round(ms / UUR) + ' uur';
    return Math.round(ms / DAG) + (Math.round(ms / DAG) === 1 ? ' dag' : ' dagen');
  }

  // ================================================================ gegevens
  const gd = {
    markt: null, mijn: null, fout: null, bezig: null,
    vonk: new Map(),            // id → [[t, p], …] van de laatste 24 uur
    reeks: new Map(),           // id|periode → punten
    voorlopig: new Map(), volg: 0,
    tikTimer: 0
  };

  // een memecoin die van de beurs is, staat er alleen nog voor wie hem heeft (verkopen kan dan nog)
  const fondsen = () => (gd.markt ? gd.markt.fondsen.filter(f => f.handel && (!f.gesloten || f.soort !== 'memecoin' || heeft(f.id))) : []);
  const heeft = id => !!(gd.mijn && gd.mijn.posities.some(x => x.fonds === id));
  const fonds = id => fondsen().find(f => f.id === id) || null;
  // nog geen enkele koers (een nieuwe database): de beurs is dicht, de pagina zegt dat één keer
  const dicht = () => !!gd.markt && !fondsen().length;

  function posities() {
    let p = gd.mijn ? gd.mijn.posities.slice() : [];
    for (const v of gd.voorlopig.values()) p = v.patch(p);
    // waarde met de koers van nu, zodat elke tik meteen klopt
    return p.map(x => {
      const f = fonds(x.fonds);
      if (!f || x.voorlopig) return x;
      const waarde = Math.floor((+x.aantal) * f.prijs * 100);
      return Object.assign({}, x, { prijs: f.prijs, waarde, winst: waarde - x.kostprijs });
    });
  }
  const positie = id => posities().find(x => x.fonds === id) || null;
  function bank() {
    let b = +((w.T && w.T.tegoed && w.T.tegoed.bank) || 0);
    for (const v of gd.voorlopig.values()) b += v.bank || 0;
    return b;
  }

  function haalMarkt() {
    if (!gd.bezig) {
      gd.bezig = OW.api.get('/api/markt').then(a => {
        const oud = gd.markt;
        gd.markt = a; gd.fout = null;
        if (oud) volgTik(oud, a);
        planTik();
        OW.na(false);
        return a;
      }, e => { gd.fout = e; OW.na(false); planTik(); throw e; }).finally(() => { gd.bezig = null; });
    }
    return gd.bezig;
  }
  function haalMijn() {
    return OW.api.get('/api/markt/mijn').then(a => { gd.mijn = a; OW.na(false); return a; }, () => {});
  }

  // vonklijntjes: kwartierkoersen van de laatste dag; is de markt net begonnen, dan de minuten
  async function haalVonk(id) {
    try {
      let a = await OW.api.get(`/api/markt/${encodeURIComponent(id)}?res=15m`, { opnieuw: false });
      let p = (a && a.punten) || [];
      if (p.length < 4) { a = await OW.api.get(`/api/markt/${encodeURIComponent(id)}?res=1m`, { opnieuw: false }); p = (a && a.punten) || []; }
      const van = OW.nu() - DAG;
      const f = fonds(id);
      const lijst = p.filter(x => x[0] >= van);
      if (f && (!lijst.length || lijst[lijst.length - 1][1] !== f.prijs)) lijst.push([Math.max(OW.nu() - 1000, lijst.length ? lijst[lijst.length - 1][0] + 1 : 0), f.prijs]);
      gd.vonk.set(id, { punten: lijst, eerste: p.length ? p[0][0] : null });
      OW.na(false);
    } catch (e) { /* zonder vonk is de rij er gewoon */ }
  }

  async function haalReeks(id, i) {
    const P = PERIODES[i];
    const sleutel = id + '|' + i;
    const a = await OW.api.get(`/api/markt/${encodeURIComponent(id)}?res=${P.res}`);
    let p = ((a && a.punten) || []).filter(x => x[0] >= OW.nu() - P.ms);
    // op 7 en 30 dagen: het laatste kwartier aanvullen met de koers van nu
    const f = fonds(id);
    if (f && (!p.length || p[p.length - 1][1] !== f.prijs)) p = p.concat([[OW.nu(), f.prijs]]);
    gd.reeks.set(sleutel, p);
    return p;
  }

  // detail en grafiek van een pagina die weg is (de router kent alleen vakken en acties als opruimer)
  const opruimers = new Set();
  function ruimOp() { for (const f of opruimers) { try { f(); } catch (e) { /* al weg */ } } opruimers.clear(); }

  // ---------------------------------------------------------------- de tik: vlak na de volgende koers opnieuw ophalen
  function planTik() {
    clearTimeout(gd.tikTimer);
    if (!OW.router.huidig || OW.router.huidig.id !== 'geld-beurs') { ruimOp(); return; }
    const m = gd.markt;
    const nu = OW.nu();
    let wacht = 20000;
    if (m && m.volgende_tik && m.volgende_tik > nu) wacht = m.volgende_tik - nu + 900 + Math.random() * 600;
    gd.tikTimer = setTimeout(() => {
      if (!OW.router.huidig || OW.router.huidig.id !== 'geld-beurs' || document.hidden) { if (!document.hidden) planTik(); return; }
      haalMarkt().catch(() => {});
    }, wacht);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && OW.router.huidig && OW.router.huidig.id === 'geld-beurs') haalMarkt().catch(() => {});
  });

  // een nieuw overzicht: het nieuwe punt achter de vonk en de open grafiek
  function volgTik(oud, nieuw) {
    const t = nieuw.volgende_tik ? nieuw.volgende_tik - MIN : nieuw.nu;
    for (const f of nieuw.fondsen) {
      const o = oud.fondsen.find(x => x.id === f.id);
      if (o && o.prijs === f.prijs) continue;
      const v = gd.vonk.get(f.id);
      if (v) {
        v.punten.push([t, f.prijs]);
        while (v.punten.length > 2 && v.punten[0][0] < t - DAG) v.punten.shift();
      }
      for (const [k, p] of gd.reeks) {
        if (!k.startsWith(f.id + '|')) continue;
        if (!p.length || t > p[p.length - 1][0]) p.push([t, f.prijs]);
        else p[p.length - 1] = [p[p.length - 1][0], f.prijs];
      }
      for (const d of detailOpen) if (d.id === f.id) d.tik([t, f.prijs]);
    }
    if (nieuw.volgende_tik !== oud.volgende_tik) haalMijnStil();
  }
  let mijnLaatst = 0;
  function haalMijnStil() { if (OW.nu() - mijnLaatst > 5 * MIN) { mijnLaatst = OW.nu(); haalMijn(); } }

  // ================================================================ handelen
  async function handel(lijf, meta) {
    const t = TX();
    const k = ++gd.volg;
    gd.voorlopig.set(k, meta.voorlopig);
    OW.na(false);
    try {
      const a = await OW.api.post('/api/markt/handel', lijf);
      gd.voorlopig.delete(k);
      if (a && a.posities) gd.mijn = Object.assign({ plafond: null }, gd.mijn, { posities: a.posities, belegd: a.posities.reduce((s, x) => s + x.waarde, 0) });
      const hd = a && a.handel;
      if (hd) {
        const f = fonds(hd.fonds);
        OW.meld({ soort: 'info', titel: hd.kant === 'koop' ? t.meld.gekocht(stuks(hd.aantal), f ? f.naam : hd.fonds, euro(hd.bedrag, 'kosten')) : t.meld.verkocht(stuks(hd.aantal), f ? f.naam : hd.fonds, euro(hd.bedrag)), ico: 'beleggen' });
      }
      OW.na(false);
      haalMijn();
      // je belegde geld telt mee in de ene telling van HUD, Start en Bank (T.wit komt met GET /api/bank)
      if (OW.bank) OW.bank.haal().catch(() => {});
      return a;
    } catch (e) {
      gd.voorlopig.delete(k);
      OW.na(false);
      if (e && e.code === 'koers_veranderd' && e.lijf && e.lijf.prijs) {
        const b = t.blad;
        const nieuw = e.lijf.prijs;
        OW.venster({
          vorm: 'midden', titel: b.koersAnders, uitleg: b.koersAndersTekst(koers(nieuw), b.toch[lijf.kant]), veilig: 1,
          knoppen: [
            { tekst: lijf.kant === 'koop' ? b.koopKnop(euro(lijf.bedrag || 0)) : t.verkopen, soort: 'hoofd', doe: () => { OW.bedragblad.schild(); handel(Object.assign({}, lijf, { prijs_gezien: nieuw, opdracht: undefined }), meta); } },
            { tekst: OW.teksten.bank ? OW.teksten.bank.bedrag.annuleren : 'Annuleren', soort: 'stil' }
          ]
        });
        haalMarkt().catch(() => {});
        return null;
      }
      if (!(e && e.code === 'ander_apparaat')) {
        OW.meld({ soort: 'fout', titel: (e && e.name === 'ApiFout' && e.status < 500 && e.fout) || 'Dat lukte niet. Probeer het nog eens.', ico: 'let-op' });
      }
      if (!(e && e.name === 'ApiFout')) OW.fout(e, 'beurs handel');
      return null;
    }
  }

  function koopMax(f) {
    const pl = (gd.mijn && gd.mijn.plafond) || null;
    const pos = posities();
    const hier = (positie(f.id) || { waarde: 0 }).waarde;
    const totaal = pos.reduce((s, x) => s + x.waarde, 0);
    const b = bank();
    const lijst = [{ c: b, w: 'waaromBank' }];
    if (pl) {
      if (f.soort === 'memecoin') lijst.push({ c: pl.meme - hier, w: 'waaromMeme' });
      else lijst.push({ c: pl.product - hier, w: 'waaromProduct' });
      lijst.push({ c: pl.totaal - totaal, w: 'waaromTotaal' });
    }
    lijst.sort((a, b2) => a.c - b2.c);
    return { c: Math.max(0, Math.floor(lijst[0].c / 100) * 100 === 0 ? Math.max(0, lijst[0].c) : lijst[0].c), w: lijst[0].w };
  }

  function koop(id, el) {
    const t = TX(), b = t.blad;
    const f = fonds(id);
    if (!f) return;
    const prijs = f.prijs;
    OW.bedragblad({
      titel: b.koopTitel(f.naam), uitleg: b.koopUitleg(koers(prijs)), opener: el,
      max: () => koopMax(f).c,
      maxTekst: max => b.koopMax(euro(max), b[koopMax(f).w]),
      knop: c => b.koopKnop(euro(c, 'kosten')),
      uitkomst: c => {
        const midden = c / (1 + f.kosten);
        return b.koopUit(stuks(midden / 100 / prijs) + ' ' + (stuks(midden / 100 / prijs) === '1' ? 'stuk' : 'stuks'), euro(c - midden, 'kosten'));
      },
      bevestig: c => {
        if (f.soort === 'memecoin') return { vraag: b.memeVraag, tekst: b.memeTekst(euro(c, 'kosten')), knop: b.koopKnop(euro(c, 'kosten')), gevaar: true };
        const bk = bank();
        if (c >= 0.5 * bk && c >= 0.5 * I()) return { vraag: b.groteVraag(f.naam), tekst: b.groteTekst(euro(c, 'kosten'), OW.geld.procent(c / bk, { decimalen: 0 })), knop: b.koopKnop(euro(c, 'kosten')) };
        return null;
      },
      doe: c => handel({ fonds: f.id, kant: 'koop', bedrag: c, prijs_gezien: prijs }, {
        voorlopig: {
          bank: -c,
          patch: p => {
            const aantal = c / (1 + f.kosten) / 100 / prijs;
            const al = p.find(x => x.fonds === f.id);
            if (al) return p.map(x => (x === al ? Object.assign({}, x, { aantal: String(+x.aantal + aantal), kostprijs: x.kostprijs + c, waarde: x.waarde + Math.floor(c / (1 + f.kosten)), bezig: true }) : x));
            return p.concat([{ fonds: f.id, naam: f.naam, soort: f.soort, aantal: String(aantal), kostprijs: c, prijs, waarde: Math.floor(c / (1 + f.kosten)), winst: 0, bezig: true, voorlopig: true }]);
          }
        }
      })
    });
  }

  function verkoop(id, el) {
    const t = TX(), b = t.blad;
    const f = fonds(id);
    const p0 = positie(id);
    if (!f || !p0) return;
    const prijs = f.prijs;
    const max = () => { const p = positie(id); return p ? Math.floor((+p.aantal) * prijs * (1 - f.kosten) * 100) : 0; };
    OW.bedragblad({
      titel: b.verkoopTitel(f.naam), uitleg: b.verkoopUitleg(koers(prijs)), opener: el,
      max,
      knop: c => b.verkoopKnop(euro(c)),
      uitkomst: (c, alles) => {
        const p = positie(id);
        const deel = alles ? 1 : Math.min(1, c / Math.max(1, max()));
        const st = alles ? +p.aantal : c / (1 - f.kosten) / 100 / prijs;
        const kosten = Math.round(c / (1 - f.kosten) - c);
        const winst = c - Math.round(p.kostprijs * deel);
        return OW.h`${b.verkoopUit(stuks(st) + ' ' + (stuks(st) === '1' ? 'stuk' : 'stuks'), euro(kosten, 'kosten'))} <span class="${winst >= 0 ? 'kleur-geld' : 'kleur-gezocht'}">${winst >= 0 ? b.verkoopWinst(OW.geld.tekst(winst, { teken: true })) : b.verkoopVerlies(OW.geld.tekst(winst, {}))}</span>`;
      },
      doe: (c, alles) => {
        // eenmaal uitrekenen: de patch zelf mag max() niet vragen (max → positie → posities → deze patch)
        const heel = alles || c >= max();
        const deel = heel ? 0 : 1 - c / Math.max(1, max());
        handel(heel ? { fonds: f.id, kant: 'verkoop', alles: true, prijs_gezien: prijs } : { fonds: f.id, kant: 'verkoop', bedrag: c, prijs_gezien: prijs }, {
          voorlopig: {
            bank: c,
            patch: p => p.flatMap(x => {
              if (x.fonds !== f.id) return [x];
              if (heel) return [];
              return [Object.assign({}, x, { aantal: String(+x.aantal * deel), kostprijs: Math.round(x.kostprijs * deel), waarde: Math.round(x.waarde * deel), bezig: true })];
            })
          }
        });
      }
    });
  }

  // ================================================================ detail (kolom op de computer, blad op de telefoon)
  const detailOpen = new Set();

  function maakDetail(doos, id, opties) {
    const t = TX();
    const f0 = fonds(id);
    if (!f0 || !t) return () => {};
    const st = { id, periode: 1, weg: [] };
    const maxPeriode = { gratis: 1, vip: 2, hr: 3 }[TIERS[(w.T && w.T.tier) || 0] || 'gratis'];
    OW.morph(doos, h`<div class="beurs-detail" data-detail="${id}">
      <div class="beurs-detail__kop">
        <span class="fonds-code fonds-code--groot fonds-code--${f0.soort}" aria-hidden="true">${code(f0)}</span>
        <div class="krimp">${opties.kop ? h`<h2 class="beurs-detail__naam">${f0.naam}</h2>` : ''}<p class="kleur-2 klein">${t.soort[f0.soort] || ''}${f0.sector && f0.soort === 'aandeel' ? ' · ' + f0.sector : ''}</p></div>
      </div>
      <div class="beurs-detail__koers" data-d="koers"></div>
      <div class="schakel beurs-detail__periode" role="group" aria-label="${t.periodeLabel}">${t.periode.map((p, i) => h`<button type="button" data-periode="${i}" aria-pressed="${String(i === st.periode)}"${i > maxPeriode ? OW.ruw(' aria-disabled="true"') : ''}>${p}${i > maxPeriode ? ico('slot', 'ico ico--s') : ''}</button>`)}</div>
      <p class="kleur-2 klein beurs-detail__slot" data-d="slot" hidden></p>
      <div class="beurs-detail__grafiek"></div>
      <ul class="beurs-feiten" data-d="feiten" role="list"></ul>
      <section class="beurs-positie" data-d="positie" aria-label="${t.jouwPositie}"></section>
      <section class="beurs-detail__nieuws" data-d="nieuws"></section>
      <div class="beurs-detail__knoppen" data-d="knoppen"></div>
    </div>`.html);
    const $ = s => doos.querySelector(s);
    const g = OW.grafiek($('.beurs-detail__grafiek'), { hoogte: opties.hoogte || 232, koers, tijd });
    const vak = (naam, sleutel, teken) => st.weg.push(OW.vak($(`[data-d="${naam}"]`), sleutel, teken));

    async function laad() {
      const i = st.periode;
      const k = id + '|' + i;
      const f = fonds(id);
      const meta = { naam: f ? f.naam : id, periode: t.periode[i] };
      if (gd.reeks.has(k)) g.zet(gd.reeks.get(k).slice(), meta);
      else g.zet([], meta);
      try {
        const p = await haalReeks(id, i);
        if (st.periode === i && detailOpen.has(api)) g.zet(p.slice(), meta);
      } catch (e) { /* de grafiek blijft leeg; de rest werkt */ }
      OW.na(false);
    }
    doos.querySelector('.beurs-detail__periode').addEventListener('pointerdown', e => kiesPeriode(e.target.closest('[data-periode]')));
    doos.querySelector('.beurs-detail__periode').addEventListener('click', e => { if (e.detail === 0) kiesPeriode(e.target.closest('[data-periode]')); });
    function kiesPeriode(b) {
      if (!b) return;
      const i = +b.getAttribute('data-periode');
      const slot = $('[data-d="slot"]');
      if (b.getAttribute('aria-disabled') === 'true') {
        slot.textContent = t.periodeSlotTekst(i > 2 ? t.periodeSlot.hr : t.periodeSlot.vip);
        slot.hidden = false;
        return;
      }
      slot.hidden = true;
      if (i === st.periode) return;
      st.periode = i;
      for (const x of doos.querySelectorAll('[data-periode]')) x.setAttribute('aria-pressed', String(+x.getAttribute('data-periode') === i));
      laad();
      OW.na(false);
    }

    vak('koers', () => {
      const f = fonds(id), p = gd.reeks.get(id + '|' + st.periode);
      return [f ? f.prijs : 0, f ? f.d24 : 0, st.periode, p && p.length ? p[0][1] : 0];
    }, () => {
      const f = fonds(id);
      if (!f) return '';
      const p = gd.reeks.get(id + '|' + st.periode);
      const ver = st.periode === 1 || !p || !p.length ? f.d24 : f.prijs / p[0][1] - 1;
      return h`<span class="beurs-detail__prijs">${koers(f.prijs)}</span>
        ${ver == null ? h`<span class="chip">${t.geenD24}</span>` : h`<span class="koers-verschil koers-verschil--${richting(ver)}">${pijl(ver)}${procent(ver, 2)}<span class="kleur-2"> ${st.periode === 1 ? t.vandaag : t.inPeriode(t.periode[st.periode])}</span></span>`}`;
    });
    vak('feiten', () => [id, fonds(id) ? fonds(id).gesloten : 0], () => {
      const f = fonds(id);
      if (!f) return '';
      const n = f.verlies7 ? Math.max(1, Math.round(1 / f.verlies7)) : 0;
      return h`${f.soort === 'memecoin' ? h`<li class="bank__let-op">${ico('let-op', 'ico ico--s')}${t.verliesMeme}</li>` : n ? h`<li>${ico('kans', 'ico ico--s')}${t.verlies(n)}</li>` : ''}
        <li>${ico('munt', 'ico ico--s')}${t.kosten(OW.geld.procent(f.kosten, { decimalen: 1 }))}</li>
        ${f.dividend ? h`<li>${ico('rente', 'ico ico--s')}${t.dividend(OW.geld.procent(f.dividend, { decimalen: 2 }))}</li>` : ''}
        ${f.gesloten ? h`<li class="bank__let-op">${ico('let-op', 'ico ico--s')}${t.geslotenTekst}</li>` : ''}`;
    });
    vak('positie', () => { const p = positie(id); return p ? [p.aantal, p.waarde, p.kostprijs, !!p.bezig] : 0; }, () => {
      const p = positie(id);
      if (!p) return h`<h3 class="beurs-positie__kop">${t.jouwPositie}</h3><p class="kleur-2 klein">${t.geenPositie}</p>`;
      return h`<h3 class="beurs-positie__kop">${t.jouwPositie}${p.bezig ? h` <span class="chip chip--messing bezig-chip">${OW.teksten.bank ? OW.teksten.bank.bezig : ''}</span>` : ''}</h3>
        <div class="beurs-positie__stats">
          <div class="stat"><span class="stat__label">${t.stuks(stuks(p.aantal))}</span><span class="stat__getal">${euroHtml(p.waarde)}</span></div>
          <div class="stat"><span class="stat__label">${t.gekochtVoor}</span><span class="stat__getal">${euroHtml(p.kostprijs, { soort: 'kosten' })}</span></div>
          <div class="stat"><span class="stat__label">${t.portWinst}</span><span class="stat__getal koers-verschil--${richting(p.winst)}">${OW.geld.tekst(p.winst, { teken: true })}</span></div>
        </div>`;
    });
    vak('nieuws', () => [gd.markt ? gd.markt.nieuws.filter(n => n.fonds === id).map(n => n.id).join(',') : ''], () => {
      const lijst = gd.markt ? gd.markt.nieuws.filter(n => n.fonds === id).slice(0, 4) : [];
      if (!lijst.length) return '';
      return h`<h3 class="beurs-positie__kop">${t.nieuwsTitel}</h3>${nieuwsLijst(t, lijst, false)}`;
    });
    vak('knoppen', () => { const f = fonds(id), p = positie(id); return [rang(), f ? f.gesloten : 0, !!p, bank() > 0, p ? !!p.bezig : 0]; }, () => {
      const f = fonds(id);
      if (!f) return '';
      const p = positie(id);
      const slot = rang() < f.vanafRang;
      const reden = slot ? t.rangSlot(t.soort[f.soort] || f.naam, rangNaam(f.vanafRang), punten(xpNodig(f.vanafRang))) : '';
      const kopenUit = slot || f.gesloten || bank() <= 0;
      return h`${reden ? h`<p class="slotregel" id="bd-reden-${id}"><span class="chip chip--slot">${ico('slot', 'ico ico--s')}${t.slot(rangNaam(f.vanafRang))}</span> <span>${reden}</span></p>` : ''}
        <div class="knoppen knoppen--vol">
          <button type="button" class="knop" data-actie="beurs-verkoop" data-arg="${id}"${p && !p.bezig ? '' : OW.ruw(' aria-disabled="true"')}>${t.verkopen}</button>
          <button type="button" class="knop knop--hoofd" data-actie="beurs-koop" data-arg="${id}"${kopenUit ? OW.ruw(` aria-disabled="true"${reden ? ` aria-describedby="bd-reden-${id}"` : ''}`) : ''}>${t.kopen}</button>
        </div>`;
    });

    const api = { id, tik: punt => g.voeg(punt, PERIODES[st.periode].ms) };
    detailOpen.add(api);
    laad();
    return () => { detailOpen.delete(api); for (const f of st.weg) f(); g.weg(); };
  }

  function nieuwsLijst(t, lijst, metFonds) {
    return h`<ul class="nieuws" role="list">${lijst.map(n => {
      const f = n.fonds ? (gd.markt.fondsen.find(x => x.id === n.fonds) || null) : null;
      return h`<li class="nieuws__item">
        <span class="nieuws__tijd">${tijd(n.t, OW.nu() - n.t > DAG * 0.9)}</span>
        <span class="nieuws__kop">${n.soort === 'gerucht' ? h`<span class="chip chip--let-op nieuws__chip">${ico('let-op', 'ico ico--s')}${t.gerucht}</span> ` : ''}${n.kop.replace(/^Gerucht: /, '')}</span>
        ${metFonds && (!f || (f.handel && f.soort !== 'memecoin')) ? h`<span class="nieuws__fonds">${f ? f.id : t.heleMarkt}</span>` : ''}</li>`;
    })}</ul>`;
  }

  // ================================================================ lijst
  function rijHtml(t, f, gekozen) {
    const p = positie(f.id);
    const v = gd.vonk.get(f.id);
    const slot = rang() < f.vanafRang;
    return h`<li><button type="button" class="rij fonds-rij${gekozen ? ' is-gekozen' : ''}" data-actie="beurs-kies" data-arg="${f.id}"${gekozen ? OW.ruw(' aria-current="true"') : ''}>
      <span class="fonds-code fonds-code--${f.soort}" aria-hidden="true">${code(f)}</span>
      <span class="rij__tekst"><span class="rij__titel">${f.naam}</span>
        <span class="rij__sub">${slot ? h`<span class="fonds-rij__slot">${ico('slot', 'ico ico--s')}${t.slot(rangNaam(f.vanafRang))}</span>` : p ? h`<span class="fonds-rij__bezit">${t.bezit(OW.geld.tekst(p.waarde, { soort: 'bezit', ruimte: 'krap' }))}</span>` : f.soort === 'memecoin' && v && v.eerste ? t.memeLeeftijd(sinds(v.eerste)) : t.soort[f.soort] || ''}${f.gesloten ? ' · ' + t.gesloten : ''}</span></span>
      <span class="fonds-rij__vonk">${OW.ruw(OW.grafiek.vonk(v ? v.punten : null, { breed: 64, hoog: 28 }))}</span>
      <span class="rij__meta fonds-rij__koers"><b>${koers(f.prijs)}</b>${f.d24 == null ? h`<span class="kleur-2">${t.geenD24}</span>` : h`<span class="koers-verschil koers-verschil--${richting(f.d24)}">${pijl(f.d24)}${procent(f.d24)}</span>`}</span>
    </button></li>`;
  }

  function filterVan(t, ui) {
    const alle = fondsen().filter(f => f.soort !== 'memecoin');
    const mijn = new Set(posities().map(x => x.fonds));
    const tel = {
      alles: alle.length,
      mijn: fondsen().filter(f => mijn.has(f.id)).length,
      aandelen: alle.filter(f => !isCrypto(f)).length,
      crypto: fondsen().filter(f => f.soort === 'munt').length
    };
    const lijst = ui.filter === 'mijn' ? fondsen().filter(f => mijn.has(f.id))
      : ui.filter === 'aandelen' ? alle.filter(f => !isCrypto(f))
        : ui.filter === 'crypto' ? fondsen().filter(f => f.soort === 'munt') : alle;
    return { tel, lijst };
  }

  // ================================================================ de pagina
  OW.pagina('geld-beurs', {
    pad: '/game/geld/beurs', titel: 'Beurs',
    bouw(root, p) {
      ruimOp();
      p.ui.filter = p.ui.filter || 'alles';
      p.ui.gekozen = null;
      const breed = () => w.matchMedia('(width >= 1024px)').matches;
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="stapel stapel--ruim beurs">
          <header class="plekkop"><h1 id="gbe-h1" tabindex="-1">${t.titel}</h1><p>${t.zin}</p></header>
          <section class="bankbeeld bankbeeld--beurs" aria-label="${t.titel}">
            <canvas class="bankbeeld__doek" width="1200" height="330" aria-hidden="true"></canvas>
            <div class="bankbeeld__tekst"><div class="bankbeeld__chips" data-vak="gbe-chips"></div></div>
          </section>
          <div class="beurs-raster">
            <div class="stapel beurs-hoofd">
              <section class="kaart kaart--ruim port" data-vak="gbe-port" aria-label="${t.portTitel}"></section>
              <section class="stapel stapel--klein" aria-labelledby="gbe-lijst-t">
                <div class="sectie__kop beurs-lijstkop"><h2 id="gbe-lijst-t" class="vh">${t.kolommen.product}</h2><div class="schakel beurs-filter" role="group" aria-label="${t.filterLabel}" data-vak="gbe-filter"></div></div>
                <div data-vak="gbe-lijst"></div>
              </section>
              <section class="kaart kaart--ruim meme" data-vak="gbe-meme" aria-labelledby="gbe-meme-t"></section>
              <section class="kaart kaart--ruim" data-vak="gbe-nieuws" aria-labelledby="gbe-nieuws-t"></section>
            </div>
            <aside class="kaart kaart--ruim beurs-kolom alleen-breed" aria-label="${t.titel}" data-vak="gbe-kolom"></aside>
          </div></div>`;
      });

      p.vak('gbe-chips', () => {
        const m = gd.markt;
        const bord = m ? fondsen().filter(f => f.soort !== 'memecoin').slice(0, 6).map(f => f.id + (f.d24 || 0).toFixed(3)).join() : '';
        return [m ? m.volgende_tik : 0, bord, dicht(), document.documentElement.getAttribute('data-dagdeel') || '', m && m.volgende_tik > OW.nu(), m && OW.nu() - m.volgende_tik < 3 * MIN];
      }, () => {
        const c = root.querySelector('.bankbeeld__doek'), t = TX(), m = gd.markt;
        if (c) {
          const volgorde = ['OBL', 'WBG', 'GOUD', 'ODC', 'CDT', 'MOS', 'LLE', 'NEO', 'PLV', 'GVF'];
          const bord = m ? volgorde.map(id => fonds(id)).filter(Boolean).slice(0, 6).map(f => ({ code: f.id, d24: f.d24 || 0 })) : [];
          OW.bankbeeld.teken(c, { soort: 'beurs', bord });
        }
        if (!t || !m) return '';
        if (dicht()) return h`<span class="chip">${ico('klok', 'ico ico--s')}${t.dichtChip}</span>`;
        const loopt = m.volgende_tik && m.volgende_tik > OW.nu();
        const zo = m.volgende_tik && OW.nu() - m.volgende_tik < 3 * MIN;
        return h`<span class="chip chip--geld">${ico('klok', 'ico ico--s')}${loopt ? h`${t.volgendeKoers} ${OW.tot(m.volgende_tik)}` : zo ? t.koersZo : t.koersStil}</span>`;
      });

      p.vak('gbe-port', () => {
        const pos = posities();
        return [JSON.stringify(pos.map(x => [x.fonds, x.waarde, x.kostprijs, !!x.bezig])), bank(), gd.mijn ? JSON.stringify(gd.mijn.plafond) : '', !!gd.mijn, rang(), !!gd.markt];
      }, () => {
        const t = TX();
        if (!t) return '';
        if (!gd.mijn || !gd.markt) return h`<div class="bank-laden" aria-busy="true"><span class="vh">${t.laden}</span><span class="skelet bank-laden__balk"></span><span class="skelet bank-laden__balk"></span></div>`;
        const pos = posities();
        const waarde = pos.reduce((s, x) => s + x.waarde, 0);
        const kost = pos.reduce((s, x) => s + x.kostprijs, 0);
        const winst = waarde - kost;
        const pl = gd.mijn.plafond;
        const vol = pl.totaal ? Math.min(1, waarde / pl.totaal) : 0;
        const kop = h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--geld">${ico('beleggen')}</span><div class="krimp"><h2 class="kaart__titel">${t.portTitel}</h2>
          <p class="kaart__sub">${t.portPlafond(OW.geld.tekst(waarde, { soort: 'bezit', ruimte: 'krap' }), OW.geld.tekst(pl.totaal, { soort: 'bezit', ruimte: 'krap' }))}</p></div></div>`;
        if (!pos.length) {
          const obl = fonds('OBL');
          const eerste = obl && rang() >= obl.vanafRang ? obl : fondsen().find(f => f.soort === 'munt' && rang() >= f.vanafRang);
          return h`${kop}<div class="port__leeg"><p><b>${t.portLeeg}</b> ${eerste ? t.portLeegTekst(eerste.naam, euro(100)) : dicht() ? t.portDicht : ''}</p>
            ${eerste ? h`<button type="button" class="knop" data-actie="beurs-kies" data-arg="${eerste.id}">${eerste.naam}</button>` : ''}</div>
            <p class="port__vrij kleur-2 klein">${t.portVrij}: <b class="kleur-tekst">${OW.geld.tekst(bank(), { soort: 'bezit', ruimte: 'krap' })}</b></p>`;
        }
        return h`${kop}
          <div class="port__stats">
            <div class="stat"><span class="stat__label">${t.portWaarde}</span><span class="stat__getal stat__getal--groot">${euroHtml(waarde)}</span></div>
            <div class="stat"><span class="stat__label">${t.portWinst}</span><span class="stat__getal koers-verschil--${richting(winst)}">${pijl(winst)}${OW.geld.tekst(winst, { teken: true })}<small> ${kost ? procent(winst / kost) : ''}</small></span></div>
            <div class="stat"><span class="stat__label">${t.portVrij}</span><span class="stat__getal">${euroHtml(bank(), { ruimte: 'krap' })}</span></div>
          </div>
          <span class="meter meter--geld" aria-hidden="true"><i style="--w:${vol.toFixed(3)}"></i></span>
          <p class="kleur-2 klein port__uitleg">${t.portPlafondUitleg}</p>`;
      });

      p.vak('gbe-filter', () => { const t = TX(); if (!t || !gd.markt) return 0; const f = filterVan(t, p.ui); return [p.ui.filter, dicht(), f.tel.alles, f.tel.mijn, f.tel.aandelen, f.tel.crypto]; }, () => {
        const t = TX();
        if (!t || !gd.markt || dicht()) return '';
        const f = filterVan(t, p.ui);
        return h`${['alles', 'mijn', 'aandelen', 'crypto'].map(k => h`<button type="button" data-actie="beurs-filter" data-arg="${k}" aria-pressed="${String(p.ui.filter === k)}">${t.filter[k]}<small>${f.tel[k]}</small></button>`)}`;
      });

      p.vak('gbe-lijst', () => {
        const t = TX();
        if (!t || !gd.markt) return ['laden', !!gd.fout, !!t];
        const f = filterVan(t, p.ui);
        return [p.ui.filter, p.ui.gekozen || '', rang(), f.lijst.map(x => x.id + ':' + x.prijs + ':' + x.d24 + ':' + (gd.vonk.get(x.id) ? gd.vonk.get(x.id).punten.length : 0)).join(','),
          JSON.stringify(posities().map(x => [x.fonds, x.waarde]))];
      }, () => {
        const t = TX();
        if (!t) return '';
        if (!gd.markt) {
          return gd.fout ? h`<div class="foutvak">${ico('info')}<div class="stapel stapel--klein"><p>${t.fout} ${gd.fout.fout || ''}</p><button type="button" class="knop knop--klein" data-actie="beurs-opnieuw">${t.opnieuw}</button></div></div>`
            : h`<div class="lijst bank-laden" aria-busy="true"><span class="vh">${t.laden}</span>${[1, 2, 3, 4].map(() => h`<span class="skelet bank-laden__balk"></span>`)}</div>`;
        }
        if (dicht()) return h`<div class="kaart leeg leeg--klein beurs-dicht"><span class="leeg__ico">${ico('klok')}</span><h3>${t.dichtTitel}</h3><p>${t.dichtTekst}</p></div>`;
        const f = filterVan(t, p.ui);
        if (!f.lijst.length) return h`<div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('beleggen')}</span><p>${p.ui.filter === 'mijn' ? t.lijstLeegMijn : t.lijstLeegSoort}</p></div>`;
        return h`<ul class="lijst fonds-lijst">${f.lijst.map(x => rijHtml(t, x, breed() && p.ui.gekozen === x.id))}</ul>`;
      });

      p.vak('gbe-meme', () => {
        const t = TX();
        if (!t || !gd.markt) return 0;
        const m = fondsen().filter(f => f.soort === 'memecoin');
        return [p.ui.gekozen || '', rang(), !!p.ui.memeAlles, m.map(x => x.id + ':' + x.prijs + ':' + (gd.vonk.get(x.id) ? gd.vonk.get(x.id).punten.length : 0)).join(','), JSON.stringify(posities().map(x => [x.fonds, x.waarde]))];
      }, () => {
        const t = TX();
        if (!t || !gd.markt) return '';
        const m = fondsen().filter(f => f.soort === 'memecoin');
        return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--gezocht">${ico('raket')}</span><div class="krimp"><h2 class="kaart__titel" id="gbe-meme-t">${t.memeTitel}</h2><p class="kaart__sub">${t.memeSub}</p></div></div>
          ${m.length ? h`<ul class="lijst fonds-lijst">${(p.ui.memeAlles ? m : m.slice(0, 5)).map(x => rijHtml(t, x, breed() && p.ui.gekozen === x.id))}</ul>` : h`<p class="kleur-2 klein">${t.memeGeen}</p>`}
          ${m.length > 5 ? h`<button type="button" class="link meme__meer" data-actie="beurs-meme-alles" aria-expanded="${String(!!p.ui.memeAlles)}">${p.ui.memeAlles ? t.memeMinder : t.memeMeer(m.length)}</button>` : ''}`;
      });

      p.vak('gbe-nieuws', () => [gd.markt ? gd.markt.nieuws.map(n => n.id).join(',') : 'x', !!TX()], () => {
        const t = TX();
        if (!t) return '';
        // nieuws over de indexen van panden en auto's hoort bij Bezit, niet hier
        const lijst = gd.markt ? gd.markt.nieuws.filter(n => !n.fonds || gd.markt.fondsen.some(f => f.id === n.fonds && f.handel)).slice(0, 8) : [];
        return h`<div class="kaart__kop"><span class="rij__icoon">${ico('krant')}</span><div class="krimp"><h2 class="kaart__titel" id="gbe-nieuws-t">${t.nieuwsTitel}</h2><p class="kaart__sub">${t.geruchtUitleg}</p></div></div>
          ${lijst.length ? nieuwsLijst(t, lijst, true) : h`<p class="kleur-2 klein">${t.nieuwsGeen}</p>`}`;
      });

      // kolom op de computer: het gekozen product (eerst iets wat je hebt, anders de staatsobligatie). De vak geeft
      // steeds dezelfde knoop terug, zodat de grafiek erin blijft staan; alleen een ander product bouwt hem opnieuw.
      const kolomDoos = document.createElement('div');
      let kolomWeg = null, kolomId = null;
      p.vak('gbe-kolom', () => {
        if (!gd.markt || !TX() || !breed()) return 0;
        if (!p.ui.gekozen || !fonds(p.ui.gekozen)) {
          const pos = posities();
          p.ui.gekozen = (pos[0] && fonds(pos[0].fonds) ? pos[0].fonds : fonds('OBL') ? 'OBL' : (fondsen()[0] || {}).id) || null;
        }
        return p.ui.gekozen || '';
      }, () => {
        if (p.ui.gekozen && p.ui.gekozen !== kolomId && gd.markt && breed()) {
          if (kolomWeg) { opruimers.delete(kolomWeg); kolomWeg(); }
          kolomId = p.ui.gekozen;
          kolomWeg = maakDetail(kolomDoos, kolomId, { kop: true, hoogte: 210 });
          opruimers.add(kolomWeg);
        }
        return kolomDoos;
      });
      p.actie('beurs-filter', arg => { p.ui.filter = String(arg); });
      p.actie('beurs-meme-alles', () => { p.ui.memeAlles = !p.ui.memeAlles; });
      p.actie('beurs-kies', (arg, el) => {
        const id = String(arg);
        if (!fonds(id)) return;
        p.ui.gekozen = id;
        if (breed()) {
          const kolom = root.querySelector('.beurs-kolom');
          if (kolom && kolom.getBoundingClientRect().top < 0) kolom.scrollIntoView({ block: 'start' });
          return;
        }
        let weg = null;
        const f = fonds(id);
        OW.venster({
          titel: f.naam, opener: el, klasse: 'blad--beurs',
          inhoud: doos => { weg = maakDetail(doos, id, { kop: false, hoogte: 200 }); opruimers.add(weg); },
          bijSluiten: () => { if (weg) { opruimers.delete(weg); weg(); } }
        });
      });
      haalMarkt().then(() => { for (const f of fondsen()) haalVonk(f.id); }).catch(() => {});
      haalMijn();
    }
  });

  OW.actie('beurs-opnieuw', () => haalMarkt());
  OW.actie('beurs-koop', (arg, el) => { if (el && el.getAttribute('aria-disabled') === 'true') return; koop(String(arg), el); });
  OW.actie('beurs-verkoop', (arg, el) => { if (el && el.getAttribute('aria-disabled') === 'true') return; verkoop(String(arg), el); });

  OW.beurs = { koers, stuks, haalMarkt, posities };
})(globalThis);
