/* paginas/start.js (M1-22, ontwerp 03 §4.1 en §6, adviezen 03-ui/08, 09 en 10): de pagina Start op /game.
 *
 * Wat je nu kunt doen, met één hoofdknop: de kaart "Doe een klus" met de klus die nu het meest oplevert per energiepunt
 * (OW.klussen.beste uit paginas/straat-klussen.js). Kan er geen klus, dan zegt dezelfde kaart waarom en wanneer het weer
 * kan (energie op, alles op wacht, bajes, ziekenhuis), met één knop naar de oplossing. Daaronder: straatbeeld met groet
 * en status, "Loopt nog" (klussen op wacht), "Je geld", de rangkaart en de kaart naar de Pixelstad.
 *
 * Opbouw één keer; daarna tekent elk vak alleen als zijn sleutel verandert (kern/vak.js). Bedragen zijn tekstvakken,
 * aftellers zijn [data-tot] van kern/klok.js. Het straatbeeld en het personage zijn bitmaps (canvas), nooit levende SVG.
 * Geen verzoek naar de server: alles komt uit T en S (de opstartgegevens).
 *
 *   OW.straatbeeld.teken(canvas, {zaad})   grachtengevels in een canvas van 1200 × 330 (ook voor het klusblad en de
 *                                          kaart naar de stad); de lucht volgt het dagdeel (--lucht-1 tot 3)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.start;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, soort) => OW.geld.tekst(c, { soort: soort || 'bezit' });

  // ---------------------------------------------------------------- straatbeeld (canvas, één keer per zaad en dagdeel)
  const B = 1200, H = 330, KADE = 262;
  const STEEN = ['#6A3E33', '#5A3B33', '#4B3C38', '#3F4B55', '#7A4A36', '#33463F', '#5E4237', '#4E3A40', '#6F4C3B', '#394552'];
  const VORMEN = ['trap', 'hals', 'tuit', 'lijst', 'trap', 'hals', 'lijst', 'tuit', 'trap', 'hals', 'lijst'];

  function toeval(zaad) {
    let a = zaad >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function tekenStraat(doek, o) {
    o = o || {};
    const zaad = o.zaad == null ? 7 : o.zaad;
    const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
    const sleutel = zaad + '|' + dagdeel;
    if (doek.__straat === sleutel) return;
    doek.__straat = sleutel;
    if (doek.width !== B) doek.width = B;
    if (doek.height !== H) doek.height = H;
    const g = doek.getContext('2d');
    const rnd = toeval(zaad);
    const cs = getComputedStyle(document.documentElement);
    const kleur = (n, s) => (cs.getPropertyValue(n).trim() || s);
    const donker = dagdeel === 'avond' || dagdeel === 'nacht';

    const lucht = g.createLinearGradient(0, 0, 0, H);
    lucht.addColorStop(0, kleur('--lucht-1', '#0F1A2C'));
    lucht.addColorStop(0.55, kleur('--lucht-2', '#28304E'));
    lucht.addColorStop(1, kleur('--lucht-3', '#5B4459'));
    g.fillStyle = lucht;
    g.fillRect(0, 0, B, H);
    g.globalAlpha = 0.9;
    g.fillStyle = kleur('--maan', '#F3E7C8');
    g.beginPath(); g.arc(980, 70, 22, 0, Math.PI * 2); g.fill();
    if (donker) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 28; i++) {
        g.globalAlpha = 0.25 + rnd() * 0.5;
        g.beginPath(); g.arc(Math.round(rnd() * B), Math.round(rnd() * 120), rnd() * 1.1 + 0.4, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = 1;

    const raam = g.createLinearGradient(0, 0, 0, 24);
    raam.addColorStop(0, '#FFE3A0'); raam.addColorStop(1, '#E7A94A');
    const spiegel = [];
    let x = -20 - Math.round(rnd() * 40), n = Math.floor(rnd() * 10);
    while (x < B + 20) {
      const b = 84 + Math.round(rnd() * 46), hg = 150 + Math.round(rnd() * 80), top = KADE - hg;
      const c = STEEN[n % STEEN.length], vorm = VORMEN[n % VORMEN.length];
      const x2 = x + b, mid = x + b / 2;
      g.fillStyle = c;
      g.beginPath();
      if (vorm === 'trap') {
        const s = b / 8, st = 14;
        g.moveTo(x, KADE); g.lineTo(x, top); g.lineTo(x + s, top); g.lineTo(x + s, top - st); g.lineTo(x + 2 * s, top - st);
        g.lineTo(x + 2 * s, top - 2 * st); g.lineTo(x + 3 * s, top - 2 * st); g.lineTo(x + 3 * s, top - 3 * st);
        g.lineTo(x2 - 3 * s, top - 3 * st); g.lineTo(x2 - 3 * s, top - 2 * st); g.lineTo(x2 - 2 * s, top - 2 * st);
        g.lineTo(x2 - 2 * s, top - st); g.lineTo(x2 - s, top - st); g.lineTo(x2 - s, top); g.lineTo(x2, top); g.lineTo(x2, KADE);
      } else if (vorm === 'hals') {
        g.moveTo(x, KADE); g.lineTo(x, top);
        g.bezierCurveTo(x + b * 0.12, top, x + b * 0.3, top - 6, x + b * 0.3, top - 18);
        g.lineTo(x + b * 0.3, top - 44);
        g.bezierCurveTo(x + b * 0.3, top - 54, x2 - b * 0.3, top - 54, x2 - b * 0.3, top - 44);
        g.lineTo(x2 - b * 0.3, top - 18);
        g.bezierCurveTo(x2 - b * 0.3, top - 6, x2 - b * 0.12, top, x2, top);
        g.lineTo(x2, KADE);
      } else if (vorm === 'tuit') {
        g.moveTo(x, KADE); g.lineTo(x, top); g.lineTo(mid - 10, top - 46); g.lineTo(mid + 10, top - 46); g.lineTo(x2, top); g.lineTo(x2, KADE);
      } else {
        g.rect(x, top - 10, b, hg + 10);
      }
      g.closePath(); g.fill();
      if (vorm === 'lijst') { g.globalAlpha = 0.55; g.fillStyle = '#D8D0C0'; g.fillRect(x - 3, top - 16, b + 6, 8); g.globalAlpha = 1; }
      // licht van links, schaduw rechts
      const licht = g.createLinearGradient(x, top - 60, x2, KADE);
      licht.addColorStop(0, 'rgba(255,255,255,.14)'); licht.addColorStop(0.6, 'rgba(255,255,255,0)'); licht.addColorStop(1, 'rgba(0,0,0,.18)');
      g.fillStyle = licht; g.fillRect(x, top - 60, b, hg + 60);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x2 - 6, top, 6, hg);
      g.fillStyle = '#1A1412'; g.fillRect(mid - 2, top - (vorm === 'lijst' ? 10 : vorm === 'trap' ? 40 : 30), 4, 12);
      // ramen
      const kol = b > 110 ? 3 : 2, rijen = Math.floor((hg - 46) / 42), rb = 15, rh = 24, gat = (b - kol * rb) / (kol + 1);
      for (let r = 0; r < rijen; r++) {
        for (let k = 0; k < kol; k++) {
          const wx = Math.round(x + gat + k * (rb + gat)), wy = top + 16 + r * 42;
          const aan = rnd() < (donker ? 0.42 : 0.12);
          g.globalAlpha = 0.5; g.fillStyle = '#E9E2D2'; g.fillRect(wx - 2, wy - 2, rb + 4, rh + 4);
          g.globalAlpha = 1;
          if (aan) { g.save(); g.translate(0, wy); g.fillStyle = raam; g.fillRect(wx, 0, rb, rh); g.restore(); spiegel.push([wx, wy]); }
          else { g.fillStyle = donker ? '#17202A' : '#2B3A46'; g.fillRect(wx, wy, rb, rh); }
          g.globalAlpha = 0.45; g.fillStyle = '#E9E2D2'; g.fillRect(wx, wy + rh / 2, rb, 1); g.fillRect(wx + rb / 2, wy, 1, rh);
          g.globalAlpha = 1;
        }
      }
      // deur met trapje
      const dx = Math.round(mid - 9);
      g.fillStyle = '#244F42'; g.fillRect(dx, KADE - 30, 18, 30);
      g.globalAlpha = 0.55; g.fillStyle = '#F4C86A'; g.fillRect(dx, KADE - 30, 18, 8); g.globalAlpha = 1;
      g.fillStyle = '#2A2E31'; g.fillRect(dx - 5, KADE - 4, 28, 4);
      x = x2 + 2; n++;
    }
    // water, spiegeling van de ramen en de kade
    const water = g.createLinearGradient(0, KADE, 0, H);
    water.addColorStop(0, '#1B2A33'); water.addColorStop(1, '#0C1419');
    g.fillStyle = water; g.fillRect(0, KADE, B, H - KADE);
    g.fillStyle = '#F4C86A';
    for (const [wx, wy] of spiegel) { g.globalAlpha = 0.12 + rnd() * 0.18; g.fillRect(wx, KADE + 10 + (KADE - wy) * 0.16, 15, 4 + rnd() * 5); }
    g.globalAlpha = 1;
    g.fillStyle = '#2A3034'; g.fillRect(0, KADE, B, 7);
    g.globalAlpha = 0.6; g.fillStyle = '#5A6268'; g.fillRect(0, KADE, B, 2); g.globalAlpha = 1;
    // lantaarns en bomen
    for (const lx of [150, 520, 890]) {
      if (donker) {
        const gl = g.createRadialGradient(lx, KADE - 62, 0, lx, KADE - 62, 38);
        gl.addColorStop(0, 'rgba(255,217,138,.45)'); gl.addColorStop(1, 'rgba(255,217,138,0)');
        g.fillStyle = gl; g.fillRect(lx - 38, KADE - 100, 76, 76);
      }
      g.fillStyle = '#121A1F'; g.fillRect(lx - 1.5, KADE - 58, 3, 58);
      g.beginPath(); g.moveTo(lx - 6, KADE - 58); g.lineTo(lx + 6, KADE - 58); g.lineTo(lx + 4, KADE - 68); g.lineTo(lx - 4, KADE - 68); g.closePath(); g.fill();
      g.fillStyle = donker ? '#FFD98A' : '#8A8F86'; g.fillRect(lx - 4, KADE - 66, 8, 7);
    }
    for (const bx of [330, 720, 1080]) {
      g.fillStyle = '#1A1512'; g.fillRect(bx - 2.5, KADE - 40, 5, 40);
      const blad = (cx, cy, rx, ry, k, a) => { g.globalAlpha = a; g.fillStyle = k; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
      blad(bx, KADE - 70, 44, 40, '#1E3A2F', 1); blad(bx - 12, KADE - 82, 26, 22, '#2B5040', 0.9); blad(bx + 18, KADE - 60, 24, 20, '#16302A', 1);
      g.globalAlpha = 1;
    }
  }
  OW.straatbeeld = { teken: tekenStraat };

  // Kopbeeld: hetzelfde sfeerbeeld (grachten bij nacht, met jou erin) bovenaan schermen zonder eigen beeld, zodat elk
  // scherm in dezelfde hand begint. Een pagina zet `<header class="paginakop kopbeeld kopbeeld--<soort>">` met
  // `OW.kopbeeld.doek(zaad)` erin en roept na het tekenen `OW.kopbeeld.teken(root)` (tekent alleen wat nog leeg is).
  OW.kopbeeld = {
    doek: zaad => OW.ruw(`<canvas class="kopbeeld__doek" width="${B}" height="${H}" aria-hidden="true" data-eigen data-kopbeeld="${+zaad || 7}"></canvas>` +
      '<canvas class="kopbeeld__pop" width="1" height="1" aria-hidden="true" data-eigen data-kopbeeld-pop></canvas>'),
    teken(wortel) {
      if (!wortel) return;
      for (const c of wortel.querySelectorAll('canvas[data-kopbeeld]')) tekenStraat(c, { zaad: +c.getAttribute('data-kopbeeld') });
      // personage en leeftijdstrap (die volgt de rang): bij een promotie naar een nieuwe trap opnieuw tekenen
      const char = w.S && w.S.profiel && w.S.profiel.char ? JSON.stringify(w.S.profiel.char) + '|t' + (OW.leeftijd ? OW.leeftijd.trapNu() : '') : '';
      for (const c of wortel.querySelectorAll('canvas[data-kopbeeld-pop]')) {
        if (!char || c.__char === char || !OW.schil || !OW.schil.tekenPersoon) continue;
        c.__char = char;
        try { const r = OW.schil.tekenPersoon(c, { beeld: 'heel', maat: 260 }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* zonder pop blijft het beeld staan */ }
      }
    }
  };

  // ---------------------------------------------------------------- toestand (alleen lezen uit T, S en de klusregels)
  const tegoed = () => (w.T && w.T.tegoed) || {};
  const bron = () => (w.T && w.T.bron) || {};
  const R = () => OW.regels;

  function rangStand() {
    const xp = +tegoed().xp || 0;
    const st = R().rangen.stand(xp);
    const d = OW.doel.rangDoel(xp);
    return { xp, rang: st.rang, naam: st.naam, stap: st.stap, voortgang: d.voortgang, rest: d.rest, tekst: d.tekst };
  }

  function chipDag() {
    const t = TX(), nu = OW.nu();
    const d = OW.tijd.delen(nu);
    const dag = t.weekdagen[(d.wd || 1) - 1];
    const deel = t.dagdelen[OW.dagdeel(nu)] || '';
    const s = dag + deel;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ---------------------------------------------------------------- de kaart "nu": één hoofdknop
  function nuStaat() {
    const K = OW.klussen;
    const i = K.info();
    if (i.cel) return { soort: 'cel', tot: i.cel };
    if (i.zh) return { soort: 'zh', tot: i.zh };
    const eerste = K.isEerste(i);
    const beste = (eerste && K.eersteKlus && K.eersteKlus(i)) || K.beste(i);
    if (beste) return { soort: 'klus', d: beste, eerste };
    const w8 = K.waarom(i);
    return w8;                                  // {soort: 'op', tot} | {soort: 'wacht', tot} | {soort: 'geld'}
  }
  function nuSleutel() {
    const s = nuStaat();
    if (s.soort === 'klus') return ['klus', s.d.k.id, s.d.kans, s.eerste, OW.klussen.metSpel(s.d.k), OW.klussen.lokaal.mg, OW.klussen.buit ? OW.klussen.buit(s.d.k) : ''];
    return [s.soort, s.tot || 0, intussen().map(x => x.id).join(',')];
  }

  // wachten moet iets te doen geven: wat kan intussen (alleen wat op jouw rang echt kan)
  function intussen() {
    const t = TX().intussen, uit = [];
    uit.push({ id: 'rust', ico: 'koffie', titel: t.rustTitel, sub: t.rustSub, naar: '/game/jij/trainen' });
    const c = w.S && w.S.profiel && w.S.profiel.char;
    if (c && !c.achtergrond && OW.router && OW.router.paginas && OW.router.paginas.has('achtergrond')) {
      uit.push({ id: 'achtergrond', ico: 'boek', titel: t.achtergrondTitel, sub: t.achtergrondSub, naar: '/game/jij/achtergrond' });
    }
    uit.push({ id: 'winkel', ico: 'jas', titel: t.winkelTitel, sub: t.winkelSub, naar: '/game/jij/uitrusting?tab=winkels' });
    return uit.slice(0, 3);
  }
  function intussenHtml() {
    const l = intussen();
    return h`<div class="intussen"><h3 class="intussen__kop">${TX().intussen.kop}</h3>
      <ul class="lijst" role="list">${l.map(x => h`<li data-k="${x.id}"><a class="rij" href="${x.naar}" data-nav>
        <span class="rij__icoon">${ico(x.ico)}</span>
        <span class="rij__tekst"><span class="rij__titel">${x.titel}</span><span class="rij__sub">${x.sub}</span></span>${ico('pijl-r', 'ico kleur-2')}</a></li>`)}</ul></div>`;
  }

  function nuHtml() {
    const t = TX().nu, s = nuStaat();
    const kop = (icoon, kleur, titel, sub) => h`<div class="nu-doen__kop"><span class="rij__icoon rij__icoon--${kleur}">${ico(icoon, 'ico ico--l')}</span>
      <div class="krimp"><h2 class="kaart__titel" id="nu-t">${titel}</h2>${sub ? h`<p class="kaart__sub">${sub}</p>` : ''}</div></div>`;
    if (s.soort === 'klus') {
      const k = s.d.k;
      // de eerste klus: meteen het spel in (het spel wordt op deze pagina al geladen)
      const meteen = s.eerste && !!k.spel;
      return h`${kop('masker', 'messing', s.eerste ? t.eersteTitel : t.klusTitel, s.eerste ? t.eersteSub(OW.teksten.eersteDag ? OW.teksten.eersteDag.mo.naam : 'Mo') : t.klusSub)}
        <div class="klus-mini">
          <span class="rij__icoon">${ico(OW.klussen.icoon(k))}</span>
          <div class="klus-mini__tekst"><b>${k.naam}</b>
            <div class="feiten"><span class="${OW.klussen.kansKlasse(s.d.kans)}">${ico('kans')}${t.kans(s.d.kans)}</span><span>${ico('zak')}${OW.klussen.buit ? OW.klussen.buit(k) : t.bereik(geld(k.lo, 'gewoon'), geld(k.hi, 'gewoon'))}</span><span>${ico('energie')}${k.en}<span class="vh"> energie</span></span></div>
          </div>
        </div>
        <div class="knoppen knoppen--vol"><button type="button" class="knop knop--hoofd knop--groot" data-actie="start-klus" data-arg="${k.id}"${meteen ? OW.ruw(' data-meteen') : ''}>${meteen ? t.knopEerste : t.knopKlus}</button>${s.eerste ? '' : h`<a class="knop knop--groot" href="/game/straat/klussen" data-nav>${t.knopAlle}</a>`}</div>`;
    }
    if (s.soort === 'cel') {
      return h`${kop('tralies', 'gezocht', t.celTitel, h`${t.celZin} ${OW.tot(s.tot)}`)}
        <div class="knoppen knoppen--vol"><a class="knop knop--hoofd knop--groot" href="/game/bajes" data-nav>${t.knopBajes}</a></div>`;
    }
    if (s.soort === 'zh') {
      return h`${kop('hart', 'gezocht', t.zhTitel, h`${t.zhZin} ${OW.tot(s.tot)}`)}
        <div class="knoppen knoppen--vol"><a class="knop knop--hoofd knop--groot" href="/game/jij/trainen" data-nav>${t.knopTrainen}</a></div>`;
    }
    if (s.soort === 'op') {
      return h`${kop('energie', 'energie', t.opTitel, h`${t.opZin} ${OW.tot(s.tot)}. ${t.opSub}`)}
        ${intussenHtml()}
        <div class="knoppen knoppen--vol"><a class="knop knop--hoofd knop--groot" href="/game/jij/trainen" data-nav>${t.knopBijkomen}</a><a class="knop knop--groot" href="/game/straat/klussen" data-nav>${t.knopAlle}</a></div>`;
    }
    if (s.soort === 'wacht') {
      return h`${kop('klok', 'messing', t.wachtTitel, h`${t.wachtZin} ${OW.tot(s.tot)}`)}
        ${intussenHtml()}
        <div class="knoppen knoppen--vol"><a class="knop knop--hoofd knop--groot" href="/game/straat/klussen" data-nav>${t.knopAlle}</a></div>`;
    }
    return h`${kop('zak', 'zwart', t.geldTitel, t.geldZin)}
      <div class="knoppen knoppen--vol"><a class="knop knop--hoofd knop--groot" href="/game/straat/klussen" data-nav>${t.knopAlle}</a></div>`;
  }

  // ---------------------------------------------------------------- straatbeeld: groet, status, chips
  function statusTekst() {
    const t = TX().status, i = OW.klussen.info();
    if (i.cel) return t.cel;
    // de politie wacht nog op je keuze na een mislukte klus: dan ben je niet "vrij"
    if (OW.klussen.lokaal && OW.klussen.lokaal.open && OW.klussen.lokaal.open.soort === 'vlucht' && OW.teksten.klussen) return OW.teksten.klussen.vlucht.open;
    if (i.zh) return t.ziekenhuis;
    const sterren = bron().sterren || 0;
    const eerste = sterren >= 3 ? t.heet : sterren > 0 ? t.gezocht : t.rustig;
    // reken met de klus die we aanraden (die doet de speler echt), niet met de goedkoopste van rang 0
    const raad = (OW.klussen.isEerste(i) && OW.klussen.eersteKlus && OW.klussen.eersteKlus(i)) || OW.klussen.beste(i);
    const kost = raad ? raad.k.en : OW.klussen.goedkoopsteEnergie(i);
    const n = kost ? Math.floor(i.energie.e / kost) : 0;
    return eerste + ' ' + t.energie(n > 10 ? Math.floor(n / 5) * 5 : n);
  }

  // ---------------------------------------------------------------- "Loopt nog": klussen op wacht
  function lopend() {
    const i = OW.klussen.info();
    const uit = [];
    for (const [sl, tot] of Object.entries(i.wacht)) {
      if (!/^klus:/.test(sl) || !(tot > i.nu)) continue;
      const k = R().misdaden.klus(sl.slice(5));
      if (k) uit.push({ k, tot });
    }
    uit.sort((a, b) => a.tot - b.tot);
    return uit.slice(0, 4);
  }
  function looptHtml() {
    const t = TX().loopt, l = lopend();
    const rang = rangStand().rang;
    if (!l.length) {
      if (rang < 1) return '';
      return h`<div class="sectie__kop"><h2 id="lp-t">${t.titel}</h2></div>
        <div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('halter')}</span><h3>${t.leegTitel}</h3><p>${t.leegZin}</p>
        <a class="knop" href="/game/jij/trainen" data-nav>${t.leegKnop}</a></div>`;
    }
    return h`<div class="sectie__kop"><h2 id="lp-t">${t.titel}</h2></div>
      <ul class="lijst" role="list">${l.map(x => h`<li data-k="${x.k.id}"><a class="rij" href="/game/straat/klussen" data-nav>
        <span class="rij__icoon">${ico(OW.klussen.icoon(x.k))}</span>
        <span class="rij__tekst"><span class="rij__titel">${x.k.naam}</span><span class="rij__sub">${t.wachtSub}</span></span>
        <span class="rij__meta"><span class="teller">${ico('klok')}${OW.tot(x.tot)}</span></span></a></li>`)}</ul>`;
  }

  // ---------------------------------------------------------------- rangkaart
  // zolang de Pixelstad dicht is (besluit 12 dec, LID.STAD_OPENT), belooft de rangkaart hem niet
  const stadOpen = () => { const L = R().lid; return !!(L && L.STAD_OPENT && OW.nu() >= L.STAD_OPENT); };
  function nieuwNu(tekst) {
    if (!tekst || stadOpen()) return tekst || '';
    return String(tekst).split(', ').filter(x => !/pixelstad/i.test(x)).join(', ');
  }
  OW.rangNieuw = nieuwNu;                                 // ook voor het moment van een nieuwe rang (ui/schil.js)
  function rangHtml() {
    const t = TX().rang, r = rangStand();
    const RG = R().rangen.RANGEN;
    const volgende = RG[r.rang + 1];
    const nieuw = volgende && nieuwNu(volgende.nieuw);
    const sub = volgende ? (nieuw ? t.nieuw(volgende.naam, nieuw) : '') : t.top;
    const R0 = R().rangen;
    const van = r.rang + 1 < RG.length || r.stap < R0.STAPPEN ? R0.stapBegin(r.rang, r.stap) : 0;
    const tot = R0.stand(r.xp).volgendeXp;
    const pct = Math.round(Math.max(0, Math.min(1, (r.xp - van) / Math.max(1, tot - van))) * 100);
    const punten = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--messing">${ico('ster')}</span>
        <div class="krimp"><h2 class="kaart__titel" id="rg-t">${t.titel(r.naam, r.stap, R0.STAPPEN)}</h2>${sub ? h`<p class="kaart__sub">${sub}</p>` : ''}</div></div>
      <div class="meter__rij"><span>${t.meter(punten(r.xp - van), punten(tot - van))}</span><b>${pct}%</b></div>
      <div class="meter meter--messing" aria-hidden="true"><i style="--w:${(pct / 100).toFixed(2)}"></i></div>`;
  }

  function stadDatum() {
    const L = R().lid, d = L && L.STAD_OPENT ? OW.tijd.delen(L.STAD_OPENT) : null;
    return d ? `${d.d} ${TX().maanden[d.m - 1]}` : '';
  }

  // testfase (OW_TESTFASE=aan, server/config.js): een bescheiden chip naast dag en rang
  const testChip = () => (OW.opstart && OW.opstart.testfase ? h`<span class="chip chip--messing" data-testfase>Testversie</span>` : '');

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    const t = TX(), g = t.geld, s = t.stad;
    const lid = w.T && w.T.tier;
    return h`<div class="start">
      <section class="straatbeeld" aria-labelledby="st-groet">
        <canvas class="straatbeeld__beeld" width="1200" height="330" aria-hidden="true" data-eigen></canvas>
        <canvas class="straatbeeld__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
        <span data-vak="start-beeld" hidden></span>
        <div class="straatbeeld__tekst">
          <h1 id="st-groet" tabindex="-1" data-vak="start-groet"></h1>
          <p data-vak="start-status"></p>
          <div class="straatbeeld__chips" data-vak="start-chips"></div>
        </div>
      </section>
      <div class="start-raster">
        <div class="kolom">
          <section class="kaart kaart--ruim nu-doen" aria-labelledby="nu-t" data-vak="start-nu"></section>
          <section class="start-loopt" aria-labelledby="lp-t" data-vak="start-loopt"></section>
        </div>
        <div class="kolom">
          <section class="kaart kaart--ruim" aria-labelledby="vm-t">
            <div class="sectie__kop"><h2 id="vm-t" class="kaart__titel">${g.titel}</h2><a class="link" href="/game/geld/bank" data-nav>${g.naarBank}</a></div>
            <div class="vermogen">
              <div class="stat vermogen__totaal"><span class="stat__label">${g.totaal}</span><span class="stat__getal stat__getal--groot getal" data-vak="start-totaal"></span></div>
              <div class="stat"><span class="stat__label">${g.contant}</span><span class="stat__getal getal kleur-zwart" data-vak="start-zwart"></span></div>
              <div class="stat"><span class="stat__label">${g.kluis}</span><span class="stat__getal getal kleur-zwart" data-vak="start-kluis"></span></div>
              <div class="stat"><span class="stat__label">${g.bank}</span><span class="stat__getal getal" data-vak="start-bank"></span></div>
              <div class="stat" data-vak="start-gespaard-vak"></div>
            </div>
          </section>
          <section class="kaart kaart--ruim" aria-labelledby="rg-t" data-vak="start-rang"></section>
          <a class="kaart kaart--klik stad-kaart" href="/game/stad" data-nav>
            <span class="stad-kaart__beeld"><canvas width="1200" height="330" aria-hidden="true" data-eigen></canvas></span>
            <span class="stad-kaart__tekst"><span class="cluster"><b class="kaart__titel">${stadOpen() ? s.titel : s.titelDicht}</b>${!stadOpen() ? h`<span class="chip chip--slot duw">${s.chipDicht}</span>` : lid ? '' : h`<span class="chip chip--vip duw">${s.chip}<span class="vh">${s.chipVh}</span></span>`}</span>
              <span class="kaart__sub">${stadOpen() ? s.zin : s.dicht(stadDatum())}</span></span>
          </a>
        </div>
      </div>
    </div>`;
  }

  OW.pagina('start', {
    pad: ['/game'], titel: 'Start',
    bouw(root, p) {
      OW.morph(root, geraamte().html);
      if (OW.doelen) OW.doelen.blok(p, root.querySelector('.start-raster .kolom'));   // dagdoelen op Start (ui/doelen.js)
      const naam = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';

      p.tekst('start-groet', () => TX().groet(OW.groet ? OW.groet() : 'Hallo', naam()));
      p.tekst('start-status', statusTekst);
      p.vak('start-chips', () => [chipDag(), rangStand().rang, rangStand().stap],
        () => { const r = rangStand(); return h`<span class="chip">${ico('klok')}${chipDag()}</span><span class="chip">${ico('ster')}${TX().rangChip(r.naam, r.stap)}</span>${testChip()}`; });
      p.vak('start-nu', nuSleutel, nuHtml);
      p.vak('start-loopt', () => { const l = lopend(); return [rangStand().rang >= 1, l.map(x => x.k.id + ':' + x.tot).join(',')]; }, looptHtml);
      p.vak('start-rang', () => { const r = rangStand(); return [r.rang, r.stap, r.xp]; }, rangHtml);
      const t = tegoed;
      // vanaf € 1 mln verkort ("€ 5,37 mld"), met het volle bedrag in de title en voor de schermlezer: zo past elk bedrag
      // tot € 999.999.999.999 in zijn vak, ook op 1024 px in twee kolommen
      const bedrag = (naam, f) => p.vak(naam, f, () => OW.ruw(OW.geld.html(f(), { soort: 'bezit', ruimte: 'krap' })));
      // "Alles bij elkaar" is ook je spaarrekening, deposito's en beleggingen (T.wit), zodat het klopt met de bank (hertest punt 8)
      const gespaard = () => { const x = w.T && w.T.wit; return x ? (+x.spaar || 0) + (+x.deposito || 0) + (+x.beleggen || 0) : 0; };
      bedrag('start-totaal', () => (+t().zwart || 0) + (+t().kluis || 0) + (+t().bank || 0) + gespaard());
      p.vak('start-gespaard-vak', () => [gespaard()], () => (gespaard() > 0
        ? h`<span class="stat__label">${TX().geld.gespaard}</span><span class="stat__getal getal">${OW.ruw(OW.geld.html(gespaard(), { soort: 'bezit', ruimte: 'krap' }))}</span>` : ''));
      bedrag('start-zwart', () => +t().zwart || 0);
      bedrag('start-kluis', () => +t().kluis || 0);
      bedrag('start-bank', () => +t().bank || 0);

      // beelden: één keer tekenen, opnieuw alleen als het dagdeel verandert. Pas na het eerste beeld van de pagina: de kleuren
      // van de lucht komen uit getComputedStyle, en dat midden in het opbouwen dwingt een volledige stijlberekening af
      // (bij een koude start op een trage telefoon ±150 ms vóór je iets ziet). Tot dan staat de donkere achtergrond er.
      const straat = root.querySelector('.straatbeeld__beeld');
      const stad = root.querySelector('.stad-kaart__beeld canvas');
      const naBeeld = fn => w.requestAnimationFrame(() => setTimeout(fn, 0));
      const pop = root.querySelector('.straatbeeld__pop');
      const trapNu = () => (OW.leeftijd ? OW.leeftijd.trapNu() : 0);
      p.vak('start-beeld', () => (document.documentElement.getAttribute('data-dagdeel') || '') + '|' + trapNu(), () => {
        naBeeld(() => {
          if (straat.isConnected) tekenStraat(straat, { zaad: 7 });
          if (stad.isConnected) tekenStraat(stad, { zaad: 31 });
        });
        // je man: meteen, en opnieuw als je rang hem een trap ouder maakt (besluit eigenaar 18 december)
        if (pop.__trap !== trapNu() && OW.schil && OW.schil.tekenPersoon) { pop.__trap = trapNu(); OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 300 }); }
        return '';
      });

      p.actie('start-klus', (id, el) => {
        OW.klussen.kies(id, { meteen: !!(el && el.hasAttribute('data-meteen')) });
        OW.ga('/game/straat/klussen');
      });
      // een nieuwe speler: het spel van de eerste klus alvast laden, zodat het na de tik meteen begint
      if (OW.klussen.isEerste(OW.klussen.info()) && OW.klussen.laadMg) OW.klussen.laadMg();
      if (OW.klussen.haalServer) OW.klussen.haalServer();   // kans en buit zoals de server ze rekent, gelijk aan Klussen
    }
  });
})(globalThis);
