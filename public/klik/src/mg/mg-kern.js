/* mg/mg-kern.js (M1-09, ontwerp 02 §4, advies 02-techniek/10 §3, 03-ui/07 T-27 tot T-36, 06-karakter/06 §3.7 en §3.9).
 *
 * De levenscyclus van een minigame: uitleg (Start, Overslaan) → 3-2-1 → spelen ⇄ pauze → uitslag → sluiten.
 *
 *   MG.registreer(id, def)   def = { titel, uitleg: {tekst, toetsen: [[toets, wat]]}, soort, tabel (id in de minigametabel,
 *                            standaard id), acties (standaard de invoer uit de tabel), doek: {breed, hoog} | null,
 *                            logica: {maak(ctx, opties) → {stap, invoer, staat, open?}},
 *                            teken: {voorbereid(tk), beeld(g, spel, a, tk), hud(spel) → tekst},
 *                            persoon: {rijen, hoogte (spel-eenheden)} | null }
 *   MG.speel(id, opties)     → Promise<u>; opties = { zaad, moeilijk (0..1) of rangKlus/rang/sterren/klusNr/makkelijk, ruim,
 *                            mg (tabel-id), oefen, ticket, naAfloop(u) → Promise<tekst voor de uitslag> }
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
    gelukt: 'Gelukt.',
    mislukt: 'Mislukt.',
    buit: c => `Je buit: ${euro(c)}.`,
    fout: 'Er ging iets mis. Probeer het nog eens.'
  };
  MG.TEKST = TEKST;

  function euro(c) {
    const n = Math.round(+c || 0), a = Math.abs(n), e = Math.floor(a / 100), ct = a % 100;
    return (n < 0 ? '−' : '') + '€\u00a0' + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (ct ? ',' + String(ct).padStart(2, '0') : '');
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
  function knop(tekst, fn, hoofd) {
    const b = el('button', {
      minHeight: '44px', minWidth: '44px', padding: '0 18px', borderRadius: 'var(--r-s, 8px)', font: 'inherit', cursor: 'pointer',
      border: '1px solid var(--rand, #3a3d42)', background: hoofd ? 'var(--messing, #c9a54a)' : 'var(--vlak-2, #1c1f25)',
      color: hoofd ? 'var(--op-messing, #14110a)' : 'var(--tekst, #e8e4da)', fontWeight: hoofd ? '600' : '400'
    }, tekst);
    b.type = 'button';
    b.addEventListener('click', e => { e.preventDefault(); fn(); });
    return b;
  }
  const minderBeweging = () => {
    try { return (w.S && w.S.inst && w.S.inst.beweging !== 'vol') || w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };

  // ---------------------------------------------------------------- geluid: één context, buffers vooraf (bij Start)
  let audio = null;
  const buffers = {};
  function geluidOpen() {
    try {
      const AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return;
      if (!audio) {
        audio = new AC({ latencyHint: 'interactive' });
        const maakBuf = (hz, ms, vorm) => {
          const n = Math.round(audio.sampleRate * ms / 1000), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0);
          for (let i = 0; i < n; i++) { const t = i / audio.sampleRate, env = Math.exp(-t * (vorm || 40)); d[i] = Math.sin(2 * Math.PI * hz * t) * env * 0.5; }
          return b;
        };
        buffers.druk = maakBuf(1400, 35, 90);
        buffers.raak = maakBuf(880, 120, 30);
        buffers.mis = maakBuf(180, 160, 20);
      }
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function geluid(naam) {
    try {
      const vol = w.S && w.S.inst && Array.isArray(w.S.inst.geluid) ? +w.S.inst.geluid[0] : 1;
      if (!audio || !buffers[naam] || !(vol > 0)) return;
      const bron = audio.createBufferSource(), g = audio.createGain();
      bron.buffer = buffers[naam]; g.gain.value = 0.6 * vol;
      bron.connect(g); g.connect(audio.destination); bron.start();
    } catch (e) { /* geluid mag nooit een fout geven */ }
  }

  // ---------------------------------------------------------------- het eigen personage
  function eigenSpec() {
    const P = w.OW && w.OW.Persoon;
    if (!P) throw new Error('MG: OW.Persoon ontbreekt (bundel kern)');
    const char = w.S && w.S.profiel ? w.S.profiel.char : null;
    return P.spec(char && typeof char === 'object' ? char : {});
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
    let correctie = null;
    const drukken = [];
    const opgeslagen = MG.correctie.lees();

    // -------------------------------------------- overlay
    const overlay = el('div', {
      position: 'fixed', inset: '0', zIndex: '50', display: 'flex', flexDirection: 'column',
      background: 'var(--achtergrond, #08090b)', color: 'var(--tekst, #e8e4da)', font: '16px/1.5 var(--font-tekst, system-ui, sans-serif)'
    });
    overlay.className = 'mg-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', def.titel || id);
    overlay.tabIndex = -1;
    const balk = el('div', { display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 16px', minHeight: '60px',
      borderBottom: '1px solid var(--rand, #2a2d33)' });
    const titel = el('h2', { margin: '0', fontSize: '18px', flex: '1 1 auto' }, def.titel || id);
    const hud = el('span', { fontVariantNumeric: 'tabular-nums' }, '');
    hud.className = 'mg-hud';
    const pauzeKnop = knop(TEKST.pauze, () => pauzeer('knop'));
    pauzeKnop.className = 'mg-pauzeknop';
    pauzeKnop.hidden = true;
    balk.append(titel, hud, pauzeKnop);

    const veld = el('div', { position: 'relative', flex: '1 1 auto', overflow: 'hidden', touchAction: 'none', userSelect: 'none',
      webkitUserSelect: 'none', webkitTouchCallout: 'none' });
    veld.className = 'mg-veld';
    veld.setAttribute('role', 'img');
    veld.setAttribute('aria-label', (def.uitleg && def.uitleg.tekst) || def.titel || id);
    const ring = el('div', { position: 'absolute', left: '0', top: '0', width: '88px', height: '88px', margin: '-44px 0 0 -44px',
      borderRadius: '50%', border: '3px solid var(--messing, #c9a54a)', opacity: '0', pointerEvents: 'none', willChange: 'transform, opacity' });
    ring.className = 'mg-ring';
    const melding = el('p', { position: 'absolute', left: '0', right: '0', bottom: '12%', margin: '0', textAlign: 'center',
      fontSize: '22px', fontWeight: '600', pointerEvents: 'none', willChange: 'transform, opacity' }, '');
    melding.className = 'mg-melding';
    veld.append(ring, melding);

    const scherm = el('div', { position: 'absolute', inset: '60px 0 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px', pointerEvents: 'none' });
    const paneel = el('div', { maxWidth: '420px', width: '100%', padding: '20px', borderRadius: 'var(--r-m, 12px)', pointerEvents: 'auto',
      background: 'var(--vlak, #14161b)', border: '1px solid var(--rand, #2a2d33)', display: 'flex', flexDirection: 'column', gap: '12px' });
    paneel.className = 'mg-paneel';
    scherm.append(paneel);
    overlay.append(balk, veld, scherm);
    doc.body.append(overlay);
    if (pagina) { pagina.inert = true; pagina.style.contentVisibility = 'hidden'; }
    MG.bezig = true;
    MG.stats.spellen++;

    function toonPaneel(kinderen, rol) {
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
      return P.sprites(spec, { H, rijen }).then(sp => { sprites = sp; persoon = tekenCtx.persoon = maakPersoon(spec, sp, rijen); return persoon; });
    }

    // -------------------------------------------- de simulatie (logica zonder DOM)
    function maakDeSim() {
      sim = MG.maakSim({
        def, id, tabelId, st, zaad, opties,
        venster: bron => MG.venster(st, bron, { gekalibreerd: !!(correctie && correctie[bron] && correctie[bron].gekalibreerd), ruw: !!MG.ruweKlok }),
        haken: {
          melding: (soort, waarde) => zegMelding(soort, waarde),
          geluid,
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
      melding.style.color = soort === 'precies' || soort === 'raak' ? 'var(--geld, #6fcf7f)' : soort === 'wacht' ? 'var(--tekst-2, #b9b4a8)' : 'var(--gezocht, #e0605a)';
      if (!minderBeweging() && melding.animate) melding.animate([{ opacity: 1, transform: 'scale(1.12)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' });
    }

    function tekenBeeld(a, tTeken) {
      if (!doek || !def.teken || !sim) return;
      tekenCtx.t = tTeken;
      doek.begin();
      def.teken.beeld(doek.g, sim.spel, a, tekenCtx);
      if (def.teken.hud) {
        const h = def.teken.hud(sim.spel, tekenCtx) || '';
        if (h !== hudTekst) { hudTekst = h; hud.textContent = h; }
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
      melding.style.color = 'var(--tekst-2, #b9b4a8)';
      if (melding.animate) {
        melding.animate(minderBeweging()
          ? [{ opacity: 0.4 }, { opacity: 1 }]
          : [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 180 });
      }
    }

    function druk(x) {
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
      pauze: () => { if (fase === 'spelen' || fase === 'aftellen' || fase === 'verder') pauzeer('toets'); }
    });

    // -------------------------------------------- pauze bij tabwissel, venster kwijt of weg
    const opZicht = () => { if (doc.hidden) pauzeer('tab'); };
    const opBlur = () => pauzeer('venster');
    const opWeg = () => pauzeer('weg');
    doc.addEventListener('visibilitychange', opZicht);
    w.addEventListener('blur', opBlur);
    w.addEventListener('pagehide', opWeg);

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
          if (sim) tekenBeeld(0, 0);
          wachtRaf = w.requestAnimationFrame(frame);
        } else { wachtRaf = 0; klaar(begin + ms); }
      };
      wachtRaf = w.requestAnimationFrame(frame);
    }
    function stopAftel() { if (wachtRaf) w.cancelAnimationFrame(wachtRaf); wachtRaf = 0; }

    // -------------------------------------------- fasen
    function toonUitleg() {
      fase = 'uitleg';
      const u = def.uitleg || {};
      const lijst = el('ul', { margin: '0', paddingLeft: '18px' });
      for (const [toets, wat] of (u.toetsen || [])) { const li = el('li', null); li.append(el('strong', null, toets), doc.createTextNode(': ' + wat)); lijst.append(li); }
      const startKnop = knop(TEKST.start, start, true);
      startKnop.className = 'mg-start';
      const rij = el('div', { display: 'flex', gap: '12px', flexWrap: 'wrap' });
      rij.append(startKnop, knop(TEKST.overslaan, () => stop('overgeslagen')));
      toonPaneel([el('p', { margin: '0' }, u.tekst || ''), lijst, rij]);
      startKnop.focus();
    }

    function start() {
      if (fase !== 'uitleg') return;
      geluidOpen();
      wilStart = true;
      fase = 'aftellen';
      pauzeKnop.hidden = false;
      const getal = el('p', { margin: '0', fontSize: '48px', fontWeight: '700', textAlign: 'center' }, '3');
      getal.className = 'mg-aftel';
      toonPaneel([getal], 'status');
      paneel.style.background = 'transparent';
      paneel.style.border = '0';
      overlay.focus();
      aftel(AFTEL_MS, n => { getal.textContent = String(n); }, eind => {
        if (!klaarVoorStart) { getal.textContent = ''; paneel.append(el('p', { margin: '0' }, TEKST.laden)); wachtOpKlaar(eind); return; }
        speelVanaf(eind);
      });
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
      paneel.style.background = 'var(--vlak, #14161b)';
      paneel.style.border = '1px solid var(--rand, #2a2d33)';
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
      verderKnop.className = 'mg-verder';
      const rij = el('div', { display: 'flex', gap: '12px', flexWrap: 'wrap' });
      rij.append(verderKnop, knop(TEKST.overslaan, () => stop('overgeslagen')), knop(TEKST.stoppen, () => stop('gestopt')));
      toonPaneel([el('h3', { margin: '0' }, TEKST.gepauzeerd), el('p', { margin: '0' }, TEKST.pauzeUitleg),
        el('p', { margin: '0', color: 'var(--tekst-2, #b9b4a8)' }, (def.uitleg && def.uitleg.tekst) || ''), rij]);
      verderKnop.focus();
    }

    function verder(was) {
      if (fase !== 'pauze') return;
      veld.style.visibility = '';
      pauzeKnop.hidden = false;
      overlay.focus();
      if (was === 'aftellen' || !lus) { fase = 'uitleg'; start(); return; }
      fase = 'verder';
      const getal = el('p', { margin: '0', fontSize: '48px', fontWeight: '700', textAlign: 'center' }, '1');
      getal.className = 'mg-aftel';
      toonPaneel([getal], 'status');
      paneel.style.background = 'transparent';
      paneel.style.border = '0';
      aftel(VERDER_MS, n => { getal.textContent = String(n); }, eind => {
        klok.pauzeTotaal += eind - pauzeBegin;          // speltijd stond stil vanaf de pauze tot het eind van het aftellen
        verbergPaneel();
        paneel.style.background = 'var(--vlak, #14161b)';
        paneel.style.border = '1px solid var(--rand, #2a2d33)';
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
      const r = sim.uitslag();
      const s = stats();
      // grove klok (Firefox met resistFingerprinting): alle tijdstempels op een raster van 16,7 ms → volgende spellen +8 ms
      const ts = drukken.filter(d => !d.los).map(d => d.ts);
      if (ts.length >= 5 && ts.every(x => { const m = x % (1000 / 60); return m < 0.5 || m > 1000 / 60 - 0.5; })) MG.ruweKlok = true;
      const nieuw = correctie ? MG.correctie.bijstellen(sim.timing, Object.fromEntries(Object.entries(correctie).map(([b, x]) => [b, x.ms])), opgeslagen) : null;
      if (nieuw) MG.correctie.bewaar(nieuw);
      const u = Object.assign({ ok: true, overslaan: false, score: r.s }, r, { stats: s });
      u.voorServer = {
        s: r.s, duur_ms: r.duur_ms, treffers: r.treffers, missers: r.missers, fouten: r.fouten, precies: r.precies, invoer: r.invoer,
        stats: { spel: tabelId, bron: s.bron, n: s.n_timing, fout_med: s.fout_med, fout_sd: s.fout_sd, fps: s.fps, correctie: s.correctie }
      };
      const tekstP = el('p', { margin: '0', fontSize: '18px' }, TEKST.uitslag(u, st.rondes));
      const verderKnop = knop(TEKST.verder, () => sluit(u), true);
      verderKnop.className = 'mg-klaar';
      verderKnop.disabled = typeof opties.naAfloop === 'function';
      toonPaneel([el('h3', { margin: '0' }, TEKST.klaar), tekstP, verderKnop], 'status');
      verderKnop.focus();
      if (typeof opties.naAfloop === 'function') {
        Promise.resolve().then(() => opties.naAfloop(u)).then(t => { if (t) tekstP.textContent = t; }, e => {
          if (w.OW && w.OW.fout) w.OW.fout(e, 'minigame na afloop');
          tekstP.textContent = TEKST.fout;
        }).then(() => { verderKnop.disabled = false; verderKnop.focus(); });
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
    toonUitleg();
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
    const delen = [];
    if (a.code && a.fout) delen.push(a.fout);
    delen.push(u.gelukt ? TEKST.gelukt : TEKST.mislukt);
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
            precies: uit.precies, invoer: uit.voorServer.invoer, stats: uit.voorServer.stats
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
        return tekstVoor(antwoord);
      }
    }, opties.speel || {}));
    return { u, antwoord, code: antwoord ? antwoord.code || null : null };
  };
})(globalThis);
