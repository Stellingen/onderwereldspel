/* paginas/achtergrond.js (M3-08, ontwerp 06 §5.3 en §7, advies 06-karakter/09 §3.6 en §3.7): Jij › Achtergrond op
 * /game/jij/achtergrond, plus Mo's opdracht "Kies je achtergrond" in de doelstrook.
 *
 * Wat je ziet: bovenaan een sfeerbeeld (de straat bij nacht met jouw man) en Mo die vraagt wat je hiervoor deed.
 * Daaronder acht kaarten: naam, twee zinnen, en drie regels in gewone woorden (goed in, minder in, speel je zo); de getallen
 * pas bij "Precies". Eén knop per kaart: kiezen (de eerste keer en de eerste 72 uur gratis) of wisselen voor 1 × I(r).
 * Alles wat telt rekent de server (GET /api/achtergrond, POST /api/achtergrond/kies); de pagina toont wat hij zegt.
 *
 * Mo's opdracht: na de eerste klus en zolang er geen achtergrond is, staat "Kies je achtergrond" bovenaan de doelstrook
 * (prioriteit net vóór Mo's eerste dag). De browser weet dat zonder verzoek: Mo's eerste dag (OW.eersteDag) houdt het aantal
 * klussen bij, en S.profiel.gids ≥ 2 betekent dat de eerste klus gedaan is.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/jij/achtergrond';
  const TX = () => OW.teksten.achtergrond;
  const A = () => OW.data.achtergronden;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = c => OW.geld.tekst(c, { soort: 'kosten' });
  const heeftPersoon = S => !!(S && isObj(S.profiel) && isObj(S.profiel.char) && Object.keys(S.profiel.char).length);
  const ICO = { zakkenroller: 'zak', bokser: 'handschoen', croupier: 'kaarten', koerier: 'scooter', markthandelaar: 'handel',
    boekhouder: 'laptop', barkeeper: 'beker', student: 'boek' };

  // ---------------------------------------------------------------- Mo's opdracht in de doelstrook
  function eersteKlusGedaan(S) {
    const ed = OW.eersteDag && OW.eersteDag.laatst;
    if (ed && ed.tellers && ed.tellers.klussen >= 1) return true;
    return !!(S && S.profiel && (S.profiel.gids | 0) >= 2);
  }
  if (OW.doel && OW.doel.meld) {
    OW.doel.meld(OW.doel.PRIO.mo - 1, 'mo-achtergrond', S => {
      if (!heeftPersoon(S) || S.profiel.char.achtergrond || !eersteKlusGedaan(S)) return null;
      const t = TX();
      return { id: 'mo-achtergrond', tekst: t.opdracht, sub: t.opdrachtSub, voortgang: null, naar: PAD };
    });
  }

  // ---------------------------------------------------------------- sfeerbeeld: de straat bij nacht en jij ervoor
  function tekenKop(doek, persoon) {
    const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
    // de leeftijd volgt je rang: de spec (met je rang) zit in de sleutel, zodat een promotie hem opnieuw tekent
    const spec = persoon && P() ? P().spec(persoon, {}, { rang: OW.manKiezer ? OW.manKiezer.rangNu() : 0 }) : null;
    const sl = dagdeel + '|' + (spec ? spec.sleutel : '');
    if (doek.__ag === sl) return;
    doek.__ag = sl;
    if (OW.straatbeeld) { doek.__straat = null; OW.straatbeeld.teken(doek, { zaad: 41 }); }
    const g = doek.getContext('2d');
    // een lantaarn met een lichtkegel waar jij staat
    const lx = 1010;
    const kegel = g.createRadialGradient(lx, 250, 10, lx, 250, 230);
    kegel.addColorStop(0, 'rgba(255,214,140,.34)'); kegel.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = kegel; g.fillRect(lx - 260, 40, 520, 290);
    if (persoon && P() && P().beeldNu) {
      try {
        const d = P().beeldNu(spec, { beeld: 'heel', maat: 300, dpr: 1, lod: 'hoog', houding: 'zakken' });
        const hh = 300, bb = d.width * hh / d.height;
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(lx, 318, bb * 0.42, 9, 0, 0, Math.PI * 2); g.fill();
        g.drawImage(d, lx - bb / 2, 326 - hh, bb, hh);
      } catch (e) { /* zonder pop blijft het decor staan */ }
    }
  }

  // ---------------------------------------------------------------- de pagina
  let st = null;

  // "vandaag 14:05", "morgen 14:05" of "14 december 14:05" (tijd van Amsterdam)
  function wanneer(ms) {
    const nu = OW.nu(), dag = x => new Date(x).toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam' });
    const k = OW.tijd.klok(ms);
    if (dag(ms) === dag(nu)) return 'vandaag ' + k;
    if (dag(ms) === dag(nu + 864e5)) return 'morgen ' + k;
    return new Date(ms).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }) + ' ' + k;
  }

  function kaartHtml(a, d) {
    const t = TX(), R = OW.regels.rangen.RANGEN;
    const rang = d ? d.rang : ((w.T && w.T.tegoed && +w.T.tegoed.rang) || 0);
    const jij = d && d.huidig === a.id;
    const w0 = d && d.wissel;
    let knop;
    if (!d) knop = h`<button class="knop ag-kaart__knop" type="button" disabled>${t.kies(a.naam)}</button>`;
    else if (jij) knop = h`<span class="ag-kaart__jij">${ico('vink', 'ico ico--s')}${t.jij}</span>`;
    else if (a.open > rang) {
      // nog dicht op jouw rang: geen knop die toch iets doet (hertest punt 16)
      knop = h`<button class="knop ag-kaart__knop" type="button" disabled aria-describedby="ag-slot-${a.id}">${ico('slot', 'ico ico--s')}${t.kies(a.naam)}</button>`;
    } else {
      const tekst = !w0.mag ? t.kies(a.naam) : !d.huidig ? t.kies(a.naam) : w0.gratis ? t.wisselGratis(a.naam) : t.wissel(a.naam, euro(w0.prijs));
      knop = h`<button class="knop ${!d.huidig && a.id === 'student' ? "knop--hoofd" : ""} ag-kaart__knop" type="button" data-actie="ag-kies" data-arg="${a.id}" ${w0.mag ? '' : 'disabled'}>${tekst}</button>`;
    }
    const woorden = A().inWoorden(a.id);
    return h`<li class="ag-kaart${jij ? ' is-jij' : ''}" data-ag="${a.id}">
      <div class="ag-kaart__kop"><span class="ag-kaart__ico">${ico(ICO[a.id] || 'jij')}</span><h2 class="ag-kaart__naam">${a.naam}</h2>
        ${a.id === 'student' ? h`<span class="chip chip--klein">${TX().veilig}</span>` : ''}</div>
      <p class="ag-kaart__tekst">${a.tekst}</p>
      <dl class="ag-kaart__regels">
        <div class="ag-plus"><dt>${ico('pijl-op', 'ico ico--s')}${t.goed}</dt><dd>${a.goed}</dd></div>
        <div class="ag-min"><dt>${ico('pijl-neer', 'ico ico--s')}${t.minder}</dt><dd>${a.minder}</dd></div>
        <div class="ag-zo"><dt>${ico('doel', 'ico ico--s')}${t.speel}</dt><dd>${a.speel}</dd></div>
      </dl>
      ${a.open > rang ? h`<p class="ag-kaart__slot" id="ag-slot-${a.id}">${ico('slot', 'ico ico--s')}${t.vanaf(R[a.open].naam)}</p>` : ''}
      <details class="ag-kaart__meer"><summary>${t.getallen}</summary>
        <ul>${woorden.map(x => h`<li class="${x.goed ? 'is-goed' : 'is-min'}">${x.tekst}</li>`)}</ul></details>
      <div class="ag-kaart__voet">${knop}</div>
    </li>`;
  }

  function statusHtml(d) {
    const t = TX();
    if (!d) return h`<p class="ag-status">${t.laden}</p>`;
    const klok = wanneer;
    const r = [];
    if (!d.huidig && d.wissel.reden === 'eerst_klus') {
      return h`<div class="ag-status ag-status--let">${ico('info', 'ico ico--s')}<span>${t.nogNiet}</span>
        <a class="knop" href="/game/straat/klussen" data-nav>${t.naarKlus}</a></div>`;
    }
    if (d.actiefVanaf) r.push(h`<span class="chip">${ico('klok', 'ico ico--s')}${t.werktVanaf(klok(d.actiefVanaf))}</span>`);
    if (d.huidig && d.gratisTot) r.push(h`<span class="chip">${ico('vink', 'ico ico--s')}${t.gratisTot(klok(d.gratisTot))}</span>`);
    else if (d.huidig && d.wissel.reden === 'wacht') r.push(h`<span class="chip">${ico('slot', 'ico ico--s')}${t.wachtTot(klok(d.wissel.vanaf))}</span>`);
    else if (d.huidig && !d.wissel.gratis) r.push(h`<span class="chip">${ico('geld', 'ico ico--s')}${t.prijs(euro(d.wissel.prijs))}</span>`);
    return r.length ? h`<div class="ag-status">${r}</div>` : '';
  }

  function geraamte() {
    const t = TX();
    return h`<div class="ag" data-achtergrond-pagina>
      <section class="ag-kop" aria-labelledby="ag-t">
        <canvas class="ag-kop__beeld" width="1200" height="330" aria-hidden="true" data-eigen></canvas>
        <span data-vak="ag-beeld" hidden></span>
        <div class="ag-kop__tekst">
          <a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a>
          <h1 id="ag-t" tabindex="-1">${t.titel}</h1>
          <p class="ag-kop__mo"><b>${t.moNaam}</b> ${t.mo}</p>
        </div>
      </section>
      <p class="ag-twijfel">${ico('info', 'ico ico--s')}<span>${t.twijfel}</span></p>
      <div data-vak="ag-status"></div>
      <ul class="ag-lijst" data-vak="ag-lijst"></ul>
      <p class="ag-voet">${t.regel} ${t.werktNa}</p>
    </div>`;
  }

  function neem(d) {
    if (!st) return;
    st.d = d;
    st.versie++;
    // de server schreef de stand: rev en personage overnemen (anders weigert hij de volgende bewaar)
    if (d.stand && Number.isInteger(d.rev)) {
      const S = w.S;
      S.profiel.char = d.stand.profiel.char;
      S.profiel.achtergrond = d.stand.profiel.achtergrond;
      OW.bewaar.zetRev(d.rev, JSON.stringify(d.stand));
    }
    OW.na();
  }

  OW.pagina('achtergrond', {
    pad: PAD, titel: 'Achtergrond',
    bouw(root, p) {
      if (!A() || !TX()) { OW.fout(new Error('achtergrond: gegevens ontbreken'), 'achtergrond'); return; }
      st = { d: null, versie: 0 };
      const mijn = st;
      OW.morph(root, geraamte().html);
      const beeld = root.querySelector('.ag-kop__beeld');
      const persoon = () => (heeftPersoon(w.S) ? P().man(w.S.profiel.char) : null);
      p.vak('ag-beeld', () => [document.documentElement.getAttribute('data-dagdeel') || '', w.S && w.S.profiel && JSON.stringify(w.S.profiel.char),
        OW.manKiezer ? OW.manKiezer.rangNu() : 0],
        () => { OW.naTekenen(() => { if (beeld.isConnected) tekenKop(beeld, persoon()); }); return ''; });
      p.vak('ag-status', () => [mijn.versie], () => statusHtml(mijn.d));
      p.vak('ag-lijst', () => [mijn.versie, (w.T && w.T.tegoed && w.T.tegoed.rang) || 0], () => h`${A().LIJST.map(a => kaartHtml(a, mijn.d))}`);
      p.actie('ag-kies', async (id, el) => {
        // meteen zichtbaar: de kaart licht op terwijl de server bezig is
        const kaart = el && el.closest('.ag-kaart');
        if (kaart) kaart.classList.add('is-bezig');
        try {
          const d = await OW.api.post('/api/achtergrond/kies', { achtergrond: id });
          neem(d);
          const a = A().vind(id);
          OW.meld({ soort: 'winst', titel: TX().gekozen(a.naam), tekst: d.actief ? TX().gekozenZin : TX().werktNa, ico: 'vink' });
        } finally { if (kaart) kaart.classList.remove('is-bezig'); }
      });
      OW.api.get('/api/achtergrond').then(d => { if (st === mijn) neem(d); }, () => {});
    }
  });

  OW.achtergrond = { PAD, get st() { return st; } };
})(globalThis);
