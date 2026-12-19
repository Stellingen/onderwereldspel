/* ui/rang-op.js (eenvoudronde E5, herontwerp "Feest"): het moment van een nieuwe rang.
 *
 *   OW.rangOp(naar, van, { beloning, meteen })
 *       naar      de nieuwe rang (0..19); van: de rang ervoor (standaard naar − 1). Sprong je meer rangen, dan telt alles
 *                 wat je in die rangen kreeg.
 *       beloning  geld dat je voor de rang kreeg (centen), als de server dat ooit geeft; anders staat er geen beloning
 *       meteen    true: niet wachten op de uitslag van de klus (voor tests en een opnieuw tonen)
 *       → true als het moment klaarstaat
 *   OW.rangOp.wat(van, naar)   de lijst uit de regels: [{soort: 'klus'|'open'|'geld', naam, sub}]
 *   OW.rangOp.open             het venster dat nu openstaat of null
 *   OW.rangOp.stats            {gevraagd, getoond, uitgesteld}
 *
 * Wanneer: na de uitslag van de klus (eerst de banner en de teller, 1,1 s), nooit tijdens een minigame of casinospel, nooit
 * over een ander venster (zoals de keuze na gepakt worden) en niet in een verborgen tabblad. Komt er intussen een
 * spel tussen, dan wacht het tot dat spel voorbij is en weer 1,1 s. Een tweede promotie voor het moment er is, voegt zich
 * bij de eerste.
 *
 * Wat: schermvullend, één tik sluit (overal, of de knop Verder; Escape ook). Bovenaan klein "Nieuwe rang", dan de rang
 * in grote letters in de kleur van de plek (var(--deel); op Start goud), het personage groot met de bestaande tekenaar
 * (OW.schil.tekenPersoon) en, als hij een leeftijdstrap ouder wordt, de bestaande overgang (OW.manLeeftijd, B4). Daaronder
 * wat je nu krijgt: nieuwe klussen bij naam met hun hoogste buit (hetzelfde getal als op hun kaart), een beloning als die
 * er is, en wat opengaat (gedeeld/regels/rangen.js, zonder de Pixelstad zolang die dicht is: OW.rangNieuw). Met het geluid rang-omhoog (ui/geluid.js; uit
 * is uit). Bij minder beweging staat alles meteen stil (de overgang van B4 springt dan zelf). De stijl (css rang-op.css) is
 * de bundel feest: die laadt in rustige tijd (rust) en anders hier, binnen de wachttijd.
 * Het doek heet ook .moment__persoon en de leeftijdsregel .moment__tekst, zoals in het oude OW.moment (tests van B4 lezen die).
 * Teksten: teksten/feest.js. De schil roept dit aan bij een promotie (ui/schil.js, promotie()).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.feest.rangOp;
  const NA_UITSLAG = 1100;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = c => OW.geld.tekst(c, { soort: 'gewoon' });
  const nu = () => (w.performance && w.performance.now ? w.performance.now() : OW.nu());   // de klok van het spel (kern/klok.js)
  const stats = { gevraagd: 0, getoond: 0, uitgesteld: 0 };
  let wacht = null, timer = 0, openNu = null;

  // ---------------------------------------------------------------- wat de rang geeft, uit de regels
  const hoofdletter = s => s.charAt(0).toUpperCase() + s.slice(1);
  // de hoogste buit zoals de kaart hem toont: van de server (die stuurt de klussen tot een rang boven de jouwe mee), anders
  // uit de regels met goed spel op stap 1 van de nieuwe rang (en de zachte start als die nog loopt)
  function hoogste(k, rang) {
    const L = OW.klussen && OW.klussen.lokaal, sv = L && L.srv && L.srv[k.id];
    if (sv && sv.hoogsteBuit > 0) return sv.hoogsteBuit;
    if (sv && Array.isArray(sv.buitSpel) && sv.buitSpel[1] > 0) return sv.buitSpel[1];
    try {
      const K = OW.regels.kans;
      const LD = OW.regels.lid, lijn = LD ? LD.lijn[LD.tier(+((w.T && w.T.tier) || 0))] : 1;
      return K.buit({ klus: k, rang, stap: 1, s: 1, klusNr: (L && L.klusNr) || undefined, lijn }, 1 - 1e-9);
    } catch (e) { return k.hi || 0; }
  }
  function wat(van, naar) {
    const R = OW.regels, RG = R.rangen, M = R.misdaden, t = TX();
    const uit = [];
    for (let r = Math.max(0, van + 1); r <= naar && r < RG.RANGEN.length; r++) {
      for (const k of M.vanRang(r)) { const hi = hoogste(k, naar); uit.push({ soort: 'klus', naam: k.naam, sub: t.klus(hi ? geld(hi) : '') }); }
      const ruw = RG.RANGEN[r].nieuw || '';
      const tekst = OW.rangNieuw ? OW.rangNieuw(ruw) : ruw;
      // "a, b, c" wordt drie dingen; "stappen tot …, daarna een ster …" blijft één zin
      for (const deel of String(tekst).split(/, (?!daarna)/).map(x => x.trim()).filter(Boolean)) uit.push({ soort: 'open', naam: hoofdletter(deel), sub: t.open });
    }
    return uit;
  }

  // ---------------------------------------------------------------- wachten op het goede moment
  function bezet() {
    if (w.MG && w.MG.bezig) return 'spel';
    if (document.documentElement.classList.contains('in-casinospel')) return 'spel';
    if (openNu || (OW.venster && OW.venster.open)) return 'venster';
    if (document.hidden) return 'verborgen';
    return '';
  }
  function probeer() {
    if (timer) { w.clearTimeout(timer); timer = 0; }
    if (!wacht) return;
    const b = bezet();
    if (b) {
      if (b === 'spel') wacht.spel = true;
      stats.uitgesteld++;
      timer = w.setTimeout(probeer, 300);
      return;
    }
    // net uit een spel: eerst zijn uitslag (banner, teller)
    if (wacht.spel) { wacht.spel = false; wacht.vanaf = Math.max(wacht.vanaf, nu() + NA_UITSLAG); }
    const rest = wacht.vanaf - nu();
    if (rest > 0) { timer = w.setTimeout(probeer, Math.min(rest + 5, 300)); return; }
    // de stijl staat in de bundel feest (rust: meestal al geladen); zonder stijl geen moment
    if (OW.laad && OW.laad.klaar && !OW.laad.klaar('feest') && !wacht.zonderStijl) {
      const na = ok => { if (wacht && !ok) wacht.zonderStijl = true; probeer(); };
      if (!wacht.laden) { wacht.laden = true; OW.laad('feest').then(na, () => na(false)); }
      return;
    }
    const x = wacht;
    wacht = null;
    toon(x);
  }

  function rangOp(naar, van, o) {
    o = o || {};
    naar = Math.floor(+naar);
    van = Number.isFinite(+van) ? Math.floor(+van) : naar - 1;
    if (!Number.isFinite(naar) || !(naar > van)) return false;
    stats.gevraagd++;
    const vanaf = nu() + (o.meteen ? 0 : NA_UITSLAG);
    const beloning = +o.beloning > 0 ? +o.beloning : 0;
    if (wacht) {
      wacht.van = Math.min(wacht.van, van);
      wacht.naar = Math.max(wacht.naar, naar);
      wacht.beloning += beloning;
      wacht.vanaf = Math.max(wacht.vanaf, vanaf);
    } else wacht = { naar, van, beloning, vanaf, spel: false };
    probeer();
    return true;
  }

  // ---------------------------------------------------------------- het moment
  function maat(n) {
    const vh = w.innerHeight || 800, vb = w.innerWidth || 400;
    // telefoon: het personage boven de lijst, kleiner als de lijst lang is; computer: links ernaast, groot
    return Math.round(vb >= 1024 ? Math.min(640, Math.max(320, vh * 0.68)) : Math.min(420, Math.max(180, vh * (n > 5 ? 0.29 : 0.34))));
  }

  function toon(x) {
    const RG = OW.regels.rangen, t = TX();
    const rang = RG.RANGEN[Math.min(x.naar, RG.RANGEN.length - 1)];
    const lijst = wat(x.van, x.naar);
    const L = OW.leeftijd;
    const ouder = L && L.trapVan(x.naar) > L.trapVan(x.van) ? { van: x.van, naar: x.naar } : null;
    const zin = ouder ? L.zin(L.trapVan(x.naar)) : '';
    const klussen = lijst.filter(d => d.soort === 'klus'), open = lijst.filter(d => d.soort === 'open');
    const m = maat(klussen.length + Math.ceil(open.length / 3) + (x.beloning ? 1 : 0));
    stats.getoond++;
    let doek = null;
    const v = OW.venster({
      vorm: 'moment', klasse: 'rang-op', titel: rang.naam, uitleg: x.naar - x.van > 1 ? t.kopMeer(x.naar - x.van) : t.kop,
      inhoud: doos => {
        OW.morph(doos, h`<div class="rang-op__persoon" style="--maat:${m}px"><canvas class="moment__persoon" width="1" height="1" aria-hidden="true"></canvas></div>
          ${zin ? h`<p class="rang-op__ouder moment__tekst">${zin}</p>` : ''}
          <div class="rang-op__lijst">
            <h3 class="rang-op__lijstkop">${t.lijst}</h3>
            ${x.beloning ? h`<p class="rang-op__rij rang-op__rij--geld" style="--i:0">${ico('munt', 'ico ico--s')}<b>${t.beloning(geld(x.beloning))}</b><small>${t.beloningSub}</small></p>` : ''}
            ${klussen.length ? h`<ul class="rang-op__klussen" role="list">${klussen.map((d, i) => h`<li class="rang-op__rij" style="--i:${i + 1}">${ico('straat', 'ico ico--s')}<b>${d.naam}</b><small>${d.sub}</small></li>`)}</ul>` : ''}
            ${open.length ? h`<ul class="rang-op__open" role="list" aria-label="${t.open}">${open.map((d, i) => h`<li style="--i:${klussen.length + i + 1}">${ico('vink', 'ico ico--s')}${d.naam}</li>`)}</ul>` : ''}
            ${!lijst.length && !x.beloning ? h`<p class="rang-op__rij">${ico('ster', 'ico ico--s')}<b>${x.naar >= RG.RANGEN.length - 1 ? t.ster : t.leeg}</b></p>` : ''}
          </div>
          <p class="rang-op__tik" aria-hidden="true">${t.tik}</p>`.html);
        doek = doos.querySelector('canvas');
        if (ouder && OW.manLeeftijd && OW.manLeeftijd(doek, Object.assign({ maat: m }, ouder))) { /* B4: hij wordt ouder */ }
        else if (OW.schil && OW.schil.tekenPersoon) { const r = OW.schil.tekenPersoon(doek, { beeld: 'heel', maat: m }); if (r && r.catch) r.catch(() => {}); }
        else doek.hidden = true;
      },
      knoppen: [{ tekst: t.knop, soort: 'hoofd' }],
      bijSluiten: () => { if (openNu === v) openNu = null; probeer(); }
    });
    const kop = v.el.querySelector('h2');
    if (kop) kop.style.setProperty('--letters', String(rang.naam.length));
    // Een tik op het moment sluit het. Viel die tik op de plek van Speel of Snel van een kluskaart eronder (je zat in het
    // ritme van tik, spel, geld), dan krijgt die knop de tik ook: het moment vangt nooit een klus op (eerste-uur, 390 px)
    v.el.addEventListener('click', e => {
      if (e.target && e.target.closest && e.target.closest('button,a,input,select,textarea')) return;
      const x = e.clientX, y = e.clientY;
      const knop = Array.from(document.querySelectorAll('#pagina .kk__speel, #pagina .kk__snel')).find(b => {
        const r = b.getBoundingClientRect();
        return r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });
      if (knop) setTimeout(() => { if (knop.isConnected && !OW.venster.open) knop.click(); }, 0);
    }, true);
    openNu = v;
    if (OW.geluid && OW.geluid.speel) { try { OW.geluid.speel('rang-omhoog'); } catch (e) { /* geen geluid is geen fout */ } }
    return v;
  }

  rangOp.wat = wat;
  rangOp.stats = stats;
  rangOp.NA_UITSLAG = NA_UITSLAG;
  Object.defineProperty(rangOp, 'open', { get: () => openNu });
  Object.defineProperty(rangOp, 'wacht', { get: () => (wacht ? Object.assign({}, wacht) : null) });
  OW.rangOp = rangOp;
})(globalThis);
