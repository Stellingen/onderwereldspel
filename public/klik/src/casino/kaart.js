/* casino/kaart.js (M4-07, ontwerp 07 v2 §3.3, §3.4 en §6, FEITEN §6): Mijn kaart en de uitdagingen van vandaag.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Staat in de bundel `klik` (na grenzen.js, die C.pag geeft). Pagina /game/casino/kaart:
 *   - de kaart zelf: Basis, Brons (150), Zilver (600), Goud (1.800), Platina (4.000), Zwart (8.000) met je straatnaam;
 *     VIP een gouden rand, High roller een zwarte. Punten komen uit spelen (hooguit 30 per dag), uitdagingen en het
 *     toernooi. Geen kaartgeld, geen hogere limieten, geen verval: de kaart geeft gemak en uiterlijk.
 *   - de stempelkaart van het rad: elke draai een stempel, de zevende geeft een gratis kraslot; een dag missen kost niets.
 *   - drie uitdagingen per speldag, voor iedereen dezelfde (C.uitdagingen.kies(dag)). Elke uitdaging speelt in één spel
 *     of vraagt om afwisseling, elke inzet telt, hooguit 20 rondes; nooit een eis op winst, verlies, inzet of tijd.
 *     Beloning per uitdaging: 20 punten en een gratis kraslot, gelijk voor iedereen; geen extra prijs voor alle drie.
 * Voortgang komt uit de geschiedenis van vandaag (GET /api/casino/geschiedenis). Ophalen gaat via
 * POST /api/casino/uitdaging {id, dag}; zolang de server die route niet heeft zegt de knop dat netjes.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const nu = () => (OW.nu ? OW.nu() : Date.now());

  const KAARTEN = [
    { naam: 'Basis', vanaf: 0, geeft: 'Alle spellen, favorieten en je statistieken.' },
    { naam: 'Brons', vanaf: 150, geeft: 'Drie eigen snelinzetten per spel in de balk.' },
    { naam: 'Zilver', vanaf: 600, geeft: 'Zelf de kleur van het laken en de kaartrug kiezen.' },
    { naam: 'Goud', vanaf: 1800, geeft: 'Eigen fiches.' },
    { naam: 'Platina', vanaf: 4000, geeft: 'Een gouden rand en een eigen lobbythema.' },
    { naam: 'Zwart', vanaf: 8000, geeft: 'Een zwarte kaart met je naam en een titel naast je naam.' }
  ];
  const PUNTEN_PER_DAG = 30;
  const STEMPELS = 7;

  // ---------------------------------------------------------------- uitdagingen (07 §3.4)
  // spel: in welk spel; doel: hoeveel rondes (of spellen bij afwisseling); telt(r): telt deze ronde mee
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

  const st = { rondes: null, dag: null, opgehaald: new Set(), fout: null };
  try { const x = JSON.parse(w.localStorage.getItem('ow_casino_uitdaging') || 'null'); if (x) { st.dagOpgehaald = x.dag; st.opgehaald = new Set(x.ids || []); } } catch (e) { /* uit */ }

  async function haalVandaag() {
    const begin = OW.tijd.dagBegin(nu());
    const rondes = [];
    let voor = null;
    for (let i = 0; i < 6; i++) {
      const l = await C.haal('/api/casino/geschiedenis' + (voor != null ? '?voor=' + voor : ''));
      rondes.push(...l.filter(r => r.t >= begin));
      if (l.length < 50 || l[l.length - 1].t < begin) break;
      voor = l[l.length - 1].t;
    }
    return rondes;
  }
  function vandaag() {
    const dag = OW.tijd.dag(nu());
    return haalVandaag().then(rondes => {
      st.rondes = rondes; st.dag = dag;
      if (st.dagOpgehaald !== dag) { st.opgehaald = new Set(); st.dagOpgehaald = dag; }
      return kies(dag).map(u => ({ id: u.id, spel: u.spel, tekst: u.tekst, doel: u.doel, stand: voortgang(u, rondes), opgehaald: st.opgehaald.has(u.id) }));
    });
  }
  C.uitdagingen = { LIJST, BELONING, kies, voortgang, vandaag };

  // ---------------------------------------------------------------- beeld
  function kaartBeeld(sp) {
    const k = Math.max(0, Math.min(5, sp.kaart || 0));
    const naam = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || (w.S && w.S.naam) || 'Speler';
    const lid = sp.lid === 'hr' ? 'hr' : sp.lid === 'vip' ? 'vip' : '';
    return h`<div class="ck-kaart ck-kaart--${k}${lid ? ' ck-kaart--' + lid : ''}" role="img" aria-label="Je casinokaart: ${KAARTEN[k].naam}, ${(sp.punten || 0).toLocaleString('nl-NL')} punten${lid === 'vip' ? ', gouden rand van VIP' : lid === 'hr' ? ', zwarte rand van High roller' : ''}">
      <span class="ck-kaart__glans" aria-hidden="true"></span>
      <span class="ck-kaart__zaak">Casino Royaal</span>
      <span class="ck-kaart__chip" aria-hidden="true"></span>
      <span class="ck-kaart__niveau">${KAARTEN[k].naam}</span>
      <span class="ck-kaart__naam">${naam}</span>
      <span class="ck-kaart__punten">${(sp.punten || 0).toLocaleString('nl-NL')} punten</span>
      <svg class="ck-kaart__teken" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 3.9"/><circle cx="20" cy="20" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 14l2 4.2 4.6.6-3.3 3.2.8 4.6L20 24.4l-4.1 2.2.8-4.6-3.3-3.2 4.6-.6z" fill="currentColor"/></svg>
    </div>`;
  }

  function niveausHtml(sp) {
    const k = sp.kaart || 0;
    return h`<ol class="ck-niveaus" role="list">${KAARTEN.map((x, i) => h`<li class="ck-niveau${i <= k ? ' is-binnen' : ''}${i === k ? ' is-nu' : ''}">
      <span class="ck-niveau__stip ck-stip--${i}" aria-hidden="true">${i <= k ? ico('vink', 'ico ico--s') : ''}</span>
      <div class="ck-niveau__tekst"><h3>${x.naam}<span class="ck-niveau__vanaf">${x.vanaf ? x.vanaf.toLocaleString('nl-NL') + ' punten' : 'start'}</span></h3><p>${x.geeft}</p></div>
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
    const lijst = kies(dag);
    if (!lijst.length) return h`<p class="kleur-2">Vandaag zijn er geen uitdagingen.</p>`;
    const rondes = st.rondes;
    return h`<ul class="ck-uitdagingen" role="list">${lijst.map(u => {
      const stand = rondes ? voortgang(u, rondes) : 0;
      const klaar = stand >= u.doel, gehaald = st.opgehaald.has(u.id);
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
    const k = sp.kaart || 0, p = sp.punten || 0;
    const volgende = KAARTEN[k + 1];
    const deel = volgende ? Math.min(1, (p - KAARTEN[k].vanaf) / (volgende.vanaf - KAARTEN[k].vanaf)) : 1;
    const vandaag = (sp.vandaag && sp.vandaag.punten) || 0;
    return h`${pag.kopHtml('Mijn kaart', 'Je kaart geeft gemak en uiterlijk. Nooit geld of betere kansen.', '/game/casino/kaart', 'fiche')}
    <div class="cpag__raster ck-raster">
      <section class="cpag__kaart ck-held" aria-labelledby="ck-k-t">
        <h2 id="ck-k-t" class="vh">Je kaart</h2>
        ${kaartBeeld(sp)}
        <div class="ck-stand">
          <p class="ck-stand__regel">${volgende ? h`<b>${p.toLocaleString('nl-NL')}</b> van ${volgende.vanaf.toLocaleString('nl-NL')} punten voor ${volgende.naam}` : h`<b>${p.toLocaleString('nl-NL')}</b> punten. Je hebt de hoogste kaart.`}</p>
          <span class="meter meter--messing" aria-hidden="true"><i style="--w:${deel.toFixed(3)}"></i></span>
          <p class="ck-klein">Vandaag ${vandaag} van de ${PUNTEN_PER_DAG} punten uit spelen. Meer spelen of hoger inzetten levert daarna niets meer op. Punten verlopen niet.</p>
        </div>
      </section>

      <section class="cpag__kaart" aria-labelledby="ck-u-t">
        <h2 id="ck-u-t" class="cpag__sectie">Uitdagingen van vandaag</h2>
        ${st.fout ? h`<p class="veld__fout">${st.fout}</p>` : ''}
        ${uitdagingenHtml()}
      </section>

      <section class="cpag__kaart" aria-labelledby="ck-s-t">
        <h2 id="ck-s-t" class="cpag__sectie">Stempelkaart van het rad</h2>
        ${stempelsHtml(sp)}
      </section>

      <section class="cpag__kaart ck-niveaus-kaart" aria-labelledby="ck-n-t">
        <h2 id="ck-n-t" class="cpag__sectie">Wat je kaart je geeft</h2>
        ${niveausHtml(sp)}
        <p class="ck-klein">Punten krijg je door te spelen (hooguit ${PUNTEN_PER_DAG} per dag), voor een uitdaging (20) en voor een uitgespeeld toernooi (15). Je kaart geeft geen geld terug, geen hogere limieten en verandert niets aan je kansen. Voor iedereen gelijk, ook voor leden.</p>
      </section>
    </div>
    <p class="cpag__voet">${pag.REGEL}</p>`;
  }

  function ophalen(id, knop) {
    const dag = OW.tijd.dag(nu());
    C.pag.bezig(knop, C.haal('/api/casino/uitdaging', { id, dag }).then(() => {
      st.opgehaald.add(id);
      try { w.localStorage.setItem('ow_casino_uitdaging', JSON.stringify({ dag, ids: Array.from(st.opgehaald) })); } catch (e) { /* uit */ }
      OW.melding('Opgehaald: ' + BELONING.tekst + '.', 'info');
      return C.haalSpeler(true);
    }).catch(f => {
      OW.melding(f.status === 404 ? 'Ophalen kan nog niet. Je voortgang blijft vandaag staan.' : f.message, f.status === 404 ? 'info' : 'fout');
    }).finally(() => OW.na(false)));
  }

  OW.pagina('casino-kaart', {
    pad: '/game/casino/kaart', titel: 'Mijn kaart · Casino',
    bouw(root, p) {
      if (!C.pag) return;
      st.rondes = null; st.fout = null;
      const sleutel = () => {
        const sp = C.speler || {};
        return JSON.stringify([sp.kaart, sp.punten, sp.stempels, sp.lid, sp.vandaag && sp.vandaag.punten, st.rondes && st.rondes.length, Array.from(st.opgehaald), st.fout, OW.tijd.dag(nu())]);
      };
      const pag = C.pag.open(root, p, { pad: '/game/casino/kaart', sleutel, teken: paginaHtml, klaar() {
        vandaag().catch(f => { st.fout = f.message; st.rondes = []; }).finally(() => OW.na(false));
      } });
      if (!pag) return;
      pag.doos.addEventListener('click', e => {
        const b = e.target.closest('[data-ck-ophalen]');
        if (b) ophalen(b.getAttribute('data-ck-ophalen'), b);
      });
    }
  });
})(globalThis);
