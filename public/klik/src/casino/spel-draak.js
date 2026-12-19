/* casino/spel-draak.js (M4-S Gouden Draak, ontwerp 07 v2 §2.3): 5 rollen × 3 rijen, 20 lijnen, een tempel bij nacht.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * De server trekt alles (gedeeld/casino/draak/v1.js); hier staat alleen hoe het eruitziet. Parel (wild) op rol 2-4,
 * gong (scatter) op rol 1, 3 en 5: drie gongs = 10 gratis spins met een reuzensymbool van 3 × 3 op rol 2-4 (reuzengong
 * plus gong op rol 1 en 5 = 3 spins erbij). Gouden munten met een bedrag of jackpot (Mini 10×, Minor 25×, Major 100×):
 * zes of meer = de muntenbonus: munten blijven liggen, 3 spins, elke nieuwe munt zet de teller terug op 3; alle 15 vakjes
 * vol = Mega 2.000×. Kopen: gratis spins 53×, muntenbonus 40×.
 * Vakcodes: 0-7 symbool, 8 parel, 9 gong, 100 + i munt.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const S = C.slot;
  const { h } = OW;
  const V = S.verf, P = V.P;
  const WILD = 8, GONG = 9, MUNT = 100;
  const GOUD = ['#FFF0B0', '#F2C14E', '#A97A22', '#5A3E0A'];
  const ROOD = ['#FF7B6B', '#C8262E', '#6E0F18', '#3E070C'];

  // ---------------------------------------------------------------- symbolen (100 × 100)
  const TEKEN = [
    function koekje(x) {
      // gelukskoekje: twee bolle helften met een vouw in het midden, het briefje steekt eruit
      const k = P('M10 60 Q8 30 40 26 Q50 40 60 26 Q92 30 90 60 Q86 74 66 72 Q56 70 50 58 Q44 70 34 72 Q14 74 10 60 Z');
      V.slag(x, k, 4, 5, 0.32);
      V.glans(x, k, ['#FFE9B0', '#E8B25E', '#A06A22', '#5E3C10']);
      x.fillStyle = 'rgba(94,60,16,.35)'; x.beginPath(); x.moveTo(40, 27); x.quadraticCurveTo(50, 50, 50, 58); x.quadraticCurveTo(50, 50, 60, 27); x.quadraticCurveTo(50, 40, 40, 27); x.fill();
      x.strokeStyle = 'rgba(94,60,16,.6)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(20, 58); x.quadraticCurveTo(28, 48, 40, 50); x.stroke();
      x.beginPath(); x.moveTo(80, 58); x.quadraticCurveTo(72, 48, 60, 50); x.stroke();
      const brief = P('M46 60 L60 92 L68 88 L54 58 Z');
      x.fillStyle = '#FFFFFF'; x.fill(brief); x.strokeStyle = '#9AA5B2'; x.lineWidth = 1.4; x.stroke(brief);
      x.strokeStyle = '#C8262E'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(54, 70); x.lineTo(59, 81); x.stroke();
      V.glim(x, 26, 38, 10, 4, -0.5, 0.6);
      V.glim(x, 72, 36, 7, 3, 0.4, 0.4);
    },
    function stokjes(x) {
      const kom = P('M18 58 H82 Q80 86 50 88 Q20 86 18 58 Z');
      V.slag(x, kom, 4, 5, 0.3);
      V.glans(x, kom, ['#FFFFFF', '#E6ECF4', '#8FA3C0', '#2C4A78']);
      x.strokeStyle = '#2C6FB3'; x.lineWidth = 3; x.beginPath(); x.moveTo(24, 68); x.quadraticCurveTo(50, 76, 76, 68); x.stroke();
      x.fillStyle = '#F4EFE3'; x.beginPath(); x.ellipse(50, 58, 32, 7, 0, 0, 7); x.fill();
      for (let i = 0; i < 10; i++) { x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(28 + i * 5, 55 + (i % 3), 3, 2, 0.4, 0, 7); x.fill(); }
      x.lineCap = 'round';
      for (const [a, b2, c, d] of [[30, 10, 62, 66], [44, 8, 66, 64]]) {
        x.lineWidth = 8; x.strokeStyle = '#3E070C'; x.beginPath(); x.moveTo(a, b2); x.lineTo(c, d); x.stroke();
        x.lineWidth = 5; x.strokeStyle = '#C8262E'; x.beginPath(); x.moveTo(a, b2); x.lineTo(c, d); x.stroke();
        x.lineWidth = 5; x.strokeStyle = '#F2C14E'; x.beginPath(); x.moveTo(a, b2); x.lineTo(a + (c - a) * 0.12, b2 + (d - b2) * 0.12); x.stroke();
      }
    },
    function theepot(x) {
      const tuit = P('M74 56 Q90 50 92 34 L86 32 Q84 46 72 48 Z');
      const oor = P('M24 46 Q6 48 10 64 Q14 74 26 70');
      const lijf = P('M24 44 Q24 30 50 30 Q76 30 76 44 L78 70 Q76 86 50 86 Q24 86 22 70 Z');
      V.slag(x, lijf, 4, 5, 0.3);
      x.lineWidth = 6; x.strokeStyle = '#2C4A78'; x.stroke(oor); x.lineWidth = 3.5; x.strokeStyle = '#E6ECF4'; x.stroke(oor);
      V.glans(x, tuit, ['#FFFFFF', '#E6ECF4', '#8FA3C0', '#2C4A78']);
      V.glans(x, lijf, ['#FFFFFF', '#EEF2F8', '#9CB0CC', '#2C4A78']);
      x.save(); x.clip(lijf);
      x.strokeStyle = '#2C6FB3'; x.lineWidth = 2.6;
      x.beginPath(); x.moveTo(26, 58); x.quadraticCurveTo(38, 48, 50, 58); x.quadraticCurveTo(62, 68, 74, 58); x.stroke();
      x.fillStyle = '#2C6FB3'; for (const [cx, cy] of [[38, 70], [56, 74], [64, 48], [36, 44]]) { x.beginPath(); x.arc(cx, cy, 3.4, 0, 7); x.fill(); }
      x.restore();
      const deksel = P('M34 32 Q50 20 66 32 Z');
      V.glans(x, deksel, ['#FFFFFF', '#E6ECF4', '#8FA3C0', '#2C4A78'], { lijn: 2 });
      const knop = V.rond(x, 50, 21, 5);
      V.glans(x, knop, GOUD, { lijn: 1.6 });
      V.glim(x, 36, 46, 6, 10, -0.3, 0.6);
    },
    function jade(x) {
      x.lineCap = 'round';
      x.lineWidth = 3; x.strokeStyle = '#C8262E'; x.beginPath(); x.moveTo(50, 4); x.lineTo(50, 18); x.stroke();
      const schijf = new Path2D(); schijf.arc(50, 50, 32, 0, Math.PI * 2); schijf.arc(50, 50, 11, 0, Math.PI * 2, true);
      V.slag(x, schijf, 4, 5, 0.3);
      V.glans(x, schijf, ['#B8F5D0', '#3FBF7F', '#11653D', '#08381F'], { regel: 'evenodd' });
      x.save(); x.clip(schijf, 'evenodd');
      x.strokeStyle = 'rgba(8,56,31,.5)'; x.lineWidth = 1.6;
      for (let a = 0; a < 8; a++) { x.beginPath(); x.arc(50, 50, 22, a * Math.PI / 4, a * Math.PI / 4 + 0.5); x.stroke(); }
      x.restore();
      const knoop = P('M44 80 L56 80 L52 88 L58 98 L42 98 L48 88 Z');
      x.fillStyle = '#C8262E'; x.fill(knoop); x.strokeStyle = '#6E0F18'; x.lineWidth = 1.6; x.stroke(knoop);
      x.lineWidth = 3; x.strokeStyle = '#C8262E'; x.beginPath(); x.moveTo(50, 82); x.lineTo(50, 82); x.stroke();
      V.glim(x, 34, 34, 9, 4, -0.7, 0.7);
    },
    function waaier(x) {
      const n = 9, cx = 50, cy = 84;
      V.slag(x, P('M50 84 L8 40 A60 60 0 0 1 92 40 Z'), 4, 5, 0.3);
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI * (1.18 + i * 0.64 / n), a1 = Math.PI * (1.18 + (i + 1) * 0.64 / n);
        const p = new Path2D(); p.moveTo(cx, cy); p.arc(cx, cy, 62, a0, a1); p.closePath();
        x.fillStyle = i % 2 ? '#D8303A' : '#B71E2A'; x.fill(p);
      }
      x.save(); const vlak = new Path2D(); vlak.moveTo(cx, cy); vlak.arc(cx, cy, 62, Math.PI * 1.18, Math.PI * 1.82); vlak.closePath(); x.clip(vlak);
      x.strokeStyle = '#F2C14E'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 56, 0, 7); x.stroke();
      x.fillStyle = '#F2C14E'; x.beginPath(); x.arc(50, 40, 9, 0, 7); x.fill();
      x.strokeStyle = '#6E0F18'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(30, 52); x.quadraticCurveTo(50, 30, 70, 52); x.stroke();
      x.restore();
      x.strokeStyle = '#6E4C12'; x.lineWidth = 1.6;
      for (let i = 0; i <= n; i++) { const a = Math.PI * (1.18 + i * 0.64 / n); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62); x.stroke(); }
      x.lineWidth = 2.6; x.strokeStyle = '#3E070C'; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, 62, Math.PI * 1.18, Math.PI * 1.82); x.closePath(); x.stroke();
      const voet = V.rond(x, 50, 84, 5);
      V.glans(x, voet, GOUD, { lijn: 1.4 });
    },
    function lantaarn(x) {
      const lijf = P('M22 52 Q22 24 50 24 Q78 24 78 52 Q78 80 50 80 Q22 80 22 52 Z');
      V.slag(x, lijf, 4, 5, 0.32);
      const g = x.createRadialGradient(44, 46, 4, 50, 52, 34); g.addColorStop(0, '#FFC56B'); g.addColorStop(0.45, '#E2402E'); g.addColorStop(1, '#7E1621');
      x.fillStyle = g; x.fill(lijf);
      x.strokeStyle = 'rgba(62,7,12,.6)'; x.lineWidth = 1.8;
      for (const dx of [-16, 0, 16]) { x.beginPath(); x.moveTo(50 + dx * 0.3, 25); x.quadraticCurveTo(50 + dx * 1.8, 52, 50 + dx * 0.3, 79); x.stroke(); }
      x.lineWidth = 2.4; x.strokeStyle = '#3E070C'; x.stroke(lijf);
      for (const [y, hh] of [[16, 10], [78, 9]]) { const r = V.rechthoek(36, y, 28, hh, 3); V.glans(x, r, GOUD, { lijn: 1.6 }); }
      x.lineWidth = 2; x.strokeStyle = '#F2C14E'; x.beginPath(); x.moveTo(50, 6); x.lineTo(50, 16); x.stroke();
      x.strokeStyle = '#C8262E'; x.lineWidth = 2.2;
      for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(50 + i * 1.6, 87); x.lineTo(50 + i * 2.2, 98); x.stroke(); }
      x.strokeStyle = '#F6D27A'; x.lineWidth = 2.4; x.beginPath(); x.arc(50, 52, 9, 0, 7); x.stroke(); x.beginPath(); x.moveTo(44, 52); x.lineTo(56, 52); x.moveTo(50, 46); x.lineTo(50, 58); x.stroke();
      V.glim(x, 34, 38, 5, 9, -0.3, 0.45);
    },
    function kat(x) {
      const lijf = P('M24 90 Q20 60 30 50 Q24 34 30 18 L40 30 Q50 26 60 30 L70 18 Q76 34 70 50 Q80 60 76 90 Z');
      V.slag(x, lijf, 4, 5, 0.3);
      V.glans(x, lijf, ['#FFFFFF', '#F4EFE3', '#C9BFAA', '#5E5446']);
      // opgeheven poot
      const poot = P('M66 60 Q86 52 82 32 Q78 26 72 30 Q74 44 62 50 Z');
      V.glans(x, poot, ['#FFFFFF', '#F4EFE3', '#C9BFAA', '#5E5446'], { lijn: 2 });
      x.fillStyle = '#F7A6B8'; x.beginPath(); x.moveTo(31, 24); x.lineTo(37, 32); x.lineTo(31, 33); x.fill(); x.beginPath(); x.moveTo(69, 24); x.lineTo(63, 32); x.lineTo(69, 33); x.fill();
      x.fillStyle = '#2A2018';
      x.beginPath(); x.ellipse(42, 40, 3, 4, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(58, 40, 3, 4, 0, 0, 7); x.fill();
      x.fillStyle = '#E25560'; x.beginPath(); x.moveTo(47, 46); x.lineTo(53, 46); x.lineTo(50, 49); x.fill();
      x.strokeStyle = '#2A2018'; x.lineWidth = 1.2;
      for (const s of [-1, 1]) for (const dy of [0, 4]) { x.beginPath(); x.moveTo(50 + s * 8, 48 + dy); x.lineTo(50 + s * 20, 46 + dy * 1.5); x.stroke(); }
      x.fillStyle = '#C8262E'; x.fillRect(32, 54, 36, 5);
      const bel = V.rond(x, 50, 62, 5);
      V.glans(x, bel, GOUD, { lijn: 1.4 });
      // munt in de armen
      const m = V.rond(x, 46, 76, 11);
      V.glans(x, m, GOUD, { lijn: 2 });
      x.fillStyle = '#6E4C12'; x.fillRect(43, 73, 6, 6);
      x.fillStyle = '#F2C14E'; x.beginPath(); x.arc(32, 46, 4, 0, 7); x.arc(68, 46, 4, 0, 7); x.fill();
    },
    function draak(x) {
      const med = V.rond(x, 50, 50, 46);
      V.slag(x, med, 4, 5, 0.3);
      V.glans(x, med, GOUD, { lijn: 3 });
      const bin = V.rond(x, 50, 50, 39);
      const g = x.createRadialGradient(40, 36, 4, 50, 50, 44); g.addColorStop(0, '#D8303A'); g.addColorStop(1, '#4A0810');
      x.fillStyle = g; x.fill(bin);
      x.save(); x.clip(bin);
      // manen
      const manen = P('M60 22 Q82 18 86 40 Q76 36 80 54 Q70 50 70 66 Q60 58 54 70 L48 42 Z');
      x.fillStyle = '#FF8A3A'; x.fill(manen); x.strokeStyle = '#7E2A10'; x.lineWidth = 1.6; x.stroke(manen);
      // kop
      const kop = P('M20 52 Q22 36 40 32 Q58 28 64 40 Q70 56 58 64 Q46 72 34 66 L22 66 Q14 62 20 52 Z');
      V.glans(x, kop, ['#FFF0B0', '#F2C14E', '#A97A22', '#5A3E0A'], { lijn: 2.2 });
      // hoorns
      x.lineCap = 'round'; x.lineWidth = 4.5; x.strokeStyle = '#F4EFE3';
      x.beginPath(); x.moveTo(48, 32); x.quadraticCurveTo(58, 14, 74, 12); x.stroke();
      x.beginPath(); x.moveTo(40, 33); x.quadraticCurveTo(44, 18, 54, 10); x.stroke();
      // bek
      x.fillStyle = '#7E1621'; x.beginPath(); x.moveTo(20, 58); x.quadraticCurveTo(32, 62, 42, 60); x.lineTo(40, 66); x.quadraticCurveTo(28, 68, 22, 64); x.fill();
      x.fillStyle = '#FFFFFF'; for (const tx of [26, 32, 38]) { x.beginPath(); x.moveTo(tx, 59); x.lineTo(tx + 2, 63); x.lineTo(tx + 4, 59.5); x.fill(); }
      // oog
      x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(44, 44, 6, 4.4, -0.2, 0, 7); x.fill();
      x.fillStyle = '#C8262E'; x.beginPath(); x.arc(45, 44, 3, 0, 7); x.fill();
      x.fillStyle = '#000'; x.beginPath(); x.ellipse(45, 44, 1, 2.6, 0, 0, 7); x.fill();
      // snor
      x.strokeStyle = '#F6D27A'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(22, 54); x.quadraticCurveTo(8, 60, 12, 78); x.stroke();
      x.beginPath(); x.moveTo(28, 56); x.quadraticCurveTo(20, 70, 30, 84); x.stroke();
      // schubben op de nek
      x.fillStyle = 'rgba(90,62,10,.45)'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(56 + i * 5, 58 + i * 5, 3, 0, Math.PI); x.fill(); }
      x.restore();
      x.lineWidth = 2.4; x.strokeStyle = '#5A3E0A'; x.stroke(bin);
      V.glim(x, 30, 22, 12, 4, -0.5, 0.45);
    },
    function parel(x) {
      // wild: parel op een gouden lotus
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.9 + i * 0.3) ;
        const p = P(`M50 72 Q${50 + Math.cos(a) * 18} ${72 + Math.sin(a) * 8} ${50 + Math.cos(a) * 40} ${66 + Math.sin(a) * 18} Q${50 + Math.cos(a) * 26} ${82} 50 80 Z`);
        V.glans(x, p, GOUD, { lijn: 1.6 });
      }
      const st = new Path2D();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 46 : 34; st.lineTo(50 + Math.cos(a) * r, 44 + Math.sin(a) * r); }
      st.closePath();
      x.fillStyle = 'rgba(246,210,122,.35)'; x.fill(st);
      const p = V.rond(x, 50, 44, 22);
      V.slag(x, p, 3, 4, 0.3);
      const g = x.createRadialGradient(42, 36, 2, 50, 44, 24); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F2EEFA'); g.addColorStop(1, '#B9B0D6');
      x.fillStyle = g; x.fill(p); x.strokeStyle = '#6C6290'; x.lineWidth = 2; x.stroke(p);
      V.glim(x, 42, 35, 7, 4, -0.6, 0.95);
      const lint = V.rechthoek(26, 78, 48, 17, 6);
      V.glans(x, lint, ROOD, { lijn: 2 });
      V.tekst(x, 'WILD', 50, 87, { font: '800 13px "Big Shoulders Text", "Big Shoulders Display", sans-serif', kleur: '#FFF6EA', rand: '#3E070C', randDik: 3 });
    },
    function gong(x) {
      x.lineCap = 'round';
      x.lineWidth = 7; x.strokeStyle = '#3E1E0C';
      x.beginPath(); x.moveTo(14, 96); x.lineTo(14, 12); x.lineTo(86, 12); x.lineTo(86, 96); x.stroke();
      x.lineWidth = 4; x.strokeStyle = '#A0683F';
      x.beginPath(); x.moveTo(14, 96); x.lineTo(14, 12); x.lineTo(86, 12); x.lineTo(86, 96); x.stroke();
      x.fillStyle = '#C8262E'; x.fillRect(8, 6, 84, 8);
      x.lineWidth = 1.6; x.strokeStyle = '#2A1606'; x.beginPath(); x.moveTo(36, 14); x.lineTo(40, 26); x.moveTo(64, 14); x.lineTo(60, 26); x.stroke();
      const s = V.rond(x, 50, 56, 32);
      V.slag(x, s, 4, 5, 0.3);
      V.glans(x, s, ['#FFE7A0', '#D9A440', '#7A4E10', '#3E2606'], { lijn: 2.6 });
      x.strokeStyle = 'rgba(62,38,6,.6)'; x.lineWidth = 2; x.beginPath(); x.arc(50, 56, 22, 0, 7); x.stroke();
      x.beginPath(); x.arc(50, 56, 12, 0, 7); x.stroke();
      x.fillStyle = '#7A4E10'; x.beginPath(); x.arc(50, 56, 6, 0, 7); x.fill();
      V.glim(x, 38, 42, 10, 5, -0.7, 0.6);
    },
    // munten: 10 gewoon goud, 11 mini (jade), 12 minor (blauw), 13 major (rood)
    ...['goud', 'mini', 'minor', 'major'].map(soort => function munt(x) {
      const kl = { goud: GOUD, mini: ['#C8FFE0', '#3FBF7F', '#11653D', '#08381F'], minor: ['#C8E6FF', '#4A90E2', '#1E4E80', '#0E2A48'], major: ['#FFC0B8', '#E2402E', '#7E1621', '#3E070C'] }[soort];
      const m = V.rond(x, 50, 50, 42);
      V.slag(x, m, 4, 5, 0.32);
      V.glans(x, m, kl, { lijn: 2.8 });
      const bin = V.rond(x, 50, 50, 32);
      V.glans(x, bin, soort === 'goud' ? ['#FFE7A0', '#E9B949', '#B88B2E', '#6E4C12'] : GOUD, { lijn: 2, x0: 80, y0: 90, x1: 20, y1: 10 });
      x.fillStyle = 'rgba(90,62,10,.55)';
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.arc(50 + Math.cos(a) * 22, 50 + Math.sin(a) * 22, 3, 0, 7); x.fill(); }
      x.fillStyle = '#5A3E0A'; x.fillRect(42, 42, 16, 16);
      x.fillStyle = soort === 'goud' ? '#3E2A06' : kl[2]; x.fillRect(45, 45, 10, 10);
      V.glim(x, 34, 30, 11, 5, -0.7, 0.6);
    })
  ];
  const NAAM = ['Gelukskoekje', 'Eetstokjes', 'Theepot', 'Jade', 'Waaier', 'Lantaarn', 'Gelukskat', 'Draak', 'Parel', 'Gong'];
  const JP = { mini: 'MINI', minor: 'MINOR', major: 'MAJOR' };

  // ---------------------------------------------------------------- de tempel bij nacht (1600 × 1000)
  function scene() {
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">'
      + '<defs><linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12061A"/><stop offset=".55" stop-color="#3A0C1C"/><stop offset="1" stop-color="#5A1418"/></linearGradient>'
      + '<radialGradient id="m"><stop offset="0" stop-color="#FFD58A" stop-opacity=".5"/><stop offset="1" stop-color="#FFD58A" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="g"><stop offset="0" stop-color="#FF8A3A" stop-opacity=".55"/><stop offset="1" stop-color="#FF8A3A" stop-opacity="0"/></radialGradient></defs>'
      + '<rect width="1600" height="1000" fill="url(#l)"/>'
      + '<circle cx="800" cy="210" r="260" fill="url(#m)"/><circle cx="800" cy="210" r="96" fill="#F6D27A"/><circle cx="800" cy="210" r="96" fill="#E9B949" opacity=".35"/>'
      // gouden wolken
      + '<g fill="none" stroke="#E9B949" stroke-width="6" stroke-linecap="round" opacity=".55"><path d="M560 300 q40 -40 80 0 q40 -40 80 0 M880 280 q40 -40 80 0 q40 -40 80 0 M640 340 h300"/></g>'
      // bergen
      + '<path d="M0 640 L180 420 L320 560 L470 380 L640 600 L800 470 L980 620 L1130 400 L1300 560 L1440 430 L1600 600 V1000 H0Z" fill="#250913"/>'
      + '<path d="M0 700 L240 560 L420 690 L620 560 L820 700 L1020 580 L1220 700 L1420 590 L1600 690 V1000 H0Z" fill="#1A0610"/>';
    // pagodes links en rechts
    const pagode = (x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})" fill="#0E0308"><rect x="-60" y="0" width="120" height="260"/>`
      + '<path d="M-130 0 Q0 -30 130 0 L100 -40 Q0 -60 -100 -40Z"/><path d="M-100 -80 Q0 -105 100 -80 L76 -116 Q0 -134 -76 -116Z"/><path d="M-74 -150 Q0 -170 74 -150 L52 -184 Q0 -198 -52 -184Z"/><rect x="-4" y="-240" width="8" height="60"/>'
      + '<rect x="-40" y="30" width="20" height="30" fill="#FFB45C" opacity=".8"/><rect x="20" y="30" width="20" height="30" fill="#FFB45C" opacity=".8"/><rect x="-40" y="100" width="20" height="30" fill="#FFB45C" opacity=".6"/></g>';
    s += pagode(170, 560, 1.4) + pagode(1430, 560, 1.4);
    // slingers met lampionnen bovenin
    for (const [y0, n, d] of [[40, 9, 90], [110, 7, 60]]) {
      s += `<path d="M0 ${y0} Q800 ${y0 + d * 2} 1600 ${y0}" stroke="#2A0A10" stroke-width="4" fill="none"/>`;
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1), lx = 1600 * t, ly = y0 + 4 * d * t * (1 - t) * 2 * 0.5 + 8;
        s += `<circle cx="${lx}" cy="${ly + 30}" r="60" fill="url(#g)"/><g transform="translate(${lx} ${ly})"><rect x="-3" y="0" width="6" height="10" fill="#E9B949"/>`
          + `<ellipse cx="0" cy="32" rx="22" ry="24" fill="#D8303A"/><ellipse cx="-6" cy="26" rx="8" ry="12" fill="#FF8A6B" opacity=".6"/><rect x="-10" y="8" width="20" height="5" fill="#E9B949"/><rect x="-10" y="53" width="20" height="5" fill="#E9B949"/><path d="M0 58 V74" stroke="#E9B949" stroke-width="3"/></g>`;
      }
    }
    // rivier met spiegeling
    s += '<rect y="820" width="1600" height="180" fill="#14040C"/>';
    let x = 11;
    for (let i = 0; i < 40; i++) { x = (x * 9301 + 49297) % 233280; s += `<rect x="${x % 1600}" y="${830 + (x % 160)}" width="${30 + (x % 70)}" height="3" rx="1.5" fill="${i % 3 ? '#FF8A3A' : '#F6D27A'}" opacity="${i % 3 ? 0.3 : 0.45}"/>`; }
    // een rode brug en lampionbootjes op de rivier
    s += '<path d="M380 900 Q800 760 1220 900" fill="none" stroke="#7E1621" stroke-width="22"/><path d="M380 900 Q800 760 1220 900" fill="none" stroke="#C8262E" stroke-width="10"/>';
    s += '<path d="M380 870 Q800 730 1220 870" fill="none" stroke="#C8262E" stroke-width="5"/>';
    for (const bx of [560, 1000]) s += `<g transform="translate(${bx} 950)"><path d="M-60 0 H60 L44 22 H-44Z" fill="#2A0A10"/><path d="M0 0 V-40" stroke="#2A0A10" stroke-width="4"/><circle cx="0" cy="-46" r="40" fill="url(#g)"/><ellipse cx="0" cy="-46" rx="11" ry="13" fill="#D8303A"/></g>`;
    s += '</svg>';
    return s;
  }

  // ---------------------------------------------------------------- het spel
  function maakSpel(api) {
    const D = api.D;
    const L = D.lijnen;
    let kast = null, B = null, atlas = null, reus = null, modus = 'basis';   // basis · gratis · munten
    let munt = null;            // muntenbonus: {vak: [code of 0], nieuw: Map(i → u), schud: 0..1, over}
    const gewoon = D.symbolen.map((s, i) => i), gew = D.symbolen.map(s => s.w);
    const reusGew = D.symbolen.map(s => s.cw).concat([D.parel.cw]), reusSym = gewoon.concat([WILD]);
    let zaad = api.zaadVan('draak');
    function vul(d, r, i) {
      if (d.breed === 3) return api.kiesGewicht(api.hash3(zaad, 7, i), reusSym, reusGew);
      return api.kiesGewicht(api.hash3(zaad, r, i), gewoon, gew);
    }
    const STANDAARD = null;
    const GRATIS = cel => [{ kol: 0, breed: 1, n: 3, celH: cel }, { kol: 1, breed: 3, n: 1, celH: 3 * cel }, { kol: 4, breed: 1, n: 3, celH: cel }];

    function kastMaat(W, H) {
      const cel = Math.max(48, Math.min(124, Math.floor(Math.min(W / 5.62, H / 4.2))));
      const gat = Math.max(3, Math.round(cel * 0.05)), rand = Math.round(cel * 0.26), bord = Math.round(cel * 0.62);
      kast = { cel, gat, rand, bord, breed: 5 * cel + 4 * gat + 2 * rand, hoog: bord + 3 * cel + 2 * rand, x0: rand, y0: bord + rand };
      const vorige = B && modus === 'basis' ? B.rollen.map(r => r.codes) : null;
      B = S.rollenBord(api, { kolommen: 5, rijen: 3, cel, gat, x0: kast.x0, y0: kast.y0, vul, lijnen: L });
      B.maak(STANDAARD);
      B.zet(vorige || [[2, 101, 0], [5, 8, 3], [1, 6, 4], [3, 0, 102], [4, 2, 7]]);
      modus = 'basis';
      return { breed: kast.breed, hoog: kast.hoog };
    }
    const perRol = g => [0, 1, 2, 3, 4].map(r => g.slice(r * 3, r * 3 + 3));

    function soort(code) { const m = D.munten[code - MUNT]; return m && m[2] ? m[2] : 'goud'; }
    function spriteIndex(code) { if (code < MUNT) return code; return 10 + ['goud', 'mini', 'minor', 'major'].indexOf(soort(code)); }

    function bak(b) {
      const cel = kast.cel;
      atlas = TEKEN.map((t, i) => { const scherp = S.sprite(b, cel, t, i >= 10 ? 0.86 : 0.9); return { scherp, veeg: S.veeg(b, cel, scherp) }; });
      // reuzensymbolen: één keer op 2 × de cel (getekend op 3 × 3)
      reus = TEKEN.slice(0, 10).map(t => S.sprite(b, cel * 2, t, 0.92));
      const x = b.basis.getContext('2d');
      x.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
      const K = kast;
      x.fillStyle = '#1A0610'; x.fillRect(0, 0, K.breed, K.hoog);
      // rood gelakte kast met gouden rand
      const lak = x.createLinearGradient(0, 0, K.breed, K.hoog);
      lak.addColorStop(0, '#B71E2A'); lak.addColorStop(0.5, '#7E1621'); lak.addColorStop(1, '#3E070C');
      const kader = V.rechthoek(1, K.bord * 0.45, K.breed - 2, K.hoog - K.bord * 0.45 - 1, K.cel * 0.2);
      x.fillStyle = lak; x.fill(kader);
      x.strokeStyle = '#2A0408'; x.lineWidth = 2; x.stroke(kader);
      const binnen = V.rechthoek(K.rand * 0.4, K.y0 - K.rand * 0.6, K.breed - K.rand * 0.8, 3 * K.cel + K.rand * 1.2, K.cel * 0.12);
      x.strokeStyle = '#F2C14E'; x.lineWidth = Math.max(2, K.cel * 0.04); x.stroke(binnen);
      x.strokeStyle = 'rgba(246,210,122,.4)'; x.lineWidth = 1;
      const binnen2 = V.rechthoek(K.rand * 0.6, K.y0 - K.rand * 0.4, K.breed - K.rand * 1.2, 3 * K.cel + K.rand * 0.8, K.cel * 0.1);
      x.stroke(binnen2);
      // wolkkrullen in de hoeken
      x.strokeStyle = '#F2C14E'; x.lineWidth = Math.max(1.5, K.cel * 0.03); x.lineCap = 'round';
      for (const [cx, cy, sx, sy] of [[K.rand * 0.4, K.hoog - K.rand * 0.4, 1, -1], [K.breed - K.rand * 0.4, K.hoog - K.rand * 0.4, -1, -1]]) {
        x.save(); x.translate(cx, cy); x.scale(sx * K.cel / 100, sy * K.cel / 100);
        x.beginPath(); x.arc(14, 14, 10, Math.PI, Math.PI * 2.5); x.stroke(); x.beginPath(); x.arc(30, 8, 6, Math.PI, Math.PI * 2.4); x.stroke();
        x.restore();
      }
      // vensters van de rollen: donker rood met een gouden lijn ertussen
      for (let r = 0; r < 5; r++) {
        const rx = K.x0 + r * (K.cel + K.gat);
        const g = x.createLinearGradient(0, K.y0, 0, K.y0 + 3 * K.cel);
        g.addColorStop(0, '#3A0C14'); g.addColorStop(0.5, '#24060C'); g.addColorStop(1, '#16030A');
        x.fillStyle = g; x.fillRect(rx, K.y0, K.cel, 3 * K.cel);
        x.fillStyle = 'rgba(246,210,122,.05)';
        for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(rx + K.cel / 2, K.y0 + i * K.cel + K.cel / 2, K.cel * 0.42, 0, 7); x.fill(); }
        if (r) { x.fillStyle = '#A97A22'; x.fillRect(rx - K.gat, K.y0, K.gat, 3 * K.cel); x.fillStyle = '#F2C14E'; x.fillRect(rx - K.gat / 2 - 0.5, K.y0, 1, 3 * K.cel); }
      }
      // naambord
      const bb = K.breed * 0.66, bh = K.bord * 0.82, bx = (K.breed - bb) / 2, by = K.bord * 0.06;
      const bord = P(`M${bx} ${by + bh * 0.2} Q${bx} ${by} ${bx + bh * 0.3} ${by} H${bx + bb - bh * 0.3} Q${bx + bb} ${by} ${bx + bb} ${by + bh * 0.2} V${by + bh * 0.8} Q${bx + bb} ${by + bh} ${bx + bb - bh * 0.3} ${by + bh} H${bx + bh * 0.3} Q${bx} ${by + bh} ${bx} ${by + bh * 0.8} Z`);
      x.save(); x.translate(3, 4); x.fillStyle = 'rgba(0,0,0,.4)'; x.fill(bord); x.restore();
      const bg = x.createLinearGradient(bx, by, bx, by + bh); bg.addColorStop(0, '#FFE7A0'); bg.addColorStop(0.5, '#E9B949'); bg.addColorStop(1, '#A97A22');
      x.fillStyle = bg; x.fill(bord); x.strokeStyle = '#5A3E0A'; x.lineWidth = 2.2; x.stroke(bord);
      V.tekst(x, 'Gouden Draak', K.breed / 2, by + bh / 2 + 1, { font: `900 ${Math.round(bh * 0.56)}px "Big Shoulders Display", Impact, sans-serif`, kleur: '#7E1621', rand: '#FFF0B0', randDik: 3 });
      return { atlas, reus, kast: Object.assign({}, kast) };
    }
    function neem(c) { atlas = c.atlas; reus = c.reus; }

    // ---------------------------------------------------------------- tekenen
    function geld(hh) { return Math.floor(api.basisInzet() * hh / 100); }
    function muntLabel(x, code, cx, cy, schaal) {
      const m = D.munten[code - MUNT];
      if (!m) return;
      const fs = Math.round(kast.cel * 0.19 * (schaal || 1));
      const l = api.label(api.bedrag(geld(m[0])), { font: `800 ${fs}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`, kleur: '#FFF6EA', hoog: Math.round(fs * 1.5) });
      const b = l.breed + 6, hh = l.hoog;
      const p = V.rechthoek(cx - b / 2, cy - hh / 2, b, hh, hh * 0.4);
      x.fillStyle = 'rgba(30,6,4,.88)'; x.fill(p);
      x.drawImage(l.doek, cx - l.breed / 2, cy - l.hoog / 2, l.breed, l.hoog);
      if (m[2]) {
        const j = api.label(JP[m[2]], { font: `800 ${Math.round(fs * 0.8)}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`, kleur: '#FFF0B0', hoog: Math.round(fs * 1.2) });
        x.drawImage(j.doek, cx - j.breed / 2, cy - kast.cel * 0.5 - j.hoog * 0.1, j.breed, j.hoog);
      }
    }
    function teken(x, b) {
      b.tekenBasis();
      if (!atlas) return;
      if (modus === 'munten' && munt) { tekenMunten(x); return; }
      B.teken(x, (code, snel, rol) => {
        if (rol.breed === 3) return snel ? (atlas[code] && atlas[code].veeg) : reus[code];
        const a = atlas[spriteIndex(code)];
        return a ? (snel ? a.veeg : a.scherp) : null;
      }, (cx, code, rx, y, rb, rol, c) => {
        if (code >= MUNT && rol.fase === 'rust') muntLabel(cx, code, rx + rb / 2, y + kast.cel * 0.78);
      });
      if (spanning && B.rollen[4] && B.rollen[4].fase !== 'rust') {
        x.save();
        x.lineWidth = Math.max(2.5, kast.cel * 0.05);
        x.strokeStyle = `rgba(246,210,122,${0.55 + 0.35 * Math.sin(api.klok() / 90)})`;
        x.strokeRect(B.x(4) + 1, kast.y0 + 1, kast.cel - 2, 3 * kast.cel - 2);
        x.restore();
      }
    }
    function tekenMunten(x) {
      const K = kast;
      for (let i = 0; i < 15; i++) {
        const k = Math.floor(i / 3), r = i % 3, cx = B.x(k), cy = K.y0 + r * K.cel;
        const code = munt.vak[i];
        if (!code) {
          // leeg vakje: donker, tijdens het schudden een gouden glans die rondgaat
          const a = munt.schud > 0 && munt.schud < 1 ? 0.08 + 0.12 * Math.abs(Math.sin(munt.schud * Math.PI * 3 + i)) : 0.06;
          x.fillStyle = `rgba(246,210,122,${a})`;
          x.beginPath(); x.arc(cx + K.cel / 2, cy + K.cel / 2, K.cel * 0.36, 0, 7); x.fill();
          continue;
        }
        const u = munt.nieuw.has(i) ? munt.nieuw.get(i) : 1;
        const s = u < 1 ? 0.3 + 0.7 * (1 - Math.pow(1 - u, 3)) + Math.sin(u * Math.PI) * 0.15 : 1;
        const d = atlas[spriteIndex(code)].scherp;
        x.save(); x.translate(cx + K.cel / 2, cy + K.cel / 2); x.scale(s, s);
        x.drawImage(d, -K.cel / 2, -K.cel / 2, K.cel, K.cel);
        x.restore();
        if (u >= 1) muntLabel(x, code, cx + K.cel / 2, cy + K.cel * 0.78);
      }
    }

    // ---------------------------------------------------------------- afspelen
    let spanning = false, gongs = 0;
    function lijnWinst(g, tab) {
      return api.lijnen(g, 3, L, { breek: c => c === GONG || c >= MUNT, wild: WILD, alleenWild: D.symbolen.length - 1, tabel: D.symbolen.map(s => s[tab]) });
    }
    function toonLijnen(g, tab, stijl) {
      const lw = lijnWinst(g, tab);
      if (!lw.length) { B.markeer = null; return lw; }
      const cellen = new Set();
      for (const l of lw) for (const c of l.cellen) cellen.add(c);
      B.markeer = { cellen, lijnen: lw, stijl };
      lw.sort((a, b) => b.h - a.h);
      api.lijnTekst(lw.map(l => `Lijn ${l.l + 1}: ${l.n}× ${NAAM[l.sym]} ${api.bedrag(geld(l.h))}`).join(' · '));
      return lw;
    }
    function standaardRollen(g) { B.maak(STANDAARD); B.zet(perRol(g)); modus = 'basis'; }
    function gratisRollen(g) { B.maak(GRATIS(kast.cel)); B.zet([g.slice(0, 3), [g[4]], g.slice(12, 15)]); modus = 'gratis'; }

    async function speel(r, F, o) {
      const z = r.zicht, s = z.stappen, T = api.tempo();
      const stijl = o.feest ? 'feest' : 'neutraal';
      let somH = 0;
      const toon = () => { const c = geld(Math.min(somH, z.h)); api.winst(c, { feest: o.feest }); o.toonWinst(c); };
      zaad = api.zaadVan(r.ronde_id);
      gongs = 0; spanning = false;
      B.bijLand = rol => {
        const codes = B.rollen[rol].codes || [];
        if (codes.includes(GONG)) { gongs++; api.klank('gong'); }
        if (codes.some(c => c >= MUNT)) api.klank('munt');
        if (rol === 2 && gongs >= 2) spanning = true;
        if (rol === 4) spanning = false;
      };
      await B.stop(F, perRol(s.basis.r), { klank: 'rolDr' });
      spanning = false; B.bijLand = null;
      if (s.basis.h > 0) {
        const lw = toonLijnen(s.basis.r, 'h', stijl);
        somH += s.basis.h; toon();
        api.info(lw.length === 1 ? `Lijn ${lw[0].l + 1} betaalt` : `${lw.length} lijnen betalen`);
        api.klank('tel');
        await F.wacht(1000 * T.f);
      }
      if (s.gratis) {
        const g = new Set(); s.basis.r.forEach((c, i) => { if (c === GONG) g.add(i); });
        B.markeer = { cellen: g, stijl: 'feest' };
        api.klank('gong');
        await api.banner({ kop: `${D.gratis.start} gratis spins`, sub: 'Met een reuzensymbool van 3 bij 3 in het midden.', soort: 'bonus', ms: 2000 * Math.max(0.6, T.f) }, F);
        B.markeer = null;
        gratisRollen(s.basis.r);
        let bonusH = 0, over = D.gratis.start;
        for (const st of s.gratis.stappen) {
          F.punt();
          over--;
          api.hud({ teller: `Gratis spin ${st.spin}`, extra: `nog ${over} · reuzensymbool`, totaal: geld(Math.min(bonusH, z.h)) });
          api.info(over > 0 ? `Nog ${over} ${over === 1 ? 'spin' : 'spins'}` : 'Laatste spin');
          api.lijnTekst('');
          B.markeer = null;
          B.begin(api.klok()); api.wek();
          await F.wacht(40);
          await B.stop(F, [st.r.slice(0, 3), [st.reus], st.r.slice(12, 15)], { klank: 'rolDr' });
          if (st.reus === WILD) api.info('Een reuzenparel: alles in het midden is wild');
          if (st.h > 0) {
            toonLijnen(st.r, 'hb', stijl);
            bonusH += st.h; somH += st.h; toon();
            api.hud({ totaal: geld(Math.min(bonusH, z.h)) });
            await F.wacht(800 * T.f);
          } else await F.wacht(300 * T.f);
          if (st.erbij) {
            over += D.gratis.erbij;
            api.klank('gong');
            await api.banner({ kop: `${D.gratis.erbij} spins erbij`, sub: 'Drie gongs op een rij.', soort: 'bonus', ms: 1400 * Math.max(0.6, T.f) }, F);
          }
        }
        if (s.munten) { standaardRollen(s.basis.r); B.markeer = null; }
      }
      if (s.munten) {
        const m = new Set(); s.basis.r.forEach((c, i) => { if (c >= MUNT) m.add(i); });
        B.markeer = { cellen: m, stijl: 'feest' };
        api.klank('munt');
        await api.banner({ kop: 'Muntenbonus', sub: 'Munten blijven liggen. Elke nieuwe munt geeft weer 3 spins.', soort: 'bonus', ms: 2000 * Math.max(0.6, T.f) }, F);
        B.markeer = null;
        modus = 'munten';
        munt = { vak: s.basis.r.map(c => (c >= MUNT ? c : 0)), nieuw: new Map(), schud: 0, over: D.munt.spins };
        const telVol = () => munt.vak.filter(Boolean).length;
        api.hud({ teller: 'Muntenbonus', extra: `${D.munt.spins} spins · ${telVol()} van 15 vol`, totaal: geld(munt.vak.reduce((t, c) => t + (c ? D.munten[c - MUNT][0] : 0), 0)) });
        api.wek();
        for (const st of s.munten.stappen) {
          F.punt();
          munt.nieuw.clear();
          api.info(`Nog ${munt.over} ${munt.over === 1 ? 'spin' : 'spins'}`);
          await F.tween(520 * T.f + 80, u => { munt.schud = u; });
          munt.schud = 0;
          for (const [i, code] of st.nieuw) { munt.vak[i] = code; munt.nieuw.set(i, 0); }
          if (st.nieuw.length) {
            api.klank('munt');
            await F.tween(300 * T.f + 60, u => { for (const [i] of st.nieuw) munt.nieuw.set(i, u); });
            api.info(`${st.nieuw.length} ${st.nieuw.length === 1 ? 'nieuwe munt' : 'nieuwe munten'}: weer ${D.munt.spins} spins`);
          } else api.info('Geen nieuwe munt');
          munt.nieuw.clear();
          munt.over = st.over;
          api.hud({ extra: `${st.over} ${st.over === 1 ? 'spin' : 'spins'} over · ${telVol()} van 15 vol`, totaal: geld(Math.min(s.munten.h, munt.vak.reduce((t, c) => t + (c ? D.munten[c - MUNT][0] : 0), 0))) });
          await F.wacht(260 * T.f);
        }
        const som = munt.vak.reduce((t, c) => t + (c ? D.munten[c - MUNT][0] : 0), 0);
        if (s.munten.mega) {
          api.klank('gong');
          await api.banner({ kop: 'Mega', bedrag: geld(D.mega * 100), sub: 'Alle 15 vakjes vol: 2.000 keer je inzet.', soort: 'mega', ms: 2400 }, F);
        } else {
          api.info(`De munten samen: ${api.bedrag(geld(Math.min(som, s.munten.h)))}`);
        }
        somH += s.munten.h; toon();
        api.hud({ totaal: geld(s.munten.h) });
        await F.wacht(600 * T.f);
      }
    }

    function rust(r) {
      const s = r.zicht && r.zicht.stappen;
      if (!s) return;
      spanning = false;
      if (s.munten) {
        if (modus !== 'munten' || !munt) {
          modus = 'munten';
          const vak = s.basis.r.map(c => (c >= MUNT ? c : 0));
          for (const st of s.munten.stappen) for (const [i, c] of st.nieuw) vak[i] = c;
          munt = { vak, nieuw: new Map(), schud: 0, over: 0 };
        }
        munt.nieuw.clear(); munt.schud = 0;
        return;
      }
      if (s.gratis && s.gratis.stappen.length) {
        const st = s.gratis.stappen[s.gratis.stappen.length - 1];
        if (modus !== 'gratis') gratisRollen(st.r);
        else B.zet([st.r.slice(0, 3), [st.reus], st.r.slice(12, 15)]);
        return;
      }
      if (modus !== 'basis') standaardRollen(s.basis.r); else B.zet(perRol(s.basis.r));
      if (s.basis.h > 0) toonLijnen(s.basis.r, 'h', r.uit > r.inzet ? 'feest' : 'neutraal'); else B.markeer = null;
    }

    let voor = null;
    return {
      kast: kastMaat, bak, neem, teken,
      begin(k) {
        if (modus !== 'basis') {
          // na een bonus: terug naar vijf rollen met wat er stond
          const g = modus === 'munten' && munt ? munt.vak.map((c, i) => c || [3, 1, 5][i % 3]) : null;
          B.maak(STANDAARD);
          B.zet(g ? perRol(g) : [[2, 4, 0], [5, 8, 3], [1, 6, 4], [3, 0, 2], [4, 2, 7]]);
          modus = 'basis'; munt = null;
        }
        voor = B.rollen.map(r => r.codes);
        B.markeer = null; spanning = false;
        zaad = api.zaadVan(String(k));
        B.begin(k);
      },
      speel, rust,
      terug() { B.slam(); if (voor) B.zet(voor); },
      versnel() { if (B.rollen.some(r => r.fase !== 'rust' && r.pT != null)) B.slam(); },
      update(k) {
        const voorFase = B.rollen.map(r => r.fase);
        const b = B.update(k);
        B.rollen.forEach((r, i) => { if (voorFase[i] !== 'rust' && r.fase === 'rust' && B.bijLand) B.bijLand(i); });
        return b;
      },
      deeltje(x, i, m) { x.save(); x.scale(m / 100, m / 100); TEKEN[i % 2 ? 5 : 10](x); x.restore(); },
      tabel(inzet) {
        const e = c => api.bedrag(Math.floor(inzet * c / 100));
        const rij = i => h`<tr><th scope="row"><span class="sl-tabel__sym"><img src="${plaatje(i)}" alt="" width="36" height="36">${NAAM[i]}</span></th>${D.symbolen[i].h.map(v => h`<td class="r">${e(v)}</td>`)}</tr>`;
        return h`<div class="tabel-wrap"><table class="tabel sl-tabel"><thead><tr><th scope="col">Bij ${api.bedrag(inzet)} inzet</th><th scope="col" class="r">3</th><th scope="col" class="r">4</th><th scope="col" class="r">5</th></tr></thead>
          <tbody>${[7, 6, 5, 4, 3, 2, 0, 1].map(rij)}</tbody></table></div>
          <p class="sl-tabel__regel"><img src="${plaatje(WILD)}" alt="" width="36" height="36"><span><b>Parel.</b> Op rol 2, 3 en 4. Vervangt elk symbool; alleen parels op een lijn betalen als de draak.</span></p>
          <p class="sl-tabel__regel"><img src="${plaatje(GONG)}" alt="" width="36" height="36"><span><b>Gong.</b> Op rol 1, 3 en 5. Drie gongs geven 10 gratis spins met een reuzensymbool van 3 bij 3 op rol 2 tot en met 4. Een reuzengong met een gong op rol 1 en 5 geeft 3 spins erbij. In de gratis spins betalen lijnen een derde.</span></p>
          <p class="sl-tabel__regel"><img src="${plaatje(10)}" alt="" width="36" height="36"><span><b>Munten.</b> Elke munt draagt een bedrag van 1 tot 50 keer je inzet, of een jackpot: Mini ${e(1000)}, Minor ${e(2500)}, Major ${e(10000)}. Zes munten of meer starten de muntenbonus: munten blijven liggen, je hebt 3 spins en elke nieuwe munt zet dat terug op 3. Alle 15 vakjes vol is de Mega: ${e(200000)}.</span></p>
          <p>Winst telt van links naar rechts op 20 vaste lijnen, vanaf 3 gelijke. Kopen: gratis spins voor 53 keer je inzet (95,70% terug) of de muntenbonus voor 40 keer (95,85%). Grootste winst: 2.000 keer je inzet per ronde.</p>
          <p><b>Hoogste winst per draai € 25 mln</b>, ook als 2.000 keer je inzet meer zou zijn.</p>`;
      },
      _: { B: () => B, modus: () => modus, munt: () => munt, beeld: () => (modus === 'munten' && munt ? munt.vak.slice() : modus === 'gratis' ? B.rollen[0].codes.concat(new Array(9).fill(B.rollen[1].codes[0]), B.rollen[2].codes) : B.rollen.flatMap(r => r.codes)) }
    };
  }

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

  Object.assign(S.RECEPT, {
    gong(c, t) { for (const [f, s, d] of [[196, 0.12, 1.6], [287, 0.07, 1.2], [431, 0.05, 0.9], [612, 0.03, 0.6]]) S.bouw.toon(c, t, f, d, { vorm: 'sine', sterkte: s, aan: 0.01 }); S.bouw.ruis(c, t, 0.15, { freq: 900, q: 1, sterkte: 0.08 }); },
    munt(c, t) { S.bouw.toon(c, t, 2637, 0.14, { vorm: 'sine', sterkte: 0.07 }); S.bouw.toon(c, t + 0.045, 3520, 0.2, { vorm: 'sine', sterkte: 0.06 }); },
    rolDr(c, t, o) { const n = (o && o.n) || 0; S.bouw.ruis(c, t, 0.06, { freq: 1100 + n * 120, q: 5, sterkte: 0.2 }); S.bouw.toon(c, t, 330 + n * 20, 0.07, { vorm: 'triangle', sterkte: 0.1 }); }
  });

  C.spel('draak', {
    maak: schil => S.maak(schil, {
      id: 'draak', klasse: 'dr', naam: 'Gouden Draak', scene,
      koop: [
        { keuze: 'fs', prijs: C.data.v1.draak.koop.fs, titel: 'Gratis spins kopen', tekst: 'Meteen 10 gratis spins met het reuzensymbool van 3 bij 3.' },
        { keuze: 'munten', prijs: C.data.v1.draak.koop.munten, titel: 'Muntenbonus kopen', tekst: 'Meteen de muntenbonus, met minstens zes munten om mee te beginnen.' }
      ],
      maak: maakSpel
    })
  });
})(globalThis);
