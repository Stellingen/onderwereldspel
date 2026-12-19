/* paginas/start.js (M1-22, eenvoudronde 19 december, oud-tegen-nieuw.md "Het eerste scherm"): de pagina Start op /game.
 *
 * Een statusscherm, van boven naar onder en niets meer:
 *   1. één kleine regel groet (met de chip Testversie in de testfase);
 *   2. het rangblok: je buste, je rang in grote letters, een XP-balk naar de volgende rang (zonder stappen), in één regel
 *      wat die rang je geeft (nieuwe klussen, hoogste buit, wat opengaat, uit gedeeld/regels/) en de chip "Doelen 1/3";
 *      vanaf Sjacheraar daaronder je totale vermogen groot;
 *   3. Klus nu: de beste klus die nu kan, of waarom er nu niets kan en wanneer wel;
 *   4. Klaar voor je: hooguit drie regels die nu iets opleveren, elk één tik naar de plek (staat er niets, dan geen blok).
 * De Pixelstad staat als tegel in Jij (E6) en op de computer in de zijbalk, niet meer op Start.
 *
 * Opbouw één keer; daarna tekent elk vak alleen als zijn sleutel verandert (kern/vak.js). De buste is een bitmap (canvas).
 * Alleen voor Klaar voor je één verzoek per bezoek: /api/training (vanaf de rang van training) en /api/bezit (vanaf de
 * rang van de eerste zaak), hooguit eens per halve minuut.
 *
 *   OW.straatbeeld.teken(canvas, {zaad})   grachtengevels in een canvas van 1200 × 330 (voor het klusblad en de kopbeelden
 *                                          van andere pagina's; Start zelf toont het niet meer)
 *   OW.kopbeeld                            het sfeerbeeld boven schermen zonder eigen beeld
 *   OW.rangNieuw(tekst)                    wat een rang geeft, zonder de Pixelstad zolang die dicht is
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

  // ---------------------------------------------------------------- toestand (alleen lezen uit T, S en de regels)
  const tegoed = () => (w.T && w.T.tegoed) || {};
  const R = () => OW.regels;
  const rangNu = () => R().rangen.stand(+tegoed().xp || 0).rang;
  const punten = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // zolang de Pixelstad dicht is (besluit 12 dec, LID.STAD_OPENT), belooft de rang hem niet
  const stadOpen = () => { const L = R().lid; return !!(L && L.STAD_OPENT && OW.nu() >= L.STAD_OPENT); };
  function nieuwNu(tekst) {
    if (!tekst || stadOpen()) return tekst || '';
    return String(tekst).split(', ').filter(x => !/pixelstad/i.test(x)).join(', ');
  }
  OW.rangNieuw = nieuwNu;                                 // ook voor het moment van een nieuwe rang (ui/schil.js)

  // ---------------------------------------------------------------- 2. het rangblok
  // De balk loopt van het begin van je rang naar de volgende rang, zonder stappen. Peetvader: naar de volgende stap of ster.
  function rangStand() {
    const xp = +tegoed().xp || 0;
    const RG = R().rangen, st = RG.stand(xp), d = OW.doel.rangDoel(xp);
    const volgende = RG.RANGEN[st.rang + 1] || null;
    return { xp, rang: st.rang, naam: RG.RANGEN[st.rang].naam, volgende, voortgang: d.voortgang, rest: d.rest, sterren: st.sterren || 0 };
  }
  // wat de volgende rang geeft: nieuwe klussen met hun hoogste buit, en wat er opengaat (gedeeld/regels/rangen.js)
  function rangGeeft(r) {
    const t = TX().rang;
    if (!r.volgende) return t.top;
    const nieuw = R().misdaden.vanRang(r.volgende.nr);
    // hetzelfde getal als "hoogste buit" op hun kaart en in het rangmoment (ui/rang-op.js): goed gespeeld, eerste stap.
    // Altijd de gewone buit, niet die van de zachte start: die is voorbij als je de volgende rang haalt, en zo springt het
    // getal niet na je eerste klus (speeltest eenvoud punt 4)
    // Van de server als die er is (hoogsteGewoon: met je kleding, zonder de zachte start), anders uit de regels
    // (speeltest eenvoud punt 24: dit getal wordt nooit overschreden)
    const K = R().kans, L = OW.klussen && OW.klussen.lokaal;
    const hoog = k => {
      const sv = L && L.srv && L.srv[k.id];
      if (sv && sv.hoogsteGewoon > 0) return sv.hoogsteGewoon;
      const LD = OW.regels.lid, lijn = LD ? LD.lijn[LD.tier(+((w.T && w.T.tier) || 0))] : 1;   // geld per klus × de lijn
      try { return Math.max(K.buit({ klus: k, rang: r.volgende.nr, stap: 1, s: 1, lijn }, 1 - 1e-9), K.buit({ klus: k, rang: r.volgende.nr, stap: 1, overslaan: true, lijn }, 1 - 1e-9)); } catch (e) { return k.hi; }
    };
    const hi = nieuw.reduce((m, k) => Math.max(m, hoog(k)), 0);
    const open = nieuwNu(r.volgende.nieuw);
    return t.geeft(nieuw.length, hi ? geld(hi, 'gewoon') : '', open);
  }
  function rangHtml() {
    const t = TX().rang, r = rangStand();
    const pct = Math.round(r.voortgang * 100);
    return h`<h1 class="rangblok__rang" id="st-rang" tabindex="-1" style="--letters:${r.naam.length}">${r.naam}</h1>
      <div class="rangblok__balk" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"
        aria-label="${r.volgende ? t.naarVh(r.volgende.naam) : t.topVh}"><i style="--w:${r.voortgang.toFixed(3)}"></i></div>
      <p class="rangblok__nog">${r.volgende ? t.nog(punten(r.rest), r.volgende.naam) : t.nogTop(punten(r.rest))}</p>
      <p class="rangblok__geeft">${rangGeeft(r)}</p>`;
  }

  // de buste: dezelfde tekenaar als de bovenbalk (ui/schil.js), groter; opnieuw als je rang hem een trap ouder maakt
  function tekenBuste(doek) {
    if (!doek || !OW.schil || !OW.schil.tekenPersoon) return;
    const r = OW.schil.tekenPersoon(doek, { beeld: OW.manPortret ? OW.manPortret() : 'buste', maat: 96 });
    if (r && r.catch) r.catch(() => {});
  }

  // de doelen als chip: "Doelen 1/3" (gehaald van vandaag), pas na de eerste vijf klussen (oud-tegen-nieuw.md)
  function doelenStand() {
    const i = OW.klussen.info();
    if (i.klusNr != null && i.klusNr <= 5) return null;
    return OW.doelen && OW.doelen.stand ? OW.doelen.stand() : null;
  }
  function doelenHtml() {
    const s = doelenStand();
    if (!s) return '';
    return h`${ico(s.ophalen ? 'munt' : 'doel', 'ico ico--s')}${TX().doelen.chip(s.af, s.n)}${s.ophalen ? h`<span class="vh">${TX().doelen.ophalenVh}</span>` : ''}`;
  }

  // vanaf Sjacheraar: je totale vermogen groot (contant, kluis, bank, gespaard en belegd). Dezelfde telling als HUD en Bank
  // (OW.geld.telling, hertest 8; E7)
  const VERMOGEN_VANAF = 3;
  function vermogen() { return OW.geld.telling(w.T).totaal; }

  // ---------------------------------------------------------------- 3. Klus nu
  // De kaart met Speel en Snel van de klusloop (OW.klusKaart, paginas/straat-klussen.js): hij speelt de klus hier, met de
  // uitslag als banner op de kaart. Na een klus blijft dezelfde kaart even staan (de banner), daarna de volgende beste.
  let kk = null;                              // OW.klusKaart.koppel(p) van deze pagina
  const PLAK_MS = 6000;
  const plakt = { id: null, sinds: 0 };
  function besteKlus(i) {
    const K = OW.klussen;
    const eerste = K.isEerste(i);
    const d = (eerste && K.eersteKlus && K.eersteKlus(i)) || K.beste(i);
    if (plakt.id && (!d || d.k.id !== plakt.id)) {
      const k = R().misdaden.klus(plakt.id), dd = k && K.doel(k, i);
      if (dd && w.MG && w.MG.bezig) return { d: dd, eerste: false };          // het spel van deze klus loopt nog
      if (dd && dd.reden && dd.reden.code === 'wacht') {
        if (!plakt.sinds) { plakt.sinds = OW.nu(); OW.wekker(plakt.sinds + PLAK_MS); }
        if (OW.nu() - plakt.sinds < PLAK_MS) return { d: dd, eerste: false };
      }
    }
    plakt.sinds = 0;
    plakt.id = d ? d.k.id : null;
    return d ? { d, eerste } : null;
  }
  function nuStaat() {
    const K = OW.klussen;
    const i = K.info();
    if (i.cel) return { soort: 'cel', tot: i.cel };
    if (i.zh) return { soort: 'zh', tot: i.zh };
    const b = besteKlus(i);
    if (b) return { soort: 'klus', d: b.d, eerste: b.eerste };
    return K.waarom(i);                         // {soort: 'op', tot} | {soort: 'wacht', tot} | {soort: 'geld'}
  }
  function nuSleutel() {
    const s = nuStaat();
    if (s.soort === 'klus') {
      if (kk) return ['kaart', s.d.k.id];      // de kaart werkt zichzelf bij
      const K = OW.klussen;
      return ['klus', s.d.k.id, s.d.kans, s.eerste, K.metSpel(s.d.k), K.lokaal.mg, K.buit ? K.buit(s.d.k) : ''];
    }
    return [s.soort, s.tot || 0];
  }

  function nuHtml() {
    const t = TX().nu, s = nuStaat();
    const kop = h`<h2 class="start-kop" id="nu-t">${t.kop}</h2>`;
    if (s.soort === 'klus') {
      const k = s.d.k;
      if (kk) return h`${kop}${kk.plek(k.id)}`;
      // zonder de kaart van de klusloop: de klus met zijn drie getallen en één knop naar Misdaden (de eerste klus begint
      // daar meteen met het spel)
      const meteen = s.eerste && !!k.spel;
      return h`${kop}<div class="klusnu">
        <div class="klusnu__wat"><span class="rij__icoon">${ico(OW.klussen.icoon(k))}</span>
          <div class="krimp"><b class="klusnu__naam">${k.naam}</b>
            <div class="feiten"><span class="${OW.klussen.kansKlasse(s.d.kans)}">${ico('kans')}${t.kans(s.d.kans)}</span><span>${ico('zak')}${OW.klussen.buit ? OW.klussen.buit(k) : t.bereik(geld(k.lo, 'gewoon'), geld(k.hi, 'gewoon'))}</span><span>${ico('energie')}${k.en}<span class="vh"> energie</span></span></div></div></div>
        <button type="button" class="knop knop--hoofd knop--groot klusnu__knop" data-actie="start-klus" data-arg="${k.id}"${meteen ? OW.ruw(' data-meteen') : ''}>${meteen ? t.knopEerste : t.knopKlus}</button>
      </div>`;
    }
    const regel = (icoon, kleur, titel, zin, knop) => h`${kop}<div class="klusnu klusnu--niet">
      <div class="klusnu__wat"><span class="rij__icoon rij__icoon--${kleur}">${ico(icoon)}</span>
        <div class="krimp"><b class="klusnu__naam">${titel}</b><p class="klusnu__zin">${zin}</p></div></div>${knop}</div>`;
    const knop = (naar, tekst) => h`<a class="knop knop--hoofd knop--groot klusnu__knop" href="${naar}" data-nav>${tekst}</a>`;
    if (s.soort === 'cel') return regel('tralies', 'gezocht', t.celTitel, h`${t.celZin} ${OW.tot(s.tot)}`, knop('/game/bajes', t.knopBajes));
    if (s.soort === 'zh') return regel('hart', 'gezocht', t.zhTitel, h`${t.zhZin} ${OW.tot(s.tot)}`, knop('/game/jij/trainen', t.knopTrainen));
    if (s.soort === 'op') return regel('energie', 'energie', t.opTitel, h`${t.opZin} ${OW.tot(s.tot)}.`, knop('/game/jij/trainen', t.knopBijkomen));
    if (s.soort === 'wacht') return regel('klok', 'messing', t.wachtTitel, h`${t.wachtZin} ${OW.tot(s.tot)}`, knop(PAD_KLUSSEN, t.knopAlle));
    return regel('zak', 'zwart', t.geldTitel, t.geldZin, knop(PAD_KLUSSEN, t.knopAlle));
  }
  const PAD_KLUSSEN = '/game/straat/klussen';

  // ---------------------------------------------------------------- 4. Klaar voor je
  // Wat nu iets oplevert, met één tik naar de plek: Mo's opdracht (als die nu kan en niet al Klus nu is), een training die
  // klaar is of een vrije trainingsplek, een kas die vol is; bij lege energie of alles op wacht ook bijkomen en kleding.
  const klaarData = { training: null, bezit: null, t: 0, versie: 0 };
  function haalKlaar() {
    const rang = rangNu();
    const V = R().vaardigheid;
    const trainVanaf = V && V.TRAINING ? V.TRAINING.VANAF_RANG : 1;
    if (OW.nu() - klaarData.t < 30000) return;
    klaarData.t = OW.nu();
    const neem = (k, a) => { klaarData[k] = a || null; klaarData.versie++; OW.na(false); };
    if (rang >= trainVanaf) OW.api.get('/api/training').then(a => neem('training', a), () => null);
    if (rang >= ZAAK_VANAF) OW.api.get('/api/bezit').then(a => neem('bezit', a && a.zaken ? { zaken: a.zaken } : null), () => null);
  }
  const ZAAK_VANAF = 2;                       // de eerste rij zaken (gedeeld/data/zaken.js: rij 1 op Loopjongen)

  function klaarLijst() {
    const t = TX().klaar, uit = [], nu = OW.nu();
    // Mo's opdracht: alleen als die nu kan (OW.doel.strook van de schil geeft hem dan) en niet al de klus hierboven is
    const S = w.S, T = w.T;
    const d = OW.doel && OW.doel.strook ? OW.doel.strook(S, T, nu) : null;
    if (d && /^mo-/.test(d.id) && d.naar !== PAD_KLUSSEN && d.naar !== '/game') uit.push({ id: 'mo', ico: 'envelop', titel: d.tekst, sub: t.mo, naar: d.naar });
    // training: klaar, of een plek vrij
    const tr = klaarData.training;
    if (tr && Array.isArray(tr.plekken)) {
      const klaar = (tr.afgerond && tr.afgerond.length) || tr.plekken.some(p => p.bezig && p.bezig.klaar <= nu);
      const vrij = tr.plekken.some(p => p.open && !p.bezig && !(p.wachtrij && p.wachtrij.length));
      for (const p of tr.plekken) if (p.bezig && p.bezig.klaar > nu) OW.wekker(p.bezig.klaar);
      if (klaar) uit.push({ id: 'training', ico: 'halter', titel: t.trainKlaar, sub: t.trainKlaarSub, naar: '/game/jij/trainen' });
      else if (vrij) uit.push({ id: 'training', ico: 'halter', titel: t.trainVrij, sub: t.trainVrijSub, naar: '/game/jij/trainen' });
    }
    // een zaak met een volle kas
    const zk = klaarData.bezit && klaarData.bezit.zaken;
    const vol = zk && Array.isArray(zk.lijst) ? zk.lijst.filter(z => z.van && z.kasVol) : [];
    if (vol.length) uit.push({ id: 'kas', ico: 'kluis', titel: vol.length === 1 ? t.kasVol(vol[0].naam) : t.kassenVol(vol.length), sub: t.kasSub, naar: '/game/geld/bezit' });
    // geen energie of alles op wacht: wat je intussen kunt doen
    const s = nuStaat();
    if (s.soort === 'op' || s.soort === 'wacht') {
      if (!uit.some(x => x.id === 'training')) uit.push({ id: 'rust', ico: 'koffie', titel: t.rust, sub: t.rustSub, naar: '/game/jij/trainen' });
      const c = S && S.profiel && S.profiel.char;
      if (c && !c.achtergrond && OW.router && OW.router.paginas && OW.router.paginas.has('achtergrond')) uit.push({ id: 'achtergrond', ico: 'boek', titel: t.achtergrond, sub: t.achtergrondSub, naar: '/game/jij/achtergrond' });
      uit.push({ id: 'winkel', ico: 'jas', titel: t.winkel, sub: t.winkelSub, naar: '/game/jij/uitrusting?tab=winkels' });
    }
    const gezien = new Set();
    return uit.filter(x => !gezien.has(x.id) && gezien.add(x.id)).slice(0, 3);
  }
  function klaarHtml() {
    const l = klaarLijst();
    if (!l.length) return '';
    return h`<h2 class="start-kop" id="kv-t">${TX().klaar.kop}</h2>
      <ul class="lijst klaar" role="list">${l.map(x => h`<li data-k="${x.id}"><a class="rij" href="${x.naar}" data-nav>
        <span class="rij__icoon">${ico(x.ico)}</span>
        <span class="rij__tekst"><span class="rij__titel">${x.titel}</span><span class="rij__sub">${x.sub}</span></span>${ico('pijl-r', 'ico kleur-2')}</a></li>`)}</ul>`;
  }

  // testfase (OW_TESTFASE=aan, server/config.js): een bescheiden chip naast de groet
  const testChip = () => (OW.opstart && OW.opstart.testfase ? h`<span class="chip chip--messing" data-testfase>Testversie</span>` : '');

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    return h`<div class="start">
      <p class="start-groet"><span id="st-groet" data-vak="start-groet"></span>${testChip()}</p>
      <section class="rangblok" aria-labelledby="st-rang">
        <canvas class="rangblok__buste" width="1" height="1" aria-hidden="true" data-eigen></canvas><span data-vak="start-buste" hidden></span>
        <div class="rangblok__stand" data-vak="start-rang"></div>
        <a class="chip rangblok__doelen" href="/game/jij/doelen" data-nav data-vak="start-doelen"></a>
      </section>
      <div class="start-vermogen" data-vak="start-vermogen"></div>
      <section class="start-nu" aria-labelledby="nu-t" data-vak="start-nu"></section>
      <section class="start-klaar" aria-labelledby="kv-t" data-vak="start-klaar"></section>
    </div>`;
  }

  OW.pagina('start', {
    pad: ['/game'], titel: 'Start',
    bouw(root, p) {
      OW.morph(root, geraamte().html);
      kk = OW.klusKaart && OW.klusKaart.koppel ? OW.klusKaart.koppel(p) : null;
      const naam = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
      p.tekst('start-groet', () => TX().groet(OW.groet ? OW.groet() : 'Hallo', naam()));
      p.vak('start-rang', () => { const r = rangStand(); return [r.rang, r.xp, stadOpen()]; }, rangHtml);
      p.vak('start-doelen', () => { const s = doelenStand(); return s ? [s.af, s.n, s.ophalen] : ['-']; }, doelenHtml);
      p.vak('start-vermogen', () => (rangNu() >= VERMOGEN_VANAF ? vermogen() : -1), () => (rangNu() >= VERMOGEN_VANAF
        ? h`<span class="start-vermogen__label">${TX().vermogen}</span><b class="start-vermogen__getal getal">${geld(vermogen())}</b>` : ''));
      p.vak('start-nu', nuSleutel, nuHtml);
      p.vak('start-klaar', () => klaarData.versie + '|' + klaarLijst().map(x => x.id + ':' + x.titel).join(','), klaarHtml);

      // de buste: meteen, en opnieuw als je rang hem een trap ouder maakt (besluit eigenaar 18 december)
      const buste = root.querySelector('.rangblok__buste');
      const trapNu = () => (OW.leeftijd ? OW.leeftijd.trapNu() : 0);
      p.vak('start-buste', () => trapNu() + '|' + JSON.stringify((w.S && w.S.profiel && w.S.profiel.char) || ''), () => { tekenBuste(buste); return ''; });

      p.actie('start-klus', (id, el) => {
        OW.klussen.kies(id, { meteen: !!(el && el.hasAttribute('data-meteen')) });
        OW.ga(PAD_KLUSSEN);
      });
      if (OW.doelen && OW.doelen.haal && !(OW.doelen.st && OW.doelen.st.d)) OW.doelen.haal('d');
      haalKlaar();
      // zonder de kaart (die laadt zelf): het spel van de eerste klus alvast laden en kans en buit van de server halen
      if (!kk) {
        if (OW.klussen.isEerste(OW.klussen.info()) && OW.klussen.laadMg) OW.klussen.laadMg();
        if (OW.klussen.haalServer) OW.klussen.haalServer();
      }
    }
  });
})(globalThis);
