/* paginas/jij-lid.js (M2-21, ontwerp 03 §4.9, 01 §13, 08-teksten/08-lidmaatschap, FEITEN §3, D45, D51): Jij › Lidmaatschap.
 *
 * De menukaart van een zaak: S Gratis, M VIP, L High roller naast elkaar (telefoon: een strook met de drie maten en de
 * kaarten onder elkaar, High roller eerst). Elke regel en elk bedrag komt uit `LID` (OW.regels.lid); deze pagina heeft geen
 * eigen getallen. Bovenaan de lijn (besluit eigenaar 19 dec): drie kolommen met groot 100%, 120% en 140% en wat dat
 * betekent (verdienen per uur, wachten, energie). Daaronder de vaste voordelen per maat. Nooit kans, buit per klus of
 * uitbetaling.
 *
 * De server beslist (server/routes/lid.js en codes.js):
 *   GET  /api/lid           je stand, je periodes, of de proefweek kan, betalen ('uit' in fase 0), mailLid
 *   POST /api/lid/proef     de proefweek High roller (7 dagen, één keer, vanaf Sjacheraar)
 *   POST /api/lid/mail      "Mail me als het kan"
 *   POST /api/codes         cadeaucode of actiecode
 * Na een proefweek of een code haalt de pagina /api/spel/opstart op, zodat T (tier, tier_tot) en de schil kloppen.
 * Zolang het antwoord van GET /api/lid er niet is, tekent de stand met wat T al weet.
 *
 *   OW.lidPagina.st     toestand voor tests
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten && OW.teksten.lid;
  const L = () => OW.regels.lid;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = c => OW.geld.tekst(c, { centen: true });
  const pct = x => Math.round(x * 100) + '%';
  const sec = x => String(Math.round(x * 10) / 10).replace('.', ',') + ' s';
  const TIERS = ['gratis', 'vip', 'hr'];
  const MAAT = { gratis: 'S', vip: 'M', hr: 'L' };

  const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);
  const st = { data: null, fout: false, laden: false, mailBezig: false, code: { waarde: '', fout: null, rev: 0 }, rev: 0 };

  // ---------------------------------------------------------------- datum: "vrijdag 18 december, 14:00"
  let fmt = null;
  function datum(ms) {
    if (!ms) return '';
    if (!fmt) {
      try {
        fmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' });
      } catch (e) { fmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    }
    const d = {};
    for (const x of fmt.formatToParts(new Date(ms))) d[x.type] = x.value;
    const ditJaar = String(new Date(OW.nu()).getFullYear()) === d.year;
    return `${d.weekday} ${d.day} ${d.month}${ditJaar ? '' : ' ' + d.year}, ${d.hour}:${d.minute}`;
  }

  // ---------------------------------------------------------------- stand: de server, anders T
  function stand() {
    if (st.data) return { tier: st.data.tier, tot: st.data.tot, bron: lopend() && lopend().bron };
    const T = w.T || {};
    const tier = L().tier(+T.tier || 0);
    const tot = +T.tier_tot || 0;
    return tier !== 'gratis' && tot > OW.nu() ? { tier, tot, bron: null } : { tier: 'gratis', tot: null, bron: null };
  }
  function lopend() { return st.data && (st.data.periodes || []).find(p => p.loopt && p.tier === st.data.tier) || null; }
  const proef = () => (st.data && st.data.proef) || null;

  function laad() {
    st.laden = true;
    return OW.api.get('/api/lid').then(d => {
      if (d && d.tier) { st.data = d; st.fout = false; }
      st.laden = false; st.rev++;
      OW.na(false);
    }).catch(() => { st.fout = true; st.laden = false; st.rev++; OW.na(false); });
  }
  // T en de schil bijwerken na een nieuwe periode (tier en tier_tot komen uit de opstart)
  function ververs() { return OW.api.get('/api/spel/opstart').catch(() => null); }

  // ---------------------------------------------------------------- de bekers: klein, midden, groot (licht linksboven)
  function beker(tier, id) {
    const g = 'bk-' + tier + '-' + id;
    const verloop = h`<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" class="bk-licht"/><stop offset=".45" class="bk-basis"/><stop offset="1" class="bk-schaduw"/></linearGradient></defs>`;
    if (tier === 'gratis') {
      return h`<svg class="beker beker--gratis" viewBox="0 0 60 90" aria-hidden="true" focusable="false">${verloop}
        <ellipse class="bk-grond" cx="30" cy="85" rx="20" ry="3"/>
        <path class="bk-glas" fill="url(#${g})" d="M13 44h34l-3.2 38.5a2.6 2.6 0 0 1-2.6 2.5H18.8a2.6 2.6 0 0 1-2.6-2.5z"/>
        <path class="bk-drank" d="M15.6 60h28.8l-1.9 21.6H17.5z"/>
        <rect class="bk-ijs" x="22" y="56" width="9" height="9" rx="2" transform="rotate(-12 26 60)"/>
        <path class="bk-glans" d="M17.6 48l2.2 30"/></svg>`;
    }
    if (tier === 'vip') {
      return h`<svg class="beker beker--vip" viewBox="0 0 60 90" aria-hidden="true" focusable="false">${verloop}
        <ellipse class="bk-grond" cx="30" cy="85" rx="18" ry="3"/>
        <path class="bk-glas" fill="url(#${g})" d="M14 24h32c0 17-6.5 27-16 28-9.5-1-16-11-16-28z"/>
        <path class="bk-drank" d="M15.2 34h29.6c-1.6 10.5-7 16.5-14.8 17.2C22.2 50.5 16.8 44.5 15.2 34z"/>
        <path class="bk-voet" d="M28.6 52h2.8v26h-2.8zM18 81.5c0-2.4 5.4-4 12-4s12 1.6 12 4z"/>
        <path class="bk-glans" d="M18.5 29c.4 7 2.2 12.5 5 16"/></svg>`;
    }
    return h`<svg class="beker beker--hr" viewBox="0 0 60 90" aria-hidden="true" focusable="false">${verloop}
      <ellipse class="bk-grond" cx="30" cy="86" rx="22" ry="3.2"/>
      <path class="bk-glas" fill="url(#${g})" d="M7 6h46c0 27-9 41-23 43C16 47 7 33 7 6z"/>
      <path class="bk-drank" d="M8.6 18h42.8c-1.6 17-9.6 27.4-21.4 28.8C18.2 45.4 10.2 35 8.6 18z"/>
      <path class="bk-rand" d="M7 6h46"/>
      <path class="bk-voet" d="M27.8 49h4.4l1.4 26h-7.2zM14 82.5c0-3.2 7.2-5.6 16-5.6s16 2.4 16 5.6z"/>
      <path class="bk-glans" d="M12.5 12c.6 12 3.6 21 8.5 27"/>
      <circle class="bk-bel" cx="34" cy="30" r="1.4"/><circle class="bk-bel" cx="38" cy="24" r="1"/><circle class="bk-bel" cx="25" cy="34" r="1.1"/></svg>`;
  }

  // ---------------------------------------------------------------- wat je krijgt, per maat (alle getallen uit LID)
  // de Pixelstad ligt stil tot LID.STAD_OPENT (besluit eigenaar 12 dec): tot dan verkoopt de kaart hem niet, er staat
  // alleen onder dat hij later opent voor leden
  const stadOpen = () => { const t = +L().STAD_OPENT; return !t || OW.nu() >= t; };
  // het tempo staat in de lijn bovenaan (lijnHtml); de kaarten tonen de vaste voordelen
  const groepenNu = () => (stadOpen() ? ['gemak', 'overzicht', 'plekken', 'grenzen', 'stad'] : ['gemak', 'overzicht', 'plekken', 'grenzen']);
  function stadDatum() {
    const d = OW.tijd.delen(+L().STAD_OPENT);
    return d.d + ' ' + TX().maanden[d.m - 1];
  }
  function regels(t) {
    const R = L(), K = TX().kaart;
    const casino = R.casinoLimiet[t] - 1, witwas = R.witwasPlafond[t] - 1;
    const kroon = t === 'hr' ? R.stadKlussen.hr - R.stadKlussen.vip : 0;
    return {
      gemak: [K.training(R.trainingPlekken[t], R.trainingWachtrij[t]), K.baantjes(R.baantjes[t]), K.ruilen(R.dagdoelenRuilen[t]), K.kluis(R.zwartNaarKluis[t]), K.kas(R.kasVolUur[t])],
      overzicht: [K.koersen(R.koersenDagen[t], R.koersalarm[t]), K.limiet(R.limietorders[t]), K.stromen(R.geldstromenDagen[t], R.geldstromenExport[t])],
      plekken: [K.outfits(R.outfits[t]), K.garage(R.garage[t]), K.deposito(R.depositoPlekken[t])],
      grenzen: [K.casino(casino > 0.001 ? pct(casino) : ''), K.witwas(witwas > 0.001 ? pct(witwas) : '')],
      stad: [K.stadToegang(R.stadPlekken[t], R.stadAchterkamers[t]), K.stadKlussen(R.stadKlussen[t], R.verhaalMissies[t], kroon), K.stadVervoer[t]]
    };
  }

  function prijsHtml(t) {
    const R = L(), K = TX().kaart;
    if (t === 'gratis') return h`<p class="maat__prijs"><b>${euro(0)}</b><span>${K.perMaand}</span></p>`;
    return h`<p class="maat__prijs"><b>${euro(R.prijs[t].maand)}</b><span>${K.perMaand}</span></p>
      <p class="maat__jaar">${K.jaar(euro(R.prijs[t].jaar))}</p>`;
  }

  // wat er onder de prijs staat: je huidige maat, de proefweek of de eerlijke melding dat kopen nog niet kan
  function actieHtml(t) {
    const t0 = TX(), s = stand(), p = proef();
    if (s.tier === t) {
      return h`<p class="maat__nu">${ico('vink', 'ico ico--s')}<span>${s.tot ? t0.kaart.nuTot(datum(s.tot)) : t0.kaart.nu}</span></p>`;
    }
    if (t === 'gratis') return '';
    if (t === 'hr' && p && p.kan) {
      return h`<button type="button" class="knop knop--hoofd knop--breed" data-actie="lid-proef">${t0.proef.knop}</button>`;
    }
    return h`<p class="maat__dicht">${ico('slot', 'ico ico--s')}<span>${t0.betalen.kort}</span></p>`;
  }
  // onder de lijn: alleen wat je kunt doen of hebt; "nog niet te koop" staat één keer in de voet (slotblik S7)
  function lijnActie(t) {
    const t0 = TX(), s = stand(), p = proef();
    if (s.tier === t || (t === 'hr' && p && p.kan)) return actieHtml(t);
    return '';
  }

  function maatHtml(t) {
    const R = L(), t0 = TX(), K = t0.kaart, r = regels(t), vorige = t === 'hr' ? regels('vip') : t === 'vip' ? regels('gratis') : null;
    const naam = R.naam[t], s = stand();
    // op de telefoon staan de regels van VIP en Gratis achter een uitklapper; High roller staat open bovenaan
    const dicht = !breed() && t !== 'hr';
    const groepen = groepenNu().map(g => h`<div class="maat__groep">
        <h4>${K.groep[g]}</h4>
        <ul role="list">${r[g].map((x, i) => {
          const meer = vorige && vorige[g][i] !== x;
          return h`<li class="${meer ? 'is-meer' : ''}">${ico(meer ? 'plus' : 'vink', 'ico ico--s')}<span>${x}</span></li>`;
        })}</ul></div>`);
    return h`<article class="maat maat--${t}${s.tier === t ? ' is-nu' : ''}" id="mk-${t}" aria-labelledby="mk-${t}-t" tabindex="-1">
      <div class="maat__kop">
        <div class="maat__beeld">${beker(t, 'k')}<span class="maat__letter" aria-hidden="true">${MAAT[t]}</span></div>
        ${K.label[t] ? h`<p class="maat__lint">${K.label[t]}</p>` : ''}
        <h3 class="maat__naam" id="mk-${t}-t">${naam}<span class="vh"> (${MAAT[t]})</span></h3>
        ${prijsHtml(t)}
        ${t === 'hr' ? h`<p class="maat__verschil">${K.verschil(euro(R.prijs.verschilMaand))}</p>` : ''}
        <p class="maat__zin">${stadOpen() ? K.zin[t] : K.zinNu[t]}</p>
      </div>
      ${dicht ? h`<details class="maat__meer"><summary>${K.wat(naam)}${ico('pijl-neer', 'ico ico--s maat__meer-pijl')}</summary>
        <div class="maat__groepen">${groepen}</div></details>` : groepen}
    </article>`;
  }

  // de lijn: drie kolommen, bovenaan groot het percentage, daaronder wat het betekent en de prijs (elke kolom gaat naar
  // zijn kaart). Alle getallen uit LID: de klus van 15 s (gratis) wordt LID.korter(15, maat).
  function lijnHtml() {
    const R = L(), K = TX().kaart, Y = K.lijn, nu = stand().tier;
    const KLUS_S = 15;
    return h`<div class="lid-lijn">
      <p class="lid-lijn__uitleg">${Y.uitleg}</p>
      <nav class="lid-lijn__rij" aria-label="${K.strook}">${TIERS.map(t => h`
        <a class="lijn lijn--${t}${t === nu ? ' is-nu' : ''}" href="#mk-${t}" data-actie="lid-naar" data-arg="${t}"${t === nu ? OW.ruw(' aria-current="true"') : ''}>
          <span class="lijn__naam">${R.naam[t]}${t === nu ? h` <span class="chip chip--klein chip--messing">${K.jij}</span>` : ''}</span>
          <b class="lijn__pct">${R.procent(t)}%</b>
          <span class="lijn__regels">
            <span><small>${Y.verdienen}</small>${Y.verdienenW(R.plus(t))}</span>
            <span><small>${Y.wachten}</small>${Y.wachtenW(sec(R.korter(KLUS_S, t)), R.plus(t))}</span>
            <span><small>${Y.energie}</small>${Y.energieW(R.energiePerUur[t], R.basistank[t], t !== 'gratis')}</span>
          </span>
          <span class="lijn__prijs"><b>${t === 'gratis' ? euro(0) : euro(R.prijs[t].maand)}</b> ${K.perMaand}</span>
        </a>`)}</nav>
    </div>`;
  }

  function kaartHtml() {
    const t0 = TX(), K = t0.kaart, B = t0.betalen, d = st.data;
    const betalenUit = !d || d.betalen !== 'aan';
    const mail = !!(d && d.mailLid);
    return h`<div class="menukaart__binnen">
      <header class="menukaart__kop">
        <span class="menukaart__sier" aria-hidden="true"></span>
        <h2 id="mk-t">${K.kop}</h2>
        <p>${K.sub}</p>
      </header>
      ${lijnHtml()}
      <div class="lid-lijn__acties">${TIERS.map(t => h`<div class="lid-actie" data-maat="${t}">${lijnActie(t)}</div>`)}</div>
      ${betalenUit ? h`<footer class="menukaart__voet" role="note">
        <div class="menukaart__melding">${ico('info')}<div><p><b>${B.kop}.</b> ${B.tekst}</p></div></div>
        ${d && d.mailBekend === false && !mail ? h`<a class="knop knop--klein menukaart__mail" href="/account">${ico('envelop', 'ico ico--s')}${B.mailZonder}</a>`
          : d ? h`<button type="button" class="knop knop--klein menukaart__mail" aria-pressed="${mail ? 'true' : 'false'}" data-actie="lid-mail" data-arg="${mail ? 'uit' : 'aan'}">${ico(mail ? 'vink' : 'envelop', 'ico ico--s')}${mail ? B.mailAan : B.mail}</button>` : ''}
      </footer>` : ''}
    </div>`;
  }

  // de drie maten met alles wat ze geven (achter Meer, slotblik S7)
  function matenHtml() {
    const K = TX().kaart;
    return h`<div class="menukaart__maten" style="--rijen:${groepenNu().length + 1}">${TIERS.map(maatHtml)}</div>
      ${stadOpen() ? '' : h`<p class="menukaart__later">${ico('stad', 'ico ico--s')}<span>${K.stadLater(stadDatum())}</span></p>`}`;
  }

  // ---------------------------------------------------------------- je stand en de proefweek
  function standHtml() {
    const t0 = TX(), S = t0.stand, P = t0.proef, R = L(), s = stand(), p = proef();
    const regelsProef = [];
    // de proefweek: voor Gratis en ook één keer voor een VIP (de server staat het toe; je VIP-tijd loopt eronder door)
    if (p && (s.tier === 'gratis' || s.tier === 'vip')) {
      if (p.kan && s.tier === 'vip') regelsProef.push(h`<p><b>${P.kop}.</b> ${P.tekstVip(p.dagen)}</p>`);
      else if (p.kan) regelsProef.push(h`<p><b>${P.kop}.</b> ${stadOpen() ? P.tekst(p.dagen) : P.tekstNu(p.dagen)}</p>`);
      else if (p.gebruikt) regelsProef.push(h`<p class="kleur-2">${P.gehad}</p>`);
      else {
        const rang = OW.regels.rangen && OW.regels.rangen.RANGEN[p.vanafRang];
        regelsProef.push(h`<p class="kleur-2">${P.rang(rang ? rang.naam : String(p.vanafRang))}</p>`);
      }
    }
    const lp = lopend();
    let komend = st.data ? (st.data.periodes || []).filter(x => !x.loopt) : [];
    // na een proefweek: welke lagere maat loopt er aansluitend door, en tot wanneer (alle periodes samen, ook de lopende)
    let dan = null;
    if (lp && lp.bron === 'proef' && s.tot && st.data) {
      const lager = (st.data.periodes || []).filter(x => x.tier !== s.tier && x.tier !== 'gratis');
      let tot = s.tot, tier = null;
      for (let veranderd = true; veranderd;) {
        veranderd = false;
        for (const x of lager) if (x.van <= tot && x.tot > tot) { tot = x.tot; tier = x.tier; veranderd = true; }
      }
      if (tier) { dan = { tier, tot }; komend = komend.filter(x => !(x.tier === tier && x.van < tot)); }
    }
    let hoofd, sub;
    if (s.tier === 'gratis') { hoofd = S.gratis; sub = h`<p class="kleur-2">${S.gratisSub}</p>`; }
    else {
      hoofd = S.lid(R.naam[s.tier]);
      const bron = lp && lp.bron;
      sub = bron === 'proef' ? h`<p data-lid-na>${dan ? S.proefDan(datum(s.tot), R.naam[dan.tier], datum(dan.tot)) : S.proef(datum(s.tot))}</p>`
        : h`<p>${S.tot(datum(s.tot))}${bron && S.bron[bron] ? ' ' + S.bron[bron] : ''}</p>`;
    }
    return h`<div class="lid-stand__beeld">${beker(s.tier, 'st')}</div>
      <div class="lid-stand__tekst stapel stapel--klein">
        <p class="lid-stand__boven">${S.kop}</p>
        <p class="lid-stand__hoofd"><span class="chip chip--${s.tier === 'gratis' ? 'messing' : s.tier}">${MAAT[s.tier]} · ${R.naam[s.tier]}</span><b>${hoofd}</b></p>
        ${sub}
        ${komend.map(x => h`<p class="kleur-2">${S.daarna(R.naam[x.tier], datum(x.van), datum(x.tot))}</p>`)}
        ${regelsProef}
        ${st.fout && !st.data ? h`<p class="lid-stand__fout">${ico('let-op', 'ico ico--s')}<span>${S.fout}</span><button type="button" class="link" data-actie="lid-opnieuw">${S.opnieuw}</button></p>` : ''}
      </div>`;
  }

  // ---------------------------------------------------------------- code invullen
  function codeHtml() {
    const C = TX().code, f = st.code.fout;
    return h`<h2 class="kaart__titel" id="lid-code-t">${C.kop}</h2>
      <p class="kaart__sub">${C.tekst}</p>
      <form class="lid-code" data-actie-submit="lid-code" novalidate>
        <div class="veld${f ? ' is-fout' : ''}">
          <label class="veld__label" for="lid-code">${C.label}</label>
          <div class="lid-code__rij">
            <input class="invoer lid-code__invoer" id="lid-code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false"
              maxlength="40" placeholder="${C.plaats}" value="${st.code.waarde}" aria-describedby="${f ? 'lid-code-f ' : ''}lid-code-h"${f ? OW.ruw(' aria-invalid="true"') : ''}>
            <button type="submit" class="knop">${C.knop}</button>
          </div>
          ${f ? h`<p class="veld__fout" id="lid-code-f">${ico('fout', 'ico ico--s')}${f}</p>` : ''}
          <p class="veld__hulp" id="lid-code-h">${C.hulp}</p>
        </div>
      </form>`;
  }

  // ---------------------------------------------------------------- alles naast elkaar (uit LID.rijen)
  function cel(r, t) {
    const T = TX().tabel;
    let x = r[t];
    if (r.id === 'trein') x = x === '' ? T.nee : x === 'gratis' ? T.trein.gratis : T.trein.betaald;
    if (x === '' || x === null || x === undefined || x === false) return T.nee;
    return String(x);
  }
  function tabelHtml() {
    const R = L(), T = TX().tabel;
    const groepen = [];
    for (const r of R.rijen) {
      if (!stadOpen() && r.groep === 'Pixelstad') continue;
      let g = groepen[groepen.length - 1];
      if (!g || g.naam !== r.groep) groepen.push(g = { naam: r.groep, rijen: [] });
      g.rijen.push(r);
    }
    const kol = t => h`<th scope="col" class="lt-${t}"><span class="lt-kop__maat">${MAAT[t]}</span>${R.naam[t]}</th>`;
    return h`<table class="lid-tabel">
      <caption>${T.onderschrift}</caption>
      <thead><tr><th scope="col" class="lt-wat">${T.wat}</th>${TIERS.map(kol)}</tr></thead>
      <tbody>
        <tr class="lt-prijs"><th scope="row">${T.prijs}</th>${TIERS.map(t => h`<td class="lt-${t}" data-maat="${R.naam[t]}">${t === 'gratis' ? euro(0) : euro(R.prijs[t].maand)}</td>`)}</tr>
        ${groepen.map(g => h`<tr class="lt-groep"><th scope="rowgroup" colspan="4">${g.naam}</th></tr>
          ${g.rijen.map(r => {
            const v = cel(r, 'vip'), hr = cel(r, 'hr');
            return h`<tr><th scope="row">${r.label}</th>${TIERS.map(t => {
              const x = cel(r, t);
              return h`<td class="lt-${t}${t === 'hr' && hr !== v ? ' is-meer' : ''}" data-maat="${R.naam[t]}">${x}</td>`;
            })}</tr>`;
          })}`)}
      </tbody></table>`;
  }

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    const t = TX(), R = L(), K = t.kaart;
    const extra = { plekken: R.stadPlekken.hr - R.stadPlekken.vip, missies: R.verhaalMissies.hr - R.verhaalMissies.vip, klussen: R.stadKlussen.hr - R.stadKlussen.vip };
    return h`<div class="stapel stapel--ruim lid">
      <header class="paginakop kopbeeld kopbeeld--lid">${OW.kopbeeld ? OW.kopbeeld.doek(67) : ''}<div><a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a><h1 tabindex="-1">${t.titel}</h1><p>${stadOpen() ? t.zin : t.zinNu}</p></div></header>
      <section class="kaart lid-stand" aria-label="${t.stand.kop}" data-vak="lid-stand"></section>
      <section class="menukaart" aria-labelledby="mk-t" data-vak="lid-kaart"></section>
      <details class="lid-alles lid-meer" id="meer">
        <summary><span class="lid-alles__kop">${t.meer.kop}</span><span class="lid-alles__open">${t.meer.open}</span>${ico('pijl-neer', 'ico ico--s lid-alles__pijl')}</summary>
        <div class="lid-alles__inhoud stapel stapel--ruim">
          <section class="kaart lid-codekaart" aria-labelledby="lid-code-t" id="code" data-vak="lid-code"></section>
          <p class="lid-lijn__gelijk">${t.kaart.lijn.gelijk}</p>
          <div data-vak="lid-maten"></div>
          ${stadOpen() ? h`<p class="lid-onder">${K.onder(extra.plekken, extra.missies, extra.klussen, euro(R.prijs.verschilMaand))}</p>` : ''}
          <ul class="lid-gerust" role="list">${t.gerust.map((g, i) => h`<li>${ico(['deur', 'kans', 'munt'][i], 'ico ico--l')}<p><b>${g.kop}</b> ${g.tekst}</p></li>`)}</ul>
          <section class="kaart lid-gelijk" aria-labelledby="lid-gelijk-t">
            <h2 class="kaart__titel" id="lid-gelijk-t">${t.gelijk.kop}</h2>
            <p class="kaart__sub">${t.gelijk.tekst}</p>
            <ul class="lid-gelijk__lijst" role="list">${R.gelijk.map(x => h`<li>${ico('vink', 'ico ico--s')}<span>${x}</span></li>`)}</ul>
          </section>
          <section class="lid-tabelkaart" id="tabel" aria-labelledby="lid-tabel-t"><h2 class="kaart__titel" id="lid-tabel-t">${t.tabel.kop}</h2>${tabelHtml()}</section>
        </div>
      </details>
      <p class="lid-account kleur-2">${t.account} <a class="link" href="/account">${t.accountLink}</a>.</p>
    </div>`;
  }

  if (w.matchMedia) {
    const mq = w.matchMedia('(min-width: 1024px)');
    if (mq.addEventListener) mq.addEventListener('change', () => OW.na(false));
  }

  OW.lidPagina = { st, datum };
  // naar het codeveld vanaf een andere pagina (de router laat #code weg)
  OW.actie('inst-code', (arg, el, e) => {
    if (e && e.preventDefault) e.preventDefault();
    st.naarCode = true;
    OW.ga('/game/jij/lid');
  });

  OW.pagina('jij-lid', {
    // /game/jij/lidmaatschap stuurt door (slotblik S7: de naam van de pagina is een logisch adres)
    pad: ['/game/jij/lid', '/game/jij/lidmaatschap'], titel: 'Lidmaatschap',
    bouw(root, p) {
      if (location.pathname.replace(/\/$/, '') === '/game/jij/lidmaatschap') w.history.replaceState(w.history.state, '', '/game/jij/lid' + location.search + location.hash);
      st.code = { waarde: '', fout: null, rev: 0 };
      laad();
      p.vak(root, () => !!TX(), () => { if (!TX()) return ''; OW.naTekenen(() => { if (OW.kopbeeld) OW.kopbeeld.teken(root); }); return geraamte(); });
      const T = () => w.T || {};
      p.vak('lid-stand', () => [!!TX(), st.rev, T().tier, T().tier_tot], () => (TX() ? standHtml() : ''));
      p.vak('lid-kaart', () => [!!TX(), st.rev, T().tier, T().tier_tot, st.mailBezig, breed()], () => (TX() ? kaartHtml() : ''));
      p.vak('lid-code', () => [!!TX(), st.code.rev], () => (TX() ? codeHtml() : ''));
      p.vak('lid-maten', () => [!!TX(), st.rev, T().tier, T().tier_tot, breed()], () => (TX() ? matenHtml() : ''));

      // "Code verzilveren" (Profiel en instellingen) of /game/jij/lid#code: meteen naar het veld
      if (st.naarCode || location.hash === '#code') {
        st.naarCode = false;
        // na het tekenen én na de router (die zet de scroll terug en de focus op de pagina)
        OW.naTekenen(() => w.requestAnimationFrame(() => {
          const meer = root.querySelector('#meer');
          if (meer) meer.open = true;
          const kaart = root.querySelector('#code'), veld = root.querySelector('#lid-code');
          if (kaart) kaart.scrollIntoView({ block: 'center' });
          if (veld) veld.focus({ preventScroll: true });
        }));
      }
      p.actie('lid-opnieuw', () => laad());
      p.actie('lid-naar', (t, el, e) => {
        const doel = root.querySelector('#mk-' + t);
        if (!doel) return;
        if (e) e.preventDefault();
        const weinig = document.documentElement.getAttribute('data-beweging') === 'weinig' || (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
        doel.scrollIntoView({ behavior: weinig ? 'auto' : 'smooth', block: 'start' });
        doel.focus({ preventScroll: true });
      });

      p.actie('lid-proef', async () => {
        const P = TX().proef;
        const d = await OW.api.post('/api/lid/proef', {});
        if (d && d.tier) { st.data = d; st.rev++; }
        await ververs();
        OW.melding(P.gestart(datum(d && d.gestart ? d.gestart.tot : d && d.tot)), 'goed');
      });

      p.actie('lid-mail', async arg => {
        const B = TX().betalen;
        st.mailBezig = true;
        try {
          const d = await OW.api.post('/api/lid/mail', { aan: arg === 'aan' });
          if (st.data && d) { st.data = Object.assign({}, st.data, { mailLid: !!d.mailLid }); st.rev++; }
          OW.melding(d && d.mailLid ? B.mailGedaan : B.mailWeg, 'goed');
        } finally { st.mailBezig = false; }
      });

      p.actie('lid-code', async (arg, form) => {
        const C = TX().code, R = L();
        const invoer = form && form.querySelector('#lid-code');
        const code = invoer ? invoer.value.trim() : '';
        st.code.waarde = code;
        if (!code) { st.code.fout = C.leeg; st.code.rev++; OW.na(false); if (invoer) invoer.focus(); return; }
        if (st.code.fout) { st.code.fout = null; st.code.rev++; }
        let d;
        try {
          d = await OW.api.post('/api/codes', { code });
        } catch (e) {
          st.code.fout = e && e.status === 429 ? C.wacht : (e && e.fout) || C.leeg;
          st.code.rev++;
          OW.na(false);
          w.requestAnimationFrame(() => { const i = root.querySelector('#lid-code'); if (i) i.focus(); });
          return;
        }
        st.code = { waarde: '', fout: null, rev: st.code.rev + 1 };
        if (d && d.soort === 'geld' && d.geld) OW.melding(C.geld(OW.geld.tekst(d.geld.bedrag)), 'goed');
        else if (d && d.lid) {
          const lidNu = d.lidNu || {};
          OW.melding(C.lid(R.naam[R.tier(d.lid.tier)], d.lid.dagen, datum(lidNu.tot || d.lid.tot)), 'goed');
        }
        await Promise.all([laad(), ververs()]);
      });
    }
  });
})(globalThis);
