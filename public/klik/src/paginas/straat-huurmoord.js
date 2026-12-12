/* paginas/straat-huurmoord.js (M2-19, ontwerp 03 §4.3, 01 §11): Straat › Huurmoord, alleen tegen computerdoelwitten.
 *
 * GET /api/huurmoord: contracten, je lopende opdracht, de wachttijd tot een nieuw contract en het wraakvenster.
 * Verloop: contract kiezen (blad) → POST /aannemen {contract} → voorbereiding met afteller (Afzeggen kan, met een vraag)
 * → POST /start: energie eraf, ticket met zaad → het spel (MG.speel uit de bundel mg, die deze pagina laadt) →
 * POST /einde met de uitslag van het spel → Nasleep in een kaart. Daarna soms de wraak: een rode balk met afteller en
 * POST /wraak {keuze: 'reageren' | 'weigeren'}.
 * De browser stuurt nooit een speler, account of naam als doelwit mee: alleen het id van een contract uit de lijst.
 * Toeslaan speelt altijd het spel `opdracht` (c.uitvoeren van de server, M2-MG groep 5); een contract gaat open als dat spel
 * er is. Overslaan of Stoppen in het spel gaat naar POST /api/huurmoord/stop {ticket, keuze} (vaste uitkomst); zolang die
 * route er niet is, stuurt de pagina na de kortste speeltijd een einde zonder treffers (niets gespeeld). Staat de opdracht
 * na verversen op 'bezig', dan is er een knop Uitslag ophalen die hetzelfde doet.
 * Sfeerbeeld en lidtabel uit OW.straatWerk (paginas/straat-werk.js). Teksten: teksten/huurmoord.js.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.huurmoord) || null;
  const SW = () => OW.straatWerk;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, soort) => OW.geld.tekst(c, { soort: soort || 'bezit' });
  const VANAF = 10;
  const VOORUIT = 2;                     // contracten van de volgende twee rangen zijn zichtbaar
  const DOEL_ICO = ['vizier', 'masker', 'verrekijker', 'koffer', 'envelop', 'hamer', 'oog', 'boot', 'pand', 'diamant', 'bank', 'kroon'];

  const st = { d: null, fout: null, uitslag: null, wraakUit: null, mg: 'nee', n: 0, spelBezig: false };

  function haal() {
    return OW.api.get('/api/huurmoord').then(a => { st.d = a; st.fout = null; OW.na(false); }, e => { st.fout = e; OW.na(false); });
  }
  const contract = id => (st.d && st.d.contracten.find(c => c.id === id)) || null;
  const doelwit = id => TX().doelwitten[id] || { naam: id, zin: '' };
  const doelIco = id => DOEL_ICO[(parseInt(String(id).slice(1), 10) - 1) % DOEL_ICO.length] || 'vizier';
  const heeftSpel = spel => !!(w.MG && typeof w.MG.def === 'function' && w.MG.def(spel));
  // het spel dat je speelt bij toeslaan (de server zegt welk: c.uitvoeren, nu altijd 'opdracht')
  const uitvoer = c => (c && c.uitvoeren) || 'opdracht';
  const spelBekend = () => st.mg === 'ja';

  // ---------------------------------------------------------------- de bundel mg (minigames) in de achtergrond laden
  function laadMg() {
    if (w.MG && typeof w.MG.speel === 'function') { st.mg = 'ja'; return Promise.resolve(true); }
    const url = OW.opstart && OW.opstart.bundels && OW.opstart.bundels.mg;
    if (!url) return Promise.resolve(false);
    if (st.mgLaden) return st.mgLaden;
    st.mg = 'laden';
    st.mgLaden = new Promise(klaar => {
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => { st.mg = 'ja'; OW.na(false); klaar(true); };
      s.onerror = () => { st.mg = 'nee'; st.mgLaden = null; OW.na(false); klaar(false); };
      document.head.append(s);
    });
    return st.mgLaden;
  }

  // ---------------------------------------------------------------- redenen
  function reden(c, i) {
    const t = TX();
    if (i.rang < Math.max(c.rang, VANAF)) return { code: 'rang', tekst: t.blad.rang(SW().rangNaam(Math.max(c.rang, VANAF)), SW().punten(SW().xpTot(Math.max(c.rang, VANAF)))) };
    if (spelBekend() && !heeftSpel(uitvoer(c))) return { code: 'spel', tekst: t.blad.geenSpel };
    if (st.d.opdracht) return { code: 'bezig', tekst: t.blad.ander };
    if (i.cel) return { code: 'cel', tekst: t.cel + ' ' + OW.tijd.duur(i.cel - OW.nu()) + '.', tot: i.cel, voor: t.cel };
    if (i.zh) return { code: 'zh', tekst: t.ziekenhuis + ' ' + OW.tijd.duur(i.zh - OW.nu()) + '.', tot: i.zh, voor: t.ziekenhuis };
    if ((st.d.nieuwTot || 0) > OW.nu()) return { code: 'wacht', tekst: t.blad.nieuwOver + ' ' + OW.tijd.duur(st.d.nieuwTot - OW.nu()) + '.', tot: st.d.nieuwTot, voor: t.blad.nieuwOver };
    return null;
  }
  const redenHtml = r => (r.tot ? h`${r.voor} ${OW.tot(r.tot)}.` : h`${r.tekst}`);

  // ---------------------------------------------------------------- wraak (rode balk)
  function wraakSleutel() {
    const d = st.d;
    return [d && d.wraak ? d.wraak.id : 0, d && d.wraak ? Math.round((d.nu + d.wraak.resterendMs) / 1000) : 0, JSON.stringify(st.wraakUit)];
  }
  function wraakHtml() {
    const t = TX(), d = st.d;
    if (st.wraakUit) {
      const u = st.wraakUit;
      const z = u.keuze === 'weigeren' ? t.wraak.geweigerd : u.gelukt ? t.wraak.gelukt(u.xp) : t.wraak.mislukt(u.gezondheid);
      return h`<div class="wraak wraak--klaar" role="status" data-k="wu">${ico(u.gelukt ? 'vink' : 'info')}<p>${z}</p></div>`;
    }
    if (!d || !d.wraak) return '';
    const i = SW().toestand();
    const en = OW.regels.misdaden.energie(i.rang, 'kraak');
    return h`<div class="wraak" role="alert" data-k="w${d.wraak.id}">
      <div class="wraak__kop">${ico('gezocht')}<div class="krimp"><h2>${t.wraak.kop}</h2><p>${t.wraak.zin}</p></div>
        <span class="wraak__tijd"><small>${t.wraak.tijd}</small><b>${OW.tot(d.nu + d.wraak.resterendMs)}</b></span></div>
      <p class="wraak__uitleg">${t.wraak.tijdUitleg} ${t.wraak.weigerenZin}</p>
      <div class="knoppen"><button type="button" class="knop knop--gevaar" data-actie="hm-wraak" data-arg="reageren">${t.wraak.reageren(en)}</button>
        <button type="button" class="knop knop--stil" data-actie="hm-wraak" data-arg="weigeren">${t.wraak.weigeren}</button></div></div>`;
  }

  // ---------------------------------------------------------------- je contract en de nasleep
  function lopendSleutel() {
    const d = st.d, i = SW().toestand();
    if (!d) return ['laad', !!st.fout];
    const o = d.opdracht;
    return [o ? o.id + o.status + o.klaar : '', o ? o.klaar <= OW.nu() : false, st.n, st.mg, i.energie, !!i.cel, !!i.zh, d.nieuwTot || 0, i.rang, st.spelBezig];
  }
  function lopendHtml() {
    const t = TX(), d = st.d;
    if (!d) return SW().laadHtml(t, st.fout, 'hm-opnieuw');
    if (st.uitslag) return nasleepHtml(t);
    const o = d.opdracht;
    const i = SW().toestand();
    if (!o) {
      const wacht = (d.nieuwTot || 0) > OW.nu() ? d.nieuwTot : 0;
      return h`<div class="hm-leeg" data-k="leeg"><span class="leeg__ico">${ico('vizier')}</span>
        <div><span class="hm-dossier__label">${t.lopend.kop}</span><h2 class="kaart__titel">${t.lopend.geenKop}</h2><p class="kleur-2">${t.lopend.geenZin}</p>
        ${wacht ? h`<p class="teller teller--lang hm-leeg__wacht">${ico('klok', 'ico ico--s')}${t.blad.nieuwOver} ${OW.tot(wacht)}</p>` : ''}</div></div>`;
    }
    const c = contract(o.contract) || { id: o.contract, energie: 0, spel: '' };
    const dw = doelwit(o.contract);
    const klaar = o.klaar <= OW.nu();
    const bezig = o.status === 'bezig';
    const spelOk = !spelBekend() || heeftSpel(uitvoer(c));
    const blok = !klaar ? null : i.cel ? h`${t.cel} ${OW.tot(i.cel)}.` : i.zh ? h`${t.ziekenhuis} ${OW.tot(i.zh)}.` : i.energie < c.energie ? h`${t.energie(i.energie, c.energie)}` : !spelOk ? h`${t.lopend.geenSpel}` : null;
    return h`<div class="hm-dossier" data-k="o${o.id}">
      <div class="hm-dossier__kop"><span class="hm-foto">${ico(doelIco(o.contract), 'ico ico--l')}</span>
        <div class="krimp"><span class="hm-dossier__label">${t.lopend.kop}</span><h2 class="kaart__titel">${dw.naam}</h2><p class="kleur-2">${t.blad.opdracht(dw.naam)}</p></div></div>
      ${bezig ? h`<p class="tipvak">${ico('speel')}<span class="tipvak__tekst"><b>${t.lopend.bezig}. </b>${st.spelBezig ? t.lopend.bezigZin : t.lopend.afrondenZin}</span></p>`
        : klaar ? h`<div class="hm-stap is-klaar"><b>${ico('vink', 'ico ico--s')}${t.lopend.klaar}</b><span class="kleur-2">${t.lopend.klaarZin}</span></div>`
          : h`<div class="hm-stap"><div class="meter__rij"><span>${t.lopend.voorbereiding}</span><b>${t.lopend.klaarOver} ${OW.tot(o.klaar)}</b></div>
            <span class="dienst__balk hm-balk" aria-hidden="true"><i ${OW.cdBalk(o.aangenomen, o.klaar)}></i></span>
            <span class="kleur-2">${t.lopend.voorbereidingZin}</span></div>`}
      ${blok ? h`<p class="foutvak werk-reden" id="hm-blok">${ico('info')}<span>${blok}</span></p>` : ''}
      <div class="knoppen hm-knoppen">
        ${!bezig ? h`<button type="button" class="knop knop--stil" data-actie="hm-afzeggen">${t.lopend.afzeggen}</button>` : ''}
        ${bezig && !st.spelBezig ? h`<button type="button" class="knop" data-actie="hm-afronden">${t.lopend.afronden}</button>` : ''}
        <button type="button" class="knop knop--hoofd knop--groot" data-actie="hm-toeslaan"${!klaar || blok || bezig ? OW.ruw(' data-uit' + (blok ? ' aria-describedby="hm-blok"' : '')) : ''}>${ico('vizier')}${t.lopend.toeslaan} <small>${t.lijst.energie(c.energie)}</small></button>
      </div></div>`;
  }
  function nasleepHtml(t) {
    const a = st.uitslag, u = a.uitslag;
    const dw = doelwit(u.contract);
    const soort = u.opgepakt ? 'gepakt' : u.gelukt ? 'goed' : 'mis';
    const regels = [];
    if (a.code === 'te_snel' || a.code === 'te_laat') regels.push(a.fout || t.uitslag.teSnel);
    else if (u.telt === 'overgeslagen') regels.push(t.uitslag.overgeslagen);
    else if (u.telt === 'opgegeven' || a.gestopt) regels.push(t.uitslag.gestopt);
    regels.push(u.gelukt ? t.uitslag.geluktZin(dw.naam) : u.opgepakt && u.cel ? t.uitslag.gepaktZin(Math.max(1, Math.round(u.cel.duurS / 60))) : t.uitslag.misluktZin(dw.naam));
    if (u.cel && u.cel.beslag) regels.push(t.uitslag.beslag(geld(u.cel.beslag)));
    if (u.ziekenhuis) regels.push(t.uitslag.ziekenhuis);
    regels.push(t.uitslag.kans(Math.round(u.kans) + '%'));
    return h`<div class="uitslag uitslag--${soort} hm-nasleep" data-k="n${st.n}">
      <span class="hm-dossier__label">${t.uitslag.kop} · ${dw.naam}</span>
      <h2 class="uitslag__kop" tabindex="-1">${u.opgepakt ? t.uitslag.gepakt : u.gelukt ? t.uitslag.gelukt : t.uitslag.mislukt}</h2>
      ${u.buit ? h`<p class="uitslag__buit getal kleur-zwart" data-buit="${u.buit}">${geld(u.buit)}</p>` : ''}
      <p class="chips"><span class="chip chip--messing">${ico('ster')}${t.uitslag.xp(u.xp)}</span><span class="chip chip--gezocht">${ico('gezocht')}${t.uitslag.hitte(u.hitte)}</span>
        ${u.gezondheid ? h`<span class="chip chip--gezocht">${ico('hart')}${t.uitslag.gezondheid(u.gezondheid)}</span>` : ''}</p>
      <ul class="uitslag__regels" role="list">${regels.map(z => h`<li>${z}</li>`)}</ul>
      ${u.wraak ? h`<p class="foutvak">${ico('gezocht')}<span>${t.uitslag.wraak}</span></p>` : ''}
      <div class="knoppen">${u.opgepakt ? h`<a class="knop knop--hoofd" href="/game/bajes" data-nav>${t.uitslag.naarBajes}</a>` : ''}
        <button type="button" class="knop${u.opgepakt ? '' : ' knop--hoofd'}" data-actie="hm-nasleep-weg">${t.uitslag.sluiten}</button></div></div>`;
  }

  // ---------------------------------------------------------------- de contracten
  function lijstSleutel() {
    const d = st.d, i = SW().toestand();
    if (!d) return ['laad', !!st.fout];
    return [JSON.stringify(d.contracten), d.opdracht ? d.opdracht.contract : '', (d.nieuwTot || 0) > OW.nu(), i.rang, st.mg, !!i.cel, !!i.zh];
  }
  function lijstHtml() {
    const t = TX(), d = st.d, i = SW().toestand();
    if (!d) return '';
    const zicht = d.contracten.filter(c => c.rang <= i.rang + VOORUIT);
    const rest = d.contracten.length - zicht.length;
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--gezocht">${ico('vizier')}</span>
        <div class="krimp"><h2 class="kaart__titel">${t.lijst.kop}</h2><p class="kaart__sub">${t.lijst.sub}</p></div></div>
      <ul class="lijst hm-lijst" role="list">${zicht.slice().sort((a, b) => (+(i.rang >= Math.max(b.rang, VANAF)) - +(i.rang >= Math.max(a.rang, VANAF))) || (i.rang >= Math.max(a.rang, VANAF) ? b.rang - a.rang : a.rang - b.rang)).map(c => {
        const dw = doelwit(c.id), r = reden(c, i);
        const slot = r && r.code === 'rang';
        const loopt = d.opdracht && d.opdracht.contract === c.id;
        return h`<li data-k="${c.id}"><button type="button" class="rij hm-rij${slot ? ' is-op-slot' : ''}${loopt ? ' is-gekozen' : ''}" data-actie="hm-kies" data-arg="${c.id}"${loopt ? OW.ruw(' aria-current="true"') : ''}>
          <span class="rij__icoon hm-foto hm-foto--klein">${ico(slot ? 'slot' : doelIco(c.id))}</span>
          <span class="rij__tekst"><span class="rij__titel">${dw.naam}</span><span class="rij__sub">${dw.zin}</span>
            <span class="feiten"><span>${ico('energie')}${c.energie}<span class="vh"> energie</span></span><span>${ico('speel')}${spelBekend() && !heeftSpel(uitvoer(c)) ? t.lijst.geenSpel : t.lijst.spel(t.spellen[uitvoer(c)] || t.spellen[c.spel] || c.spel)}</span></span></span>
          ${slot ? h`<span class="chip chip--slot">${SW().rangNaam(Math.max(c.rang, VANAF))}</span>` : loopt ? h`<span class="chip chip--messing">${t.lopend.kop}</span>` : h`<span class="chip">${SW().rangNaam(c.rang)}</span>`}
        </button></li>`;
      })}</ul>
      ${rest > 0 ? h`<p class="klus-rest kleur-2">${ico('slot', 'ico ico--s')}${t.lijst.rest(rest)}</p>` : ''}`;
  }

  function lidHtml() {
    const t = TX(), L = OW.regels.tijden;
    const B = L.TIMERS.huurmoordVoorbereiding.bereik;
    return h`<details class="werk-meer"><summary>${ico('pijl-r', 'ico ico--s werk-meer__pijl')}${t.lid}</summary>
      ${SW().lidTabel(t.lid, [
        [t.lidVoorbereiding, tr => t.bereik(SW().duur(L.duur('huurmoordVoorbereiding', tr, { basis: B[0] })), SW().duur(L.duur('huurmoordVoorbereiding', tr, { basis: B[1] })))],
        [t.lidNieuw, tr => SW().duur(L.duur('huurmoordNieuw', tr))]
      ], t.lidNamen, t.jij, t.wat)}</details>`;
  }

  // ---------------------------------------------------------------- blad met een contract
  function openBlad(id, opener) {
    const t = TX(), c = contract(id), i = SW().toestand();
    if (!c) return;
    const dw = doelwit(id), r = reden(c, i), L = OW.regels.tijden, B = L.TIMERS.huurmoordVoorbereiding.bereik;
    const vb = t.bereik(SW().duur(L.duur('huurmoordVoorbereiding', i.tier, { basis: B[0] })), SW().duur(L.duur('huurmoordVoorbereiding', i.tier, { basis: B[1] })));
    OW.venster({
      titel: dw.naam, uitleg: t.blad.opdracht(dw.naam), opener, klasse: 'blad--hm',
      inhoud: h`<div class="hm-blad">
        <div class="hm-blad__foto">${ico(doelIco(id), 'ico ico--xl')}<span class="chip">${SW().rangNaam(c.rang)}</span></div>
        <p>${dw.zin}</p>
        <div class="uitkomst">
          <div class="uitkomst__vak"><small>${ico('energie', 'ico ico--s')}${t.blad.kost}</small><b>${t.blad.kostTekst(c.energie)}</b><span>${t.blad.kostUitleg}</span></div>
          <div class="uitkomst__vak"><small>${ico('klok', 'ico ico--s')}${t.blad.voorbereiding}</small><b>${vb}</b><span>${t.blad.voorbereidingUitleg}</span></div>
          <div class="uitkomst__vak"><small>${ico('speel', 'ico ico--s')}${t.blad.spel}</small><b>${t.spellen[c.spel] || c.spel}</b><span>${t.blad.spelUitleg}</span></div>
        </div>
        <p class="werk-risico">${ico('gezocht', 'ico ico--s')}<span>${t.blad.gevolg}</span></p>
        ${r ? h`<p class="foutvak werk-reden" id="hm-blad-reden">${ico('info')}<span>${redenHtml(r)}</span></p>` : ''}
      </div>`,
      knoppen: [{ tekst: t.blad.aannemen, soort: 'hoofd', actie: 'hm-aannemen', arg: id, blijf: true }]
    });
    OW.nuTekenen();
  }

  // ---------------------------------------------------------------- acties
  const fout = e => { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: SW().foutTekst(e, TX()) }); };

  async function aannemen(id) {
    const t = TX(), c = contract(id), i = SW().toestand();
    if (!c) return;
    const r = reden(c, i);
    if (r) { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: r.tekst }); return; }
    try {
      const a = await OW.api.post('/api/huurmoord/aannemen', { contract: id });
      st.d = a; st.uitslag = null;
      SW().geluid('bevestiging');
      OW.meld({ soort: 'info', titel: t.lopend.meldAangenomen(doelwit(id).naam), ico: 'vizier' });
      if (OW.venster.open) OW.venster.open.sluit();
    } catch (e) { fout(e); haal(); }
  }

  function vraagAfzeggen(el) {
    const t = TX(), L = OW.regels.tijden;
    OW.venster({
      vorm: 'midden', titel: t.lopend.vraag, uitleg: t.lopend.vraagZin(SW().duur(L.duur('huurmoordNieuw', SW().toestand().tier))), opener: el, veilig: 1,
      knoppen: [{ tekst: t.lopend.vraagKnop, soort: 'gevaar', actie: 'hm-afzeggen-ja' }, { tekst: t.lopend.houden, soort: 'stil' }]
    });
  }
  async function afzeggen() {
    const t = TX();
    try {
      st.d = await OW.api.post('/api/huurmoord/afzeggen', {});
      SW().geluid('bevestiging');
      OW.meld({ soort: 'info', titel: t.lopend.meldAfgezegd });
    } catch (e) { fout(e); haal(); }
  }

  async function toeslaan() {
    const t = TX(), d = st.d, i = SW().toestand();
    if (!d || !d.opdracht) return;
    const o = d.opdracht, c = contract(o.contract);
    let r = null;
    if (o.status === 'bezig') r = t.lopend.bezigZin;
    else if (o.klaar > OW.nu()) r = t.lopend.voorbereiding + ' ' + t.lopend.klaarOver + ' ' + OW.tijd.duur(o.klaar - OW.nu()) + '.';
    else if (i.cel) r = t.cel + ' ' + OW.tijd.duur(i.cel - OW.nu()) + '.';
    else if (i.zh) r = t.ziekenhuis + ' ' + OW.tijd.duur(i.zh - OW.nu()) + '.';
    else if (c && i.energie < c.energie) r = t.energie(i.energie, c.energie);
    if (r) { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: r }); return; }
    // eerst het spel klaarzetten: zonder spel geen ticket (en geen energie eraf)
    const mg = await laadMg();
    if (!mg || !heeftSpel(uitvoer(c))) { SW().geluid('fout'); OW.meld({ soort: 'fout', titel: mg ? t.lopend.geenSpel : t.foutAlgemeen }); return; }
    let start;
    try { start = await OW.api.post('/api/huurmoord/start', {}); } catch (e) { fout(e); haal(); return; }
    st.d = start;
    let antwoord = null;
    st.spelBezig = true;
    try {
      const r = await OW.mgTicket.speel({
        start,
        einde: u => OW.api.post('/api/huurmoord/einde', {
          ticket: start.ticket, s: u.s, duur_ms: u.duur_ms, treffers: u.treffers, missers: u.missers, fouten: u.fouten,
          precies: u.precies, invoer: u.voorServer ? u.voorServer.invoer : null
        }),
        stop: keuze => stopOpdracht(start.ticket, keuze, start),
        tekst: a => {
          if (!a || !a.uitslag) return a && a.fout ? a.fout : t.foutAlgemeen;
          const x = a.uitslag;
          return { tekst: x.gelukt ? t.uitslag.meldGelukt(geld(x.buit)) : x.opgepakt ? t.uitslag.meldGepakt : t.uitslag.meldMislukt, buit: x.gelukt ? x.buit : 0, gelukt: x.gelukt };
        }
      });
      antwoord = r.antwoord;
      if (r.u && !r.u.ok && antwoord && antwoord.uitslag && !['overgeslagen', 'opgegeven'].includes(antwoord.uitslag.telt)) antwoord = Object.assign({ gestopt: true }, antwoord);
    } finally { st.spelBezig = false; }
    if (antwoord && antwoord.uitslag) {
      st.uitslag = antwoord; st.n++;
      const x = antwoord.uitslag;
      if (x.gelukt) { SW().geluid('geld-erbij'); OW.meld({ soort: 'winst', titel: t.uitslag.meldGelukt(geld(x.buit)), ico: 'zak' }); }
      else { SW().geluid('fout'); OW.meld({ soort: 'verlies', titel: x.opgepakt ? t.uitslag.meldGepakt : t.uitslag.meldMislukt, ico: x.opgepakt ? 'boeien' : undefined, naar: x.opgepakt ? '/game/bajes' : undefined }); }
      if (antwoord.contracten) st.d = antwoord;
      OW.naTekenen(() => { const k = document.querySelector('.hm-nasleep .uitslag__kop'); if (k) k.focus({ preventScroll: false }); });
    } else if (antwoord && antwoord.fout) {
      fout(antwoord);
    }
    haal();
  }

  /*
   * Overslaan of stoppen na de start: POST /api/huurmoord/stop {ticket, keuze} (vaste uitkomst van de server). Bestaat die
   * route (nog) niet, dan een einde zonder treffers zodra de kortste speeltijd voorbij is: niets gespeeld, nooit een ticket
   * dat open blijft hangen.
   */
  async function stopOpdracht(ticket, keuze, start) {
    try {
      return await OW.api.post('/api/huurmoord/stop', { ticket, keuze });
    } catch (e) {
      if (!e || (e.status !== 404 && e.status !== 405)) throw e;
    }
    const tot = start && start.nu && start.minDuurMs ? start.nu + start.minDuurMs : 0;
    const wacht = Math.max(0, tot - OW.nu()) + 300;
    if (wacht > 0) await new Promise(r => setTimeout(r, wacht));
    let n = start && start.rondes;
    if (!n) {
      // na verversen: het aantal rondes uit de tabel (hangt alleen af van de rang van het contract)
      const T = OW.mg && OW.mg.tabel, od = st.d && st.d.opdracht, c = od ? contract(od.contract) : null;
      try { n = T && c ? T.stand('opdracht', { rangKlus: c.rang }).rondes : 5; } catch (e) { n = 5; }
    }
    return OW.api.post('/api/huurmoord/einde', { ticket, s: 0, duur_ms: Math.max(0, (start && start.minDuurMs) || 0), treffers: 0, missers: n, fouten: 0, precies: 0, invoer: null });
  }
  // na verversen: de opdracht staat op 'bezig' en er draait geen spel
  async function afronden() {
    const d = st.d, o = d && d.opdracht;
    if (!o || o.status !== 'bezig' || !o.ticket || st.spelBezig) return;
    st.spelBezig = true;
    OW.na(false);
    let a = null;
    try { await laadMg(); a = await OW.mgTicket.vang(() => stopOpdracht(o.ticket, 'opgeven', null)); } finally { st.spelBezig = false; }
    if (a && a.uitslag) { st.uitslag = Object.assign({ gestopt: true }, a); st.n++; if (a.contracten) st.d = a; }
    else if (a && a.fout) fout(a);
    haal();
  }

  async function wraak(keuze) {
    try {
      const a = await OW.api.post('/api/huurmoord/wraak', { keuze });
      st.d = a; st.wraakUit = a.wraakUitslag;
      SW().geluid(a.wraakUitslag.gelukt || keuze === 'weigeren' ? 'bevestiging' : 'fout');
    } catch (e) { fout(e); haal(); }
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('straat-huurmoord', {
    pad: ['/game/straat/huurmoord'], titel: 'Huurmoord',
    bouw(root, p) {
      const t = TX(), i = SW().toestand();
      st.wraakUit = null;
      if (i.rang < VANAF) {
        OW.morph(root, h`<div class="hm">${SW().sfeerHtml('huurmoord', { titel: t.titel, zin: t.zin, chips: 'hm-chips' })}
          <section class="kaart">${SW().slotKaart(t.slot, VANAF, h`<p class="kleur-2">${t.slotZin}</p><div class="knoppen"><a class="knop knop--hoofd" href="/game/straat/klussen" data-nav>${t.naarKlussen}</a></div>`)}</section></div>`.html);
        OW.naTekenen(() => SW().tekenSfeer(root));
        return;
      }
      OW.morph(root, h`<div class="hm">
        ${SW().sfeerHtml('huurmoord', { titel: t.titel, zin: t.zin, chips: 'hm-chips' })}
        <div data-vak="hm-wraak"></div>
        <div class="hm-raster">
          <section class="kaart hm-lopend" aria-label="${t.lopend.kop}"><div data-vak="hm-lopend"></div><div data-vak="hm-lid"></div></section>
          <section class="kaart hm-contracten" aria-label="${t.lijst.kop}" data-vak="hm-lijst"></section>
        </div></div>`.html);
      OW.naTekenen(() => SW().tekenSfeer(root));
      haal();
      laadMg();
      p.vak('hm-chips', () => { const d = st.d; return d ? [d.opdracht ? d.opdracht.status + d.opdracht.klaar : '', d.opdracht ? d.opdracht.klaar <= OW.nu() : 0, d.nieuwTot || 0, (d.nieuwTot || 0) > OW.nu(), !!d.wraak] : ['laad']; }, () => {
        const d = st.d, c = t.beeldChip;
        if (!d) return '';
        const o = d.opdracht;
        const delen = [];
        if (o && o.status === 'voorbereiding' && o.klaar > OW.nu()) delen.push(h`<span class="chip">${ico('klok')}${c.voorbereiding} ${OW.tot(o.klaar)}</span>`);
        else if (o) delen.push(h`<span class="chip chip--geld">${ico('vizier')}${c.klaar}</span>`);
        else delen.push(h`<span class="chip">${ico('vizier')}${c.geen}</span>`);
        if (!o && (d.nieuwTot || 0) > OW.nu()) delen.push(h`<span class="chip">${ico('klok')}${c.nieuw} ${OW.tot(d.nieuwTot)}</span>`);
        if (d.wraak) delen.push(h`<span class="chip chip--gezocht">${ico('gezocht')}${t.wraak.kop}</span>`);
        return h`${delen}`;
      });
      p.vak('hm-wraak', wraakSleutel, wraakHtml);
      p.vak('hm-lopend', lopendSleutel, () => {
        OW.naTekenen(() => {
          const b = root.querySelector('.hm-nasleep [data-buit]');
          if (b && !b.__geteld && OW.teller) { b.__geteld = true; const n = +b.getAttribute('data-buit'); OW.teller.zet(b, 0, x => geld(x)); OW.teller(b, n, { opmaak: x => geld(x) }); }
        });
        return lopendHtml();
      });
      p.vak('hm-lijst', lijstSleutel, lijstHtml);
      p.vak('hm-lid', () => [SW().toestand().tier], lidHtml);

      p.actie('hm-opnieuw', () => haal());
      p.actie('hm-kies', (id, el) => openBlad(id, el));
      p.actie('hm-aannemen', id => aannemen(id));
      p.actie('hm-afzeggen', (a, el) => vraagAfzeggen(el));
      p.actie('hm-afzeggen-ja', () => afzeggen());
      p.actie('hm-toeslaan', () => toeslaan());
      p.actie('hm-afronden', () => afronden());
      p.actie('hm-wraak', k => wraak(k));
      p.actie('hm-nasleep-weg', () => { st.uitslag = null; OW.na(false); });
    }
  });
})(globalThis);
