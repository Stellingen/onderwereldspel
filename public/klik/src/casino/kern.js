/* casino/kern.js (M4-03, ontwerp 07 v2 §3.2, §4.3, §4.5 en §10, advies 07-casino/09 §3.5): de spelschil rond elk spel.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Spellen melden zich aan met OW.casino.spel(id, { maak(schil) → spel }). Een spel krijgt de schil:
 *   schil.veld, schil.balk        de elementen waar het spel zijn speelveld en zijn bedieningsbalk in zet
 *   schil.ronde({inzet, keuze})   één ronde via de server. Zet `bezig` vóór de eerste await (een tweede tik doet niets),
 *                                 bewaart het verzoek in localStorage (ow_casino_open) en stuurt bij een storing hetzelfde
 *                                 verzoek opnieuw (0,5 / 1 / 2 / 4 / 8 s plus tot 30%). Na 4 s "Verbinding kwijt. We proberen
 *                                 het opnieuw." en de knoppen op slot; na 30 s "We halen je uitslag op zodra je weer
 *                                 verbinding hebt."; verlopen: "Je draai is niet doorgegaan. Er is niets afgeschreven."
 *                                 Geeft de Ronde of null (de fout staat dan al in beeld).
 *   schil.bezig()                 loopt er een verzoek
 *   schil.saldo()                 wat de speler ziet: wit + zwart − nog_te_zien (een onbekeken uitslag verraadt niets)
 *   schil.toonSaldo(c)            het saldo in de kop tijdelijk zetten (tijdens het draaien: saldo zonder de uitbetaling)
 *   schil.klaar(ronde, zin)       de ronde is getoond: gezien melden, saldo naar de schil (T), netto deze sessie, zin
 *                                 voorlezen. Geeft x = uitbetaling / inzet.
 *   schil.feest(ronde, tPerf)     het geluid bij de uitslag: feest alleen als uit > inzet, anders neutraal (geluid.js)
 *   schil.limieten()              {minInzet, maxInzet} van deze speler (uit /api/casino/speler), of null
 *   schil.voorkeur()              eigen voorkeur van dit spel (S.casino.voorkeur[spel], vrij)
 *   schil.snelheid()              1, 2 of 3
 *   schil.zeg(tekst)              aria-live
 *   schil.melding(tekst)          korte regel in de balk (fouten, grenzen)
 *   schil.geluid, schil.bord      geluid.js en bord.js
 * Een spel geeft terug: { toon(ronde, {hervat}), toets(e) → true als afgehandeld, stop(), uitleg: {tabel()} }.
 *
 *   schil.actie(lijf)             keuzeronde: POST /actie zoals ronde() (opnieuw proberen, storing, saldo). Geeft de Ronde;
 *                                 bij een fout waar de server de ronde bij stuurt die ronde met _fout = code (het spel maakt
 *                                 af), anders null (de fout staat dan in beeld)
 *   schil.neem(ronde)             saldo uit een Ronde die het spel zelf ophaalde
 * Kop van 48 px: terug, naam, saldo, geluid, ⋯ (Zo werkt het, Snelheid, Ander spel, Je grenzen; pagina's voegen rijen toe
 * via OW.casino.meerExtra, zie meerRijen). Onderin de balk van het
 * spel en de vaste spelgeldregel met "Netto deze sessie". HUD, doelstrook en tabbalk zijn weg zolang een spel open is.
 * Tweede tabblad: navigator.locks; lukt dat niet, dan "Dit spel is open in een ander tabblad." met "Hier verder spelen".
 * Saldo naar andere tabbladen via BroadcastChannel('ow-casino').
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const REGEL = 'Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen.';
  const OPEN_SLEUTEL = 'ow_casino_open';
  const slaap = ms => new Promise(r => setTimeout(r, ms));
  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'bezit' }, o || {}));

  // per spel: één zin en drie stappen voor "Zo werkt het" (07 §3.2); de getallen komen uit casino-data.js
  const UITLEG = {
    suikerbaron: ['Draai en krijg geld voor 8 of meer gelijke snoepjes, waar ze ook liggen.', ['Kies je inzet en druk op Draai.', 'Winnende snoepjes knallen weg en nieuwe vallen erin.', 'Vier lolly’s geven gratis spins met kauwgomballen.']],
    visdief: ['Draai de rollen en vang vissen met de visdief.', ['Kies je inzet en druk op Draai.', 'Drie of meer gelijke van links af op een van de 20 lijnen betalen uit.', 'Drie boeien geven gratis spins waarin je vissen vangt.']],
    draak: ['Draai de rollen bij de gouden draak en verzamel munten.', ['Kies je inzet en druk op Draai.', 'Drie of meer gelijke van links af op een van de 20 lijnen betalen uit.', 'Drie gongs geven gratis spins, zes munten de muntenbonus.']],
    hoogvlieger: ['Zet in en stap uit voordat de motor uitvalt.', ['Kies je inzet en waar je automatisch uitstapt.', 'De teller loopt op terwijl het vliegtuig stijgt.', 'Stap uit op tijd: je inzet keer de teller.']],
    mijnenveld: ['Open vakjes zonder bom en stop wanneer je wilt.', ['Kies je inzet en het aantal bommen.', 'Elk veilig vakje maakt je uitbetaling hoger.', 'Druk op Uitbetalen voordat je een bom raakt.']],
    kraslot: ['Kras negen vakjes open. Drie gelijke bedragen is een prijs.', ['Kies je inzet en neem een lot.', 'Kras de vakjes open.', 'Drie gelijke bedragen betalen dat bedrag uit.']],
    blackjack: ['Kom dichter bij 21 dan de bank, zonder eroverheen te gaan.', ['Zet in en krijg twee kaarten.', 'Neem een kaart of blijf staan.', 'De bank speelt daarna; wie dichter bij 21 zit, wint.']],
    roulette: ['Zet fiches op getallen of kleuren en kijk waar de bal valt.', ['Kies een fiche en tik op de tafel.', 'Druk op Draai.', 'Ligt de bal op jouw getal of vak, dan krijg je uitbetaald.']],
    holdem: ['Speel poker tegen de bank met vijf gedeelde kaarten.', ['Zet je ante in en krijg twee kaarten.', 'Bekijk de flop en speel mee of pas.', 'De beste hand van vijf kaarten wint.']],
    videopoker: ['Maak de beste pokerhand met één keer ruilen.', ['Zet in en krijg vijf kaarten.', 'Houd de kaarten vast die je wilt bewaren.', 'Ruil de rest; je hand bepaalt de uitbetaling.']],
    baccarat: ['Zet in op de speler, de bank of gelijkspel.', ['Kies een vak en zet in.', 'Beide kanten krijgen twee of drie kaarten.', 'Wie het dichtst bij 9 komt, wint.']],
    rad: ['Eén gratis draai per dag, zonder inzet.', ['Druk op Draai.', 'Het rad stopt op een vak.', 'Je krijgt wat er op het vak staat.']]
  };
  // toetsen op de computer, voor elk spel dezelfde opbouw: spatie is de hoofdknop, + en − de inzet, Esc naar de uitslag
  const HOOFD = { suikerbaron: 'draaien', visdief: 'draaien', draak: 'draaien', hoogvlieger: 'opstijgen en uitstappen', mijnenveld: 'beginnen en uitbetalen',
    kraslot: 'een lot kopen en alles openkrassen', blackjack: 'delen', roulette: 'draaien', holdem: 'delen', videopoker: 'delen en ruilen', baccarat: 'delen', rad: 'draaien' };
  const FICHES = new Set(['roulette', 'baccarat']);
  const toetsZin = id => `Spatie: ${HOOFD[id]}.` + (id === 'rad' ? '' : FICHES.has(id) ? ' Cijfers: een fiche kiezen. Esc: meteen naar de uitslag.' : ' + en −: je inzet. Esc: meteen naar de uitslag.');
  const SCHOMMEL = ['je kiest het zelf: veilige inzetten schommelen weinig, één getal veel', 'laag: vaak iets terug, zelden veel', 'middel: soms een tijd niets, soms een flinke winst', 'hoog: vaak niets, af en toe heel veel'];

  // ---------------------------------------------------------------- spellen
  const spellen = new Map();
  C.spel = function (id, def) { spellen.set(id, def); };

  // ---------------------------------------------------------------- verzoeken
  function zetKlok(r) {
    const t = +r.headers.get('x-ow-tijd');
    if (t && OW.klok && OW.klok.zet) OW.klok.zet(t, null, OW.klok.lokaal ? OW.klok.lokaal() : undefined);
  }
  class Fout extends Error {
    constructor(status, code, tekst, lijf) { super(tekst || 'Er ging iets mis. Probeer het nog eens.'); this.status = status; this.code = code || null; this.lijf = lijf || null; }
  }
  // één poging; een netwerkfout of 502/503/504 geeft null (opnieuw proberen), de rest een antwoord of een Fout
  async function poging(pad, lijf, keepalive) {
    let r;
    try {
      r = await fetch(pad, { method: lijf === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: !!keepalive,
        headers: lijf === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'X-OW': '1', 'Content-Type': 'application/json' },
        body: lijf === undefined ? undefined : JSON.stringify(lijf) });
    } catch (e) { return null; }
    if (r.status === 502 || r.status === 503 || r.status === 504) return null;
    zetKlok(r);
    let j = null;
    try { j = await r.json(); } catch (e) { j = null; }
    if (r.status === 401) { location.assign('/inloggen?terug=' + encodeURIComponent(location.pathname)); throw new Fout(401, 'sessie'); }
    if (!r.ok) throw new Fout(r.status, j && j.code, j && j.fout, Object.assign({ retry: +r.headers.get('retry-after') || 0 }, j));
    return { j };
  }
  // opnieuw tot het lukt of de schil dicht is; storing(ms sinds begin) zet de balk
  async function stuur(pad, lijf, o) {
    o = o || {};
    const begin = OW.klok.lokaal();                  // één klok (kern/klok.js)
    let n = 0;
    for (;;) {
      let uit;
      try { uit = await poging(pad, lijf); } catch (e) {
        // te snel of rem: de ronde is niet geboekt; na het wachten hetzelfde verzoek
        if (e.code === 'te_snel' || e.code === 'rem') { await slaap(Math.min(4000, (e.lijf && (e.lijf.wacht_ms || e.lijf.retry * 1000)) || 300) + 20); continue; }
        throw e;
      }
      if (uit) { if (o.storing) o.storing(-1); return uit.j; }
      if (o.weg && o.weg()) throw new Fout(0, 'weg');
      const ms = OW.klok.lokaal() - begin;
      if (o.storing) o.storing(ms);
      const wachten = Math.min(8000, 500 * Math.pow(2, n++)) * (1 + Math.random() * 0.3);
      await Promise.race([slaap(wachten), new Promise(r => w.addEventListener('online', r, { once: true }))]);
    }
  }
  C.vraag = stuur;
  C.Fout = Fout;

  function leesOpen() { try { return JSON.parse(w.localStorage.getItem(OPEN_SLEUTEL) || 'null'); } catch (e) { return null; } }
  function zetOpen(x) { OW.bewaar.lokaal(OPEN_SLEUTEL, x || null); }   // localStorage alleen via kern/bewaar.js

  // saldo van de speler zoals de server het laatst gaf
  const saldo = { wit: 0, zwart: 0, nts: 0, bekend: false };
  // nog_te_zien van de server telt rondes die hier al getoond zijn maar nog niet als gezien gemeld (dat gaat mee met het
  // volgende verzoek): die tellen hier niet meer. Anders zet een laat antwoord (de wachtlus van Hoogvlieger, een tweede tik)
  // de winst van een getoonde ronde weer van het saldo in de kop af.
  function neemSaldo(r) {
    if (r && r.tegoed) { saldo.wit = r.tegoed.wit; saldo.zwart = r.tegoed.zwart; saldo.bekend = true; }
    if (r && typeof r.nog_te_zien === 'number') {
      let n = r.nog_te_zien;
      for (const [id, uit] of getoondUit) { if (gezien.has(id)) n -= uit; else getoondUit.delete(id); }
      saldo.nts = Math.max(0, n);
    }
  }
  function vanT() {
    const t = w.T && w.T.tegoed;
    if (t && !saldo.bekend) { saldo.wit = t.bank || 0; saldo.zwart = t.zwart || 0; }
  }
  const kanaal = typeof w.BroadcastChannel === 'function' ? new w.BroadcastChannel('ow-casino') : null;
  if (kanaal) kanaal.onmessage = e => { if (e.data && e.data.soort === 'saldo') { Object.assign(saldo, e.data.saldo); if (huidig) huidig.kopSaldo(); } };
  function naarSchil() {
    // T alleen bijwerken als er niets meer onbekeken is (anders zou de HUD een bonus verraden)
    if (saldo.nts > 0 || !w.T || !w.T.tegoed) return;
    OW.tegoed.neem({ tegoed: Object.assign({}, w.T.tegoed, { bank: saldo.wit, zwart: saldo.zwart }) });
    if (kanaal) kanaal.postMessage({ soort: 'saldo', saldo: { wit: saldo.wit, zwart: saldo.zwart, nts: saldo.nts, bekend: true } });
  }

  // netto deze sessie (dit tabblad), over alle spellen
  function sessie() {
    try { return JSON.parse(w.sessionStorage.getItem('ow_casino_sessie') || '{"netto":0,"rondes":0}'); } catch (e) { return { netto: 0, rondes: 0 }; }
  }
  function sessieBij(netto) {
    const s = sessie(); s.netto += netto; s.rondes++;
    try { w.sessionStorage.setItem('ow_casino_sessie', JSON.stringify(s)); } catch (e) { /* uit */ }
    return s;
  }

  // gezien: [[ronde_id, tot]] gaat mee met het volgende verzoek, en bij pagehide los
  const gezien = new Map();
  const getoondUit = new Map();                    // ronde_id → uit van een getoonde ronde die nog in `gezien` wacht
  function gezienLijst() { return Array.from(gezien.entries()).slice(-20); }
  function stuurGezien() {
    if (!gezien.size) return;
    const lijst = gezienLijst();
    gezien.clear();
    poging('/api/casino/gezien', { gezien: lijst }, true).catch(() => {});
  }
  w.addEventListener('pagehide', stuurGezien);

  // ---------------------------------------------------------------- "Zo werkt het"
  function uitleg(id, opener, extra) {
    const s = C.data.SPELLEN.find(x => x.id === id);
    if (!s) return null;
    const [zin, stappen] = UITLEG[id] || ['', []];
    const lim = C.speler && C.speler.limieten;
    const max = lim && lim.maxInzet ? lim.maxInzet[id] : null;
    const pct = (s.rtp / 100).toLocaleString('nl-NL', { maximumFractionDigits: 2 });
    const terug100 = Math.floor(s.rtp / 100);
    const tabel = extra && extra.tabel ? extra.tabel() : null;
    const inhoud = h`<div class="uitleg">
      <p class="uitleg__zin">${zin}</p>
      <ol class="uitleg__stappen">${stappen.map((t, i) => h`<li><span class="uitleg__nr" aria-hidden="true">${i + 1}</span><span>${t}</span></li>`)}</ol>
      ${tabel ? h`<h3 class="uitleg__kop">Uitbetaling</h3>${tabel}` : ''}
      <h3 class="uitleg__kop">Kansen</h3>
      ${id === 'rad' ? h`<p>Het rad heeft 20 even grote vakken: wat je ziet is je kans. Er is geen inzet.</p>` : h`
      <dl class="uitleg__feiten">
        <div><dt>Terugbetaling</dt><dd>${pct}%: van elke € 100 inzet krijg je op lange termijn gemiddeld € ${terug100} terug. In één sessie kan het veel meer of veel minder zijn.</dd></div>
        <div><dt>Schommeling</dt><dd>${SCHOMMEL[s.vol] || SCHOMMEL[0]}</dd></div>
        <div><dt>Grootste winst</dt><dd>${s.max.toLocaleString('nl-NL')} keer je inzet</dd></div>
        ${lim ? h`<div><dt>Jouw inzet</dt><dd>van ${geld(lim.minInzet)} tot ${max ? geld(max) : 'je maximum'} per ronde${lim.lidK > 1 ? `. Als ${C.speler && C.speler.lid === 'hr' ? 'High roller' : 'VIP'} rekent het casino met ${lim.lidK.toLocaleString('nl-NL')} keer de limieten van je rang: een hogere inzet, een grotere uitbetaling en ruimere grenzen per dag` : ''}. ${kaartUitleg()}</dd></div>` : ''}
        ${ANTE_UITLEG[id] ? h`<div><dt>Ante</dt><dd>${ANTE_UITLEG[id]()}</dd></div>` : ''}
        <div><dt>Onderbroken ronde</dt><dd>De uitslag staat al vast op de server voordat je hem ziet. Valt je verbinding weg of ververs je de pagina, dan zie je dezelfde uitslag zodra je terug bent.</dd></div>
      </dl>`}
      <h3 class="uitleg__kop">Toetsen</h3>
      <p class="uitleg__toets">${toetsZin(id)}</p>
      <p class="uitleg__vast">Elk spel heeft een vaste uitbetaling (RTP), voor iedereen gelijk, ook voor leden. Over veel rondes verlies je altijd een klein deel. Merk je dat spelen je meer kost dan plezier oplevert, ook met nepgeld? Neem pauze of zet het casino uit. Wil je praten over gokken, ook over spellen zonder echt geld? Kijk op openovergokken.nl.</p>
      <p class="uitleg__regel">${REGEL}</p>
    </div>`;
    return OW.venster({ titel: 'Zo werkt ' + s.naam, opener, inhoud, klasse: 'blad--casino' });
  }

  // ante: wat het kost en wat het doet, uit casino-data.js (C1)
  const ANTE_UITLEG = {
    suikerbaron: () => `Met Ante aan kost je draai ${pr(C.data.v1.suikerbaron.ante.prijs)} keer je inzet en vallen er vaker lolly's: de bonus komt ongeveer 1 op 184 draaien in plaats van 1 op 330. Je winst rekent met je gewone inzet. Terugbetaling met ante ongeveer 94,5%, iets minder dan zonder. Ante en Bonus kopen gaan niet samen.`,
    visdief: () => `Met Ante aan kost je draai ${pr(C.data.v1.visdief.ante.prijs)} keer je inzet en vallen er vaker boeien: de bonus komt ongeveer 1 op 128 draaien in plaats van 1 op 247. Je winst rekent met je gewone inzet. Terugbetaling met ante 95,94%, iets minder dan zonder. Ante en Bonus kopen gaan niet samen.`
  };
  function pr(x) { return (x / 100).toLocaleString('nl-NL'); }
  // casinokaart: waar je staat, wat je hoogste inzet is en wat er nog nodig is (C1)
  function kaartUitleg() {
    const k = C.speler && C.speler.kaartstand;
    if (!k) return '';
    const lid = C.speler.lid || 'gratis';
    let f = 1;
    try { f = OW.regels.lid.van('casinoLimiet', lid); } catch (e) { f = 1; }
    const lidZin = f > 1 ? ` Als ${lid === 'hr' ? 'High roller' : 'VIP'} telt je inzet ${f.toLocaleString('nl-NL')} keer voor je kaart.` : '';
    return `Je casinokaart is ${k.naam}${k.draai ? `: draaien tot ${geld(k.draai)}` : ''}.` + (k.volgende ? ` Nog ${geld(k.volgende.nog)} inzetten tot ${k.volgende.naam} (tot ${geld(k.volgende.draai)}).` : ' Dat is de hoogste kaart.') + lidZin;
  }

  // limieten van de server, met je eigen grens per ronde erin (Je grenzen): de stappen van de inzet gaan dan niet verder
  // dan je grens, in plaats van dat de server pas na Delen nee zegt. Hold'em kost bij de start ante plus 2 × ante.
  function limietenMetGrens() {
    const l = C.speler && C.speler.limieten;
    if (!l) return null;
    const g = C.speler.grenzen && C.speler.grenzen.nu ? C.speler.grenzen.nu.inzet : null;
    if (!Number.isSafeInteger(g)) return l;
    const maxInzet = {};
    for (const k of Object.keys(l.maxInzet || {})) maxInzet[k] = Math.max(l.minInzet, Math.min(l.maxInzet[k], k === 'holdem' ? Math.floor(g / 3) : g));
    return Object.assign({}, l, { maxInzet, eigenInzet: g });
  }

  // ---------------------------------------------------------------- de schil
  let huidig = null;
  const feestLog = [];

  function open(root, id) {
    if (huidig) sluit();
    const def = spellen.get(id);
    const s = C.data.SPELLEN.find(x => x.id === id);
    const pad = '/game/casino/' + id;
    document.documentElement.classList.add('in-casinospel');
    document.title = s.naam + ' · Casino · Onderwereld';
    vanT();

    OW.morph(root, h`<div class="cspel" data-spel="${id}">
      <header class="cspel__kop">
        <a class="cspel__terug" href="/game/casino" data-nav>${ico('pijl-l')}<span class="vh">Terug naar de lobby</span></a>
        <h1 class="cspel__naam" tabindex="-1">${s.naam}</h1>
        <p class="cspel__saldo"><span class="vh">Saldo, spelgeld: </span><b class="getal" data-saldo></b></p>
        <button type="button" class="cspel__knop" data-cs="geluid" aria-pressed="false">${ico('geluid')}<span class="vh">Geluid</span></button>
        <button type="button" class="cspel__knop" data-cs="meer" aria-haspopup="dialog">${ico('menu')}<span class="vh">Meer: uitleg, snelheid, ander spel</span></button>
      </header>
      <div class="cspel__veld" data-veld></div>
      <div class="cspel__onder">
        <p class="cspel__melding" data-melding role="status" hidden></p>
        <div class="cspel__balk" data-balk></div>
        <a class="cspel__kaart" href="/game/casino/kaart" data-nav data-kaart hidden></a>
        <p class="cspel__regel"><span>${REGEL}</span><span class="cspel__netto" data-netto></span></p>
      </div>
      <p class="vh" aria-live="polite" data-live></p>
      <div class="cspel__dicht" data-dicht hidden></div>
    </div>`.html);
    const el = root.firstElementChild;
    const q = sel => el.querySelector(sel);
    const st = {
      id, pad, el, def, spel: null, bezig: false, gesloten: false, slot: null, toonSaldo: null,
      kopSaldo() {
        const b = q('[data-saldo]');
        // nooit onder nul: een onbekeken winst elders (nog_te_zien) kan groter zijn dan wat je nu hebt
        const c = Math.max(0, st.toonSaldo != null ? st.toonSaldo : saldo.wit + saldo.zwart - saldo.nts);
        const t = geld(c);
        if (b && b.textContent !== t) b.textContent = t;
      }
    };
    huidig = st;
    zetLid(st);
    st.kopSaldo();
    zetNetto(q('[data-netto]'));
    zetGeluidKnop(q('[data-cs="geluid"]'));

    // het spel zelf: meteen als de module er is, anders staat de schil er al (kop, lege balk, spelgeldregel) en komt het spel
    // erin zodra zijn bundel binnen is (lobby.js begon daar al mee bij de tik)
    if (def) return start(st);
    OW.morph(q('[data-veld]'), h`<div class="cspel__laad" aria-hidden="true"><img src="${C.covers.url(id)}" alt="" width="320" height="200" decoding="async"></div>`.html);
    OW.morph(q('[data-balk]'), '<div class="cspel__balkleeg" aria-hidden="true"></div>');
    st.el.classList.add('is-laad');
    (C.laad ? C.laad(id) : Promise.resolve(false)).then(() => {
      if (huidig !== st || st.gesloten) return;
      st.def = spellen.get(id);
      st.el.classList.remove('is-laad');
      if (!st.def) {
        OW.morph(q('[data-veld]'), h`<div class="cspel__fout"><p>${s.naam} gaat nu niet open. Probeer het nog eens.</p><a class="knop knop--hoofd" href="/game/casino" data-nav>Naar de lobby</a></div>`.html);
        return;
      }
      q('[data-veld]').replaceChildren(); q('[data-balk]').replaceChildren();
      start(st);
    });
    return st;
  }

  function start(st) {
    const { id, el, def } = st;
    const q = sel => el.querySelector(sel);
    if (C.gespeeld) C.gespeeld(id);
    // de schil die het spel krijgt
    const schil = {
      id, veld: q('[data-veld]'), balk: q('[data-balk]'), geluid: C.geluid, bord: C.bord, data: C.data,
      bezig: () => st.bezig,
      saldo: () => saldo.wit + saldo.zwart - saldo.nts,
      toonSaldo(c) { st.toonSaldo = c; st.kopSaldo(); },
      limieten: () => limietenMetGrens(),
      voorkeur() { const v = C.voorkeur(); if (!v[id] || typeof v[id] !== 'object') v[id] = {}; return v[id]; },
      bewaar() { OW.na(); },
      snelheid() { const v = C.voorkeur(); return [1, 2, 3].includes(v.snel) ? v.snel : 1; },
      minderBeweging() {
        const b = document.documentElement.getAttribute('data-beweging');
        return b === 'weinig' || (b !== 'vol' && !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches));
      },
      // eerst leeg, dan de zin (zo leest een schermlezer ook dezelfde zin opnieuw voor); een nieuwe zin vervangt een zin die nog
      // wacht, anders schrijft een oudere zin ("Veilig") na 60 ms over de nieuwe ("Je krijgt") heen
      zeg(t) {
        const l = q('[data-live]');
        if (!l) return;
        clearTimeout(st.zegKlok);
        l.textContent = '';
        st.zegKlok = setTimeout(() => { l.textContent = t; }, 60);
      },
      melding(t, soort) {
        const m = q('[data-melding]');
        if (!m) return;
        m.textContent = t || '';
        m.hidden = !t;
        m.className = 'cspel__melding' + (soort ? ' cspel__melding--' + soort : '');
      },
      ronde: verzoek => ronde(st, verzoek),
      // keuzerondes: POST /api/casino/actie met hetzelfde opnieuw proberen, dezelfde storingsregel en hetzelfde saldo als
      // ronde(); lijf = {ronde_id, stap, actie, arg?, x_gezien?}. Geeft de Ronde, bij een fout met ronde die ronde met
      // _fout (zie actie()), anders null.
      actie: lijf => actie(st, lijf),
      // saldo uit een Ronde die het spel zelf ophaalde (/wacht, /rad, /ronde/:id)
      neem(r) { neemSaldo(r); st.kopSaldo(); },
      feest(r, tPerf) {
        const x = r.inzet > 0 ? r.uit / r.inzet : 0;
        const naam = C.geluid.feest(x, tPerf);
        // voor de tests en de controle: nooit feest bij een uitbetaling die niet hoger is dan de inzet
        feestLog.push({ ronde_id: r.ronde_id, inzet: r.inzet, uit: r.uit, geluid: naam, feest: naam !== 'terug' });
        if (feestLog.length > 200) feestLog.shift();
        return naam;
      },
      klaar(r, zin) {
        if (r.status === 'klaar') { gezien.set(r.ronde_id, r.stappen || 1); getoondUit.set(r.ronde_id, r.uit || 0); }
        saldo.nts = Math.max(0, saldo.nts - (r.uit || 0));
        st.toonSaldo = null;
        st.kopSaldo();
        naarSchil();
        // gratis (rad, gratis kraslot) telt niet mee in je uitslag, net als in de statistieken
        const metGeld = r.inzet > 0;
        if (!r._hervat && metGeld) { sessieBij((r.uit || 0) - (r.inzet || 0)); zetNetto(q('[data-netto]')); kaartBij(st, r.inzet); }
        if (zin) schil.zeg(zin);
        if (C.speler && C.speler.vandaag && !r._hervat && metGeld) { C.speler.vandaag.netto += (r.uit || 0) - r.inzet; C.speler.vandaag.rondes++; }
        return r.inzet > 0 ? r.uit / r.inzet : 0;
      },
      uitleg: opener => uitleg(id, opener, st.spel && st.spel.uitleg)
    };
    st.schil = schil;
    try { st.spel = def.maak(schil); } catch (e) { OW.fout(e, 'casino ' + id); return st; }

    // tweede tabblad: het slot op dit spel
    neemSlot(st, false);
    // speler (limieten) en wat nog open is: op de achtergrond, het spel is al bruikbaar
    hervat(st);
    // geluid alvast klaarzetten in rust (de AudioContext maken kost een lang frame; de eerste tik hoeft hem dan alleen te hervatten)
    const geluidKlaar = () => { if (!st.gesloten && C.geluid.isAan()) C.geluid.ontgrendel(); };
    if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(geluidKlaar, { timeout: 2000 }); else setTimeout(geluidKlaar, 600);
    return st;
  }

  function neemSlot(st, steel) {
    if (!navigator.locks || !navigator.locks.request) return;
    let vrij;
    const vast = new Promise(r => { vrij = r; });
    st.slotVrij = vrij;
    navigator.locks.request('casino-' + st.id, steel ? { steal: true } : { ifAvailable: true }, lock => {
      if (st.gesloten) return null;
      if (!lock) { toonDicht(st, true); return null; }
      toonDicht(st, false);
      return vast;
    }).catch(() => { if (!st.gesloten) toonDicht(st, true); });
  }
  function toonDicht(st, aan) {
    const d = st.el.querySelector('[data-dicht]');
    if (!d) return;
    d.hidden = !aan;
    st.el.classList.toggle('is-elders', aan);
    if (aan) {
      OW.morph(d, h`<div class="cspel__dicht-kaart"><p>Dit spel is open in een ander tabblad.</p><button type="button" class="knop knop--hoofd" data-cs="hier">Hier verder spelen</button></div>`.html);
      for (const k of st.el.querySelectorAll('.cspel__veld, .cspel__balk')) k.inert = true;
    } else for (const k of st.el.querySelectorAll('.cspel__veld, .cspel__balk')) k.inert = false;
  }

  async function hervat(st) {
    const id = st.id;
    // een verzoek dat nog onderweg was (verversen midden in een ronde): hetzelfde verzoek nog eens
    const open = leesOpen();
    const sp = C.haalSpeler ? C.haalSpeler(true).catch(() => null) : Promise.resolve(null);
    if (open && open.spel === id && open.verzoek) {
      try {
        const r = await stuur('/api/casino/ronde', open.verzoek, { weg: () => st.gesloten, storing: ms => storing(st, ms) });
        zetOpen(null);
        neemSaldo(r);
        if (!st.gesloten && st.spel && st.spel.toon) { r._hervat = true; st.spel.toon(r, { hervat: true }); }
        return;
      } catch (e) {
        zetOpen(null);
        if (e.code === 'verlopen' && !st.gesloten) st.schil.melding('Je draai is niet doorgegaan. Er is niets afgeschreven.');
      }
    }
    await sp;
    if (st.gesloten) return;
    const sp2 = C.speler;
    if (sp2 && sp2.tegoed && !saldo.nts) { saldo.wit = sp2.tegoed.wit; saldo.zwart = sp2.tegoed.zwart; saldo.bekend = true; }
    const lijst = (C.open || []).filter(r => r.spel === id);
    if (lijst.length) { saldo.nts = lijst[0].nog_te_zien || 0; neemSaldo(lijst[lijst.length - 1]); }
    st.kopSaldo();
    const r = lijst[lijst.length - 1];
    if (r && st.spel && st.spel.toon) { r._hervat = true; st.spel.toon(r, { hervat: true }); }
    zetLid(st);
    zetKaart(st);
    if (st.spel && st.spel.limieten) st.spel.limieten();
  }

  // casinokaart bij de inzet (C1): niveau, hoogste inzet en hoeveel nog tot het volgende niveau, met een balkje
  function kaartRegelHtml(k, kort) {
    const kr = c => OW.geld.tekst(c, { soort: 'bezit', ruimte: 'krap' });
    const vol = k.volgende;
    const vorig = k.drempels && k.drempels[k.niveau] ? k.drempels[k.niveau].vanaf : C.data && C.data.KAART ? C.data.KAART[k.niveau].vanaf : 0;
    const lim = C.speler && C.speler.limieten;
    const grens = (lim && lim.maxInzet && lim.maxInzet.suikerbaron) || k.draai;
    const pct = vol ? Math.max(0, Math.min(100, Math.floor((k.stand - vorig) * 100 / Math.max(1, vol.vanaf - vorig)))) : 100;
    return h`<span class="ckaart__chip ckaart__chip--${k.naam.toLowerCase()}">${k.naam}</span>
      <span class="ckaart__tekst">${grens ? `Tot ${kr(grens)} per draai` : 'Inzet volgens je rang'}${vol ? h`<span class="ckaart__nog"> · nog ${kr(vol.nog)} tot ${vol.naam}${kort || vol.meer === false ? '' : ` (${kr(vol.draai)})`}</span>` : ' · hoogste kaart'}</span>
      <span class="ckaart__balk" aria-hidden="true"><i style="inline-size:${pct}%"></i></span>`;
  }
  C.kaartRegelHtml = kaartRegelHtml;
  function zetKaart(st) {
    const a = st.el.querySelector('[data-kaart]');
    const k = C.speler && C.speler.kaartstand;
    if (!a || !k || st.id === 'rad') return;
    OW.morph(a, kaartRegelHtml(k, true).html);
    a.setAttribute('aria-label', `Casinokaart ${k.naam}${k.volgende ? `, nog ${OW.geld.tekst(k.volgende.nog, { soort: 'bezit' })} inzetten tot ${k.volgende.naam}` : ''}. Naar je casinokaart.`);
    a.hidden = false;
  }
  // na een ronde: de inzet telt meteen mee (gewogen met het huisvoordeel van het spel en × lidmaatschap, zoals de server;
  // bijzetten en ante rekent de server precies, het overzicht neemt dat bij het volgende ophalen over); bij een nieuw niveau
  // de limieten opnieuw halen
  function kaartBij(st, inzet) {
    const k = C.speler && C.speler.kaartstand;
    if (!k || !(inzet > 0)) return;
    let f = 1, g = 1;
    try { f = OW.regels.lid.van('casinoLimiet', C.speler.lid || 'gratis'); } catch (e) { f = 1; }
    if (C.data && C.data.kaartGewicht) g = C.data.kaartGewicht(st.id);
    k.stand += Math.floor(inzet * g * f + 1e-6);
    if (k.volgende) {
      k.volgende.nog = Math.max(0, k.volgende.vanaf - k.stand);
      if (k.stand >= k.volgende.vanaf && C.haalSpeler) {
        const naam = k.volgende.naam;
        C.haalSpeler(true).then(() => {
          if (st.gesloten) return;
          zetKaart(st);
          if (st.spel && st.spel.limieten) st.spel.limieten();
          const n = C.speler.kaartstand;
          st.schil.melding(`Je casinokaart is nu ${naam}: je mag tot ${geld(n.draai)} per draai inzetten.`);
        }).catch(() => {});
      }
    }
    zetKaart(st);
  }

  // VIP en High roller: eigen fiches (VIP gouden rand, High roller zwart met goud) en bij High roller een eigen lakenkleur.
  // De spellen lezen het uit [data-lid] op .cspel (css; roulette bakt de kleur van het laken in het wiel).
  function zetLid(st) {
    const l = C.speler && C.speler.lid;
    const lid = l === 'vip' || l === 'hr' ? l : '';
    if ((st.el.getAttribute('data-lid') || '') === lid) return;
    if (lid) st.el.setAttribute('data-lid', lid); else st.el.removeAttribute('data-lid');
  }

  function storing(st, ms) {
    if (st.gesloten) return;
    const m = st.schil;
    if (ms < 0) { st.el.classList.remove('is-storing'); if (st.storingTekst) { m.melding(''); st.storingTekst = null; } return; }
    if (ms >= 30000) { st.storingTekst = 'We halen je uitslag op zodra je weer verbinding hebt.'; m.melding(st.storingTekst, 'storing'); st.el.classList.add('is-storing'); }
    else if (ms >= 4000) { st.storingTekst = 'Verbinding kwijt. We proberen het opnieuw.'; m.melding(st.storingTekst, 'storing'); st.el.classList.add('is-storing'); }
  }

  const ZINNEN = {
    te_weinig: 'Je hebt niet genoeg spelgeld voor deze inzet. De bank vind je onder Geld.',
    verlopen: 'Je draai is niet doorgegaan. Er is niets afgeschreven.',
    bevestig: 'Lees eerst de uitleg bij de ingang van het casino.'
  };
  async function ronde(st, v) {
    if (st.bezig || st.gesloten) return null;
    st.bezig = true;                                     // vóór de eerste await: een tweede tik doet niets
    st.el.classList.add('is-bezig');
    const verzoek = {
      ronde_id: OW.ulid(), spel: st.id, motor: C.motoren.HUIDIG[st.id], inzet: v.inzet, keuze: v.keuze || {},
      betaal: 'auto', gezien: gezienLijst()
    };
    zetOpen({ ronde_id: verzoek.ronde_id, spel: st.id, verzoek });
    try {
      const r = await stuur('/api/casino/ronde', verzoek, { weg: () => st.gesloten, storing: ms => storing(st, ms) });
      for (const g of verzoek.gezien) gezien.delete(g[0]);
      zetOpen(null);
      neemSaldo(r);
      return r;
    } catch (e) {
      if (e.code !== 'weg') zetOpen(null);
      if (e.code === 'weg') return null;
      st.schil.melding(ZINNEN[e.code] || e.message, 'fout');
      if (e.code === 'open_ronde' && e.lijf && e.lijf.ronde && st.spel.toon) { e.lijf.ronde._hervat = true; st.spel.toon(e.lijf.ronde, { hervat: true }); }
      if (C.geluid) C.geluid.speel('fout');
      return null;
    } finally {
      st.bezig = false;
      st.el.classList.remove('is-bezig');
    }
  }

  async function actie(st, lijf) {
    if (st.gesloten) return null;
    try {
      const r = await stuur('/api/casino/actie', lijf, { weg: () => st.gesloten, storing: ms => storing(st, ms) });
      neemSaldo(r);
      st.kopSaldo();
      return r;
    } catch (e) {
      if (e.code === 'weg') return null;
      // de server stuurt de ronde mee (al verder gespeeld door dubbel tikken of in een ander tabblad, of deze keuze mocht
      // niet): het spel krijgt die ronde terug met _fout = de code en maakt zelf af (vakje, uitstappen, de hand)
      if (e.lijf && e.lijf.ronde) {
        neemSaldo(e.lijf.ronde);
        st.kopSaldo();
        if (e.code !== 'stap') { st.schil.melding(ZINNEN[e.code] || e.message, 'fout'); if (C.geluid) C.geluid.speel('fout'); }
        e.lijf.ronde._fout = e.code || 'fout';
        return e.lijf.ronde;
      }
      st.schil.melding(ZINNEN[e.code] || e.message, 'fout');
      if (C.geluid) C.geluid.speel('fout');
      return null;
    }
  }

  function zetNetto(el) {
    if (!el) return;
    const s = sessie();
    el.textContent = s.rondes ? 'Netto deze sessie ' + OW.geld.tekst(s.netto, { soort: 'gewoon', teken: true, centen: Math.round(s.netto) % 100 !== 0 }) : '';
  }
  function zetGeluidKnop(k) {
    if (!k) return;
    const aan = C.geluid.isAan();
    k.setAttribute('aria-pressed', aan ? 'true' : 'false');
    const use = k.querySelector('use');
    if (use) use.setAttribute('href', aan ? '#i-geluid' : '#i-kruis');
    k.querySelector('.vh').textContent = aan ? 'Geluid staat aan' : 'Geluid staat uit';
  }

  // Extra rijen in het ⋯-menu van een spel (casino-extra). Een pagina zet ze in OW.casino.meerExtra, ook voordat deze kern
  // geladen is: { id, href, ico, titel, sub, plek: 'boven' (onder Zo werkt het en Snelheid) | 'onder' (na Je grenzen) }, of
  // een functie (spelId) → zo'n rij of null. Elke rij is een link met data-nav en data-sluit: het venster gaat dicht en de
  // router gaat naar de pagina. Een tweede rij met dezelfde id telt niet.
  const meerExtra = C.meerExtra = Array.isArray(C.meerExtra) ? C.meerExtra : [];
  function meerRijen(id, plek) {
    const gehad = new Set();
    const uit = [];
    for (const x of meerExtra) {
      let r = null;
      try { r = typeof x === 'function' ? x(id) : x; } catch (e) { OW.fout(e, 'casino meerExtra'); }
      if (!r || !r.href || (r.plek === 'boven' ? 'boven' : 'onder') !== plek || gehad.has(r.id || r.href)) continue;
      gehad.add(r.id || r.href);
      uit.push(h`<a class="rij" href="${r.href}" data-nav data-sluit data-cs-extra${r.id ? h` data-cs-rij="${r.id}"` : ''}>${ico(r.ico || 'pijl-r', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">${r.titel || ''}</span>${r.sub ? h`<span class="rij__sub">${r.sub}</span>` : ''}</span></a>`);
    }
    return uit;
  }

  function meer(st, opener) {
    const v = C.voorkeur();
    const snel = [1, 2, 3].includes(v.snel) ? v.snel : 1;
    const andere = C.data.SPELLEN.filter(s => s.id !== st.id && C.heeftModule(s.id));
    OW.venster({
      titel: C.data.SPELLEN.find(s => s.id === st.id).naam, opener, klasse: 'blad--casino',
      inhoud: h`<div class="stapel">
        <button type="button" class="rij rij--knop" data-cs="uitleg">${ico('info', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Zo werkt het</span><span class="rij__sub">Regels, uitbetaling en kansen</span></span></button>
        <fieldset class="cs-snel"><legend>Snelheid van de animatie</legend><div class="schakel" role="radiogroup">
          ${[1, 2, 3].map(n => h`<button type="button" role="radio" class="schakel__knop" aria-checked="${n === snel ? 'true' : 'false'}" data-cs="snel" data-n="${n}">${n}×</button>`)}</div></fieldset>
        ${meerRijen(st.id, 'boven')}
        ${andere.length ? h`<h3 class="uitleg__kop">Ander spel</h3><ul class="cs-ander" role="list">${andere.map(s => h`<li><a href="/game/casino/${s.id}" data-nav data-sluit><img src="${C.covers.url(s.id, 'mini')}" alt="" width="56" height="56"><span>${s.naam}</span></a></li>`)}</ul>` : ''}
        <a class="rij" href="/game/casino/grenzen" data-nav data-sluit>${ico('slot', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Je grenzen</span><span class="rij__sub">Pauze, verlies en speeltijd</span></span></a>
        ${meerRijen(st.id, 'onder')}
        <p class="uitleg__regel">${REGEL}</p></div>`
    });
  }

  // klikken binnen de schil (knoppen van de kop en vensters); toetsen gaan eerst naar het spel
  document.addEventListener('click', e => {
    if (!huidig) return;
    const k = e.target.closest && e.target.closest('[data-cs]');
    if (!k) return;
    const wat = k.getAttribute('data-cs');
    const st = huidig;
    if (wat === 'geluid') { C.geluid.aan(!C.geluid.isAan()); zetGeluidKnop(k); if (C.geluid.isAan()) C.geluid.speel('fiche'); }
    else if (wat === 'meer') meer(st, k);
    else if (wat === 'uitleg') { if (OW.venster.open) OW.venster.open.sluit(); uitleg(st.id, st.el.querySelector('[data-cs="meer"]'), st.spel && st.spel.uitleg); }
    else if (wat === 'snel') {
      C.voorkeur().snel = +k.getAttribute('data-n'); OW.na();
      for (const b of k.parentNode.querySelectorAll('[data-cs="snel"]')) b.setAttribute('aria-checked', b === k ? 'true' : 'false');
    } else if (wat === 'hier') neemSlot(st, true);
  });
  document.addEventListener('keydown', e => {
    if (!huidig || !huidig.spel || OW.venster.open || huidig.el.classList.contains('is-elders')) return;
    if (huidig.spel.toets) huidig.spel.toets(e);
  });
  // eerste tik ontgrendelt het geluid (iOS en Chrome willen een gebaar)
  document.addEventListener('pointerdown', () => { if (huidig && C.geluid.isAan()) C.geluid.ontgrendel(); }, { capture: true, passive: true });

  function sluit() {
    const st = huidig;
    if (!st) return;
    huidig = null;
    st.gesloten = true;
    if (st.slotVrij) st.slotVrij();
    try { if (st.spel && st.spel.stop) st.spel.stop(); } catch (e) { OW.fout(e, 'casino stop'); }
    C.geluid.stop();
    stuurGezien();
    naarSchil();
    document.documentElement.classList.remove('in-casinospel');
  }

  C.schil = {
    spellen, open, sluit, uitleg, saldo, UITLEG, REGEL, HOOFD, feestLog, meerExtra,
    huidig: () => huidig,
    // na elke ronde van de vakken (lobby.js haakt in OW.ververs): de pagina verlaten = het spel sluiten
    ververs() { if (huidig && (!OW.router.huidig || OW.router.huidig.pad !== huidig.pad || !huidig.el.isConnected)) sluit(); }
  };
})(globalThis);
