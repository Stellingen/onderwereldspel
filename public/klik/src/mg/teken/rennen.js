/* mg/teken/rennen.js (M2-MG groep 4): het beeld van Rennen (logica in gedeeld/mg/rennen.js).
 *
 * Zijaanzicht van een grachtenstraat bij nacht, in lagen die elk met hun eigen snelheid verschuiven (parallax): de lucht met
 * de hoogbouw staat stil, de grachtenpanden schuiven langzaam, de natte stoep met lantaarns, paaltjes en weerschijn schuift
 * precies zo snel als jij rent (dezelfde snelheid als de hindernissen, zodat niets glijdt). Jij rent naar rechts over drie
 * banen; twee agenten zitten achter je en komen dichterbij bij elke misser. Van rechts komt per ronde een hindernis: een
 * dranghek (springen), een steiger met een balk (bukken) of een container op je baan (uitwijken). Bovenin staat zodra hij
 * in beeld komt wat je moet doen; onderin drie grote knoppen (Spring, Buk, Wijk uit) die oplichten zodra je drukt.
 *
 * Tekenen volgens ontwerp 02 §4.4: lucht, panden, stoep, de hindernissen en de knoppen zijn lagen die één keer vooraf
 * getekend worden; per beeld alleen plakken en verschuiven, plus de mensen uit de sprites. Jij: Persoon.sprites van het
 * raamwerk (rencyclus `rennen:0..7` op de afgelegde weg, `springen:0..1` in een boog, `bukken:0`, struikelen met
 * `vallen:0..3`); de agenten: Persoon.spritesNu in voorbereid. Geen mens wordt hier zelf getekend.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.rennen) return;
  const R = w.OW.mg.rennen;

  const B = 360, H = 640;
  const PX = 140;                              // jij: anker tussen de voeten
  const SPAWN = B + 46;                        // hier komt een hindernis in beeld (net buiten de rand: hij schuift erin)
  const BAAN_Y = [414, 460, 508];              // voeten per baan (achter, midden, voor)
  const BAAN_S = [0.84, 0.92, 1.0];            // schaal per baan (diepte)
  const LENGTE = 132;                          // 1,80 m op de voorste baan: 1 m = 73 eenheden
  const M = LENGTE / 1.8;
  const MUUR = 386, STOEP_EIND = 532, KNOP_Y = R.KNOP_Y;
  const SCHUIN = 0.34;                         // schuine projectie: per eenheid diepte (omhoog) zoveel naar rechts
  const PAS = 0.45 * M;                        // afstand per beeld van de rencyclus (8 beelden = één dubbele pas van 3,6 m)
  const LUCHT_TOT = 224;                       // onder deze lijn dekken de panden de lucht helemaal af (gemeten: 100% dekkend
                                               // vanaf 220); daar hoeft de lucht niet meer onder geplakt te worden

  const GRIJS = { l: '#9AA6B2', b: '#6E7A86', s: '#4A545E', d: '#2E353C' };
  const ROOD = '#C8343C', WIT = '#E8E2D6';
  const CONT = [{ l: '#3E6E8E', b: '#2C536D', s: '#1F3C50', d: '#142835' }, { l: '#8E6A2C', b: '#6D5020', s: '#4F3A17', d: '#33250E' },
    { l: '#4A7A4E', b: '#365A39', s: '#264028', d: '#18291A' }];

  let K = null, agent = null, renDuur = null, agentDuur = null, renNamen = null, agentNamen = null;
  function cyclusNamen(beelden, rij) {
    const heeft = n => !beelden || beelden.includes(n);
    const fijn = heeft(rij + ':0.5');
    return Array.from({ length: fijn ? 16 : 8 }, (_, i) => rij + ':' + (fijn ? i / 2 : i));
  }
  // beeld uit een cyclus op een deel van de cyclus (0..1, loopt rond)
  const uitCyclus = (namen, deel) => namen[Math.floor(((deel % 1) + 1) % 1 * namen.length) % namen.length];

  // ---------------------------------------------------------------- beweging (B3, 19 december)
  // De man kijkt opzij naar links (OW.Man); hier rent hij naar rechts, dus elk beeld gespiegeld om zijn anker.
  // Bewegingen uit sleutelstanden (overleg personage, B1): elk begint in het beeld van de toets (fase 0 = de pas waarin je
  // drukt) en wordt afgespeeld op de voortgang van de beweging uit de logica, niet op een eigen klok.
  //   ren-sprong  afzet (laden, strekken), zweven met de knieën op, reiken naar de grond, neerkomen (7 beelden over de sprong)
  //   ren-land    doorveren na de landing en terug in de pas (3 beelden, 200 ms)
  //   ren-duik    laag en voorover onder de balk door, en weer omhoog (5 beelden over het bukken)
  //   ren-wijk    een zijstap met het gewicht mee, schouders gedraaid (3 beelden over het uitwijken)
  //   ren-struikel blijven haken, voorover, een vangstap en doorrennen (6 beelden, 520 ms)
  //   ren-grijp   (agent) een hand naar je kraag (4 beelden, 450 ms)
  // De rijen komen in het blad via persoon.rijen (getter: OW.Persoon is er pas als de bundel persoon geladen is).
  const LAND_MS = 200, STRUIKEL_MS = 520, GRIJP_MS = 450;
  const RIJEN = ['rennen', 'staan', 'ren-sprong', 'ren-land', 'ren-duik', 'ren-wijk', 'ren-struikel'];
  let bewegingKlaar = false;
  function bewegingen() {
    const P = w.OW && w.OW.Persoon, Man = w.OW && w.OW.Man;
    if (bewegingKlaar || !P || !P.beweging || !Man || !Man.houding) return;
    const { been, arm } = Man.houding;
    P.beweging('ren-sprong', { kant: 'zij', n: 7, duur: 560, cel: { w: 0.78, h: 1.06, ax: 0.58 }, sleutels: [
      { t: 0, h: { l: been(34, 64, -6), r: been(-18, 46, -24), al: arm(-36, 40, 'vuist'), ar: arm(-28, 50, 'vuist'), buig: 22, kop: 10 } },
      { t: 0.18, h: { l: been(-26, 8, -38), r: been(74, 96, 4), al: arm(118, 30, 'vuist'), ar: arm(-34, 44, 'vuist'), buig: 10, kop: 4 }, in: 'aanzet' },
      { t: 0.5, h: { l: been(40, 98, -12), r: been(86, 112, 6), al: arm(96, 48, 'vuist'), ar: arm(22, 62, 'vuist'), buig: 18, kop: 8 }, in: 'uitloop' },
      { t: 0.8, h: { l: been(-6, 70, -20), r: been(50, 22, 16), al: arm(66, 40, 'vuist'), ar: arm(-12, 50, 'vuist'), buig: 12, kop: 4 }, in: 'aanUit' },
      { t: 1, h: { l: been(-12, 44, -12), r: been(34, 30, 10), al: arm(48, 50, 'vuist'), ar: arm(-22, 42, 'vuist'), buig: 15, kop: 6 }, in: 'aanzet' }
    ] });
    P.beweging('ren-land', { kant: 'zij', n: 3, duur: LAND_MS, cel: { w: 0.7, h: 1.02, ax: 0.5 }, sleutels: [
      { t: 0, h: { l: been(-14, 72, -16), r: been(52, 86, 0), al: arm(30, 62, 'vuist'), ar: arm(-32, 52, 'vuist'), buig: 26, kop: 12 } },
      { t: 0.5, h: { l: been(-22, 40, -24), r: been(30, 52, 4), al: arm(14, 66, 'vuist'), ar: arm(-6, 70, 'vuist'), buig: 18, kop: 10 }, in: 'uitloop' },
      { t: 1, h: ['rennen', 2], in: 'aanUit' }
    ] });
    P.beweging('ren-duik', { kant: 'zij', n: 5, duur: 620, cel: { w: 0.92, h: 1.0, ax: 0.62 }, sleutels: [
      { t: 0, h: { l: been(40, 70, 0), r: been(-24, 70, -26), al: arm(50, 40, 'vuist'), ar: arm(-10, 60, 'vuist'), buig: 30, kop: 18 } },
      { t: 0.22, h: { l: been(80, 114, 4), r: been(-34, 98, -36), al: arm(74, 26, 'vuist'), ar: arm(44, 50, 'vuist'), buig: 50, kop: 30 }, in: 'aanzet' },
      { t: 0.72, h: { l: been(86, 122, 4), r: been(-28, 106, -38), al: arm(80, 22, 'vuist'), ar: arm(50, 46, 'vuist'), buig: 54, kop: 32 }, in: 'lineair' },
      { t: 1, h: ['rennen', 3], in: 'uitloop' }
    ] });
    P.beweging('ren-wijk', { kant: 'zij', n: 3, duur: 170, cel: { w: 0.76, h: 1.04, ax: 0.58 }, sleutels: [
      { t: 0, h: { l: been(34, 56, 0), r: been(-34, 64, -22), al: arm(64, 30, 'vuist', 40), ar: arm(-52, 40, 'vuist', 30), buig: 20, draai: 10, kop: 8 } },
      { t: 0.5, h: { l: been(10, 40, 0), r: been(-12, 50, -10), al: arm(40, 40, 'vuist', 30), ar: arm(-30, 46, 'vuist', 20), buig: 16, draai: 6, kop: 6 }, in: 'uitloop' },
      { t: 1, h: ['rennen', 4], in: 'aanUit' }
    ] });
    P.beweging('ren-struikel', { kant: 'zij', n: 6, duur: STRUIKEL_MS, cel: { w: 0.92, h: 1.04, ax: 0.62 }, sleutels: [
      { t: 0, h: { l: been(18, 30, 0), r: been(-46, 100, -50), al: arm(104, 22, 'grijp'), ar: arm(66, 30, 'grijp'), buig: 34, kop: 18 } },
      { t: 0.3, h: { l: been(66, 74, 4), r: been(-40, 62, -30), al: arm(92, 30, 'grijp'), ar: arm(28, 60, 'grijp'), buig: 42, kop: 26 }, in: 'uitloop' },
      { t: 0.65, h: { l: been(-12, 40, -20), r: been(50, 72, 0), al: arm(-30, 40, 'vuist'), ar: arm(58, 60, 'vuist'), buig: 26, kop: 14 }, in: 'aanUit' },
      { t: 1, h: ['rennen', 5], in: 'aanUit' }
    ] });
    P.beweging('ren-grijp', { kant: 'zij', n: 4, duur: GRIJP_MS, cel: { w: 0.86, h: 1.04, ax: 0.6 }, sleutels: [
      { t: 0, h: ['rennen', 2] },
      { t: 0.4, h: { l: been(52, 44, 0), r: been(-36, 62, -30), al: arm(94, 4, 'grijp'), ar: arm(-30, 50, 'vuist'), buig: 18, kop: 8 }, in: 'aanzet' },
      { t: 1, h: ['rennen', 4], in: 'uitloop' }
    ] });
    bewegingKlaar = true;
  }
  const SPIEGEL = { spiegel: true };
  const beeldVan = (rij, p, n) => rij + ':' + Math.max(0, Math.min(n - 1, Math.floor(p * n)));
  // De vignet (donkere randen, sterkte 0,55 over het speelveld) werd per beeld als laag over het hele doek gelegd. Nu zit hij
  // in de lagen die dat kunnen dragen: helemaal in de lucht (staat stil), het verticale deel onderin de stoep (schuift
  // alleen opzij); per beeld alleen de linker- en rechterrand, met een verloop dat één keer gemaakt wordt.
  // Benadering van MG.decor.vignet: per as 0,55 × (afstand tot het midden − 126) / 268.
  const VIGNET = 0.55;
  const VIG = { y0: 394, onder: Math.round(VIGNET * (KNOP_Y - 268 - 126) / 268 * 1000) / 1000, rand: 54, rondAlfa: Math.round(VIGNET * 54 / 268 * 1000) / 1000, top: 140 };
  let vigL = null, vigR = null;
  let laatsteDruk = { soort: null, t: -1e9 };

  // ---------------------------------------------------------------- lagen
  function tekenLucht(g) {
    const D = MG.decor;
    D.lucht(g, B, 300, { zaad: 31, sterren: 36, maan: { x: 292, y: 70, r: 15 } });
    D.skyline(g, B, { basis: 250, hoog: 150, zaad: 18 });
    g.fillStyle = '#0B1119'; g.fillRect(0, 250, B, 140);
    // de vignet zit in de lagen die stilstaan (hier de lucht) en in de stoep; per beeld alleen nog twee smalle randen
    g.save(); g.beginPath(); g.rect(0, 0, B, 392); g.clip(); MG.decor.vignet(g, B, KNOP_Y, VIGNET); g.restore();
  }

  function tekenGevels(g) {
    const D = MG.decor;
    D.gevels(g, 0, 290, MUUR, { zaad: 14, hoog: 236, licht: 0.5, plint: 34 });
    // een steeg tussen de laatste en de eerste panden: donker, met één lamp boven een deur
    g.fillStyle = D.lin(g, 0, 160, 0, MUUR, ['#0A0F15', '#121A22']);
    g.fillRect(291, 150, 69, MUUR - 150);
    g.fillStyle = '#1C2630'; g.fillRect(310, 300, 30, MUUR - 300);
    g.fillStyle = '#2A3642'; g.fillRect(310, 300, 30, 3);
    D.gloed(g, 325, 292, 40, '#FFD88A', 0.4);
    g.fillStyle = '#FFE3A0'; g.fillRect(321, 288, 8, 5);
    D.reclame(g, 186, 250, 64, 18, { tekst: 'Café', kleur: '#FF6A5C' });
    // plint donkerder en natte voet
    g.fillStyle = 'rgba(5,8,12,0.55)'; g.fillRect(0, MUUR - 18, B, 18);
    D.mist(g, MUUR - 70, B, 70, 0.18);
  }

  // de stoep: tegels in schuine projectie, de stoeprand, een strook natte weg; lantaarns en paaltjes; herhaalt elke 180
  function tekenStoep(g) {
    const D = MG.decor;
    g.fillStyle = D.lin(g, 0, MUUR, 0, STOEP_EIND, ['#1A232C', '#202B35', '#18212A']);
    g.fillRect(0, MUUR, B, STOEP_EIND - MUUR);
    // tegelvoegen: rijen per baan en schuine voegen (diepte), periode 30 zodat het naadloos herhaalt
    g.strokeStyle = 'rgba(6,10,14,0.65)'; g.lineWidth = 1;
    g.beginPath();
    for (let y = MUUR + 14; y < STOEP_EIND; y += 22) { g.moveTo(0, y); g.lineTo(B, y); }
    for (let x = -60; x < B + 60; x += 30) { g.moveTo(x, STOEP_EIND); g.lineTo(x + (STOEP_EIND - MUUR) * SCHUIN, MUUR); }
    g.stroke();
    g.fillStyle = 'rgba(170,195,215,0.05)';
    for (let y = MUUR + 16; y < STOEP_EIND; y += 22) g.fillRect(0, y, B, 2);
    // stoeprand en weg
    g.fillStyle = '#3A4550'; g.fillRect(0, STOEP_EIND, B, 5);
    g.fillStyle = '#56636F'; g.fillRect(0, STOEP_EIND, B, 1.5);
    g.fillStyle = D.lin(g, 0, STOEP_EIND + 5, 0, KNOP_Y, ['#0C1116', '#080B0F']);
    g.fillRect(0, STOEP_EIND + 5, B, KNOP_Y - STOEP_EIND - 5);
    // lantaarns (periode 180) met lichtplas op de natte tegels en een streep in de weg; ook net buiten beeld, voor de naad
    for (const x of [-110, 70, 250, 430]) {
      D.lantaarn(g, x, MUUR + 4, { hoog: 196 });
      g.save(); g.translate(x + 26, 462); g.scale(1, 0.34); D.gloed(g, 0, 0, 130, '#FFD88A', 0.34); g.restore();
      // natte tegels: de lamp spiegelt als een lange warme streep op de stoep
      D.weerschijn(g, x + 8, MUUR + 10, 110, { b: 16 });
      D.weerschijn(g, x + 52, STOEP_EIND + 6, 12, { b: 14 });
    }
    // paaltjes langs de rand (periode 60)
    for (let x = 30 - 60; x < B + 60; x += 60) {
      D.schaduw(g, x, STOEP_EIND - 2, 7, 2, 0.5);
      g.fillStyle = '#5A2A24'; g.fillRect(x - 3, STOEP_EIND - 30, 6, 28);
      g.fillStyle = '#7C3A30'; g.fillRect(x - 3, STOEP_EIND - 30, 2, 28);
      g.fillStyle = '#D8CFC0'; g.fillRect(x - 3, STOEP_EIND - 24, 6, 3);
      g.beginPath(); g.fillStyle = '#5A2A24'; g.arc(x, STOEP_EIND - 30, 3.5, Math.PI, 0); g.fill();
    }
    // de onderkant van de vignet (alleen op wat er al staat): donkerder naar de knoppen toe
    g.save(); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = D.lin(g, 0, VIG.y0, 0, KNOP_Y, ['rgba(3,6,10,0)', `rgba(3,6,10,${VIG.onder})`]);
    g.fillRect(0, VIG.y0, B, KNOP_Y - VIG.y0);
    g.restore();
  }

  // hindernissen, één keer getekend in cellen van de laag 'dingen' (bron) en per beeld naar hun plek geplakt
  // cel = {x, y, b, h, ax, ay}: (ax, ay) = het punt dat op (x van de hindernis, voet voorste baan) komt
  const CEL = {
    hek: { x: 0, y: 280, b: 120, h: 260, ax: 20, ay: 520 },
    steigerAchter: { x: 120, y: 200, b: 120, h: 340, ax: 140, ay: 520 },
    steigerVoor: { x: 240, y: 200, b: 120, h: 340, ax: 260, ay: 520 },
    blok: [{ x: 0, y: 0, b: 120, h: 120, ax: 6, ay: 104 }, { x: 120, y: 0, b: 120, h: 120, ax: 126, ay: 112 },
      { x: 240, y: 0, b: 120, h: 130, ax: 246, ay: 120 }],
    knal: { x: 0, y: 130, b: 70, h: 70, ax: 35, ay: 165 },
    zaklamp: { x: 80, y: 130, b: 170, h: 70, ax: 84, ay: 165 },
    rug: { x: 260, y: 130, b: 100, h: 150, ax: 310, ay: 270 },
    schaduw: { x: 0, y: 560, b: 100, h: 24 },        // grondschaduw (midden 50, 572; 48 bij 10), per beeld geschaald
    rood: { x: 120, y: 560, b: 70, h: 8 }            // rode rand links (dreiging), per beeld uitgerekt
  };
  function punt(ax, ay, diepte, hoogte) { return [ax + diepte * SCHUIN, ay - diepte - hoogte]; }

  function tekenDingen(g) {
    const D = MG.decor;
    const diep = BAAN_Y[2] - BAAN_Y[0] + 26;          // van voor tot achter op de stoep (eenheden omhoog)
    // ---- dranghek: één metalen hek dwars over de stoep, met rood-wit lint
    {
      const c = CEL.hek, ax = c.ax, ay = c.ay, hoog = 1.1 * M;
      D.schaduw(g, ax + 24, ay - 4, 40, 6, 0.5);
      const v = [punt(ax, ay, 0, 0), punt(ax, ay, diep, 0), punt(ax, ay, diep, hoog), punt(ax, ay, 0, hoog)];
      // stijlen en spijlen
      g.strokeStyle = GRIJS.d; g.lineWidth = 5;
      g.beginPath(); g.moveTo(...v[0]); g.lineTo(...v[3]); g.moveTo(...v[1]); g.lineTo(...v[2]); g.stroke();
      g.strokeStyle = GRIJS.b; g.lineWidth = 3;
      g.beginPath(); g.moveTo(...v[0]); g.lineTo(...v[3]); g.moveTo(...v[1]); g.lineTo(...v[2]); g.stroke();
      g.lineWidth = 1.6; g.strokeStyle = GRIJS.l;
      g.beginPath();
      for (let i = 1; i < 12; i++) { const d = diep * i / 12, a = punt(ax, ay, d, 6), b = punt(ax, ay, d, hoog - 4); g.moveTo(...a); g.lineTo(...b); }
      g.stroke();
      g.lineWidth = 4; g.strokeStyle = GRIJS.l;
      g.beginPath(); g.moveTo(...v[3]); g.lineTo(...v[2]); g.moveTo(...punt(ax, ay, 0, 8)); g.lineTo(...punt(ax, ay, diep, 8)); g.stroke();
      // lint
      for (let i = 0; i < 10; i++) {
        const a = punt(ax, ay, diep * i / 10, hoog * 0.62), b = punt(ax, ay, diep * (i + 1) / 10, hoog * 0.62);
        g.strokeStyle = i % 2 ? WIT : ROOD; g.lineWidth = 7; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      }
      // voeten
      g.fillStyle = GRIJS.d; g.fillRect(v[0][0] - 12, v[0][1] - 4, 24, 5); g.fillRect(v[1][0] - 10, v[1][1] - 4, 20, 4);
    }
    // ---- steiger: palen voor en achter, een balk op hoofdhoogte met planken, en een rood-wit bord eraan
    {
      const balk = 1.12 * M, top = 1.7 * M;
      for (const [c, deel] of [[CEL.steigerAchter, 'achter'], [CEL.steigerVoor, 'voor']]) {
        const ax = c.ax, ay = c.ay;
        if (deel === 'achter') {
          D.schaduw(g, ax + 30, ay - 4, 48, 6, 0.45);
          g.fillStyle = GRIJS.s;
          for (const d of [diep, diep * 0.5]) { const a = punt(ax, ay, d, 0), b = punt(ax, ay, d, top); g.fillRect(a[0] - 2.5, b[1], 5, a[1] - b[1]); }
          // planken bovenop (achterkant) en een net
          g.fillStyle = 'rgba(60,110,90,0.35)';
          g.beginPath(); g.moveTo(...punt(ax, ay, diep, balk)); g.lineTo(...punt(ax, ay, diep, top)); g.lineTo(...punt(ax, ay, 0, top)); g.lineTo(...punt(ax, ay, 0, balk)); g.fill();
        } else {
          // de balk dwars over de stoep op hoofdhoogte (rood-wit), de voorste paal en een bord
          const a0 = punt(ax, ay, 0, balk), a1 = punt(ax, ay, diep, balk);
          g.lineCap = 'butt';
          g.strokeStyle = '#1A1E22'; g.lineWidth = 14; g.beginPath(); g.moveTo(a0[0], a0[1] + 2); g.lineTo(a1[0], a1[1] + 2); g.stroke();
          for (let i = 0; i < 8; i++) {
            const p = punt(ax, ay, diep * i / 8, balk), q = punt(ax, ay, diep * (i + 1) / 8, balk);
            g.strokeStyle = i % 2 ? WIT : ROOD; g.lineWidth = 10; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke();
          }
          const v0 = punt(ax, ay, 0, 0), v1 = punt(ax, ay, 0, top);
          g.fillStyle = GRIJS.d; g.fillRect(v0[0] - 4, v1[1], 8, v0[1] - v1[1]);
          g.fillStyle = GRIJS.l; g.fillRect(v0[0] - 4, v1[1], 2.5, v0[1] - v1[1]);
          g.fillStyle = GRIJS.d; g.fillRect(v0[0] - 10, v0[1] - 4, 20, 5);
          // planken bovenop (voorkant)
          g.fillStyle = '#5E4B37'; g.beginPath(); g.moveTo(...punt(ax, ay, 0, top)); g.lineTo(...punt(ax, ay, diep, top)); g.lineTo(...punt(ax, ay, diep, top - 7)); g.lineTo(...punt(ax, ay, 0, top - 7)); g.fill();
          // bord "Werk in uitvoering": rode driehoek
          const bx = v0[0] + 4, by = a0[1] + 14;
          g.fillStyle = WIT; g.beginPath(); g.moveTo(bx, by + 30); g.lineTo(bx + 17, by); g.lineTo(bx + 34, by + 30); g.closePath(); g.fill();
          g.strokeStyle = ROOD; g.lineWidth = 4; g.stroke();
          g.fillStyle = '#111'; g.fillRect(bx + 15.5, by + 11, 3, 10); g.fillRect(bx + 15.5, by + 23, 3, 3);
          D.gloed(g, a0[0] + 20, a0[1], 30, '#FF6A5C', 0.2);
        }
      }
    }
    // ---- container per baan (2,0 m lang, 1,4 m hoog) met een knipperlicht erop
    for (let i = 0; i < 3; i++) {
      const c = CEL.blok[i], s = BAAN_S[i], L = CONT[i], x0 = c.ax, y0 = c.ay, lang = 1.3 * M * s, hoog = 1.2 * M * s, d = 22 * s;
      D.schaduw(g, x0 + lang / 2 + 6, y0, lang * 0.6, 5, 0.55);
      // bovenkant en zijkant in schuine projectie
      g.fillStyle = L.l; g.beginPath(); g.moveTo(x0, y0 - hoog); g.lineTo(x0 + d * SCHUIN * 1.5, y0 - hoog - d); g.lineTo(x0 + lang + d * SCHUIN * 1.5, y0 - hoog - d); g.lineTo(x0 + lang, y0 - hoog); g.fill();
      g.fillStyle = L.b; g.fillRect(x0, y0 - hoog, lang, hoog);
      g.fillStyle = L.s; g.fillRect(x0 + lang - 4, y0 - hoog, 4, hoog);
      g.fillStyle = L.d; g.fillRect(x0, y0 - 6, lang, 6);
      g.fillStyle = 'rgba(0,0,0,0.28)'; for (let x = x0 + 8; x < x0 + lang - 6; x += 9) g.fillRect(x, y0 - hoog + 6, 2, hoog - 14);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x0, y0 - hoog, lang, 2);
      // gestreepte band en een oranje lamp
      for (let x = x0; x < x0 + lang - 6; x += 12) { g.fillStyle = (x - x0) % 24 ? WIT : ROOD; g.fillRect(x, y0 - hoog * 0.45, 12, 5 * s); }
      g.fillStyle = '#FF9A2E'; g.fillRect(x0 + lang * 0.5 - 3, y0 - hoog - d * 0.5 - 6, 6, 6);
      D.gloed(g, x0 + lang * 0.5, y0 - hoog - d * 0.5 - 3, 22, '#FF9A2E', 0.55);
    }
    // ---- zaklamp van een agent: een koele lichtbundel naar rechts
    {
      const c = CEL.zaklamp, x0 = c.ax, y0 = c.ay;
      g.save(); g.beginPath(); g.moveTo(x0, y0 - 3); g.lineTo(x0 + 160, y0 - 32); g.lineTo(x0 + 160, y0 + 30); g.lineTo(x0, y0 + 3); g.closePath();
      g.fillStyle = D.lin(g, x0, 0, x0 + 160, 0, ['rgba(220,235,255,0.42)', 'rgba(220,235,255,0)']); g.fill(); g.restore();
      D.gloed(g, x0 + 2, y0, 12, '#DDEBFF', 0.8);
    }
    // ---- randlicht achter een agent: blauw schijnsel van een zwaailicht verderop, zodat hij loskomt van het donker
    {
      const c = CEL.rug;
      g.save(); g.translate(c.ax, c.ay - 70); g.scale(0.6, 1); D.gloed(g, 0, 0, 80, '#4A7CFF', 0.45); g.restore();
    }
    // ---- knal: een ster als je iets raakt
    {
      const c = CEL.knal, cx = c.x + 35, cy = c.y + 35;
      D.gloed(g, cx, cy, 34, '#FFD35A', 0.5);
      g.fillStyle = '#FFD35A'; g.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? 11 : 28, h = i * Math.PI / 8; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(h) * r, cy + Math.sin(h) * r); }
      g.closePath(); g.fill();
      g.fillStyle = '#FFF6DA'; g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.fill();
    }
    // ---- grondschaduw en de rode rand: hier één keer, per beeld alleen geplakt (geen verloop per beeld)
    D.schaduw(g, CEL.schaduw.x + 50, CEL.schaduw.y + 12, 48, 10, 1);
    { const c = CEL.rood; g.fillStyle = D.lin(g, c.x, 0, c.x + c.b, 0, ['rgba(200,40,50,1)', 'rgba(200,40,50,0)']); g.fillRect(c.x, c.y, c.b, c.h); }
  }

  // de knoppen onderin, de vignet en de kop met de pips; ook de aanwijzingen bovenin (in cellen rechts boven)
  const KNOPPEN = [{ soort: 'spring', tekst: 'Spring', hint: '↑ of spatie' }, { soort: 'buk', tekst: 'Buk', hint: '↓' },
    { soort: 'wijk', tekst: 'Wijk uit', hint: '← of →' }];
  function pil(g, x, y, b, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h); }
  function icoon(g, soort, cx, cy, kleur) {
    g.strokeStyle = kleur; g.fillStyle = kleur; g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    if (soort === 'spring') { g.moveTo(cx - 12, cy + 9); g.lineTo(cx + 12, cy + 9); g.moveTo(cx, cy + 4); g.lineTo(cx, cy - 11); g.moveTo(cx - 7, cy - 4); g.lineTo(cx, cy - 11); g.lineTo(cx + 7, cy - 4); }
    else if (soort === 'buk') { g.moveTo(cx - 12, cy - 9); g.lineTo(cx + 12, cy - 9); g.moveTo(cx, cy - 4); g.lineTo(cx, cy + 11); g.moveTo(cx - 7, cy + 4); g.lineTo(cx, cy + 11); g.lineTo(cx + 7, cy + 4); }
    else { g.moveTo(cx - 13, cy); g.lineTo(cx + 13, cy); g.moveTo(cx - 7, cy - 6); g.lineTo(cx - 13, cy); g.lineTo(cx - 7, cy + 6); g.moveTo(cx + 7, cy - 6); g.lineTo(cx + 13, cy); g.lineTo(cx + 7, cy + 6); }
    g.stroke();
  }
  const CUE_Y = 52;
  function tekenUi(g) {
    // balk onderin
    g.fillStyle = MG.decor.lin(g, 0, KNOP_Y, 0, H, ['#0B1016', '#05080B']); g.fillRect(0, KNOP_Y, B, H - KNOP_Y);
    g.fillStyle = K.messingDiep || '#6B5320'; g.fillRect(0, KNOP_Y, B, 1.5);
    KNOPPEN.forEach((k, i) => {
      const x = i * 120 + 8, y = KNOP_Y + 9, b = 104, h = 74;
      g.fillStyle = 'rgba(0,0,0,0.5)'; pil(g, x + 2, y + 3, b, h, 14); g.fill();
      g.fillStyle = K.vlak2 || '#1E2630'; pil(g, x, y, b, h, 14); g.fill();
      g.strokeStyle = K.lijnSterk || '#3A4654'; g.lineWidth = 1.5; pil(g, x + 0.5, y + 0.5, b - 1, h - 1, 14); g.stroke();
      icoon(g, k.soort, x + b / 2, y + 22, K.messingLicht || '#F6D27A');
      g.fillStyle = K.tekst || '#EDE6D8'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 16px ${K.fKop}`; g.fillText(k.tekst, x + b / 2, y + 48);
      g.fillStyle = K.tekst2 || '#A9A294'; g.font = `500 10px ${K.fTekst}`; if (!MG.telefoon || !MG.telefoon()) g.fillText(k.hint, x + b / 2, y + 64);   // toetsen alleen met een toetsenbord (hertest punt 20)
    });
    // kop: donkere pil achter de pips
    g.fillStyle = 'rgba(6,10,14,0.72)'; pil(g, B / 2 - 92, 10, 184, 28, 14); g.fill();
  }
  // de aanwijzingen (cellen in de laag 'lucht', onder de lucht die geplakt wordt): per soort een pil met icoon
  const CUE = { spring: { y: 420 }, buk: { y: 480 }, wijk: { y: 540 } };   // in de laag 'lucht', onder wat geplakt wordt
  function tekenCues(g) {
    for (const k of KNOPPEN) {
      const y = CUE[k.soort].y, tekst = k.tekst;
      g.font = `700 22px ${K.fKop}`;
      const b = g.measureText(tekst).width + 74, x = (B - b) / 2;
      g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, y + 6, b, 44, 22); g.fill();
      g.fillStyle = K.messing; pil(g, x, y + 3, b, 44, 22); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; pil(g, x + 8, y + 6, b - 16, 9, 5); g.fill();
      icoon(g, k.soort, x + 28, y + 25, K.bgDiep);
      g.fillStyle = K.bgDiep; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(tekst, x + 48, y + 26);
    }
  }

  // ---------------------------------------------------------------- per beeld
  // Plakken op het pixelraster van het doek: bron en doel op hele apparaatpixels, zodat de browser kopieert in plaats van
  // herbemonstert. Een schuivende laag op een halve pixel kostte per beeld vier keer zoveel en werd er wazig van.
  // (ls = apparaatpixels per spel-eenheid van de lagen; gelijk aan die van het doek, behalve na een doekstap omlaag)
  function plak(g, laag, ls, sx, sy, sb, sh, dx, dy) {
    const X = Math.round(sx * ls), Y = Math.round(sy * ls), W = Math.round(sb * ls), Hh = Math.round(sh * ls);
    if (W > 0 && Hh > 0) g.drawImage(laag, X, Y, W, Hh, Math.round(dx * ls) / ls, Math.round(dy * ls) / ls, W / ls, Hh / ls);
  }
  // een laag van de volle breedte die naar links schuift en rond loopt (off in spel-eenheden)
  function band(g, laag, ls, y, h, off) {
    const W = laag.width, O = Math.round((((off % B) + B) % B) * ls) % W;
    const Y = Math.round(y * ls), Hh = Math.round(h * ls), dy = Y / ls, dh = Hh / ls;
    g.drawImage(laag, O, Y, W - O, Hh, 0, dy, (W - O) / ls, dh);
    if (O > 0) g.drawImage(laag, 0, Y, O, Hh, (W - O) / ls, dy, O / ls, dh);
  }

  function zachtIn(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }

  function tekenAgent(g, naam, x, y, h, spiegel) {
    if (!agent) return;
    const b = agent.beelden[naam] || agent.beelden[Object.keys(agent.beelden)[0]];
    const s = h / agent.H, dx = x - b.ax * s, dy = y - b.ay * s;
    // gespiegeld om het anker: de man kijkt naar links, de agent rent naar rechts
    g.save(); g.translate(x * 2, 0); g.scale(-1, 1);
    g.drawImage(agent.doek, b.x, b.y, b.w, b.h, dx, dy, b.w * s, b.h * s);
    g.restore();
    void spiegel;
  }

  function pips(g, st) {
    const n = st.rondes, r = 6, tussen = Math.min(20, 160 / Math.max(1, n - 1)), x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = '#05080B'; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : (u === 'precies' || u === 'raak') ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (u === 'precies') { g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, 4, 4); }
    }
  }

  const goed = x => x === 'precies' || x === 'raak';

  const teken = {
    voorbereid(tk) {
      K = MG.kleuren();
      vigL = vigR = null;
      laatsteDruk = { soort: null, t: -1e9 };
      tk.laag('lucht', g => { tekenLucht(g); tekenCues(g); });
      tk.laag('gevels', tekenGevels);
      tk.laag('stoep', tekenStoep);
      tk.laag('dingen', tekenDingen);
      tk.laag('ui', tekenUi);
      // de agenten: een andere persoon in marineblauw, uit dezelfde tekenaar; nooit jouw sleutel
      const P = w.OW.Persoon;
      let zaad = 7301, spec = P.spec(P.willekeurig(zaad, { rol: 'agent' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'agent' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      bewegingen();
      agent = P.spritesNu(spec, { H: P.spriteMaat(LENGTE * 0.92 * css, 1, dpr), rijen: ['rennen', 'ren-grijp'],
        aan: { boven: 'lang', bovenKleur: 'marine', onder: 'pantalon', onderKleur: 'marine', schoen: 'net', schoenKleur: 'zwart', jas: 'marine', jasMat: 'bomber' } });
      renDuur = P.bewegingDuur('rennen', tk.persoon) || { duur: 680, pas: 1.28 };
      agentDuur = P.bewegingDuur('rennen', { spec }) || renDuur;
      // de namen van de rencyclus één keer (16 beelden, of 8 als het blad dun is): per beeld geen tekstwerk
      renNamen = cyclusNamen(tk.persoon && tk.persoon.beelden, 'rennen');
      agentNamen = cyclusNamen(Object.keys(agent.beelden), 'rennen');
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const Lv = spel.reactie(bron).tot;
      const v = (SPAWN - PX) / Lv;                 // eenheden per ms: de hindernis is op het teken + L bij jou
      const s = v * t;                            // afgelegde weg in eenheden
      const ls = tk.laag('lucht').width / B;
      const dingen = tk.laag('dingen');
      const cel = (c, x, y) => plak(g, dingen, ls, c.x, c.y, c.b, c.h, x - (c.ax - c.x), y - (c.ay - c.y));
      const schaduw = (x, y, rb, rh, sterkte) => {
        const c = CEL.schaduw, sx = rb / 48, sy = rh / 10;
        g.globalAlpha = sterkte;
        g.drawImage(dingen, c.x * ls, c.y * ls, c.b * ls, c.h * ls, x - 50 * sx, y - 12 * sy, c.b * sx, c.h * sy);
        g.globalAlpha = 1;
      };

      // ---- decor in lagen, op hele pixels (kopiëren in plaats van herbemonsteren: sneller en scherper); de lucht alleen
      // waar de panden hem niet afdekken
      plak(g, tk.laag('lucht'), ls, 0, 0, B, LUCHT_TOT, 0, 0);
      band(g, tk.laag('gevels'), ls, 120, MUUR - 120, s * 0.32);
      band(g, tk.laag('stoep'), ls, MUUR - 220, KNOP_Y - MUUR + 220, s);

      // ---- de hindernis van nu en die van de vorige ronde (die schuift nog uit beeld)
      const hind = [];
      if (st.fase === 'zicht') hind.push({ soort: st.hindernis, x: PX + v * (st.teken + Lv - t), bezet: st.bezet || [], raak: null, ronde: st.ronde });
      if (l && (st.fase !== 'zicht' || l.ronde === st.ronde - 1)) {
        const x = PX + v * (l.teken + Lv - t);
        if (x > -200) hind.push({ soort: l.hindernis, x, bezet: l.bezet || [], raak: goed(l.soort), ronde: l.ronde, l });
      }

      // ---- jij: baan, beweging en stand
      const bw = spel.beweging(t);
      let baanY = BAAN_Y[st.baan], baanS = BAAN_S[st.baan];
      if (bw && bw.soort === 'wijk') {
        const p = zachtIn((t - bw.t) / (bw.tot - bw.t));
        baanY = BAAN_Y[bw.van] + (BAAN_Y[bw.naar] - BAAN_Y[bw.van]) * p;
        baanS = BAAN_S[bw.van] + (BAAN_S[bw.naar] - BAAN_S[bw.van]) * p;
      }
      const leeftijd = l ? t - l.t : 1e9;
      const struikel = l && !goed(l.soort) && leeftijd < STRUIKEL_MS && st.fase !== 'klaar';
      // de pas volgt de afgelegde weg: per cyclus komt hij pas × zijn lengte vooruit, dan schuift zijn voet niet over de stoep
      const lang = LENGTE * baanS;
      let naam = uitCyclus(renNamen, s / (renDuur.pas * lang)), hoog = 0;
      const voortgang = b => Math.max(0, Math.min(0.999, (t - b.t) / Math.max(1, b.tot - b.t)));
      if (bw && bw.soort === 'spring') {
        const p = voortgang(bw);
        hoog = 1.05 * M * baanS * (1 - Math.pow(2 * p - 1, 4));
        naam = beeldVan('ren-sprong', p, 7);
      } else if (bw && bw.soort === 'buk') {
        naam = beeldVan('ren-duik', voortgang(bw), 5);
      } else if (bw && bw.soort === 'wijk') {
        naam = beeldVan('ren-wijk', voortgang(bw), 3);
      } else if (!bw) {
        // net geland: doorveren en terug in de pas
        const bs = spel.bewegingen(), vorig = bs.length ? bs[bs.length - 1] : null;
        if (vorig && vorig.soort === 'spring' && t >= vorig.tot && t - vorig.tot < LAND_MS) naam = beeldVan('ren-land', (t - vorig.tot) / LAND_MS, 3);
      }
      if (struikel && !(bw && bw.t > l.t)) naam = beeldVan('ren-struikel', leeftijd / STRUIKEL_MS, 6);
      const xJij = PX + (struikel ? -10 * Math.sin(leeftijd / STRUIKEL_MS * Math.PI) : 0);

      // ---- agenten achter je: dichterbij bij elke misser (zacht naar de nieuwe plek)
      const doelGat = Math.max(26, 84 - 15 * st.gemist);
      const vorigGat = Math.max(26, 84 - 15 * Math.max(0, st.gemist - (l && !goed(l.soort) ? 1 : 0)));
      const gat = vorigGat + (doelGat - vorigGat) * zachtIn(leeftijd / 450);
      const agenten = [{ baan: 0, x: PX - gat - 30 + Math.sin(t / 700) * 4, fase: 3 }, { baan: 2, x: PX - gat - 4 + Math.sin(t / 530 + 1) * 4, fase: 6 }];

      // ---- tekenen in volgorde van diepte
      const steigers = hind.filter(h => h.soort === 'steiger');
      for (const h of hind) if (h.soort === 'hek') cel(CEL.hek, h.x - 10, BAAN_Y[2] + 12);
      for (const h of steigers) cel(CEL.steigerAchter, h.x - 18, BAAN_Y[2] + 12);
      for (let baan = 0; baan < 3; baan++) {
        for (const h of hind) if (h.soort === 'blok' && h.bezet.includes(baan)) cel(CEL.blok[baan], h.x - 30, BAAN_Y[baan]);
        for (const ag of agenten) if (ag.baan === baan) {
          const zs = BAAN_S[baan];
          g.globalAlpha = 0.75 + 0.25 * Math.sin(t / 110 + ag.fase); cel(CEL.rug, ag.x, BAAN_Y[baan]); g.globalAlpha = 1;
          schaduw(ag.x, BAAN_Y[baan], 20 * zs, 4, 0.4);
          // de agent rent in zijn eigen pas; na jouw misser grijpt de voorste naar je kraag
          const grijpt = ag.baan === 2 && l && !goed(l.soort) && leeftijd < GRIJP_MS && st.fase !== 'klaar';
          tekenAgent(g, grijpt ? beeldVan('ren-grijp', leeftijd / GRIJP_MS, 4)
            : uitCyclus(agentNamen, s / (agentDuur.pas * LENGTE * zs) + ag.fase / 8), ag.x, BAAN_Y[baan], LENGTE * zs);
          cel(CEL.zaklamp, ag.x + 18 * zs, BAAN_Y[baan] - 0.62 * LENGTE * zs + Math.sin(s / PAS * 0.8 + ag.fase) * 3);
        }
        if (Math.round((baanY - BAAN_Y[0]) / (BAAN_Y[1] - BAAN_Y[0])) === baan && tk.persoon) {
          schaduw(xJij, baanY, 24 * baanS * (1 - hoog / (2 * M)), 4, 0.5);
          tk.persoon.teken(g, naam, xJij, baanY - hoog, lang, SPIEGEL);
        }
      }
      for (const h of steigers) cel(CEL.steigerVoor, h.x - 18, BAAN_Y[2] + 12);

      // ---- terugkoppeling: een knal bij een botsing, sterretjes bij raak
      if (struikel) {
        const k = 1 - leeftijd / 520;
        g.globalAlpha = Math.max(0, k); cel(CEL.knal, xJij + 26, baanY - LENGTE * baanS * 0.55); g.globalAlpha = 1;
      }
      if (l && goed(l.soort) && leeftijd < 380 && st.fase !== 'klaar') {
        const k = leeftijd / 380;
        g.fillStyle = K.geld; g.globalAlpha = 1 - k;
        for (let i = 0; i < 6; i++) { const h = i * Math.PI / 3 + 0.3; g.fillRect(xJij + Math.cos(h) * (20 + 40 * k) - 2, baanY - LENGTE * 0.6 + Math.sin(h) * (20 + 40 * k) - 2, 4, 4); }
        g.globalAlpha = 1;
      }
      // ---- snelheid: strepen in de lucht en over de weg
      g.fillStyle = 'rgba(220,232,245,0.10)';
      for (let i = 0; i < 7; i++) {
        const y = 300 + ((i * 53) % 240), lang = 30 + (i * 17) % 40, x = B - (((s * (1.6 + (i % 3) * 0.3)) + i * 97) % (B + lang));
        g.fillRect(x, y, lang, 1.2);
      }
      // ---- dreiging: de rand links kleurt rood als de agenten dichtbij zijn
      if (st.gemist > 0) {
        const c = CEL.rood;
        g.globalAlpha = Math.min(0.4, 0.12 * st.gemist);
        g.drawImage(dingen, c.x * ls, (c.y + 2) * ls, c.b * ls, 4 * ls, 0, 60, 70, KNOP_Y - 60);
        g.globalAlpha = 1;
      }

      // ---- ui: vignet, knoppen, pips en de aanwijzing
      if (!vigL) {
        vigL = g.createLinearGradient(0, 0, VIG.rand, 0); vigL.addColorStop(0, `rgba(3,6,10,${VIG.rondAlfa})`); vigL.addColorStop(1, 'rgba(3,6,10,0)');
        vigR = g.createLinearGradient(B, 0, B - VIG.rand, 0); vigR.addColorStop(0, `rgba(3,6,10,${VIG.rondAlfa})`); vigR.addColorStop(1, 'rgba(3,6,10,0)');
      }
      g.fillStyle = vigL; g.fillRect(0, VIG.top, VIG.rand, KNOP_Y - VIG.top);
      g.fillStyle = vigR; g.fillRect(B - VIG.rand, VIG.top, VIG.rand, KNOP_Y - VIG.top);
      const ui = tk.laag('ui');
      plak(g, ui, ls, 0, KNOP_Y, B, H - KNOP_Y, 0, KNOP_Y);           // de knoppen
      plak(g, ui, ls, B / 2 - 94, 8, 188, 32, B / 2 - 94, 8);            // de pil achter de pips
      const druk = bw && t - bw.t < 160 ? bw : null;
      if (druk) {
        const i = KNOPPEN.findIndex(k => k.soort === druk.soort);
        g.globalAlpha = 0.35 * (1 - (t - druk.t) / 160); g.fillStyle = K.messing;
        pil(g, i * 120 + 8, KNOP_Y + 9, 104, 74, 14); g.fill(); g.globalAlpha = 1;
      }
      if (st.fase === 'zicht' && !st.eerste) {
        const y = CUE[st.nodig].y;
        plak(g, tk.laag('lucht'), ls, 0, y, B, 52, 0, CUE_Y);
      }
      pips(g, st);
      void laatsteDruk; void a;
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('rennen', {
    titel: 'Rennen',
    uitleg: {
      tekst: 'Je bent betrapt. Ren voor de agenten uit. Spring over een hek, buk onder een steiger en wijk uit voor een container.',
      toetsen: [['Spatie, ↑ of W', 'springen'], ['↓ of S', 'bukken'], ['← of → (A of D)', 'uitwijken'], ['Tik', 'de knoppen onderin'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: R.tabel,
    acties: R.ACTIES,
    doek: { breed: B, hoog: H },
    logica: R,
    teken,
    persoon: { get rijen() { bewegingen(); return RIJEN; }, hoogte: LENGTE },
    melding: { top: '22%' }
  });
})(globalThis);
