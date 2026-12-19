/* mg/mg-kern.js (M1-09, ontwerp 02 §4, advies 02-techniek/10 §3, 03-ui/07 T-27 tot T-36, 06-karakter/06 §3.7 en §3.9).
 *
 * De levenscyclus van een minigame: uitleg (Start, Overslaan) → 3-2-1 → spelen ⇄ pauze → uitslag → sluiten.
 *
 *   MG.registreer(id, def)   def = { titel, uitleg: {tekst, toetsen: [[toets, wat]]}, soort, tabel (id in de minigametabel,
 *                            standaard id), acties (standaard de invoer uit de tabel), doek: {breed, hoog} | null,
 *                            logica: {maak(ctx, opties) → {stap, invoer, staat, open?}},
 *                            teken: {voorbereid(tk), beeld(g, spel, a, tk), hud(spel) → tekst},
 *                            persoon: {rijen, hoogte (spel-eenheden)} | null,
 *                            uitlegVoor(opties, st) → {titel?, tekst, toetsen} | null: uitleg die van de opties afhangt }
 *   MG.speel(id, opties)     → Promise<u>; opties = { zaad, moeilijk (0..1) of rangKlus/rang/sterren/klusNr/makkelijk, ruim,
 *                            mg (tabel-id), oefen, ticket, naAfloop(u) → Promise<tekst voor de uitslag>,
 *                            uitlegKort (de speler kent dit spel: geen uitleg vooraf, het aftellen begint meteen met
 *                            één regel uitleg erbij; eenvoudronde E1) }
 *                            u = { ok, s, score, treffers, missers, fouten, precies, duur_ms, reden, gewonnen, overslaan,
 *                                  invoer, voorServer: {s, duur_ms, treffers, missers, fouten, precies, invoer, stats}, stats }
 *   MG.klus(start, opties)   speelt het spel van een ticket (antwoord van POST /api/klus/start) en stuurt het einde.
 *                            Een 422 (te snel, te laat) heeft de uitslag erin en telt als gewoon antwoord.
 *                            → {u, antwoord, code}
 *   MG.lijst()               de geregistreerde spellen ({aantal_minigames})
 *   MG.bezig                 true tijdens een spel: klok, opslaan en paginatimers van de schil staan stil (kern/klok.js,
 *                            kern/bewaar.js); de pagina eronder is inert en buiten beeld (content-visibility: hidden)
 *   MG.huidig                het lopende spel (testhaak): fase, st, klok, correctie, venster(bron), staat(), naarPerf(t),
 *                            drukken, doek, persoon, meter
 *   MG.stats                 {spellen, persoon: {gebouwd, tekeningen, mist, jij: {sleutel, rechthoek}}}
 *
 * Wat "1 moet direct werken" hier betekent (advies 02-techniek/10 §3.6):
 *   - de druk krijgt in dezelfde handler een zichtbaar antwoord (een ring op het veld via transform en opacity, een geluid
 *     uit een vooraf gemaakte buffer); de uitslag van de druk staat in het eerstvolgende beeld;
 *   - een druk die (nog) niet telt, geeft "Wacht" of "Nog niet": nooit stil negeren;
 *   - de pauze (Escape, P, tabwissel, venster kwijt) zet de speltijd stil, negeert invoer en haalt het speelveld uit beeld;
 *     daarna Verder en 1 s aftellen (02 §4.2);
 *   - het personage is altijd het eigen personage (S.profiel.char), getekend uit sprites die vóór het spelen klaar zijn
 *     (Persoon.sprites); tijdens het spelen wordt niets bijgebouwd.
 */
