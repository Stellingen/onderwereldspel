/* mg/teken/grab.js (M1-10, afwerkronde): het beeld van Grijpen (logica in gedeeld/mg/grab.js).
 *
 * Een terras aan de gracht bij nacht. Achter: de lucht met de maan en de hoogbouw in de verte, de grachtenpanden aan de
 * overkant met warme ramen die in het water spiegelen. Midden: de kade met twee lantaarns, een lichtsnoer over het terras,
 * een haringkar en een tafeltje met een biertje. Voor: natte klinkers die het licht spiegelen en geparkeerde fietsen.
 * Jij staat links, rechts staat iemand met zijn tas op de stoel naast zich.
 *
 * Wat je moet doen staat groot bovenin: een rode pil "Wacht, hij kijkt" zolang hij naar je kijkt, een groene pil
 * "Grijp nu" die klopt zodra hij wegkijkt; dan krijgt de tas een gouden ring. Boven zijn hoofd loopt een balk leeg: zo lang
 * heb je. Na een druk blijft de balk staan met een streep op het moment van je druk. Raak: de tas vliegt naar jou en er
 * spatten munten. Mis: de tas schokt, hij draait zich naar je om en boven je hoofd staat een rood uitroepteken.
 *
 * Mensen komen alleen uit de sprites van Persoon: jij uit het raamwerk (je eigen personage), het doelwit uit hetzelfde
 * model met een vaste andere persoon (Persoon.willekeurig op een vast zaad, rol doelwit), vooraf gebouwd in voorbereid.
 * Het decor (MG.decor) en de vaste teksten staan in lagen die één keer vooraf getekend worden; per beeld wordt alleen het
 * stuk geplakt en getekend dat verandert (nooit het hele doek op een klok).
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.grab) return;

  const B = 360, H = 640;
  const VLOER = 492;
  const JIJ_X = 84, HIJ_X = 268, LENGTE = 224;
  const TAS = { x: 186, y: VLOER - 86 };          // de tas op de stoel naast hem
  const BALK = { x: HIJ_X - 62, y: VLOER - LENGTE - 40, b: 124, h: 12 };
  const VLUCHT = { x: 30, y: VLOER - 190, b: 200, h: 160 };   // het vak waarin de tas naar jou vliegt
  const TASVAK = { x: 136, y: VLOER - 152, b: 100, h: 124 };  // de tas met zijn ring (kloppen en schokken)
  const CUE = { y: 50, h: 56 };                    // de grote aanwijzing bovenin
  const ZAAD_DOELWIT = 4207;                       // vast zaad: altijd dezelfde voorbijganger

  // ---- beeld: het palet van deze scène (kleurladders: licht, basis, schaduw, diep, omtrek) ----
  const STOEL = { l: '#6B5A48', b: '#54463A', s: '#3E342B', d: '#2B241E', o: '#1A1511' };
  const TASSEN = [
    { l: '#D7744F', b: '#B65A39', s: '#8E432A', d: '#64301E', o: '#3E1E12' },
    { l: '#5E8FB8', b: '#456F94', s: '#345673', d: '#243D52', o: '#162533' },
    { l: '#7FAE73', b: '#5F8F55', s: '#476E40', d: '#314C2C', o: '#1E2F1B' },
    { l: '#C9A0D9', b: '#A47CB6', s: '#7D5C8C', d: '#553E60', o: '#352639' },
    { l: '#D9C27A', b: '#B89F55', s: '#8E7A40', d: '#63552C', o: '#3D341B' }
  ];
  const KAR = { l: '#3F6E8C', b: '#2E5670', s: '#224255', d: '#162C3A' };
  const SLAGSCHADUW = '#070C10';
  const WIT = '#F4F6F2';

  // ---- jij in beweging (B2, 19 december). Rust: op de loer, gewicht naar voren, de nabije hand klaar. Grijpen: even terug,
  // de arm schiet uit en trekt terug. Raak: de vuist bij de borst en een korte knik. Mis: hij schrikt en duikt weg.
  // Klaar: rechtop met de tas onder de arm. Uit sleutelstanden (OW.Persoon.beweging, overleg personage "B1"); de beelden
  // komen met je blad bij het openen, tijdens het spelen kiest beeldOp alleen welk beeld. Jij kijkt naar rechts (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { pak: 300, raak: 320, mis: 420, klaar: 480 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been;
    const RUST = { l: V(10, 14, 0), r: V(-8, 10, -2), al: A(2, 34, 'los'), ar: A(-8, 30, 'vuist'), buig: 7, kop: -3, heup: 6, draai: 2 };
    const UIT = { l: V(30, 30, 4), r: V(-22, 12, -10), al: A(64, 2, 'grijp'), ar: A(-34, 40, 'vuist'), buig: 24, kop: 6, heup: 20, draai: 10 };
    const BORST = { l: V(6, 10, 0), r: V(-6, 8, -2), al: A(30, 112, 'vuist'), ar: A(-6, 28, 'vuist'), buig: 4, kop: -2, heup: 4, draai: -2 };
    Pb.beweging('grab-rust', { kant: 'zij', n: 1, duur: 1, sleutels: [{ t: 0, h: RUST }], cel: { w: 0.5, h: 1.03, ax: 0.55 } });
    Pb.beweging('grab-pak', { kant: 'zij', n: 5, duur: DUUR.pak, cel: { w: 0.78, h: 1.03, ax: 0.66 }, sleutels: [
      { t: 0, h: RUST },
      { t: 0.18, h: { l: V(8, 16, 0), r: V(-6, 12, -2), al: A(-6, 58, 'los'), ar: A(-4, 30, 'vuist'), buig: 4, kop: -4, heup: 8, draai: -3 }, in: 'uitloop' },
      { t: 0.45, h: UIT, in: 'aanzet' },
      { t: 0.62, h: Object.assign({}, UIT, { al: A(58, 20, 'vuist') }), in: 'uitloop' },
      { t: 1, h: BORST, in: 'aanUit' }] });
    Pb.beweging('grab-raak', { kant: 'zij', n: 3, duur: DUUR.raak, cel: { w: 0.5, h: 1.03, ax: 0.55 }, sleutels: [
      { t: 0, h: BORST },
      { t: 0.4, h: Object.assign({}, BORST, { kop: -10, buig: 6 }), in: 'uitloop' },
      { t: 1, h: Object.assign({}, BORST, { kop: 0, buig: 3 }), in: (u) => Hb && w.OW.Man.tijd.veer(u, 6, 1.4) }] });
    Pb.beweging('grab-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel: { w: 0.56, h: 1.03, ax: 0.5 }, sleutels: [
      { t: 0, h: RUST },
      { t: 0.3, h: { l: V(-4, 16, -4), r: V(-16, 24, -6), al: A(40, 120, 'los'), ar: A(26, 118, 'los'), buig: -6, kop: -12, heup: 10, draai: -4 }, in: 'uitloop' },
      { t: 1, h: { l: V(2, 16, 0), r: V(-14, 20, -4), al: A(-6, 20, 'vuist'), ar: A(-10, 16, 'vuist'), buig: 12, kop: -16, heup: 12, draai: -2, adem: 1 }, in: 'aanUit' }] });
    Pb.beweging('grab-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel: { w: 0.5, h: 1.03, ax: 0.55 }, sleutels: [
      { t: 0, h: BORST },
      { t: 1, h: { l: V(2, 2, 0), r: V(-4, 2, 0), al: A(18, 96, 'houd'), ar: A(-4, 10, 'vuist'), buig: -2, kop: 4, heup: 0 }, in: 'uitloop' }] });
    Pb.beweging('grab-hij', { kant: 'zij', n: 3, duur: 300, cel: { w: 0.6, h: 1.03, ax: 0.62 }, sleutels: [
      { t: 0, h: 'recht' },
      { t: 0.5, h: { l: V(14, 10, 0), r: V(-10, 6, -4), al: A(76, 30, 'los'), ar: A(-14, 20, 'vuist'), buig: 10, kop: 6, draai: 6 }, in: 'aanzet' },
      { t: 1, h: { l: V(12, 10, 0), r: V(-8, 6, -4), al: A(70, 26, 'los'), ar: A(-12, 20, 'vuist'), buig: 8, kop: 4, draai: 5 }, in: (u) => w.OW.Man.tijd.veer(u, 6, 1.4) }] });
    return true;
  }
  // het doelwit: ziet hij je grijpen, dan draait hij naar je toe, leunt in en steekt zijn hand op
  const RIJ_NIEUW = ['grab-rust', 'grab-pak', 'grab-raak', 'grab-mis', 'grab-klaar'], RIJ_OUD = ['zij', 'lopen', 'staan'];
  const beeldJij = (tk, rij, ms) => (BEW ? Pb.beeldOp(rij, ms, tk.persoon) : 'zij:0');

  let K = null;
  let hij = null;                                   // sprites van het doelwit
  let vorigeSleutel = '';                           // wat er in het vorige beeld stond (alleen tekenen wat verandert)

  function pil(g, x, y, b, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h);
  }

  function blok(g, x, y, b, h, L, slag) {
    if (slag) { g.fillStyle = SLAGSCHADUW; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = L.o || L.d; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = L.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = L.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = L.d; g.fillRect(x, y + h - 2, b, 2);
    g.fillStyle = L.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h - 2);
  }

  // ---------------------------------------------------------------- het decor (één keer, in een laag)
  function haringkar(g, x, y) {
    const D = MG.decor;
    D.schaduw(g, x + 34, y, 46, 5, 0.5);
    // kar met luifel en een lamp
    g.fillStyle = '#0B1116'; g.fillRect(x + 4, y - 34, 4, 34); g.fillRect(x + 60, y - 34, 4, 34);
    blok(g, x, y - 46, 68, 22, KAR);
    g.fillStyle = '#E6E0D2'; g.fillRect(x + 4, y - 42, 60, 3);
    g.font = '700 9px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#E6E0D2'; g.fillText('Haring', x + 34, y - 32);
    g.fillStyle = '#0B1116'; g.fillRect(x + 2, y - 92, 3, 46); g.fillRect(x + 63, y - 92, 3, 46);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#E6E0D2' : '#2E5670';
      g.beginPath(); g.moveTo(x - 6 + i * 13.3, y - 96); g.lineTo(x + 7.3 + i * 13.3, y - 96); g.lineTo(x + 7.3 + i * 13.3, y - 84);
      g.quadraticCurveTo(x + 0.6 + i * 13.3, y - 78, x - 6 + i * 13.3, y - 84); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 6, y - 84, 80, 3);
    D.gloed(g, x + 34, y - 70, 40, '#FFD88A', 0.5);
    g.fillStyle = '#FFF2C8'; g.beginPath(); g.arc(x + 34, y - 76, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0B1116'; g.beginPath(); g.arc(x + 14, y - 8, 8, 0, Math.PI * 2); g.arc(x + 54, y - 8, 8, 0, Math.PI * 2); g.fill();
  }

  function terrasTafel(g, x, y) {
    const D = MG.decor;
    D.schaduw(g, x, y, 26, 4, 0.5);
    g.fillStyle = '#10171C'; g.fillRect(x - 2, y - 46, 4, 46); g.fillRect(x - 14, y - 3, 28, 3);
    g.fillStyle = '#3A4650'; g.beginPath(); g.ellipse(x, y - 47, 22, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5B6A75'; g.beginPath(); g.ellipse(x, y - 48, 21, 4, 0, 0, Math.PI * 2); g.fill();
    // biertje en een kaarsje
    g.fillStyle = '#E8B04A'; g.fillRect(x - 10, y - 64, 9, 15);
    g.fillStyle = '#FFF4DA'; g.fillRect(x - 10, y - 67, 9, 4);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - 9, y - 62, 2, 11);
    g.fillStyle = '#C24A3A'; g.fillRect(x + 5, y - 58, 7, 9);
    D.gloed(g, x + 8, y - 60, 16, '#FFD88A', 0.6);
    g.fillStyle = '#FFF2C8'; g.fillRect(x + 7, y - 62, 2, 3);
  }

  function tekenStraat(g) {
    const D = MG.decor;
    // achter: lucht, maan, hoogbouw in de verte
    D.lucht(g, B, 330, { maan: { x: 296, y: 128, r: 12 }, zaad: 21 });
    D.skyline(g, B, { basis: 250, hoog: 118, zaad: 9 });
    // overkant van de gracht: grachtenpanden met warme ramen en een lichtbak
    D.gevels(g, -14, B + 14, 336, { zaad: 14, hoog: 196, licht: 0.5, plint: 16 });
    D.reclame(g, 30, 266, 70, 24, { tekst: 'Café', kleur: '#FF6A8A' });
    // de gracht met de spiegeling van de overkant
    D.water(g, 336, B, 42);
    D.spiegel(g, 336, 42, { sterkte: 0.6, golf: 2.4, zaad: 3 });
    // kade
    g.fillStyle = '#1C252C'; g.fillRect(0, 376, B, 8);
    g.fillStyle = '#34424C'; g.fillRect(0, 376, B, 2);
    // terras: klinkers van de kade tot jullie voeten en verder naar voren
    D.straat(g, 384, B, H - 384, { zaad: 5 });
    D.mist(g, 360, B, 50, 0.18);
    // midden: lantaarns, lichtsnoer, een tafeltje achter jou en de haringkar achter hem; achter de tas blijft het rustig
    D.snoer(g, 18, 236, 344, 230, { n: 15, zak: 12 });
    D.lantaarn(g, 18, 404, { hoog: 176 });
    D.lantaarn(g, 344, 400, { hoog: 176 });
    terrasTafel(g, 46, 446);
    haringkar(g, 278, 424);
    // de stoel van de tas (achterkant en zitting); de tas zelf beweegt en komt per beeld
    const sx = TAS.x - 26;
    D.schaduw(g, sx + 28, VLOER, 34, 5, 0.6);
    blok(g, sx + 46, VLOER - 120, 6, 120, STOEL);
    blok(g, sx, VLOER - 58, 52, 7, STOEL, 3);
    blok(g, sx + 4, VLOER - 52, 4, 52, STOEL);
    blok(g, sx + 40, VLOER - 52, 4, 52, STOEL);
    // grondschaduw van jullie twee, en de natte klinkers spiegelen wat erboven staat
    D.spiegel(g, VLOER + 2, 70, { sterkte: 0.28, golf: 0.8, glans: true, zaad: 8 });
    D.schaduw(g, JIJ_X, VLOER + 1, 34, 6, 0.6);
    D.schaduw(g, HIJ_X, VLOER + 1, 34, 6, 0.6);
    // de lampen spiegelen lang in de natte klinkers
    D.weerschijn(g, 18, 500, 130, { b: 14 });
    D.weerschijn(g, 344, 500, 130, { b: 14 });
    D.weerschijn(g, 312, 500, 60, { b: 8 });
    // voor: fietsen aan de rand van het beeld en een paaltje, dichter bij dan jullie en dus groter (wiel 0,7 m, paaltje 0,85 m;
    // jullie zijn 208 = 1,80 m). M1, 19 december: eerst waren de fietsen half zo groot als een echte fiets naast jou
    D.fiets(g, -60, 694, { s: 3.4, kleur: '#3A4C58' });
    D.fiets(g, 268, 700, { s: 3.5, kleur: '#5A3440' });
    g.fillStyle = '#4A1E1A'; g.fillRect(232, 548, 15, 92); g.fillStyle = '#6A2C26'; g.fillRect(232, 548, 5, 92);
    g.fillStyle = '#C9B89A'; g.fillRect(232, 538, 15, 10);
    D.regen(g, B, H, { n: 110, zaad: 31 });
    D.vignet(g, B, H, 0.5);
  }

  // bovenin: de rondes op een donkere pil (de vakjes zelf komen per beeld)
  function tekenKop(g) {
    g.fillStyle = 'rgba(6,10,14,0.72)';
    pil(g, B / 2 - 70, 10, 140, 28, 14); g.fill();
  }

  // de grote aanwijzing: rood "Wacht, hij kijkt" (y 0) en groen "Grijp nu" (y 60), elk 56 hoog en zo breed als het doek
  function tekenCue(g) {
    const zet = (y, tekst, kleur, op, oog) => {
      g.font = `700 25px ${K.fKop}`;
      const tb = g.measureText(tekst).width, b = tb + (oog ? 74 : 48), x = (B - b) / 2;
      g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, y + 7, b, 46, 23); g.fill();
      g.fillStyle = kleur; pil(g, x, y + 4, b, 46, 23); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; pil(g, x + 6, y + 7, b - 12, 10, 5); g.fill();
      g.fillStyle = op; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(tekst, x + (oog ? 54 : 24), y + 28);
      if (oog) {                                   // een open oog voor de tekst
        const cx = x + 30, cy = y + 27;
        g.fillStyle = op; g.beginPath(); g.ellipse(cx, cy, 13, 8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = kleur; g.beginPath(); g.arc(cx, cy, 4.5, 0, Math.PI * 2); g.fill();
      }
    };
    zet(0, 'Wacht, hij kijkt', K.gezocht, K.bgDiep, true);
    zet(60, 'Grijp nu', K.geld, K.bgDiep, false);
  }

  function tekenGezien(g) {
    const x = JIJ_X, y = VLOER - LENGTE - 30;
    g.fillStyle = SLAGSCHADUW;
    g.beginPath(); g.moveTo(x + 3, y - 19); g.lineTo(x + 23, y + 3); g.lineTo(x + 3, y + 25); g.lineTo(x - 17, y + 3); g.closePath(); g.fill();
    g.fillStyle = K.gezocht;
    g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 20, y); g.lineTo(x, y + 22); g.lineTo(x - 20, y); g.closePath(); g.fill();
    g.fillStyle = K.bgDiep; g.fillRect(x - 2.5, y - 11, 5, 13); g.fillRect(x - 2.5, y + 6, 5, 5);
  }

  // de tas: een vlak met klep, hengsel en gesp in de lichtregel
  function tas(g, x, y, L, s) {
    s = s || 1;
    const b = Math.round(40 * s), h = Math.round(30 * s), x0 = Math.round(x - b / 2), y0 = Math.round(y - h);
    g.strokeStyle = L.o; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(x0 + 7, y0 + 2); g.lineTo(x0 + b / 2, y0 - 16 * s); g.lineTo(x0 + b - 7, y0 + 2); g.stroke();
    blok(g, x0, y0, b, h, L, 3);
    g.fillStyle = L.s; g.fillRect(x0 + 1, y0 + 1, b - 2, Math.round(10 * s));
    g.fillStyle = L.l; g.fillRect(x0 + 2, y0 + 1, b - 12, 2);
    g.fillStyle = '#E9D9A6'; g.fillRect(Math.round(x0 + b / 2 - 3), y0 + Math.round(9 * s), 7, 6);
  }

  // de gouden ring om de tas als hij te pakken is (k = 0..1 voor het kloppen)
  function ring(g, k) {
    const cx = TAS.x, cy = TAS.y - 18, r = 34 + 4 * k;
    g.save();
    g.globalAlpha = 0.25 + 0.2 * k; g.fillStyle = K.messingLicht;
    g.beginPath(); g.arc(cx, cy, r + 6, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.strokeStyle = K.messing; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.restore();
  }

  // de blik van het doelwit: een bundel vanaf zijn hoofd, naar jou (rood) of van je af (groen)
  function blik(g, naarJou, kleur, alpha) {
    const hx = HIJ_X + (naarJou ? -10 : 10), hy = VLOER - LENGTE * 0.9;
    const ver = naarJou ? JIJ_X - 40 : B + 20;
    g.globalAlpha = alpha;
    g.fillStyle = kleur;
    g.beginPath(); g.moveTo(hx, hy - 4); g.lineTo(ver, hy - 60); g.lineTo(ver, hy + 80); g.lineTo(hx, hy + 6); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }

  // oog boven zijn hoofd: open en rood als hij kijkt, dicht en groen als hij wegkijkt
  function oog(g, open, kleur) {
    const x = HIJ_X, y = BALK.y - 20;
    g.fillStyle = kleur; pil(g, x - 18, y - 11, 36, 22, 8); g.fill();
    g.fillStyle = K.bgDiep;
    if (open) {
      g.beginPath(); g.ellipse(x, y, 12, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = kleur; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    } else { g.beginPath(); g.moveTo(x - 12, y - 2); g.quadraticCurveTo(x, y + 8, x + 12, y - 2); g.lineWidth = 3; g.strokeStyle = K.bgDiep; g.stroke(); }
  }

  // de balk: hoe lang je nog hebt; het snelle deel apart; na een druk een streep op het moment van de druk
  function balk(g, deel, precies, druk, kleurDruk, leeg) {
    const { x, y, b, h } = BALK;
    // achterplaat voor oog en balk, zodat ze op elke achtergrond leesbaar zijn (altijd ondoorzichtig: wordt over zichzelf geplakt)
    g.fillStyle = K.bgDiep; pil(g, x - 10, y - 40, b + 20, h + 52, 10); g.fill();
    g.strokeStyle = K.lijnSterk; g.lineWidth = 1; pil(g, x - 9.5, y - 39.5, b + 19, h + 51, 10); g.stroke();
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, h);
    // de tijd loopt van links (hij kijkt weg) naar rechts (hij kijkt terug); wat nog kan is groen, het snelle deel helder
    const pb = Math.round(b * precies);
    const cur = leeg ? b : Math.round(b * Math.max(0, Math.min(1, deel)));
    if (cur < b) {
      g.fillStyle = K.geld; g.globalAlpha = 0.5; g.fillRect(x + cur, y, b - cur, h); g.globalAlpha = 1;
      if (cur < pb) { g.fillStyle = K.geld; g.fillRect(x + cur, y, pb - cur, h); }
      g.fillStyle = WIT; g.fillRect(x + cur - 1, y - 3, 3, h + 6);
    }
    g.fillStyle = K.bgDiep; g.fillRect(x + pb, y, 2, h);
    if (druk != null) {
      const dx = Math.round(x + Math.max(-0.08, Math.min(1.08, druk)) * b);
      g.fillStyle = K.bgDiep; g.fillRect(dx - 3, y - 7, 6, h + 14);
      g.fillStyle = kleurDruk; g.fillRect(dx - 2, y - 6, 4, h + 12);
    }
  }

  function pips(g, st) {
    const n = st.rondes, r = 7, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : (u === 'precies' || u === 'raak') ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (u === 'precies') { g.fillStyle = K.bgDiep; g.fillRect(x - 2, y - 2, 4, 4); }
    }
  }

  // munten die opspatten bij een raak (f = 0..1)
  function munten(g, x, y, f) {
    if (f <= 0 || f >= 1) return;
    for (let i = 0; i < 7; i++) {
      const h = -Math.PI / 2 + (i - 3) * 0.42, v = 46 + (i % 3) * 10;
      const mx = x + Math.cos(h) * v * f, my = y + Math.sin(h) * v * f + 60 * f * f;
      g.globalAlpha = 1 - f;
      g.fillStyle = K.messing; g.beginPath(); g.arc(mx, my, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = K.messingLicht; g.fillRect(mx - 1.5, my - 2, 2, 2);
    }
    g.globalAlpha = 1;
  }

  // sprites van het doelwit tekenen (zelfde vorm als het raamwerk voor jou)
  function tekenHij(g, naam, spiegel) {
    if (!hij) return;
    const b = hij.beelden[naam] || hij.beelden['zij:0'];
    const s = LENGTE / hij.H, x = HIJ_X, y = VLOER + 2;
    const dx = x - b.ax * s, dy = y - b.ay * s, dw = b.w * s, dh = b.h * s;
    if (spiegel) {
      g.save(); g.translate(x * 2, 0); g.scale(-1, 1);
      g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
      g.restore();
    } else g.drawImage(hij.doek, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
  }

  const goed = x => x === 'precies' || x === 'raak';
  const SPIEGEL = { spiegel: true };

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = MG.kleuren();
      vorigeSleutel = '';
      tk.laag('straat', tekenStraat);
      tk.laag('kop', tekenKop);
      tk.laag('cue', tekenCue);
      tk.laag('gezien', tekenGezien);
      // het doelwit: dezelfde tekenaar, een andere persoon op een vast zaad; nooit jouw sleutel
      const P = w.OW.Persoon;
      let zaad = ZAAD_DOELWIT, spec = P.spec(P.willekeurig(zaad, { rol: 'doelwit' }));
      while (tk.persoon && spec.sleutel === tk.persoon.sleutel) spec = P.spec(P.willekeurig(++zaad, { rol: 'doelwit' }));
      const css = tk.doek ? tk.doek.cssSchaal() : 1, dpr = tk.doek ? tk.doek.pixels().dpr : 1;
      hij = P.spritesNu(spec, { H: P.spriteMaat(LENGTE * css, 1, dpr), rijen: BEW ? ['zij', 'grab-hij'] : ['zij', 'staan'] });
      hij.sleutel = spec.sleutel;
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      const bron = tk.telefoon ? 'tik' : 'toets';
      const R = spel.reactie(bron);
      const straat = tk.laag('straat'), ls = straat.width / B;
      const plak = r => g.drawImage(straat, r.x * ls, r.y * ls, r.b * ls, r.h * ls, r.x, r.y, r.b, r.h);
      const k = spel.kijk(t, bron);
      const vorige = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;   // uitslag van de vorige ronde
      // na de laatste ronde stopt de lus meteen: teken dan de eindstand (tas bij jou) in plaats van het begin van de vlucht
      const leeftijd = !vorige ? 0 : st.fase === 'klaar' ? 300 : t - vorige.t;
      // tas: ligt op de stoel; na een raak vliegt hij in 240 ms naar jou toe
      const kleurTas = TASSEN[(st.ronde + (vorige ? -1 : 0) + TASSEN.length) % TASSEN.length];
      let tx = TAS.x, ty = TAS.y, tasZien = true;
      const vlucht = vorige && goed(vorige.soort) && leeftijd < 520;
      if (vorige && goed(vorige.soort)) {
        const f = Math.min(1, leeftijd / 240);
        tx = TAS.x + (JIJ_X + 24 - TAS.x) * f; ty = TAS.y - Math.sin(f * Math.PI) * 60 + (VLOER - 112 - TAS.y) * f;
        if (leeftijd > 420 && st.fase !== 'klaar') tasZien = false;
      }
      const schok = vorige && !goed(vorige.soort) && vorige.soort !== 'tijd' && leeftijd < 340;
      // zijn blik en houding, en die van jou
      let wegKijk = k.fase === 'weg';
      if (vorige) wegKijk = goed(vorige.soort) && (leeftijd < 260 || st.fase === 'klaar');
      const gezien = vorige && !goed(vorige.soort);
      // jouw beeld: grijpen vanaf je druk, daarna raak of mis; geen druk (tijd op) is meteen mis; na de laatste ronde de eindstand
      let rijJij = 'grab-rust', msJij = 0;
      if (st.fase === 'klaar') { rijJij = vorige && !goed(vorige.soort) ? 'grab-mis' : 'grab-klaar'; msJij = 1e6; }
      else if (vorige) {
        const gedrukt = vorige.soort !== 'tijd';
        if (gedrukt && leeftijd < DUUR.pak) { rijJij = 'grab-pak'; msJij = leeftijd; }
        else { rijJij = goed(vorige.soort) ? 'grab-raak' : 'grab-mis'; msJij = leeftijd - (gedrukt ? DUUR.pak : 0); }
      }
      const naamJij = beeldJij(tk, rijJij, msJij);
      const naamHij = !BEW ? (gezien ? 'staan:0' : 'zij:0') : gezien ? Pb.beeldOp('grab-hij', leeftijd, hij) : 'zij:0';
      const cue = st.fase === 'klaar' ? '' : vorige ? '' : k.fase === 'weg' ? 'grijp' : st.fase === 'ronde' && k.fase === 'kijkt' ? 'wacht' : '';
      const cueLaag = tk.laag('cue'), cl = cueLaag.width / B;
      const tekenCueNu = (schaal) => {
        if (!cue) return;
        const sy = cue === 'wacht' ? 0 : 60, s = schaal || 1, hb = B * s, hh = CUE.h * s;
        g.drawImage(cueLaag, 0, sy * cl, B * cl, CUE.h * cl, (B - hb) / 2, CUE.y + (CUE.h - hh) / 2, hb, hh);
      };
      // alleen tekenen wat beweegt: bij een wissel het hele doek; tijdens de vlucht van de tas alleen het vak van de tas en
      // jou; tijdens het wegkijken alleen de balk, de aanwijzing en de ring om de tas; verder niets
      const sleutel = `${st.fase}|${st.ronde}|${k.fase}|${l ? l.id + l.soort : ''}|${wegKijk}|${naamJij}|${naamHij}|${tasZien}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel === vorigeSleutel) {
        if (vlucht) {
          g.save(); g.beginPath(); g.rect(VLUCHT.x, VLUCHT.y, VLUCHT.b, VLUCHT.h); g.clip();
          plak(VLUCHT);
          if (tk.persoon) tk.persoon.teken(g, naamJij, JIJ_X, VLOER + 2, LENGTE, SPIEGEL);
          if (tasZien) tas(g, Math.round(tx), Math.round(ty), kleurTas, 1);
          munten(g, JIJ_X + 24, VLOER - 140, (leeftijd - 200) / 320);
          g.restore();
        } else if (schok) {
          plak(TASVAK);
          const dx = Math.round(Math.sin(leeftijd / 18) * 7 * (1 - leeftijd / 340));
          tas(g, TAS.x + dx, TAS.y, kleurTas, 1);
        } else if (k.fase === 'weg' && !vorige) {
          balk(g, k.deel, R.precies / R.tot, null, null, false); oog(g, false, K.geld);
          const p = 0.5 + 0.5 * Math.sin(t / 70);
          plak(TASVAK); ring(g, p); tas(g, TAS.x, TAS.y, kleurTas, 1);
          plak({ x: 0, y: CUE.y, b: B, h: CUE.h }); tekenCueNu(1 + 0.05 * p);
        }
        return;
      }
      vorigeSleutel = sleutel;
      g.drawImage(straat, 0, 0, B, H);
      if (st.fase === 'ronde' || vorige) blik(g, !wegKijk, wegKijk ? K.geld : K.gezocht, gezien ? 0.24 : 0.14);
      tekenHij(g, naamHij, wegKijk);   // van opzij kijkt de man naar links (naar jou); wegkijken is gespiegeld
      if (k.fase === 'weg' && !vorige) ring(g, 1);
      if (tasZien) tas(g, Math.round(tx), Math.round(ty), kleurTas, 1);
      // jij, naar rechts (naar de tas)
      if (tk.persoon) tk.persoon.teken(g, naamJij, JIJ_X, VLOER + 2, LENGTE, SPIEGEL);
      if (gezien) g.drawImage(tk.laag('gezien'), 0, (VLOER - LENGTE - 60) * ls, B * ls, 60 * ls, 0, VLOER - LENGTE - 60, B, 60);
      // oog en balk boven zijn hoofd
      if (st.fase === 'ronde' || vorige) {
        if (vorige) {
          const L = vorige.L || R.tot;
          const druk = vorige.soort === 'tijd' ? null : (vorige.rt != null ? vorige.rt / L : null);
          balk(g, Math.min(1, druk == null ? 1 : druk), R.precies / L, vorige.soort === 'vroeg' ? -0.04 : druk,
            goed(vorige.soort) ? K.messingLicht : K.gezocht, vorige.soort === 'vroeg');
        } else balk(g, k.fase === 'weg' ? k.deel : 1, R.precies / R.tot, null, null, k.fase !== 'weg');
        oog(g, !wegKijk, wegKijk ? K.geld : K.gezocht);
      }
      tekenCueNu(1);
      const kop = tk.laag('kop'), lk = kop.width / B;
      g.drawImage(kop, 0, 0, B * lk, 44 * lk, 0, 0, B, 44);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('grab', {
    titel: 'Grijpen',
    uitleg: {
      tekst: 'Rood: hij kijkt naar je, wacht. Groen: hij kijkt weg, grijp meteen. Te vroeg of te laat telt als mis.',
      // tekst-check: uitzondering drieslag drie gelijkwaardige manieren om te grijpen
      toetsen: [['Spatie, Enter of tik', 'grijpen'], ['Escape of P', 'pauze']]
    },
    soort: 'reactie',
    tabel: 'grab',
    doek: { breed: B, hoog: H },
    logica: w.OW.mg.grab,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
