/* mg/teken/sneak.js (M1-11): het beeld van Sluipen (logica in gedeeld/mg/sneak.js).
 *
 * Zijaanzicht van een juwelier bij nacht. Achter: grote etalageruiten met de natte straat buiten (grachtenpanden met
 * warme ramen, een lantaarn, een lichtbak en regen). Midden: vitrines met glinsterende sieraden en een kluisdeur. Voor: een
 * glimmende vloer die alles spiegelt en een toonbank. Jij staat achter een stapel dozen. Zoeklichten op een rail aan het plafond schuiven
 * van rechts naar links over de vloer; tussen twee lampen zit één donker gat. Stap als het gat over jouw streep ligt (de
 * messing streep naast de dozen). Het gat is precies zo breed als het venster: wat je ziet is wat telt. Na een druk blijven
 * de lampen even staan waar ze op dat moment waren, zodat je ziet hoeveel je ernaast zat; bij raak loop je door naar de
 * volgende dozen, bij mis sta je in het licht.
 *
 * Wat je moet doen staat bovenin ("Wacht op het gat", "Stap nu" zodra het gat in het venster ligt) en op de vloer: een
 * gouden kader op je streep, precies zo breed als het gat. Schuif het donkere gat in het kader en stap. Mis: je schokt in het
 * licht en boven je hoofd staat een rood uitroepteken.
 *
 * Tekenen volgens ontwerp 02 §4.4: decor (MG.decor), dekking, kop en aanwijzingen zijn lagen die één keer vooraf getekend
 * worden; per beeld alleen plakken wat verandert: de strook van het gangpad met de lampen, de aanwijzing bovenin, en bij een
 * wissel het hele doek. Het eigen personage komt uit de sprites van Persoon, vóór het spelen klaar.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
// tekst-check: uitzondering-bestand streepje namen van css-variabelen (--lijn-sterk), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.sneak) return;

  const B = 360, H = 640;
  const VLOER = 468;                  // waar de voeten staan
  const SPELER_X = 92, LENGTE = 196;  // jij: anker tussen de voeten, lengte van 1,80 m in spel-eenheden
  const STREEP = 150;                 // de streep: hier moet het gat liggen
  const START = B + 90;               // midden van het gat bij het begin van een ronde (rechts buiten beeld)
  const RAIL = 112, KEGEL = 44, LAMP_AFSTAND = 76;
  const NIS_B = 136;                  // breedte van de nis waar jij staat; de lampen komen er niet
  const PERIODE = B;                  // de winkel herhaalt zich elke 360 eenheden (doorlopen na een goede stap)

  // ---- beeld: het palet van deze scène (kleurladders: licht, basis, schaduw, diep, omtrek) ----
  const MUUR = { l: '#2B3A48', b: '#1E2A36', s: '#17212B', d: '#10181F', o: '#0B1117' };
  const VITRINE = { l: '#5C4A36', b: '#46382A', s: '#33291F', d: '#231C15', o: '#16110D' };
  const GLAS = 'rgba(170,210,235,0.10)';
  const HOUT = { l: '#7A6247', b: '#5E4B37', s: '#47382A', d: '#33281E', o: '#241B14' };
  const DOOS = { l: '#B48C5C', b: '#957249', s: '#77593A', d: '#5A422B', o: '#3D2C1C' };
  const RAILK = { l: '#5C6B74', b: '#45525A', s: '#343F46', d: '#262E33', o: '#191F23' };
  const VLOERK = { b: '#142028', voeg: '#1A2832', rand: '#22343F' };
  const WAREN = ['#3E6B8A', '#8A4E5C', '#4E8A6F', '#A8874A', '#6B5A9A', '#4F7F8F', '#9A6A3E'];
  const SLAGSCHADUW = '#0A1218';
  const NIS = { b: '#111B22', s: '#0C141A', balk: '#1A262E' };
  const LICHT = '#FFE29A';

  let K = null;                       // tokens in Nacht (MG.kleuren), één keer gelezen in voorbereid
  function tokens() {
    const k = MG.kleuren();
    return Object.assign(k, { diep: k.bgDiep, lijn: k.lijnSterk, font: k.fTekst });
  }

  // blok in de lichtregel: omtrek, basis, schaduwband rechts, diepe rand onder, licht langs boven en links
  function blok(g, x, y, b, h, L, slag) {
    if (slag) { g.fillStyle = SLAGSCHADUW; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = L.o; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = L.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = L.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = L.d; g.fillRect(x, y + h - 2, b, 2);
    g.fillStyle = L.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h - 2);
  }

  // de etalage: wat je buiten ziet (in een eigen kader geknipt), met de spiegeling van de natte straat
  function buiten(g, x, y, b, h) {
    const D = MG.decor;
    g.save(); g.beginPath(); g.rect(x, y, b, h); g.clip();
    D.lucht(g, 360, y + h, { zaad: 4, sterren: 14 });
    D.skyline(g, 360, { basis: y + 70, hoog: 60, zaad: 22 });
    D.gevels(g, x - 20, x + b + 20, y + h - 70, { zaad: 9, hoog: 150, licht: 0.55, plint: 10 });
    D.reclame(g, x + 118, y + 92, 64, 20, { tekst: 'Open', kleur: '#5AD1FF' });
    D.straat(g, y + h - 70, 360, 70, { zaad: 6 });
    D.spiegel(g, y + h - 70, 52, { sterkte: 0.5, golf: 1.2, b: 360, zaad: 2 });
    D.lantaarn(g, x + 60, y + h - 56, { hoog: 120 });
    D.weerschijn(g, x + 60, y + h - 54, 54, { b: 10 });
    D.regen(g, 360, y + h, { n: 90, zaad: 12 });
    g.restore();
    // ruit: koele glans en het kozijn
    g.fillStyle = GLAS; g.beginPath(); g.moveTo(x, y + h * 0.7); g.lineTo(x + b * 0.45, y); g.lineTo(x + b * 0.6, y); g.lineTo(x, y + h * 0.95); g.fill();
    g.fillStyle = '#0B1117'; g.fillRect(x - 6, y - 6, b + 12, 6); g.fillRect(x - 6, y + h, b + 12, 8); g.fillRect(x - 6, y, 6, h); g.fillRect(x + b, y, 6, h);
    g.fillRect(x + b / 2 - 3, y, 6, h);
    g.fillStyle = '#2A3540'; g.fillRect(x - 6, y - 6, b + 12, 2); g.fillRect(x - 6, y, 2, h);
  }

  function vitrine(g, x, y, b) {
    const D = MG.decor;
    D.schaduw(g, x + b / 2, y, b * 0.6, 4, 0.55);
    blok(g, x, y - 52, b, 52, VITRINE, 4);
    // glazen kap met sieraden op fluweel
    g.fillStyle = '#2C1830'; g.fillRect(x + 4, y - 74, b - 8, 22);
    const r = D.rng(x + 3);
    for (let i = 0; i < 6; i++) {
      const sx = x + 10 + i * ((b - 20) / 5), sy = y - 62 + r() * 6;
      g.strokeStyle = i % 2 ? '#F2D48A' : '#E8EEF2'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(sx, sy, 3, 0, Math.PI * 2); g.stroke();
      D.gloed(g, sx, sy, 9, i % 2 ? '#F2D48A' : '#CFE8FF', 0.55);
    }
    g.fillStyle = GLAS; g.fillRect(x + 2, y - 80, b - 4, 28);
    g.fillStyle = 'rgba(230,245,255,0.35)'; g.fillRect(x + 2, y - 80, b - 4, 1.5); g.fillRect(x + 6, y - 78, 2, 24);
    D.gloed(g, x + b / 2, y - 66, b * 0.7, '#FFE6A8', 0.18);
  }

  function tekenWinkel(g) {
    const D = MG.decor;
    // muur
    g.fillStyle = D.lin(g, 0, 0, 0, VLOER, [MUUR.d, MUUR.b, MUUR.s]); g.fillRect(0, 0, B, VLOER);
    g.fillStyle = MUUR.o; g.fillRect(0, RAIL + 8, B, 10);
    // de etalage achter het gangpad: buiten is het nat en warm verlicht
    buiten(g, NIS_B + 14, 150, B - NIS_B - 30, 206);
    // midden: twee vitrines en een kluisdeur
    vitrine(g, 168, VLOER - 2, 70);
    vitrine(g, 262, VLOER - 2, 76);
    // bewakingscamera aan de muur
    blok(g, 326, 128, 8, 22, RAILK);
    blok(g, 300, 138, 34, 16, RAILK, 4);
    g.fillStyle = '#05090C'; g.fillRect(296, 141, 6, 10);
    g.fillStyle = '#F7716A'; g.fillRect(328, 141, 3, 3);
    D.gloed(g, 329, 142, 8, '#FF4A4A', 0.6);
    // plafondrail boven het gangpad
    blok(g, NIS_B, RAIL - 8, B - NIS_B, 8, RAILK);
    // vloer: donkere tegels die glimmen en de kamer spiegelen
    g.fillStyle = D.lin(g, 0, VLOER, 0, H, [VLOERK.rand, VLOERK.b, '#0B1217']); g.fillRect(0, VLOER, B, H - VLOER);
    g.fillStyle = VLOERK.voeg;
    for (let x = 0; x < B; x += 60) g.fillRect(x, VLOER + 2, 1, 60);
    g.fillRect(0, VLOER + 62, B, 1);
    for (let x = 30; x < B; x += 60) g.fillRect(x, VLOER + 63, 1, 80);
    D.spiegel(g, VLOER, 96, { sterkte: 0.32, golf: 0, glans: false });
    // de nis waar jij staat: donkerder, met een overstek waar het licht niet onder komt; een kluisdeur in het donker
    g.fillStyle = NIS.b; g.fillRect(0, RAIL - 8, NIS_B, VLOER - RAIL + 8);
    g.fillStyle = NIS.s; g.fillRect(NIS_B - 10, RAIL - 8, 10, VLOER - RAIL + 8);
    blok(g, 8, 196, 70, 96, RAILK, 4);                // de kluis: een stalen deur met een wiel en scharnieren
    g.fillStyle = RAILK.d; g.fillRect(14, 202, 58, 84);
    g.strokeStyle = RAILK.l; g.lineWidth = 3; g.beginPath(); g.arc(43, 244, 16, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2; for (let i = 0; i < 3; i++) { const h = i * Math.PI * 2 / 3; g.beginPath(); g.moveTo(43, 244); g.lineTo(43 + Math.cos(h) * 16, 244 + Math.sin(h) * 16); g.stroke(); }
    g.fillStyle = RAILK.l; g.fillRect(10, 214, 4, 10); g.fillRect(10, 262, 4, 10);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, VLOER, NIS_B, 40);
    blok(g, -2, RAIL - 20, NIS_B + 8, 26, MUUR, 5);
    blok(g, NIS_B - 6, RAIL - 20, 12, VLOER - RAIL + 20, MUUR, 0);
    g.fillStyle = D.lin(g, 0, 0, 0, 140, ["rgba(3,6,10,0.55)", "rgba(3,6,10,0)"]); g.fillRect(0, 0, B, 140);   // alleen boven en onder donkerder: de laag schuift rond
  }

  // dozen voor jou (dekking): over je benen heen, je hoofd en schouders blijven zichtbaar
  function tekenDekking(g) {
    const x0 = 44;
    g.fillStyle = SLAGSCHADUW; g.fillRect(x0 + 8, VLOER - 4, 104, 10);
    blok(g, x0, VLOER - 52, 98, 52, DOOS, 6);
    blok(g, x0 + 10, VLOER - 96, 74, 44, DOOS, 6);
    for (const [bx, by, bb] of [[x0, VLOER - 52, 98], [x0 + 10, VLOER - 96, 74]]) {
      g.fillStyle = DOOS.d; g.fillRect(bx + Math.round(bb / 2) - 1, by + 2, 3, 16);   // plakband
      g.fillStyle = DOOS.s; g.fillRect(bx + 8, by + 24, 20, 3);
    }
    // voorgrond: een toonbank van donker hout met een glazen blad en een messing rand (rust onder de melding)
    const D = MG.decor, y0 = 572;
    g.fillStyle = HOUT.o; g.fillRect(0, y0 - 1, B, H - y0 + 1);
    g.fillStyle = D.lin(g, 0, y0, 0, H, [HOUT.s, HOUT.d, HOUT.o]); g.fillRect(0, y0, B, H - y0);
    g.fillStyle = 'rgba(30,22,40,0.9)'; g.fillRect(6, y0 + 8, B - 12, 26);
    const r = D.rng(41);
    for (let x = 20; x < B - 20; x += 34) {
      g.fillStyle = '#1B1020'; g.fillRect(x, y0 + 20, 16, 12);
      g.fillStyle = '#3A2244'; g.fillRect(x, y0 + 18, 16, 4);
      const sx = x + 8, sy = y0 + 17;
      g.strokeStyle = r() < 0.5 ? '#F2D48A' : '#E8EEF2'; g.lineWidth = 1.4; g.beginPath(); g.arc(sx, sy, 3, 0, Math.PI * 2); g.stroke();
      D.gloed(g, sx, sy - 1, 8, '#FFE6A8', 0.5);
    }
    g.fillStyle = 'rgba(200,230,250,0.12)'; g.fillRect(6, y0 + 8, B - 12, 26);
    g.fillStyle = 'rgba(230,245,255,0.35)'; g.fillRect(6, y0 + 8, B - 12, 1.5);
    g.fillStyle = '#A97A22'; g.fillRect(0, y0 - 2, B, 4);
    g.fillStyle = '#F6D27A'; g.fillRect(0, y0 - 2, B, 1.5);
    g.fillStyle = HOUT.b; for (let x = 0; x < B; x += 90) g.fillRect(x, y0 + 40, 1.5, H - y0 - 40);
  }

  function tekenKop(g) {
    g.fillStyle = 'rgba(6,10,14,0.72)';
    pil(g, B / 2 - 70, 10, 140, 28, 14); g.fill();
  }

  // de grote aanwijzing: "Wacht op het gat" (y 0) en "Stap nu" (y 60), elk 56 hoog en zo breed als het doek
  function tekenCue(g) {
    const zet = (y, tekst, kleur, op) => {
      g.font = `700 24px ${K.fKop}`;
      const b = g.measureText(tekst).width + 48, x = (B - b) / 2;
      g.fillStyle = 'rgba(0,0,0,0.45)'; pil(g, x + 3, y + 7, b, 44, 22); g.fill();
      g.fillStyle = kleur; pil(g, x, y + 4, b, 44, 22); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; pil(g, x + 6, y + 7, b - 12, 10, 5); g.fill();
      g.fillStyle = op; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(tekst, B / 2, y + 27);
    };
    zet(0, 'Wacht op het gat', K.messing, K.bgDiep);
    zet(60, 'Stap nu', K.geld, K.bgDiep);
  }

  function pil(g, x, y, b, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, b, h, r); else g.rect(x, y, b, h);
  }

  function tekenGezien(g) {
    // "gezien": een uitroepteken in een ruit boven je hoofd, in de kleur van gevaar
    const x = SPELER_X, y = VLOER - LENGTE - 26;
    g.fillStyle = SLAGSCHADUW;
    g.beginPath(); g.moveTo(x + 3, y - 15); g.lineTo(x + 19, y + 3); g.lineTo(x + 3, y + 21); g.lineTo(x - 13, y + 3); g.closePath(); g.fill();
    g.fillStyle = K.gezocht;
    g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 16, y); g.lineTo(x, y + 18); g.lineTo(x - 16, y); g.closePath(); g.fill();
    g.fillStyle = K.diep; g.fillRect(x - 2, y - 9, 4, 11); g.fillRect(x - 2, y + 5, 4, 4);
  }

  // de rij lampen rond het gat c (midden), met het gat [c − a, c + b]; alleen boven het gangpad, niet in de nis
  function lampen(g, c, a, b, alpha, precies) {
    if (alpha <= 0) return;
    const gl = c - a, gr = c + b, x0 = NIS_B;
    g.save();
    g.beginPath(); g.rect(x0, 0, B - x0, H); g.clip();
    // licht op de vloer: alles behalve het gat
    g.globalAlpha = 0.36 * alpha;
    g.fillStyle = LICHT;
    if (gl > x0) g.fillRect(x0, VLOER, Math.min(B, gl) - x0, 42);
    if (gr < B) g.fillRect(Math.max(x0, gr), VLOER, B - Math.max(x0, gr), 42);
    // de kegels: links en rechts van het gat, de buitenste rand van elke kegel op de rand van het gat
    g.globalAlpha = 0.11 * alpha;
    const kegel = x => {
      g.beginPath(); g.moveTo(x - 8, RAIL + 10); g.lineTo(x + 8, RAIL + 10); g.lineTo(x + KEGEL, VLOER + 42); g.lineTo(x - KEGEL, VLOER + 42); g.closePath(); g.fill();
    };
    const xs = [];
    for (let x = gl - KEGEL; x > x0 - KEGEL; x -= LAMP_AFSTAND) xs.push(x);
    for (let x = gr + KEGEL; x < B + KEGEL; x += LAMP_AFSTAND) xs.push(x);
    for (const x of xs) kegel(x);
    // de lampen zelf op de rail
    g.globalAlpha = alpha;
    for (const x of xs) {
      const xi = Math.round(x);
      if (xi < x0 + 8) continue;
      g.fillStyle = RAILK.o; g.fillRect(xi - 11, RAIL - 2, 22, 14);
      g.fillStyle = RAILK.b; g.fillRect(xi - 10, RAIL - 1, 20, 12);
      g.fillStyle = RAILK.s; g.fillRect(xi + 4, RAIL - 1, 6, 12);
      g.fillStyle = LICHT; g.fillRect(xi - 7, RAIL + 9, 14, 3);
    }
    // de randen van het gat: een dunne lichte lijn, en de precieze kern als een donkerder vak in het midden
    g.fillStyle = LICHT;
    g.fillRect(Math.round(gl) - 1, VLOER, 2, 42);
    g.fillRect(Math.round(gr) - 1, VLOER, 2, 42);
    if (precies) {
      g.globalAlpha = 0.5 * alpha;
      g.fillStyle = '#05090C';
      g.fillRect(Math.round(c - precies), VLOER + 2, Math.max(2, Math.round(2 * precies)), 38);
    }
    g.restore();
  }

  // de streep: waar het gat moet liggen als je stapt
  function streep(g, kleur) {
    g.fillStyle = SLAGSCHADUW; g.fillRect(STREEP - 1, VLOER + 2, 4, 44);
    g.fillStyle = kleur; g.fillRect(STREEP - 2, VLOER - 2, 4, 44);
    g.beginPath(); g.moveTo(STREEP - 8, VLOER + 50); g.lineTo(STREEP + 8, VLOER + 50); g.lineTo(STREEP, VLOER + 40); g.closePath(); g.fill();
  }

  function pips(g, st) {
    const n = st.rondes, r = 7, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAGSCHADUW; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : (u === 'precies' || u === 'raak') ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (u === 'precies') { g.fillStyle = K.diep; g.fillRect(x - 2, y - 2, 4, 4); }
    }
  }

  // vakken van het doek: de strook van het gangpad, de dozen en de voorgrond (alleen die stukken worden geplakt)
  const GANG = { x: NIS_B, y: RAIL - 10, b: B - NIS_B, h: VLOER + 56 - (RAIL - 10) };
  const DOZEN = { x: 0, y: VLOER - 110, b: 170, h: 120 };
  const VOOR = { x: 0, y: 530, b: B, h: H - 530 };
  let vorigeSleutel = '', vorigeAlpha = 0;
  // ---- jij in beweging (B2, 19 december). Rust: gehurkt achter de dozen, een hand op de doos, de blik vooruit. Een stap: even
  // terug in de knieën, dan laag en lang naar voren en weer neer (de winkel schuift eronder door). Mis: in het licht schiet
  // hij overeind met een hand voor zijn ogen en bevriest. Klaar: hij komt rustig overeind. Jij kijkt naar rechts (gespiegeld).
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { stap: 520, mis: 380, klaar: 520 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4);
    // een been met de voet op de vloer: de heup h lager dan in rust, de enkel dx voor (+) of achter (-) de heup
    const IK = (h, dx, voet) => { const Y = 336 - h, d = Math.min(335.5, Math.hypot(dx, Y)), R = 180 / Math.PI;
      const a = Math.acos((180.1 * 180.1 + d * d - 156.2 * 156.2) / (2 * 180.1 * d)), dij = Math.atan2(dx, Y) + a;
      const s = Math.atan2(dx - 180.1 * Math.sin(dij), Y - 180.1 * Math.cos(dij)); return V(dij * R, (dij - s) * R, voet || 0); };
    const HURK = { l: IK(70, 46, 0), r: IK(70, -56, -24), al: A(40, 50, 'los'), ar: A(-6, 56, 'vuist'), buig: 30, kop: 14, heup: 70, draai: 3 };
    const cel = { w: 0.62, h: 1.03, ax: 0.5 };
    Pb.beweging('sneak-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: HURK }] });
    Pb.beweging('sneak-stap', { kant: 'zij', n: 6, duur: DUUR.stap, cel: { w: 0.7, h: 1.03, ax: 0.52 }, sleutels: [
      { t: 0, h: HURK },
      { t: 0.22, h: { l: IK(80, 30, 0), r: IK(80, -62, -26), al: A(20, 60, 'los'), ar: A(-14, 50, 'vuist'), buig: 34, kop: 12, heup: 80, draai: -2 }, in: 'uitloop' },
      { t: 0.58, h: { l: IK(58, 96, 14), r: IK(58, -80, -30), al: A(-20, 44, 'los'), ar: A(30, 60, 'vuist'), buig: 26, kop: 14, heup: 58, draai: 6 }, in: 'aanUit' },
      { t: 1, h: HURK, in: veer }] });
    Pb.beweging('sneak-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: HURK },
      { t: 0.3, h: { l: IK(14, 30, 0), r: IK(14, -40, -10), al: A(70, 120, 'los'), ar: A(16, 50, 'los'), buig: -8, kop: -6, heup: 14, draai: -4 }, in: 'uitloop' },
      { t: 1, h: { l: IK(20, 30, 0), r: IK(20, -40, -10), al: A(58, 124, 'los'), ar: A(-4, 40, 'vuist'), buig: 4, kop: -14, heup: 20, draai: -2 }, in: 'aanUit' }] });
    Pb.beweging('sneak-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: HURK },
      { t: 1, h: { l: IK(2, 14, 0), r: IK(2, -14, 0), al: A(-4, 18, 'vuist'), ar: A(-8, 14, 'vuist'), buig: -2, kop: 4, heup: 2 }, in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = ['sneak-rust', 'sneak-stap', 'sneak-mis', 'sneak-klaar'], RIJ_OUD = ['zij', 'lopen', 'staan'];
  const SPIEGEL = { spiegel: true };

  const SCHUIF_MS = 200;
  const CUE_Y = 50;                   // de grote aanwijzing bovenin
  const NISVAK = { x: 0, y: VLOER - LENGTE - 56, b: NIS_B, h: LENGTE + 56 + 44 };   // jij in de nis (schrikken)

  function inHetLicht(g, dx) {
    g.globalAlpha = 0.22; g.fillStyle = K.messingLicht;
    g.beginPath(); g.moveTo(SPELER_X + dx - 8, RAIL + 10); g.lineTo(SPELER_X + dx + 8, RAIL + 10); g.lineTo(SPELER_X + dx + KEGEL, VLOER + 40); g.lineTo(SPELER_X + dx - KEGEL, VLOER + 40); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }

  // het gouden kader op de vloer bij je streep, zo breed als het gat: schuif het gat erin en stap
  function kader(g, a, b, nu) {
    const x0 = Math.round(STREEP - a), x1 = Math.round(STREEP + b), y0 = VLOER + 3, y1 = VLOER + 41, h = 7;
    g.strokeStyle = K.bgDiep; g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x0 + h, y0); g.lineTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x0 + h, y1);
    g.moveTo(x1 - h, y0); g.lineTo(x1, y0); g.lineTo(x1, y1); g.lineTo(x1 - h, y1);
    g.stroke();
    g.strokeStyle = nu ? K.geld : K.messingLicht; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x0 + h, y0); g.lineTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x0 + h, y1);
    g.moveTo(x1 - h, y0); g.lineTo(x1, y0); g.lineTo(x1, y1); g.lineTo(x1 - h, y1);
    g.stroke();
  }              // zo lang blijven de lampen stilstaan na een raak, dan loop je door

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = tokens();
      vorigeSleutel = ''; vorigeAlpha = 0;
      tk.laag('winkel', tekenWinkel);
      tk.laag('dekking', tekenDekking);
      tk.laag('kop', tekenKop);
      tk.laag('cue', tekenCue);
      tk.laag('gezien', tekenGezien);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat();
      const l = st.laatste;
      const pauzeMs = tk.st.pauze * 1000;
      const goed = x => x === 'precies' || x === 'raak';
      // het gat: midden c, links a en rechts b (de vensters maal de snelheid van deze ronde)
      const gat = (p, begin, doel, bron) => {
        const v = (START - STREEP) / Math.max(1, doel - begin), ven = spel.venster(bron);
        return { c: p == null ? -400 : STREEP + p * (START - STREEP), a: ven.vroeg * v, b: ven.laat * v, pr: ven.precies * v };
      };
      let G = null, alpha = 0, schuif = 0, gezien = false, loop = -1, toonPrecies = false;
      if (st.fase === 'ronde') {
        G = gat(spel.gat(t), st.begin, st.doel, tk.telefoon ? 'tik' : 'toets');
        alpha = Math.min(1, (t - st.begin) / 220);
        toonPrecies = true;
      } else if (l && l.soort !== 'wacht' && (l.ronde === st.ronde - 1 || st.fase === 'klaar')) {
        // de uitslag van de vorige ronde: de lampen staan stil waar ze bij de druk waren
        const leeftijd = t - l.t;
        G = gat(l.gat, l.rondeBegin, l.rondeDoel, l.bron || (tk.telefoon ? 'tik' : 'toets'));
        if (goed(l.soort) && st.fase !== 'klaar') {
          alpha = leeftijd < SCHUIF_MS ? 1 : Math.max(0, 1 - (leeftijd - SCHUIF_MS) / 160);
          schuif = Math.max(0, Math.min(1, (leeftijd - SCHUIF_MS) / Math.max(1, pauzeMs - SCHUIF_MS)));
          loop = Math.floor(leeftijd / 62);
        } else {
          alpha = 1;
          gezien = !goed(l.soort);
        }
      }
      // wereld: de winkel schuift één periode door bij een goede stap (rustig in en uit)
      const e = schuif < 0.5 ? 2 * schuif * schuif : 1 - 2 * (1 - schuif) * (1 - schuif);
      const off = Math.round(e * PERIODE) % PERIODE;
      const winkel = tk.laag('winkel');
      const plak = laag => {
        // op hele apparaatpixels (tk.plak): geen herbemonstering, en de twee stukken sluiten op de pixel aan
        if (off === 0) { tk.plak(laag, 0, 0, B, H, 0, 0); return; }
        tk.plak(laag, off, 0, B - off, H, 0, 0);
        tk.plak(laag, 0, 0, off, H, B - off, 0);
      };
      const stuk = (laag, y, h) => tk.plak(laag, 0, y, B, h, 0, y);
      const vak = (laag, r) => tk.plak(laag, r.x, r.y, r.b, r.h, r.x, r.y);
      const na = l && l.soort !== 'wacht' && st.fase !== 'ronde';
      const kleurStreep = gezien ? K.gezocht : na && goed(l.soort) ? K.geld : K.messing;
      // alleen tekenen wat beweegt: bij een wissel (ronde, uitslag, doorlopen, nieuwe maat) het hele doek; anders alleen
      // de strook van het gangpad waar de lampen schuiven (de nis, jij, de kop en de voorgrond blijven staan)
      // de aanwijzing bovenin: stap zodra het gat in het venster ligt (dezelfde vensters als het oordeel)
      const cue = st.fase === 'ronde' && G ? (G.c - STREEP <= G.a && STREEP - G.c <= G.b ? 'stap' : 'wacht') : '';
      const cueLaag = tk.laag('cue');
      const tekenCueNu = () => {
        if (!cue) return;
        tk.plak(cueLaag, 0, cue === 'wacht' ? 0 : 60, B, 56, 0, CUE_Y);
      };
      const leeftijd = l ? t - l.t : 0;
      const schok = gezien && st.fase !== 'klaar' && l && l.soort !== 'tijd' && leeftijd < 360;
      // jouw beeld: een stap vanaf je druk (raak), schrikken in het licht (mis), na de laatste ronde de eindstand
      let rijJij = 'sneak-rust', msJij = 0;
      if (st.fase === 'klaar' && l && l.soort !== 'wacht') { rijJij = gezien ? 'sneak-mis' : 'sneak-klaar'; msJij = 1e6; }
      else if (na) { rijJij = goed(l.soort) ? 'sneak-stap' : 'sneak-mis'; msJij = leeftijd; }
      const naamJij = !BEW ? (gezien ? 'staan:0' : loop >= 0 && schuif > 0 && schuif < 1 ? 'lopen:' + (loop % 8) : 'zij:0') : Pb.beeldOp(rijJij, msJij, tk.persoon);
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${naamJij}|${tk.doek.canvas.width}x${tk.doek.canvas.height}`;
      if (sleutel === vorigeSleutel && !(schuif > 0 && schuif < 1)) {
        if (schok) {                                    // je schrikt: even heen en weer in het licht
          const dx = BEW ? 0 : Math.round(Math.sin(leeftijd / 20) * 6 * (1 - leeftijd / 360));
          vak(winkel, NISVAK);
          if (tk.persoon) tk.persoon.teken(g, naamJij, SPELER_X + dx, VLOER + 2, LENGTE, SPIEGEL);
          inHetLicht(g, dx);
          vak(tk.laag('dekking'), NISVAK);
          tk.plak(tk.laag('gezien'), 0, VLOER - LENGTE - 50, B, 50, dx, VLOER - LENGTE - 50);
          return;
        }
        if (st.fase === 'ronde') { vak(winkel, { x: 0, y: CUE_Y, b: B, h: 56 }); tekenCueNu(); }
        if (!G || (alpha <= 0 && vorigeAlpha <= 0) || (st.fase !== 'ronde' && alpha === vorigeAlpha)) return;
        vorigeAlpha = alpha;
        vak(winkel, GANG);
        lampen(g, G.c, G.a, G.b, alpha, toonPrecies ? G.pr : 0);
        vak(tk.laag('dekking'), GANG);
        if (st.fase === 'ronde') kader(g, G.a, G.b, cue === 'stap');
        streep(g, kleurStreep);
        return;
      }
      vorigeSleutel = schuif > 0 && schuif < 1 ? '' : sleutel;
      vorigeAlpha = alpha;
      plak(winkel);
      if (G && alpha > 0) lampen(g, G.c - off, G.a, G.b, alpha, toonPrecies ? G.pr : 0);
      // jij
      if (tk.persoon) {
        tk.persoon.teken(g, naamJij, SPELER_X, VLOER + 2, LENGTE, SPIEGEL);
        if (gezien) inHetLicht(g, 0);                  // in het licht: de bundel valt over je heen
      }
      if (off === 0) { vak(tk.laag('dekking'), DOZEN); vak(tk.laag('dekking'), VOOR); } else plak(tk.laag('dekking'));
      if (st.fase === 'ronde' && G) kader(g, G.a, G.b, cue === 'stap');
      streep(g, kleurStreep);
      if (gezien) stuk(tk.laag('gezien'), VLOER - LENGTE - 50, 50);
      tekenCueNu();
      stuk(tk.laag('kop'), 0, 44);
      pips(g, st);
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('sneak', {
    titel: 'Sluipen',
    uitleg: {
      tekst: 'Lampen schuiven over de vloer. Stap als het donkere gat precies op je streep ligt. Te vroeg of te laat en je staat in het licht.',
      toetsen: [['Spatie, Enter of tik', 'stappen'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: 'sneak',
    doek: { breed: B, hoog: H },
    logica: w.OW.mg.sneak,
    teken,
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: LENGTE }
  });
})(globalThis);
