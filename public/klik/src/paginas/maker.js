/* paginas/maker.js: je man aanpassen (besluit eigenaar 18 december: één model; vervangt de maker met vijf tabs).
 *
 * Eén scherm: je man groot, in de kleren die hij draagt, met eronder een paar keuzes (huid, haar, haarkleur, baard, litteken,
 * tattoo; ui/man-kiezer.js). Elke tik tekent hem meteen opnieuw. Zijn leeftijd volgt je rang. Kleding kies je in Uitrusting.
 * Daaronder je straatnaam.
 *
 * Bewaren: 1,2 s na de laatste tik vanzelf (POST /api/profiel/persoon met alleen de keuzes; de server maakt er de man van).
 * Na de eerste dag weigert de server wat bij de kapper, de kliniek of de tatoeëerder hoort (402 betalen): dan gaat de man terug
 * naar wat bewaard is en wijst een melding de weg. Wie nog geen man heeft, kiest hem eerst bij "Wie ben jij?".
 *
 *   OW.maker.open()        naar de maker
 *   OW.maker.stats         {bewaard}
 *   OW.maker.st            de toestand zolang de pagina open is (voor tests; st.kiezer.spec is wat naar de tekenaar ging)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PAD = '/game/jij/maker';
  const TK = () => (OW.teksten && OW.teksten.maker) || null;
  const P = () => OW.Persoon;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const heeftPersoon = S => !!(S && isObj(S.profiel) && isObj(S.profiel.char) && Object.keys(S.profiel.char).length);
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const nu = () => OW.nu();
  const NAAM_RE = /^\p{L}[\p{L}\p{N} '’-]{2,15}$/u;
  const naamVormOk = n => typeof n === 'string' && n === n.trim() && !/\s{2}/.test(n) && NAAM_RE.test(n);
  const BEWAAR_NA = 1200;

  const stats = { bewaard: 0 };
  let st = null;

  const veld = s => st.el.querySelector(`[data-s="${s}"]`);
  const gelijk = (a, b) => JSON.stringify(P().keuzes(a)) === JSON.stringify(P().keuzes(b));

  function gratisTekst() {
    const tk = TK(), tot = st.gratisTot;
    if (!tot) return '';
    if (tot <= nu()) return tk.gratisVoorbij;
    const T = OW.tijd, a = T.delen(nu()), b = T.delen(tot);
    const zelfde = a.j === b.j && a.m === b.m && a.d === b.d;
    return tk.gratisTot(zelfde ? tk.vandaag(T.klok(tot)) : tk.morgen(T.klok(tot)));
  }
  function bewaarHtml() {
    const tk = TK(), b = st.bewaar;
    if (b.status === 'bezig') return h`<span class="mk-bewaar">${tk.bezig}</span>`;
    if (b.status === 'klaar') return h`<span class="mk-bewaar mk-bewaar--goed">${ico('vink')}<span>${tk.bewaard}</span></span>`;
    if (b.status === 'fout') return h`<span class="mk-bewaar mk-bewaar--fout">${ico('info')}<span>${b.tekst || tk.nietBewaard}</span></span>`;
    return '';
  }
  function naamStatusHtml() {
    const tk = TK(), n = st.naam;
    if (n.status === 'bezig') return h`<p class="mk-status">${tk.naam.controleren}</p>`;
    if (n.status === 'vrij') return h`<p class="mk-status mk-status--goed">${ico('vink')}<span>${tk.naam.vrij}</span></p>`;
    if (n.status === 'eigen') return h`<p class="mk-status mk-status--goed">${ico('vink')}<span>${tk.naam.eigen}</span></p>`;
    if (n.status && tk.naam[n.status]) {
      return h`<p class="mk-status mk-status--fout">${ico('info')}<span>${tk.naam[n.status]}</span></p>
        ${n.voorstel && n.voorstel.length ? h`<div class="mk-voorstel">${n.voorstel.map(v => h`<button type="button" class="mk2__chip" data-actie="mk-voorstel" data-arg="${v}">${v}</button>`)}</div>` : ''}`;
    }
    return h`<p class="mk-status">${tk.naam.hulp}</p>`;
  }

  function paginaHtml() {
    const tk = TK();
    const onder = h`<figcaption class="mk-naambord" data-s="naambord">${st.naam.waarde}</figcaption>`;
    return h`<div class="mk" data-mk>
      <header class="paginakop mk-kop"><div><h1 tabindex="-1">${tk.titel}</h1><p>${tk.zin}</p></div>
        <p class="mk-kop__bewaar" data-s="bewaar" aria-live="polite"></p></header>
      ${OW.manKiezer.html(st.keuzes, { label: tk.pop(st.naam.waarde), onder, na: h`<p class="mk-gratis" data-s="gratis">${gratisTekst()}</p>
      <p class="mk-kleding">${tk.kleding} <a href="/game/jij/uitrusting" data-nav>${tk.naarKleding}</a></p>
      <div class="mk-naam veld" data-s="naamveld">
        <label class="veld__label" for="mk-naam">${tk.naam.label}</label>
        <div class="mk-naamrij">
          <input class="invoer" id="mk-naam" name="straatnaam" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="16" value="${st.naam.waarde}" aria-describedby="mk-naam-s">
          <button type="button" class="knop" data-actie="mk-naam">${tk.naamOpslaan}</button>
        </div>
        <div class="mk-naamstatus" id="mk-naam-s" data-s="naamstatus">${naamStatusHtml()}</div>
      </div>` })}
    </div>`;
  }

  // ---------------------------------------------------------------- bewaren
  function zetBewaar(status, tekst) {
    st.bewaar.status = status; st.bewaar.tekst = tekst || null;
    OW.morph(veld('bewaar'), bewaarHtml().html || '');
  }
  function planBewaar() {
    clearTimeout(st.bewaar.timer);
    st.bewaar.timer = setTimeout(() => { bewaarNu(); }, BEWAAR_NA);
  }
  async function bewaarNu({ keepalive } = {}) {
    if (!st || !st.kiezer) return null;
    clearTimeout(st.bewaar.timer);
    const k = st.kiezer.keuzes;
    if (gelijk(k, st.bewaar.goed)) return null;
    if (st.bewaar.bezig) { st.bewaar.nog = true; return null; }
    st.bewaar.bezig = true;
    zetBewaar('bezig');
    let a;
    try {
      a = await OW.api.post('/api/profiel/persoon', { persoon: k }, keepalive ? { keepalive: true } : undefined);
    } catch (e) {
      if (!st) return null;
      st.bewaar.bezig = false;
      if (e && e.code === 'betalen') {
        // dit kost geld: terug naar wat bewaard is, en de weg naar de zaak die het doet
        zetBewaar('fout', e.fout);
        const waar = e.lijf && e.lijf.waar;
        OW.meld({ soort: 'info', titel: e.fout, naar: waar ? '/game/jij/uiterlijk?zaak=' + encodeURIComponent(waar) : undefined });
        st.kiezer.zet(st.bewaar.goed);
        return null;
      }
      zetBewaar('fout', e && e.status && e.status < 500 ? e.fout : null);
      return null;
    }
    if (!st) { neemAntwoord(a); return a; }
    st.bewaar.bezig = false;
    neemAntwoord(a);
    stats.bewaard++;
    if (st && st.el.isConnected) {
      zetBewaar('klaar');
      if (st.bewaar.nog) { st.bewaar.nog = false; planBewaar(); }
    }
    return a;
  }
  function neemAntwoord(a) {
    const S = w.S;
    S.profiel.char = a.stand.profiel.char;
    S.profiel.gids = Math.max(S.profiel.gids | 0, a.stand.profiel.gids | 0);
    OW.bewaar.zetRev(a.rev, JSON.stringify(a.stand));
    if (OW.opstart && OW.opstart.ik) OW.opstart.ik.straatnaam = a.straatnaam;
    if (st) {
      st.bewaar.goed = P().keuzes(a.persoon);
      st.gratisTot = a.gratis_tot;
      st.eigenNaam = a.straatnaam;
    }
    OW.na();
  }

  // ---------------------------------------------------------------- straatnaam
  function zetNaamStatus(status, voorstel) {
    st.naam.status = status;
    st.naam.voorstel = voorstel || [];
    OW.morph(veld('naamstatus'), naamStatusHtml().html);
    const vv = veld('naamveld');
    const fout = !!status && !['vrij', 'eigen', 'bezig'].includes(status);
    vv.classList.toggle('is-fout', fout);
    const inp = st.el.querySelector('#mk-naam');
    if (fout) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
  }
  function naamBord() {
    const n = st.naam.waarde.trim(), b = veld('naambord');
    if (b.textContent !== n) b.textContent = n;
    st.kiezer.doek.setAttribute('aria-label', TK().pop(n));
  }
  function naamGetypt() {
    st.naam.waarde = st.el.querySelector('#mk-naam').value;
    naamBord();
    clearTimeout(st.naam.timer);
    const n = st.naam.waarde.trim();
    if (!naamVormOk(n)) { zetNaamStatus(n.length ? 'vorm' : null); return; }
    if (st.eigenNaam && n.toLowerCase() === st.eigenNaam.toLowerCase()) { zetNaamStatus('eigen'); return; }
    st.naam.timer = setTimeout(() => controleerNaam(n), 350);
  }
  async function controleerNaam(n) {
    if (!st || !st.el.isConnected) return;
    zetNaamStatus('bezig');
    let a;
    try { a = await OW.api.get('/api/straatnaam?n=' + encodeURIComponent(n)); } catch (e) {
      if (!st || st.naam.waarde.trim() !== n) return;
      zetNaamStatus(e.code === 'te_vaak' ? 'teVaak' : null);
      return;
    }
    if (!st || !st.el.isConnected || st.naam.waarde.trim() !== n) return;
    if (a.vrij) zetNaamStatus(a.eigen ? 'eigen' : 'vrij');
    else zetNaamStatus(a.reden, a.voorstel);
    if (OW.zeg) OW.zeg(a.vrij ? TK().naam.vrij : TK().naam[a.reden] || '');
  }
  async function naamOpslaan() {
    const n = st.naam.waarde.trim();
    if (!naamVormOk(n)) { zetNaamStatus('vorm'); st.el.querySelector('#mk-naam').focus(); return; }
    if (st.eigenNaam && n === st.eigenNaam) { zetNaamStatus('eigen'); return; }
    let a;
    try {
      a = await OW.api.post('/api/profiel/persoon', { persoon: st.bewaar.goed, straatnaam: n });
    } catch (e) {
      if (e && e.lijf && ['bezet', 'ongepast', 'gereserveerd', 'vorm'].includes(e.code)) {
        zetNaamStatus(e.code, e.lijf.voorstel);
        st.el.querySelector('#mk-naam').focus();
        return;
      }
      throw e;            // kern/actie.js toont de tekst van de server (ook "eens per 30 dagen")
    }
    neemAntwoord(a);
    st.naam.waarde = a.straatnaam;
    naamBord();
    zetNaamStatus('eigen');
  }

  // ---------------------------------------------------------------- de pagina aanmelden
  OW.pagina('maker', {
    pad: PAD, titel: 'Jouw man',
    bouw(root, p) {
      const tk = TK();
      if (!tk || !P() || !OW.manKiezer) { OW.fout(new Error('maker: teksten of personage ontbreken'), 'maker'); return; }
      const S = w.S;
      if (!heeftPersoon(S)) {
        const doos = document.createElement('div');
        OW.morph(doos, h`<div class="mk mk--leeg"><p>${tk.nieuw}</p><a class="knop knop--hoofd" href="/game/wie-ben-jij" data-nav>${OW.teksten.eersteDag ? OW.teksten.eersteDag.titel : 'Wie ben jij?'}</a></div>`.html);
        root.append(doos.firstElementChild);
        return;
      }
      const eigen = (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
      const keuzes = P().keuzes(S.profiel.char);
      const mijn = st = {
        el: null, kiezer: null, keuzes, eigenNaam: eigen, gratisTot: null,
        bewaar: { status: null, tekst: null, timer: 0, bezig: false, nog: false, goed: keuzes },
        naam: { waarde: eigen, status: 'eigen', voorstel: [], timer: 0 }
      };
      const doos = document.createElement('div');
      OW.morph(doos, paginaHtml().html);
      const el = doos.firstElementChild;
      root.append(el);
      st.el = el;
      st.kiezer = OW.manKiezer.koppel(el, { keuzes, opWijzig: () => { zetBewaar(null); planBewaar(); } });
      el.querySelector('#mk-naam').addEventListener('input', naamGetypt);
      el.querySelector('#mk-naam').addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); OW.doe('mk-naam'); } });
      // tot wanneer gratis: van de server (de opstart weet het niet)
      OW.api.get('/api/profiel').then(a => {
        if (!a || st !== mijn || !el.isConnected) return;
        st.gratisTot = a.gratis_tot;
        OW.morph(veld('gratis'), h`${gratisTekst()}`.html);
      }, () => {});
      p.actie('mk-naam', naamOpslaan);
      p.actie('mk-voorstel', v => { el.querySelector('#mk-naam').value = v; naamGetypt(); });
      // weg van de pagina met een keuze die nog niet bewaard is: meteen bewaren (keepalive)
      const opruim = () => { if (mijn.kiezer && !gelijk(mijn.kiezer.keuzes, mijn.bewaar.goed)) { clearTimeout(mijn.bewaar.timer); OW.api.post('/api/profiel/persoon', { persoon: mijn.kiezer.keuzes }, { keepalive: true }).then(neemAntwoord, () => {}); } };
      w.addEventListener('pagehide', opruim);
      const mo = new MutationObserver(() => {
        if (el.isConnected) return;
        mo.disconnect();
        w.removeEventListener('pagehide', opruim);
        opruim();
        if (st === mijn) st = null;
      });
      mo.observe(root, { childList: true });
    }
  });

  OW.maker = {
    PAD, stats, get st() { return st; },
    open() { OW.ga(PAD); },
    bewaarNu: () => bewaarNu()
  };
})(globalThis);
