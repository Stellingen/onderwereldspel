/* casino/kaart.js (M4-07, ontwerp 07 v2 §3.3, §3.4 en §6, FEITEN §6): Mijn kaart en de uitdagingen van vandaag.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Staat in de bundel `klik` (na grenzen.js, die C.pag geeft). Pagina /game/casino/kaart:
 *   - de kaart zelf (C1, 19 december, terug zoals in het oude spel): Basis, Brons, Zilver, Goud, Platina, Zwart. Hij stijgt
 *     met wat je in totaal inzette (server: casino_speler.kaart_stand, drempels en limieten in casino-data.js KAART) en
 *     verhoogt je hoogste inzet tot € 50.000 per ronde. VIP een gouden rand, High roller een zwarte; hun inzet telt
 *     zwaarder voor de kaart (lid.js casinoLimiet). Geen kaartgeld, geen andere kansen. Punten blijven (spelen, uitdagingen).
 *   - de stempelkaart van het rad: elke draai een stempel, de zevende geeft een gratis kraslot; een dag missen kost niets.
 *   - drie uitdagingen per speldag, voor iedereen dezelfde (C.uitdagingen.kies(dag)). Elke uitdaging speelt in één spel
 *     of vraagt om afwisseling, elke inzet telt, hooguit 20 rondes; nooit een eis op winst, verlies, inzet of tijd.
 *     Beloning per uitdaging: 20 punten en een gratis kraslot, gelijk voor iedereen; geen extra prijs voor alle drie.
 * De lijst, de keuze per dag en de voortgang komen van de server (GET /api/casino/uitdagingen, ook in /api/casino/speler);
 * de server telt uit afgeronde rondes. Ophalen: POST /api/casino/uitdaging {id, dag}, één keer per uitdaging.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const nu = () => OW.nu();

  const KAARTEN = ['Basis', 'Brons', 'Zilver', 'Goud', 'Platina', 'Zwart'].map(naam => ({ naam }));
  const geld = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'bezit' }, o || {}));
  // niveaus uit casino-data.js (na het laden van de bundel casino)
  // drempels voor jouw rang van de server (kaartstand.drempels); rangDraai: wat je rang al geeft
  function niveaus() {
    const D = C.data;
    if (!D || !D.KAART) return [];
    const ks = (C.speler && C.speler.kaartstand) || {};
    return D.KAART.map((x, i) => ({ naam: x.naam, vanaf: ks.drempels && ks.drempels[i] ? ks.drempels[i].vanaf : x.vanaf, draai: x.draai * 100, rangMeer: !!(ks.rangDraai && x.draai * 100 <= ks.rangDraai),
      tafel: Math.min(D.MAX_RONDE, x.draai * D.KAART_FACTOR.blackjack) * 100, roulette: Math.min(D.MAX_RONDE, x.draai * D.KAART_FACTOR.roulette) * 100 }));
  }
  const PUNTEN_PER_DAG = 30;
  const STEMPELS = 7;

  // ---------------------------------------------------------------- uitdagingen (07 §3.4)
  // spel: in welk spel; doel: hoeveel rondes (of spellen bij afwisseling); telt(r): telt deze ronde mee.
  // Tot de server antwoordt; daarna staat hier de lijst van de server (lib/casino.js UITDAGINGEN, 30 stuks).
  const elk = () => true;
  const LIJST = [
    { id: 'rl-10', spel: 'roulette', tekst: 'Speel 10 rondes roulette', doel: 10 },
    { id: 'rl-5', spel: 'roulette', tekst: 'Laat de bal 5 keer rollen', doel: 5 },
    { id: 'bj-10', spel: 'blackjack', tekst: 'Speel 10 handen blackjack', doel: 10 },
    { id: 'bj-5', spel: 'blackjack', tekst: 'Speel 5 handen blackjack', doel: 5 },
    { id: 'hv-10', spel: 'hoogvlieger', tekst: 'Maak 10 vluchten bij Hoogvlieger', doel: 10 },
    { id: 'hv-2x', spel: 'hoogvlieger', tekst: 'Stap 3 keer uit op 2× of hoger bij Hoogvlieger', doel: 3, telt: r => (r.x || 0) >= 2 },
    { id: 'mv-8', spel: 'mijnenveld', tekst: 'Speel 8 rondes Mijnenveld', doel: 8 },
    { id: 'mv-4', spel: 'mijnenveld', tekst: 'Speel 4 rondes Mijnenveld', doel: 4 },
    { id: 'ks-5', spel: 'kraslot', tekst: 'Kras 5 loten', doel: 5 },
    { id: 'ks-10', spel: 'kraslot', tekst: 'Kras 10 loten', doel: 10 },
    { id: 'sb-20', spel: 'suikerbaron', tekst: 'Draai 20 keer bij Suikerbaron', doel: 20 },
    { id: 'sb-10', spel: 'suikerbaron', tekst: 'Draai 10 keer bij Suikerbaron', doel: 10 },
    { id: 'vd-20', spel: 'visdief', tekst: 'Draai 20 keer bij Visdief', doel: 20 },
    { id: 'vd-10', spel: 'visdief', tekst: 'Draai 10 keer bij Visdief', doel: 10 },
    { id: 'dr-20', spel: 'draak', tekst: 'Draai 20 keer bij Gouden Draak', doel: 20 },
    { id: 'dr-10', spel: 'draak', tekst: 'Draai 10 keer bij Gouden Draak', doel: 10 },
    { id: 'he-8', spel: 'holdem', tekst: 'Speel 8 handen Hold’em', doel: 8 },
    { id: 'he-4', spel: 'holdem', tekst: 'Speel 4 handen Hold’em', doel: 4 },
    { id: 'vp-10', spel: 'videopoker', tekst: 'Speel 10 handen videopoker', doel: 10 },
    { id: 'vp-5', spel: 'videopoker', tekst: 'Speel 5 handen videopoker', doel: 5 },
    { id: 'bc-10', spel: 'baccarat', tekst: 'Speel 10 rondes baccarat', doel: 10 },
    { id: 'bc-5', spel: 'baccarat', tekst: 'Speel 5 rondes baccarat', doel: 5 },
    { id: 'mix-2', spel: null, tekst: 'Speel in 2 verschillende spellen', doel: 2, mix: true },
    { id: 'mix-3', spel: null, tekst: 'Speel in 3 verschillende spellen', doel: 3, mix: true },
    { id: 'mix-4', spel: null, tekst: 'Speel in 4 verschillende spellen', doel: 4, mix: true }
  ];
  const BELONING = { punten: 20, kraslot: true, tekst: '20 punten en een gratis kraslot' };

  // vaste keuze per speldag, voor iedereen gelijk: een getal uit de datum, dan een vaste volgorde
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x; }
  function kies(dag, speelbaar) {
    const open = speelbaar || (id => !C.heeftModule || C.heeftModule(id));
    const spellen = new Set(LIJST.filter(u => u.spel && open(u.spel)).map(u => u.spel));
    const kandidaten = LIJST.filter(u => (u.spel ? open(u.spel) : spellen.size >= u.doel));
    let z = hash(dag) || 1;
    const volgorde = kandidaten.map(u => { z = Math.imul(z ^ (z >>> 15), 2246822519) >>> 0; z ^= z >>> 13; return [z, u]; })
      .sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const uit = [], gehad = new Set();
    for (const u of volgorde) {
      const k = u.spel || 'mix';
      if (gehad.has(k)) continue;
      gehad.add(k);
      uit.push(u);
      if (uit.length === 3) break;
    }
    return uit;
  }
  // voortgang uit de rondes van vandaag (alleen gewone, afgeronde rondes)
  function voortgang(u, rondes) {
    const lijst = rondes.filter(r => r.status === 'klaar' && r.soort === 'gewoon');
    const n = u.mix ? new Set(lijst.map(r => r.spel)).size : lijst.filter(r => r.spel === u.spel && (u.telt || elk)(r)).length;
    return Math.min(u.doel, n);
  }

  // st.server: wat de server gaf ({dag, lijst, alle}); de lijst hier wordt dan die van de server (zelfde keuze per dag)
  const st = { server: null, fout: null };
  function neemServer(x) {
    if (!x || !Array.isArray(x.lijst)) return;
    st.server = { dag: x.dag, lijst: x.lijst };
    if (Array.isArray(x.alle) && x.alle.length) LIJST.splice(0, LIJST.length, ...x.alle);
  }
  function vandaag() {
    return C.haal('/api/casino/uitdagingen').then(x => {
      neemServer(x);
      return st.server.lijst.map(u => ({ id: u.id, spel: u.spel, tekst: u.tekst, doel: u.doel, stand: u.stand, opgehaald: u.opgehaald }));
    });
  }
  C.uitdagingen = { LIJST, BELONING, kies, voortgang, vandaag };

  // ---------------------------------------------------------------- beeld
  // de grens die echt geldt: je hoogste inzet per draai bij de slots (rang, kaart en lidmaatschap)
  const echteGrens = (sp, ks) => (sp.limieten && sp.limieten.maxInzet && sp.limieten.maxInzet.suikerbaron) || (ks && ks.draai) || 0;
  function kaartBeeld(sp) {
    const k = Math.max(0, Math.min(5, sp.kaart || 0));
    const naam = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || (w.S && w.S.naam) || 'Speler';
    const lid = sp.lid === 'hr' ? 'hr' : sp.lid === 'vip' ? 'vip' : '';
    const ks = sp.kaartstand;
    return h`<div class="ck-kaart ck-kaart--${k}${lid ? ' ck-kaart--' + lid : ''}" role="img" aria-label="Je casinokaart: ${KAARTEN[k].naam}${echteGrens(sp, ks) ? `, tot ${geld(echteGrens(sp, ks))} per draai` : ''}${lid === 'vip' ? ', gouden rand van VIP' : lid === 'hr' ? ', zwarte rand van High roller' : ''}">
      <span class="ck-kaart__glans" aria-hidden="true"></span>
      <span class="ck-kaart__zaak">Casino Royaal</span>
      <span class="ck-kaart__chip" aria-hidden="true"></span>
      <span class="ck-kaart__niveau">${KAARTEN[k].naam}</span>
      <span class="ck-kaart__naam">${naam}</span>
      <span class="ck-kaart__punten">${echteGrens(sp, ks) ? `Tot ${geld(echteGrens(sp, ks))} per draai` : 'Inzet volgens je rang'}</span>
      <svg class="ck-kaart__teken" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 3.9"/><circle cx="20" cy="20" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 14l2 4.2 4.6.6-3.3 3.2.8 4.6L20 24.4l-4.1 2.2.8-4.6-3.3-3.2 4.6-.6z" fill="currentColor"/></svg>
    </div>`;
  }

  function niveausHtml(sp) {
    const k = sp.kaart || 0;
    const kr = c => geld(c, { ruimte: 'krap' });
    return h`<ol class="ck-niveaus" role="list">${niveaus().map((x, i) => h`<li class="ck-niveau${i <= k ? ' is-binnen' : ''}${i === k ? ' is-nu' : ''}">
      <span class="ck-niveau__stip ck-stip--${i}" aria-hidden="true">${i <= k ? ico('vink', 'ico ico--s') : ''}</span>
      <div class="ck-niveau__tekst"><h3>${x.naam}<span class="ck-niveau__vanaf">${x.vanaf ? 'vanaf ' + kr(x.vanaf) + ' ingezet bij de slots' : 'start'}</span></h3>
        <p>${x.draai && !x.rangMeer ? `Slots en snel spel tot ${kr(x.draai)} per ronde, blackjack en baccarat tot ${kr(x.tafel)}, roulette tot ${kr(x.roulette)}.` : x.draai ? `Tot ${kr(x.draai)} per ronde: je rang geeft al meer.` : 'Je inzet volgens je rang, zoals altijd.'}</p></div>
      ${i === k ? h`<span class="chip chip--messing">Jouw kaart</span>` : i < k ? h`<span class="vh">behaald</span>` : ''}
    </li>`)}</ol>`;
  }

  function stempelsHtml(sp) {
    const totaal = sp.stempels || 0;
    const n = totaal % STEMPELS;
    return h`<div class="ck-stempels" role="img" aria-label="${n} van de ${STEMPELS} stempels">${Array.from({ length: STEMPELS }, (_, i) => h`<span class="ck-stempel${i < n ? ' is-vol' : ''}${i === STEMPELS - 1 ? ' is-prijs' : ''}" aria-hidden="true">${i < n ? ico('rad', 'ico') : i === STEMPELS - 1 ? ico('kraslot', 'ico') : h`<span class="ck-stempel__nr">${i + 1}</span>`}</span>`)}</div>
      <p class="ck-klein">${n} van de ${STEMPELS} stempels. Elke draai aan het dagelijkse rad is een stempel; de zevende geeft een gratis kraslot. Stempels verlopen niet en een dag missen kost niets.${totaal ? ` Je hebt al ${totaal} keer gedraaid.` : ''}</p>`;
  }

  function uitdagingenHtml() {
    const dag = OW.tijd.dag(nu());
    const S = st.server && st.server.dag === dag ? st.server : null;
    const lijst = S ? S.lijst : kies(dag);
    if (!lijst.length) return h`<p class="kleur-2">Vandaag zijn er geen uitdagingen.</p>`;
    const rondes = S;
    return h`<ul class="ck-uitdagingen" role="list">${lijst.map(u => {
      const stand = S ? u.stand : 0;
      const klaar = stand >= u.doel, gehaald = !!(S && u.opgehaald);
      const s = u.spel && C.data ? C.data.SPELLEN.find(x => x.id === u.spel) : null;
      return h`<li class="ck-uitdaging${klaar ? ' is-klaar' : ''}">
        <span class="ck-uitdaging__beeld">${u.spel && C.covers ? h`<img src="${C.covers.url(u.spel, 'mini')}" alt="" width="56" height="56">` : ico('kaarten', 'ico')}</span>
        <div class="ck-uitdaging__tekst"><h3>${u.tekst}</h3>
          <span class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${(stand / u.doel).toFixed(3)}"></i></span>
          <p><span class="getal">${rondes ? stand : '…'} van ${u.doel}</span> · ${BELONING.tekst}</p></div>
        <div class="ck-uitdaging__doe">${gehaald ? h`<span class="ck-gehaald">${ico('vink', 'ico ico--s')}Opgehaald</span>`
          : klaar ? h`<button type="button" class="knop knop--hoofd knop--klein" data-ck-ophalen="${u.id}">Ophalen</button>`
            : u.spel && s ? h`<a class="knop knop--klein" href="/game/casino/${u.spel}" data-nav>Spelen<span class="vh"> ${s.naam}</span></a>` : ''}</div>
      </li>`;
    })}</ul>
    <p class="ck-klein">Elke inzet telt, ook de kleinste. Nieuwe uitdagingen om 05:00, voor iedereen dezelfde. Wie ze laat liggen mist niets anders.</p>`;
  }

  function paginaHtml() {
    const sp = C.speler || {};
    const pag = C.pag;
    const ks = sp.kaartstand || { niveau: 0, stand: 0, volgende: null };
    const N = niveaus();
    const volgende = ks.volgende;
    const vorig = N[ks.niveau] ? N[ks.niveau].vanaf : 0;
    const deel = volgende ? Math.max(0, Math.min(1, (ks.stand - vorig) / Math.max(1, volgende.vanaf - vorig))) : 1;
    let f = 1;
    try { f = OW.regels.lid.van('casinoLimiet', sp.lid || 'gratis'); } catch (e) { f = 1; }
    return h`${pag.kopHtml('Mijn kaart', 'Hoe meer je inzet, hoe hoger je mag inzetten. Nooit geld of betere kansen.', '/game/casino/kaart', 'fiche')}
    <div class="cpag__raster ck-raster">
      <div class="ck-kol">
      <section class="cpag__kaart ck-held" aria-labelledby="ck-k-t">
        <h2 id="ck-k-t" class="vh">Je kaart</h2>
        ${kaartBeeld(sp)}
        <div class="ck-stand">
          <p class="ck-stand__regel">${volgende ? h`<b>${geld(ks.stand)}</b> van ${geld(volgende.vanaf)} ingezet voor ${volgende.naam}` : h`<b>${geld(ks.stand)}</b> ingezet. Je hebt de hoogste kaart.`}</p>
          <span class="meter meter--messing" aria-hidden="true"><i style="--w:${deel.toFixed(3)}"></i></span>
          <p class="ck-klein">${volgende ? (volgende.meer === false ? `Nog ${geld(volgende.nog)} inzetten tot ${volgende.naam}; je rang geeft nu al meer. ` : `Nog ${geld(volgende.nog)} inzetten, dan mag je tot ${geld(volgende.draai)} per draai. `) : ''}Elke inzet telt, wit en zwart. Bij de slots telt een euro als een euro; waar het huis minder wint telt hij minder (blackjack ongeveer een tiende), zodat elke kaart in elk spel even veel kost. Je kaart gaat nooit omlaag.${f > 1 ? ` Als ${sp.lid === 'hr' ? 'High roller' : 'VIP'} telt je inzet ${f.toLocaleString('nl-NL')} keer.` : ''} Je hebt ${(sp.punten || 0).toLocaleString('nl-NL')} punten.</p>
        </div>
      </section>

      <section class="cpag__kaart ck-niveaus-kaart" aria-labelledby="ck-n-t">
        <h2 id="ck-n-t" class="cpag__sectie">Wat je kaart je geeft</h2>
        ${niveausHtml(sp)}
        <p class="ck-klein">Je hoogste inzet is wat je kaart geeft of wat je rang geeft (€ 50 op Groentje tot € 5.000 op Peetvader), wat hoger is; als VIP 1,2 en als High roller 1,4 keer zo veel, en nooit meer dan ${geld((C.data && C.data.MAX_RONDE || 50000) * 100)} per ronde. Je eigen grenzen (Je grenzen) gaan altijd voor. Je kaart geeft geen geld terug en verandert niets aan je kansen.</p>
      </section>
      </div>

      <div class="ck-kol">
      <section class="cpag__kaart" aria-labelledby="ck-u-t">
        <h2 id="ck-u-t" class="cpag__sectie">Uitdagingen van vandaag</h2>
        ${st.fout ? h`<p class="veld__fout">${st.fout}</p>` : ''}
        ${uitdagingenHtml()}
      </section>

      <section class="cpag__kaart" aria-labelledby="ck-s-t">
        <h2 id="ck-s-t" class="cpag__sectie">Stempelkaart van het rad</h2>
        ${stempelsHtml(sp)}
      </section>
      </div>
    </div>
    <p class="cpag__voet">${pag.REGEL}</p>`;
  }

  function ophalen(id, knop) {
    const dag = OW.tijd.dag(nu());
    C.pag.bezig(knop, C.haal('/api/casino/uitdaging', { id, dag }).then(x => {
      if (x && Array.isArray(x.uitdagingen)) st.server = { dag: x.dag, lijst: x.uitdagingen };
      if (!x || !x.herhaald) OW.melding('Opgehaald: ' + BELONING.tekst + '.', 'info');
      return C.haalSpeler(true);
    }).catch(f => { OW.melding(f.message, 'fout'); }).finally(() => OW.na(false)));
  }

  OW.pagina('casino-kaart', {
    pad: '/game/casino/kaart', titel: 'Mijn kaart · Casino',
    bouw(root, p) {
      if (!C.pag) return;
      st.server = null; st.fout = null;
      const sleutel = () => {
        const sp = C.speler || {};
        return JSON.stringify([sp.kaart, sp.punten, sp.kaartstand && sp.kaartstand.stand, sp.stempels, sp.lid, sp.vandaag && sp.vandaag.punten, st.server, st.fout, OW.tijd.dag(nu())]);
      };
      const pag = C.pag.open(root, p, { pad: '/game/casino/kaart', sleutel, teken: paginaHtml, klaar() {
        vandaag().catch(f => { st.fout = f.message; }).finally(() => OW.na(false));
      } });
      if (!pag) return;
      pag.doos.addEventListener('click', e => {
        const b = e.target.closest('[data-ck-ophalen]');
        if (b) ophalen(b.getAttribute('data-ck-ophalen'), b);
      });
    }
  });
})(globalThis);
