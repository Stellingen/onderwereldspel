/* casino/spel-visdief.js (M4-S Visdief, ontwerp 07 v2 §2.2): 5 rollen × 4 rijen, 20 vaste lijnen, haven bij nacht.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * De server trekt alles (gedeeld/casino/visdief/v1.js); hier staat alleen hoe het eruitziet. Boei = scatter (hooguit één
 * per rol): 3 / 4 / 5 boeien = 10 / 12 / 15 gratis spins. In de gratis spins heeft elke vis een bedrag; een visdief (wild)
 * pakt alle vissen op het scherm, twee visdieven pakken alles twee keer. Wie 4, 8 of 12 visdieven ving, krijgt een nieuwe
 * ronde van 10 spins met ×2, ×3 en ×10. Bonus kopen: 72× de inzet, altijd 3 boeien.
 *
 * Tekenen: één doek (bord.js); kast en achtergrond één keer gebakken; per symbool een scherpe en een veeg-sprite.
 * De haven zelf is een svg-achtergrond achter het doek (geen extra elementen). Vakcodes: 0-8 symbool, 9 visdief, 10 boei.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const S = C.slot;
  const { h } = OW;
  const V = S.verf, P = V.P;
  const WILD = 9, BOEI = 10, VIS = 8;

  // ---------------------------------------------------------------- symbolen (100 × 100, licht van linksboven)
  const TEKEN = [
    function dobber(x) {
      const lijf = V.rond(x, 50, 58, 26);
      V.slag(x, lijf, 4, 5, 0.32);
      x.fillStyle = '#2A1A10'; x.fillRect(47, 10, 6, 26);
      x.fillStyle = '#F6D27A'; x.beginPath(); x.arc(50, 12, 5, 0, 7); x.fill();
      x.save(); x.clip(lijf);
      let g = x.createLinearGradient(30, 32, 70, 60); g.addColorStop(0, '#FF7B6B'); g.addColorStop(0.5, '#D8303A'); g.addColorStop(1, '#7E1621');
      x.fillStyle = g; x.fillRect(0, 0, 100, 58);
      g = x.createLinearGradient(30, 58, 70, 86); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#AEB8C4');
      x.fillStyle = g; x.fillRect(0, 58, 100, 40);
      x.fillStyle = '#1E2228'; x.fillRect(0, 54, 100, 7);
      x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.arc(58, 66, 26, 0, 7); x.fill();
      x.restore();
      x.lineWidth = 2.6; x.strokeStyle = '#4A0B12'; x.stroke(lijf);
      V.glim(x, 40, 44, 9, 5, -0.6, 0.75);
    },
    function haak(x) {
      const p = P('M60 20 V60 A17 17 0 1 1 26 60 V52');
      x.save(); x.translate(4, 5); x.lineCap = 'round'; x.lineWidth = 12; x.strokeStyle = 'rgba(0,0,0,.3)'; x.stroke(p); x.restore();
      x.lineCap = 'round'; x.lineJoin = 'round';
      x.lineWidth = 12; x.strokeStyle = '#2E3640'; x.stroke(p);
      const g = x.createLinearGradient(20, 20, 70, 90); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.5, '#B9C3CF'); g.addColorStop(1, '#6C7684');
      x.lineWidth = 7; x.strokeStyle = g; x.stroke(p);
      const weerhaak = P('M26 50 L15 62 L30 58 Z');
      x.fillStyle = '#B9C3CF'; x.fill(weerhaak); x.lineWidth = 2; x.strokeStyle = '#2E3640'; x.stroke(weerhaak);
      const oog = V.rond(x, 60, 14, 8);
      x.lineWidth = 8; x.strokeStyle = '#2E3640'; x.stroke(oog);
      x.lineWidth = 4; x.strokeStyle = '#DDE3EA'; x.stroke(oog);
      x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.moveTo(58, 26); x.lineTo(58, 56); x.stroke();
    },
    function blik(x) {
      const romp = V.rechthoek(24, 42, 52, 46, 7);
      V.slag(x, romp, 4, 5, 0.32);
      // wormen eerst (ze komen uit het blik)
      x.lineCap = 'round';
      for (const [d, k] of [['M38 46 Q30 30 40 24 Q50 18 44 8', '#F28BA8'], ['M54 46 Q60 28 52 22 Q46 16 54 10', '#E87A9A'], ['M64 46 Q74 34 70 26', '#F59AB4']]) {
        const p = P(d);
        x.lineWidth = 9; x.strokeStyle = '#8E2E4D'; x.stroke(p);
        x.lineWidth = 5.5; x.strokeStyle = k; x.stroke(p);
      }
      V.glans(x, romp, ['#E6ECF1', '#A6B1BD', '#5C6774', '#2E3640']);
      x.fillStyle = '#2F8A5A'; x.fillRect(25.5, 56, 49, 20);
      x.fillStyle = '#56B57F'; x.fillRect(25.5, 56, 49, 4);
      x.fillStyle = '#F6D27A'; x.beginPath(); x.moveTo(40, 66); x.quadraticCurveTo(50, 58, 60, 66); x.quadraticCurveTo(50, 72, 40, 66); x.fill();
      x.fillStyle = '#1D2329'; x.beginPath(); x.ellipse(50, 43, 26, 5, 0, 0, 7); x.fill();
      x.strokeStyle = '#2E3640'; x.lineWidth = 2.4; x.beginPath(); x.ellipse(50, 43, 26, 5, 0, 0, 7); x.stroke();
      V.glim(x, 32, 64, 3, 12, 0, 0.5);
    },
    function molen(x) {
      const voet = V.rechthoek(30, 80, 40, 10, 3);
      x.fillStyle = '#3A414B'; x.fill(voet);
      x.fillStyle = '#5C6774'; x.fillRect(46, 66, 8, 16);
      const spoel = V.rond(x, 48, 50, 30);
      V.slag(x, spoel, 4, 5, 0.32);
      V.glans(x, spoel, ['#FFE7A0', '#E9B949', '#8A5F10', '#5A3E0A']);
      const binnen = V.rond(x, 48, 50, 19);
      x.fillStyle = '#26303A'; x.fill(binnen);
      x.strokeStyle = '#7FD0FF'; x.globalAlpha = 0.55;
      for (let r = 8; r <= 17; r += 3) { x.lineWidth = 1.4; x.beginPath(); x.arc(48, 50, r, 0, 7); x.stroke(); }
      x.globalAlpha = 1;
      x.fillStyle = '#E9B949'; x.beginPath(); x.arc(48, 50, 6, 0, 7); x.fill();
      x.lineCap = 'round'; x.lineWidth = 7; x.strokeStyle = '#3A2A12'; x.beginPath(); x.moveTo(48, 50); x.lineTo(80, 26); x.stroke();
      x.lineWidth = 4; x.strokeStyle = '#C9CED6'; x.beginPath(); x.moveTo(48, 50); x.lineTo(80, 26); x.stroke();
      const knop = V.rond(x, 82, 24, 7);
      V.glans(x, knop, ['#5B6573', '#2E3640', '#14181D', '#0A0C0F']);
      V.glim(x, 36, 36, 8, 4, -0.7, 0.7);
    },
    function net(x) {
      x.lineCap = 'round';
      x.lineWidth = 9; x.strokeStyle = '#3B2112'; x.beginPath(); x.moveTo(16, 90); x.lineTo(42, 60); x.stroke();
      x.lineWidth = 5; x.strokeStyle = '#B07A47'; x.beginPath(); x.moveTo(16, 90); x.lineTo(42, 60); x.stroke();
      const zak = P('M36 40 Q40 86 64 88 Q86 84 88 40 Z');
      x.save(); x.clip(zak);
      x.fillStyle = 'rgba(160,210,230,.16)'; x.fill(zak);
      x.strokeStyle = 'rgba(230,240,245,.8)'; x.lineWidth = 1.6;
      for (let i = -40; i < 100; i += 9) { x.beginPath(); x.moveTo(i, 30); x.lineTo(i + 60, 100); x.stroke(); x.beginPath(); x.moveTo(i + 60, 30); x.lineTo(i, 100); x.stroke(); }
      x.restore();
      x.lineWidth = 2; x.strokeStyle = 'rgba(20,40,55,.9)'; x.stroke(zak);
      const ring = P('M36 40 A26 14 0 1 0 88 40 A26 14 0 1 0 36 40 Z');
      x.lineWidth = 8; x.strokeStyle = '#1B232B'; x.stroke(ring);
      x.lineWidth = 4.5; x.strokeStyle = '#C9CED6'; x.stroke(ring);
      x.fillStyle = '#F06A3A'; x.beginPath(); x.arc(70, 70, 7, 0, 7); x.fill();
      x.fillStyle = '#FFFFFF'; x.globalAlpha = 0.7; x.beginPath(); x.arc(68, 68, 2.4, 0, 7); x.fill(); x.globalAlpha = 1;
    },
    function koffer(x) {
      const romp = V.rechthoek(14, 36, 72, 50, 8);
      V.slag(x, romp, 4, 5, 0.32);
      const hand = P('M38 36 V26 Q38 20 44 20 H56 Q62 20 62 26 V36');
      x.lineWidth = 8; x.strokeStyle = '#1A3A27'; x.stroke(hand);
      x.lineWidth = 4; x.strokeStyle = '#4FB37A'; x.stroke(hand);
      V.glans(x, romp, ['#7AD6A0', '#3E9C62', '#1E5A38', '#103320']);
      x.fillStyle = '#103320'; x.fillRect(15, 52, 70, 3);
      x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(15, 40, 70, 4);
      for (const lx of [28, 66]) { const s = V.rechthoek(lx, 47, 8, 12, 2); V.glans(x, s, ['#FFF0B0', '#E9B949', '#8A5F10', '#5A3E0A'], { lijn: 1.6 }); }
      // een lepel (kunstaas) hangt eruit
      x.fillStyle = '#C9CED6'; x.beginPath(); x.ellipse(50, 74, 6, 10, 0.3, 0, 7); x.fill();
      x.strokeStyle = '#2E3640'; x.lineWidth = 1.6; x.stroke();
      x.fillStyle = '#E25560'; x.beginPath(); x.arc(52, 70, 2.4, 0, 7); x.fill();
      V.glim(x, 26, 44, 8, 3, -0.2, 0.55);
    },
    function boot(x) {
      x.lineCap = 'round';
      const golf = P('M6 82 Q18 74 30 82 T54 82 T78 82 T96 80');
      x.lineWidth = 6; x.strokeStyle = '#E8F4FA'; x.stroke(golf);
      const romp = P('M8 58 H86 Q94 58 90 66 L80 80 Q77 84 70 84 H24 Q15 84 11 74 Z');
      V.slag(x, romp, 4, 5, 0.32);
      V.glans(x, romp, ['#FF8A7A', '#D8303A', '#7E1621', '#4A0B12']);
      x.fillStyle = '#F4EFE3'; x.fillRect(14, 64, 72, 5);
      const kajuit = P('M34 58 L46 38 H66 Q70 38 70 44 V58 Z');
      V.glans(x, kajuit, ['#FFFFFF', '#E3E7EC', '#9AA5B2', '#3A414B']);
      const ruit = P('M40 56 L49 42 H63 V56 Z');
      V.glans(x, ruit, ['#B5ECFF', '#5AA8F2', '#1E4E80', '#123050'], { lijn: 1.4 });
      V.glim(x, 50, 46, 4, 2, -0.6, 0.8);
      x.lineWidth = 3; x.strokeStyle = '#3A414B'; x.beginPath(); x.moveTo(70, 38); x.lineTo(70, 22); x.stroke();
      x.fillStyle = '#F6D27A'; x.beginPath(); x.moveTo(70, 22); x.lineTo(84, 27); x.lineTo(70, 32); x.fill();
    },
    function hengel(x) {
      // het duurste gewone symbool: gouden hengel op een medaillon
      const med = V.rond(x, 50, 50, 44);
      V.slag(x, med, 4, 5, 0.3);
      V.glans(x, med, ['#FFE7A0', '#E9B949', '#8A5F10', '#5A3E0A'], { lijn: 3 });
      const bin = V.rond(x, 50, 50, 37);
      const g = x.createRadialGradient(40, 36, 4, 50, 50, 40); g.addColorStop(0, '#1F5A80'); g.addColorStop(1, '#0A2238');
      x.fillStyle = g; x.fill(bin);
      x.lineCap = 'round';
      x.lineWidth = 7; x.strokeStyle = '#2A1606'; x.beginPath(); x.moveTo(20, 84); x.lineTo(80, 18); x.stroke();
      const sg = x.createLinearGradient(20, 84, 80, 18); sg.addColorStop(0, '#8A5631'); sg.addColorStop(0.5, '#F6D27A'); sg.addColorStop(1, '#E9B949');
      x.lineWidth = 4; x.strokeStyle = sg; x.beginPath(); x.moveTo(20, 84); x.lineTo(80, 18); x.stroke();
      x.lineWidth = 1.4; x.strokeStyle = '#F4EFE3'; x.beginPath(); x.moveTo(80, 18); x.quadraticCurveTo(86, 46, 70, 64); x.stroke();
      const rol = V.rond(x, 34, 68, 8);
      V.glans(x, rol, ['#F4F7FA', '#B9C3CF', '#5C6774', '#1B232B'], { lijn: 2 });
      x.fillStyle = '#E25560'; x.beginPath(); x.arc(70, 66, 4.5, 0, 7); x.fill();
      x.fillStyle = '#FFF'; x.beginPath(); x.arc(70, 69, 4.5, 0, Math.PI); x.fill();
      x.strokeStyle = '#4A0B12'; x.lineWidth = 1.4; x.beginPath(); x.arc(70, 66, 4.5, 0, 7); x.stroke();
      V.glim(x, 30, 24, 10, 4, -0.6, 0.45);
    },
    function vis(x) {
      const lijf = P('M12 52 Q30 22 62 34 Q74 38 80 46 L95 30 L93 74 L80 58 Q74 66 62 70 Q30 82 12 52 Z');
      V.slag(x, lijf, 4, 5, 0.32);
      V.glans(x, lijf, ['#A6E4FF', '#3C93C8', '#14466E', '#0B2C47'], { x0: 20, y0: 30, x1: 60, y1: 80 });
      x.save(); x.clip(lijf);
      x.fillStyle = 'rgba(240,250,255,.55)'; x.beginPath(); x.ellipse(46, 66, 34, 10, 0.05, 0, 7); x.fill();
      x.strokeStyle = 'rgba(10,40,70,.7)'; x.lineWidth = 3;
      for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(34 + i * 9, 34); x.quadraticCurveTo(38 + i * 9, 42, 33 + i * 9, 50); x.stroke(); }
      x.restore();
      const vin = P('M40 30 Q50 14 62 30 Z');
      x.fillStyle = '#2C6FA0'; x.fill(vin); x.strokeStyle = '#0B2C47'; x.lineWidth = 2; x.stroke(vin);
      x.lineWidth = 2.4; x.strokeStyle = '#0B2C47'; x.stroke(lijf);
      x.fillStyle = '#FFFFFF'; x.beginPath(); x.arc(28, 47, 6, 0, 7); x.fill();
      x.fillStyle = '#0A0C0F'; x.beginPath(); x.arc(29, 47, 3.4, 0, 7); x.fill();
      x.fillStyle = '#FFFFFF'; x.beginPath(); x.arc(27.6, 45.6, 1.2, 0, 7); x.fill();
      x.strokeStyle = '#0B2C47'; x.lineWidth = 2; x.beginPath(); x.moveTo(14, 54); x.lineTo(22, 55); x.stroke();
      V.glim(x, 44, 40, 10, 3, -0.25, 0.55);
    },
    function visdief(x) {
      // wild: de visdief (een vogel) met een visje in de snavel, op een gouden medaillon
      const med = V.rond(x, 50, 50, 46);
      V.slag(x, med, 4, 5, 0.3);
      V.glans(x, med, ['#FFF0B0', '#F2C14E', '#A97A22', '#6E4C12'], { lijn: 3 });
      const bin = V.rond(x, 50, 48, 38);
      const g = x.createRadialGradient(38, 30, 4, 50, 50, 44); g.addColorStop(0, '#3D8FB8'); g.addColorStop(1, '#0C2C47');
      x.fillStyle = g; x.fill(bin);
      x.save(); x.clip(bin);
      const vleugel = P('M44 52 L92 26 L70 50 Z');
      x.fillStyle = '#9AA8B6'; x.fill(vleugel); x.strokeStyle = '#3A4654'; x.lineWidth = 1.6; x.stroke(vleugel);
      const staart = P('M30 64 L8 80 L20 66 L6 70 L28 58 Z');
      x.fillStyle = '#DDE3EA'; x.fill(staart); x.stroke(staart);
      const lijf = P('M24 60 Q40 40 62 46 Q72 50 64 60 Q46 72 24 60 Z');
      V.glans(x, lijf, ['#FFFFFF', '#EEF2F6', '#B5C0CC', '#3A4654'], { lijn: 1.8 });
      const kop = V.rond(x, 64, 40, 11);
      V.glans(x, kop, ['#FFFFFF', '#EEF2F6', '#B5C0CC', '#3A4654'], { lijn: 1.8 });
      const kap = P('M53 38 Q58 26 70 29 Q76 32 75 38 Q66 34 53 38 Z');
      x.fillStyle = '#121418'; x.fill(kap);
      const snavel = P('M73 40 L94 44 L73 46 Z');
      x.fillStyle = '#F06A3A'; x.fill(snavel); x.strokeStyle = '#7E2A10'; x.lineWidth = 1.4; x.stroke(snavel);
      const visje = P('M80 46 Q86 52 82 60 Q80 64 84 68 L78 66 Q74 58 80 46 Z');
      x.fillStyle = '#C9CED6'; x.fill(visje); x.strokeStyle = '#4A5563'; x.stroke(visje);
      x.fillStyle = '#0A0C0F'; x.beginPath(); x.arc(67, 38, 2, 0, 7); x.fill();
      x.restore();
      x.lineWidth = 2.4; x.strokeStyle = '#6E4C12'; x.stroke(bin);
      const lint = V.rechthoek(18, 74, 64, 18, 6);
      V.glans(x, lint, ['#FF8A7A', '#C8323C', '#7E1621', '#4A0B12'], { lijn: 2 });
      V.tekst(x, 'VISDIEF', 50, 83.5, { font: '800 12.5px "Big Shoulders Text", "Big Shoulders Display", sans-serif', kleur: '#FFF6EA', rand: '#4A0B12', randDik: 3 });
    },
    function boei(x) {
      const ring = new Path2D();
      ring.arc(50, 50, 40, 0, Math.PI * 2); ring.arc(50, 50, 20, 0, Math.PI * 2, true);
      V.slag(x, ring, 4, 5, 0.32);
      x.save(); x.clip(ring);
      for (let i = 0; i < 8; i++) {
        x.beginPath(); x.moveTo(50, 50); x.arc(50, 50, 44, i * Math.PI / 4 - Math.PI / 8, (i + 1) * Math.PI / 4 - Math.PI / 8); x.closePath();
        x.fillStyle = i % 2 ? '#F4EFE3' : '#D8303A'; x.fill();
      }
      const g = x.createLinearGradient(14, 14, 86, 86); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.4)');
      x.fillStyle = g; x.fillRect(0, 0, 100, 100);
      x.restore();
      x.lineWidth = 2.6; x.strokeStyle = '#4A0B12'; x.stroke(ring);
      // touw rondom
      x.strokeStyle = '#E8D7A8'; x.lineWidth = 3; x.setLineDash([7, 9]);
      x.beginPath(); x.arc(50, 50, 30, 0, 7); x.stroke(); x.setLineDash([]);
      V.glim(x, 30, 26, 10, 4, -0.7, 0.6);
    }
  ];
  const NAAM = ['Dobber', 'Haak', 'Wormen', 'Molen', 'Visnet', 'Koffer', 'Speedboot', 'Hengel', 'Vis', 'Visdief', 'Boei'];

  // ---------------------------------------------------------------- de haven bij nacht (achtergrond, 1600 × 1000)
  function scene() {
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">'
      + '<defs><linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060F1E"/><stop offset=".55" stop-color="#12304D"/><stop offset=".62" stop-color="#1D4466"/></linearGradient>'
      + '<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E2B46"/><stop offset="1" stop-color="#040B16"/></linearGradient>'
      + '<radialGradient id="m"><stop offset="0" stop-color="#FFF6D8" stop-opacity=".55"/><stop offset="1" stop-color="#FFF6D8" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="g"><stop offset="0" stop-color="#FFC56B" stop-opacity=".6"/><stop offset="1" stop-color="#FFC56B" stop-opacity="0"/></radialGradient></defs>'
      + '<rect width="1600" height="1000" fill="url(#l)"/>';
    // sterren
    let x = 7;
    for (let i = 0; i < 70; i++) { x = (x * 9301 + 49297) % 233280; const sx = x % 1600, sy = (x / 7) % 380; s += `<circle cx="${sx}" cy="${Math.round(sy)}" r="${i % 5 ? 1.2 : 2}" fill="#F3E7C8" opacity="${i % 3 ? 0.5 : 0.85}"/>`; }
    s += '<circle cx="930" cy="160" r="150" fill="url(#m)"/><circle cx="930" cy="160" r="52" fill="#F3E7C8"/><circle cx="948" cy="150" r="44" fill="#12304D" opacity=".22"/>';
    // skyline: hoogbouw en de brug met de pyloon (zwaan)
    s += '<path d="M0 600 V520 H60 V470 H110 V540 H170 V430 H220 V560 H300 V500 H360 V600Z" fill="#0A1A2C"/>'
      + '<path d="M1180 600 V480 H1240 V420 H1300 V500 H1350 V380 H1400 V520 H1460 V450 H1520 V540 H1600 V600Z" fill="#0A1A2C"/>'
      + '<path d="M600 600 L700 120 L718 120 L650 600Z" fill="#1A3E60"/>'
      + '<path d="M420 560 H1120 V572 H420Z" fill="#14324F"/>';
    for (let i = 0; i < 9; i++) s += `<path d="M708 ${130 + i * 14} L${430 + i * 22} 560" stroke="#4A80A8" stroke-width="2.5"/><path d="M708 ${130 + i * 14} L${780 + i * 40} 560" stroke="#4A80A8" stroke-width="2.5"/>`;
    // ramen in de hoogbouw
    for (let i = 0; i < 60; i++) { x = (x * 9301 + 49297) % 233280; const side = i % 2, wx = side ? 1190 + (x % 400) : 10 + (x % 340), wy = 440 + (x % 150); s += `<rect x="${wx}" y="${wy}" width="6" height="8" fill="#FFC56B" opacity="${0.35 + (x % 5) / 10}"/>`; }
    // kranen
    s += '<g fill="none" stroke="#1E4468" stroke-width="10"><path d="M120 600 V300 M120 320 H380 M120 320 L60 360 M300 320 V420"/><path d="M1480 600 V280 M1480 300 H1220 M1480 300 L1550 340 M1300 300 V400"/>'
      + '<path d="M500 600 V230 M500 250 H660 M500 250 L450 280 M620 250 V330"/><path d="M1100 600 V210 M1100 230 H930 M1100 230 L1150 260 M960 230 V320"/></g>'
      + '<g fill="#E25560"><circle cx="380" cy="320" r="6"/><circle cx="1220" cy="300" r="6"/><circle cx="660" cy="250" r="6"/><circle cx="930" cy="230" r="6"/></g>';
    // water met spiegeling
    s += '<rect y="600" width="1600" height="400" fill="url(#w)"/>';
    for (let i = 0; i < 46; i++) { x = (x * 9301 + 49297) % 233280; const wx = x % 1600, wy = 612 + (x % 380), b = 30 + (x % 90); s += `<rect x="${wx}" y="${wy}" width="${b}" height="3" rx="1.5" fill="${i % 4 ? '#3A6E96' : '#FFC56B'}" opacity="${i % 4 ? 0.35 : 0.5}"/>`; }
    s += '<rect x="1150" y="610" width="120" height="380" fill="#F3E7C8" opacity=".05"/>';
    for (let i = 0; i < 12; i++) s += `<rect x="${1160 + (i % 3) * 30}" y="${620 + i * 30}" width="${60 - (i % 4) * 10}" height="4" rx="2" fill="#F3E7C8" opacity=".35"/>`;
    // kades met bolders, lantaarns en kisten
    s += '<path d="M0 760 H330 L360 790 V1000 H0Z" fill="#2A1F18"/><path d="M0 760 H330 L360 790 H0Z" fill="#4A3628"/>'
      + '<path d="M1270 760 H1600 V1000 H1240 V790Z" fill="#2A1F18"/><path d="M1270 760 H1600 V790 H1240Z" fill="#4A3628"/>'
      + '<g fill="#14181D"><rect x="230" y="728" width="34" height="36" rx="6"/><rect x="1330" y="728" width="34" height="36" rx="6"/></g>'
      + '<circle cx="80" cy="600" r="120" fill="url(#g)"/><circle cx="1520" cy="600" r="120" fill="url(#g)"/>'
      + '<g stroke="#14181D" stroke-width="8"><path d="M80 760 V610"/><path d="M1520 760 V610"/></g>'
      + '<g fill="#FFD58A"><circle cx="80" cy="604" r="12"/><circle cx="1520" cy="604" r="12"/></g>'
      + '<g><rect x="1390" y="680" width="90" height="80" fill="#5A3A22"/><path d="M1390 700 H1480 M1390 730 H1480" stroke="#3A2414" stroke-width="5"/>'
      + '<rect x="120" y="700" width="80" height="60" fill="#5A3A22"/><path d="M120 720 H200 M120 740 H200" stroke="#3A2414" stroke-width="5"/></g>'
      // de kade vooraan met bolders, netten en een vissersbootje met lampje
      + '<path d="M0 900 H1600 V1000 H0Z" fill="#3A2A1E"/><path d="M0 900 H1600 V916 H0Z" fill="#5A4230"/>'
      + '<g fill="#14181D"><rect x="560" y="868" width="34" height="36" rx="6"/><rect x="1010" y="868" width="34" height="36" rx="6"/></g>'
      + '<path d="M594 880 Q700 920 800 884 Q900 920 1010 880" stroke="#D9C08A" stroke-width="5" fill="none"/>'
      + '<path d="M700 830 H900 L876 862 H724Z" fill="#14181D"/><path d="M770 830 V790 H820 V830" fill="#1E2A36"/><circle cx="812" cy="802" r="7" fill="#FFD58A"/><circle cx="812" cy="802" r="40" fill="url(#g)"/>'
      + '<g fill="#5A3A22"><rect x="620" y="930" width="70" height="50"/><rect x="900" y="940" width="60" height="44"/></g><path d="M620 950 H690 M900 960 H960" stroke="#3A2414" stroke-width="5"/></svg>';
    return s;
  }

  // ---------------------------------------------------------------- het spel
  function maakSpel(api) {
    const D = api.D;
    const L = D.lijnen;
    let kast = null, B = null, atlas = null, bonusModus = false;
    const visWaarde = new Map();          // vak → h (alleen in de bonus)
    let vlucht = null;                    // labels die naar de visdief vliegen
    let spanning = new Set();             // rollen die nog draaien terwijl er al twee boeien liggen
    let landTeller = 0;

    // vulling: gewone symbolen naar gewicht, nooit een boei of visdief (geen gemaakte bijna-winst)
    const gewoon = D.symbolen.map((s, i) => i), gew = D.symbolen.map(s => s.w);
    let zaad = api.zaadVan('visdief');
    function vul(d, r, i) { return api.kiesGewicht(api.hash3(zaad, r, i), gewoon, gew); }

    function kastMaat(W, H) {
      const cel = Math.max(44, Math.min(118, Math.floor(Math.min(W / 5.62, H / 5.06))));
      const gat = Math.max(3, Math.round(cel * 0.05)), rand = Math.round(cel * 0.24), bord = Math.round(cel * 0.62);
      kast = { cel, gat, rand, bord, breed: 5 * cel + 4 * gat + 2 * rand, hoog: bord + 4 * cel + 2 * rand, x0: rand, y0: bord + rand };
      B = S.rollenBord(api, { kolommen: 5, rijen: 4, cel, gat, x0: kast.x0, y0: kast.y0, vul, lijnen: L });
      const vorige = B.rollen.length ? B.rollen.map(r => r.codes) : null;
      B.maak();
      B.zet(vorige || beginRooster());
      B.bijLand = bijLand;
      return { breed: kast.breed, hoog: kast.hoog };
    }
    function beginRooster() {
      // een rustig rooster zonder boei; elke keer hetzelfde
      return [[3, 8, 0, 5], [6, 1, 8, 2], [8, 4, 7, 1], [2, 8, 3, 6], [0, 5, 1, 4]];
    }
    const perRol = g => [0, 1, 2, 3, 4].map(r => g.slice(r * 4, r * 4 + 4));

    // ---------------------------------------------------------------- bakken
    function bak(b) {
      const cel = kast.cel;
      atlas = TEKEN.map(t => { const scherp = S.sprite(b, cel, t, 0.9); return { scherp, veeg: S.veeg(b, cel, scherp) }; });
      // basis: kast van planken, naambord, water achter de rollen
      const x = b.basis.getContext('2d');
      x.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
      const K = kast;
      x.fillStyle = '#081627'; x.fillRect(0, 0, K.breed, K.hoog);
      // planken
      const hout = x.createLinearGradient(0, 0, K.breed, K.hoog);
      hout.addColorStop(0, '#8A5A34'); hout.addColorStop(0.5, '#5E3B20'); hout.addColorStop(1, '#3A2414');
      const kader = V.rechthoek(1, K.bord * 0.45, K.breed - 2, K.hoog - K.bord * 0.45 - 1, K.cel * 0.18);
      x.fillStyle = hout; x.fill(kader);
      x.strokeStyle = '#24160C'; x.lineWidth = 2; x.stroke(kader);
      x.strokeStyle = 'rgba(36,22,12,.55)'; x.lineWidth = 1.5;
      for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(4, K.bord * 0.45 + i * K.rand * 0.6); x.lineTo(K.breed - 4, K.bord * 0.45 + i * K.rand * 0.6); x.stroke(); }
      for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(4, K.hoog - i * K.rand * 0.33); x.lineTo(K.breed - 4, K.hoog - i * K.rand * 0.33); x.stroke(); }
      // spijkers
      x.fillStyle = '#C9CED6';
      for (const [px, py] of [[K.rand / 2, K.y0], [K.breed - K.rand / 2, K.y0], [K.rand / 2, K.hoog - K.rand / 2], [K.breed - K.rand / 2, K.hoog - K.rand / 2]]) { x.beginPath(); x.arc(px, py, Math.max(2, K.cel * 0.05), 0, 7); x.fill(); }
      // touw langs de rand
      x.strokeStyle = '#D9C08A'; x.lineWidth = Math.max(2, K.cel * 0.05); x.setLineDash([K.cel * 0.12, K.cel * 0.08]);
      x.strokeRect(K.rand * 0.45, K.y0 - K.rand * 0.55, K.breed - K.rand * 0.9, 4 * K.cel + K.rand * 1.1);
      x.setLineDash([]);
      // water achter de rollen
      for (let r = 0; r < 5; r++) {
        const rx = K.x0 + r * (K.cel + K.gat);
        const g = x.createLinearGradient(0, K.y0, 0, K.y0 + 4 * K.cel);
        g.addColorStop(0, '#163E60'); g.addColorStop(0.5, '#0E2C47'); g.addColorStop(1, '#081A2C');
        x.fillStyle = g; x.fillRect(rx, K.y0, K.cel, 4 * K.cel);
        x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(rx, K.y0, K.cel * 0.2, 4 * K.cel);
      }
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(K.x0, K.y0, 5 * K.cel + 4 * K.gat, 4);
      // naambord met touwen
      const bb = K.breed * 0.62, bh = K.bord * 0.8, bx = (K.breed - bb) / 2, by = K.bord * 0.08;
      x.strokeStyle = '#D9C08A'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(bx + bb * 0.12, 0); x.lineTo(bx + bb * 0.12, by + 4); x.moveTo(bx + bb * 0.88, 0); x.lineTo(bx + bb * 0.88, by + 4); x.stroke();
      const bord = V.rechthoek(bx, by, bb, bh, bh * 0.22);
      x.save(); x.translate(3, 4); x.fillStyle = 'rgba(0,0,0,.35)'; x.fill(bord); x.restore();
      const bg = x.createLinearGradient(bx, by, bx, by + bh); bg.addColorStop(0, '#1F5A80'); bg.addColorStop(1, '#0C2C47');
      x.fillStyle = bg; x.fill(bord);
      x.strokeStyle = '#E9B949'; x.lineWidth = 2.5; x.stroke(bord);
      V.tekst(x, 'Visdief', K.breed / 2, by + bh / 2 + 1, { font: `900 ${Math.round(bh * 0.6)}px "Big Shoulders Display", Impact, sans-serif`, kleur: '#F6D27A', rand: '#061322', randDik: 4 });
      // anker links en rechts
      for (const ax of [bx + bh * 0.55, bx + bb - bh * 0.55]) {
        x.save(); x.translate(ax, by + bh / 2); x.scale(bh / 60, bh / 60);
        x.strokeStyle = '#E9B949'; x.lineWidth = 4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(0, -18); x.lineTo(0, 16); x.moveTo(-9, -8); x.lineTo(9, -8); x.moveTo(-14, 6); x.quadraticCurveTo(0, 22, 14, 6); x.stroke();
        x.beginPath(); x.arc(0, -21, 4, 0, 7); x.stroke();
        x.restore();
      }
      return { atlas, kast: Object.assign({}, kast) };
    }
    function neem(c) { atlas = c.atlas; }

    // ---------------------------------------------------------------- tekenen
    const LBL = () => ({ font: `800 ${Math.round(kast.cel * 0.2)}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`, kleur: '#2A1A05', hoog: Math.round(kast.cel * 0.3) });
    function geld(hh) { return Math.floor(api.basisInzet() * hh / 100); }
    function kaartje(x, tekst, cx, cy, kleur) {
      const l = api.label(tekst, LBL());
      const b = l.breed + kast.cel * 0.12, hh = l.hoog;
      const p = V.rechthoek(cx - b / 2, cy - hh / 2, b, hh, hh * 0.35);
      x.fillStyle = 'rgba(0,0,0,.45)'; x.save(); x.translate(2, 2.5); x.fill(p); x.restore();
      x.fillStyle = kleur || '#F6D27A'; x.fill(p);
      x.strokeStyle = '#5A3E0A'; x.lineWidth = 1.5; x.stroke(p);
      x.drawImage(l.doek, cx - l.breed / 2, cy - l.hoog / 2, l.breed, l.hoog);
    }
    function teken(x, b) {
      b.tekenBasis();
      if (!atlas) { tekenEenvoudig(x); return; }
      B.teken(x, (code, snel) => (atlas[code] ? (snel ? atlas[code].veeg : atlas[code].scherp) : null), (cx, code, rx, y, rb, rol, c) => {
        if (!bonusModus || code !== VIS) return;
        const i = rol.kol * 4 + Math.round(c.dy);
        const v = visWaarde.get(i);
        if (v && Math.abs(c.dy - Math.round(c.dy)) < 0.02 && rol.fase === 'rust') kaartje(cx, api.bedrag(geld(v)), rx + rb / 2, y + kast.cel * 0.82);
      });
      // spanning: twee boeien liggen er al; de rollen die nog draaien krijgen een rand (zelfde ritme, niets vertraagd)
      if (spanning.size) {
        const k = api.klok();
        x.save();
        x.lineWidth = Math.max(2.5, kast.cel * 0.05);
        x.strokeStyle = `rgba(246,210,122,${0.55 + 0.35 * Math.sin(k / 90)})`;
        for (const r of spanning) { if (B.rollen[r].fase === 'rust') continue; x.strokeRect(B.x(r) + 1, kast.y0 + 1, kast.cel - 2, 4 * kast.cel - 2); }
        x.restore();
      }
      if (vlucht) {
        for (const v of vlucht.lijst) {
          const u = vlucht.u, e = u * u * (3 - 2 * u);
          const px = v.x + (vlucht.nx - v.x) * e, py = v.y + (vlucht.ny - v.y) * e - Math.sin(u * Math.PI) * kast.cel * 0.6;
          x.globalAlpha = u > 0.92 ? (1 - u) / 0.08 : 1;
          kaartje(x, v.t, px, py);
          x.globalAlpha = 1;
        }
        if (vlucht.som && vlucht.u >= 1) kaartje(x, '+' + vlucht.som, vlucht.nx, vlucht.ny + kast.cel * 0.1, '#7FE0FF');
      }
    }
    function tekenEenvoudig(x) {
      // eerste beeld vóór het bakken: de vakken als vlakken
      x.fillStyle = '#0E2C47';
      for (let r = 0; r < 5; r++) x.fillRect(B.x(r), kast.y0, kast.cel, 4 * kast.cel);
    }

    function bijLand(r) {
      // telt boeien die al liggen; vanaf twee krijgen de rollen die nog draaien een rand
      if (bonusModus) return;
      const codes = B.rollen[r].codes || [];
      if (codes.includes(BOEI)) { landTeller++; api.klank('boei', null); }
      if (landTeller >= 2) for (let k = r + 1; k < 5; k++) spanning.add(k);
      spanning.delete(r);
    }

    // ---------------------------------------------------------------- afspelen
    function lijnWinst(g, tab) {
      return api.lijnen(g, 4, L, { breek: c => c === BOEI, wild: WILD, alleenWild: D.wildBetaaltAls, tabel: D.symbolen.map(s => s[tab]) });
    }
    function toonLijnen(g, tab, factor, stijl) {
      const lw = lijnWinst(g, tab);
      if (!lw.length) { B.markeer = null; return lw; }
      const cellen = new Set();
      for (const l of lw) for (const c of l.cellen) cellen.add(c);
      B.markeer = { cellen, lijnen: lw, stijl };
      lw.sort((a, b) => b.h - a.h);
      api.lijnTekst(lw.map(l => `Lijn ${l.l + 1}: ${l.n}× ${NAAM[l.sym]} ${api.bedrag(geld(l.h * factor))}`).join(' · '));
      return lw;
    }

    async function speel(r, F, o) {
      const z = r.zicht, s = z.stappen, T = api.tempo();
      const stijl = o.feest ? 'feest' : 'neutraal';
      const capH = z.h;
      let somH = 0;
      const toon = () => { const c = geld(Math.min(somH, capH)); api.winst(c, { feest: o.feest }); o.toonWinst(c); };
      zaad = api.zaadVan(r.ronde_id);
      landTeller = 0; spanning.clear();
      // basisspin
      await B.stop(F, perRol(s.basis.r), { klank: 'rol' });
      spanning.clear();
      if (s.basis.h > 0) {
        const lw = toonLijnen(s.basis.r, 'h', 1, stijl);
        somH += s.basis.h;
        toon();
        api.info(lw.length === 1 ? `Lijn ${lw[0].l + 1} betaalt` : `${lw.length} lijnen betalen`);
        api.klank('tel');
        await F.wacht(1000 * T.f);
      }
      if (!s.bonus) return;
      // bonus: de boeien oplichten, dan de gratis spins
      const boeien = new Set();
      s.basis.r.forEach((c, i) => { if (c === BOEI) boeien.add(i); });
      B.markeer = { cellen: boeien, stijl: 'feest' };
      api.klank('bonus');
      await api.banner({ kop: `${startSpins(s.basis.boeien)} gratis spins`, sub: `${s.basis.boeien} boeien. Elke visdief pakt alle vissen.`, soort: 'bonus', ms: 2000 * Math.max(0.6, T.f) }, F);
      B.markeer = null;
      bonusModus = true;
      let bonusH = 0, ronde = 1, over = startSpins(s.basis.boeien);
      const n = s.bonus.stappen.length;
      for (let k = 0; k < n; k++) {
        const st = s.bonus.stappen[k];
        F.punt();
        if (st.ronde !== ronde) {
          ronde = st.ronde; over = D.bonus.nieuweRonde;
          api.klank('bonus');
          await api.banner({ kop: `Ronde ${ronde}: alles ×${st.x}`, sub: `${D.bonus.nieuweRonde} nieuwe spins`, soort: 'bonus', ms: 1600 * Math.max(0.6, T.f) }, F);
        }
        over--;
        api.hud({ teller: `Gratis spin ${st.spin}`, extra: `Ronde ${ronde} ×${st.x} · visdieven ${st.gevangen - telWild(st.r)}`, totaal: geld(Math.min(bonusH, capH)) });
        B.markeer = null; visWaarde.clear(); vlucht = null;
        api.info(over > 0 ? `Nog ${over} ${over === 1 ? 'spin' : 'spins'} in deze ronde` : 'Laatste spin van deze ronde');
        api.lijnTekst('');
        B.begin(api.klok());
        api.wek();
        await F.wacht(40);
        // vissen krijgen hun bedrag zodra de rol stilstaat
        st.vis.forEach((v, i) => { if (v) visWaarde.set(i, v); });
        await B.stop(F, perRol(st.r), { klank: 'rol' });
        const wilds = []; const vissen = [];
        st.r.forEach((c, i) => { if (c === WILD) wilds.push(i); else if (c === VIS && st.vis[i]) vissen.push(i); });
        if (wilds.length && vissen.length) {
          api.klank('meeuw');
          const [nx, ny] = B.midden(wilds[0]);
          vlucht = { u: 0, nx, ny, lijst: vissen.map(i => { const m = B.midden(i); return { x: m[0], y: m[1] + kast.cel * 0.32, t: api.bedrag(geld(st.vis[i] * st.x)) }; }), som: null };
          B.markeer = { cellen: new Set(wilds.concat(vissen)), stijl };
          await F.tween(620 * T.f + 160, u => { vlucht.u = u; });
          vlucht.som = api.bedrag(geld(st.vangst * st.x));
          api.klank('vang');
          api.info(`${wilds.length > 1 ? wilds.length + ' visdieven pakken' : 'De visdief pakt'} ${vissen.length} ${vissen.length === 1 ? 'vis' : 'vissen'}: ${api.bedrag(geld(st.vangst * st.x))}`);
          await F.wacht(700 * T.f);
          vlucht = null;
        } else if (wilds.length) {
          api.info('Een visdief, maar geen vis om te pakken.');
        } else if (vissen.length) {
          api.info(`${vissen.length} ${vissen.length === 1 ? 'vis' : 'vissen'}, geen visdief`);
        }
        if (st.lijn > 0) toonLijnen(st.r, 'hb', st.x, stijl);
        if (st.h > 0) {
          bonusH += st.h; somH += st.h;
          toon();
          api.hud({ totaal: geld(Math.min(bonusH, capH)), extra: `Ronde ${ronde} ×${st.x} · visdieven ${st.gevangen}` });
          await F.wacht(650 * T.f);
        } else {
          api.hud({ extra: `Ronde ${ronde} ×${st.x} · visdieven ${st.gevangen}` });
          await F.wacht(260 * T.f);
        }
      }
    }
    const telWild = g => g.filter(c => c === WILD).length;
    function startSpins(sc) { let n = 0; for (const [a, b] of D.bonus.start) if (sc >= a) n = b; return n; }

    // eindstand zonder animatie
    function rust(r) {
      const s = r.zicht && r.zicht.stappen;
      if (!s) return;
      vlucht = null; spanning.clear();
      const laatste = s.bonus && s.bonus.stappen.length ? s.bonus.stappen[s.bonus.stappen.length - 1] : null;
      if (laatste) {
        bonusModus = true; visWaarde.clear();
        laatste.vis.forEach((v, i) => { if (v) visWaarde.set(i, v); });
        B.zet(perRol(laatste.r));
        B.markeer = null;
      } else {
        bonusModus = false;
        B.zet(perRol(s.basis.r));
        if (s.basis.h > 0) { const stijl = r.uit > r.inzet ? 'feest' : 'neutraal'; toonLijnen(s.basis.r, 'h', 1, stijl); } else B.markeer = null;
      }
    }

    let voor = null;
    return {
      kast: kastMaat, bak, neem, teken,
      begin(k) {
        voor = B.rollen.map(r => r.codes);
        bonusModus = false; visWaarde.clear(); B.markeer = null; vlucht = null; spanning.clear(); landTeller = 0;
        zaad = api.zaadVan(String(k));
        B.begin(k);
      },
      speel, rust,
      terug() { B.slam(); if (voor) B.zet(voor); },
      versnel() { if (B.rollen.some(r => r.codes && r.fase !== 'rust' && r.pT != null)) B.slam(); },
      update(k) {
        const voorFase = B.rollen.map(r => r.fase);
        const b = B.update(k);
        B.rollen.forEach((r, i) => { if (voorFase[i] !== 'rust' && r.fase === 'rust' && B.bijLand) B.bijLand(i); });
        return b || spanning.size > 0 && !B.stil();
      },
      deeltje(x, i, m) {
        x.save(); x.scale(m / 100, m / 100);
        if (i % 2) TEKEN[VIS](x); else { const p = V.rond(x, 50, 50, 40); V.glans(x, p, ['#FFF0B0', '#F2C14E', '#A97A22', '#6E4C12'], { lijn: 5 }); V.glim(x, 38, 36, 12, 6, -0.6, 0.7); }
        x.restore();
      },
      tabel(inzet) {
        const e = c => api.bedrag(Math.floor(inzet * c / 100));
        const img = i => plaatje(i);
        const rij = (i, t) => h`<tr><th scope="row"><span class="sl-tabel__sym"><img src="${img(i)}" alt="" width="36" height="36">${NAAM[i]}</span></th>${t.map(v => h`<td class="r">${e(v)}</td>`)}</tr>`;
        const volgorde = [7, 6, 5, 8, 4, 3, 2, 0, 1];
        return h`<div class="tabel-wrap"><table class="tabel sl-tabel"><thead><tr><th scope="col">Bij ${api.bedrag(inzet)} inzet</th><th scope="col" class="r">3</th><th scope="col" class="r">4</th><th scope="col" class="r">5</th></tr></thead>
          <tbody>${volgorde.map(i => rij(i, D.symbolen[i].h))}</tbody></table></div>
          <p class="sl-tabel__regel"><img src="${img(BOEI)}" alt="" width="36" height="36"><span><b>Boei.</b> Drie boeien waar dan ook geven 10 gratis spins, vier geven 12, vijf geven 15. Hooguit één boei per rol.</span></p>
          <p class="sl-tabel__regel"><img src="${img(WILD)}" alt="" width="36" height="36"><span><b>Visdief.</b> Alleen in de gratis spins. Vervangt elk symbool op een lijn en pakt het bedrag van elke vis op het scherm. Twee visdieven pakken alles twee keer. Vier, acht of twaalf gevangen visdieven geven een nieuwe ronde van 10 spins met alles ×2, ×3 en ×10.</span></p>
          <p class="sl-tabel__regel"><img src="${img(VIS)}" alt="" width="36" height="36"><span><b>Vis.</b> In de gratis spins draagt elke vis een bedrag van een halve tot duizend keer je inzet.</span></p>
          <p>Winst telt van links naar rechts op 20 vaste lijnen, vanaf 3 gelijke. In de gratis spins betalen lijnen iets minder (de vissen maken het verschil). Bonus kopen kost 72 keer je inzet en geeft altijd drie boeien; dat betaalt gemiddeld 95,75% terug. Grootste winst: 10.000 keer je inzet per ronde.</p>
          <p><b>Hoogste winst per draai € 25 mln</b>, ook als 10.000 keer je inzet meer zou zijn.</p>`;
      },
      _: { B: () => B, kast: () => kast, visWaarde, beeld: () => B.rollen.flatMap(r => r.codes) }
    };
  }

  // kleine plaatjes voor de uitbetaaltabel (één keer gemaakt)
  const PLAATJES = new Map();
  function plaatje(i) {
    if (PLAATJES.has(i)) return PLAATJES.get(i);
    const c = document.createElement('canvas');
    c.width = 72; c.height = 72;
    const x = c.getContext('2d');
    x.scale(0.72, 0.72);
    TEKEN[i](x);
    const url = c.toDataURL('image/png');
    PLAATJES.set(i, url);
    return url;
  }

  // ---------------------------------------------------------------- klanken van de haven
  Object.assign(S.RECEPT, {
    boei(c, t) { S.bouw.toon(c, t, 880, 0.5, { vorm: 'sine', sterkte: 0.09 }); S.bouw.toon(c, t + 0.01, 1320, 0.4, { vorm: 'sine', sterkte: 0.05 }); },
    bonus(c, t) { [523, 659, 784].forEach((f, i) => S.bouw.toon(c, t + i * 0.07, f, 0.35, { vorm: 'triangle', sterkte: 0.08 })); S.bouw.ruis(c, t, 0.5, { soort: 'lowpass', freq: 900, naar: 300, sterkte: 0.08 }); },
    meeuw(c, t) { S.bouw.toon(c, t, 1700, 0.14, { vorm: 'sawtooth', naar: 2500, sterkte: 0.035 }); S.bouw.toon(c, t + 0.16, 1900, 0.18, { vorm: 'sawtooth', naar: 1400, sterkte: 0.03 }); },
    vang(c, t) { S.bouw.ruis(c, t, 0.28, { soort: 'lowpass', freq: 2400, naar: 400, sterkte: 0.16 }); S.bouw.toon(c, t + 0.05, 660, 0.18, { vorm: 'triangle', sterkte: 0.07 }); }
  });

  C.spel('visdief', {
    maak: schil => S.maak(schil, {
      id: 'visdief', klasse: 'vd', naam: 'Visdief', scene,
      ante: { prijs: C.data.v1.visdief.ante.prijs },
      koop: [{ keuze: true, prijs: C.data.v1.visdief.koop.prijs, titel: 'Bonus kopen', tekst: 'Meteen de gratis spins: altijd drie boeien, de andere rollen kunnen er nog een boei bij geven.' }],
      maak: maakSpel
    })
  });
})(globalThis);
