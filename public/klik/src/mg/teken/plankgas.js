/* mg/teken/plankgas.js (M2-MG groep 4): het beeld van Plankgas (logica in gedeeld/mg/plankgas.js).
 *
 * Van boven gezien, 's nachts, op ware schaal (1 m = 22 eenheden): een stadsweg met drie rijstroken van 3,5 m, stoepen met
 * lantaarns die plassen licht op het natte asfalt gooien, bomen en daken aan de rand. Jouw auto (4,5 m bij 1,8 m) rijdt
 * omhoog met de koplampen voor zich uit; de politie zit achter je met zwaailichten en komt dichterbij bij elke misser.
 * Per ronde remt er een auto voor je (rode remlichten, stuur naar de vrije strook) of steekt er een vrachtwagen over op een
 * kruispunt (remmen). De auto stuurt met gewicht: een veer met demping (iets doorschieten, de neus draait mee), remmen laat
 * de neus duiken en de weg trager lopen. Bovenin staat wat je moet doen zodra het in beeld komt; onderin de drie tikzones.
 *
 * Tekenen volgens ontwerp 02 §4.4: de weg, de auto's, het licht en de knoppen zijn lagen die één keer vooraf getekend
 * worden; per beeld schuift de weg en worden de auto's en het licht geplakt. Je eigen personage staat linksboven in een
 * rond kader (uit Persoon.sprites van het raamwerk, getekend in voorbereid): jij zit achter het stuur.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.plankgas) return;
  const P = w.OW.mg.plankgas;

  const B = 360, H = 640;
  const M = 22;                                   // eenheden per meter
  const STROOK = 3.5 * M;                         // 77
  const WEG_X = (B - 3 * STROOK) / 2;             // linkerrand van de weg
  const STROOK_X = [0, 1, 2].map(i => WEG_X + STROOK * (i + 0.5));
  const AUTO_L = 4.5 * M, AUTO_B = 1.8 * M;       // 99 bij 40
  const CAR_Y = 404;                              // midden van jouw auto
  const SPAWN_Y = -70;                            // hier komt een hindernis in beeld (midden van de auto, boven de rand)
  const AAN_Y = CAR_Y - AUTO_L - 6;               // midden van de hindernis op het moment van de doorkomst
  const KNOP_Y = 588;
  const KLEUREN = ['#B8BEC6', '#2D5D8C', '#8C2D2D', '#D9D2C2', '#3E6B4A', '#5E4A7A'];

  let K = null;

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // Jij achter het stuur, van voren, in de cabine linksboven. gas-stuur: vijf standen van hard naar links (0) via recht (2)
  // naar hard naar rechts (4): handen aan het stuur (de ene hand hoog, de andere laag), het lijf helt mee de bocht in en het
  // hoofd blijft bijna recht. Het beeld kiest de stand uit de draaisnelheid van de auto (dezelfde veer als de auto zelf), dus
  // hij begint te sturen in het beeld van de tik. Remmen: het lijf schiet naar voren (groter en lager in het kader) en veert
  // terug, op de tijd sinds het remmen uit de logica.
  const RIJEN = ['staan', 'gas-stuur'];
  let bewegingKlaar = false;
  function bewegingen() {
    const Pp = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !Pp || !Pp.beweging || !Man || !Man.houding) return;
    const { arm } = Man.houding;
    const stand = (k) => ({ al: arm(96 - 26 * k, 82 + 16 * k, 'grijp', 22 + 8 * k), ar: arm(96 + 26 * k, 82 - 16 * k, 'grijp', 22 - 8 * k),
      kantel: 12 * k, zijw: 9 * k, kopK: -4 * k });
    Pp.beweging('gas-stuur', { kant: 'voor', n: 5, duur: 400, cel: { w: 0.74, h: 1.04, ax: 0.5 }, sleutels: [
      { t: 0, h: stand(-1) }, { t: 0.25, h: stand(-0.5), in: 'lineair' }, { t: 0.5, h: stand(0), in: 'lineair' },
      { t: 0.75, h: stand(0.5), in: 'lineair' }, { t: 1, h: stand(1), in: 'lineair' }
    ] });
    bewegingKlaar = true;
  }
  // De vignet (donkere randen, sterkte 0,5) lag per beeld als laag over het hele doek. Nu: het zijdelingse deel zit in de
  // weg, per beeld alleen een verloop boven en onder (één keer gemaakt). Benadering van MG.decor.vignet per as:
  // 0,5 × (afstand tot het midden − 126) / 335.
  const VIG = { rand: 54, zij: 0.081, boven: 188, onder: 440, alfaBoven: 0.28, alfaOnder: 0.3 };
  let vigB = null, vigO = null;

  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }
  function zachtIn(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }

  // ---------------------------------------------------------------- de weg (herhaalt elke 640 eenheden)
  function tekenWeg(g) {
    const D = MG.decor;
    // daken en stoep
    g.fillStyle = '#0D1218'; g.fillRect(0, 0, B, H);
    for (const [x0, x1] of [[0, 20], [B - 20, B]]) {
      for (let y = 0; y < H; y += 80) {
        g.fillStyle = ['#1B2026', '#22262B', '#171B20', '#262124'][(y / 80 + (x0 ? 1 : 0)) % 4];
        g.fillRect(x0, y + 1, x1 - x0, 78);
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x0, y + 1, x1 - x0, 2);
        if ((y / 80) % 2) { g.fillStyle = '#FFD88A'; g.fillRect(x0 + (x0 ? 4 : 10), y + 30, 6, 6); D.gloed(g, x0 + (x0 ? 7 : 13), y + 33, 14, '#FFD88A', 0.4); }
      }
    }
    for (const [x0, x1] of [[20, WEG_X], [WEG_X + 3 * STROOK, B - 20]]) {
      g.fillStyle = '#222A32'; g.fillRect(x0, 0, x1 - x0, H);
      g.strokeStyle = 'rgba(8,12,16,0.7)'; g.lineWidth = 1; g.beginPath();
      for (let y = 0; y < H; y += 20) { g.moveTo(x0, y); g.lineTo(x1, y); }
      g.moveTo((x0 + x1) / 2, 0); g.lineTo((x0 + x1) / 2, H);
      g.stroke();
    }
    // asfalt: donker, nat, met korrel
    g.fillStyle = D.lin(g, WEG_X, 0, WEG_X + 3 * STROOK, 0, ['#0F141A', '#131920', '#0F141A']);
    g.fillRect(WEG_X, 0, 3 * STROOK, H);
    const r = D.rng(91);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.25)'; g.fillRect(WEG_X + r() * 3 * STROOK, r() * H, 1.5, 1.5); }
    // plassen die glanzen
    for (let i = 0; i < 7; i++) {
      const x = WEG_X + 20 + r() * (3 * STROOK - 40), y = r() * H;
      g.save(); g.translate(x, y); g.scale(1, 0.5); g.fillStyle = 'rgba(120,150,180,0.06)'; g.beginPath(); g.arc(0, 0, 18 + r() * 20, 0, Math.PI * 2); g.fill(); g.restore();
    }
    // stoepranden
    g.fillStyle = '#56606A'; g.fillRect(WEG_X - 3, 0, 3, H); g.fillRect(WEG_X + 3 * STROOK, 0, 3, H);
    // strepen: doorgetrokken buitenkant, onderbroken tussen de stroken (3 m streep, 9 m gat: periode 12 m → 264; 640 is geen
    // veelvoud, daarom streep 40 en gat 40: periode 80)
    g.fillStyle = '#C9C2B2';
    g.fillRect(WEG_X + 4, 0, 2, H); g.fillRect(WEG_X + 3 * STROOK - 6, 0, 2, H);
    for (let i = 1; i < 3; i++) for (let y = 0; y < H; y += 80) g.fillRect(WEG_X + i * STROOK - 1.5, y, 3, 40);
    // lantaarns op beide stoepen (periode 320) met een plas licht op weg en stoep
    for (const y of [60, 380, 60 + 640, 380 - 640, 220 + 640, 220]) {
      for (const [x, kant] of [[WEG_X - 14, 1], [WEG_X + 3 * STROOK + 14, -1]]) {
        const yy = kant > 0 ? y : y + 160;
        g.save(); g.translate(x + kant * 44, yy); g.scale(1, 0.8); D.gloed(g, 0, 0, 128, '#FFC870', 0.42); g.restore();
        g.fillStyle = '#2C3A36'; g.fillRect(x - 2, yy - 2, 4, 4);
        g.strokeStyle = '#2C3A36'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + kant * 22, yy); g.stroke();
        g.fillStyle = '#FFF2C8'; g.fillRect(x + kant * 22 - 3, yy - 3, 6, 6);
        D.gloed(g, x + kant * 22, yy, 16, '#FFF2C8', 0.7);
      }
    }
    // bomen op de stoep (kruinen van boven)
    for (const [x, y] of [[38, 140], [38, 460], [B - 38, 300], [B - 38, 600], [B - 38, -40]]) {
      D.schaduw(g, x + 6, y + 8, 26, 22, 0.5);
      g.fillStyle = '#16261C'; g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1F3526'; g.beginPath(); g.arc(x - 5, y - 5, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2B4733'; g.beginPath(); g.arc(x - 8, y - 9, 7, 0, Math.PI * 2); g.fill();
    }
    // het zijdelingse deel van de vignet zit in de weg (die schuift alleen omlaag)
    for (const [x0, x1] of [[0, VIG.rand], [B, B - VIG.rand]]) {
      g.fillStyle = D.lin(g, x0, 0, x1, 0, [`rgba(3,6,10,${VIG.zij})`, 'rgba(3,6,10,0)']);
      g.fillRect(Math.min(x0, x1), 0, VIG.rand, H);
    }
  }

  // ---------------------------------------------------------------- auto's van boven (cellen in de laag 'autos')
  // cel: midden (cx, cy) in de laag; auto omhoog gericht
  const CEL_AUTO = i => ({ cx: 30 + i * 60, cy: 60 });       // 6 kleuren verkeer
  const CEL_JIJ = { cx: 30, cy: 180 }, CEL_POLITIE = { cx: 90, cy: 180 };
  const CEL_LICHT = { x: 120, y: 120, b: 120, h: 200 };       // koplampen: bundel naar boven, voet op y + h
  const CEL_BLAUW = { x: 250, y: 120, b: 60, h: 60 }, CEL_ROOD = { x: 250, y: 190, b: 60, h: 60 }, CEL_REM = { x: 310, y: 120, b: 50, h: 50 };
  const CEL_TRUCK = { x: 0, y: 340, b: 300, h: 80 };          // van links naar rechts gericht, midden in de cel
  const CEL_KNAL = { x: 300, y: 260, b: 60, h: 60 };
  const CEL_ZEBRA = { x: 0, y: 440, b: B, h: 90 };            // kruispunt: stopstreep en zebra over de hele breedte

  function auto(g, cx, cy, kleur, o) {
    o = o || {};
    const L = o.lang || AUTO_L, b = o.breed || AUTO_B, x = cx - b / 2, y = cy - L / 2;
    MG.decor.schaduw(g, cx + 3, cy + 4, b * 0.75, L * 0.55, 0.6);
    // carrosserie met licht van linksboven
    g.fillStyle = '#05070A'; pil(g, x - 1, y - 1, b + 2, L + 2, 9); g.fill();
    g.fillStyle = MG.decor.lin(g, x, 0, x + b, 0, [[0, shade(kleur, 0.25)], [0.3, kleur], [0.8, shade(kleur, -0.25)], [1, shade(kleur, -0.45)]]);
    pil(g, x, y, b, L, 8); g.fill();
    // motorkap, voorruit, dak, achterruit
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 4, y + L * 0.08, b - 8, 1.5);
    g.fillStyle = '#0B121A'; pil(g, x + 4, y + L * 0.3, b - 8, L * 0.15, 4); g.fill();
    g.fillStyle = 'rgba(150,190,230,0.25)'; g.fillRect(x + 6, y + L * 0.31, (b - 12) * 0.4, 2);
    g.fillStyle = shade(kleur, -0.12); pil(g, x + 4, y + L * 0.46, b - 8, L * 0.28, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 6, y + L * 0.47, b - 12, 2);
    g.fillStyle = '#0B121A'; pil(g, x + 5, y + L * 0.75, b - 10, L * 0.1, 3); g.fill();
    // spiegels
    g.fillStyle = shade(kleur, -0.3); g.fillRect(x - 3, y + L * 0.3, 3, 5); g.fillRect(x + b, y + L * 0.3, 3, 5);
    // koplampen en achterlichten
    g.fillStyle = '#FFF4D6'; g.fillRect(x + 3, y + 1, 8, 3); g.fillRect(x + b - 11, y + 1, 8, 3);
    g.fillStyle = '#7A1A1E'; g.fillRect(x + 3, y + L - 4, 9, 3); g.fillRect(x + b - 12, y + L - 4, 9, 3);
    if (o.politie) {
      g.fillStyle = '#F2F2EE'; pil(g, x, y, b, L, 8); g.fill();
      g.fillStyle = '#1E4FA8'; g.fillRect(x, y + L * 0.12, b, 6); g.fillRect(x, y + L * 0.86, b, 6);
      g.fillStyle = '#F28A1E'; g.fillRect(x, y + L * 0.12 + 6, b, 2);
      g.fillStyle = '#0B121A'; pil(g, x + 4, y + L * 0.3, b - 8, L * 0.15, 4); g.fill();
      g.fillStyle = '#D9DCE0'; pil(g, x + 4, y + L * 0.46, b - 8, L * 0.28, 4); g.fill();
      g.fillStyle = '#2050C8'; g.fillRect(x + 6, y + L * 0.55, (b - 12) / 2, 6);
      g.fillStyle = '#C82030'; g.fillRect(x + b / 2, y + L * 0.55, (b - 12) / 2, 6);
      g.fillStyle = '#FFF4D6'; g.fillRect(x + 3, y + 1, 8, 3); g.fillRect(x + b - 11, y + 1, 8, 3);
    }
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const k = c => Math.max(0, Math.min(255, Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f))));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => k(c).toString(16).padStart(2, '0')).join('');
  }

  function tekenAutos(g) {
    const D = MG.decor;
    KLEUREN.forEach((k, i) => auto(g, CEL_AUTO(i).cx, CEL_AUTO(i).cy, k));
    auto(g, CEL_JIJ.cx, CEL_JIJ.cy, '#B0262C');
    // jouw auto: twee witte strepen over de motorkap (je herkent hem meteen)
    g.fillStyle = 'rgba(240,235,225,0.85)';
    g.fillRect(CEL_JIJ.cx - 6, CEL_JIJ.cy - AUTO_L / 2 + 3, 4, AUTO_L * 0.26); g.fillRect(CEL_JIJ.cx + 2, CEL_JIJ.cy - AUTO_L / 2 + 3, 4, AUTO_L * 0.26);
    auto(g, CEL_POLITIE.cx, CEL_POLITIE.cy, '#F2F2EE', { politie: true });
    // koplampbundels: twee kegels naar boven, warm wit, vervagend
    {
      const c = CEL_LICHT, voet = c.y + c.h, cx = c.x + c.b / 2;
      for (const dx of [-12, 12]) {
        g.save(); g.beginPath(); g.moveTo(cx + dx - 3, voet); g.lineTo(cx + dx * 2.6 - 34, c.y); g.lineTo(cx + dx * 2.6 + 34, c.y); g.lineTo(cx + dx + 3, voet); g.closePath();
        g.fillStyle = D.lin(g, 0, voet, 0, c.y, ['rgba(255,244,214,0.38)', 'rgba(255,244,214,0.12)', 'rgba(255,244,214,0)']); g.fill(); g.restore();
      }
      D.gloed(g, cx - 12, voet - 2, 10, '#FFF4D6', 0.9); D.gloed(g, cx + 12, voet - 2, 10, '#FFF4D6', 0.9);
    }
    D.gloed(g, CEL_BLAUW.x + 30, CEL_BLAUW.y + 30, 30, '#3A6BFF', 0.9);
    D.gloed(g, CEL_ROOD.x + 30, CEL_ROOD.y + 30, 30, '#FF3040', 0.9);
    D.gloed(g, CEL_REM.x + 25, CEL_REM.y + 25, 24, '#FF2A2A', 0.85);
    // vrachtwagen dwars (12 m bij 2,5 m): cabine rechts (rijdt naar rechts), oplegger met een zeil
    {
      const c = CEL_TRUCK, L = 12 * M, b = 2.5 * M, x = c.x + (c.b - L) / 2, y = c.y + (c.h - b) / 2;
      D.schaduw(g, x + L / 2 + 4, y + b / 2 + 4, L * 0.55, b * 0.7, 0.6);
      g.fillStyle = '#05070A'; g.fillRect(x - 1, y - 1, L + 2, b + 2);
      g.fillStyle = D.lin(g, 0, y, 0, y + b, ['#8A9098', '#6E747C', '#4C5158']); g.fillRect(x, y, L * 0.76, b);
      g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 1; i < 10; i++) g.fillRect(x + i * L * 0.076, y + 2, 1.5, b - 4);
      g.fillStyle = '#C8A12E'; g.fillRect(x + L * 0.78, y + 1, L * 0.22 - 1, b - 2);
      g.fillStyle = '#0B121A'; g.fillRect(x + L * 0.93, y + 5, 5, b - 10);
      g.fillStyle = '#FFF4D6'; g.fillRect(x + L - 3, y + 3, 3, 7); g.fillRect(x + L - 3, y + b - 10, 3, 7);
      g.fillStyle = '#FF9A2E'; g.fillRect(x + 2, y - 1, 4, 3); g.fillRect(x + L * 0.5, y - 1, 4, 3);
    }
    // knal
    {
      const cx = CEL_KNAL.x + 30, cy = CEL_KNAL.y + 30;
      D.gloed(g, cx, cy, 30, '#FFD35A', 0.55);
      g.fillStyle = '#FFD35A'; g.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 : 24, h = i * Math.PI / 8; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(h) * r, cy + Math.sin(h) * r); }
      g.closePath(); g.fill();
    }
    // kruispunt: stopstreep en zebrapad over de hele weg, een dwarsweg zonder stoep
    {
      const c = CEL_ZEBRA;
      g.fillStyle = '#121820'; g.fillRect(0, c.y + 14, B, 62);
      g.fillStyle = '#C9C2B2';
      g.fillRect(WEG_X, c.y + 80, 3 * STROOK, 4);
      for (let x = WEG_X + 6; x < WEG_X + 3 * STROOK - 6; x += 16) g.fillRect(x, c.y, 9, 12);
      g.fillStyle = 'rgba(200,194,178,0.6)'; for (let x = 4; x < B; x += 40) g.fillRect(x, c.y + 44, 20, 2);
    }
  }

  // ---------------------------------------------------------------- ui: tikzones, vignet, kop met jou
  const CUE_Y = 52;
  const CUE = { links: 0, rechts: 60, rem: 120 };
  function tekenUi(g, tk) {
    const D = MG.decor;
    g.fillStyle = D.lin(g, 0, KNOP_Y - 20, 0, H, ['rgba(5,8,11,0)', 'rgba(5,8,11,0.85)']); g.fillRect(0, KNOP_Y - 20, B, H - KNOP_Y + 20);
    const zones = [['← Stuur', 60], ['Rem', 180], ['Stuur →', 300]];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    zones.forEach(([tekst, x], i) => {
      g.fillStyle = 'rgba(30,38,48,0.85)'; pil(g, x - 52, KNOP_Y + 6, 104, 38, 19); g.fill();
      g.strokeStyle = i === 1 ? (K.gezocht || '#E5484D') : (K.lijnSterk || '#3A4654'); g.lineWidth = 1.5; pil(g, x - 51.5, KNOP_Y + 6.5, 103, 37, 18.5); g.stroke();
      g.fillStyle = K.tekst || '#EDE6D8'; g.font = `700 15px ${K.fKop}`; g.fillText(tekst, x, KNOP_Y + 25);
    });
    // kop: pil voor de pips, rechts de snelheidsmeter, links jij achter het stuur
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, B / 2 - 80, 10, 160, 28, 14); g.fill();
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, B - 92, 10, 82, 28, 14); g.fill();
    void tk;                                      // jij achter het stuur: per beeld in cabine() (hij beweegt)
  }
  // de cabine linksboven: jij van voren achter het stuur, het lijf mee in de bocht, naar voren bij remmen
  const CAB = { x: 40, y: 42, r: 30 };
  let cabVerloop = null;
  function cabine(g, tk, k, voor) {
    if (!cabVerloop) {
      cabVerloop = g.createLinearGradient(0, CAB.y - CAB.r, 0, CAB.y + CAB.r);
      cabVerloop.addColorStop(0, '#22303E'); cabVerloop.addColorStop(1, '#0E141B');
    }
    g.fillStyle = 'rgba(6,10,14,0.8)'; g.beginPath(); g.arc(CAB.x, CAB.y, CAB.r + 3, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(CAB.x, CAB.y, CAB.r, 0, Math.PI * 2); g.clip();
    g.fillStyle = cabVerloop; g.fillRect(CAB.x - CAB.r, CAB.y - CAB.r, 2 * CAB.r, 2 * CAB.r);
    // achterruit met het blauw-rode schijnsel van de politie
    g.fillStyle = 'rgba(90,120,200,0.16)'; g.fillRect(CAB.x - CAB.r, CAB.y - CAB.r, 2 * CAB.r, 16);
    if (tk.persoon) {
      const i = Math.max(0, Math.min(4, Math.round((k + 1) * 2)));
      const sch = 1 + 0.13 * voor, h = 150 * sch;
      tk.persoon.teken(g, 'gas-stuur:' + i, CAB.x + k * 1.5, CAB.y - 26 + 0.93 * h + 7 * voor, h);
    }
    // het stuur (in perspectief) draait mee; het dashboard eronder
    g.save(); g.translate(CAB.x, CAB.y + 19 + 3 * voor); g.scale(1, 0.42); g.rotate(k * 0.9);
    g.strokeStyle = '#0A0D11'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#3A434D'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 17, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.restore();
    g.fillStyle = '#0B0F14'; g.fillRect(CAB.x - CAB.r, CAB.y + 22, 2 * CAB.r, 12);
    g.fillStyle = '#E08A2E'; g.fillRect(CAB.x - 6, CAB.y + 25, 12, 2);
    g.restore();
    g.strokeStyle = K.messing || '#C9A24A'; g.lineWidth = 2.5; g.beginPath(); g.arc(CAB.x, CAB.y, CAB.r + 1, 0, Math.PI * 2); g.stroke();
  }
  function tekenCues(g) {
    const zet = (y, tekst, kleur) => {
      g.font = `700 22px ${K.fKop}`;
      const b = g.measureText(tekst).width + 52, x = (B - b) / 2;
      g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, y + 6, b, 44, 22); g.fill();
      g.fillStyle = kleur; pil(g, x, y + 3, b, 44, 22); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; pil(g, x + 8, y + 6, b - 16, 9, 5); g.fill();
      g.fillStyle = K.bgDiep; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tekst, B / 2, y + 26);
    };
    zet(CUE.links, '← Uitwijken', K.messing);
    zet(CUE.rechts, 'Uitwijken →', K.messing);
    zet(CUE.rem, 'Remmen!', K.gezocht);
  }

  // ---------------------------------------------------------------- per beeld
  // sturen met gewicht: een ondergedempte veer (iets doorschieten), deterministisch uit de wissels
  const OMEGA = 15, ZETA = 0.55, WD = OMEGA * Math.sqrt(1 - ZETA * ZETA);
  function stap(tau) {
    if (tau <= 0) return 0;
    const s = tau / 1000;
    return 1 - Math.exp(-ZETA * OMEGA * s) * (Math.cos(WD * s) + ZETA / Math.sqrt(1 - ZETA * ZETA) * Math.sin(WD * s));
  }
  function xOp(spel, t, traag) {
    const ws = spel.wissels();
    if (!ws.length) return STROOK_X[spel.baan()];
    let x = STROOK_X[ws[0].van];
    for (const wv of ws) x += (STROOK_X[wv.naar] - STROOK_X[wv.van]) * stap((t - wv.t) * (traag || 1));
    return x;
  }

  const goed = x => x === 'precies' || x === 'raak';

  // Plakken op het pixelraster van het doek: bron en doel op hele apparaatpixels, zodat de browser kopieert in plaats van
  // herbemonstert (een weg die op een halve pixel schuift kostte per beeld een veelvoud en werd er wazig van).
  // b en h: de maat in het beeld (standaard die van de bron); alleen met dezelfde maat is het een zuivere kopie.
  function plak(g, laag, ls, sx, sy, sb, sh, dx, dy, b, h) {
    const X = Math.round(sx * ls), Y = Math.round(sy * ls), W = Math.round(sb * ls), Hh = Math.round(sh * ls);
    if (W <= 0 || Hh <= 0) return;
    if (b == null || (b === sb && h === sh)) g.drawImage(laag, X, Y, W, Hh, Math.round(dx * ls) / ls, Math.round(dy * ls) / ls, W / ls, Hh / ls);
    else g.drawImage(laag, X, Y, W, Hh, dx, dy, b, h);
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = Math.min(20, 140 / Math.max(1, n - 1)), x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = '#05080B'; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : goed(u) ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (u === 'precies') { g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, 4, 4); }
    }
  }

  const teken = {
    voorbereid(tk) {
      K = MG.kleuren();
      vigB = vigO = cabVerloop = null;
      tk.laag('weg', tekenWeg);
      tk.laag('autos', tekenAutos);
      tk.laag('cues', tekenCues);
      tk.laag('ui', g => tekenUi(g, tk));
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const Lv = spel.reactie(bron).tot;
      const weg = tk.laag('weg'), autos = tk.laag('autos'), ls = weg.width / B;
      const D = MG.decor;
      const cel = (c, x, y, b, h) => plak(g, autos, ls, c.x, c.y, c.b, c.h, x, y, b || c.b, h || c.h);
      const autoCel = (c, cx, cy, hoek) => {
        const bb = 58, hh = 112;
        if (hoek) { g.save(); g.translate(cx, cy); g.rotate(hoek); g.drawImage(autos, (c.cx - bb / 2) * ls, (c.cy - hh / 2) * ls, bb * ls, hh * ls, -bb / 2, -hh / 2, bb, hh); g.restore(); }
        else plak(g, autos, ls, c.cx - bb / 2, c.cy - hh / 2, bb, hh, cx - bb / 2, cy - hh / 2);
      };

      // ---- de weg schuift met de snelheid (remmen = trager)
      const rit = spel.rit();
      // de weg schuift omlaag en loopt rond, op hele apparaatpixels
      const WH = weg.height, O = Math.round((((rit.weg * M) % H + H) % H) * ls) % WH;
      g.drawImage(weg, 0, 0, weg.width, WH - O, 0, O / ls, B, (WH - O) / ls);
      if (O > 0) g.drawImage(weg, 0, WH - O, weg.width, O, 0, 0, B, O / ls);

      // ---- wat er nu (en net) gebeurt
      const items = [];
      const remP = (eerste, teken) => (eerste && eerste.actie === 'rem' ? (eerste.t - teken) / Lv : null);
      const pos = (teken, eerste, tt) => {
        let p = (tt - teken) / Lv;
        const pr = remP(eerste, teken);
        if (pr != null && p > pr) p = pr + (p - pr) * 0.45;        // geremd: de kruising komt trager naderbij
        return p;
      };
      if (st.fase === 'zicht') items.push({ soort: st.gebeurtenis, p: pos(st.teken, st.eerste, t), baan: st.van, vrij: st.vrij, naast: st.naast, kleur: st.kleur, uit: null, teken: st.teken });
      if (l && (st.fase !== 'zicht' || l.ronde === st.ronde - 1)) {
        items.push({ soort: l.gebeurtenis, p: pos(l.teken, l.soort === 'fout' || l.soort === 'tijd' ? null : { actie: 'rem', t: l.teken + (l.rt || 0) }, t),
          baan: l.van, vrij: l.vrij, naast: l.naast, kleur: l.kleur, uit: l.soort, teken: l.teken });
      }
      const xJij = xOp(spel, t), vx = (xJij - xOp(spel, t - 16)) / 16;
      // remmen: het lijf en de neus schieten naar voren en veren een fractie terug, op de tijd sinds het remmen
      const remMs = rit.rem && rit.remSinds != null ? Math.max(0, t - rit.remSinds) : -1;
      const remVoor = remMs < 0 ? 0 : remMs < 120 ? Math.sin(remMs / 120 * Math.PI / 2) : 0.55 + 0.45 * Math.exp(-(remMs - 120) / 110) * Math.cos((remMs - 120) / 60);
      const duik = 5 * remVoor;
      for (const it of items) {
        const y = SPAWN_Y + it.p * (AAN_Y - SPAWN_Y);
        if (y > H + 80) continue;
        if (it.soort === 'auto') {
          const banen = [it.baan];
          if (it.naast) { for (let b = 0; b < 3; b++) if (b !== it.baan && b !== it.vrij) banen.push(b); }
          banen.forEach((b, i) => {
            const yy = y - i * 34;
            autoCel(CEL_AUTO((it.kleur + i * 2) % KLEUREN.length), STROOK_X[b], yy);
            // remlichten: fel rood met een gloed op het natte asfalt
            g.globalAlpha = 0.9; cel(CEL_REM, STROOK_X[b] - 25, yy + AUTO_L / 2 - 20, 50, 50); g.globalAlpha = 1;
            g.fillStyle = '#FF3838'; g.fillRect(STROOK_X[b] - 17, yy + AUTO_L / 2 - 4, 9, 3); g.fillRect(STROOK_X[b] + 8, yy + AUTO_L / 2 - 4, 9, 3);
          });
        } else {
          // kruispunt met een vrachtwagen die van links naar rechts oversteekt: op p = 1 staat hij midden op de weg
          cel(CEL_ZEBRA, 0, y - 45 - 60, B, 90);
          const tp = (t - it.teken) / Lv;                              // de vrachtwagen rijdt op zijn eigen klok
          const tx = -280 + (tp + 0.05) * (STROOK_X[1] + 150);
          cel(CEL_TRUCK, tx - 150, y - 40 - 40, 300, 80);
        }
      }

      // ---- jij: veer naar de strook, neus draait mee, remmen laat de neus duiken; koplampen ervoor
      const leeftijd = l ? t - l.t : 1e9;
      const klap = l && !goed(l.soort) && leeftijd < 480 && st.fase !== 'klaar';
      const schud = klap ? Math.sin(leeftijd / 18) * 5 * (1 - leeftijd / 480) : 0;
      // de neus draait mee met het sturen; een restje van de veer (onzichtbaar klein) telt als recht, zodat de auto en zijn
      // licht dan op hele pixels geplakt worden in plaats van gedraaid
      let hoek = Math.max(-0.35, Math.min(0.35, vx * 2.2));
      if (Math.abs(hoek) < 0.003) hoek = 0;
      const yJij = CAR_Y + duik;
      g.globalAlpha = rit.rem ? 0.55 : 0.85;
      if (hoek) {
        g.save(); g.translate(xJij + schud, yJij); g.rotate(hoek);
        g.drawImage(autos, CEL_LICHT.x * ls, CEL_LICHT.y * ls, CEL_LICHT.b * ls, CEL_LICHT.h * ls, -CEL_LICHT.b / 2, -AUTO_L / 2 - CEL_LICHT.h + 4, CEL_LICHT.b, CEL_LICHT.h);
        g.restore();
      } else plak(g, autos, ls, CEL_LICHT.x, CEL_LICHT.y, CEL_LICHT.b, CEL_LICHT.h, xJij + schud - CEL_LICHT.b / 2, yJij - AUTO_L / 2 - CEL_LICHT.h + 4);
      g.globalAlpha = 1;
      // vering: de bak hangt een fractie naar buiten in de bocht (rolt) en duikt bij remmen; het licht en de wielen niet
      const rol = Math.max(-3, Math.min(3, -vx * 22));
      if (remVoor > 0.01) {
        g.save(); g.translate(xJij + schud + rol, yJij - 2 * remVoor); g.scale(1 - 0.02 * remVoor, 1 - 0.035 * remVoor);
        autoCel(CEL_JIJ, 0, 0, hoek); g.restore();
      } else autoCel(CEL_JIJ, xJij + schud + rol, yJij, hoek);
      if (rit.rem) {
        g.save(); g.translate(xJij + schud, yJij); g.rotate(hoek);
        g.drawImage(autos, CEL_REM.x * ls, CEL_REM.y * ls, CEL_REM.b * ls, CEL_REM.h * ls, -25, AUTO_L / 2 - 22, 50, 50);
        g.fillStyle = '#FF4040'; g.fillRect(-17, AUTO_L / 2 - 4, 9, 3); g.fillRect(8, AUTO_L / 2 - 4, 9, 3);
        g.restore();
      }
      if (klap) { g.globalAlpha = 1 - leeftijd / 480; cel(CEL_KNAL, xJij - 30, yJij - AUTO_L / 2 - 40, 60, 60); g.globalAlpha = 1; }
      if (l && goed(l.soort) && leeftijd < 360 && st.fase !== 'klaar') {
        const k = leeftijd / 360; g.fillStyle = K.geld; g.globalAlpha = 1 - k;
        for (let i = 0; i < 6; i++) { const h = i * Math.PI / 3 + 0.4; g.fillRect(xJij + Math.cos(h) * (26 + 40 * k) - 2, yJij + Math.sin(h) * (26 + 40 * k) - 2, 4, 4); }
        g.globalAlpha = 1;
      }

      // ---- de politie achter je, dichterbij bij elke misser; zwaailichten om en om
      const doel = Math.max(0, st.gemist), vorig = Math.max(0, st.gemist - (l && !goed(l.soort) ? 1 : 0));
      const gat = (150 - 22 * vorig) + ((150 - 22 * doel) - (150 - 22 * vorig)) * zachtIn(leeftijd / 500);
      const xPol = xOp(spel, t - 260, 0.8), yPol = CAR_Y + Math.max(108, gat);
      autoCel(CEL_POLITIE, xPol, yPol);
      const fase = Math.floor(t / 130) % 2;
      g.globalAlpha = 0.95; cel(fase ? CEL_BLAUW : CEL_ROOD, xPol - 30 - (fase ? 8 : -8), yPol - 10, 60, 60);
      g.globalAlpha = 0.35; cel(fase ? CEL_BLAUW : CEL_ROOD, xPol - 70, yPol - 80, 140, 140); g.globalAlpha = 1;

      // ---- snelheid: strepen langs de randen
      g.fillStyle = 'rgba(220,232,245,0.12)';
      for (let i = 0; i < 8; i++) {
        const x = i % 2 ? 6 + (i * 7) % 14 : B - 8 - (i * 5) % 14, lang = 40 + (i * 13) % 30;
        const y = ((rit.weg * M * (1.4 + (i % 3) * 0.2) + i * 131) % (H + lang)) - lang;
        g.fillRect(x, y, 1.5, lang);
      }

      // ---- ui
      if (!vigB) {
        vigB = g.createLinearGradient(0, 0, 0, VIG.boven); vigB.addColorStop(0, `rgba(3,6,10,${VIG.alfaBoven})`); vigB.addColorStop(1, 'rgba(3,6,10,0)');
        vigO = g.createLinearGradient(0, VIG.onder, 0, H); vigO.addColorStop(0, 'rgba(3,6,10,0)'); vigO.addColorStop(1, `rgba(3,6,10,${VIG.alfaOnder})`);
      }
      g.fillStyle = vigB; g.fillRect(0, 0, B, VIG.boven);
      g.fillStyle = vigO; g.fillRect(0, VIG.onder, B, H - VIG.onder);
      const ui = tk.laag('ui');
      plak(g, ui, ls, 0, 6, B, 58, 0, 6);                               // je gezicht, de pips en de snelheid
      plak(g, ui, ls, 0, KNOP_Y - 20, B, H - KNOP_Y + 20, 0, KNOP_Y - 20); // de tikzones
      if (st.fase === 'zicht' && !st.eerste) {
        const y = st.gebeurtenis === 'blok' ? CUE.rem : st.vrij < st.baan ? CUE.links : CUE.rechts;
        plak(g, tk.laag('cues'), ls, 0, y, B, 52, 0, CUE_Y);
      }
      // de handen gaan meteen (in het beeld van de tik) aan het stuur; het lijf volgt met de auto mee
      const ws = spel.wissels(), wl = ws.length ? ws[ws.length - 1] : null;
      let ruk = 0;
      if (wl && t >= wl.t && t - wl.t < 360) ruk = Math.sign(STROOK_X[wl.naar] - STROOK_X[wl.van]) * (t - wl.t < 200 ? 0.7 : 0.7 * (1 - (t - wl.t - 200) / 160));
      cabine(g, tk, Math.max(-1, Math.min(1, ruk + hoek / 0.3)), remVoor);
      pips(g, st);
      g.fillStyle = K.tekst; g.font = `700 14px ${K.fKop}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`${Math.round(rit.v * 3.6)} km/u`, B - 51, 25);   // tekst-check: uitzondering u-vorm km/u is de eenheid, geen aanspreekvorm
      void a; void D;
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('plankgas', {
    titel: 'Plankgas',
    uitleg: {
      tekst: 'De politie zit achter je. Remt er een auto voor je, stuur dan naar de vrije strook. Steekt er een vrachtwagen over, rem dan.',
      toetsen: [['← of → (A of D)', 'sturen'], ['↓, S of spatie', 'remmen'], ['Tik links of rechts', 'sturen'], ['Tik in het midden', 'remmen'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: P.tabel,
    acties: P.ACTIES,
    doek: { breed: B, hoog: H },
    logica: P,
    teken,
    persoon: { get rijen() { bewegingen(); return RIJEN; }, hoogte: 140 }
  });
})(globalThis);
