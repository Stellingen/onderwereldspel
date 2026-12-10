/* paginas/jij-trainen.js (M1-26, ontwerp 03 §3.1, §4.7 en §4.8, 01 §4.1 en §4.3, adviezen 03-ui/09 en 10): de pagina's
 * Jij (de lijst) en Jij → Trainen en bijkomen, en het energieblad achter de energie in de HUD.
 *
 * Trainen: je plekken met wat er loopt (afteller per seconde, voortgangsbalk in css) en de wachtrij, de acht
 * vaardigheden met niveau, effect, duur en prijs, Bijkomen met de opkikkers (koffie, broodje, sauna, thuis uitrusten) en
 * het dagmaximum, het ziekenhuis als je daar ligt, en een tabel met plekken, wachtrij en duur per lidmaatschap. Alles
 * komt van GET /api/training (de server rondt af wat klaar is); de browser rekent geen prijs. Een knop die niet kan,
 * zegt eronder waarom (te weinig geld, plekken vol tot een tijd, dagmaximum van de opkikkers, wachttijd, bajes).
 * Is een training klaar terwijl je kijkt, dan haalt de pagina één keer opnieuw op (de server heeft hem dan al verwerkt:
 * taken/training-af.js draait elke 30 s, ook zonder deze pagina) en meldt "Training klaar".
 *
 * Jij: de zes onderdelen met een statusregel (training loopt tot 14:32, je lidmaatschap) en zoeken binnen het spel;
 * daaronder Pixelstad, Verhaal en Hulp. Energieblad: de actie 'schil-energie' van ui/schil.js wordt hier vervangen
 * (dit bestand laadt na de schil), met de opkikkers erin.
 *
 * Teksten: teksten/trainen.js (OW.teksten.trainen). De regel over het lidmaatschap alleen via OW.aanbod.mag
 * (ui/gezocht.js). Getallen uit gedeeld: LID (plekken, wachtrij), vaardigheid.duur, bronnen.OPKIKKERS.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.trainen) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'kosten' });
  const met = (f, ...a) => OW.ruw(f(...a.map(x => (x instanceof OW.Ruw ? x.html : OW.esc(x)))));
  const TIERS = ['gratis', 'vip', 'hr'];
  const ICO = { conditie: 'hart', kracht: 'halter', behendigheid: 'koevoet', techniek: 'sleutel', charisma: 'masker', rijden: 'auto', schieten: 'vizier', handel: 'handel' };
  const KIKKER_ICO = { koffie: 'energie', broodje: 'energie', sauna: 'energie', thuis: 'start' };

  const tier = () => TIERS[(w.T && w.T.tier) || 0] || 'gratis';
  const geld = () => (w.T && w.T.tegoed) || {};
  const bron = () => (w.T && w.T.bron) || {};
  const jus = () => (w.T && w.T.justitie) || {};
  const regels = n => OW.regels && OW.regels[n];
  const inCel = () => { const b = bron(), j = jus(); return ((b.cel && b.cel.tot) || j.cel_tot || 0) > OW.nu(); };
  const zhTot = () => { const b = bron(); const t = (b.ziekenhuis && b.ziekenhuis.tot) || 0; return t > OW.nu() ? t : 0; };

  // duur op een knop: "10 min", "6:30", "1 uur 5 min"
  function duurKort(s) {
    s = Math.round(s);
    if (s >= 3600) return OW.tijd.duur(s * 1000);
    if (s % 60 === 0) return (s / 60) + ' min';
    return OW.tijd.duur(s * 1000);
  }

  // ---------------------------------------------------------------- gegevens van de server (gedeeld door pagina, Jij en blad)
  const gd = { data: null, fout: null, bezig: null, geladen: 0 };
  function niveausVan(d) { const n = {}; for (const v of (d && d.vaardigheden) || []) n[v.id] = v.niveau; return n; }
  function neem(a) {
    if (!a || !Array.isArray(a.vaardigheden)) return a;
    const t = TX();
    const oud = niveausVan(gd.data);
    if (gd.data && t) {
      for (const v of a.vaardigheden) {
        if (oud[v.id] != null && v.niveau > oud[v.id]) OW.meld({ soort: 'winst', titel: t.klaar(t.namen[v.id], v.niveau), ico: ICO[v.id] || 'halter' });
      }
    }
    gd.data = a;
    gd.fout = null;
    gd.geladen = OW.nu();
    OW.na(false);
    return a;
  }
  function haal() {
    if (!gd.bezig) {
      gd.bezig = OW.api.get('/api/training').then(neem, e => { gd.fout = e; OW.na(false); throw e; }).finally(() => { gd.bezig = null; });
    }
    return gd.bezig;
  }

  // ---------------------------------------------------------------- plekken
  function plekkenStand(d) {
    const nu = OW.nu();
    const lijst = (d.plekken || []).filter(p => p.open);
    const bezig = lijst.filter(p => p.bezig).length;
    const rij = lijst.reduce((s, p) => s + p.wachtrij.length, 0);
    const vrij = lijst.some(p => !p.bezig);
    const rijRuimte = lijst.some(p => p.wachtrij.length < d.max.wachtrij);
    // wanneer er weer ruimte is: de eerste die klaar is
    const eerst = lijst.reduce((m, p) => (p.bezig && p.bezig.klaar > nu && (!m || p.bezig.klaar < m) ? p.bezig.klaar : m), 0);
    return { lijst, bezig, rij, vrij, vol: !vrij && !rijRuimte, eerst };
  }

  function plekkenHtml(t, d) {
    const s = plekkenStand(d);
    const tr = tier();
    const V = regels('vaardigheid');
    return h`<div class="kaart__kop"><div><h2 class="kaart__titel">${t.plekkenTitel}</h2>
        <p class="kaart__sub">${t.plekkenTeller(s.bezig, d.max.plekken)} · ${t.wachtrijTeller(s.rij, d.max.wachtrij * d.max.plekken)}</p></div></div>
      <ol class="tr-plekken" role="list">${s.lijst.map(p => {
        if (!p.bezig) return h`<li class="tr-plek tr-plek--vrij"><span class="tr-plek__nr">${t.plek(p.plek)}</span><span class="tr-plek__wat"><b>${t.vrij}</b><span class="kleur-2">${t.vrijSub}</span></span></li>`;
        const b = p.bezig;
        let na = b.klaar;
        const rij = p.wachtrij.map(q => { const duur = V ? V.duur(q.naar - 1, tr) * 1000 : 0; na += duur; return { q, tot: na }; });
        return h`<li class="tr-plek">
          <span class="tr-plek__nr">${t.plek(p.plek)}</span>
          <span class="tr-plek__wat"><b>${t.bezig(t.namen[b.vaardigheid], b.naar)}</b>
            <span class="tr-plek__tijd"><span class="tr-plek__teller">${OW.tot(b.klaar)}</span><span class="kleur-2">${t.tot(OW.tijd.klok(b.klaar))}</span></span>
            <span class="tr-balk" aria-hidden="true"><i ${OW.cdBalk(b.start, b.klaar)}></i></span>
            ${rij.map(r => h`<span class="tr-plek__rij">${ico('klok', 'ico ico--s')}${t.inRij(t.namen[r.q.vaardigheid], r.q.naar, OW.tijd.klok(r.tot))}</span>`)}
          </span></li>`;
      })}</ol>`;
  }

  // ---------------------------------------------------------------- vaardigheden
  function vaardigHtml(t, d) {
    const s = plekkenStand(d);
    const zwart = +geld().zwart || 0;
    return h`<div class="sectie__kop"><h2>${t.vaardighedenTitel}</h2></div>
      <p class="kleur-2 tr-zin">${t.vaardighedenZin}</p>
      ${s.vol ? h`<p class="tipvak tr-vol" id="tr-vol">${ico('klok')}<span class="tipvak__tekst">${met(t.redenVol, OW.tot(s.eerst || OW.nu()))}</span></p>` : ''}
      <ul class="lijst tr-vaardig">${d.vaardigheden.map(v => {
        const max = v.gepland >= v.max;
        const teWeinig = !max && v.prijs > zwart;
        const reden = max ? t.redenMax : s.vol ? '' : teWeinig ? t.redenTeWeinig(euro(zwart, 'bezit'), euro(v.prijs)) : '';
        const id = 'tr-' + v.id;
        const uitAan = reden || s.vol;
        return h`<li class="tr-v">
          <span class="rij__icoon rij__icoon--geld tr-v__ico">${ico(ICO[v.id] || 'halter')}</span>
          <div class="tr-v__tekst">
            <span class="tr-v__titel"><b>${t.namen[v.id]}</b><span class="tr-v__niveau">${t.niveau(v.niveau, v.max)}${v.gepland > v.niveau ? t.gepland(v.gepland) : ''}</span></span>
            <span class="rij__sub">${t.effect[v.id]}</span>
            <span class="meter meter--dun meter--geld tr-v__meter" aria-hidden="true"><i style="--w:${(v.niveau / v.max).toFixed(3)}"></i></span>
          </div>
          <div class="tr-v__actie">
            ${max ? '' : h`<button type="button" class="knop tr-knop" data-actie="trainen-start" data-arg="${v.id}"${uitAan ? OW.ruw(` aria-disabled="true" aria-describedby="${reden ? id : 'tr-vol'}"`) : ''}>
              <b>${s.vrij || s.vol ? t.trainKnop(duurKort(v.duurS)) : t.inRijKnop(duurKort(v.duurS))}</b><small>${euro(v.prijs)}</small></button>`}
            ${reden ? h`<p class="tr-reden" id="${id}">${reden}</p>` : ''}
          </div></li>`;
      })}</ul>`;
  }

  // ---------------------------------------------------------------- bijkomen (opkikkers)
  function kikkerStand(d) {
    const R = OW.bronnen;
    const nu = OW.nu();
    const o = d.opkikkers;
    const zwart = +geld().zwart || 0;
    return o.soorten.map(k => {
      const def = R && R.opkikker ? R.opkikker(k.id) : null;
      const en = def && def.en ? def.en : k.energie;            // de volle waarde; de server knipt hem af op het dagmaximum
      let reden = null, tot = 0;
      if (inCel()) reden = 'cel';
      else if (zhTot()) reden = 'ziekenhuis';
      else if (k.wachtTot && k.wachtTot > nu) { reden = 'wacht'; tot = k.wachtTot; }
      else if (k.perDag && k.vandaag >= k.perDag) reden = 'perDag';
      else if (def && def.en && o.vandaag + def.en > o.max + 1e-9) reden = 'dagMax';
      else if (!(k.energie > 0)) reden = def && def.en ? 'dagMax' : 'tankVol';
      else if (k.prijs > zwart) reden = 'teWeinig';
      return { k, en: Math.round(en), reden, tot, zwart };
    });
  }

  function kikkerReden(t, d, r) {
    switch (r.reden) {
      case 'cel': return t.redenCel;
      case 'ziekenhuis': return t.redenZiekenhuis;
      case 'wacht': return met(t.redenWacht, OW.tot(r.tot));
      case 'perDag': return t.redenPerDag(r.k.vandaag);
      case 'dagMax': return t.redenDagMax(d.opkikkers.max, Math.floor(d.opkikkers.vandaag), r.en);
      case 'tankVol': return t.redenTankVol;
      case 'teWeinig': return t.redenTeWeinig(euro(r.zwart, 'bezit'), euro(r.k.prijs));
      default: return '';
    }
  }

  function kikkersLijst(t, d, voor) {
    const stand = kikkerStand(d);
    const alle = stand.length && (stand[0].reden === 'cel' || stand[0].reden === 'ziekenhuis') ? kikkerReden(t, d, stand[0]) : '';
    return h`${alle ? h`<p class="tipvak tr-vol" id="${voor}-alle">${ico('tralies')}<span class="tipvak__tekst">${alle}</span></p>` : ''}<ul class="lijst tr-kikkers">${stand.map(r => {
      const k = r.k, id = voor + '-' + k.id, thuis = k.id === 'thuis';
      const algemeen = r.reden === 'cel' || r.reden === 'ziekenhuis';
      const reden = algemeen ? '' : kikkerReden(t, d, r);
      const uitAan = !!r.reden;
      return h`<li class="tr-v tr-kikker">
        <span class="rij__icoon rij__icoon--energie tr-v__ico">${ico(KIKKER_ICO[k.id] || 'energie')}</span>
        <div class="tr-v__tekst"><b class="tr-v__titel">${t.kikkers[k.id]}</b>
          <span class="rij__sub">${thuis ? t.thuisSub(Math.round(k.energie)) : t.kikkerSub(r.en, k.perDag, k.vandaag)}</span></div>
        <div class="tr-v__actie">
          <button type="button" class="knop tr-knop" data-actie="trainen-kikker" data-arg="${k.id}"${uitAan ? OW.ruw(` aria-disabled="true" aria-describedby="${reden ? id : voor + '-alle'}"`) : ''}>
            <b>${thuis ? t.thuisKnop : t.nemenKnop(euro(k.prijs))}</b></button>
          ${reden ? h`<p class="tr-reden" id="${id}">${reden}</p>` : ''}
        </div></li>`;
    })}</ul>`;
  }

  function bijkomenHtml(t, d) {
    const o = d.opkikkers;
    return h`<div class="kaart__kop"><div><h2 class="kaart__titel">${t.bijkomenTitel}</h2><p class="kaart__sub">${t.bijkomenZin(o.max)}</p></div></div>
      <div class="tr-dag"><div class="meter__rij"><span>${t.vandaag(Math.floor(o.vandaag), o.max)}</span></div>
        <span class="meter meter--energie" aria-hidden="true"><i style="--w:${Math.min(1, o.vandaag / o.max).toFixed(3)}"></i></span></div>
      ${kikkersLijst(t, d, 'tk')}`;
  }
  function kikkerSleutel(d) {
    if (!d) return 0;
    return [JSON.stringify(d.opkikkers), +geld().zwart || 0, inCel(), !!zhTot(), kikkerStand(d).map(r => r.reden).join(',')];
  }

  // ---------------------------------------------------------------- per lidmaatschap (feiten, altijd)
  function tabelHtml(t) {
    const LID = regels('lid'), V = regels('vaardigheid');
    if (!LID || !V) return '';
    const mijn = tier();
    const max = (V.TRAINING && V.TRAINING.NIVEAU_MAX) || 25;
    return h`<h2 class="sectie__kop">${t.perLidTitel}</h2>
      <div class="tabel-wrap"><table class="tabel tabel--stapel tr-tabel"><caption class="vh">${t.perLidOnderschrift}</caption>
        <thead><tr>${t.kolommen.map((k, i) => h`<th scope="col" class="${i ? 'r' : ''}">${k}</th>`)}</tr></thead>
        <tbody>${TIERS.map((x, i) => h`<tr class="${x === mijn ? 'is-jij' : ''}">
          <th scope="row">${t.lidNamen[i]}${x === mijn ? h` <span class="chip chip--messing tr-jij">${t.jijHebt}</span>` : ''}</th>
          <td class="r" data-k="${t.kolommen[1]}">${LID.trainingPlekken[x]}</td><td class="r" data-k="${t.kolommen[2]}">${LID.trainingWachtrij[x]}</td>
          <td class="r tr-tabel__duur" data-k="${t.kolommen[3]}">${t.duurBereik(duurKort(V.duur(0, x)), duurKort(V.duur(max - 1, x)))}</td></tr>`)}</tbody></table></div>`;
  }

  // ---------------------------------------------------------------- één rustige regel over het lidmaatschap
  function lidRegel(d) {
    const mijn = tier();
    if (!d || mijn === 'hr' || !OW.aanbod || !regels('vaardigheid')) return null;
    const j = jus();
    if (!OW.aanbod.mag('trainen', { sinds: j.account_sinds, arrestatie: Math.max(+j.arrestatie || 0, +j.cel_sinds || 0) })) return null;
    // het niveau dat nu loopt, anders de eerstvolgende van de goedkoopste vaardigheid
    const s = plekkenStand(d);
    const loopt = s.lijst.find(p => p.bezig);
    const n = loopt ? loopt.bezig.naar - 1 : Math.min(...d.vaardigheden.filter(v => v.gepland < v.max).map(v => v.gepland));
    if (!isFinite(n)) return null;
    const V = regels('vaardigheid');
    return { tier: mijn, vip: V.duur(n, 'vip'), hr: V.duur(n, 'hr') };
  }

  // ---------------------------------------------------------------- de pagina Trainen en bijkomen
  OW.pagina('jij-trainen', {
    pad: '/game/jij/trainen', titel: 'Trainen en bijkomen',
    bouw(root, p) {
      p.ui.begin = OW.nu();
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="stapel stapel--ruim trainen">
          <header class="paginakop"><div><a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}Jij</a><h1 tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div></header>
          <div class="kolommen">
            <div class="stapel">
              <div data-vak="tr-zh"></div>
              <section class="kaart tr-plekkaart" data-vak="tr-plekken" aria-labelledby="tr-plekken-t"></section>
              <div data-vak="tr-lid"></div>
              <section class="stapel stapel--klein" data-vak="tr-vaardig"></section>
            </div>
            <div class="stapel">
              <section class="kaart tr-bijkomen" data-vak="tr-bijkomen"></section>
              <section class="stapel stapel--klein" data-vak="tr-tabel"></section>
            </div>
          </div></div>`;
      });

      const laden = t => (gd.fout && !gd.data
        ? h`<div class="foutvak">${ico('info')}<div class="stapel stapel--klein"><p>${t.fout}</p><button type="button" class="knop knop--klein" data-actie="trainen-opnieuw">${t.opnieuw}</button></div></div>`
        : h`<div class="tr-laden" aria-busy="true"><span class="vh">${t.laden}</span><span class="skelet tr-laden__balk"></span><span class="skelet tr-laden__balk"></span><p class="tr-laden__traag kleur-2">${t.traag}</p></div>`);

      p.vak('tr-plekken', () => {
        const d = gd.data;
        if (!d) return ['laden', !!gd.fout, !!TX()];
        // klaar terwijl je kijkt: één keer opnieuw ophalen per eindtijd
        const nu = OW.nu();
        const klaar = (d.plekken || []).reduce((m, x) => (x.bezig && x.bezig.klaar <= nu ? Math.max(m, x.bezig.klaar) : m), 0);
        return [JSON.stringify(d.plekken), JSON.stringify(d.max), tier(), klaar, !!TX()];
      }, () => {
        const t = TX(), d = gd.data;
        if (!t) return '';
        if (!d) return laden(t);
        const nu = OW.nu();
        const klaar = (d.plekken || []).reduce((m, x) => (x.bezig && x.bezig.klaar <= nu ? Math.max(m, x.bezig.klaar) : m), 0);
        if (klaar && p.ui.opgehaaldVoor !== klaar) { p.ui.opgehaaldVoor = klaar; setTimeout(() => haal().catch(() => {}), 0); }
        return plekkenHtml(t, d);
      });
      p.vak('tr-vaardig', () => {
        const d = gd.data;
        if (!d) return 0;
        const s = plekkenStand(d);
        return [JSON.stringify(d.vaardigheden), s.vrij, s.vol, s.eerst, +geld().zwart || 0, (geld().rang || 0) >= d.vanafRang, !!TX()];
      }, () => {
        const t = TX(), d = gd.data;
        if (!t || !d) return '';
        const rang = +geld().rang || 0;
        if (rang < d.vanafRang) {
          const R = regels('rangen');
          const nodig = R ? Math.max(0, R.RANGEN[d.vanafRang].xp - (+geld().xp || 0)) : 0;
          return h`<div class="kaart leeg"><span class="leeg__ico">${ico('slot')}</span><h2 class="leeg__titel">${t.rangTitel}</h2><p>${t.rangTekst(nodig)}</p>
            <a class="knop" href="/game/straat/klussen" data-nav>${t.naarKlussen}</a></div>`;
        }
        return vaardigHtml(t, d);
      });
      p.vak('tr-bijkomen', () => (gd.data ? kikkerSleutel(gd.data) : ['laden', !!TX()]), () => {
        const t = TX(), d = gd.data;
        if (!t) return '';
        return d ? bijkomenHtml(t, d) : h`<h2 class="kaart__titel">${t.bijkomenTitel}</h2>${laden(t)}`;
      });
      p.vak('tr-tabel', () => [tier(), !!TX()], () => { const t = TX(); return t ? tabelHtml(t) : ''; });
      p.vak('tr-zh', () => [zhTot(), +geld().bank || 0, !!TX()], () => {
        const t = TX(), tot = zhTot();
        if (!t || !tot) return '';
        const R = OW.bronnen;
        const prijs = (bron().ziekenhuis && bron().ziekenhuis.ontslag) || (R && R.ontslag ? R.ontslag({ rang: +geld().rang || 0 }) : 0);
        const kan = (+geld().bank || 0) >= prijs;
        return h`<section class="kaart tr-zh stapel stapel--klein"><h2 class="kaart__titel">${t.ziekenhuisTitel}</h2>
          <p>${met(t.ziekenhuisTekst, OW.tot(tot))}</p>
          <div><button type="button" class="knop" data-actie="trainen-ontslag"${kan ? '' : OW.ruw(' aria-disabled="true"')}>${t.ontslagKnop(euro(prijs))}</button></div></section>`;
      });
      p.vak('tr-lid', () => { const r = lidRegel(gd.data); return r ? [r.tier, r.vip, r.hr, !!TX()] : 0; }, () => {
        const t = TX(), r = lidRegel(gd.data);
        if (!t || !r) return '';
        return h`<p class="lidregel">${ico('kroon', 'ico ico--s')}<span>${r.tier === 'vip' ? t.lidVip(duurKort(r.hr)) : t.lidGratis(duurKort(r.vip), duurKort(r.hr))}</span>
          <a class="link" href="/game/jij/lid" data-nav>${t.lidKnop}</a>
          <button type="button" class="knop knop--klein knop--stil" data-actie="aanbod-weg" data-arg="trainen">${t.lidWeg}</button></p>`;
      });

      haal().catch(() => {});
      if (OW.gezocht) OW.gezocht.haal().catch(() => {});
    }
  });

  // ---------------------------------------------------------------- acties (ook vanuit het energieblad)
  function uit(el) { return el && el.getAttribute('aria-disabled') === 'true'; }
  OW.actie('trainen-start', async (arg, el) => {
    const t = TX();
    if (uit(el)) { const r = document.getElementById(el.getAttribute('aria-describedby') || ''); if (r) OW.melding(r.textContent, 'fout'); return; }
    const a = neem(await OW.api.post('/api/training/start', { vaardigheid: String(arg) }));
    const b = a && a.besteld;
    if (b) OW.meld({ soort: 'info', titel: b.klaar ? t.begonnen(t.namen[b.vaardigheid], b.naar, OW.tijd.klok(b.klaar)) : t.wachtrij(t.namen[b.vaardigheid], b.naar), ico: ICO[b.vaardigheid] || 'halter' });
  });
  OW.actie('trainen-kikker', async (arg, el) => {
    const t = TX();
    if (uit(el)) { const r = document.getElementById(el.getAttribute('aria-describedby') || ''); if (r) OW.melding(r.textContent, 'fout'); return; }
    const a = neem(await OW.api.post('/api/training/opkikker', { soort: String(arg) }));
    const g = a && a.genomen;
    if (g) OW.meld({ soort: 'winst', titel: t.genomen(t.kikkers[g.soort], Math.round(g.energie)), ico: 'energie' });
  });
  OW.actie('trainen-ontslag', async (arg, el) => {
    if (uit(el)) return;
    const a = await OW.api.post('/api/justitie/ziekenhuis', {});
    if (a && a.betaald) OW.meld({ soort: 'info', titel: TX().ontslagen, ico: 'hart' });
  });
  OW.actie('trainen-opnieuw', () => haal());

  // ---------------------------------------------------------------- het energieblad (vervangt het eenvoudige venster van de schil)
  OW.actie('schil-energie', (arg, el) => {
    const t = TX();
    if (!t) return;
    let weg = null;
    OW.venster({
      titel: t.energieTitel, opener: el, klasse: 'blad--energie',
      inhoud: doos => {
        doos.textContent = t.laden;              // het venster verbergt een lege doos; het vak tekent meteen erna
        weg = OW.vak(doos, () => {
          const e = OW.schil && OW.schil.energieNu ? OW.schil.energieNu() : null;
          return [e ? e.e : -1, e ? e.tank : 0, e && e.volOm ? Math.round(e.volOm / 60000) : 0, bron().uitgerust || 0, inCel(), gd.data ? JSON.stringify(kikkerSleutel(gd.data)) : 'laden'];
        }, () => {
          const e = (OW.schil && OW.schil.energieNu && OW.schil.energieNu()) || { e: 0, tank: 0 };
          const pot = +bron().uitgerust || 0;
          return h`<div class="stapel">
            <div><div class="meter__rij"><span>${t.energieTitel}</span><b>${t.energieStand(e.e, e.tank)}</b></div>
              <span class="meter meter--energie meter--dik" aria-hidden="true"><i style="--w:${e.tank ? Math.min(1, e.e / e.tank).toFixed(3) : 0}"></i></span></div>
            <p>${e.volOm ? t.energieVol(OW.tijd.klok(e.volOm)) : t.energieIsVol}${inCel() ? ' ' + t.energieCel : ''}</p>
            ${pot > 0 ? h`<p class="kleur-2">${t.uitgerust(pot)}</p>` : ''}
            <h3 class="tr-blad__kop">${t.bijkomenTitel}</h3>
            ${gd.data ? h`<p class="kleur-2">${t.vandaag(Math.floor(gd.data.opkikkers.vandaag), gd.data.opkikkers.max)}</p>${kikkersLijst(t, gd.data, 'eb')}`
              : h`<p class="kleur-2">${t.laden}</p>`}
          </div>`;
        });
      },
      knoppen: [{ tekst: t.naarBijkomen, soort: 'hoofd', doe: () => OW.ga('/game/jij/trainen') }],
      bijSluiten: () => { if (weg) weg(); }
    });
    haal().catch(() => {});
  });

  // ---------------------------------------------------------------- Jij (de lijst)
  function jijRijen(t) {
    const P = (OW.schil && OW.schil.PLEKKEN || []).find(x => x.id === 'jij');
    const ICONEN = { uitrusting: 'hanger', trainen: 'halter', familie: 'familie', ranglijst: 'trofee', lid: 'kroon', instellingen: 'tandwiel' };
    const sub = P ? P.sub : [];
    return sub.map(([id, naam, naar]) => {
      let tekst = t.jij.rijen[id];
      let chip = null;
      if (id === 'lid') tekst = t.jij.rijen.lid[(w.T && w.T.tier) || 0];
      if (id === 'trainen' && gd.data) {
        const bezig = (gd.data.plekken || []).filter(x => x.bezig);
        const nu = OW.nu();
        if (bezig.some(x => x.bezig.klaar <= nu)) chip = t.jij.trainenKlaar;
        else if (bezig.length) tekst = t.jij.trainenBezig(bezig.length, OW.tijd.klok(Math.min(...bezig.map(x => x.bezig.klaar))));
      }
      return { id, naam, naar, ico: ICONEN[id] || 'jij', tekst, chip, woorden: t.jij.zoekwoorden[id] || '' };
    });
  }

  function rijHtml(r, kleur) {
    return h`<li><a class="rij" href="${r.naar}" data-nav>
      <span class="rij__icoon${kleur ? ' rij__icoon--' + kleur : ''}">${ico(r.ico)}</span>
      <span class="rij__tekst"><span class="rij__titel">${r.naam}</span>${r.tekst ? h`<span class="rij__sub">${r.tekst}</span>` : ''}</span>
      ${r.chip ? h`<span class="chip ${r.chipKlasse || 'chip--geld'}">${r.chip}</span>` : ''}
      ${r.pijl === false ? '' : ico('pijl-r', 'ico rij__pijl')}</a></li>`;
  }

  OW.pagina('jij', {
    pad: '/game/jij', titel: 'Jij',
    bouw(root, p) {
      p.ui.q = '';
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="stapel stapel--ruim jij midden">
          <header class="paginakop"><div><h1 tabindex="-1">${t.jij.titel}</h1><p>${t.jij.zin}</p></div></header>
          <div class="jij__zoek"><label class="vh" for="jij-zoek">${t.jij.zoekLabel}</label>${ico('zoek')}
            <input class="invoer" id="jij-zoek" type="search" autocomplete="off" placeholder="${t.jij.zoek}" data-actie-input="jij-zoek"></div>
          <div class="stapel" data-vak="jij-lijst"></div></div>`;
      });
      p.vak('jij-lijst', () => [p.ui.q, gd.data ? JSON.stringify(gd.data.plekken) : '', (w.T && w.T.tier) || 0, !!TX()], () => {
        const t = TX();
        if (!t) return '';
        const q = p.ui.q.trim().toLowerCase();
        const past = r => !q || (r.naam + ' ' + (r.tekst || '') + ' ' + (r.woorden || '')).toLowerCase().includes(q);
        const hoofd = jijRijen(t).filter(past);
        const gratis = !((w.T && w.T.tier) || 0);
        const onder = [
          { id: 'stad', naam: t.jij.stad, naar: '/stad', ico: 'stad', tekst: t.jij.stadSub, chip: gratis ? 'VIP' : null, chipKlasse: 'chip--vip', woorden: 'pixelstad stad' },
          { id: 'verhaal', naam: t.jij.verhaal, naar: '/verhaal/start', ico: 'boek', tekst: t.jij.verhaalSub, woorden: 'verhaal bezorger' },
          { id: 'hulp', naam: t.jij.hulp, naar: '/hulp', ico: 'info', tekst: t.jij.hulpSub, woorden: 'hulp contact spelregels' }
        ].filter(past);
        const extra = q ? t.jij.extra.filter(x => past({ naam: x.naam, woorden: x.woorden })).map(x => ({ id: x.naam, naam: x.naam, naar: x.naar, ico: x.ico })) : [];
        if (!hoofd.length && !onder.length && !extra.length) {
          return h`<div class="kaart leeg"><span class="leeg__ico">${ico('zoek')}</span><h2 class="leeg__titel">${t.jij.niets(p.ui.q.trim())}</h2><p>${t.jij.nietsTekst}</p></div>`;
        }
        // stad en verhaal zijn echte paginaladingen buiten /game: geen data-nav
        const los = r => OW.ruw(rijHtml(r).html.replace(' data-nav>', '>'));
        return h`${hoofd.length || extra.length ? h`<ul class="lijst">${hoofd.map(r => rijHtml(r, r.id === 'trainen' ? 'geld' : r.id === 'uitrusting' ? 'messing' : ''))}${extra.map(r => rijHtml(r))}</ul>` : ''}
          ${onder.length ? h`<ul class="lijst">${onder.map(los)}</ul>` : ''}`;
      });
      p.actie('jij-zoek', (arg, el) => { p.ui.q = String((el && el.value) || '').slice(0, 40); });
      haal().catch(() => {});
    }
  });
})(globalThis);
