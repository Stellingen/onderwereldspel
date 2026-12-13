/* casino/spel-mijnenveld.js (M4-S Mijnenveld, ontwerp 07 v2 §2.5, §4.5 en §8): 5 × 5 kluisjes, 1 tot 24 bommen.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * De server trekt bij de start waar de bommen liggen en houdt dat bij zich: het zicht van een open ronde bevat alleen de
 * open vakjes, de vermenigvuldiger en de volgende stap. Elke keuze is één `actie` met `stap` (dubbel tikken stuurt dezelfde
 * stap: één vakje). Verversen midden in een ronde: de schil geeft de open ronde terug en het bord staat er weer zo.
 *
 * Beeld: één canvas (casino/bord.js) met een tafel onder een lamp en 25 stalen kluisjes; een kluisje tilt op, draait half
 * om terwijl het verzoek onderweg is (120 ms), en slaat dicht op de uitkomst: een edelsteen of een bom. Over het canvas
 * liggen 25 knoppen (toetsenbord, schermlezer, raakvlak 64 px). Regel boven het bord: "×1,95 · volgende ×2,53 · 72%
 * veilig"; de ladder toont de volgende vijf stappen; de balk heeft in een ronde altijd "Uitbetalen € …".
 * Een stil bord vraagt geen animatiebeelden: de lus draait alleen zolang er iets beweegt.
 *
 * Toetsen: pijltjes over het bord, Enter of spatie op een vakje opent het; elders is spatie de hoofdknop (beginnen of
 * uitbetalen), + en − de inzet, U = uitbetalen, W = willekeurig vakje, B = beginnen.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const { h } = OW;
  const geld = c => OW.geld.tekst(c, c % 100 ? { centen: true } : { soort: 'gewoon' });
  const maal = x100 => '×' + (x100 / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const N = 5, VAKKEN = 25;
  const FLIP_HALF = 120, FLIP_REST = 260, VEER = 170;

  C.spel('mijnenveld', { maak });
  const BAK = new Map();                    // sprites per maat en dpr, blijven tussen twee keer openen

  // eigen geluiden via de casinogeluidslaag (als die ze kent), anders de vaste namen
  const KLANK = {
    'mv.til': (t, o, g) => { g.geruis(t, 0.05, { freq: 900, q: 1.5, sterkte: 0.22 }); g.toon(t, 180, 0.08, { vorm: 'triangle', sterkte: 0.12 }); },
    'mv.edel': (t, o, g) => { const f = 880 * Math.pow(1.06, (o && o.k) || 0); g.toon(t, f, 0.35, { vorm: 'sine', sterkte: 0.13 }); g.toon(t + 0.04, f * 1.5, 0.3, { vorm: 'sine', sterkte: 0.06 }); g.geruis(t, 0.04, { freq: 6000, q: 4, sterkte: 0.08 }); },
    'mv.bom': (t, o, g) => { g.geruis(t, 0.9, { soort: 'lowpass', freq: 700, sterkte: 0.5, aan: 0.004 }); g.toon(t, 90, 0.7, { vorm: 'sine', naar: 35, sterkte: 0.4 }); g.geruis(t + 0.02, 0.25, { freq: 2400, q: 0.8, sterkte: 0.18 }); },
    'mv.lont': (t, o, g) => { g.geruis(t, 0.12, { freq: 5200, q: 2, sterkte: 0.08 }); },
    'mv.dicht': (t, o, g) => { g.geruis(t, 0.03, { freq: 1800, q: 3, sterkte: 0.1 }); }
  };
  const TERUG = { 'mv.til': 'weg', 'mv.edel': 'bal', 'mv.bom': 'draai', 'mv.lont': 'weg', 'mv.dicht': 'weg' };
  let aangemeld = false;
  function meldKlanken() {
    if (aangemeld || typeof C.geluid.klank !== 'function') return;
    for (const n in KLANK) C.geluid.klank(n, KLANK[n]);
    aangemeld = true;
  }

  function maak(schil) {
    meldKlanken();
    const P = C.data.v1.mijnenveld;
    const M = C.motoren.motor('mijnenveld', 1);
    const vk = schil.voorkeur();
    const eigen = typeof C.geluid.klank === 'function';
    const klank = (n, o) => schil.geluid.speel(eigen ? n : TERUG[n], o);
    const klankOp = (n, tPerf, o) => schil.geluid.plan(eigen ? n : TERUG[n], tPerf, o);
    const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);

    // ---------------------------------------------------------------- toestand
    let fase = 'rust';                     // rust · spel · klaar
    let bezig = false;                     // een verzoek onderweg (start of actie)
    let ronde = null;                      // laatste Ronde van de server
    let bommen = Number.isSafeInteger(vk.bommen) && vk.bommen >= 1 && vk.bommen <= 24 ? vk.bommen : 3;
    let inzet = Number.isSafeInteger(vk.inzet) ? vk.inzet : 0;
    let focusVak = 12;
    const vak = [];                        // per vakje: {staat: 'dicht'|'edel'|'bom'|'raak'|'leeg', dim, anim}

    for (let i = 0; i < VAKKEN; i++) vak.push({ staat: 'dicht', dim: false, anim: null });

    // ---------------------------------------------------------------- grenzen en inzet
    function limieten() {
      let l = schil.limieten();
      if (!l) {
        try {
          const xp = (w.T && w.T.tegoed && w.T.tegoed.xp) || 0;
          l = C.data.limieten(Math.max(OW.regels.rangen.stand(xp).rang, 2), OW.regels.lid.tier((w.T && w.T.tier) || 0));
        } catch (e) { l = { minInzet: 100, maxInzet: { mijnenveld: 1000 } }; }
      }
      return { min: l.minInzet, max: l.maxInzet.mijnenveld };
    }
    function treden() {
      const L = limieten();
      const uit = C.data.LADDER.map(e => e * 100).filter(c => c >= L.min && c <= L.max);
      return uit.length ? uit : [L.min];
    }
    function zetInzet(c) {
      const t = treden();
      if (!t.includes(c)) c = t.filter(x => x <= c).pop() || t[0];
      inzet = c; vk.inzet = c;
    }
    zetInzet(inzet || treden()[0]);   // begin op de laagste inzet, zoals elk spel

    // ---------------------------------------------------------------- opbouw
    const knoppen = [];
    for (let i = 0; i < VAKKEN; i++) knoppen.push(h`<button type="button" class="mv__vak" data-vak="${i}" style="--r:${Math.floor(i / N) + 1};--k:${i % N + 1}" tabindex="${i === focusVak ? 0 : -1}"></button>`);
    OW.morph(schil.veld, h`<div class="mv" data-fase="rust">
      <div class="mv__zaal" aria-hidden="true"><span class="mv__lamp"></span></div>
      <div class="mv__links">
        <p class="mv__regel" data-regel aria-live="off"></p>
        <div class="mv__bord" data-bord>
          <canvas class="mv__doek" data-doek></canvas>
          <div class="mv__raster" role="grid" aria-label="Mijnenveld, 5 bij 5" data-raster>${knoppen}</div>
          <div class="mv__uitslag" data-uitslag hidden></div>
        </div>
      </div>
      <div class="mv__rechts">
        <fieldset class="mv__bommen" data-bommenkeus>
          <legend>Bommen</legend>
          <div class="mv__snel">${P.snelkeuze.map(n => h`<button type="button" class="mv__chip" data-bom="${n}" aria-pressed="false">${n}</button>`)}</div>
          <div class="mv__stel"><button type="button" class="mv__stap" data-mv="min" aria-label="Eén bom minder">−</button>
            <output class="mv__aantal getal" data-aantal></output><button type="button" class="mv__stap" data-mv="plus" aria-label="Eén bom meer">+</button></div>
        </fieldset>
        <div class="mv__ladderblok"><h2 class="mv__kop">Volgende stappen</h2><ol class="mv__ladder" data-ladder aria-label="Volgende vermenigvuldigers"></ol></div>
      </div>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="mv-balk">
      <div class="mv-balk__inzet" data-rust>
        <button type="button" class="mv-balk__stap" data-mv="lager" aria-label="Lagere inzet">−</button>
        <p class="mv-balk__bedrag"><span>Inzet</span><b class="getal" data-inzet></b></p>
        <button type="button" class="mv-balk__stap" data-mv="hoger" aria-label="Hogere inzet">+</button>
      </div>
      <button type="button" class="mv-balk__knop" data-mv="willekeurig" data-spel>Willekeurig</button>
      <button type="button" class="knop knop--hoofd knop--groot mv-balk__hoofd" data-mv="hoofd"><span class="mv-balk__woord" data-woord>Beginnen</span><span class="mv-balk__geld getal" data-hoofdgeld></span><span class="mv-balk__ring" aria-hidden="true"></span></button>
    </div>`.html);

    const q = s => schil.veld.querySelector(s);
    const el = {
      mv: q('.mv'), regel: q('[data-regel]'), bord: q('[data-bord]'), doek: q('[data-doek]'), raster: q('[data-raster]'), uitslag: q('[data-uitslag]'),
      ladder: q('[data-ladder]'), aantal: q('[data-aantal]'), keus: q('[data-bommenkeus]'),
      inzet: schil.balk.querySelector('[data-inzet]'), hoofd: schil.balk.querySelector('[data-mv="hoofd"]'), woord: schil.balk.querySelector('[data-woord]'),
      hoofdGeld: schil.balk.querySelector('[data-hoofdgeld]'), wk: schil.balk.querySelector('[data-mv="willekeurig"]'),
      rust: schil.balk.querySelector('[data-rust]'),
      lager: schil.balk.querySelector('[data-mv="lager"]'), hoger: schil.balk.querySelector('[data-mv="hoger"]')
    };
    const knop = i => el.raster.children[i];

    // ---------------------------------------------------------------- het bord tekenen
    const MAAT = () => (breed() ? 500 : Math.min(358, Math.max(280, (w.innerWidth || 390) - 32)));
    let S = MAAT();
    el.bord.style.setProperty('--mv-maat', S + 'px');
    let G = null;                                        // geometrie: pad, gat, tegel
    function geo() { const pad = Math.round(S * 0.035), gat = Math.round(S * 0.022); return { pad, gat, T: (S - 2 * pad - 4 * gat) / N }; }
    const brd = C.bord(el.doek, { breed: S, hoog: S, update, teken, naarEind: () => naarEind(), opMaatWissel: () => bakNu() });
    let spr = null;

    function rond(x, a, b, c, d, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + c, b, a + c, b + d, r); x.arcTo(a + c, b + d, a, b + d, r); x.arcTo(a, b + d, a, b, r); x.arcTo(a, b, a + c, b, r); x.closePath(); }
    function zetRaster() { el.bord.style.setProperty('--mv-pad', G.pad + 'px'); el.bord.style.setProperty('--mv-gat', G.gat + 'px'); }
    function bak() {
      G = geo();
      zetRaster();
      const { T } = G;
      // ---- basis: tafel onder een lamp, messing rand, vilt met nerf, licht van linksboven
      const bb = brd.doek(S, S), x = bb.ctx;
      x.fillStyle = '#0B0E10'; x.fillRect(0, 0, S, S);
      const rand = x.createLinearGradient(0, 0, S, S);
      rand.addColorStop(0, '#E8C46A'); rand.addColorStop(0.35, '#A87A2A'); rand.addColorStop(1, '#4A320E');
      rond(x, 0, 0, S, S, S * 0.05); x.fillStyle = rand; x.fill();
      rond(x, S * 0.012, S * 0.012, S * 0.976, S * 0.976, S * 0.042); x.fillStyle = '#2A1C08'; x.fill();
      const vilt = x.createRadialGradient(S * 0.38, S * 0.3, S * 0.05, S * 0.5, S * 0.5, S * 0.78);
      vilt.addColorStop(0, '#1F4A3A'); vilt.addColorStop(0.5, '#123327'); vilt.addColorStop(1, '#081812');
      rond(x, S * 0.02, S * 0.02, S * 0.96, S * 0.96, S * 0.036); x.fillStyle = vilt; x.fill();
      // nerf in het vilt (vast patroon, geen toeval)
      let z = 0x9E3779B1;
      const rnd = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) / 4294967296; };
      for (let i = 0; i < 900; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)'; x.fillRect(S * 0.03 + rnd() * S * 0.94, S * 0.03 + rnd() * S * 0.94, 1, 1); }
      // glimlicht op de messing rand, linksboven
      x.strokeStyle = 'rgba(255,240,200,.55)'; x.lineWidth = Math.max(1, S * 0.005); x.lineCap = 'round';
      x.beginPath(); x.moveTo(S * 0.06, S * 0.008); x.lineTo(S * 0.5, S * 0.008); x.stroke();
      x.beginPath(); x.moveTo(S * 0.008, S * 0.06); x.lineTo(S * 0.008, S * 0.42); x.stroke();
      // putjes waar de kluisjes in liggen
      for (let i = 0; i < VAKKEN; i++) {
        const [px, py] = pos(i);
        rond(x, px - 1, py - 1, T + 2, T + 2, T * 0.16); x.fillStyle = 'rgba(0,0,0,.42)'; x.fill();
        rond(x, px + 1, py + 1, T, T, T * 0.15); x.fillStyle = 'rgba(255,255,255,.04)'; x.fill();
      }
      const bc = brd.basis.getContext('2d'); bc.setTransform(1, 0, 0, 1, 0, 0); bc.drawImage(bb.doek, 0, 0); stilSleutel = '';

      // ---- sprites van één kluisje: rand van 8 px voor de schaduw en de til
      const R = T * 0.15;
      const nieuw = () => brd.doek(T, T);
      const dicht = nieuw(), d = dicht.ctx;
      const staal = d.createLinearGradient(0, 0, T, T);
      staal.addColorStop(0, '#6C7A86'); staal.addColorStop(0.45, '#3D4853'); staal.addColorStop(1, '#1E252C');
      rond(d, 0, 0, T, T, R); d.fillStyle = '#12171C'; d.fill();
      rond(d, T * 0.03, T * 0.03, T * 0.94, T * 0.94, R * 0.9); d.fillStyle = staal; d.fill();
      // afgeschuinde rand: licht linksboven, donker rechtsonder
      d.lineWidth = Math.max(1, T * 0.035);
      d.strokeStyle = 'rgba(220,235,245,.55)'; d.beginPath(); d.moveTo(T * 0.1, T * 0.06); d.lineTo(T * 0.9, T * 0.06); d.moveTo(T * 0.06, T * 0.1); d.lineTo(T * 0.06, T * 0.88); d.stroke();
      d.strokeStyle = 'rgba(0,0,0,.45)'; d.beginPath(); d.moveTo(T * 0.12, T * 0.94); d.lineTo(T * 0.92, T * 0.94); d.moveTo(T * 0.94, T * 0.12); d.lineTo(T * 0.94, T * 0.9); d.stroke();
      // ingedrukt paneel met slotplaat
      rond(d, T * 0.2, T * 0.2, T * 0.6, T * 0.6, R * 0.6);
      const paneel = d.createLinearGradient(0, T * 0.2, 0, T * 0.8); paneel.addColorStop(0, '#2A333C'); paneel.addColorStop(1, '#46525E');
      d.fillStyle = paneel; d.fill();
      d.strokeStyle = 'rgba(0,0,0,.5)'; d.lineWidth = Math.max(1, T * 0.025); d.stroke();
      // messing ruit in het midden (het embleem)
      d.beginPath(); d.moveTo(T * 0.5, T * 0.33); d.lineTo(T * 0.64, T * 0.5); d.lineTo(T * 0.5, T * 0.67); d.lineTo(T * 0.36, T * 0.5); d.closePath();
      const mes = d.createLinearGradient(T * 0.36, T * 0.33, T * 0.64, T * 0.67); mes.addColorStop(0, '#F6D27A'); mes.addColorStop(0.5, '#C08A2A'); mes.addColorStop(1, '#6E4A0E');
      d.fillStyle = mes; d.fill(); d.strokeStyle = '#3E2A08'; d.lineWidth = Math.max(1, T * 0.018); d.stroke();
      d.fillStyle = 'rgba(255,248,220,.75)'; d.beginPath(); d.moveTo(T * 0.5, T * 0.36); d.lineTo(T * 0.58, T * 0.47); d.lineTo(T * 0.5, T * 0.47); d.closePath(); d.fill();
      // klinknagels in de hoeken
      for (const [a, b] of [[0.13, 0.13], [0.87, 0.13], [0.13, 0.87], [0.87, 0.87]]) {
        d.beginPath(); d.arc(T * a, T * b, T * 0.035, 0, Math.PI * 2); d.fillStyle = '#1A2027'; d.fill();
        d.beginPath(); d.arc(T * a - T * 0.008, T * b - T * 0.008, T * 0.022, 0, Math.PI * 2); d.fillStyle = '#A9B6C2'; d.fill();
      }

      // ---- open: fluweel met een edelsteen
      const edel = nieuw(), e = edel.ctx;
      rond(e, 0, 0, T, T, R); e.fillStyle = '#2A1606'; e.fill();
      const goud = e.createLinearGradient(0, 0, T, T); goud.addColorStop(0, '#F6D27A'); goud.addColorStop(0.5, '#B9851F'); goud.addColorStop(1, '#5A3A08');
      rond(e, T * 0.03, T * 0.03, T * 0.94, T * 0.94, R * 0.9); e.fillStyle = goud; e.fill();
      const fl = e.createRadialGradient(T * 0.4, T * 0.35, T * 0.05, T * 0.5, T * 0.5, T * 0.6); fl.addColorStop(0, '#5C1830'); fl.addColorStop(1, '#22060F');
      rond(e, T * 0.1, T * 0.1, T * 0.8, T * 0.8, R * 0.7); e.fillStyle = fl; e.fill();
      // slagschaduw van de steen naar rechtsonder
      gemVorm(e, T * 0.55, T * 0.56, T * 0.3); e.fillStyle = 'rgba(0,0,0,.45)'; e.fill();
      steen(e, T * 0.5, T * 0.5, T * 0.3);

      // ---- bom op een zwartgeblakerde plaat (raak = rood gloeiend)
      const bomSpr = (raak) => {
        const s = nieuw(), b = s.ctx;
        rond(b, 0, 0, T, T, R); b.fillStyle = raak ? '#3A0A08' : '#120C0C'; b.fill();
        const pl = b.createRadialGradient(T * 0.5, T * 0.55, T * 0.05, T * 0.5, T * 0.5, T * 0.7);
        if (raak) { pl.addColorStop(0, '#F2A452'); pl.addColorStop(0.35, '#C2321E'); pl.addColorStop(1, '#3A0A08'); }
        else { pl.addColorStop(0, '#3A2E2A'); pl.addColorStop(1, '#140E0D'); }
        rond(b, T * 0.04, T * 0.04, T * 0.92, T * 0.92, R * 0.9); b.fillStyle = pl; b.fill();
        b.beginPath(); b.arc(T * 0.56, T * 0.6, T * 0.24, 0, Math.PI * 2); b.fillStyle = 'rgba(0,0,0,.5)'; b.fill();
        const bol = b.createRadialGradient(T * 0.42, T * 0.44, T * 0.02, T * 0.5, T * 0.56, T * 0.26);
        bol.addColorStop(0, '#6E7880'); bol.addColorStop(0.35, '#262C31'); bol.addColorStop(1, '#07090B');
        b.beginPath(); b.arc(T * 0.5, T * 0.56, T * 0.24, 0, Math.PI * 2); b.fillStyle = bol; b.fill();
        b.strokeStyle = raak ? 'rgba(255,170,90,.7)' : 'rgba(150,175,190,.35)'; b.lineWidth = Math.max(1, T * 0.02);
        b.beginPath(); b.arc(T * 0.5, T * 0.56, T * 0.235, Math.PI * 0.15, Math.PI * 0.75); b.stroke();
        b.fillStyle = '#2C3237'; b.fillRect(T * 0.56, T * 0.26, T * 0.12, T * 0.1);
        b.strokeStyle = '#C9A46A'; b.lineWidth = Math.max(1, T * 0.03); b.lineCap = 'round';
        b.beginPath(); b.moveTo(T * 0.62, T * 0.27); b.quadraticCurveTo(T * 0.72, T * 0.12, T * 0.82, T * 0.18); b.stroke();
        vonk(b, T * 0.83, T * 0.17, T * 0.1);
        b.beginPath(); b.arc(T * 0.42, T * 0.47, T * 0.05, 0, Math.PI * 2); b.fillStyle = 'rgba(255,255,255,.5)'; b.fill();
        return s.doek;
      };
      const schaduw = brd.doek(T, T);
      rond(schaduw.ctx, 0, 0, T, T, R); schaduw.ctx.fillStyle = 'rgba(0,0,0,.55)'; schaduw.ctx.fill();
      const flits = brd.doek(T * 2, T * 2), f = flits.ctx;
      const fg = f.createRadialGradient(T, T, 0, T, T, T); fg.addColorStop(0, 'rgba(255,246,200,1)'); fg.addColorStop(0.3, 'rgba(255,170,60,.85)'); fg.addColorStop(0.7, 'rgba(200,40,20,.35)'); fg.addColorStop(1, 'rgba(120,10,10,0)');
      f.fillStyle = fg; f.fillRect(0, 0, T * 2, T * 2);
      const glans = brd.doek(T, T), gl = glans.ctx;
      vonk(gl, T / 2, T / 2, T * 0.32, '#FFFFFF');
      spr = { dicht: dicht.doek, edel: edel.doek, bom: bomSpr(false), raak: bomSpr(true), schaduw: schaduw.doek, flits: flits.doek, glans: glans.doek };
    }
    // edelsteen: smaragdslijpsel met facetten in drie tonen en een randlicht
    function gemVorm(x, cx, cy, r) {
      x.beginPath();
      x.moveTo(cx - r * 0.55, cy - r); x.lineTo(cx + r * 0.55, cy - r); x.lineTo(cx + r, cy - r * 0.35); x.lineTo(cx + r, cy + r * 0.35);
      x.lineTo(cx + r * 0.55, cy + r); x.lineTo(cx - r * 0.55, cy + r); x.lineTo(cx - r, cy + r * 0.35); x.lineTo(cx - r, cy - r * 0.35); x.closePath();
    }
    function steen(x, cx, cy, r) {
      gemVorm(x, cx, cy, r); x.fillStyle = '#0F6E4A'; x.fill();
      const vlak = (pts, kleur) => { x.beginPath(); x.moveTo(cx + pts[0][0] * r, cy + pts[0][1] * r); for (const p of pts.slice(1)) x.lineTo(cx + p[0] * r, cy + p[1] * r); x.closePath(); x.fillStyle = kleur; x.fill(); };
      vlak([[-0.55, -1], [0.55, -1], [0.35, -0.6], [-0.35, -0.6]], '#7FF0BE');             // boven: licht
      vlak([[-1, -0.35], [-0.55, -1], [-0.35, -0.6], [-0.6, -0.25]], '#4FD49A');            // linksboven
      vlak([[-1, -0.35], [-0.6, -0.25], [-0.6, 0.25], [-1, 0.35]], '#2FB07A');              // links
      vlak([[1, -0.35], [0.55, -1], [0.35, -0.6], [0.6, -0.25]], '#1A8A5C');
      vlak([[1, -0.35], [0.6, -0.25], [0.6, 0.25], [1, 0.35]], '#0B5A3B');                  // rechts: schaduw
      vlak([[-0.55, 1], [0.55, 1], [0.35, 0.6], [-0.35, 0.6]], '#07402A');                  // onder: diep
      vlak([[-1, 0.35], [-0.6, 0.25], [-0.35, 0.6], [-0.55, 1]], '#126F4A');
      vlak([[1, 0.35], [0.6, 0.25], [0.35, 0.6], [0.55, 1]], '#08452E');
      vlak([[-0.6, -0.25], [-0.35, -0.6], [0.35, -0.6], [0.6, -0.25], [0.6, 0.25], [0.35, 0.6], [-0.35, 0.6], [-0.6, 0.25]], '#18A56E');
      vlak([[-0.45, -0.2], [-0.2, -0.45], [0.05, -0.45], [-0.45, 0.05]], 'rgba(220,255,240,.55)');  // glimlicht
      gemVorm(x, cx, cy, r); x.strokeStyle = '#04301F'; x.lineWidth = Math.max(1, r * 0.06); x.stroke();
      x.strokeStyle = 'rgba(190,255,225,.7)'; x.lineWidth = Math.max(1, r * 0.05);                     // randlicht
      x.beginPath(); x.moveTo(cx - r, cy - r * 0.3); x.lineTo(cx - r * 0.55, cy - r * 0.96); x.lineTo(cx + r * 0.5, cy - r * 0.96); x.stroke();
    }
    function vonk(x, cx, cy, r, kleur) {
      x.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.32 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.closePath(); x.fillStyle = kleur || '#FFD36A'; x.fill();
      x.beginPath(); x.arc(cx, cy, r * 0.28, 0, Math.PI * 2); x.fillStyle = '#FFFFFF'; x.fill();
    }
    function pos(i) { const { pad, gat, T } = G; return [pad + (i % N) * (T + gat), pad + Math.floor(i / N) * (T + gat)]; }

    // ---------------------------------------------------------------- beweging (alles uit de klok)
    const deeltjes = [];                   // {t0, x, y, vx, vy, r, kleur, duur}
    let schok = null;                      // {t0}
    function tilOp(i, t) { vak[i].anim = { soort: 'til', t0: t }; }
    function landt(i, staat, t, wacht) { const a = vak[i].anim; vak[i].anim = { soort: 'land', t0: t + (wacht || 0), naar: staat, van: a && a.soort === 'til' ? Math.min(1, (t - a.t0) / FLIP_HALF) : 0 }; }
    function update(klok) {
      let beweegt = false;
      for (let i = 0; i < VAKKEN; i++) {
        const a = vak[i].anim;
        if (!a) continue;
        if (a.soort === 'til') { beweegt = true; continue; }
        if (klok - a.t0 >= FLIP_REST + VEER) { vak[i].staat = a.naar; vak[i].anim = null; continue; }
        beweegt = true;
        if (!a.wissel && klok - a.t0 >= FLIP_REST * 0.4) { a.wissel = true; vak[i].staat = a.naar; geland(i, a, klok); }
      }
      for (let k = deeltjes.length - 1; k >= 0; k--) if (klok - deeltjes[k].t0 > deeltjes[k].duur) deeltjes.splice(k, 1);
      if (deeltjes.length) beweegt = true;
      if (schok && klok - schok.t0 > 520) schok = null;
      if (schok) beweegt = true;
      return beweegt;
    }
    function geland(i, a, klok) {
      const [px, py] = pos(i), T = G.T, cx = px + T / 2, cy = py + T / 2;
      if (a.naar === 'edel' && !vak[i].dim) {
        for (let k = 0; k < 7; k++) { const h0 = (i * 7 + k) * 2.39996; deeltjes.push({ t0: klok, x: cx, y: cy, vx: Math.cos(h0) * (0.05 + (k % 3) * 0.02), vy: Math.sin(h0) * 0.06 - 0.05, r: T * (0.05 + (k % 2) * 0.03), kleur: k % 2 ? '#F6D27A' : '#BFFFE4', duur: 520, soort: 'vonk' }); }
      }
      if (a.naar === 'raak') {
        schok = { t0: klok };
        deeltjes.push({ t0: klok, x: cx, y: cy, duur: 560, soort: 'flits', r: T });
        for (let k = 0; k < 14; k++) { const h0 = k * 0.4488 + 0.2; const v = 0.12 + (k % 4) * 0.05; deeltjes.push({ t0: klok, x: cx, y: cy, vx: Math.cos(h0) * v, vy: Math.sin(h0) * v - 0.08, r: T * (0.04 + (k % 3) * 0.025), kleur: k % 3 ? '#2A2A2A' : '#F2A452', duur: 700, soort: 'brok' }); }
        try { el.bord.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-5px)' }, { transform: 'translate(-4px,3px)' }, { transform: 'translate(2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 420, easing: 'ease-out' }); } catch (e) { /* oud */ }
      }
    }
    // De vakjes die stil liggen staan samen met de basis op één eigen doek (stil); per beeld alleen dat doek en de vakjes die
    // bewegen. Het stille doek wordt opnieuw getekend als de stand van een stil vakje verandert (sleutel).
    let stilDoek = null, stilSleutel = '';
    function stilSleutelNu() {
      let k = brd.basis.width + 'x' + brd.basis.height + ':';
      for (let i = 0; i < VAKKEN; i++) { const v = vak[i]; k += v.anim ? '*' : (v.staat[0] + (v.dim ? 'd' : '')); }
      return k;
    }
    function teken(x) {
      if (!spr) { brd.tekenBasis(); return; }
      const klok = brd.klok();
      const sl = stilSleutelNu();
      if (!stilDoek || stilDoek.width !== brd.basis.width || stilDoek.height !== brd.basis.height || sl !== stilSleutel) {
        if (!stilDoek || stilDoek.width !== brd.basis.width || stilDoek.height !== brd.basis.height) stilDoek = C.bord.nieuwDoek(brd.basis.width, brd.basis.height);
        const sc = stilDoek.getContext('2d');
        sc.setTransform(1, 0, 0, 1, 0, 0); sc.drawImage(brd.basis, 0, 0);
        sc.setTransform(brd.dpr, 0, 0, brd.dpr, 0, 0);
        for (let i = 0; i < VAKKEN; i++) if (!vak[i].anim) tekenVak(sc, i, klok);
        stilSleutel = sl;
      }
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(stilDoek, 0, 0); x.setTransform(brd.dpr, 0, 0, brd.dpr, 0, 0);
      for (let i = 0; i < VAKKEN; i++) if (vak[i].anim) tekenVak(x, i, klok);
      tekenDeeltjes(x, klok);
    }
    function tekenVak(x, i, klok) {
      const T = G.T;
      {
        const v = vak[i], [px, py] = pos(i);
        let til = 0, sx = 1, staat = v.staat;
        const a = v.anim;
        if (a && a.soort === 'til') {
          const u = Math.min(1, (klok - a.t0) / FLIP_HALF);
          til = u; sx = Math.cos(u * Math.PI / 2 * 0.92);
          if (u >= 1) sx = 0.13 + Math.sin((klok - a.t0) / 70) * 0.05;          // hangt op zijn kant terwijl het antwoord onderweg is
        } else if (a && a.soort === 'land') {
          const t = klok - a.t0;
          if (t < 0) { staat = 'dicht'; }
          else if (t < FLIP_REST) {
            // eerst de rug verder op zijn kant (40%), dan het gezicht naar boven terwijl hij zakt (60%)
            const u = t / FLIP_REST;
            if (u < 0.4) {
              const p = u / 0.4, van = a.van * 0.92;
              sx = Math.cos((van + (1 - van) * p) * Math.PI / 2);
              staat = 'dicht';
              til = a.van ? 1 : p;
            } else {
              const p = (u - 0.4) / 0.6;
              sx = Math.sin(p * Math.PI / 2);
              til = 1 - p * p;
            }
            sx = Math.max(0.04, sx);
          } else {
            const u = (t - FLIP_REST) / VEER;
            til = -Math.sin(u * Math.PI) * 0.35 * (1 - u);                   // inzakken en terugveren: gewicht
          }
        }
        const sch = 0.06 * T + til * 0.12 * T;
        const schaal = 1 + til * 0.08;
        const cx = px + T / 2, cy = py + T / 2;
        const sp = staat === 'edel' ? spr.edel : staat === 'bom' ? spr.bom : staat === 'raak' ? spr.raak : spr.dicht;
        x.globalAlpha = v.dim ? 0.38 : 1;
        // slagschaduw naar rechtsonder, groter als hij opgetild is
        x.globalAlpha *= 0.65 - til * 0.2;
        x.drawImage(spr.schaduw, cx - T * sx * schaal / 2 + sch, cy - T * schaal / 2 + sch, T * sx * schaal, T * schaal);
        x.globalAlpha = v.dim ? 0.38 : 1;
        x.drawImage(sp, cx - T * sx * schaal / 2 - til * 2, cy - T * schaal / 2 - til * 3, T * sx * schaal, T * schaal);
        x.globalAlpha = 1;
      }
    }
    function tekenDeeltjes(x, klok) {
      for (const d of deeltjes) {
        const t = klok - d.t0, u = t / d.duur;
        if (t < 0) continue;
        if (d.soort === 'flits') {
          x.globalAlpha = Math.max(0, 1 - u); const r = d.r * (0.6 + u * 1.6);
          x.drawImage(spr.flits, d.x - r, d.y - r, r * 2, r * 2);
          x.globalAlpha = Math.max(0, 0.7 - u); x.strokeStyle = '#FFE3A0'; x.lineWidth = 3 * (1 - u) + 1;
          x.beginPath(); x.arc(d.x, d.y, d.r * (0.4 + u * 2.2), 0, Math.PI * 2); x.stroke();
          x.globalAlpha = 1; continue;
        }
        const px = d.x + d.vx * t, py = d.y + d.vy * t + 0.00035 * t * t;
        x.globalAlpha = Math.max(0, 1 - u);
        if (d.soort === 'vonk') { const r = d.r * (1 - u * 0.5); x.drawImage(spr.glans, px - r, py - r, r * 2, r * 2); }
        else { x.fillStyle = d.kleur; x.fillRect(px - d.r / 2, py - d.r / 2, d.r, d.r); }
        x.globalAlpha = 1;
      }
    }
    function naarEind() {
      for (let i = 0; i < VAKKEN; i++) { const a = vak[i].anim; if (a && a.soort === 'land') { vak[i].staat = a.naar; vak[i].anim = null; } }
      deeltjes.length = 0; schok = null;
      stil();
    }
    function stil() { if (!brd.loopt()) teken(brd.ctx); }
    function beweeg() { if (!brd.loopt()) brd.start(); }

    // ---------------------------------------------------------------- tekst, ladder en balk
    function k() { return ronde && ronde.zicht && Array.isArray(ronde.zicht.open) ? ronde.zicht.open.length : 0; }
    function mNu() { return ronde && ronde.zicht && ronde.zicht.m ? ronde.zicht.m : bommen; }
    function uitNu() { return k() > 0 ? M.uitNa(P, ronde.inzet, mNu(), k()) : 0; }
    function tekenTekst() {
      el.mv.setAttribute('data-fase', fase);
      const m = mNu(), kk = k();
      const lad = M.ladder(P, m);
      if (fase === 'spel') {
        const x = kk ? ronde.zicht.x : 100;
        const volg = ronde.zicht.volgende;
        const veilig = Math.round((VAKKEN - m - kk) / (VAKKEN - kk) * 100);
        el.regel.replaceChildren();
        el.regel.append(spanM('mv__nu', maal(x)), document.createTextNode(volg ? ` · volgende ${maal(volg)} · ${veilig}% veilig` : ' · alles open'));
      } else if (fase === 'klaar' && ronde) {
        const z = ronde.zicht || {};
        el.regel.textContent = z.bom != null ? `Bom na ${kk} ${kk === 1 ? 'vakje' : 'vakjes'} · ${m} ${m === 1 ? 'bom' : 'bommen'}` : `Uitbetaald op ${maal(z.x || 100)} · ${kk} ${kk === 1 ? 'vakje' : 'vakjes'} open`;
      } else if (fase === 'rust') {
        el.regel.textContent = `${m} ${m === 1 ? 'bom' : 'bommen'} · eerste vakje ${maal(lad[0].getoond)} · ${Math.round((VAKKEN - m) / VAKKEN * 100)}% veilig`;
      }
      // ladder: de volgende vijf stappen; de stap waar je nu staat licht op
      const begin = Math.max(0, Math.min(kk, lad.length - 5) - (kk > 0 && fase !== 'rust' ? 1 : 0));
      const stukken = lad.slice(begin, begin + 5);
      while (el.ladder.children.length < 5) el.ladder.append(document.createElement('li'));
      for (let i = 0; i < 5; i++) {
        const li = el.ladder.children[i], s = stukken[i];
        li.hidden = !s;
        if (!s) continue;
        const tekst = maal(s.getoond);
        if (li.textContent !== tekst) li.textContent = tekst;
        li.className = 'mv__trede' + (s.k === kk && fase !== 'rust' ? ' is-nu' : s.k === kk + 1 && fase === 'spel' ? ' is-volgende' : s.k < kk ? ' is-gehaald' : '');
        li.setAttribute('aria-label', `stap ${s.k}: ${tekst}`);
      }
      // keuze bommen
      for (const b of el.keus.querySelectorAll('[data-bom]')) b.setAttribute('aria-pressed', +b.getAttribute('data-bom') === bommen ? 'true' : 'false');
      el.aantal.textContent = String(bommen);
      el.keus.disabled = fase === 'spel' || bezig;
      // balk
      el.inzet.textContent = geld(inzet);
      const t = treden();
      el.lager.disabled = fase === 'spel' || inzet <= t[0];
      el.hoger.disabled = fase === 'spel' || inzet >= t[t.length - 1];
      el.wk.hidden = fase !== 'spel';
      el.rust.hidden = fase === 'spel';
      if (fase === 'spel') {
        const u = uitNu();
        el.woord.textContent = kk ? 'Uitbetalen' : 'Kies een vakje';
        el.hoofdGeld.textContent = kk ? geld(u) : '';
        el.hoofd.disabled = !kk;
        el.hoofd.classList.add('is-uit');
      } else {
        el.woord.textContent = 'Beginnen';
        el.hoofdGeld.textContent = geld(inzet);
        el.hoofd.disabled = false;
        el.hoofd.classList.remove('is-uit');
      }
      for (let i = 0; i < VAKKEN; i++) {
        const b = knop(i), v = vak[i];
        const r = Math.floor(i / N) + 1, kol = i % N + 1;
        const wat = v.staat === 'edel' ? (v.dim ? 'veilig, niet geopend' : 'open, edelsteen') : v.staat === 'bom' ? 'bom' : v.staat === 'raak' ? 'bom, geraakt' : 'dicht';
        b.setAttribute('aria-label', `Rij ${r}, vak ${kol}: ${wat}`);
        b.classList.toggle('is-open', v.staat !== 'dicht');
        b.setAttribute('aria-disabled', v.staat !== 'dicht' || fase === 'klaar' ? 'true' : 'false');
      }
    }
    // de uitbetaalknop licht twee keer op na een veilig vakje (daarna stil: geen beelden zonder reden)
    function puls() {
      const r = el.hoofd.querySelector('.mv-balk__ring');
      if (!r || !r.animate || schil.minderBeweging()) return;
      r.animate([{ opacity: 0, transform: 'scale(1)' }, { opacity: 0.85, offset: 0.4 }, { opacity: 0, transform: 'scale(1.04,1.14)' }], { duration: 900, iterations: 2, easing: 'ease-out' });
    }
    function spanM(k, t) { const s = document.createElement('b'); s.className = k; s.textContent = t; return s; }

    // ---------------------------------------------------------------- verzoeken
    function neem(r) {
      if (typeof schil.neem === 'function') { schil.neem(r); return; }
      const s = C.schil.saldo;
      if (r && r.tegoed) { s.wit = r.tegoed.wit; s.zwart = r.tegoed.zwart; s.bekend = true; }
      if (r && typeof r.nog_te_zien === 'number') s.nts = r.nog_te_zien;
    }
    let gestopt = false;
    async function actie(soort, arg) {
      const lijf = { ronde_id: ronde.ronde_id, stap: ronde.stap + 1, actie: soort };
      if (arg != null) lijf.arg = arg;
      // via de schil: opnieuw proberen, storingsregel en saldo; bij een fout met ronde (al verder gespeeld) de stand van de server
      if (gestopt) return null;
      return schil.actie(lijf);
    }

    // ---------------------------------------------------------------- spelen
    function zetBord(r, vers) {
      // het bord uit het zicht van de server (open ronde: alleen de open vakjes; klaar: ook de bommen)
      const z = r.zicht || {};
      const open = new Set(z.open || []);
      const bom = new Set(z.bommen || []);
      for (let i = 0; i < VAKKEN; i++) {
        const v = vak[i];
        v.anim = null;
        if (open.has(i)) { v.staat = 'edel'; v.dim = false; }
        else if (z.bom === i) { v.staat = 'raak'; v.dim = false; }
        else if (r.status === 'klaar' && bom.has(i)) { v.staat = 'bom'; v.dim = true; }
        else if (r.status === 'klaar') { v.staat = 'edel'; v.dim = true; }
        else { v.staat = 'dicht'; v.dim = false; }
      }
      if (vers) stil();
    }
    async function begin(eersteVak) {
      if (bezig || fase === 'spel') return;
      wisUitslag();
      if (inzet > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return; }
      bezig = true;
      el.mv.classList.add('is-bezig');
      schil.melding('');
      // meteen zichtbaar: het bord gaat dicht en het saldo zakt
      for (const v of vak) { v.staat = 'dicht'; v.dim = false; v.anim = null; }
      if (eersteVak != null) { tilOp(eersteVak, brd.klok()); klank('mv.til'); beweeg(); } else { klank('mv.dicht'); stil(); }
      schil.toonSaldo(schil.saldo() - inzet);
      vk.bommen = bommen; vk.inzet = inzet; schil.bewaar();
      const r = await schil.ronde({ inzet, keuze: { bommen } });
      bezig = false;
      el.mv.classList.remove('is-bezig');
      if (!r) {
        schil.toonSaldo(null);
        if (eersteVak != null) { vak[eersteVak].anim = null; stil(); }
        if (fase !== 'spel') { fase = 'rust'; tekenTekst(); }
        return;
      }
      ronde = r;
      if (r.status === 'open' && (r.zicht.open || []).length === 0) {
        fase = 'spel';
        tekenTekst();
        if (eersteVak != null) await open(eersteVak, true);
      } else toon(r, { hervat: true });                     // de server gaf een andere ronde (open_ronde): die stand
    }
    async function open(i, alOpgetild) {
      if (fase !== 'spel' || bezig || vak[i].staat !== 'dicht') return;
      bezig = true;
      el.mv.classList.add('is-bezig');
      schil.melding('');
      if (!alOpgetild) { tilOp(i, brd.klok()); klank('mv.til'); beweeg(); }
      const r = await actie('open', i);
      bezig = false;
      el.mv.classList.remove('is-bezig');
      if (!r) { vak[i].anim = null; stil(); return; }
      verwerk(r, i);
    }
    async function uitbetalen() {
      if (fase !== 'spel' || bezig || !k()) return;
      bezig = true;
      el.mv.classList.add('is-bezig');
      el.hoofd.classList.add('is-druk');
      const r = await actie('uit');
      bezig = false;
      el.mv.classList.remove('is-bezig');
      if (!r) return;
      verwerk(r, null);
    }
    function willekeurig() {
      if (fase !== 'spel' || bezig) return;
      const dicht = []; for (let i = 0; i < VAKKEN; i++) if (vak[i].staat === 'dicht') dicht.push(i);
      if (!dicht.length) return;
      const kies = dicht[Math.floor(Math.random() * dicht.length)];          // alleen welk vakje jij kiest; de server beslist wat eronder ligt
      zetFocus(kies);
      open(kies);
    }
    // een antwoord van de server verwerken; i = het vakje dat net omging (of null bij uitbetalen)
    function verwerk(r, i) {
      ronde = r;
      const t = brd.klok();
      const z = r.zicht || {};
      if (r.status === 'open') {
        if (i != null && (z.open || []).includes(i)) {
          landt(i, 'edel', t);
          klankOp('mv.edel', w.performance.now() + FLIP_REST * 0.4, { k: z.open.length });
        } else zetBord(r, false);
        // vakjes die de server open heeft maar dit bord niet (een tweede tabblad): bijwerken
        for (const j of z.open || []) if (j !== i && vak[j].staat === 'dicht') vak[j].staat = 'edel';
        beweeg();
        tekenTekst();
        puls();
        schil.zeg(`Veilig. ${maal(z.x)}. Uitbetalen geeft ${geld(uitNu())}.`);
        return;
      }
      // klaar: bom, uitbetaald of alles open
      fase = 'klaar';
      const bom = z.bom != null;
      if (i != null) landt(i, bom ? 'raak' : 'edel', t);
      if (bom) klankOp('mv.bom', w.performance.now() + FLIP_REST * 0.4);
      else if (i != null) klankOp('mv.edel', w.performance.now() + FLIP_REST * 0.4, { k: (z.open || []).length });
      // de rest van het bord: bommen en de niet geopende edelstenen, een voor een
      const bomSet = new Set(z.bommen || []), openSet = new Set(z.open || []);
      let n = 0;
      for (let j = 0; j < VAKKEN; j++) {
        if (j === i) continue;
        if (openSet.has(j)) { if (vak[j].staat === 'dicht') vak[j].staat = 'edel'; continue; }
        if (vak[j].staat !== 'dicht') continue;
        const wordt = bomSet.has(j) ? 'bom' : 'edel';
        vak[j].dim = true;
        landt(j, wordt, t, (bom ? 520 : 380) + n++ * 32);
      }
      beweeg();
      const tUit = w.performance.now() + (bom ? 700 : 420);
      toonUitslag(r, false, tUit);
      tekenTekst();
    }
    function toonUitslag(r, hervat, tPerf) {
      const z = r.zicht || {};
      const x = r.inzet > 0 ? r.uit / r.inzet : 0;
      let kop, sub, soort;
      if (z.bom != null) { kop = 'Boem'; sub = `Je inzet van ${geld(r.inzet)} is weg.`; soort = 'bom'; }
      else if (x > 1) { kop = geld(r.uit); sub = `Uitbetaald op ${maal(z.x)} met ${z.open.length} ${z.open.length === 1 ? 'vakje' : 'vakjes'}`; soort = 'winst'; }
      else if (r.uit === r.inzet) { kop = 'Inzet terug'; sub = 'De ronde is afgesloten zonder open vakje.'; soort = 'terug'; }
      else { kop = geld(r.uit) + ' terug'; sub = ''; soort = 'terug'; }
      OW.morph(el.uitslag, h`<div class="mv__kaart mv__kaart--${soort}"><p class="mv__uitkop">${kop}</p>${sub ? h`<p class="mv__uitsub">${sub}</p>` : ''}</div>`.html);
      el.uitslag.hidden = false;
      el.uitslag.className = 'mv__uitslag mv__uitslag--' + soort + (hervat ? ' is-stil' : '');
      if (!hervat) schil.feest(r, tPerf);
      const netto = r.uit - r.inzet;
      const zin = z.bom != null ? `Bom. Je verliest ${geld(r.inzet)}.` : `Je krijgt ${geld(r.uit)}, netto ${netto >= 0 ? 'plus' : 'min'} ${geld(Math.abs(netto))}.`;
      schil.klaar(r, zin);
      brd.rondeKlaar();
    }
    function wisUitslag() {
      el.uitslag.hidden = true;
      if (fase === 'klaar') { fase = 'rust'; ronde = null; for (const v of vak) { v.staat = 'dicht'; v.dim = false; v.anim = null; } stil(); tekenTekst(); }
    }

    // hervat: verversen, tweede tabblad of open_ronde
    function toon(r, o) {
      if (!r || r.spel !== 'mijnenveld') return;
      o = o || {};
      // een oudere, al afgelopen ronde terwijl je met een nieuwe bezig bent: alleen als bekeken melden
      if (r.status === 'klaar' && ((ronde && ronde.ronde_id !== r.ronde_id && fase === 'spel') || bezig)) { schil.klaar(r); return; }
      ronde = r;
      if (r.zicht && r.zicht.m) bommen = r.zicht.m;
      if (r.inzet) inzet = r.inzet;
      if (r.status === 'open') {
        fase = 'spel';
        zetBord(r, true);
        el.uitslag.hidden = true;
        tekenTekst();
        if (o.hervat) schil.melding(k() ? 'Je ronde loopt nog. Open een vakje of betaal uit.' : 'Je ronde loopt nog. Kies een vakje.');
        return;
      }
      fase = 'klaar';
      zetBord(r, true);
      tekenTekst();
      toonUitslag(r, true, null);
    }

    // ---------------------------------------------------------------- invoer
    function zetFocus(i) {
      focusVak = i;
      for (let j = 0; j < VAKKEN; j++) knop(j).tabIndex = j === i ? 0 : -1;
    }
    function bedien(wat) {
      if (wat === 'hoofd') { if (fase === 'spel') uitbetalen(); else begin(null); }
      else if (wat === 'willekeurig') willekeurig();
      else if (wat === 'lager' || wat === 'hoger') {
        if (fase === 'spel') return;
        const t = treden(), i = t.indexOf(inzet) + (wat === 'hoger' ? 1 : -1);
        if (i >= 0 && i < t.length) { zetInzet(t[i]); schil.bewaar(); schil.geluid.speel('fiche'); wisUitslag(); tekenTekst(); schil.zeg('Inzet ' + geld(inzet)); }
      } else if (wat === 'min' || wat === 'plus') kiesBommen(bommen + (wat === 'plus' ? 1 : -1));
    }
    function kiesBommen(n) {
      if (fase === 'spel' || bezig) return;
      n = Math.max(P.bommen[0], Math.min(P.bommen[1], n));
      if (n === bommen && fase !== 'klaar') return;
      bommen = n; vk.bommen = n; schil.bewaar();
      schil.geluid.speel('fiche');
      wisUitslag();
      tekenTekst();
      schil.zeg(`${n} ${n === 1 ? 'bom' : 'bommen'}. Eerste vakje ${maal(M.ladder(P, n)[0].getoond)}.`);
    }
    function tikVak(i) {
      if (i == null) return;
      zetFocus(i);
      if (fase === 'spel') open(i);
      else if (!bezig) { if (fase === 'klaar') wisUitslag(); begin(i); }
    }
    function opDown(e) {
      if (e.button !== 0) return;
      const t = e.target;
      const v = t.closest('[data-vak]');
      if (v) { e.preventDefault(); v.classList.add('is-druk'); tikVak(+v.getAttribute('data-vak')); return; }
      const b = t.closest('[data-bom]');
      if (b) { b.classList.add('is-druk'); kiesBommen(+b.getAttribute('data-bom')); return; }
      const k2 = t.closest('[data-mv]');
      if (k2 && !k2.disabled) { e.preventDefault(); k2.classList.add('is-druk'); bedien(k2.getAttribute('data-mv')); return; }
      if (t.closest('[data-uitslag]') && fase === 'klaar') wisUitslag();
    }
    function opUp() { for (const b of document.querySelectorAll('.mv .is-druk, .mv-balk .is-druk')) b.classList.remove('is-druk'); }
    function opKlik(e) {
      if (e.detail !== 0) return;                       // toetsenbord en schermlezer
      const t = e.target;
      const v = t.closest('[data-vak]'); if (v) { tikVak(+v.getAttribute('data-vak')); return; }
      const b = t.closest('[data-bom]'); if (b) { kiesBommen(+b.getAttribute('data-bom')); return; }
      const k2 = t.closest('[data-mv]'); if (k2) bedien(k2.getAttribute('data-mv'));
    }
    function toets(e) {
      const t = e.target;
      const v = t.closest && t.closest('[data-vak]');
      if (v && /^Arrow/.test(e.code)) {
        const i = +v.getAttribute('data-vak'), r = Math.floor(i / N), c = i % N;
        const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.code];
        const j = Math.max(0, Math.min(N - 1, r + d[0])) * N + Math.max(0, Math.min(N - 1, c + d[1]));
        e.preventDefault(); zetFocus(j); knop(j).focus(); return true;
      }
      const vrij = !(t.closest && t.closest('button:not([data-vak]), a, input, select, textarea'));
      if (e.code === 'KeyU' && fase === 'spel') { e.preventDefault(); uitbetalen(); return true; }
      if (e.code === 'KeyW' && fase === 'spel') { e.preventDefault(); willekeurig(); return true; }
      if (e.code === 'KeyB' && fase !== 'spel' && vrij) { e.preventDefault(); begin(null); return true; }
      // zoals in elk spel: spatie (en Enter) is de hoofdknop, + en − (of pijl omhoog en omlaag) de inzet
      if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') && vrij && !v) { e.preventDefault(); if (!e.repeat) bedien('hoofd'); return true; }
      const stap = { Equal: 'hoger', NumpadAdd: 'hoger', ArrowUp: 'hoger', Minus: 'lager', NumpadSubtract: 'lager', ArrowDown: 'lager' }[e.code];
      if (stap && vrij && !v && !e.ctrlKey && !e.metaKey) { e.preventDefault(); bedien(stap); return true; }
      return false;
    }
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    w.addEventListener('pointerup', opUp);
    w.addEventListener('pointercancel', opUp);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);

    // ---------------------------------------------------------------- eerste beeld: tekst meteen, het bord na het eerste frame
    tekenTekst();
    const sleutel = () => S + '@' + brd.dpr;
    function bakNu() {
      const c = BAK.get(sleutel());
      if (c) { spr = c.spr; G = c.G; zetRaster(); const bc = brd.basis.getContext('2d'); bc.setTransform(1, 0, 0, 1, 0, 0); bc.drawImage(c.basis, 0, 0); stilSleutel = ''; }
      else {
        bak();
        const kopie = C.bord.nieuwDoek(brd.basis.width, brd.basis.height); kopie.getContext('2d').drawImage(brd.basis, 0, 0);
        BAK.set(sleutel(), { spr, G, basis: kopie });
      }
      stil();
    }
    G = geo();
    zetRaster();
    if (BAK.has(sleutel())) bakNu(); else w.requestAnimationFrame(() => setTimeout(() => { if (!gestopt) bakNu(); }, 0));
    const mq = w.matchMedia ? w.matchMedia('(min-width: 1024px)') : null;
    const opMaat = () => { const m = MAAT(); if (m !== S) { S = m; el.bord.style.setProperty('--mv-maat', S + 'px'); brd.maat(S, S); bakNu(); } };
    if (mq) mq.addEventListener('change', opMaat);

    const uitleg = {
      tabel() {
        const m = mNu(), lad = M.ladder(P, m);
        const kk = k();
        return h`<p>Met ${m} ${m === 1 ? 'bom' : 'bommen'} en een inzet van ${geld(inzet)}:</p>
          <div class="tabel-wrap"><table class="tabel mv-tabel"><thead><tr><th scope="col">Vakjes open</th><th scope="col" class="r">Vermenigvuldiger</th><th scope="col" class="r">Je krijgt</th></tr></thead>
          <tbody>${lad.slice(0, 12).map(s => h`<tr${s.k === kk ? OW.ruw(' class="is-raak"') : ''}><th scope="row">${s.k}</th><td class="r">${maal(s.getoond)}</td><td class="r">${geld(M.uitNa(P, inzet, m, s.k))}</td></tr>`)}</tbody></table></div>
          <p class="kleur-2">Meer bommen: hogere stappen, minder kans. Elke stap geeft 97% terug. Boven ${P.maxMult.toLocaleString('nl-NL')} keer je inzet word je vanzelf uitbetaald. Zonder open vakje na 24 uur krijg je je inzet terug.</p>`;
      }
    };

    return {
      toon(r, o) { toon(r, o); },
      toets,
      uitleg,
      limieten() { zetInzet(inzet); tekenTekst(); },
      stop() {
        gestopt = true;
        brd.weg();
        w.removeEventListener('pointerup', opUp); w.removeEventListener('pointercancel', opUp);
        if (mq) mq.removeEventListener('change', opMaat);
      },
      _: { fase: () => fase, bezig: () => bezig, ronde: () => ronde, inzet: () => inzet, vak: () => vak.map(v => v.staat), bord: brd, open, uitbetalen, begin, kiesBommen,
        loopt: () => brd.loopt(), raakvlak: () => { const b = knop(0).getBoundingClientRect(); return [b.width, b.height]; } }
    };
  }
})(globalThis);
