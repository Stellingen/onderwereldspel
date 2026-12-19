/* casino/spel-rad.js (M4-S Dagelijks rad, ontwerp 07 v2 §2.12): één gratis draai per speldag, 20 gelijke vakken en een
 * bonusrad achter het Gouden vak. Geld uit het rad is wit.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Eigen route: POST /api/casino/rad {ronde_id}. De ronde_id wordt vóór het verzenden bewaard; na verversen gaat hetzelfde
 * verzoek nog eens (de server geeft dan dezelfde draai terug). De server trekt het vak; het rad draait meteen bij de tik
 * (aanloop), en zodra het antwoord er is rekent het een uitloop van 4 tot 5 omwentelingen in ±4,5 s naar het midden 60%
 * van het vak, zonder extra rek bij het Gouden vak. Het klepje bovenaan tikt tegen de pinnen en veert mee.
 * Een stil rad vraagt geen animatiebeelden.
 *
 * Toetsen: spatie of Enter = draaien.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const { h } = OW;
  const geld = c => OW.geld.tekst(c, c % 100 ? { centen: true } : { soort: 'gewoon' });
  const TWEE_PI = Math.PI * 2;
  const DUUR = 4500, BONUS_DUUR = 3200, AANLOOP = 280;
  const SLEUTEL = 'ow_casino_rad';

  C.spel('rad', { maak });
  const BAK = new Map();

  const KLANK = {
    'rd.tik': (t, o, g) => { g.geruis(t, 0.025, { freq: 3400, q: 5, sterkte: 0.22 * ((o && o.sterkte) || 1) }); g.toon(t, 1250, 0.03, { vorm: 'triangle', sterkte: 0.05 }); },
    'rd.start': (t, o, g) => { g.geruis(t, 0.5, { soort: 'lowpass', freq: 600, sterkte: 0.2, aan: 0.05 }); },
    'rd.stop': (t, o, g) => { g.toon(t, 392, 0.25, { vorm: 'triangle', sterkte: 0.12 }); g.toon(t + 0.09, 523, 0.3, { vorm: 'triangle', sterkte: 0.12 }); },
    'rd.goud': (t, o, g) => { [523, 659, 784, 1047].forEach((f, i) => g.toon(t + i * 0.07, f, 0.35, { vorm: 'sine', sterkte: 0.1 })); }
  };
  const TERUG = { 'rd.tik': 'bal', 'rd.start': 'draai', 'rd.stop': 'klak', 'rd.goud': 'klak' };
  let aangemeld = false;
  function meldKlanken() { if (aangemeld || typeof C.geluid.klank !== 'function') return; for (const n in KLANK) C.geluid.klank(n, KLANK[n]); aangemeld = true; }

  function maak(schil) {
    meldKlanken();
    const R = C.data.v1.rad;
    const vk = schil.voorkeur();
    const eigen = typeof C.geluid.klank === 'function';
    const klank = (n, o) => schil.geluid.speel(eigen ? n : TERUG[n], o);
    const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);
    const N = R.vakken.length, NB = R.bonus.length;

    let fase = 'rust';                    // rust · draai · bonus · klaar · op (vandaag al gedraaid)
    let ronde = null;
    let gestopt = false;
    const rang = () => {
      if (C.speler && C.speler.rang) return C.speler.rang;
      try { return Math.max(2, OW.regels.rangen.stand((w.T && w.T.tegoed && w.T.tegoed.xp) || 0).rang); } catch (e) { return 2; }
    };
    const U = () => Math.floor(OW.regels.eenheden.U(rang()));
    const waarde = v => Math.floor(U() * v / 1000);
    // op het vak hele euro's naar beneden: het vak belooft nooit meer dan de uitbetaling (€ 2.067 op het vak, € 2.067,87 uit)
    const rond = c => OW.geld.tekst(c, { soort: 'bezit' });
    const label = v => (v === 'kras' ? 'Kraslot' : v === 'goud' ? 'Goud' : rond(waarde(v)));

    // ---------------------------------------------------------------- opbouw
    OW.morph(schil.veld, h`<div class="rd" data-fase="rust">
      <div class="rd__zaal" aria-hidden="true"></div>
      <div class="rd__toneel">
        <div class="rd__rad" data-rad><canvas class="rd__doek" data-doek role="img" aria-label="Het dagelijkse rad met 20 vakken"></canvas></div>
        <div class="rd__uit" data-rduit hidden></div>
      </div>
      <div class="rd__zij">
        <p class="rd__zin" data-zin></p>
        <div class="rd__kaart"><p class="rd__kop">Stempelkaart</p><ol class="rd__stempels" data-stempels aria-label="Stempels"></ol><p class="rd__klein">Elke draai een stempel. De zevende geeft een gratis kraslot.</p></div>
      </div>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="rd-balk"><button type="button" class="knop knop--hoofd knop--groot rd-balk__hoofd" data-rd="draai"><span class="rd-balk__woord" data-woord>Draai gratis</span><span class="rd-balk__sub" data-sub></span></button></div>`.html);
    const q = s => schil.veld.querySelector(s);
    const el = { rd: q('.rd'), rad: q('[data-rad]'), doek: q('[data-doek]'), uit: q('[data-rduit]'), zin: q('[data-zin]'), stempels: q('[data-stempels]'),
      hoofd: schil.balk.querySelector('[data-rd="draai"]'), woord: schil.balk.querySelector('[data-woord]'), sub: schil.balk.querySelector('[data-sub]') };

    // ---------------------------------------------------------------- tekenen
    const MAAT = () => (breed() ? 460 : Math.min(340, (w.innerWidth || 390) - 40));
    let S = MAAT();
    const brd = C.bord(el.doek, { breed: S, hoog: S, maxDpr: 1.5, update, teken, naarEind: () => naarEind(), opMaatWissel: () => bakNu() });
    let spr = null;
    function bak() {
      const cx = S / 2, rr = S / 2;
      // basis: achtergrond, buitenring met lampjes, standaard; de schijf draait erover
      const bb = brd.doek(S, S), x = bb.ctx;
      const zaal = x.createRadialGradient(cx, cx, rr * 0.2, cx, cx, rr * 1.2); zaal.addColorStop(0, '#3A1430'); zaal.addColorStop(1, '#12060E');
      x.fillStyle = zaal; x.fillRect(0, 0, S, S);
      x.beginPath(); x.arc(cx + rr * 0.03, cx + rr * 0.04, rr * 0.985, 0, TWEE_PI); x.fillStyle = 'rgba(0,0,0,.45)'; x.fill();
      const ring = x.createLinearGradient(0, 0, S, S); ring.addColorStop(0, '#F6D27A'); ring.addColorStop(0.45, '#B9851F'); ring.addColorStop(1, '#4A300A');
      x.beginPath(); x.arc(cx, cx, rr * 0.97, 0, TWEE_PI); x.fillStyle = ring; x.fill();
      x.beginPath(); x.arc(cx, cx, rr * 0.885, 0, TWEE_PI); x.fillStyle = '#2A1606'; x.fill();
      const bc = brd.basis.getContext('2d'); bc.setTransform(1, 0, 0, 1, 0, 0); bc.drawImage(bb.doek, 0, 0);
      // lampjes (aan en uit), los, zodat ze tijdens het draaien kunnen lopen
      const lamp = (aan) => { const d = brd.doek(rr * 0.09, rr * 0.09), l = d.ctx, m = rr * 0.045; const g = l.createRadialGradient(m * 0.8, m * 0.8, 0, m, m, m); if (aan) { g.addColorStop(0, '#FFFBE8'); g.addColorStop(0.5, '#FFD36A'); g.addColorStop(1, 'rgba(255,170,40,.2)'); } else { g.addColorStop(0, '#9A7A3A'); g.addColorStop(1, '#4A3410'); } l.fillStyle = g; l.beginPath(); l.arc(m, m, m * 0.8, 0, TWEE_PI); l.fill(); return d.doek; };
      // de schijf: 20 vakken met bedragen, kraslot en goud
      const sd = brd.doek(S, S), y = sd.ctx;
      y.translate(cx, cx);
      const seg = TWEE_PI / N, rs = rr * 0.875;
      const KL = [['#B3202C', '#7E1621'], ['#1D3F7A', '#122A55'], ['#1F7A55', '#0F4E35'], ['#5A2A8A', '#3A1A5A']];
      for (let i = 0; i < N; i++) {
        const v = R.vakken[i], a0 = -Math.PI / 2 + (i - 0.5) * seg, a1 = a0 + seg;
        let k = KL[i % 4];
        if (v === 'goud') k = ['#F6D27A', '#B9851F'];
        if (v === 'kras') k = ['#E8E2D4', '#A9A291'];
        const g = y.createRadialGradient(0, 0, rs * 0.2, 0, 0, rs); g.addColorStop(0, k[1]); g.addColorStop(1, k[0]);
        y.beginPath(); y.moveTo(0, 0); y.arc(0, 0, rs, a0, a1); y.closePath(); y.fillStyle = g; y.fill();
        // licht van linksboven: vakken links-boven iets lichter
        const licht = Math.cos(a0 + seg / 2 + Math.PI * 0.75);
        if (licht > 0) { y.fillStyle = `rgba(255,255,255,${(licht * 0.12).toFixed(3)})`; y.fill(); } else { y.fillStyle = `rgba(0,0,0,${(-licht * 0.18).toFixed(3)})`; y.fill(); }
        y.save(); y.rotate(a0 + seg / 2 + Math.PI / 2);
        y.textAlign = 'center'; y.textBaseline = 'middle';
        const t = label(v);
        let fs = Math.round(rr * (v === 'kras' || v === 'goud' ? 0.07 : 0.085));
        y.font = `800 ${fs}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`;
        while (y.measureText(t).width > rs * 0.42 && fs > 8) { fs--; y.font = `800 ${fs}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`; }
        y.translate(0, -rs * 0.7); y.rotate(-Math.PI / 2);
        y.fillStyle = 'rgba(0,0,0,.35)'; y.fillText(t, 1.2, 1.2);
        y.fillStyle = v === 'goud' ? '#3A2004' : v === 'kras' ? '#5A2A0A' : '#FFF6E6'; y.fillText(t, 0, 0);
        y.restore();
        if (v === 'goud') { y.save(); y.rotate(a0 + seg / 2); ster(y, rs * 0.42, 0, rs * 0.07, '#FFF6D0', '#8A5F10'); y.restore(); }
      }
      // pinnen op de rand
      for (let i = 0; i < N; i++) {
        const a = -Math.PI / 2 + (i - 0.5) * seg;
        y.beginPath(); y.arc(Math.cos(a) * rs * 0.965, Math.sin(a) * rs * 0.965, rr * 0.022, 0, TWEE_PI); y.fillStyle = '#F6D27A'; y.fill();
        y.strokeStyle = 'rgba(0,0,0,.4)'; y.lineWidth = 1; y.stroke();
        y.strokeStyle = 'rgba(255,230,170,.45)'; y.lineWidth = Math.max(1, rr * 0.006);
        y.beginPath(); y.moveTo(Math.cos(a) * rs * 0.26, Math.sin(a) * rs * 0.26); y.lineTo(Math.cos(a) * rs * 0.94, Math.sin(a) * rs * 0.94); y.stroke();
      }
      // naaf
      const naaf = y.createRadialGradient(-rr * 0.06, -rr * 0.06, rr * 0.02, 0, 0, rr * 0.22); naaf.addColorStop(0, '#FFF0C0'); naaf.addColorStop(0.4, '#D9A440'); naaf.addColorStop(1, '#5A3A08');
      y.beginPath(); y.arc(0, 0, rr * 0.22, 0, TWEE_PI); y.fillStyle = '#2A1606'; y.fill();
      y.beginPath(); y.arc(0, 0, rr * 0.2, 0, TWEE_PI); y.fillStyle = naaf; y.fill();
      y.font = `800 ${Math.round(rr * 0.07)}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`; y.textAlign = 'center'; y.textBaseline = 'middle';
      y.fillStyle = '#3A2004'; y.fillText('RAD', 0, 1);
      // bonusschijf: 10 vakken
      const bd = brd.doek(S, S), z = bd.ctx; z.translate(cx, cx);
      const bseg = TWEE_PI / NB, br = rr * 0.6;
      for (let i = 0; i < NB; i++) {
        const v = R.bonus[i], a0 = -Math.PI / 2 + (i - 0.5) * bseg;
        const k = v >= 10000 ? ['#FFF0B0', '#E0A830'] : v >= 2000 ? ['#B3202C', '#6E0F18'] : i % 2 ? ['#2A1F45', '#160F2A'] : ['#3A2A5A', '#21173A'];
        const g = z.createRadialGradient(0, 0, br * 0.2, 0, 0, br); g.addColorStop(0, k[1]); g.addColorStop(1, k[0]);
        z.beginPath(); z.moveTo(0, 0); z.arc(0, 0, br, a0, a0 + bseg); z.closePath(); z.fillStyle = g; z.fill();
        z.strokeStyle = '#F6D27A'; z.lineWidth = 1.5; z.stroke();
        z.save(); z.rotate(a0 + bseg / 2); z.translate(br * 0.66, 0);
        z.font = `800 ${Math.round(rr * 0.06)}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`; z.textAlign = 'center'; z.textBaseline = 'middle';
        z.fillStyle = v >= 10000 ? '#3A2004' : '#FFF6E6'; z.fillText(rond(waarde(v)), 0, 0); z.restore();
      }
      z.beginPath(); z.arc(0, 0, br, 0, TWEE_PI); z.strokeStyle = '#F6D27A'; z.lineWidth = rr * 0.03; z.stroke();
      z.beginPath(); z.arc(0, 0, br * 0.22, 0, TWEE_PI); z.fillStyle = naaf; z.fill();
      ster(z, 0, 0, br * 0.13, '#FFF6D0', '#8A5F10');
      // klepje
      const kd = brd.doek(rr * 0.2, rr * 0.26), kx = kd.ctx, kb = rr * 0.2;
      kx.beginPath(); kx.moveTo(kb * 0.5, kb * 1.25); kx.lineTo(kb * 0.12, kb * 0.35); kx.quadraticCurveTo(kb * 0.5, 0, kb * 0.88, kb * 0.35); kx.closePath();
      const kg = kx.createLinearGradient(0, 0, kb, 0); kg.addColorStop(0, '#FFF0C0'); kg.addColorStop(0.5, '#D9A440'); kg.addColorStop(1, '#6E4A10');
      kx.fillStyle = kg; kx.fill(); kx.strokeStyle = '#3A2004'; kx.lineWidth = 1.5; kx.stroke();
      kx.beginPath(); kx.arc(kb * 0.5, kb * 0.4, kb * 0.12, 0, TWEE_PI); kx.fillStyle = '#7E1621'; kx.fill();
      spr = { schijf: sd.doek, bonus: bd.doek, klep: kd.doek, kb, aan: lamp(true), uit: lamp(false) };
      // de achtergrond met de lampjes vooraf in de twee standen (om en om): per beeld één kopie in plaats van basis + 28 lampjes
      const n = 28;
      const achter = p => {
        const d = brd.doek(S, S), c = d.ctx;
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bb.doek, 0, 0); c.setTransform(brd.dpr, 0, 0, brd.dpr, 0, 0);
        for (let i = 0; i < n; i++) {
          const ang = i / n * TWEE_PI;
          c.drawImage((i + p) % 2 === 0 ? spr.aan : spr.uit, cx + Math.cos(ang) * rr * 0.928 - rr * 0.045, cx + Math.sin(ang) * rr * 0.928 - rr * 0.045, rr * 0.09, rr * 0.09);
        }
        return d.doek;
      };
      spr.achter = [achter(0), achter(1)];
    }
    function ster(x, cx, cy, r, licht, rand) {
      x.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q2 = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * q2, cy + Math.sin(a) * q2); }
      x.closePath(); x.fillStyle = licht; x.fill(); x.strokeStyle = rand; x.lineWidth = 1.5; x.stroke();
    }

    // ---------------------------------------------------------------- beweging
    const a = { hoek: 0, v0: 0, start: 0, tA: null, phiA: 0, D: 0, eind: 0, klaar: true, bonus: null, pinnen: 0, klepUit: 0, lampT: 0, land: 0 };
    const zaad = id => { let x = 2166136261; for (let i = 0; i < id.length; i++) { x ^= id.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % 1000) / 1000; };
    // hoek van de schijf (rad) op tijd t (ms sinds de start)
    function hoekOp(t) {
      if (a.tA == null || t < a.tA) {
        if (t < AANLOOP) return a.hoek0 + a.v0 * t * t / (2 * AANLOOP);
        return a.hoek0 + a.v0 * AANLOOP / 2 + a.v0 * (t - AANLOOP);
      }
      const u = Math.min(1, (t - a.tA) / a.D);
      // uitloop: kubische Hermite van (φA, v0) naar (φE, 0); daarna een kleine terugveer van het klepje
      const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u;
      return h00 * a.phiA + h10 * a.D * a.v0 + h01 * a.eind;
    }
    function startDraai(klok) {
      a.start = klok; a.tA = null; a.klaar = false; a.bonus = null; a.hoek0 = a.hoek;
      a.v0 = TWEE_PI * 1.95 / 1000;                     // rad per ms op topsnelheid
      a.pinnen = Math.floor(a.hoek / (TWEE_PI / N));
      brd.start();
    }
    // het vak is bekend: de uitloop vastleggen. Vak i staat bovenaan als de hoek −i·seg is (mod 2π).
    function richt(klok, vak, id) {
      const t = Math.max(AANLOOP, klok - a.start);
      const seg = TWEE_PI / N;
      a.phiA = hoekOp(t);
      a.tA = t;
      const verschuif = (zaad(id) - 0.5) * 0.6 * seg;   // midden 60% van het vak
      const doel = -vak * seg + verschuif;
      // minstens zoveel als een natuurlijke uitloop; samen 4 tot 5 omwentelingen
      const rest = Math.max(2600, DUUR - t);
      let delta = ((doel - a.phiA) % TWEE_PI + TWEE_PI) % TWEE_PI;
      while (delta < a.v0 * rest * 0.48) delta += TWEE_PI;
      a.eind = a.phiA + delta;
      a.D = 2 * delta / a.v0;                            // gelijkmatig remmen: gemiddeld de helft van de topsnelheid
    }
    function update(klok) {
      if (a.klaar && !a.bonus && klok - a.land > 900) return false;
      const t = klok - a.start;
      if (!a.klaar) {
        a.hoek = hoekOp(t);
        // pinnen langs het klepje: tik en een duw
        const p = Math.floor((a.hoek + TWEE_PI / N / 2) / (TWEE_PI / N));
        if (p !== a.pinnen) {
          a.pinnen = p; a.klepUit = klok;
          const snel = a.tA == null ? 1 : Math.max(0.25, 1 - (t - a.tA) / a.D);
          klank('rd.tik', { sterkte: 0.5 + snel * 0.5 });
        }
        if (a.tA != null && t >= a.tA + a.D) { a.hoek = a.eind; a.klaar = true; a.land = klok; geland(); }
        return true;
      }
      if (a.bonus) {
        const b = a.bonus, tb = klok - b.start;
        const u = Math.max(0, Math.min(1, tb / BONUS_DUUR)), e = 1 - Math.pow(1 - u, 3);
        b.hoek = b.van + (b.naar - b.van) * e;
        const p = Math.floor((b.hoek + TWEE_PI / NB / 2) / (TWEE_PI / NB));
        if (p !== b.pinnen) { b.pinnen = p; a.klepUit = klok; klank('rd.tik', { sterkte: 0.7 }); }
        if (u >= 1 && !b.klaar) { b.klaar = true; a.land = klok; geland(true); }
        return !b.klaar || klok - a.land < 900;
      }
      return true;
    }
    function teken(x) {
      if (!spr) { brd.tekenBasis(); return; }
      const cx = S / 2, rr = S / 2, klok = brd.klok();
      // lampjes: lopen tijdens het draaien, knipperen kort bij de uitslag, anders om en om (twee vooraf getekende standen)
      const loop = !a.klaar || a.bonus ? Math.floor(klok / 70) : a.land && klok - a.land < 900 ? Math.floor(klok / 150) * 7 : 0;
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(spr.achter[loop % 2], 0, 0); x.setTransform(brd.dpr, 0, 0, brd.dpr, 0, 0);
      // veeg bij snelheid: twee lichte kopieën net achter de schijf (geen vervaging)
      const v = a.vorig == null ? 0 : a.hoek - a.vorig;
      a.vorig = a.hoek;
      // tijdens het draaien eenvoudiger schalen (scherp genoeg in beweging, veel minder rekenwerk) en één veegkopie in plaats
      // van twee; stil staat het rad weer op de hoogste kwaliteit
      x.save(); x.translate(cx, cx);
      if (!a.klaar) x.imageSmoothingQuality = 'low';
      x.rotate(a.hoek); x.drawImage(spr.schijf, -cx, -cx, S, S);
      if (!a.klaar && Math.abs(v) > 0.06) {
        const sterk = Math.min(1, (Math.abs(v) - 0.06) / 0.12);
        x.globalAlpha = 0.4 * sterk; x.rotate(-v * 0.35); x.drawImage(spr.schijf, -cx, -cx, S, S);
        x.globalAlpha = 1;
      }
      x.restore();
      // glans over de schijf (vast licht van linksboven)
      if (a.bonus) {
        const b = a.bonus, s = Math.min(1, (klok - b.start + 400) / 400);
        x.fillStyle = `rgba(10,4,8,${(0.55 * s).toFixed(3)})`; x.beginPath(); x.arc(cx, cx, rr * 0.875, 0, TWEE_PI); x.fill();
        x.save(); x.translate(cx, cx); x.scale(0.6 + 0.4 * s, 0.6 + 0.4 * s); x.rotate(b.hoek); x.drawImage(spr.bonus, -cx, -cx, S, S); x.restore();
      }
      // winnend vak oplichten
      if (a.klaar && ronde && !a.bonus) {
        const seg = TWEE_PI / N;
        x.save(); x.translate(cx, cx);
        x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, rr * 0.875, -Math.PI / 2 - seg / 2, -Math.PI / 2 + seg / 2); x.closePath();
        x.fillStyle = 'rgba(255,240,190,.16)'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#FFE7A0'; x.stroke(); x.restore();
      }
      // klepje: veert terug na elke pin
      const sinds = klok - a.klepUit, duw = sinds < 120 ? Math.sin(sinds / 120 * Math.PI) * 0.35 : 0;
      x.save(); x.translate(cx, rr * 0.04); x.rotate(-duw);
      x.drawImage(spr.klep, -spr.kb / 2, -spr.kb * 0.1, spr.kb, spr.kb * 1.3); x.restore();
    }
    function naarEind() {
      if (!a.klaar && a.tA != null) { a.hoek = a.eind; a.klaar = true; a.land = brd.klok(); geland(); }
      if (a.bonus && !a.bonus.klaar) { a.bonus.hoek = a.bonus.naar; a.bonus.klaar = true; geland(true); }
      stil();
    }
    function stil() { if (!brd.loopt()) teken(brd.ctx); }

    // ---------------------------------------------------------------- de draai
    function neem(r) {
      if (typeof schil.neem === 'function') { schil.neem(r); return; }
      const s = C.schil.saldo;
      if (r && r.tegoed) { s.wit = r.tegoed.wit; s.zwart = r.tegoed.zwart; s.bekend = true; }
      if (r && typeof r.nog_te_zien === 'number') s.nts = r.nog_te_zien;
    }
    function leesOpen() { try { return JSON.parse(w.localStorage.getItem(SLEUTEL) || 'null'); } catch (e) { return null; } }
    function zetOpen(x) { OW.bewaar.lokaal(SLEUTEL, x || null); }   // localStorage alleen via kern/bewaar.js
    async function vraag(id) {
      try {
        const r = await C.vraag('/api/casino/rad', { ronde_id: id }, { weg: () => gestopt, storing: ms => { if (ms >= 4000) schil.melding('Verbinding kwijt. We proberen het opnieuw.', 'storing'); } });
        zetOpen(null); schil.melding('');
        neem(r);
        return r;
      } catch (e) {
        if (e.code === 'weg') return null;
        zetOpen(null);
        if (e.code === 'rad_al') { if (C.speler && C.speler.rad) C.speler.rad.vandaag = true; fase = 'op'; tekenBalk(); }
        schil.melding(e.code === 'verlopen' ? 'Je draai is niet doorgegaan. Probeer het nog eens.' : e.message, 'fout');
        return null;
      }
    }
    async function draai() {
      // na een draai staat het rad op 'klaar'; is het intussen een nieuwe dag (05:00), dan kan het weer zonder herladen
      if (fase !== 'rust' && !(fase === 'klaar' && !(C.speler && C.speler.rad && C.speler.rad.vandaag))) return;
      fase = 'draai';
      el.uit.hidden = true;
      tekenBalk();
      klank('rd.start');
      const bewegen = !schil.minderBeweging();
      if (bewegen) startDraai(brd.klok());
      const id = OW.ulid();
      zetOpen({ ronde_id: id, t: OW.nu() });
      const r = await vraag(id);
      if (gestopt) return;
      if (!r) { a.klaar = true; brd.stop(); a.hoek = a.hoek0 || 0; if (fase === 'draai') fase = 'rust'; tekenBalk(); stil(); return; }
      ronde = r;
      // de zevende stempel geeft ook een gratis kraslot (de server boekt het in dezelfde draai)
      vk.stempels = ((C.speler && Number.isSafeInteger(C.speler.stempels) ? C.speler.stempels : (vk.stempels || 0)) % R.stempels) + 1; schil.bewaar();
      stempelLot = vk.stempels === R.stempels;
      if (C.speler) { C.speler.rad = { vandaag: true }; C.speler.stempels = vk.stempels; C.speler.gratis_kras = (C.speler.gratis_kras || 0) + (r.zicht.kraslot ? 1 : 0) + (stempelLot ? 1 : 0); }
      if (!bewegen || document.hidden) { a.hoek = -r.zicht.vak * TWEE_PI / N; a.klaar = true; geland(); if (r.zicht.bonusVak != null) { a.bonus = { hoek: -r.zicht.bonusVak * TWEE_PI / NB, naar: -r.zicht.bonusVak * TWEE_PI / NB, klaar: true, start: brd.klok() - 1000 }; geland(true); } stil(); return; }
      richt(brd.klok(), r.zicht.vak, r.ronde_id);
    }
    let stempelLot = false;
    function geland(bonusKlaar) {
      const r = ronde;
      if (!r) return;
      const z = r.zicht;
      const v = R.vakken[z.vak];
      if (v === 'goud' && !bonusKlaar && z.bonusVak != null) {
        klank('rd.goud');
        el.zin.textContent = 'Het Gouden vak: het bonusrad draait.';
        if (!a.bonus && !schil.minderBeweging()) {
          const seg = TWEE_PI / NB, verschuif = (zaad(r.ronde_id + 'b') - 0.5) * 0.6 * seg;
          a.bonus = { van: 0, hoek: 0, naar: -z.bonusVak * seg + verschuif + TWEE_PI * 3, start: brd.klok() + 500, pinnen: 0, klaar: false };
          if (!brd.loopt()) brd.start();
        }
        return;
      }
      klaar(false);
    }
    function klaar(hervat) {
      const r = ronde, z = r.zicht;
      fase = 'klaar';
      let kop, sub;
      if (z.kraslot) { kop = 'Gratis kraslot'; sub = `Een lot van ${geld(z.kraslot)}, klaar bij Krasloten.`; }
      else if (z.bonusVak != null) { kop = geld(r.uit); sub = 'Uit het bonusrad, wit op je bank.'; }
      else { kop = geld(r.uit); sub = 'Wit op je bank.'; }
      const lot = stempelLot && !hervat;
      if (lot) sub += z.kraslot ? ' En je zevende stempel geeft er nog een.' : ' Je zevende stempel geeft een gratis kraslot.';
      OW.morph(el.uit, h`<p class="rd__uitkop">${kop}</p><p class="rd__uitsub">${sub}</p>${z.kraslot || lot ? h`<a class="knop rd__naar" href="/game/casino/kraslot" data-nav>Naar Krasloten</a>` : ''}`.html);
      el.uit.hidden = false;
      el.uit.className = 'rd__uit' + (hervat ? ' is-stil' : '');
      if (!hervat) { klank('rd.stop'); schil.feest(r, null); }
      schil.klaar(r, (z.kraslot ? `Het rad stopt op Kraslot. Je krijgt een gratis kraslot van ${geld(z.kraslot)}.` : `Het rad stopt op ${geld(r.uit)}. Dat staat wit op je bank.`) + (lot ? ' Je zevende stempel geeft een gratis kraslot.' : ''));
      stempelLot = false;
      brd.rondeKlaar();
      tekenBalk();
      tekenStempels();
    }
    function toon(r, o) {
      if (!r || r.spel !== 'rad') return;
      if (ronde && ronde.ronde_id === r.ronde_id && fase === 'klaar') return;
      if (fase === 'draai' && (!ronde || ronde.ronde_id !== r.ronde_id) && !(o && (o.nieuw || o.eigen))) { schil.klaar(r); return; }
      ronde = r;
      zetOpen(null);
      a.hoek = -r.zicht.vak * TWEE_PI / N; a.klaar = true; a.land = 0;
      a.bonus = r.zicht.bonusVak != null ? { hoek: -r.zicht.bonusVak * TWEE_PI / NB, naar: 0, klaar: true, start: -1e6 } : null;
      stil();
      klaar(!(o && o.nieuw));
    }

    // ---------------------------------------------------------------- tekst
    function tekenBalk() {
      el.rd.setAttribute('data-fase', fase);
      const op = fase === 'op' || ((fase === 'klaar' || fase === 'rust') && C.speler && C.speler.rad && C.speler.rad.vandaag);
      if (fase === 'draai') { el.woord.textContent = 'Het rad draait'; el.sub.textContent = ''; el.hoofd.disabled = true; }
      else if (op) { el.woord.textContent = 'Morgen weer'; el.sub.textContent = 'Om 05:00 kun je opnieuw draaien'; el.hoofd.disabled = true; if (fase === 'rust') fase = 'op'; }
      else { el.woord.textContent = 'Draai gratis'; el.sub.textContent = 'Eén draai per dag, zonder inzet'; el.hoofd.disabled = false; }
      if (fase === 'rust') el.zin.textContent = 'Twintig even grote vakken: wat je ziet is je kans. Het Gouden vak draait het bonusrad.';
      if (fase === 'op') el.zin.textContent = 'Je hebt vandaag al gedraaid. Morgen om 05:00 kan het weer.';
      if (fase === 'klaar') el.zin.textContent = 'Morgen om 05:00 kun je weer draaien.';
      el.rd.setAttribute('data-fase', fase);
    }
    function tekenStempels() {
      const n = (C.speler && Number.isSafeInteger(C.speler.stempels)) ? C.speler.stempels : (vk.stempels || 0);
      el.stempels.replaceChildren();
      for (let i = 1; i <= R.stempels; i++) {
        const li = document.createElement('li');
        li.className = 'rd__stempel' + (i <= n ? ' is-vol' : '') + (i === R.stempels ? ' is-laatste' : '');
        li.textContent = i === R.stempels ? '★' : String(i);
        li.setAttribute('aria-label', `stempel ${i}${i <= n ? ', gezet' : ''}${i === R.stempels ? ', gratis kraslot' : ''}`);
        el.stempels.append(li);
      }
    }

    // ---------------------------------------------------------------- invoer
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-rd]');
      if (k && !k.disabled) { e.preventDefault(); k.classList.add('is-druk'); draai(); return; }
      if (e.target.closest('[data-rad]') && fase === 'draai') naarEindTik();
    }
    function naarEindTik() { if (a.tA != null) { brd.stop(); naarEind(); } }
    function opUp() { for (const b of document.querySelectorAll('.rd-balk .is-druk')) b.classList.remove('is-druk'); }
    function opKlik(e) { if (e.detail !== 0) return; if (e.target.closest('[data-rd]')) draai(); }
    function toets(e) {
      const t = e.target;
      if (t.closest && t.closest('input, select, textarea, a')) return false;
      if ((e.code === 'Space' || e.code === 'Enter') && !(t.closest && t.closest('button:not([data-rd])'))) { e.preventDefault(); if (!e.repeat) draai(); return true; }
      return false;
    }
    schil.balk.addEventListener('pointerdown', opDown);
    schil.veld.addEventListener('pointerdown', opDown);
    w.addEventListener('pointerup', opUp);
    w.addEventListener('pointercancel', opUp);
    schil.balk.addEventListener('click', opKlik);

    // ---------------------------------------------------------------- eerste beeld
    tekenBalk();
    tekenStempels();
    const sleutel = () => S + '@' + brd.dpr + '@' + U();
    function bakNu() {
      const c = BAK.get(sleutel());
      if (c) spr = c; else { bak(); BAK.set(sleutel(), spr); }
      stil();
    }
    w.requestAnimationFrame(() => setTimeout(() => { if (!gestopt) bakNu(); }, 0));
    if (document.fonts && document.fonts.load && !document.fonts.check('800 20px "Big Shoulders Text"')) document.fonts.load('800 20px "Big Shoulders Text"').then(() => { if (!gestopt) { BAK.delete(sleutel()); bakNu(); } }).catch(() => {});
    const mq = w.matchMedia ? w.matchMedia('(min-width: 1024px)') : null;
    const opMaat = () => { const m = MAAT(); if (m !== S) { S = m; brd.maat(S, S); bakNu(); } };
    if (mq) mq.addEventListener('change', opMaat);
    // een draai die onderweg was voor verversen: hetzelfde verzoek nog eens (dezelfde draai, niets dubbel)
    const half = leesOpen();
    if (half && half.ronde_id && OW.nu() - (half.t || 0) < 110000) {
      fase = 'draai'; tekenBalk();
      vraag(half.ronde_id).then(r => { if (r && !gestopt) toon(r, { hervat: true, eigen: true }); else if (!gestopt && fase === 'draai') { fase = 'rust'; tekenBalk(); } });
    } else zetOpen(null);

    const uitleg = {
      tabel() {
        const tel = {}; for (const v of R.vakken) tel[v] = (tel[v] || 0) + 1;
        const rij = (naam, n, wat) => h`<tr><th scope="row">${naam}</th><td class="r">${n} van 20</td><td class="r">${wat}</td></tr>`;
        return h`<div class="tabel-wrap"><table class="tabel rd-tabel"><thead><tr><th scope="col">Vak</th><th scope="col" class="r">Hoeveel</th><th scope="col" class="r">Jij krijgt nu</th></tr></thead><tbody>
          ${Object.keys(tel).filter(v => v !== 'kras' && v !== 'goud').sort((x, y) => x - y).map(v => rij(geld(waarde(+v)), tel[v], geld(waarde(+v))))}
          ${rij('Kraslot', tel.kras, 'een gratis lot van ' + geld(waarde(R.kraslot)))}
          ${rij('Gouden vak', tel.goud, 'het bonusrad')}</tbody></table></div>
          <p class="kleur-2">Bonusrad: 10 even grote vakken, ${geld(waarde(500))} (8), ${geld(waarde(2000))} (1) en ${geld(waarde(10000))} (1). De bedragen groeien mee met je rang. Geld uit het rad is wit.</p>`;
      }
    };

    return {
      toon, toets, uitleg,
      limieten() { if (spr) { BAK.delete(sleutel()); bakNu(); } tekenBalk(); tekenStempels(); },
      stop() {
        gestopt = true; brd.weg();
        w.removeEventListener('pointerup', opUp); w.removeEventListener('pointercancel', opUp);
        if (mq) mq.removeEventListener('change', opMaat);
      },
      _: { fase: () => fase, ronde: () => ronde, draai, hoek: () => a.hoek, vakBoven: () => (((Math.round(-a.hoek / (TWEE_PI / N)) % N) + N) % N), loopt: () => brd.loopt() }
    };
  }
})(globalThis);
