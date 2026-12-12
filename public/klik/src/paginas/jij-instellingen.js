/* paginas/jij-instellingen.js (M2-21, ontwerp 03 §2.2, §2.7, §2.8 en §4.8): Jij › Profiel en instellingen.
 *
 * Profiel: je personage groot in een sfeerbeeld (een portiek bij nacht), je straatnaam, rang en lidmaatschap, met links
 * naar "Wie ben jij?" (personage en straatnaam), Lidmaatschap en codes.
 * Instellingen staan in de spelstand (S.inst, gedeeld/stand-schema.js) en gaan met kern/bewaar.js naar de server:
 *   geluid     [spel, casino, meldingen], elk 0 tot 1. Uit = alle drie 0; aan zet terug wat er was (anders 60%, FEITEN:
 *              "Geluid aan op 60%"). De motor (ui/geluid.js, M2-23) en casino/geluid.js lezen deze waarden.
 *   thema      'nacht' of 'dag' (ui/schil.js zet data-thema; deze pagina zet het ook meteen, voor een directe reactie)
 *   tekst      'normaal' of 'groot'
 *   beweging   'vol' of 'minder'
 * Account: link naar /account en uitloggen (POST /api/uitloggen, daarna naar de voorpagina).
 *
 * Een schuif tekent alleen zijn eigen getal; het blok Geluid tekent pas opnieuw als het aan of uit gaat.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten && OW.teksten.instellingen;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const STANDAARD = 0.6;                       // FEITEN §10: geluid aan op 60%
  const pct = x => Math.round(x * 100) + '%';
  const lokaal = { vorige: null };

  // ---------------------------------------------------------------- S.inst lezen en schrijven
  const inst = () => (w.S && w.S.inst) || {};
  function geluid() {
    const g = inst().geluid;
    return Array.isArray(g) && g.length === 3 ? g.map(x => Math.max(0, Math.min(1, +x || 0))) : [0.6, 0.6, 0.6];
  }
  const geluidAan = () => geluid().some(x => x > 0);
  function zet(sleutel, waarde) {
    if (!w.S) return;
    w.S.inst = w.S.inst || {};
    w.S.inst[sleutel] = waarde;
  }
  const html = document.documentElement;
  const themaNu = () => (html.getAttribute('data-thema') === 'dag' ? 'dag' : 'nacht');
  const toestelRustig = () => !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const minder = () => inst().beweging === 'minder' || inst().beweging === 'uit';

  // ---------------------------------------------------------------- profiel
  function profielInfo() {
    const T = w.T || {}, R = OW.regels;
    const xp = +(T.tegoed && T.tegoed.xp) || 0;
    const s = R.rangen.stand(xp);
    const naam = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
    const tier = R.lid.tier(+T.tier || 0);
    const lid = tier !== 'gratis' && +T.tier_tot > OW.nu() ? tier : 'gratis';
    return { naam, rang: R.rangen.RANGEN[s.rang].naam, stap: s.stap, lid };
  }

  // een portiek bij nacht: bakstenen, een lamp aan de muur, een deur en natte stenen (licht van linksboven)
  function portiek() {
    return h`<svg class="profiel__beeld" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="pf-lamp" cx="0.73" cy="0.14" r="0.6"><stop offset="0" stop-color="#F4C66B" stop-opacity=".55"/><stop offset=".45" stop-color="#C9803A" stop-opacity=".16"/><stop offset="1" stop-color="#1A1216" stop-opacity="0"/></radialGradient>
        <linearGradient id="pf-muur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A2522"/><stop offset="1" stop-color="#231719"/></linearGradient>
        <linearGradient id="pf-stoep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2A33"/><stop offset="1" stop-color="#15151C"/></linearGradient>
        <pattern id="pf-steen" width="40" height="20" patternUnits="userSpaceOnUse">
          <path d="M0 .5h40M0 10.5h40M20 0v10M0 10v10M40 10v10" stroke="#170E10" stroke-width="1.2" fill="none" opacity=".55"/>
          <path d="M1 1.5h18M21 11.5h18" stroke="#5A3A33" stroke-width=".8" opacity=".35"/>
        </pattern>
      </defs>
      <rect width="400" height="300" fill="url(#pf-muur)"/>
      <rect width="400" height="236" fill="url(#pf-steen)"/>
      <g class="profiel__deur">
        <rect x="236" y="62" width="112" height="176" rx="3" fill="#1B1217"/>
        <path d="M244 238V96a48 48 0 0 1 96 0v142z" fill="#2A3B47"/>
        <path d="M250 238V98a42 42 0 0 1 84 0v140z" fill="#1C2B35"/>
        <path d="M256 104a36 36 0 0 1 72 0v24h-72z" fill="#E9B949" opacity=".28"/>
        <path d="M292 68v60M256 116h72" stroke="#1B1217" stroke-width="4"/>
        <circle cx="322" cy="178" r="3.2" fill="#E9B949"/>
        <path d="M250 98a42 42 0 0 1 21-36" stroke="#4A6170" stroke-width="2" fill="none"/>
        <rect x="270" y="150" width="44" height="7" rx="1.5" fill="#E9B949" opacity=".8"/>
      </g>
      <g>
        <path d="M292 14v14" stroke="#2D2326" stroke-width="3"/>
        <path d="M280 28h24l-4 20h-16z" fill="#3D2E2A"/>
        <path d="M284 48h16l-2.5 6h-11z" fill="#F7D488"/>
        <path d="M283 30l-2 14" stroke="#6A5145" stroke-width="1.5"/>
      </g>
      <rect width="400" height="300" fill="url(#pf-lamp)"/>
      <rect y="236" width="400" height="64" fill="url(#pf-stoep)"/>
      <path d="M0 236h400" stroke="#4B4652" stroke-width="2"/>
      <path d="M0 262h400M0 284h400M60 236l-20 64M150 236l-12 64M250 236l6 64M340 236l20 64" stroke="#0F0F14" stroke-width="1.2" opacity=".7"/>
      <ellipse cx="292" cy="262" rx="90" ry="12" fill="#F4C66B" opacity=".10"/>
      <ellipse cx="300" cy="276" rx="40" ry="5" fill="#E9B949" opacity=".07"/>
    </svg>`;
  }

  function profielHtml() {
    const t = TX(), P = t.profiel, i = profielInfo(), R = OW.regels;
    const lidNaam = i.lid === 'gratis' ? P.gratis : R.lid.naam[i.lid];
    return h`<div class="profiel__toneel">
        ${portiek()}
        <canvas class="profiel__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
        <a class="profiel__leeg" href="/game/wie-ben-jij" data-nav><svg viewBox="0 0 60 150" aria-hidden="true" focusable="false"><circle cx="30" cy="20" r="14"/><path d="M8 62c0-14 10-22 22-22s22 8 22 22v40H44l-3 44H19l-3-44H8z"/></svg><span>${P.maak}</span></a>
        <div class="profiel__naam">
          <p class="profiel__boven">${P.kop}</p>
          <p class="profiel__straatnaam">${i.naam}</p>
          <p class="profiel__chips"><span class="chip">${ico('ster', 'ico ico--s')}${P.rang(i.rang, i.stap)}</span><span class="chip chip--${i.lid === 'gratis' ? 'slot' : i.lid}">${lidNaam}</span>${OW.aanzien ? OW.aanzien.chip(OW.aanzien.mijn()) : ''}</p>
        </div>
      </div>
      <ul class="lijst profiel__links" role="list">
        <li><a class="rij" href="/game/wie-ben-jij" data-nav><span class="rij__icoon rij__icoon--messing">${ico('jij')}</span><span class="rij__tekst"><span class="rij__titel">${P.wijzig}</span><span class="rij__sub">${P.wijzigSub}</span></span>${ico('pijl-r', 'ico rij__pijl')}</a></li>
        <li><a class="rij" href="/game/jij/lid" data-nav><span class="rij__icoon rij__icoon--vip">${ico('kroon')}</span><span class="rij__tekst"><span class="rij__titel">${P.lid}</span><span class="rij__sub">${lidNaam}</span></span>${ico('pijl-r', 'ico rij__pijl')}</a></li>
        <li><a class="rij" href="/game/jij/lid#code" data-actie="inst-code"><span class="rij__icoon">${ico('sleutel')}</span><span class="rij__tekst"><span class="rij__titel">${P.code}</span><span class="rij__sub">${P.codeSub}</span></span>${ico('pijl-r', 'ico rij__pijl')}</a></li>
      </ul>`;
  }

  // ---------------------------------------------------------------- geluid
  function schakelaar(id, aan, actie, label) {
    return h`<button type="button" class="schakelaar" role="switch" id="${id}" aria-checked="${aan ? 'true' : 'false'}" data-actie="${actie}"${label ? OW.ruw(` aria-labelledby="${OW.esc(label)}"`) : ''}></button>`;
  }
  function geluidHtml() {
    const G = TX().geluid, aan = geluidAan(), g = geluid();
    return h`<div class="inst-kop">${ico(aan ? 'geluid' : 'geluid-uit', 'ico ico--l')}<div><h2 class="kaart__titel" id="inst-geluid-t">${G.kop}</h2><p class="kaart__sub">${G.sub}</p></div></div>
      <div class="inst-rij">
        <label class="inst-rij__tekst" for="inst-geluid" id="inst-geluid-l"><b>${G.aan}</b></label>
        ${schakelaar('inst-geluid', aan, 'inst-geluid', 'inst-geluid-l')}
      </div>
      ${aan ? h`<div class="inst-schuiven">${G.kanalen.map((k, i) => h`<div class="inst-schuif">
          <label for="inst-vol-${i}" class="inst-schuif__label"><b>${k.naam}</b><span>${k.sub}</span></label>
          <div class="inst-schuif__rij">
            <input type="range" class="schuif" id="inst-vol-${i}" min="0" max="100" step="5" value="${Math.round(g[i] * 100)}"
              aria-valuetext="${pct(g[i])}" data-actie-input="inst-volume" data-arg="${i}" style="--v:${g[i].toFixed(2)}">
            <output for="inst-vol-${i}" class="inst-schuif__getal">${pct(g[i])}</output>
          </div></div>`)}
          <button type="button" class="knop knop--klein knop--stil inst-terug" data-actie="inst-standaard">${ico('draai', 'ico ico--s')}${G.standaard(pct(STANDAARD))}</button>
        </div>` : h`<p class="kleur-2 inst-uitleg">${G.uit}</p>`}`;
  }

  // ---------------------------------------------------------------- beeld
  function beeldHtml() {
    const B = TX().beeld, th = themaNu(), tk = inst().tekst === 'groot' ? 'groot' : 'normaal';
    return h`<div class="inst-kop">${ico('oog', 'ico ico--l')}<div><h2 class="kaart__titel" id="inst-beeld-t">${B.kop}</h2></div></div>
      <div class="inst-rij inst-rij--keuze">
        <div class="inst-rij__tekst"><b id="inst-thema-l">${B.thema}</b><span>${B.themaSub}</span></div>
        <div class="schakel inst-thema" role="group" aria-labelledby="inst-thema-l">
          <button type="button" aria-pressed="${th === 'nacht' ? 'true' : 'false'}" data-actie="inst-thema" data-arg="nacht"><span class="inst-thema__staal inst-thema__staal--nacht" aria-hidden="true"></span>${B.nacht}</button>
          <button type="button" aria-pressed="${th === 'dag' ? 'true' : 'false'}" data-actie="inst-thema" data-arg="dag"><span class="inst-thema__staal inst-thema__staal--dag" aria-hidden="true"></span>${B.dag}</button>
        </div>
      </div>
      <div class="inst-rij inst-rij--keuze">
        <div class="inst-rij__tekst"><b id="inst-tekst-l">${B.tekst}</b></div>
        <div class="schakel" role="group" aria-labelledby="inst-tekst-l">
          <button type="button" aria-pressed="${tk === 'normaal' ? 'true' : 'false'}" data-actie="inst-tekst" data-arg="normaal">${B.normaal}</button>
          <button type="button" aria-pressed="${tk === 'groot' ? 'true' : 'false'}" data-actie="inst-tekst" data-arg="groot">${B.groot}</button>
        </div>
      </div>
      <div class="inst-rij">
        <label class="inst-rij__tekst" for="inst-beweging" id="inst-beweging-l"><b>${B.beweging}</b><span>${B.bewegingSub}</span>${toestelRustig() ? h`<span class="inst-let">${B.bewegingToestel}</span>` : ''}</label>
        ${schakelaar('inst-beweging', minder(), 'inst-beweging', 'inst-beweging-l')}
      </div>`;
  }

  // ---------------------------------------------------------------- account
  function accountHtml() {
    const A = TX().account;
    return h`<div class="inst-kop">${ico('sleutel', 'ico ico--l')}<div><h2 class="kaart__titel" id="inst-account-t">${A.kop}</h2></div></div>
      <ul class="lijst" role="list">
        <li><a class="rij" href="/account"><span class="rij__icoon">${ico('jij')}</span><span class="rij__tekst"><span class="rij__titel">${A.link}</span><span class="rij__sub">${A.linkSub}</span></span>${ico('extern', 'ico rij__pijl')}</a></li>
        <li><a class="rij" href="/melden?soort=bug&amp;plek=instellingen&amp;terug=/game/jij/instellingen"><span class="rij__icoon">${ico('let-op')}</span><span class="rij__tekst"><span class="rij__titel">Iets melden</span><span class="rij__sub">Een fout, een speler of een naam</span></span>${ico('extern', 'ico rij__pijl')}</a></li>
      </ul>
      <div class="inst-uit">
        <p class="kleur-2">${A.uitSub}</p>
        <button type="button" class="knop" data-actie="inst-uitloggen">${ico('uitloggen', 'ico ico--s')}${A.uit}</button>
      </div>`;
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('jij-instellingen', {
    pad: '/game/jij/instellingen', titel: 'Profiel en instellingen',
    bouw(root, p) {
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="stapel stapel--ruim inst">
          <header class="paginakop"><div><a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header>
          <div class="inst__kolommen">
            <section class="kaart profiel" aria-label="${t.profiel.kop}" data-vak="inst-profiel"></section>
            <div class="stapel">
              <section class="kaart" aria-labelledby="inst-geluid-t" data-vak="inst-geluid-vak"></section>
              <section class="kaart" aria-labelledby="inst-beeld-t" data-vak="inst-beeld"></section>
              <section class="kaart" aria-labelledby="inst-account-t" data-vak="inst-account"></section>
            </div>
          </div></div>`;
      });
      const T = () => w.T || {};
      p.vak('inst-profiel', () => [!!TX(), T().tegoed && T().tegoed.xp, T().tier, T().tier_tot, OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam, OW.aanzien ? JSON.stringify(OW.aanzien.mijn()) : ''], () => {
        if (!TX()) return '';
        OW.naTekenen(() => {
          const pop = root.querySelector('.profiel__pop');
          if (!pop) return;
          const toneel = pop.parentNode;
          // lukt tekenen niet (nog geen personage), dan een silhouet met de weg naar "Wie ben jij?"
          Promise.resolve().then(() => (OW.schil && OW.schil.tekenPersoon ? OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 300 }) : false))
            .catch(() => false).then(ok => { if (toneel.isConnected) toneel.classList.toggle('is-zonder-pop', !ok); });
        });
        return profielHtml();
      });
      p.vak('inst-geluid-vak', () => [!!TX(), geluidAan()], () => (TX() ? geluidHtml() : ''));
      p.vak('inst-beeld', () => [!!TX(), themaNu(), inst().tekst, minder()], () => (TX() ? beeldHtml() : ''));
      p.vak('inst-account', () => !!TX(), () => (TX() ? accountHtml() : ''));

      p.actie('inst-geluid', el => {
        if (geluidAan()) { lokaal.vorige = geluid(); zet('geluid', [0, 0, 0]); }
        else {
          const v = lokaal.vorige && lokaal.vorige.some(x => x > 0) ? lokaal.vorige : [STANDAARD, STANDAARD, STANDAARD];
          zet('geluid', v.slice());
        }
        const knop = root.querySelector('#inst-geluid');
        if (knop) knop.setAttribute('aria-checked', geluidAan() ? 'true' : 'false');
      });
      p.actie('inst-volume', (arg, el) => {
        const i = +arg, v = Math.max(0, Math.min(100, +el.value || 0)) / 100;
        const g = geluid();
        g[i] = v;
        zet('geluid', g);
        // meteen: het getal en de vulling van deze schuif, niets anders
        el.style.setProperty('--v', v.toFixed(2));
        el.setAttribute('aria-valuetext', pct(v));
        const uit = el.parentNode && el.parentNode.querySelector('output');
        if (uit) uit.textContent = pct(v);
      });
      p.actie('inst-standaard', () => {
        zet('geluid', [STANDAARD, STANDAARD, STANDAARD]);
        for (const s of root.querySelectorAll('.inst-schuif .schuif')) {
          s.value = String(Math.round(STANDAARD * 100));
          s.style.setProperty('--v', STANDAARD.toFixed(2));
          s.setAttribute('aria-valuetext', pct(STANDAARD));
          const uit = s.parentNode.querySelector('output');
          if (uit) uit.textContent = pct(STANDAARD);
        }
      });
      p.actie('inst-thema', arg => {
        const th = arg === 'dag' ? 'dag' : 'nacht';
        zet('thema', th);
        if (th === 'dag') html.setAttribute('data-thema', 'dag'); else html.removeAttribute('data-thema');
        for (const b of root.querySelectorAll('[data-actie="inst-thema"]')) b.setAttribute('aria-pressed', b.getAttribute('data-arg') === th ? 'true' : 'false');
      });
      p.actie('inst-tekst', arg => {
        const tk = arg === 'groot' ? 'groot' : 'normaal';
        zet('tekst', tk);
        if (tk === 'groot') html.setAttribute('data-tekst', 'groot'); else html.removeAttribute('data-tekst');
        for (const b of root.querySelectorAll('[data-actie="inst-tekst"]')) b.setAttribute('aria-pressed', b.getAttribute('data-arg') === tk ? 'true' : 'false');
      });
      p.actie('inst-beweging', () => {
        const aan = !minder();
        zet('beweging', aan ? 'minder' : 'vol');
        if (aan) html.setAttribute('data-beweging', 'weinig'); else html.removeAttribute('data-beweging');
        const knop = root.querySelector('#inst-beweging');
        if (knop) knop.setAttribute('aria-checked', aan ? 'true' : 'false');
      });
      p.actie('inst-uitloggen', async (arg, el) => {
        const A = TX().account;
        const was = el ? el.innerHTML : '';
        if (el) el.textContent = A.bezig;
        try { if (OW.bewaar && OW.bewaar.nu) await Promise.race([OW.bewaar.nu(), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* de server heeft de laatste stand al bijna */ }
        try {
          await OW.api.post('/api/uitloggen', {}, { opdracht: false });
        } catch (e) {
          if (el) OW.morph(el, was);
          OW.melding(A.fout, 'slecht');
          return;
        }
        if (OW.bewaar && OW.bewaar.stop) OW.bewaar.stop();
        w.location.assign('/');
      });
    }
  });
})(globalThis);
