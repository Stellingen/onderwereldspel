/* paginas/wie-ben-jij.js (M1-24): het scherm "Wie ben jij?" en Mo's eerste dag in de doelstrook.
 *
 * Bronnen: ontwerp 03 §6 (de eerste vijf minuten), 01 §3.1, 06 §5.1 tot §5.5; adviezen 03-ui/09 §3.1 en §3.2,
 * 06-karakter/01 §3.2 tot §3.6, 01-spel/09 §3.1.
 *
 * Wat dit bestand doet:
 *  1. Bij het opstarten (dit bestand draait vóór kern/start.js): een account zonder personage dat /game opent, komt op
 *     /game/wie-ben-jij. Leest daarvoor alleen de opstartgegevens die al in de pagina staan (geen extra verzoek).
 *  2. De pagina (besluit eigenaar 18 december: één model): je man groot, in de kleren die hij draagt, met eronder een paar
 *     keuzes (huid, haar, haarkleur, baard, litteken, tattoo; ui/man-kiezer.js). Elke tik tekent hem meteen opnieuw. Zijn
 *     leeftijd volgt je rang. Dan de straatnaam (al ingevuld met een vrije naam, gecontroleerd tijdens het typen) en de
 *     hoofdknop: POST /api/persoon met alleen de keuzes (de server maakt er de man van) en naar Start.
 *  3. Mo's eerste dag: één opdracht tegelijk in de doelstrook (OW.doel, prioriteit mo). De browser onthoudt alleen het
 *     nummer van de opdracht (S.profiel.gids); de server rekent uit wat er echt gebeurde (GET /api/eerste-dag), en dat
 *     vraagt de browser pas als T verandert (na een klus of training), nooit bij het opstarten.
 *
 *   OW.eersteDag.opdracht()   {id, titel, zin, stap, van} van de opdracht van nu, of null
 *   OW.eersteDag.laatst       het laatste antwoord van GET /api/eerste-dag (of van POST /api/persoon)
 *   OW.eersteDag.vraag()      dat antwoord opnieuw ophalen
 *   OW.wieBenJij              {stats, st} voor tests (st.kiezer: de keuzes en de spec die naar de tekenaar ging)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/wie-ben-jij';
  const TK = () => (OW.teksten && OW.teksten.eersteDag) || null;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const heeftPersoon = stand => !!(isObj(stand) && isObj(stand.profiel) && isObj(stand.profiel.char) && Object.keys(stand.profiel.char).length);
  const nu = () => OW.nu();
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // ---------------------------------------------------------------- 1. nieuw account: naar dit scherm
  (function omleiden() {
    try {
      const pad = location.pathname.replace(/\/+$/, '');
      if (pad !== '/game' || /^#\/?[a-z]/i.test(location.hash)) return;
      const el = document.getElementById('opstart');
      const d = el ? JSON.parse(el.textContent) : null;
      if (!d || !d.ik || heeftPersoon(d.stand)) return;
      history.replaceState({ pad: PAD }, '', PAD);
    } catch (e) { /* de opstart meldt zelf wat er mis is */ }
  })();

  // ---------------------------------------------------------------- 3. Mo's eerste dag
  const ED = OW.eersteDag = { laatst: null, bezig: false, sig: null, timer: 0, gemeld: false };

  ED.vraag = function () {
    if (ED.bezig || !OW.api) return Promise.resolve(ED.laatst);
    ED.bezig = true;
    return OW.api.get('/api/eerste-dag').then(d => { neemEersteDag(d); return d; }, () => ED.laatst)
      .finally(() => { ED.bezig = false; });
  };

  function neemEersteDag(d) {
    if (!isObj(d) || typeof d.stap !== 'number') return;
    const was = ED.laatst;
    ED.laatst = d;
    const S = w.S;
    if (S && S.profiel && d.persoon && (S.profiel.gids | 0) !== d.stap) {
      const klaarNu = d.klaar && (S.profiel.gids | 0) < d.stap && (S.profiel.gids | 0) >= 1;
      S.profiel.gids = d.stap;
      if (klaarNu && !ED.gemeld && was && OW.meld && TK()) { ED.gemeld = true; OW.meld({ soort: 'winst', titel: TK().mo.naam, tekst: TK().mo.klaar, ico: 'ster' }); }
      OW.na();
    } else OW.na(false);
  }

  function opdracht(S, T) {
    const tk = TK();
    if (!tk || !S || !S.profiel || !heeftPersoon(S)) return null;
    const lijst = tk.mo.opdrachten;
    // de server zegt welke opdracht op jouw rang kan (hertest punt 4); niets open: eerst de rang waarop het volgende opengaat
    const L = ED.laatst;
    if (L && L.persoon) {
      if (L.klaar) return null;
      const rang = T && T.tegoed ? +T.tegoed.rang : 0;
      if (L.opdracht) {
        const i = lijst.findIndex(x => x.id === L.opdracht);
        if (i >= 0 && !(lijst[i].id === 'rang1' && rang >= 1)) return Object.assign({ stap: i, van: lijst.length }, lijst[i]);
      } else if (L.wachtRang != null && rang < L.wachtRang) {
        const R = OW.regels && OW.regels.rangen && OW.regels.rangen.RANGEN[L.wachtRang];
        const naam = R ? R.naam : '';
        return { id: 'rang' + L.wachtRang, wacht: L.wachtRang, titel: tk.mo.wacht.titel(naam), zin: tk.mo.wacht.zin(naam), stap: L.stap, van: lijst.length };
      }
    }
    let stap = Math.max(1, S.profiel.gids | 0);
    if (ED.laatst && ED.laatst.persoon && ED.laatst.stap > stap) stap = ED.laatst.stap;
    // de rang ziet de browser zelf (T komt van de server)
    if (lijst[stap] && lijst[stap].id === 'rang1' && T && T.tegoed && +T.tegoed.rang >= 1) stap++;
    if (stap >= lijst.length) return null;
    return Object.assign({ stap, van: lijst.length }, lijst[stap]);
  }
  ED.opdracht = () => opdracht(w.S, w.T);

  // na een klus of training verandert T: dan pas vragen wat er klaar is (één verzoek, 600 ms na de laatste wijziging)
  function kijkNaarT(T) {
    const t = T && T.tegoed;
    const sig = t ? [t.xp, t.zwart, t.rang, JSON.stringify(T.wacht || {})].join('|') : '';
    // bij het laden één keer vragen wat er klaar is: wie in een andere browser speelde, ziet meteen de goede opdracht
    if (ED.sig === null) { ED.sig = sig; clearTimeout(ED.timer); ED.timer = setTimeout(() => ED.vraag(), 600); return; }
    if (sig === ED.sig) return;
    ED.sig = sig;
    clearTimeout(ED.timer);
    ED.timer = setTimeout(() => ED.vraag(), 600);
  }

  // de Mo-balk brengt je naar de plek van de opdracht (hertest punt 4)
  const NAAR = { klus1: '/game/straat/klussen', klus3: '/game/straat/klussen', rang1: '/game/straat/klussen', train1: '/game/jij/trainen',
    familie1: '/game/jij/familie', casino1: '/game/casino', bank1: '/game/geld/witwassen', kluis1: '/game/geld/bank', zaak1: '/game/geld/bezit' };
  ED.NAAR = NAAR;

  // na een handeling (lid worden, storten, een ronde spelen) opnieuw vragen wat er klaar is, zodat de balk niet blijft
  // vragen om iets wat je net deed (hertest punt 4); alleen zolang Mo nog opdrachten heeft
  if (OW.api && OW.api.naPost) OW.api.naPost(url => {
    if (!ED.laatst || ED.laatst.klaar || /\/api\/(eerste-dag|spel\/bewaar|persoon)/.test(url)) return;
    clearTimeout(ED.timer);
    ED.timer = setTimeout(() => ED.vraag(), 400);
  });
  if (OW.doel && OW.doel.meld) {
    OW.doel.meld(OW.doel.PRIO.mo, 'mo', (S, T) => {
      const o = opdracht(S, T);
      if (!o) return null;
      kijkNaarT(T);
      const tk = TK();
      let sub = tk.mo.van, voortgang = null;
      if (o.id === 'klus3' && ED.laatst) {
        const n = Math.min(ED.laatst.tellers.klussen, 3);
        sub = o.telt(n, 3);
        voortgang = n / 3;
      } else if ((o.id === 'rang1' || o.wacht) && OW.doel.rangDoel) {
        const d = OW.doel.rangDoel((T && T.tegoed && +T.tegoed.xp) || 0);
        sub = d.sub; voortgang = d.voortgang;
      }
      return { id: 'mo-' + o.id, tekst: o.titel, sub, voortgang, naar: o.wacht ? '/game/straat/klussen'
        : o.id === 'bank1' && T && T.tegoed && +T.tegoed.bank > 0 ? '/game/geld/bank' : (NAAR[o.id] || '/game') };
    });
  }

  // ---------------------------------------------------------------- 2. de pagina
  // Eén scherm (besluit eigenaar 18 december): je man groot, met de kleren die hij draagt, en eronder een paar keuzes
  // (ui/man-kiezer.js). Elke tik tekent hem meteen opnieuw. Dan je straatnaam en de hoofdknop.
  const stats = { verzoekNaam: 0 };
  let st = null;          // toestand van de pagina zolang hij open is

  // een vrije naam bedenken ("Kees de Mol", "Stille Kees", "Kees van Zuid"); de server kiest zelf als hij toch bezet is
  function bedenkNaam(zaad) {
    const M = TK().namenMaker, r = P().stroom(zaad);
    for (let i = 0; i < 20; i++) {
      const vn = r.kies(M.voornamen), vorm = Math.floor(r() * 3);
      const n = vorm === 0 ? `${vn} de ${r.kies(M.dieren)}` : vorm === 1 ? `${r.kies(M.bijnamen)} ${vn}` : `${vn} ${r.kies(M.plekken)}`;
      if (n.length <= 16) return n;
    }
    return 'Kees de Mol';
  }
  const zaadNu = () => { const a = new Uint32Array(1); w.crypto.getRandomValues(a); return a[0]; };
  const NAAM_RE = /^\p{L}[\p{L}\p{N} '’-]{2,15}$/u;
  const naamVormOk = n => typeof n === 'string' && n === n.trim() && !/\s{2}/.test(n) && NAAM_RE.test(n);

  function gratisTekst() {
    const tk = TK(), tot = st.gratisTot;
    if (!tot) return '';
    if (tot <= nu()) return tk.gratisVoorbij;
    const T = OW.tijd, a = T.delen(nu()), b = T.delen(tot);
    const zelfde = a.j === b.j && a.m === b.m && a.d === b.d;
    return tk.gratisTot(zelfde ? tk.vandaag(T.klok(tot)) : tk.morgen(T.klok(tot)));
  }

  function paginaHtml() {
    const tk = TK();
    const naambord = h`<figcaption class="wbj__naambord" data-s="naambord">${st.naam.waarde}</figcaption>`;
    return h`<div class="wbj" data-wbj>
      <header class="paginakop wbj__kop"><div><h1 tabindex="-1">${tk.titel}</h1><p>${tk.zin}</p></div></header>
      ${OW.manKiezer.html(st.keuzes, { label: tk.pop(st.naam.waarde), onder: naambord, na: h`<div class="wbj__naam veld" data-s="naamveld">
        <label class="veld__label" for="wbj-naam">${tk.naam.label}</label>
        <div class="wbj__naamrij">
          <input class="invoer" id="wbj-naam" name="straatnaam" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="16" value="${st.naam.waarde}" aria-describedby="wbj-naam-s">
          <button type="button" class="knop knop--icoon" data-actie="wbj-naam-nieuw" title="${tk.naam.nieuw}">${ico('draai')}<span class="vh">${tk.naam.nieuw}</span></button>
        </div>
        <div class="wbj__naamstatus" id="wbj-naam-s" data-s="naamstatus">${naamStatusHtml()}</div>
      </div>
      <div class="wbj__actie">
        <button type="button" class="knop knop--hoofd knop--groot knop--breed" data-actie="wbj-opslaan">${st.nieuw ? tk.hoofdknop : tk.opslaan}</button>
        <p class="wbj__gratis" data-s="gratis">${gratisTekst()}</p>
      </div>` })}
    </div>`;
  }

  function naamStatusHtml() {
    const tk = TK(), n = st.naam;
    if (n.status === 'bezig') return h`<p class="wbj__status">${tk.naam.controleren}</p>`;
    if (n.status === 'vrij') return h`<p class="wbj__status wbj__status--goed">${ico('vink')}<span>${tk.naam.vrij}</span></p>`;
    if (n.status === 'eigen') return h`<p class="wbj__status wbj__status--goed">${ico('vink')}<span>${tk.naam.eigen}</span></p>`;
    if (n.status && tk.naam[n.status]) {
      return h`<p class="wbj__status wbj__status--fout">${ico('info')}<span>${tk.naam[n.status]}</span></p>
        ${n.voorstel && n.voorstel.length ? h`<div class="wbj__voorstel">${n.voorstel.map(v => h`<button type="button" class="wbj__chip" data-actie="wbj-voorstel" data-arg="${v}">${v}</button>`)}</div>` : ''}`;
    }
    return h`<p class="wbj__status">${tk.naam.hulp}</p>`;
  }

  const veld = s => st.el.querySelector(`[data-s="${s}"]`);

  // ---------------------------------------------------------------- straatnaam
  function zetNaamStatus(status, voorstel) {
    st.naam.status = status;
    st.naam.voorstel = voorstel || [];
    OW.morph(veld('naamstatus'), naamStatusHtml().html);
    const vv = veld('naamveld');
    vv.classList.toggle('is-fout', !!status && status !== 'vrij' && status !== 'eigen' && status !== 'bezig');
    const inp = st.el.querySelector('#wbj-naam');
    if (vv.classList.contains('is-fout')) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
  }
  function zetNaam(n, auto) {
    st.naam.waarde = n;
    st.naam.auto = !!auto;
    const inp = st.el.querySelector('#wbj-naam');
    if (inp.value !== n) inp.value = n;
    naamBord();
  }
  function naamBord() {
    const b = veld('naambord'), n = st.naam.waarde.trim();
    if (b.textContent !== n) b.textContent = n;
    st.kiezer.doek.setAttribute('aria-label', TK().pop(n));
  }
  function naamGetypt() {
    st.naam.waarde = st.el.querySelector('#wbj-naam').value;
    st.naam.auto = false;
    naamBord();
    clearTimeout(st.naamTimer);
    const n = st.naam.waarde.trim();
    if (!naamVormOk(n)) { zetNaamStatus(n.length ? 'vorm' : null); return; }
    if (st.eigenNaam && n.toLowerCase() === st.eigenNaam.toLowerCase()) { zetNaamStatus('eigen'); return; }
    st.naamTimer = setTimeout(() => controleerNaam(n), 350);
  }
  async function controleerNaam(n) {
    if (!st || !st.el.isConnected) return;
    zetNaamStatus('bezig');
    stats.verzoekNaam++;
    let a;
    try { a = await OW.api.get('/api/straatnaam?n=' + encodeURIComponent(n)); } catch (e) {
      if (!st || st.naam.waarde.trim() !== n) return;
      zetNaamStatus(e.code === 'te_vaak' ? 'teVaak' : null);
      return;
    }
    if (!st || !st.el.isConnected || st.naam.waarde.trim() !== n) return;     // alleen het laatste antwoord telt
    if (a.vrij) zetNaamStatus(a.eigen ? 'eigen' : 'vrij');
    else zetNaamStatus(a.reden, a.voorstel);
    if (OW.zeg) OW.zeg(a.vrij ? TK().naam.vrij : TK().naam[a.reden] || '');
  }

  // ---------------------------------------------------------------- opslaan
  async function opslaan(arg, knop) {
    const tk = TK();
    const n = st.naam.waarde.trim();
    if (!st.naam.auto && !naamVormOk(n)) { zetNaamStatus('vorm'); st.el.querySelector('#wbj-naam').focus(); return; }
    let a;
    try {
      // alleen de keuzes; de server maakt er de man van (naam, achtergrond en leeftijd zet hij zelf)
      a = await OW.api.post('/api/persoon', { persoon: st.kiezer.keuzes, straatnaam: n, naam_auto: !!st.naam.auto });
    } catch (e) {
      if (e && e.lijf && ['bezet', 'ongepast', 'gereserveerd', 'vorm'].includes(e.code)) {
        zetNaamStatus(e.code, e.lijf.voorstel);
        st.el.querySelector('#wbj-naam').focus();
        return;
      }
      throw e;            // kern/actie.js toont de tekst van de server
    }
    const S = w.S;
    const eerste = !heeftPersoon(S);
    S.profiel.char = a.stand.profiel.char;
    S.profiel.gids = Math.max(S.profiel.gids | 0, a.stand.profiel.gids | 0);
    // de server heeft nu deze stand met deze rev; wat de browser verder anders heeft, stuurt kern/bewaar.js zelf na
    OW.bewaar.zetRev(a.rev, JSON.stringify(a.stand));
    if (OW.opstart && OW.opstart.ik) OW.opstart.ik.straatnaam = a.straatnaam;
    st.eigenNaam = a.straatnaam;
    st.gratisTot = a.gratis_tot;
    if (a.eerste_dag) neemEersteDag(a.eerste_dag);
    OW.na();
    if (a.gekozen_naam && OW.meld) OW.meld({ soort: 'info', titel: tk.naam.opnieuwGekozen(a.straatnaam) });
    if (eerste || st.nieuw) {
      if (knop) knop.removeAttribute('aria-busy');
      OW.ga('/game');
      // Start zegt in één kaart wat nu: de eerste klus. Geen melding erover heen, alleen voorlezen.
      if (OW.zeg) OW.zeg(tk.opgeslagen);
    } else {
      zetNaam(a.straatnaam, false);
      zetNaamStatus('eigen');
      OW.morph(veld('gratis'), h`${gratisTekst()}`.html);
      if (OW.meld) OW.meld({ soort: 'winst', titel: tk.bewaard });
    }
  }

  // ---------------------------------------------------------------- de pagina aanmelden
  OW.pagina('wie-ben-jij', {
    pad: PAD, titel: 'Wie ben jij?',
    bouw(root, p) {
      const tk = TK();
      if (!tk || !P() || !OW.manKiezer) { OW.fout(new Error('wie-ben-jij: teksten of personage ontbreken'), 'wie-ben-jij'); return; }
      const S = w.S;
      const nieuw = !heeftPersoon(S);
      const eigen = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
      st = {
        el: null, kiezer: null, nieuw, naamTimer: 0,
        keuzes: P().keuzes(nieuw ? P().VOORBEELDEN[0] : S.profiel.char),
        eigenNaam: eigen, gratisTot: nieuw ? nu() + 24 * 3600 * 1000 : null,
        naam: nieuw ? { waarde: bedenkNaam(zaadNu()), auto: true, status: null, voorstel: [] } : { waarde: eigen, auto: false, status: 'eigen', voorstel: [] }
      };
      const doos = document.createElement('div');
      OW.morph(doos, paginaHtml().html);
      const el = doos.firstElementChild;
      root.append(el);
      st.el = el;
      st.kiezer = OW.manKiezer.koppel(el, { keuzes: st.keuzes });
      el.querySelector('#wbj-naam').addEventListener('input', naamGetypt);
      el.addEventListener('keydown', e => {
        if (e.code === 'Escape' && e.target.id !== 'wbj-naam' && !document.querySelector('dialog[open]')) { e.preventDefault(); OW.doe('wbj-opslaan'); }
      });
      // een nieuwe speler: het spel van de eerste klus alvast laden (paginas/straat-klussen.js), op een rustig moment
      if (nieuw && OW.klussen && OW.klussen.laadMg) setTimeout(() => { if (st && el.isConnected) OW.klussen.laadMg(); }, 2500);
      // wie terugkomt: tot wanneer gratis veranderen kan, en wat Mo nog wil
      if (!nieuw) ED.vraag().then(d => { if (d && st && el.isConnected) { st.gratisTot = d.gratis_tot; OW.morph(veld('gratis'), h`${gratisTekst()}`.html); } });

      p.actie('wbj-opslaan', opslaan);
      p.actie('wbj-naam-nieuw', () => {
        zetNaam(bedenkNaam(zaadNu()), true);
        zetNaamStatus(null);
      });
      p.actie('wbj-voorstel', v => {
        zetNaam(v, false);
        zetNaamStatus('vrij');
      });
    }
  });

  OW.wieBenJij = { stats, get st() { return st; }, PAD };
})(globalThis);