// tekst-check: uitzondering-bestand streepje css-waarden (var(--naam), -44px), geen spelerstekst; de spelersteksten in TEKST toetst raamwerk.test.js
// tekst-check: uitzondering-bestand minteken css-waarden (var(--naam), -44px), geen spelerstekst; de spelersteksten in TEKST toetst raamwerk.test.js
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};
  const doc = w.document;

  const AFTEL_MS = 3000;
  const VERDER_MS = 1000;
  const TEKST = {
    start: 'Start',
    overslaan: 'Overslaan',
    pauze: 'Pauze',
    pauzeTik: 'Pauze',
    pauzeWaar: 'de knop bovenin',
    verder: 'Verder',
    stoppen: 'Stoppen',
    gepauzeerd: 'Gepauzeerd',
    pauzeUitleg: 'Het spel staat stil. De tijd loopt niet door.',
    nogNiet: 'Nog niet',
    wacht: 'Wacht',
    laden: 'Even geduld, je personage wordt klaargezet.',
    klaar: 'Klaar',
    oordeel: {
      precies: () => 'Precies',
      raak: () => 'Raak',
      vroeg: ms => `Te vroeg, ${Math.round(Math.abs(ms))} ms`,
      laat: ms => `Te laat, ${Math.round(Math.abs(ms))} ms`,
      tijd: () => 'Te laat',
      wacht: () => 'Wacht',
      fout: () => 'Mis'
    },
    uitslag: (u, n) => `${u.treffers} van ${n} raak. Score ${String(Math.round(u.s * 100))} van 100.`,
    eindGoed: 'Sterk gespeeld',
    eindMatig: 'Net niet',
    eindMis: 'Dat ging mis',
    eindGelukt: 'Gelukt',
    eindMislukt: 'Mislukt',
    nietGeteld: 'Telt niet',
    raakVan: (t, n) => `${t} van ${n} raak`,
    vanHonderd: 'van 100',
    buitErbij: c => `+${euro(c)}`,
    gelukt: 'Gelukt.',
    mislukt: 'Mislukt.',
    buit: c => `Je buit: ${euro(c)}.`,
    fout: 'Er ging iets mis. Probeer het nog eens.',
    weglopenVraag: 'Weglopen?',
    weglopenUitleg: 'Loop je nu weg, dan telt het als mislukt.',
    doorgaan: 'Doorgaan',
    weglopen: 'Weglopen',
    // voor het scherm bij terugkomst na herladen of weggaan midden in een spel (straat, A2-1)
    weggelopen: 'Je liep weg. De klus is mislukt, je energie is op.'
  };
  MG.TEKST = TEKST;

  // Op een telefoon (grove aanwijzer) geen uitleg over toetsen maar over tikken (hertest punt 20). MG.voorTik zet de lijst
  // [[toets, wat]] van een spel om: "Spatie, Enter of tik" wordt "Tik", "1 tot 4 of tik op de plek" wordt "Tik op de plek",
  // regels met alleen toetsen vallen weg, en pauze is de knop Pauze bovenin.
  MG.telefoon = () => !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches);
  const hoofd = x => x.charAt(0).toUpperCase() + x.slice(1);
  MG.voorTik = function (toetsen) {
    const uit = [];
    for (const [toets, wat] of toetsen || []) {
      const t = String(toets), wt = String(wat);
      if (/^escape of p$/i.test(t)) { uit.push([TEKST.pauzeTik, TEKST.pauzeWaar]); continue; }
      if (/^tik\b/i.test(t)) { uit.push([t, wt]); continue; }
      const m = /(?:^|[\s,])of\s+(tik\b.*)$/i.exec(t);
      if (m) { uit.push([hoofd(m[1]), wt]); continue; }
      const k = /^spatie of ([A-Z]\w*)$/.exec(t);              // "Spatie of Klaar": de knop Klaar
      if (k) { uit.push(['Tik op ' + k[1], wt]); continue; }
      const n = /^of\s+(tik\b.*)$/i.exec(wt);                  // "1 Grijpen, 2 Handen omhoog" met "of tik op de knop"
      if (n) { uit.push([hoofd(n[1]), t.replace(/\b\d\s+/g, '').replace(/, ([^,]+)$/, ' of $1')]); continue; }
      // alleen toetsen: op een telefoon niet nodig
    }
    return uit;
  };

  // bedragen zoals overal in het spel (FEITEN §10, OW.geld.tekst: hele euro's, zelfde afronding als het klusblad)
  function euro(c) {
    const G = w.OW && w.OW.geld;
    if (G && typeof G.tekst === 'function') return G.tekst(c);
    const n = Math.round(+c || 0), a = Math.abs(n), e = Math.floor(a / 100) + (a % 100 >= 50 ? 1 : 0);
    return (n < 0 ? '−' : '') + '€\u00a0' + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  const register = new Map();
  MG.bezig = false;
  MG.huidig = null;
  MG.stats = { spellen: 0, persoon: { gebouwd: 0, tekeningen: 0, mist: 0, jij: null } };

  MG.registreer = function (id, def) {
    if (!/^[a-z][a-z0-9-]{1,23}$/.test(id)) throw new Error(`MG.registreer: ongeldige naam ${id}`);
    if (!def || !def.logica || typeof def.logica.maak !== 'function') throw new Error(`MG.registreer(${id}): logica.maak ontbreekt`);
    register.set(id, Object.assign({ id }, def));
  };
  MG.lijst = () => [...register.keys()];
  MG.def = id => register.get(id) || null;

  // ---------------------------------------------------------------- kleine DOM-hulp (alleen bij het openen, nooit in de lus)
  function el(tag, stijl, tekst) {
    const e = doc.createElement(tag);
    if (stijl) Object.assign(e.style, stijl);
    if (tekst != null) e.textContent = tekst;
    return e;
  }
  function kl(tag, klasse, tekst) {
    const e = el(tag, null, tekst);
    if (klasse) e.className = klasse;
    return e;
  }
  function knop(tekst, fn, hoofd) {
    const b = kl('button', hoofd ? 'mg-knop mg-knop--hoofd' : 'mg-knop', tekst);
    b.type = 'button';
    b.addEventListener('click', e => { e.preventDefault(); fn(); });
    return b;
  }
  const minderBeweging = () => {
    try { return (w.S && w.S.inst && w.S.inst.beweging !== 'vol') || w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };

  // ---------------------------------------------------------------- geluid: de ene motor van het klikspel (ui/geluid.js)
  // De logica roept ctx.geluid('raak' | 'mis'); het raamwerk zet die om naar de geluiden van OW.geluid. Een naam die de motor
  // zelf kent (OW.geluid.namen) gaat ongewijzigd door. Geluid mag nooit een fout geven of het spel ophouden.
  const KLANK = {
    druk: ['klik', { luid: 0.55 }],
    raak: ['bevestiging', {}],
    precies: ['geld-erbij', {}],
    mis: ['fout', { luid: 0.8 }],
    tel: ['afteller', {}],
    start: ['afteller', { laatste: true }],
    gewonnen: ['geld-erbij', { groot: true }],
    verloren: ['geld-eraf', {}]
  };
  function geluid(naam, opties) {
    try {
      const G = w.OW && w.OW.geluid;
      if (!G || typeof G.speel !== 'function') return false;
      const k = KLANK[naam];
      return k ? G.speel(k[0], Object.assign({ kanaal: 'spel' }, k[1], opties || {})) : G.speel(naam, Object.assign({ kanaal: 'spel' }, opties || {}));
    } catch (e) { return false; }
  }
  MG.geluid = geluid;

  // ---------------------------------------------------------------- het eigen personage
  function eigenSpec() {
    const P = w.OW && w.OW.Persoon;
    if (!P) throw new Error('MG: OW.Persoon ontbreekt (bundel kern)');
    const char = w.S && w.S.profiel ? w.S.profiel.char : null;
    return P.spec(char && typeof char === 'object' ? char : {});
  }
  // de kleding uit de kast van de server, zoals overal in het spel (ui/kleding.js, A2-3; OW.schil.tekenPersoon geeft hem ook
  // als `aan` aan de tekenaar); null = de basiskleding van je personage
  function kledingNu() {
    try { return w.OW.schil && typeof w.OW.schil.kleding === 'function' ? w.OW.schil.kleding() || null : null; } catch (e) { return null; }
  }

  function maakPersoon(spec, sprites, rijen) {
    const st = MG.stats.persoon;
    st.jij = { sleutel: spec.sleutel, persoon: spec.persoon, rechthoek: null };
    return {
      sleutel: spec.sleutel, spec, H: sprites.H, rijen,
      beelden: Object.keys(sprites.beelden),
      // g in spel-eenheden; (x, y) = anker (tussen de voeten, op de vloer), h = lengte van het beeld in spel-eenheden
      teken(g, naam, x, y, h, o) {
        let b = sprites.beelden[naam];
        if (!b) { st.mist++; b = sprites.beelden['staan:0'] || sprites.beelden[Object.keys(sprites.beelden)[0]]; }
        const s = h / sprites.H;
        const dx = x - b.ax * s, dy = y - b.ay * s, dw = b.w * s, dh = b.h * s;
        if (o && o.spiegel) {
          g.save(); g.translate(x * 2, 0); g.scale(-1, 1);
          g.drawImage(sprites.bitmap, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
          g.restore();
        } else g.drawImage(sprites.bitmap, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
        st.tekeningen++;
        st.jij.rechthoek = [dx, dy, dw, dh];
      }
    };
  }

  // ---------------------------------------------------------------- MG.speel
  MG.speel = function (id, opties) {
    opties = Object.assign({}, opties || {});
    const def = register.get(id);
    if (!def) return Promise.reject(new Error(`MG.speel: onbekend spel ${id}`));
    if (MG.bezig) return Promise.reject(new Error('MG.speel: er loopt al een spel'));
    const T = MG.tabel();
    const tabelId = opties.mg || def.tabel || id;
    const standO = { rangKlus: opties.rangKlus, rang: opties.rang, sterren: opties.sterren, klusNr: opties.klusNr,
      makkelijk: opties.makkelijk, ruim: opties.ruim };
    if (typeof opties.moeilijk === 'number') standO.p = opties.moeilijk;
    const st = T.stand(tabelId, standO);
    const zaad = (opties.zaad == null ? Math.floor(Math.random() * 4294967296) : opties.zaad) >>> 0;
    const acties = def.acties || (T.SPELLEN[tabelId] && T.SPELLEN[tabelId].invoer) || {};
    return new Promise((klaarMet, mislukt) => {
      try { open(def, { id, tabelId, st, zaad, acties, opties }, klaarMet); } catch (e) { opruimenNood(); mislukt(e); }
    });
  };

  let noodOpruimen = null;
  function opruimenNood() { if (noodOpruimen) { try { noodOpruimen(); } catch (e) { /* al weg */ } noodOpruimen = null; } }

  function open(def, a, klaarMet) {
    const { id, tabelId, st, zaad, acties, opties } = a;
    const telefoon = !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches);
    const zuinig = !!(w.S && w.S.inst && w.S.inst.zuinig);
    const meter = MG.maakMeter();
    const klok = { start: 0, pauzeTotaal: 0 };
    const terugFocus = doc.activeElement;
    const pagina = doc.getElementById('pagina');
    let fase = 'laden';
    let sim = null, lus = null, doek = null, invoer = null, persoon = null, sprites = null, tk = null;
    let pauzeBegin = 0, wachtRaf = 0, drukId = 0, hudTekst = '', klaarVoorStart = false, wilStart = false;
    let correctie = null, laatsteSoort = '', pauzeWas = null, vraagOpen = false;
    // de uitleg mag van de opties afhangen (een duel is iets anders dan een slag): def.uitlegVoor(opties, st) → {titel?, tekst,
    // toetsen} of null (dan def.uitleg)
    const uitleg = (typeof def.uitlegVoor === 'function' && def.uitlegVoor(opties, st)) || def.uitleg || {};
    const titelNu = uitleg.titel || def.titel || id;
    const drukken = [];
    const opgeslagen = MG.correctie.lees();

    // -------------------------------------------- overlay (stijl in klassen, mg-stijl.js; alleen tokens)
    MG.stijl();
    MG.kleur.lees();
    const overlay = kl('div', 'mg-overlay');
    MG.kleur.nacht(overlay);
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', titelNu);
    overlay.tabIndex = -1;
    const balk = kl('div', 'mg-balk');
    const titel = kl('h2', 'mg-titel', titelNu);
    const hud = kl('span', 'mg-hud', '');
    hud.setAttribute('aria-live', 'polite');
    const pauzeKnop = knop(TEKST.pauze, () => pauzeer('knop'));
    pauzeKnop.className = 'mg-balkknop mg-pauzeknop';
    pauzeKnop.hidden = true;
    balk.append(titel, hud);
    // de geluidsknop van de motor (data-actie="geluid-wissel", werkt zichzelf bij)
    if (w.OW && w.OW.geluid && typeof w.OW.geluid.knop === 'function') {
      try {
        const r = w.OW.geluid.knop('mg-balkknop mg-geluid');
        // in een gewone div: OW.morph zet kinderen, en die komen bij een <template> niet in .content (dan bleef de knop weg)
        const t = doc.createElement('div');
        w.OW.morph(t, String(r && r.html != null ? r.html : r));
        if (t.firstElementChild) balk.append(t.firstElementChild);
      } catch (e) { /* zonder knop: geluid staat zoals de speler het had */ }
    }
    balk.append(pauzeKnop);

    const veld = kl('div', 'mg-veld');
    veld.setAttribute('role', 'img');
    veld.setAttribute('aria-label', uitleg.tekst || titelNu);
    const flits = kl('div', 'mg-flits');
    const ring = kl('div', 'mg-ring');
    const melding = kl('p', 'mg-melding', '');
    melding.setAttribute('aria-live', 'polite');
    // een spel met knoppen onderin zet de melding hoger: def.melding = {top: '44%'} (deel van het speelveld)
    if (def.melding && def.melding.top) { melding.style.top = def.melding.top; melding.style.bottom = 'auto'; }
    veld.append(flits, ring, melding);

    const scherm = kl('div', 'mg-scherm');
    const paneel = kl('div', 'mg-paneel');
    scherm.append(paneel);
    overlay.append(balk, veld, scherm);
    doc.body.append(overlay);
    if (pagina) { pagina.inert = true; pagina.style.contentVisibility = 'hidden'; }
    MG.bezig = true;
    MG.stats.spellen++;

    function toonPaneel(kinderen, rol, klasse) {
      paneel.className = 'mg-paneel' + (klasse ? ' ' + klasse : '');
      paneel.replaceChildren(...kinderen);
      paneel.setAttribute('role', rol || 'group');
      scherm.hidden = false;
    }
    function verbergPaneel() { scherm.hidden = true; paneel.replaceChildren(); }

    // -------------------------------------------- doek en personage (vooraf, nooit tijdens het spelen)
    if (def.doek) doek = MG.maakDoek({ veld, breed: def.doek.breed, hoog: def.doek.hoog, telefoon, zuinig });
    const tekenCtx = tk = {
      st, telefoon, doek, persoon: null, id,
      laag: (naam, fn) => (doek ? doek.laag(naam, fn) : null),
      // een stuk van een laag op hele pixels plakken (zie doek.plak); werkt alleen in beeld(), na doek.begin()
      plak: (laag, sx, sy, sb, sh, dx, dy, db, dh) => { if (doek) doek.plak(typeof laag === 'string' ? doek.laag(laag) : laag, sx, sy, sb, sh, dx, dy, db, dh); },
      t: 0
    };
    function personageKlaar() {
      if (!def.persoon) return Promise.resolve(null);
      const P = w.OW.Persoon;
      if (!P || typeof P.sprites !== 'function') return Promise.reject(new Error('MG: Persoon.sprites ontbreekt (bundel mg)'));
      const spec = eigenSpec();
      const hCss = doek ? def.persoon.hoogte * doek.cssSchaal() : 200;
      const H = P.spriteMaat(hCss, 1, doek ? doek.pixels().dpr : 1);
      const rijen = def.persoon.rijen || ['staan'];
      MG.stats.persoon.gebouwd++;
      const aan = kledingNu();
      return P.sprites(spec, Object.assign({ H, rijen }, aan ? { aan } : {})).then(sp => { sprites = sp; persoon = tekenCtx.persoon = maakPersoon(spec, sp, rijen); return persoon; });
    }

    // -------------------------------------------- de simulatie (logica zonder DOM)
    function maakDeSim() {
      sim = MG.maakSim({
        def, id, tabelId, st, zaad, opties,
        venster: bron => MG.venster(st, bron, { gekalibreerd: !!(correctie && correctie[bron] && correctie[bron].gekalibreerd), ruw: !!MG.ruweKlok }),
        haken: {
          melding: (soort, waarde) => { laatsteSoort = soort; zegMelding(soort, waarde); },
          // een raak die precies was klinkt als geld; de logica hoeft dat verschil niet te kennen
          geluid: naam => geluid(naam === 'raak' && laatsteSoort === 'precies' ? 'precies' : naam),
          verwerkt(ev) {
            const d = drukken[ev.id - 1];
            if (d) d.beeldVerwerkt = lus ? lus.frames + 1 : 0;
          }
        }
      });
      sim.ctx.telefoon = telefoon;
      sim.ctx.persoon = persoon;
      sim.ctx.laag = tekenCtx.laag;
      sim.ctx.zaad = zaad;
    }

    function zegMelding(soort, waarde) {
      const f = TEKST.oordeel[soort];
      const t = f ? f(waarde) : '';
      if (melding.textContent !== t) melding.textContent = t;
      melding.setAttribute('data-soort', soort);
      if (melding.animate) {
        melding.animate(minderBeweging() ? [{ opacity: 0.4 }, { opacity: 1 }]
          : [{ opacity: 0, transform: 'translateX(-50%) scale(1.5)' }, { opacity: 1, transform: 'translateX(-50%) scale(0.94)', offset: 0.6 },
            { opacity: 1, transform: 'translateX(-50%) scale(1)' }], { duration: 260, easing: 'ease-out' });
      }
      if (soort !== 'wacht') flitsVeld(soort === 'precies' || soort === 'raak' ? 'raak' : 'mis', soort === 'precies');
    }
    // het hele speelveld licht kort op: groen bij raak, rood bij mis (alleen opacity)
    function flitsVeld(soort, sterk) {
      flits.setAttribute('data-soort', soort);
      if (!flits.animate) return;
      const a = minderBeweging() ? 0.12 : soort === 'raak' ? (sterk ? 0.34 : 0.24) : 0.3;
      flits.animate([{ opacity: a }, { opacity: 0 }], { duration: soort === 'raak' ? 320 : 420, easing: 'ease-out' });
    }

    function tekenBeeld(a, tTeken) {
      if (!doek || !def.teken || !sim) return;
      tekenCtx.t = tTeken;
      doek.begin();
      def.teken.beeld(doek.g, sim.spel, a, tekenCtx);
      if (def.teken.hud) {
        const h = def.teken.hud(sim.spel, tekenCtx) || '';
        if (h !== hudTekst) {
          hudTekst = h;
          // smal scherm (slotblik S3): "Ronde 2 van 5" als "2/5", zodat de titel heel blijft; voorgelezen wordt de lange vorm
          const m = /^\S+ (\d+) van (\d+)$/.exec(h);
          if (m) {
            const lang = doc.createElement('span'), kort = doc.createElement('span');
            lang.className = 'mg-hud__lang'; lang.textContent = h;
            kort.className = 'mg-hud__kort'; kort.setAttribute('aria-hidden', 'true'); kort.textContent = m[1] + '/' + m[2];
            hud.replaceChildren(lang, kort);
          } else hud.textContent = h;
        }
      }
    }

    // -------------------------------------------- invoer
    function reactie(x) {
      // zichtbaar in deze handler: de ring op de plek van de tik (of midden onder voor een toets), alleen transform en opacity
      // geen layout lezen: de maten van het veld komen uit de ResizeObserver van het doek
      const m = doek ? doek.veldMaat() : null;
      let px, py;
      if (m && x.x != null) {
        const css = doek.cssSchaal();
        px = (m.b - doek.breed * css) / 2 + x.x * css; py = (m.h - doek.hoog * css) / 2 + x.y * css;
      } else if (m) { px = m.b / 2; py = m.h * 0.72; } else { px = 0; py = 0; }
      ring.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
      ring.style.opacity = '1';
      if (ring.animate) {
        ring.animate([{ opacity: 1, transform: `translate(${Math.round(px)}px, ${Math.round(py)}px) scale(0.7)` },
          { opacity: 0, transform: `translate(${Math.round(px)}px, ${Math.round(py)}px) scale(1.3)` }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
      }
      geluid('druk');
    }
    function schud(tekst) {
      melding.textContent = tekst;
      melding.setAttribute('data-soort', 'wacht');
      if (melding.animate) {
        melding.animate(minderBeweging()
          ? [{ opacity: 0.4 }, { opacity: 1 }]
          : [{ transform: 'translateX(-50%)' }, { transform: 'translateX(calc(-50% - 6px))' }, { transform: 'translateX(calc(-50% + 6px))' }, { transform: 'translateX(-50%)' }], { duration: 180 });
      }
    }

    function druk(x) {
      if (vraagOpen) return;                                        // de vraag Weglopen? staat open: de knoppen beslissen
      if (fase === 'uitleg') { if (x.actie && !x.los) start(); return; }
      if (fase === 'aftellen' || fase === 'verder' || fase === 'laden') { if (!x.los) schud(TEKST.nogNiet); return; }
      if (fase !== 'spelen') return;                                // pauze en uitslag: het paneel is het antwoord
      if (!x.los) reactie(x);
      if (!x.actie) { if (!x.los) schud(TEKST.wacht); return; }
      const tRuw = x.ts - klok.start - klok.pauzeTotaal;
      const corr = correctie[x.bron] ? correctie[x.bron].ms : 0;
      const ev = { id: ++drukId, actie: x.actie, waarde: x.waarde == null ? null : x.waarde, t: tRuw - corr, t_ruw: tRuw,
        geleden: 0, bron: x.bron, los: !!x.los, x: x.x, y: x.y };
      drukken.push({ id: ev.id, ts: x.ts, t: ev.t, bron: x.bron, los: ev.los, beeldHandler: lus.frames + 1, beeldVerwerkt: null, tsBeeld: null, tsHandler: w.performance.now() });
      if (!x.los && sim.spel.open && !sim.spel.open(ev.t)) schud(TEKST.wacht);
      sim.geef(ev);
    }

    invoer = MG.maakInvoer({
      acties, veld,
      plek: (cx, cy) => (doek ? doek.plek(cx, cy) : { x: 0, y: 0, deel: 0.5 }),
      druk,
      // Escape of P: pauze, en in de pauze weer verder (zoals de knop Verder)
      pauze: () => {
        if (fase === 'spelen' || fase === 'aftellen' || fase === 'verder') pauzeer('toets');
        else if (fase === 'pauze') verder(pauzeWas);
      }
    });

    // -------------------------------------------- pauze bij tabwissel, venster kwijt of weg
    const opZicht = () => { if (doc.hidden) pauzeer('tab'); };
    const opBlur = () => pauzeer('venster');
    const opWeg = () => pauzeer('weg');
    // de terugknop van de browser of telefoon: de router houdt de pagina vast (MG.bezig); hier de vraag of je wilt weglopen
    const opTerug = () => vraagWeglopen();
    doc.addEventListener('visibilitychange', opZicht);
    w.addEventListener('blur', opBlur);
    w.addEventListener('pagehide', opWeg);
    w.addEventListener('popstate', opTerug);

    // -------------------------------------------- aftellen op beelden (dezelfde klok als het spel)
    function aftel(ms, opTik, klaar) {
      const begin = w.performance.now();
      let vorig = null, laatste = null;
      const frame = nu => {
        if (vorig != null) meter.frame(Math.min(nu - vorig, MG.HAPERING));
        vorig = nu;
        const rest = begin + ms - nu;
        const n = Math.max(1, Math.ceil(rest / 1000));
        if (rest > 0) {
          if (n !== laatste) { laatste = n; opTik(n); }
          if (sim && klaarVoorStart) tekenBeeld(0, 0);   // de lagen bestaan pas na voorbereid() (uitlegKort start eerder)
          wachtRaf = w.requestAnimationFrame(frame);
        } else { wachtRaf = 0; klaar(begin + ms); }
      };
      wachtRaf = w.requestAnimationFrame(frame);
    }
    function stopAftel() { if (wachtRaf) w.cancelAnimationFrame(wachtRaf); wachtRaf = 0; }

    // -------------------------------------------- fasen
    function toonUitleg() {
      fase = 'uitleg';
      const u = uitleg;
      const lijst = el('ul', null);
      for (const [toets, wat] of (telefoon ? MG.voorTik(u.toetsen) : (u.toetsen || []))) { const li = el('li', null); li.append(el('strong', null, toets), doc.createTextNode(': ' + wat)); lijst.append(li); }
      const startKnop = knop(TEKST.start, start, true);
      startKnop.classList.add('mg-start');
      const rij = kl('div', 'mg-rij');
      rij.append(startKnop, knop(TEKST.overslaan, () => stop('overgeslagen')));
      toonPaneel([el('h3', null, titelNu), kl('p', 'mg-uitleg', u.tekst || ''), lijst, rij]);
      startKnop.focus();
    }

    // één regel uitleg voor wie het spel al kent: zinnen van de uitleg tot ongeveer 90 tekens (minstens één)
    function regel() {
      const zinnen = String(uitleg.tekst || '').match(/[^.!?]+[.!?]*/g) || [];
      let r = '';
      for (const z of zinnen) { const n = (r + z).trim(); if (r && n.length > 90) break; r = n + ' '; }
      return r.trim();
    }

    function start() {
      if (fase !== 'uitleg') return;
      wilStart = true;
      fase = 'aftellen';
      pauzeKnop.hidden = false;
      const getal = kl('p', 'mg-aftel', '3');
      const kort = opties.uitlegKort && regel() ? [kl('p', 'mg-regel', regel())] : [];
      toonPaneel([getal, ...kort], 'status', 'mg-paneel--leeg');
      overlay.focus();
      aftel(AFTEL_MS, n => { getal.textContent = String(n); tik(getal); geluid('tel'); }, eind => {
        if (!klaarVoorStart) { getal.textContent = ''; paneel.append(el('p', null, TEKST.laden)); wachtOpKlaar(eind); return; }
        geluid('start');
        speelVanaf(eind);
      });
    }
    // het getal van het aftellen springt even op (transform en opacity)
    function tik(getal) {
      if (getal.animate && !minderBeweging()) getal.animate([{ opacity: 0.2, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
    }
    function wachtOpKlaar() {
      const kijk = () => {
        if (fase !== 'aftellen') return;
        if (klaarVoorStart) speelVanaf(w.performance.now()); else wachtRaf = w.requestAnimationFrame(kijk);
      };
      wachtRaf = w.requestAnimationFrame(kijk);
    }

    function speelVanaf(t0) {
      klok.start = t0;
      klok.pauzeTotaal = 0;
      const med = meter.mediaan(60);
      correctie = {};
      for (const b of ['toets', 'tik', 'muis']) correctie[b] = MG.correctie.voor(b, med, opgeslagen);
      if (doek) doek.vast();
      verbergPaneel();
      melding.textContent = '';
      fase = 'spelen';
      lus = MG.maakLus({
        sim, klok,
        raf: f => w.requestAnimationFrame(f),
        stopRaf: n => w.cancelAnimationFrame(n),
        naFrame: d => {
          meter.frame(d);
          if (doek && meter.frames.length % 60 === 0) doek.meet(meter.p90(60));
        },
        teken: (a, tTeken) => {
          tekenBeeld(a, tTeken);
          const nu = w.performance.now();
          for (let i = drukken.length - 1; i >= 0 && i >= drukken.length - 8; i--) {
            const d = drukken[i];
            if (d.beeldVerwerkt === lus.frames && d.tsBeeld == null) { d.tsBeeld = nu; if (!d.los) meter.latentie(nu - d.ts); }
          }
          if (sim.klaar) afronden();
        }
      });
      // het eerste beeld komt meteen; het lege gat tussen aftellen en de lus telt niet
      lus.start();
    }

    function pauzeer() {
      if (fase !== 'spelen' && fase !== 'aftellen' && fase !== 'verder') return;
      const was = fase;
      pauzeWas = was;
      invoer.los();
      if (lus) lus.stop();
      stopAftel();
      if (was === 'spelen') pauzeBegin = w.performance.now();
      else if (was === 'verder') { /* pauzeBegin van de vorige pauze blijft staan */ } else pauzeBegin = 0;
      fase = 'pauze';
      MG.stats.pauzes = (MG.stats.pauzes || 0) + 1;
      veld.style.visibility = 'hidden';
      pauzeKnop.hidden = true;
      const verderKnop = knop(TEKST.verder, () => verder(was), true);
      verderKnop.classList.add('mg-verder');
      const rij = kl('div', 'mg-rij');
      rij.append(verderKnop, knop(TEKST.overslaan, () => stop('overgeslagen')), knop(TEKST.stoppen, () => stop('gestopt')));
      toonPaneel([el('h3', null, TEKST.gepauzeerd), el('p', null, TEKST.pauzeUitleg),
        kl('p', 'mg-zacht', uitleg.tekst || ''), rij]);
      verderKnop.focus();
    }

    // Weglopen? met Doorgaan als eerste keuze (en de focus); Doorgaan gaat terug naar de uitleg of verder zoals na een pauze
    function vraagWeglopen() {
      if (vraagOpen || !['uitleg', 'aftellen', 'spelen', 'verder', 'pauze'].includes(fase)) return;
      if (fase !== 'uitleg' && fase !== 'pauze') pauzeer('terug');
      const inUitleg = fase === 'uitleg';
      vraagOpen = true;
      const door = knop(TEKST.doorgaan, () => { vraagOpen = false; if (inUitleg) toonUitleg(); else verder(pauzeWas); }, true);
      door.classList.add('mg-doorgaan');
      const weg = knop(TEKST.weglopen, () => { vraagOpen = false; stop('gestopt'); });
      weg.classList.add('mg-weglopen');
      const rij = kl('div', 'mg-rij');
      rij.append(door, weg);
      toonPaneel([el('h3', null, TEKST.weglopenVraag), el('p', null, TEKST.weglopenUitleg), rij], 'alertdialog');
      door.focus();
    }

    function verder(was) {
      vraagOpen = false;
      if (fase !== 'pauze') return;
      veld.style.visibility = '';
      pauzeKnop.hidden = false;
      overlay.focus();
      if (was === 'aftellen' || !lus) { fase = 'uitleg'; start(); return; }
      fase = 'verder';
      const getal = kl('p', 'mg-aftel', '1');
      toonPaneel([getal], 'status', 'mg-paneel--leeg');
      aftel(VERDER_MS, n => { getal.textContent = String(n); tik(getal); geluid('tel'); }, eind => {
        klok.pauzeTotaal += eind - pauzeBegin;          // speltijd stond stil vanaf de pauze tot het eind van het aftellen
        verbergPaneel();
        fase = 'spelen';
        lus.start();
      });
    }

    function stats() {
      const c = {};
      if (correctie) for (const b of Object.keys(correctie)) c[b] = Math.round(correctie[b].ms * 10) / 10;
      const bron = (() => { const n = {}; for (const d of drukken) n[d.bron] = (n[d.bron] || 0) + 1; let b = null, m = 0; for (const k in n) if (n[k] > m) { m = n[k]; b = k; } return b; })();
      return meter.samen(sim ? sim.timing : [], {
        apparaat: telefoon ? 'telefoon' : 'computer', correctie: c, bron, ruw: !!MG.ruweKlok,
        doek: doek ? doek.pixels() : null, doekStappen: doek ? doek.stappen : 0, bijgebouwd: doek ? doek.bijgebouwd : 0
      });
    }

    function afronden() {
      if (fase !== 'spelen') return;
      fase = 'uitslag';
      lus.stop();
      pauzeKnop.hidden = true;
      melding.textContent = '';
      const r = sim.uitslag();
      const s = stats();
      // grove klok (Firefox met resistFingerprinting): alle tijdstempels op een raster van 16,7 ms → volgende spellen +8 ms
      const ts = drukken.filter(d => !d.los).map(d => d.ts);
      if (ts.length >= 5 && ts.every(x => { const m = x % (1000 / 60); return m < 0.5 || m > 1000 / 60 - 0.5; })) MG.ruweKlok = true;
      const nieuw = correctie ? MG.correctie.bijstellen(sim.timing, Object.fromEntries(Object.entries(correctie).map(([b, x]) => [b, x.ms])), opgeslagen) : null;
      if (nieuw) MG.correctie.bewaar(nieuw);
      const u = Object.assign({ ok: true, overslaan: false, score: r.s }, r, { stats: s });
      // kalibratie: welke bron een gekalibreerd venster had (de late kant is anders × 1,2) en of de klok grof was; met de
      // drukken (MG.drukRegel) kan de server elk oordeel precies naspelen
      const kalibratie = { ruw: !!MG.ruweKlok };
      if (correctie) for (const b of Object.keys(correctie)) kalibratie[b] = { ms: Math.round(correctie[b].ms * 10) / 10, gekalibreerd: !!correctie[b].gekalibreerd };
      u.voorServer = {
        s: r.s, duur_ms: r.duur_ms, treffers: r.treffers, missers: r.missers, fouten: r.fouten, precies: r.precies, invoer: r.invoer,
        drukken: r.drukken, kalibratie,
        stats: { spel: tabelId, bron: s.bron, n: s.n_timing, fout_med: s.fout_med, fout_sd: s.fout_sd, fps: s.fps, correctie: s.correctie }
      };
      toonEind(u);
    }

    // -------------------------------------------- het eindscherm: score, rondes, buit en je personage dat reageert
    function soortVan(x) {
      const k = x && typeof x === 'object' ? x.soort : x;
      return k === 'precies' ? 'precies' : k === 'raak' || k === 'goed' ? 'raak' : k ? 'mis' : '';
    }
    function toonEind(u) {
      const score = Math.round((u.s || 0) * 100);
      const goed = !!u.gewonnen, matig = !goed && score >= 35;
      const kop = kl('div', 'mg-eind__kop');
      const wie = doc.createElement('canvas');
      wie.className = 'mg-eind__wie';
      wie.setAttribute('aria-hidden', 'true');
      tekenWie(wie);
      const sc = kl('div', 'mg-eind__score');
      const getal = kl('div', 'mg-eind__getal', String(score));
      getal.append(kl('small', null, TEKST.vanHonderd));
      const pips = kl('div', 'mg-eind__pips');
      const lijst = (() => { try { const x = sim.spel.staat(); return x && Array.isArray(x.uitslagen) ? x.uitslagen : null; } catch (e) { return null; } })();
      if (lijst) {
        for (let i = 0; i < st.rondes; i++) {
          const p = kl('span', 'mg-eind__pip', '');
          const k = soortVan(lijst[i]);
          if (k) p.setAttribute('data-soort', k); else p.setAttribute('data-soort', 'mis');
          pips.append(p);
        }
        pips.setAttribute('aria-label', TEKST.raakVan(u.treffers, st.rondes));
        pips.setAttribute('role', 'img');
      }
      // Eén oordeel per uitslag. Beslist de server (naAfloop), dan volgt de kop wat de server besloot (Gelukt of Mislukt) en
      // komen geluid en reactie van je personage pas dan; zonder server telt de score.
      const naServer = typeof opties.naAfloop === 'function';
      const titel = kl('div', 'mg-eind__titel', naServer ? '' : goed ? TEKST.eindGoed : matig ? TEKST.eindMatig : TEKST.eindMis);
      sc.append(titel, getal, pips);
      kop.append(wie, sc);
      const buit = kl('div', 'mg-eind__buit', '');
      buit.setAttribute('aria-live', 'polite');
      const tekstP = el('p', null, TEKST.uitslag(u, st.rondes));
      const verderKnop = knop(TEKST.verder, () => sluit(u), true);
      verderKnop.classList.add('mg-klaar');
      verderKnop.disabled = typeof opties.naAfloop === 'function';
      toonPaneel([kop, buit, tekstP, verderKnop], 'status', 'mg-eind' + (goed ? ' mg-eind--goed' : ''));
      scherm.classList.add('mg-scherm--eind');
      verderKnop.focus();
      if (!naServer) { geluid(goed ? 'gewonnen' : 'verloren'); reageer(wie, getal, goed); }
      if (naServer) {
        Promise.resolve().then(() => opties.naAfloop(u)).then(t => {
          const o = t && typeof t === 'object' ? t : { tekst: t };
          const ok = typeof o.gelukt === 'boolean' ? o.gelukt : goed;
          titel.textContent = typeof o.gelukt === 'boolean' ? (ok ? TEKST.eindGelukt : TEKST.eindMislukt) : goed ? TEKST.eindGoed : matig ? TEKST.eindMatig : TEKST.eindMis;
          paneel.classList.toggle('mg-eind--goed', ok);
          if (!(o.buit > 0 && ok)) geluid(ok ? 'gewonnen' : 'verloren');
          reageer(wie, getal, ok);
          if (o.tekst) tekstP.textContent = o.tekst;
          // de server telde dit spel niet (hertest punt 6): geen score die iets anders zegt dan de uitslag
          if (o.nietGeteld) { titel.textContent = TEKST.nietGeteld; getal.hidden = true; pips.hidden = true; }
          if (o.buit > 0 && o.gelukt !== false) {
            buit.textContent = TEKST.buitErbij(o.buit);
            buit.removeAttribute('data-soort');
            geluid('gewonnen');
            if (buit.animate && !minderBeweging()) buit.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.34,1.4,.5,1)' });
          }
        }, e => {
          if (w.OW && w.OW.fout) w.OW.fout(e, 'minigame na afloop');
          titel.textContent = goed ? TEKST.eindGoed : matig ? TEKST.eindMatig : TEKST.eindMis;
          tekstP.textContent = TEKST.fout;
        }).then(() => { verderKnop.disabled = false; verderKnop.focus(); });
      }
    }
    // je eigen personage van voren, uit dezelfde sprites als het spel (niets bijbouwen)
    // Heeft het blad de rij `leven` (B1), dan ademt hij hier (Persoon.levenOp: beeld a, b erover met dekking t), ±10 keer per
    // seconde twee drawImage; stil bij minder beweging en zodra het canvas uit de pagina is. Anders staat hij stil (staan:0).
    function tekenWie(c) {
      try {
        if (!sprites || !sprites.beelden) { c.hidden = true; return; }
        const B = sprites.beelden, bm = sprites.bitmap;
        const namen = Object.keys(B);
        const naam = B['staan:0'] ? 'staan:0' : B['zij:0'] ? 'zij:0' : namen[0];
        const b = B[naam];
        if (!b) { c.hidden = true; return; }
        const dpr = Math.min(2, w.devicePixelRatio || 1), cb = 96, ch = 132;
        c.width = Math.round(cb * dpr); c.height = Math.round(ch * dpr);
        const g = c.getContext('2d');
        const zet = (x, alfa) => {
          const s = Math.min((ch - 6) * dpr / x.h, cb * dpr / x.w);
          const dw = x.w * s, dh = x.h * s;
          g.globalAlpha = alfa;
          g.drawImage(bm, x.x, x.y, x.w, x.h, (c.width - dw) / 2, c.height - dh - 2 * dpr, dw, dh);
          g.globalAlpha = 1;
        };
        zet(b, 1);
        const P = w.OW && w.OW.Persoon;
        if (!B['leven:0'] || !P || typeof P.levenOp !== 'function' || minderBeweging()) return;
        const t0 = performance.now();
        let gezien = false;
        const stap = () => {
          if (c.isConnected) gezien = true;
          else if (gezien || performance.now() - t0 > 3000) return;
          const l = P.levenOp(performance.now() - t0);
          const a = B[l.a] || b, bb = B[l.b] || a;
          g.clearRect(0, 0, c.width, c.height);
          zet(a, 1);
          if (l.t > 0 && bb !== a) zet(bb, l.t);
          setTimeout(stap, 100);
        };
        setTimeout(stap, 100);
      } catch (e) { c.hidden = true; }
    }
    // gewonnen: een sprongetje en het getal veert op; verloren: het personage zakt even in (alleen transform en opacity)
    function reageer(wie, getal, goed) {
      if (minderBeweging() || !wie.animate) return;
      if (goed) {
        wie.animate([{ transform: 'translateY(0) scale(1, 1)' }, { transform: 'translateY(0) scale(1.06, 0.92)', offset: 0.15 },
          { transform: 'translateY(-18px) scale(0.97, 1.04)', offset: 0.45 }, { transform: 'translateY(0) scale(1.04, 0.95)', offset: 0.8 },
          { transform: 'translateY(0) scale(1, 1)' }], { duration: 620, iterations: 2, easing: 'ease-out' });
        getal.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1.12)', offset: 0.7 }, { opacity: 1, transform: 'scale(1)' }],
          { duration: 420, easing: 'ease-out' });
      } else {
        wie.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(4px) rotate(-3deg) scale(1, 0.96)', offset: 0.4 },
          { transform: 'translateY(3px) rotate(2deg) scale(1, 0.97)', offset: 0.7 }, { transform: 'translateY(2px) rotate(0) scale(1, 0.98)' }],
          { duration: 700, easing: 'ease-out', fill: 'forwards' });
        getal.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      }
    }

    function stop(reden) {
      if (fase === 'dicht' || fase === 'uitslag') return;
      if (lus) lus.stop();
      stopAftel();
      const u = { ok: false, overslaan: reden === 'overgeslagen', reden, s: null, score: null, treffers: 0, missers: st.rondes,
        fouten: 0, precies: 0, duur_ms: sim ? Math.round(sim.t) : 0, gewonnen: false, invoer: [], voorServer: null, stats: sim ? stats() : null };
      sluit(u);
    }

    function sluit(u) {
      if (fase === 'dicht') return;
      fase = 'dicht';
      opruimen();
      klaarMet(u);
    }

    function opruimen() {
      noodOpruimen = null;
      stopAftel();
      if (lus) lus.stop();
      if (invoer) invoer.weg();
      doc.removeEventListener('visibilitychange', opZicht);
      w.removeEventListener('blur', opBlur);
      w.removeEventListener('pagehide', opWeg);
      w.removeEventListener('popstate', opTerug);
      if (doek) doek.weg();
      if (sprites && sprites.bitmap && typeof sprites.bitmap.close === 'function') sprites.bitmap.close();
      overlay.remove();
      if (pagina) { pagina.inert = false; pagina.style.contentVisibility = ''; }
      MG.bezig = false;
      MG.huidig = null;
      if (w.OW && w.OW.klok && w.OW.klok.verder) w.OW.klok.verder();      // de klok van de schil haalt de tijd in
      if (w.OW && w.OW.na) w.OW.na(false);
      if (terugFocus && terugFocus.focus && terugFocus.isConnected) terugFocus.focus();
    }
    noodOpruimen = opruimen;

    // -------------------------------------------- testhaak (alleen lezen)
    MG.huidig = {
      id, tabelId, st, zaad, klok, drukken, meter, opties,
      get fase() { return fase; },
      get doek() { return doek; },
      get persoon() { return persoon; },
      get sim() { return sim; },
      get lus() { return lus; },
      get klaar() { return klaarVoorStart; },
      correctie: bron => (correctie ? correctie[bron].ms : MG.correctie.voor(bron, meter.mediaan(60), opgeslagen).ms),
      venster: bron => MG.venster(st, bron, {
        gekalibreerd: correctie ? correctie[bron].gekalibreerd : MG.correctie.voor(bron, 16, opgeslagen).gekalibreerd, ruw: !!MG.ruweKlok }),
      staat: () => (sim ? sim.spel.staat() : null),
      naarPerf: t => t + klok.start + klok.pauzeTotaal,
      speltijd: () => (fase === 'spelen' ? w.performance.now() - klok.start - klok.pauzeTotaal : null),
      stats
    };

    // -------------------------------------------- opbouw: personage en lagen in de uitleg
    maakDeSim();
    // wie het spel al kent, begint meteen met aftellen (de uitleg staat dan als één regel bij het aftellen en in de pauze)
    if (opties.uitlegKort) { fase = 'uitleg'; start(); } else toonUitleg();
    void wilStart;
    personageKlaar().then(() => {
      sim.ctx.persoon = persoon;
      if (def.teken && def.teken.voorbereid) def.teken.voorbereid(tekenCtx);
      if (sim && doek) tekenBeeld(0, 0);
      klaarVoorStart = true;
    }).catch(e => {
      if (w.OW && w.OW.fout) w.OW.fout(e, 'minigame ' + id);
      stop('fout');
    });
  }

  // ---------------------------------------------------------------- een klus met ticket
  function tekstVoor(a) {
    if (!a || !a.uitslag) return a && a.fout ? a.fout : TEKST.fout;
    const u = a.uitslag;
    // de kop van het eindscherm zegt al Gelukt of Mislukt; hier alleen wat erbij hoort
    const delen = [];
    if (a.code && a.fout) delen.push(a.fout);
    if (u.gelukt && u.buit > 0) delen.push(TEKST.buit(u.buit));
    return delen.join(' ');
  }

  MG.klus = async function (start, opties) {
    opties = opties || {};
    let antwoord = null;
    const u = await MG.speel(opties.spel || start.spel, Object.assign({}, start.mg || {}, {
      zaad: start.zaad, ticket: start.ticket, mg: start.spel,
      naAfloop: async uit => {
        try {
          antwoord = await w.OW.api.post('/api/klus/einde', {
            ticket: start.ticket, s: uit.s, duur_ms: uit.duur_ms, treffers: uit.treffers, missers: uit.missers, fouten: uit.fouten,
            precies: uit.precies, invoer: uit.voorServer.invoer, drukken: uit.voorServer.drukken, kalibratie: uit.voorServer.kalibratie,
            stats: uit.voorServer.stats
          });
        } catch (e) {
          // 422 te_snel of te_laat: de server heeft het ticket toch afgerond; de uitslag zit in het antwoord
          if (e && e.status === 422 && e.lijf && e.lijf.uitslag) {
            antwoord = e.lijf;
            if (w.OW.tegoed && w.OW.tegoed.neem) w.OW.tegoed.neem(e.lijf);
          } else {
            antwoord = { fout: (e && e.fout) || TEKST.fout, status: e && e.status, code: e && e.code };
          }
        }
        const ui = antwoord && antwoord.uitslag;
        return { tekst: tekstVoor(antwoord), buit: ui && ui.gelukt ? ui.buit : 0, gelukt: !!(ui && ui.gelukt) };
      }
    }, opties.speel || {}));
    return { u, antwoord, code: antwoord ? antwoord.code || null : null };
  };
})(globalThis);
