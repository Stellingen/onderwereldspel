/* paginas/geld-bank.js (M2-14, ontwerp 03 §4.4, 01 §8 en §9.1 tot §9.3; eenvoudronde 19 december): Geld › Bank op
 * /game/geld/bank.
 *
 * Zoals in het oude spel staat bovenaan wat je hier kunt doen: de kop BANK in de kleur van de plek, je witte geld groot
 * (OW.geld.telling, dezelfde telling als HUD en Start) en de knoppen Storten, Opnemen, Vastzetten en Beleggen (de laatste
 * twee vanaf hun rang). Elke knop opent meteen het bedragblad (ui/bedragblad.js) met het veld klaar en de snelknoppen.
 * Daaronder twee delen: Rekeningen (spaarrekening, deposito's, de kluis thuis en lenen, compact) en In en uit (wat er
 * vanzelf binnenkomt en afgaat, en de boekingen; paginas/geld-stromen.js). Het oude adres /game/geld/stromen opent In en uit.
 *
 * De server beslist (server/routes/bank.js). Elke actie reageert meteen: het blad gaat dicht, de pagina toont het
 * voorlopige beeld (het bedrag staat al op zijn nieuwe plek, de kaart is gemarkeerd als "wordt verwerkt"), en het
 * antwoord van de server vervangt dat beeld. Lukt het niet, dan valt het beeld terug en zegt een melding waarom, in de
 * woorden van de server. De browser rekent alleen voor het voorlopige beeld en voor de maxima in het blad; de server
 * rekent opnieuw en heeft het laatste woord.
 *
 *   OW.bankbeeld.teken(canvas, {bord})   het sfeerbeeld van de Beurs (1200 × 330); bord: regels voor het koersbord [{code, d24}]
 *   OW.bank.haal()                       GET /api/bank (ook voor andere pagina's; zet T.wit voor de telling)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.bank) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'bezit' });
  const euroHtml = (c, o) => OW.ruw(OW.geld.html(c, Object.assign({ soort: 'bezit' }, o)));
  const pct = (x, d) => OW.geld.procent(x, { decimalen: d == null ? 2 : d });
  const DAG = 864e5;
  const regels = n => (OW.regels && OW.regels[n]) || null;
  const rang = () => +((w.T && w.T.tegoed && w.T.tegoed.rang) || 0);
  const rangNaam = r => { const R = regels('rangen'); return R && R.RANGEN[r] ? R.RANGEN[r].naam : 'rang ' + r; };
  const xpNodig = r => { const R = regels('rangen'); return R && R.RANGEN[r] ? Math.max(0, R.RANGEN[r].xp - (+((w.T && w.T.tegoed && w.T.tegoed.xp) || 0))) : 0; };
  const I = () => { const E = regels('eenheden'); return E ? Math.round(E.I(rang()) * 100) : 1e6; };
  const punten = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // "om 14:32" vandaag, anders "op 14 december om 14:32"
  const DATUM = (() => { try { return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }); } catch (e) { return null; } })();
  function wanneer(t) {
    const klok = OW.tijd.klok(t);
    if (OW.tijd.dag && OW.tijd.dag(t) === OW.tijd.dag(OW.nu())) return 'om ' + klok;
    return 'op ' + (DATUM ? DATUM.format(t) : '') + ' om ' + klok;
  }

  // ================================================================ sfeerbeeld (canvas, alleen bij een nieuwe sleutel)
  const B = 1200, H = 330, KADE = 268;
  function kleurVan(n, s) { return (getComputedStyle(document.documentElement).getPropertyValue(n).trim()) || s; }

  function lucht(g, rnd) {
    const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
    const donker = dagdeel === 'avond' || dagdeel === 'nacht';
    const l = g.createLinearGradient(0, 0, 0, KADE);
    l.addColorStop(0, kleurVan('--lucht-1', '#0F1A2C'));
    l.addColorStop(0.6, kleurVan('--lucht-2', '#28304E'));
    l.addColorStop(1, kleurVan('--lucht-3', '#5B4459'));
    g.fillStyle = l; g.fillRect(0, 0, B, H);
    if (donker) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 34; i++) {
        g.globalAlpha = 0.2 + rnd() * 0.5;
        g.beginPath(); g.arc(rnd() * B, rnd() * 120, rnd() * 1.1 + 0.4, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    return donker;
  }
  function toeval(zaad) {
    let a = zaad >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // verre gevels als silhouet
  function verreStad(g, rnd, kleur, basis, hoogte) {
    g.fillStyle = kleur;
    let x = -10;
    g.beginPath(); g.moveTo(0, basis);
    while (x < B + 20) {
      const b = 38 + rnd() * 40, hg = hoogte * (0.55 + rnd() * 0.45), top = basis - hg;
      g.lineTo(x, top + 8); g.lineTo(x + b / 2, top - 6); g.lineTo(x + b, top + 8);
      x += b;
    }
    g.lineTo(B, basis); g.closePath(); g.fill();
  }
  function tekenBeurs(g, bord) {
    const rnd = toeval(23);
    lucht(g, rnd);
    // haven: kranen links, water onderin
    verreStad(g, rnd, 'rgba(16,22,30,.9)', KADE - 30, 110);
    g.strokeStyle = '#22303B'; g.fillStyle = '#22303B'; g.lineWidth = 6;
    for (const [x, hg] of [[90, 170], [250, 200], [390, 160]]) {
      g.fillRect(x, KADE - hg, 10, hg); g.fillRect(x + 50, KADE - hg, 10, hg);
      g.fillRect(x - 60, KADE - hg - 10, 200, 12);
      g.beginPath(); g.moveTo(x - 60, KADE - hg - 4); g.lineTo(x + 30, KADE - hg - 50); g.lineTo(x + 140, KADE - hg - 4); g.stroke();
      g.fillStyle = '#E86A5E'; g.beginPath(); g.arc(x + 30, KADE - hg - 52, 3.5, 0, 7); g.fill(); g.fillStyle = '#22303B';
    }
    // containers
    const KL = ['#7A3B2E', '#2F4F6B', '#6B5A2A', '#3D5B47'];
    for (let i = 0; i < 9; i++) for (let r = 0; r < 2; r++) {
      g.fillStyle = KL[(i + r) % 4]; g.fillRect(40 + i * 52, KADE - 28 - r * 22, 48, 20);
      g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 6; k++) g.fillRect(44 + i * 52 + k * 7, KADE - 26 - r * 22, 1, 16);
    }
    // het beursgebouw met het koersbord, rechts
    const x0 = 620, x1 = 1150, top = 40;
    const m = g.createLinearGradient(x0, 0, x1, 0);
    m.addColorStop(0, '#2C3640'); m.addColorStop(1, '#161C22');
    g.fillStyle = m; g.fillRect(x0, top, x1 - x0, KADE - top);
    g.fillStyle = '#3A4652'; g.fillRect(x0 - 6, top - 8, x1 - x0 + 12, 10);
    // ramen onder het bord
    for (let r = 0; r < 2; r++) for (let k = 0; k < 9; k++) {
      g.fillStyle = rnd() < 0.5 ? '#E9B95E' : '#1B242C';
      g.fillRect(x0 + 24 + k * 56, KADE - 70 + r * 30, 34, 18);
    }
    // bord
    const bx = x0 + 22, by = top + 18, bb = x1 - x0 - 44, bh = 140;
    g.fillStyle = '#05080B'; g.fillRect(bx - 6, by - 6, bb + 12, bh + 12);
    g.fillStyle = '#0B1116'; g.fillRect(bx, by, bb, bh);
    // zonder koersen (laden, of een beurs zonder koersen) staan alleen de codes op het bord, zonder getallen
    const regels = (bord && bord.length ? bord : ['OBL', 'WBG', 'GOUD', 'ODC', 'CDT', 'MOS'].map(code => ({ code, d24: null }))).slice(0, 6);
    g.font = '600 21px "Schibsted Grotesk", system-ui, sans-serif';
    g.textBaseline = 'middle';
    const kol = bb / 2;
    regels.forEach((r, i) => {
      const cx = bx + 18 + (i % 2) * kol, cy = by + 26 + Math.floor(i / 2) * 44;
      const op = (r.d24 || 0) >= 0;
      g.textAlign = 'left'; g.fillStyle = '#E8E4D6'; g.fillText(r.code, cx, cy);
      if (r.d24 == null) { g.textAlign = 'right'; g.fillStyle = '#5E6A72'; g.fillText('--', cx + kol - 40, cy); return; }
      g.fillStyle = op ? '#7FE0A0' : '#FF7A70';
      g.beginPath();
      if (op) { g.moveTo(cx + 82, cy + 6); g.lineTo(cx + 90, cy - 7); g.lineTo(cx + 98, cy + 6); }
      else { g.moveTo(cx + 82, cy - 6); g.lineTo(cx + 90, cy + 7); g.lineTo(cx + 98, cy - 6); }
      g.fill();
      g.textAlign = 'right';
      g.fillText(OW.geld.procent(r.d24 || 0, { teken: true, decimalen: 1 }), cx + kol - 40, cy);
    });
    // gloed van het bord
    g.globalAlpha = 0.22; g.fillStyle = '#7FE0A0'; g.fillRect(bx, by + bh + 6, bb, 3); g.globalAlpha = 1;
    // water met spiegeling
    const wtr = g.createLinearGradient(0, KADE, 0, H);
    wtr.addColorStop(0, '#13232E'); wtr.addColorStop(1, '#070C10');
    g.fillStyle = wtr; g.fillRect(0, KADE, B, H - KADE);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * B, y = KADE + 4 + rnd() * (H - KADE - 6);
      const warm = x > x0 && x < x1;
      g.globalAlpha = 0.18 + rnd() * 0.3;
      g.fillStyle = warm ? (rnd() < 0.5 ? '#7FE0A0' : '#F2C46E') : '#8FB3C6';
      g.fillRect(x, y, 10 + rnd() * 40, 1.5);
    }
    g.globalAlpha = 1;
  }

  OW.bankbeeld = {
    teken(doek, o) {
      o = o || {};
      const sleutel = (o.soort || 'bank') + '|' + (document.documentElement.getAttribute('data-dagdeel') || '') + '|' +
        (o.bord ? o.bord.map(r => r.code + (r.d24 == null ? '-' : r.d24.toFixed(3))).join(',') : '');
      if (doek.__geld === sleutel) return;
      doek.__geld = sleutel;
      if (doek.width !== B) doek.width = B;
      if (doek.height !== H) doek.height = H;
      const g = doek.getContext('2d');
      if (!g) return;
      g.save();
      tekenBeurs(g, o.bord);
      g.restore();
    }
  };

  // ================================================================ gegevens
  const gd = { data: null, fout: null, bezig: null, voorlopig: new Map(), volg: 0 };

  function meldGebeurd(lijst) {
    const t = TX();
    if (!t || !lijst) return;
    for (const g of lijst) {
      if (g.wat === 'spaarrente') OW.meld({ soort: 'winst', titel: t.meld.spaarrente(euro(g.bedrag)), ico: 'rente' });
      else if (g.wat === 'deposito') OW.meld({ soort: 'winst', titel: t.meld.depKlaar(euro(g.rente)), ico: 'deposito' });
      // na het eerste bezoek komt de knokploeg terug voor de rest, zonder klappen (gezondheid 0)
      else if (g.wat === 'knokploeg') OW.meld({ soort: 'verlies', titel: t.meld.knokploeg(euro(g.geind)), tekst: g.gezondheid ? t.meld.knokploegTekst : t.meld.knokploegRest, ico: 'hart' });
      else if (g.wat === 'achterstand') OW.meld({ soort: 'verlies', titel: t.meld.achterstand, ico: 'let-op' });
      else if (g.wat === 'onderpand') OW.meld({ soort: 'verlies', titel: t.meld.onderpand(euro(g.opbrengst)), ico: 'zaak' });
      else if (g.wat === 'geind') OW.meld({ soort: 'verlies', titel: t.meld.geind(euro(g.geind)), ico: 'bank' });
    }
  }
  function neem(a) {
    if (!a || !a.spaar) return a;
    gd.data = a;
    gd.fout = null;
    meldGebeurd(a.gebeurd);
    OW.na(false);
    return a;
  }
  function haal() {
    if (!gd.bezig) {
      gd.bezig = OW.api.get('/api/bank').then(neem, e => { gd.fout = e; OW.na(false); throw e; }).finally(() => { gd.bezig = null; });
    }
    return gd.bezig;
  }
  // het beeld met de voorlopige wijzigingen erop
  function model() {
    const d = gd.data;
    if (!d) return null;
    if (!gd.voorlopig.size) return d;
    const m = JSON.parse(JSON.stringify(d));
    m.bezig = {};
    for (const v of gd.voorlopig.values()) { try { v.patch(m); m.bezig[v.sectie] = true; } catch (e) { /* oud beeld */ } }
    return m;
  }
  const bezig = (m, s) => !!(m && m.bezig && m.bezig[s]);

  /*
   * Eén actie: meteen het voorlopige beeld, dan de server. o = { sectie, patch(m), url, lijf, klaar(a) }.
   * Fouten in gewone woorden: de tekst van de server, anders een eigen zin.
   */
  async function voer(o) {
    const k = ++gd.volg;
    gd.voorlopig.set(k, { sectie: o.sectie, patch: o.patch || (() => {}) });
    OW.na(false);
    try {
      const a = await OW.api.post(o.url, o.lijf || {});
      gd.voorlopig.delete(k);
      neem(a);
      if (o.klaar) o.klaar(a);
      return a;
    } catch (e) {
      gd.voorlopig.delete(k);
      OW.na(false);
      if (!(e && e.code === 'ander_apparaat')) {
        OW.meld({ soort: 'fout', titel: (e && e.name === 'ApiFout' && e.status < 500 && e.fout) || 'Dat lukte niet. Probeer het nog eens.', ico: 'let-op' });
      }
      if (!(e && e.name === 'ApiFout')) OW.fout(e, 'bank ' + o.url);
      haal().catch(() => {});
      return null;
    }
  }

  // ================================================================ tekenen
  function slotChip(r) { return h`<span class="chip chip--slot">${ico('slot', 'ico ico--s')}${TX().slot(rangNaam(r))}</span>`; }
  function slotTekst(wat, r) { return TX().slotTekst(wat, rangNaam(r), punten(xpNodig(r))); }
  const uitKnop = (reden, id) => (reden ? OW.ruw(` aria-disabled="true" aria-describedby="${id}"`) : '');
  const R_BEURS = 3;                       // Sjacheraar: de beurs gaat open (gedeeld/data/fondsen.js, ui/schil.js)

  // Je geld volgens de ene telling (OW.geld.telling, ook voor HUD en Start), met het voorlopige beeld van deze pagina
  function telling(m) {
    const wit = (w.T && w.T.wit) || {};
    return OW.geld.telling({
      tegoed: { zwart: m.tegoed.zwart, kluis: m.kluis.inhoud, bank: m.tegoed.bank },
      wit: { spaar: m.spaar.saldo, deposito: m.deposito.lopend.reduce((s, d) => s + d.bedrag, 0), beleggen: wit.beleggen }
    });
  }

  // vermogensbelasting van de komende nacht (server: belasting {bedrag, vermogen, vrijstelling, moment}); alleen als er iets af gaat
  function belastingHtml(t, m) {
    const b = m.belasting;
    if (!b || !(b.bedrag > 0)) return '';
    // één regel; hoe het berekend wordt staat op Bezit
    return h`<p class="tipvak saldo__belasting">${ico('let-op')}<span class="tipvak__tekst">${t.belastingKop(euro(b.bedrag, 'kosten'), wanneer(b.moment))}
      <a class="link" href="/game/geld/bezit" data-nav>${t.belastingLink}</a></span></p>`;
  }

  // Bovenaan: het saldo groot en de vier handelingen, elk één tik naar het bedragblad (oud-tegen-nieuw: Bank)
  function topHtml(t, m) {
    const tl = telling(m), r = rang();
    const spaarDicht = r < m.spaar.vanafRang;
    // de betaalrekening altijd, de rest alleen als er iets op staat
    const delen = [['betaal', tl.betaal], ['spaar', tl.spaar], ['deposito', tl.deposito], ['belegd', tl.belegd]].filter(([id, c]) => id === 'betaal' || c > 0);
    // op slot (rang): echt uit. Kan nu niet (geen geld): grijs, en een tik zegt waarom (actie.js slaat aria-disabled over)
    const knop = (actie, icoon, tekst, o) => h`<button type="button" class="bank-knop${o.hoofd ? ' bank-knop--hoofd' : ''}${o.reden && !o.slot ? ' is-uit' : ''}" data-actie="${actie}"${o.slot ? OW.ruw(' aria-disabled="true"') : ''}${o.reden ? OW.ruw(` data-reden="${OW.esc(o.reden)}"`) : ''}>
      <span class="bank-knop__rond">${ico(o.slot ? 'slot' : icoon)}</span><span class="bank-knop__tekst">${tekst}</span></button>`;
    return h`<p class="bank-top__label" id="gb-som-l">${t.totaal}</p>
      <p class="bank-top__som">${euroHtml(tl.wit, { klasse: 'bank-top__getal' })}</p>
      <ul class="bank-top__delen" role="list">${delen.map(([id, c]) => h`<li><span class="saldo__stip saldo__stip--${id}" aria-hidden="true"></span>${t.delenKort[id]} ${euroHtml(c, { ruimte: 'krap' })}</li>`)}</ul>
      <div class="bank-knoppen" role="group" aria-label="${t.watKan}">
        ${knop('bank-stort', 'pijl-op', t.knopStorten, { hoofd: true, slot: spaarDicht, reden: spaarDicht ? t.slot(rangNaam(m.spaar.vanafRang)) : m.tegoed.bank <= 0 ? t.geenBetaal : '' })}
        ${knop('bank-haal', 'pijl-neer', t.knopOpnemen, { slot: spaarDicht, reden: spaarDicht ? t.slot(rangNaam(m.spaar.vanafRang)) : m.spaar.saldo <= 0 ? t.geenSpaar : '' })}
        ${r >= m.deposito.vanafRang ? knop('bank-dep', 'deposito', t.knopVastzetten, {}) : ''}
        ${r >= R_BEURS ? h`<a class="bank-knop" href="/game/geld/beurs" data-nav><span class="bank-knop__rond">${ico('beleggen')}</span><span class="bank-knop__tekst">${t.knopBeleggen}</span></a>` : ''}
      </div>
      ${m.tegoed.zwart > 0 ? h`<p class="bank-contant">${ico('info', 'ico ico--s')}<span>${t.contantRegel(euro(m.tegoed.zwart, 'gewoon'))}</span>
        <a class="knop knop--klein" href="/game/geld/witwassen" data-nav>${t.naarWitwassen}</a></p>` : ''}`;
  }

  function spaarHtml(t, m) {
    const s = m.spaar, r = rang();
    const kop = h`<span class="rij__icoon rij__icoon--geld">${ico('rente')}</span><div class="rek__tekst"><h2 class="rek__titel" id="gb-spaar-t">${t.spaarTitel}</h2>`;
    if (r < s.vanafRang) return h`<div class="rek">${kop}<p class="slotregel">${slotChip(s.vanafRang)} <span>${slotTekst(t.spaarTitel, s.vanafRang)}</span></p></div></div>`;
    // de server zegt wat er morgen bijkomt (netto); een oudere server niet: dan zelf, bruto
    const rente = typeof s.renteMorgen === 'number' ? s.renteMorgen : Math.floor(Math.min(s.laagste, s.plafond) * s.rentePerDag);
    const vol = s.plafond ? Math.min(1, s.saldo / s.plafond) : 0;
    return h`<div class="rek">${kop}<p class="rek__sub">${t.spaarSub(pct(s.rentePerDag), OW.geld.tekst(s.plafond, { soort: 'bezit', ruimte: 'krap' }))}</p></div>
        <div class="rek__getal"><b class="stat__getal--groot">${euroHtml(s.saldo)}</b>${bezig(m, 'spaar') ? h`<span class="chip chip--messing bezig-chip">${t.bezig}</span>` : rente > 0 ? h`<small class="kleur-geld">${t.renteMorgen(OW.geld.tekst(rente, { soort: 'bezit', teken: true }))}</small>` : ''}</div></div>
      <span class="meter meter--dun meter--geld" aria-hidden="true"><i style="--w:${vol.toFixed(3)}"></i></span>
      ${s.saldo > s.plafond ? h`<p class="kleur-2 klein">${t.spaarBoven}</p>` : ''}`;
  }

  function depHtml(t, m) {
    const d = m.deposito, r = rang();
    const kop = h`<span class="rij__icoon rij__icoon--geld">${ico('deposito')}</span><div class="rek__tekst"><h2 class="rek__titel">${t.depTitel}</h2>`;
    if (r < d.vanafRang) return h`<div class="rek">${kop}<p class="slotregel">${slotChip(d.vanafRang)} <span>${slotTekst(t.depTitel, d.vanafRang)}</span></p></div></div>`;
    const lening = m.leningen.some(l => l.soort === 'bank' && l.open > 0);
    return h`<div class="rek">${kop}<p class="rek__sub">${lening ? t.depLening : t.depPlekken(d.lopend.length, d.plekken)}</p></div>
        <div class="rek__getal">${bezig(m, 'dep') ? h`<span class="chip chip--messing bezig-chip">${t.bezig}</span>` : ''}</div></div>
      ${d.lopend.length ? h`<ul class="dep-lijst" role="list">${d.lopend.map(x => {
        const af = Math.max(0, Math.min(1, (OW.nu() - x.start) / Math.max(1, x.eind - x.start)));
        return h`<li class="dep${x.voorlopig ? ' is-voorlopig' : ''}">
          <div class="dep__kop"><b>${euroHtml(x.bedrag, { ruimte: 'krap' })}</b><span class="kleur-2">${t.depLooptijd(x.dagen)}</span><span class="dep__rente kleur-geld">+${OW.geld.tekst(x.uitkering, { soort: 'bezit', ruimte: 'krap' })}</span></div>
          <span class="meter meter--dun meter--geld dep__meter" aria-hidden="true"><i style="--w:${af.toFixed(3)}"></i></span>
          <div class="dep__voet"><span class="kleur-2">${ico('klok', 'ico ico--s')} ${t.depKlaar} ${OW.tot(x.eind)}${x.verlengen ? h` · ${t.depVerlengt}` : ''}</span>
            ${x.voorlopig ? h`<span class="chip chip--messing">${t.bezig}</span>` : h`<button type="button" class="knop knop--klein knop--stil" data-actie="bank-dep-stop" data-arg="${x.id}">${t.depStop}</button>`}</div></li>`;
      })}</ul>` : ''}`;
  }

  function kluisHtml(t, m) {
    const k = m.kluis, r = rang();
    const kop = h`<span class="rij__icoon rij__icoon--zwart">${ico('kluis')}</span><div class="rek__tekst"><h2 class="rek__titel">${t.kluisTitel}</h2>`;
    const bz = bezig(m, 'kluis') ? h`<span class="chip chip--messing bezig-chip">${t.bezig}</span>` : '';
    if (r < k.vanafRang) return h`<div class="rek">${kop}<p class="slotregel">${slotChip(k.vanafRang)} <span>${slotTekst(t.kluisTitel, k.vanafRang)}</span></p></div></div>`;
    if (!k.niveau) {
      const v = k.volgende;
      const kan = m.tegoed.bank >= v.kosten;
      return h`<div class="rek">${kop}<p class="rek__sub">${t.kluisGeenTekst(euro(v.ruimte), euro(v.kosten, 'kosten'))}</p></div><div class="rek__getal">${bz}</div></div>
        <button type="button" class="knop knop--klein" data-actie="bank-kluis-koop"${kan ? '' : OW.ruw(' aria-disabled="true"')}>${t.kluisKoop(euro(v.kosten, 'kosten'))}</button>`;
    }
    const vol = k.ruimte ? Math.min(1, k.inhoud / k.ruimte) : 0;
    return h`<div class="rek">${kop}<p class="rek__sub">${t.kluisSub}</p></div>
        <div class="rek__getal"><b class="kleur-zwart">${euroHtml(k.inhoud, { ruimte: 'krap' })}</b>${bz || h`<small class="kleur-2">${t.kluisVan(OW.geld.tekst(k.ruimte, { soort: 'bezit', ruimte: 'krap' }))}</small>`}</div></div>
      <span class="meter meter--dun meter--zwart" aria-hidden="true"><i style="--w:${vol.toFixed(3)}"></i></span>
      <div class="knoppen rek__knoppen">
        <button type="button" class="knop knop--klein" data-actie="bank-kluis-in"${m.tegoed.zwart > 0 && k.inhoud < k.ruimte ? '' : OW.ruw(' aria-disabled="true"')}>${ico('pijl-neer', 'ico ico--s')}${t.kluisErin}</button>
        <button type="button" class="knop knop--klein" data-actie="bank-kluis-uit"${k.inhoud > 0 ? '' : OW.ruw(' aria-disabled="true"')}>${ico('pijl-op', 'ico ico--s')}${t.kluisEruit}</button>
        ${k.volgende ? h`<button type="button" class="knop knop--klein knop--stil kluis__groter" data-actie="bank-kluis-koop"${m.tegoed.bank >= k.volgende.kosten ? '' : OW.ruw(' aria-disabled="true"')}>${ico('plus', 'ico ico--s')}${t.kluisGroter(OW.geld.tekst(k.volgende.ruimte, { soort: 'bezit', ruimte: 'krap' }), euro(k.volgende.kosten, 'kosten'))}</button>` : ''}
      </div>`;
  }

  function leenRij(t, m, soort) {
    const L = m.lenen[soort], r = rang();
    const naam = soort === 'bank' ? t.bankNaam : t.woekerNaam;
    const sub = soort === 'bank' ? t.bankSub(pct(L.rentePerDag), L.dagen) : t.woekerSub(pct(L.rentePerDag, 0), L.dagen);
    const lopend = m.leningen.find(l => l.soort === soort && (l.open > 0 || l.voorlopig));
    const blok = m.leningen.find(l => l.soort === soort && l.geblokkeerdTot && l.geblokkeerdTot > OW.nu());
    const id = 'gb-leen-' + soort;
    let midden, knop;
    if (r < L.vanafRang) {
      midden = h`<p class="slotregel">${slotChip(L.vanafRang)} <span>${slotTekst(naam, L.vanafRang)}</span></p>`;
      knop = '';
    } else if (lopend) {
      const te = lopend.status === 'achterstand';
      midden = h`<div class="leen__open"><div class="stat"><span class="stat__label">${t.open}</span><span class="stat__getal ${soort === 'woeker' ? 'kleur-zwart' : ''}">${euroHtml(lopend.open, { soort: 'kosten' })}</span></div>
        <div class="stat"><span class="stat__label">${te ? t.achterstand : t.terugVoor}</span><span class="stat__getal${te ? ' kleur-gezocht' : ''}">${te ? ico('let-op', 'ico ico--s') : ''}${OW.tot(lopend.eind)}</span></div></div>`;
      knop = lopend.voorlopig ? h`<span class="chip chip--messing">${t.bezig}</span>` : h`<button type="button" class="knop knop--klein" data-actie="bank-aflos" data-arg="${soort}">${t.aflossen}</button>`;
    } else if (blok) {
      midden = h`<p class="reden">${ico('let-op', 'ico ico--s')}${t.woekerBlok} ${OW.tot(blok.geblokkeerdTot)}</p>`;
      knop = '';
    } else {
      const geen = soort === 'bank' && L.max <= 0;
      midden = h`<p class="kleur-2 klein" id="${id}">${geen ? t.bankGeenOnderpand : soort === 'bank' ? t.bankMax(euro(L.max), euro(L.onderpand)) : t.woekerMax(euro(L.max))}</p>
        ${soort === 'woeker' ? h`<p class="klein bank__let-op">${ico('let-op', 'ico ico--s')} ${t.woekerWaarschuwing}</p>` : ''}`;
      knop = h`<button type="button" class="knop knop--klein" data-actie="bank-leen" data-arg="${soort}"${geen ? uitKnop(true, id) : ''}>${t.leen}</button>`;
    }
    return h`<li class="leen leen--${soort}">
      <span class="rij__icoon ${soort === 'woeker' ? 'rij__icoon--zwart' : 'rij__icoon--geld'}">${ico(soort === 'woeker' ? 'gleufhoed' : 'bank')}</span>
      <div class="leen__tekst"><b class="rij__titel">${naam}</b><span class="rij__sub">${sub}</span>${midden}</div>
      <div class="leen__knop">${knop}</div></li>`;
  }

  function leenHtml(t, m) {
    return h`<div class="rek"><span class="rij__icoon">${ico('rente')}</span><div class="rek__tekst"><h2 class="rek__titel" id="gb-leen-t" tabindex="-1">${t.leenTitel}</h2></div>
        <div class="rek__getal">${bezig(m, 'leen') ? h`<span class="chip chip--messing bezig-chip">${t.bezig}</span>` : ''}</div></div>
      <ul class="leen-lijst" role="list">${leenRij(t, m, 'woeker')}${leenRij(t, m, 'bank')}</ul>`;
  }

  // "Wat levert € 10.000 per dag op?" staat dicht onderaan: uitleg voor wie hem zoekt
  function opbrengstHtml(t, m) {
    const F = OW.data && OW.data.fondsen, Z = OW.data && OW.data.zaken;
    const tien = 1000000;  // € 10.000 in centen
    const per = x => Math.round(tien * x);
    const rijen = [];
    const RT = t.opbrengstRijen, RS = t.risico;
    rijen.push({ naam: RT.sparen, ico: 'rente', bedrag: euro(per(m.spaar.rentePerDag)), risico: RS.geen, kl: 'geld' });
    const lang = m.deposito.looptijden[m.deposito.looptijden.length - 1];
    if (lang) rijen.push({ naam: RT.deposito, ico: 'deposito', bedrag: euro(per(lang.rente / lang.dagen)), risico: RS.geen, kl: 'geld' });
    if (F) {
      const obl = F.fonds('OBL');
      if (obl) rijen.push({ naam: RT.obligatie, ico: 'beleggen', bedrag: t.gemiddeld(euro(per(F.rendement(obl)))), risico: RS.klein, kl: 'energie' });
      const aand = F.FONDSEN.filter(f => f.soort === 'aandeel').map(f => F.rendement(f));
      if (aand.length) rijen.push({ naam: RT.aandelen, ico: 'beleggen', bedrag: t.tot(euro(per(Math.min(...aand))), euro(per(Math.max(...aand)))), risico: RS.middel, kl: 'messing' });
    }
    if (Z && Z.Z && Z.Z.TERUG_EERST) rijen.push({ naam: RT.zaak, ico: 'zaak', bedrag: t.tot(euro(per(1 / Z.Z.TERUG_LAATST)), euro(per(1 / Z.Z.TERUG_EERST))), risico: RS.middel, kl: 'messing' });
    rijen.push({ naam: RT.lenenBank, ico: 'bank', bedrag: OW.geld.tekst(-per(m.lenen.bank.rentePerDag), {}), risico: RS.kost, kl: 'gezocht' });
    rijen.push({ naam: RT.lenenWoeker, ico: 'gleufhoed', bedrag: OW.geld.tekst(-per(m.lenen.woeker.rentePerDag), {}), risico: RS.kost, kl: 'gezocht' });
    return h`<details class="bank-uitleg"><summary>${ico('info', 'ico ico--s')}${t.opbrengstTitel}</summary>
      <div class="tabel-wrap"><table class="tabel tabel--stapel opbrengst"><caption class="vh">${t.opbrengstTitel} ${t.opbrengstSub}</caption>
        <thead><tr><th scope="col">${t.opbrengst.waar}</th><th scope="col" class="r">${t.opbrengst.perDag}</th><th scope="col" class="r">${t.opbrengst.risico}</th></tr></thead>
        <tbody>${rijen.map(r => h`<tr><th scope="row"><span class="opbrengst__naam">${ico(r.ico, 'ico ico--s kleur-2')}${r.naam}</span></th>
          <td class="r" data-k="${t.opbrengst.perDag}">${r.bedrag}</td><td class="r"><span class="chip chip--${r.kl}">${r.risico}</span></td></tr>`)}</tbody></table></div>
      <p class="kleur-2 klein">${t.opbrengstSub}</p></details>`;
  }

  // ================================================================ de pagina
  // Twee delen onder het saldo: Rekeningen (spaar, vast, kluis, lenen) en In en uit (wat er vanzelf binnenkomt en afgaat,
  // en de boekingen; paginas/geld-stromen.js). Het oude adres /game/geld/stromen opent In en uit.
  const DELEN = ['rekeningen', 'inuit'];
  let deel = 'rekeningen';
  OW.pagina('geld-bank', {
    pad: ['/game/geld/bank', '/game/geld', '/game/geld/stromen'], titel: 'Bank',
    bouw(root, p) {
      if (p.pad === '/game/geld/stromen') {
        deel = 'inuit';
        Promise.resolve().then(() => { if (OW.router.huidig && OW.router.huidig.pad === '/game/geld/stromen') OW.ga('/game/geld/bank', { vervang: true }); });
      }
      const inuit = deel === 'inuit' && !!OW.stromen;
      p.vak(root, () => [!!TX(), inuit], () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="stapel bank">
          <header class="plekkop"><h1 id="gb-h1" tabindex="-1">${t.titel}</h1><p>${t.zin}</p></header>
          <section class="kaart bank-top" data-vak="gb-top" aria-labelledby="gb-som-l"></section>
          <div class="schakel bank-delen" role="group" aria-label="${t.delenLabel}">${DELEN.map(d => h`<button type="button" data-actie="bank-deel" data-arg="${d}" aria-pressed="${String(deel === d)}">${t.deel[d]}</button>`)}</div>
          ${inuit ? OW.stromen.html() : h`<div data-vak="gb-belasting"></div>
          <div class="bank-raster">
            <section class="kaart" data-vak="gb-spaar" aria-labelledby="gb-spaar-t"></section>
            <section class="kaart" data-vak="gb-dep" aria-label="${t.depTitel}"></section>
            <section class="kaart kluis" data-vak="gb-kluis" aria-label="${t.kluisTitel}"></section>
            <section class="kaart" data-vak="gb-leen" aria-labelledby="gb-leen-t"></section>
          </div>
          <div data-vak="gb-opbrengst"></div>`}
        </div>`;
      });

      const laden = (t, rijen) => (gd.fout && !gd.data
        ? h`<div class="foutvak">${ico('info')}<div class="stapel stapel--klein"><p>${t.fout} ${gd.fout.fout || ''}</p><button type="button" class="knop knop--klein" data-actie="bank-opnieuw">${t.opnieuw}</button></div></div>`
        : h`<div class="bank-laden" aria-busy="true"><span class="vh">${t.laden}</span>${Array.from({ length: rijen || 2 }, () => h`<span class="skelet bank-laden__balk"></span>`)}</div>`);
      const sectie = (naam, deel_, teken) => p.vak(naam, () => {
        const m = model();
        return m ? [JSON.stringify(deel_(m)), rang(), !!TX(), bezig(m, naam.slice(3))] : ['laden', !!gd.fout, !!TX()];
      }, () => {
        const t = TX(), m = model();
        if (!t) return '';
        return m ? teken(t, m) : (naam === 'gb-top' || naam === 'gb-spaar' ? laden(t, naam === 'gb-top' ? 3 : 2) : '');
      });
      sectie('gb-top', m => [m.tegoed, m.spaar.saldo, m.spaar.vanafRang, m.deposito.lopend.map(d => d.bedrag), m.kluis.inhoud, (w.T.wit || {}).beleggen || 0], topHtml);
      if (inuit) OW.stromen.koppel(root, p);
      else {
        sectie('gb-belasting', m => [m.belasting || null], belastingHtml);
        sectie('gb-spaar', m => [m.spaar, m.tegoed.bank], spaarHtml);
        sectie('gb-dep', m => [m.deposito, m.leningen.map(l => l.soort + l.open)], depHtml);
        sectie('gb-kluis', m => [m.kluis, m.tegoed.zwart, m.tegoed.bank], kluisHtml);
        sectie('gb-leen', m => [m.lenen, m.leningen, m.tegoed.bank, m.tegoed.zwart], leenHtml);
        sectie('gb-opbrengst', m => [m.spaar.rentePerDag, m.lenen.bank.rentePerDag, m.lenen.woeker.rentePerDag], opbrengstHtml);
      }
      haal().catch(() => {});
    }
  });

  // ================================================================ acties
  // een knop die nu niet kan: niets doen, en als hij een reden heeft die als melding geven
  const uit = el => {
    if (!(el && (el.getAttribute('aria-disabled') === 'true' || el.classList.contains('is-uit')))) return false;
    const r = el.getAttribute('data-reden');
    if (r) OW.meld({ soort: 'info', titel: r, ico: 'info', postvak: false });
    return true;
  };
  const groot = (c, bron) => c >= 0.5 * bron && c >= 0.5 * I();
  function nogNiet() { const t = TX(); if (!gd.data || !t) { haal().catch(() => {}); return true; } return false; }

  OW.actie('bank-opnieuw', () => haal());
  // Rekeningen of In en uit: de pagina opnieuw opbouwen met het andere deel (zelfde adres, de bank blijft in het geheugen)
  OW.actie('bank-deel', arg => {
    if (!DELEN.includes(arg) || arg === deel) return;
    deel = arg;
    for (const b of document.querySelectorAll('[data-actie="bank-deel"]')) b.setAttribute('aria-pressed', String(b.getAttribute('data-arg') === deel));
    if (OW.router.huidig && OW.router.huidig.id === 'geld-bank') OW.router.open(OW.router.huidig.pad);
  });

  OW.actie('bank-stort', (arg, el) => {
    if (uit(el) || nogNiet()) return;
    const t = TX(), b = t.blad;
    OW.bedragblad({
      titel: b.stortTitel, uitleg: b.stortUitleg, opener: el,
      max: () => model().tegoed.bank,
      knop: c => b.stortKnop(euro(c)),
      uitkomst: c => {
        const s = model().spaar;
        const ruimte = Math.max(0, s.plafond - s.saldo);
        const rente = Math.floor(Math.min(c, ruimte) * s.rentePerDag * (1 - ((regels('bank') || {}).BRONHEFFING || 0)));
        return c > ruimte ? `${b.stortUit(euro(rente))} ${b.stortBoven(euro(s.plafond))}` : b.stortUit(euro(rente));
      },
      doe: c => voer({
        sectie: 'spaar', url: '/api/bank/stort', lijf: { bedrag: c },
        patch: x => { x.tegoed.bank -= c; x.spaar.saldo += c; },
        klaar: a => OW.meld({ soort: 'info', titel: t.meld.gestort(euro(a.gestort)), ico: 'rente' })
      })
    });
  });

  OW.actie('bank-haal', (arg, el) => {
    if (uit(el) || nogNiet()) return;
    const t = TX(), b = t.blad;
    OW.bedragblad({
      titel: b.haalTitel, uitleg: b.haalUitleg, opener: el,
      max: () => model().spaar.saldo,
      knop: c => b.haalKnop(euro(c)),
      uitkomst: () => b.haalUit,
      doe: c => voer({
        sectie: 'spaar', url: '/api/bank/haal', lijf: { bedrag: c },
        patch: x => { x.tegoed.bank += c; x.spaar.saldo -= c; },
        klaar: a => OW.meld({ soort: 'info', titel: t.meld.gehaald(euro(a.gehaald)), ico: 'bank' })
      })
    });
  });

  OW.actie('bank-dep', (arg, el) => {
    if (uit(el) || nogNiet()) return;
    const t = TX(), b = t.blad;
    const d0 = model().deposito;
    // geen blad dat toch niet kan: zeg meteen waarom
    const reden = model().leningen.some(l => l.soort === 'bank' && l.open > 0) ? t.depLening : d0.lopend.length >= d0.plekken ? t.depVol : '';
    if (reden) { OW.meld({ soort: 'info', titel: reden, ico: 'deposito' }); return; }
    // de looptijd waarop je tikte staat gekozen; via de knop Vastzetten (zonder looptijd) kies je eerst zelf, zodat niemand
    // ongemerkt 14 dagen vastzet (hertest punt 3)
    const st = { dagen: d0.looptijden.some(l => l.dagen === +arg) ? +arg : 0, verlengen: false };
    const ruimte = () => {
      const m = model();
      const vast = m.deposito.lopend.reduce((s, x) => s + x.bedrag, 0);
      return Math.max(0, Math.min(m.tegoed.bank, m.deposito.plafond - vast));
    };
    const rente = c => {
      const l = model().deposito.looptijden.find(x => x.dagen === st.dagen);
      if (!l) return 0;
      return Math.floor(c * l.rente * (1 - ((regels('bank') || {}).BRONHEFFING || 0)));
    };
    const blad = OW.bedragblad({
      titel: b.depTitel, uitleg: b.depUitleg, opener: el,
      max: ruimte, min: d0.min,
      knop: c => b.depKnop(euro(c)),
      boven: (doos, api) => {
        const teken = () => OW.morph(doos, h`<div class="looptijden looptijden--blad" role="radiogroup" aria-label="${t.depKies}">${model().deposito.looptijden.map(l => h`<button type="button" class="looptijd" role="radio" aria-checked="${String(l.dagen === st.dagen)}" data-dagen="${l.dagen}" tabindex="${l.dagen === st.dagen || (!st.dagen && l === model().deposito.looptijden[0]) ? 0 : -1}">
            <b>${t.depLooptijd(l.dagen)}</b><span class="looptijd__rente">${pct(l.rente)}</span></button>`)}</div>
          ${model().deposito.verlengenMag ? h`<label class="schakel-regel"><span>${t.depVerlengen}</span><button type="button" class="schakelaar" role="switch" aria-checked="${String(st.verlengen)}" data-verleng></button></label>` : ''}`.html);
        teken();
        const kies = dagen => { st.dagen = dagen; teken(); doos.querySelector(`[data-dagen="${dagen}"]`).focus(); (api || blad).ververs(); };
        doos.addEventListener('pointerdown', e => {
          const k = e.target.closest('[data-dagen]');
          if (k) { e.preventDefault(); kies(+k.getAttribute('data-dagen')); }
          if (e.target.closest('[data-verleng]')) { e.preventDefault(); st.verlengen = !st.verlengen; teken(); }
        });
        doos.addEventListener('keydown', e => {
          const k = e.target.closest('[data-dagen]');
          if (e.target.closest('[data-verleng]') && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); st.verlengen = !st.verlengen; teken(); doos.querySelector('[data-verleng]').focus(); return; }
          if (!k) return;
          const lijst = model().deposito.looptijden.map(l => l.dagen);
          const i = Math.max(0, lijst.indexOf(st.dagen));
          if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { e.preventDefault(); kies(lijst[(i + 1) % lijst.length]); }
          else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { e.preventDefault(); kies(lijst[(i - 1 + lijst.length) % lijst.length]); }
          else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); kies(+k.getAttribute('data-dagen')); }
        });
      },
      uitkomst: c => b.depUit(euro(rente(c)), wanneer(OW.nu() + st.dagen * DAG)),
      fout: c => (!st.dagen ? b.depKiesEerst : c < d0.min ? b.depMin(euro(d0.min)) : ''),
      bevestig: c => (groot(c, model().tegoed.bank) ? { vraag: b.depTitel + '?', tekst: b.depUit(euro(rente(c)), wanneer(OW.nu() + st.dagen * DAG)), knop: b.depKnop(euro(c)) } : null),
      doe: c => {
        const dagen = st.dagen, verlengen = st.verlengen;
        voer({
          sectie: 'dep', url: '/api/bank/deposito', lijf: { dagen, bedrag: c, verlengen },
          patch: x => {
            x.tegoed.bank -= c;
            x.deposito.lopend.push({ id: 'nieuw', bedrag: c, dagen, start: OW.nu(), eind: OW.nu() + dagen * DAG, verlengen, uitkering: rente(c), voorlopig: true });
          },
          klaar: a => OW.meld({ soort: 'info', titel: t.meld.depOpen(euro(a.geopend.bedrag), wanneer(a.geopend.eind).replace(/^(om|op) /, '')), ico: 'deposito' })
        });
      }
    });
  });

  OW.actie('bank-dep-stop', (arg, el) => {
    if (nogNiet()) return;
    const t = TX();
    const x = model().deposito.lopend.find(d => String(d.id) === String(arg));
    if (!x) return;
    const boete = Math.ceil(x.bedrag * ((regels('bank') || { DEPOSITO: { boete: 0.01 } }).DEPOSITO.boete));
    const terug = x.bedrag - boete;
    OW.venster({
      vorm: 'midden', titel: t.depStopVraag, uitleg: t.depStopTekst(euro(terug), euro(boete, 'kosten')), opener: el, veilig: 1,
      knoppen: [
        { tekst: t.depStopKnop(euro(terug)), soort: 'gevaar', doe: () => OW.bedragblad.schild() || voer({
          sectie: 'dep', url: '/api/bank/deposito/stop', lijf: { id: x.id },
          patch: m => { m.deposito.lopend = m.deposito.lopend.filter(d => d.id !== x.id); m.tegoed.bank += terug; },
          klaar: a => OW.meld({ soort: 'info', titel: t.meld.depStop(euro(a.gestopt.terug)), ico: 'deposito' })
        }) },
        { tekst: t.depHouden, soort: 'hoofd' }
      ]
    });
  });

  function kluisBlad(richting, el) {
    if (uit(el) || nogNiet()) return;
    const t = TX(), b = t.blad;
    const inn = richting === 'in';
    OW.bedragblad({
      titel: inn ? b.kluisInTitel : b.kluisUitTitel, uitleg: inn ? b.kluisInUitleg : b.kluisUitUitleg, opener: el,
      max: () => { const m = model(); return inn ? Math.max(0, Math.min(m.tegoed.zwart, m.kluis.ruimte - m.kluis.inhoud)) : m.kluis.inhoud; },
      knop: c => (inn ? b.kluisInKnop(euro(c)) : b.kluisUitKnop(euro(c))),
      uitkomst: () => (inn ? '' : b.kluisUitUit),
      doe: c => voer({
        sectie: 'kluis', url: '/api/bank/kluis', lijf: { richting, bedrag: c },
        patch: x => { const s = inn ? 1 : -1; x.tegoed.zwart -= s * c; x.kluis.inhoud += s * c; },
        klaar: () => OW.meld({ soort: 'info', titel: inn ? t.meld.kluisIn(euro(c)) : t.meld.kluisUit(euro(c)), ico: 'kluis' })
      })
    });
  }
  OW.actie('bank-kluis-in', (arg, el) => kluisBlad('in', el));
  OW.actie('bank-kluis-uit', (arg, el) => kluisBlad('uit', el));

  OW.actie('bank-kluis-koop', (arg, el) => {
    if (uit(el) || nogNiet()) return;
    const t = TX();
    const v = model().kluis.volgende;
    if (!v) return;
    const koop = () => voer({
      sectie: 'kluis', url: '/api/bank/kluis/koop', lijf: {},
      patch: x => { x.tegoed.bank -= v.kosten; x.kluis.niveau = v.niveau; x.kluis.ruimte = v.ruimte; x.kluis.volgende = null; },
      klaar: a => OW.meld({ soort: 'info', titel: t.kluisGekocht(a.kluisGekocht.niveau), ico: 'kluis' })
    });
    // een uitgave die niet terug kan: vragen vanaf 0,1 × I(r)
    // de actie wacht op de server: een tweede tik in die tijd koopt niet nog een keer (kern/actie.js: één tegelijk)
    if (v.kosten < 0.1 * I()) return koop();
    OW.venster({
      vorm: 'midden', titel: t.kluisKoopVraag, uitleg: t.kluisKoopTekst(euro(v.kosten, 'kosten'), euro(v.ruimte)), opener: el, veilig: 1,
      knoppen: [{ tekst: t.kluisKoopKnop(euro(v.kosten, 'kosten')), soort: 'hoofd', doe: () => { OW.bedragblad.schild(); koop(); } }, { tekst: t.bedrag.annuleren, soort: 'stil' }]
    });
  });

  OW.actie('bank-leen', (arg, el) => {
    if (uit(el) || nogNiet()) return;
    const t = TX(), b = t.blad;
    const soort = arg === 'bank' ? 'bank' : 'woeker';
    const L = model().lenen[soort];
    const open = c => Math.ceil(c * (1 + L.rentePerDag));
    const terug = c => { const B_ = regels('bank'); return B_ ? Math.ceil(c * Math.pow(1 + L.rentePerDag, L.dagen)) : open(c); };
    const vraag = c => (soort === 'woeker'
      ? { vraag: t.leenVraagWoeker, tekst: t.leenVraagWoekerTekst(euro(terug(c), 'kosten'), L.dagen), knop: b.leenKnop(euro(c)), gevaar: true }
      : groot(c, L.max) ? { vraag: t.leenVraagBank, tekst: t.leenVraagBankTekst(euro(terug(c), 'kosten'), L.dagen), knop: b.leenKnop(euro(c)) } : null);
    OW.bedragblad({
      titel: soort === 'bank' ? b.leenBankTitel : b.leenWoekerTitel, uitleg: b.leenUitleg(pct(L.rentePerDag, soort === 'bank' ? 2 : 0), L.dagen), opener: el,
      max: L.max,
      knop: c => b.leenKnop(euro(c)),
      uitkomst: c => `${b.leenUit(euro(terug(c), 'kosten'), L.dagen, wanneer(OW.nu() + L.dagen * DAG).replace(/^(om|op) /, ''))} ${b.leenEersteDag}`,
      bevestig: vraag,
      doe: c => voer({
        sectie: 'leen', url: '/api/bank/lening', lijf: { soort, bedrag: c },
        patch: x => {
          x.tegoed[soort === 'bank' ? 'bank' : 'zwart'] += c;
          x.leningen.push({ id: 'nieuw', soort, hoofdsom: c, open: open(c), rentePerDag: L.rentePerDag, start: OW.nu(), eind: OW.nu() + L.dagen * DAG, status: 'open', voorlopig: true });
        },
        klaar: a => OW.meld({ soort: 'info', titel: t.meld.geleend(euro(a.lening.bedrag)), ico: soort === 'bank' ? 'bank' : 'zak' })
      })
    });
  });

  OW.actie('bank-aflos', (arg, el) => {
    if (uit(el) || nogNiet()) return;
    const t = TX(), b = t.blad;
    const soort = arg === 'bank' ? 'bank' : 'woeker';
    const munt = soort === 'bank' ? 'bank' : 'zwart';
    const lening = () => model().leningen.find(l => l.soort === soort && l.open > 0);
    const l0 = lening();
    if (!l0) return;
    OW.bedragblad({
      titel: b.aflosTitel + ': ' + (soort === 'bank' ? t.bankNaam : t.woekerNaam), uitleg: b.aflosUitleg(euro(l0.open, 'kosten')), opener: el,
      max: () => { const l = lening(); return l ? Math.min(l.open, model().tegoed[munt]) : 0; },
      start: Math.min(l0.open, model().tegoed[munt]),
      knop: c => b.aflosKnop(euro(c, 'kosten')),
      uitkomst: c => {
        const l = lening();
        const heb = model().tegoed[munt];
        const rest = Math.max(0, (l ? l.open : 0) - c);
        return (rest ? b.aflosRest(euro(rest, 'kosten')) : b.aflosAlles) + (heb < (l ? l.open : 0) ? ' ' + b.aflosTeWeinig(euro(heb)) : '');
      },
      doe: c => {
        const l = lening();
        const heel = l && c >= l.open;
        voer({
          sectie: 'leen', url: '/api/bank/aflos', lijf: heel ? { soort } : { soort, bedrag: c },
          patch: x => { const y = x.leningen.find(q => q.soort === soort && q.open > 0); if (y) { y.open = Math.max(0, y.open - c); if (!y.open) y.status = 'afgelost'; } x.tegoed[munt] -= c; },
          klaar: a => OW.meld({ soort: 'info', titel: t.meld.afgelost(euro(a.afgelost.bedrag, 'kosten')), ico: 'vink' })
        });
      }
    });
  });

  OW.bank = { haal, model };
})(globalThis);
