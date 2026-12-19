/* ui/gezocht.js (M1-25, ontwerp 03 §3.4, §3.6 en §4.10, 01 §7.1, adviezen 03-ui/09 en 10): het gezocht-blad, de controle
 * en de ene regel over het lidmaatschap.
 *
 *   OW.gezocht.open(opener)  het blad achter de sterren in de HUD (de schil roept dit aan bij een tik op Gezocht): sterren
 *                            met hun woord, hittemeter met hoe snel hij zakt, wat elke ster doet, Onderduiken (15, 30, 60
 *                            of 120 minuten met prijs en hitte), Omkopen (alleen bij een controle; daarbuiten wat het kost)
 *                            en beslag
 *   OW.gezocht.haal()        GET /api/justitie (hooguit één tegelijk); het antwoord zet T.bron en T.justitie
 *   OW.gezocht.ondergedoken() eindtijd (ms) als je ondergedoken bent, anders 0
 *   OW.gezocht.controle()    het venster van een open controle (Meewerken, Omkopen). Gaat vanzelf open zodra T.justitie
 *                            een controle heeft, niet tijdens een minigame en niet over een ander venster heen
 *   OW.aanbod.mag(plek, o)   mag de regel over het lidmaatschap hier staan? Advies 03-ui/09 §3.4: hooguit één plek per
 *                            speldag, niet in de eerste drie dagen, niet binnen 15 minuten na een arrestatie of een
 *                            mislukte klus, niet tijdens een minigame, niet voor High roller, niet meer na drie keer Niet nu
 *                            op die plek. o = { sinds (account aangemaakt, ms), arrestatie (ms), verlies (ms) }
 *   OW.aanbod.weg(plek)      Niet nu: vandaag niet meer op deze plek; telt mee voor de drie keer
 *   OW.aanbod.verlies(t)     een andere pagina meldt een verlies of mislukte klus (dan 15 minuten geen regel)
 *
 * Alles wat iets kost, komt van de server (T.justitie.keuzes); de browser rekent geen prijs zelf uit. Teksten uit
 * teksten/bajes.js (OW.teksten.bajes). Een afteller is een [data-tot] van kern/klok.js; het blad tekent alleen opnieuw als
 * de hitte een heel punt zakt of de server iets nieuws stuurde.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.bajes) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'kosten' });
  const MIN = 60 * 1000;
  // een tekst met een afteller of bedrag erin: de teksten zijn van ons, de ingevulde waarden worden ge-escapet
  const met = (f, ...a) => OW.ruw(f(...a.map(x => (x instanceof OW.Ruw ? x.html : OW.esc(x)))));

  // ---------------------------------------------------------------- tijd in een zin: "2 minuten", "1:36"
  function duurZin(s) {
    s = Math.round(s);
    if (s % 60 === 0) { const m = s / 60; return m === 1 ? '1 minuut' : m + ' minuten'; }
    return OW.tijd.duur(s * 1000);
  }

  // ---------------------------------------------------------------- toestand uit T (alleen lezen)
  const jus = () => (w.T && w.T.justitie) || {};
  const bron = () => (w.T && w.T.bron) || {};
  const tier = () => ['gratis', 'vip', 'hr'][(w.T && w.T.tier) || 0] || 'gratis';
  function hitteS() {
    const k = jus().keuzes;
    if (k && k.hitteMinS) return k.hitteMinS;
    const T_ = OW.regels && OW.regels.tijden;
    return T_ ? T_.duur('hitte', tier()) : 120;
  }
  // hitte nu: de waarde van de server, min wat er sindsdien vanzelf afging
  function hitteNu() {
    const b = bron();
    if (typeof b.hitte !== 'number') return 0;
    const sinds = Math.max(0, OW.nu() - (b.nu || OW.nu()));
    return Math.max(0, b.hitte - sinds / 1000 / hitteS());
  }
  const GRENZEN = () => (OW.bronnen && OW.bronnen.B && OW.bronnen.B.STERREN) || [20, 40, 60, 80, 95];
  function sterren(hNu) { let n = 0; GRENZEN().forEach((g, i) => { if (hNu >= g) n = i + 1; }); return n; }
  function ondergedoken() { const t = +jus().ondergedoken || 0; return t > OW.nu() ? t : 0; }
  function controleOpen() { const c = jus().controle; return c && c.tot > OW.nu() ? c : null; }
  const inCel = () => { const c = bron().cel; return !!(c && c.tot > OW.nu()); };

  // ---------------------------------------------------------------- ophalen (één tegelijk)
  let bezig = null;
  function haal() {
    if (!bezig) bezig = OW.api.get('/api/justitie').finally(() => { bezig = null; });
    return bezig;
  }

  // ---------------------------------------------------------------- wat de hitte nu doet (regels uit gedeeld/regels/kans.js)
  // kans: punten eraf bij een klus van je eigen rang; pak: hoeveel keer zo vaak je bij een mislukte klus wordt opgepakt
  // (alleen bij vier sterren of meer, en op de lage rangen niet of minder)
  function effect(hNu, n) {
    const R = OW.regels || {}, K = R.kans;
    if (!K || !K.hitteKans) return { kans: Math.min(20, Math.floor(hNu / 5)), pak: 1 };
    const xp = (w.T && w.T.tegoed && +w.T.tegoed.xp) || 0;
    const rang = R.rangen ? R.rangen.stand(xp).rang : 0;
    const kans = Math.round(K.hitteKans(hNu, rang));
    let pak = 1;
    const k = R.misdaden && R.misdaden.KLUSSEN.filter(x => x.rang <= rang && x.pak > 0).sort((a, b) => b.rang - a.rang)[0];
    if (k && n >= 4) {
      const p = K.pakkans({ klus: k, overslaan: true });
      const d = K.laagDeel(k.rang);
      if (p > 0) pak = (p + (1 - p) * d) / p;
    }
    return { kans, pak };
  }

  // ---------------------------------------------------------------- het blad
  function sterrenHtml(n, groot) {
    return h`<span class="sterren${groot ? ' sterren--groot' : ''}" data-n="${n}" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => h`<i class="${i <= n ? 'aan' : ''}"></i>`)}</span>`;
  }

  function bladHtml() {
    const t = TX();
    if (!t) return h`<p class="kleur-2">${''}</p>`;
    const hNu = hitteNu(), hp = Math.ceil(hNu - 1e-9), n = sterren(hNu), s = hitteS(), nu = OW.nu();
    const k = jus().keuzes || null;
    const zwart = (w.T && w.T.tegoed && +w.T.tegoed.zwart) || 0;
    const grens = n ? GRENZEN()[n - 1] : 0;
    // wanneer de volgende ster eraf is en wanneer niemand je meer zoekt (op de klok van het spel)
    const sterTot = n ? nu + Math.max(0, hNu - grens + 0.001) * s * 1000 : 0;
    const nulTot = hNu > 0 ? nu + hNu * s * 1000 : 0;
    // wat de hitte nu doet, met de regels van het spel (gedeeld/regels/kans.js; speeltest eenvoud punt 28)
    const eff = effect(hNu, n);
    const kansMin = eff.kans;
    const onder = ondergedoken();
    const controle = controleOpen();

    const duiken = !k ? h`<p class="kleur-2 gezocht__laden">${t.keuzesLaden}</p>` :
      inCel() ? h`<p class="kleur-2">${t.onderduikCel}</p>` :
      onder ? h`<p class="chip chip--energie">${ico('klok')}<span>${met(t.ondergedoken, OW.tot(onder))}</span></p>` :
      hp <= 0 ? h`<p class="kleur-2">${t.geenHitte}</p>` :
      h`<ul class="gezocht__duiken" role="list">${k.onderduiken.map(o => {
        const kan = o.prijs <= zwart;
        return h`<li><button type="button" class="knop gezocht__duik" data-actie="gezocht-duik" data-arg="${o.minuten}"${kan ? '' : OW.ruw(' aria-disabled="true"')} aria-describedby="duik-${o.minuten}">
          <b>${t.onderduikKnop(o.minuten)}</b><small id="duik-${o.minuten}">${kan ? t.onderduikSub(euro(o.prijs), o.hitte) : t.onderduikTeWeinig(euro(zwart, 'bezit'), euro(o.prijs))}</small></button></li>`;
      })}</ul>`;

    return h`<div class="gezocht stapel">
      <div class="gezocht__kop">
        ${sterrenHtml(n, true)}
        <b class="gezocht__woord">${t.sterren(n, t.woorden[n])}</b>
      </div>
      <div>
        <div class="meter__rij"><span>${t.hitte(hp)}</span></div>
        <span class="meter meter--gezocht meter--dik" aria-hidden="true"><i style="--w:${(hNu / 100).toFixed(3)}"></i></span>
      </div>
      ${kansMin || eff.pak > 1.05 ? h`<ul class="gezocht__nu" role="list">
        ${kansMin ? h`<li>${ico('kans', 'ico ico--s')}<span>${t.kansMin(kansMin)}</span></li>` : ''}
        ${eff.pak > 1.05 ? h`<li>${ico('boeien', 'ico ico--s')}<span>${t.pakKeer(eff.pak.toFixed(1).replace('.', ','))}</span></li>` : ''}
      </ul>` : ''}
      ${n || nulTot ? h`<div class="gezocht__wacht">${ico('klok', 'ico ico--s')}<span>${n ? met(t.sterMinder, OW.tot(sterTot)) : met(t.nulOver, OW.tot(nulTot))} ${t.zakt(duurZin(s))}</span>
        <a class="knop knop--klein" href="/game/jij/trainen" data-nav>${t.wachtKnop}</a></div>` : ''}
      ${controle ? h`<div class="tipvak gezocht__controle">${ico('gezocht')}<p class="tipvak__tekst"><b>${t.controleTitel}</b> ${met(t.controleTot, OW.tot(controle.tot))}</p>
        <button type="button" class="knop knop--klein" data-actie="gezocht-controle">${t.controleTitel}</button></div>` : ''}
      <section class="stapel stapel--klein" aria-labelledby="gz-duik">
        <h3 id="gz-duik" class="gezocht__h">${t.onderduikenTitel}</h3>
        <p class="kleur-2">${t.onderduikenUitleg}</p>
        ${duiken}
      </section>
      <details class="gezocht__meer">
        <summary>${t.sterUitlegTitel}</summary>
        <ol class="gezocht__sterren">${t.sterUitleg.map((z, i) => h`<li class="${i + 1 === n ? 'is-nu' : ''}">${sterrenHtml(i + 1)}<span>${z}</span></li>`)}</ol>
        <p class="kleur-2">${k ? t.omkopenUitleg(euro(k.omkopen.prijs), k.omkopen.sterren) : ''} ${t.omkopenKans}</p>
        <p class="kleur-2">${t.beslagTekst}</p>
      </details>
    </div>`;
  }

  // sleutel van het blad: alleen als de hitte een heel punt zakt of de server iets nieuws stuurde
  function bladSleutel() {
    const hNu = hitteNu();
    const s = hitteS();
    const b = bron();
    // wekker op het moment dat de hitte het volgende hele punt zakt
    if (hNu > 0 && typeof b.hitte === 'number') {
      const frac = hNu - Math.floor(hNu - 1e-9);
      OW.wekker(OW.nu() + Math.max(200, frac * s * 1000 + 50));
    }
    return [Math.ceil(hNu - 1e-9), JSON.stringify(jus()), (w.T && w.T.tegoed && w.T.tegoed.zwart) || 0, !!TX(), inCel(), ondergedoken() > 0, !!controleOpen()];
  }

  function open(opener) {
    const t = TX();
    let weg = null;
    const v = OW.venster({
      titel: t ? t.gezochtTitel : 'Gezocht', opener, klasse: 'blad--gezocht',
      inhoud: doos => { OW.morph(doos, String(bladHtml())); weg = OW.vak(doos, bladSleutel, bladHtml); },
      knoppen: [{ tekst: 'Sluiten', soort: 'stil' }],
      bijSluiten: () => { if (weg) weg(); }
    });
    haal().catch(() => { /* het blad toont wat T al weet */ });
    return v;
  }

  OW.actie('gezocht-duik', async (arg, el) => {
    const t = TX();
    const minuten = +arg;
    const o = (jus().keuzes && jus().keuzes.onderduiken || []).find(x => x.minuten === minuten);
    const zwart = (w.T && w.T.tegoed && +w.T.tegoed.zwart) || 0;
    if (o && o.prijs > zwart) { OW.melding(t.onderduikTeWeinig(euro(zwart, 'bezit'), euro(o.prijs)), 'fout'); return; }
    const a = await OW.api.post('/api/justitie/onderduiken', { minuten });
    if (a && a.ondergedoken) OW.meld({ soort: 'info', titel: t.ondergedokenMelding(minuten), ico: 'klok' });
  });

  // ---------------------------------------------------------------- de controle
  let controleVenster = null;
  const getoond = new Set();             // eindtijden waarvoor het venster al vanzelf openging

  function controleHtml() {
    const t = TX(), c = controleOpen(), k = jus().keuzes;
    if (!t || !c || !k) return h`<p class="kleur-2">${t ? t.controleUitleg : ''}</p>`;
    const zwart = (w.T && w.T.tegoed && +w.T.tegoed.zwart) || 0;
    const kan = k.omkopen.prijs <= zwart;
    return h`<div class="stapel">
      <p class="cluster">${sterrenHtml(c.sterren, true)}<span class="kleur-2">${met(t.controleTot, OW.tot(c.tot))}</span></p>
      <div class="gezocht__keuzes">
        <button type="button" class="knop knop--groot gezocht__keuze" data-actie="gezocht-kies" data-arg="meewerken" aria-describedby="ck-mee">
          <b>${t.meewerkenKnop(euro(k.meewerken.boete))}</b><small id="ck-mee">${t.meewerkenSub}</small></button>
        <button type="button" class="knop knop--groot gezocht__keuze" data-actie="gezocht-kies" data-arg="omkopen" aria-describedby="ck-om"${kan ? '' : OW.ruw(' aria-disabled="true"')}>
          <b>${t.omkopenKnop(euro(k.omkopen.prijs))}</b><small id="ck-om">${kan ? (k.omkopen.kans >= 1 ? t.omkopenZeker : t.omkopenRisico) : t.onderduikTeWeinig(euro(zwart, 'bezit'), euro(k.omkopen.prijs))}</small></button>
      </div></div>`;
  }

  function controle(opener) {
    const t = TX();
    if (!t || !controleOpen()) return null;
    if (controleVenster) return controleVenster;
    let weg = null;
    controleVenster = OW.venster({
      titel: t.controleTitel, uitleg: t.controleUitleg, opener, vorm: 'midden', klasse: 'blad--controle',
      inhoud: doos => { OW.morph(doos, String(controleHtml())); weg = OW.vak(doos, () => [JSON.stringify(jus()), (w.T && w.T.tegoed && w.T.tegoed.zwart) || 0, !!controleOpen()], controleHtml); },
      bijSluiten: () => { if (weg) weg(); controleVenster = null; }
    });
    if (!jus().keuzes) haal().catch(() => {});
    return controleVenster;
  }

  OW.actie('gezocht-controle', (arg, el) => { if (OW.venster.open) OW.venster.open.sluit(); controle(el); });
  OW.actie('gezocht-kies', async (arg) => {
    const t = TX();
    const a = await OW.api.post('/api/justitie/controle', { keuze: arg === 'omkopen' ? 'omkopen' : 'meewerken' });
    if (controleVenster) controleVenster.sluit();
    const c = a && a.controle;
    if (!c) return;
    if (c.keuze === 'meewerken') OW.meld({ soort: 'info', titel: t.meegewerkt(euro(c.betaald)), ico: 'gezocht' });
    else if (c.gelukt) OW.meld({ soort: 'info', titel: t.omgekocht(euro(c.betaald)), ico: 'gezocht' });
    else {
      OW.aanbod.verlies(OW.nu());
      OW.meld({ soort: 'verlies', titel: t.omkopenMislukt, ico: 'boeien', alarm: true });
      OW.ga('/game/bajes');
    }
  });

  // vanzelf openen zodra er een controle is (een keuze nodig: het enige soort venster dat zelf opengaat, 03 §3.5)
  OW.klok.op(() => {
    const c = controleOpen();
    if (!c) { if (controleVenster) controleVenster.sluit(); return; }
    if (getoond.has(c.tot) || controleVenster || OW.venster.open || (w.MG && w.MG.bezig) || !OW.gestart) return;
    getoond.add(c.tot);
    controle(null);
  });

  // ---------------------------------------------------------------- de regel over het lidmaatschap (advies 03-ui/09 §3.4)
  const DAG_MS = 24 * 3600 * 1000;
  const RUST_MS = 15 * MIN;
  let laatsteVerlies = 0;
  const kaart = () => (w.S && w.S.ui ? (w.S.ui.uitleg = w.S.ui.uitleg || {}) : null);
  const vandaag = t => !!t && OW.tijd.dag(t) === OW.tijd.dag(OW.nu());

  const aanbod = OW.aanbod = OW.aanbod || {};
  aanbod.verlies = t => { laatsteVerlies = Math.max(laatsteVerlies, +t || OW.nu()); };
  aanbod.mag = function (plek, o) {
    o = o || {};
    const u = kaart(), nu = OW.nu();
    if (!u || tier() === 'hr' || (w.MG && w.MG.bezig)) return false;
    if ((u['aanbod:nietnu:' + plek] || 0) >= 3 || vandaag(u['aanbod:weg:' + plek])) return false;
    if (!(o.sinds > 0) || nu - o.sinds < 3 * DAG_MS) return false;
    const verlies = Math.max(laatsteVerlies, +o.arrestatie || 0, +o.verlies || 0, +jus().arrestatie || 0);
    if (verlies && nu - verlies < RUST_MS) return false;
    // al getoond vandaag op deze plek: dezelfde vermelding mag blijven staan; een andere plek vandaag: niet
    if (vandaag(u['aanbod:' + plek])) return true;
    for (const k of Object.keys(u)) if (/^aanbod:[a-z]+$/.test(k) && k !== 'aanbod:' + plek && vandaag(u[k])) return false;
    u['aanbod:' + plek] = Math.floor(nu);              // S verandert: de bewaarlaag slaat het mee op
    return true;
  };
  aanbod.weg = function (plek) {
    const u = kaart();
    if (!u) return;
    u['aanbod:weg:' + plek] = Math.floor(OW.nu());
    u['aanbod:nietnu:' + plek] = (u['aanbod:nietnu:' + plek] || 0) + 1;
    OW.na();
  };
  OW.actie('aanbod-weg', arg => aanbod.weg(String(arg || '')));

  // bij vier sterren of meer: wanneer er een ster af is (Misdaden zet dat bovenaan; speeltest eenvoud punt 28)
  function heet() {
    const hNu = hitteNu(), n = sterren(hNu);
    if (n < 4) return null;
    return { n, tot: OW.nu() + Math.max(0, hNu - GRENZEN()[n - 1] + 0.001) * hitteS() * 1000 };
  }
  OW.gezocht = { open, haal, ondergedoken, controle, duurZin, hitteNu, met, heet };
})(globalThis);
