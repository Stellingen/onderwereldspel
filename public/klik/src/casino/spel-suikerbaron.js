/* casino/spel-suikerbaron.js (M4-S Suikerbaron, ontwerp 07 v2 §2.1): 6 × 5 snoepjes in een snoepfabriek.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * De server trekt alles (gedeeld/casino/suikerbaron/v1.js); hier staat alleen hoe het eruitziet. 8 of meer dezelfde
 * snoepjes waar dan ook betalen. Winnende snoepjes knallen weg, de rest valt, nieuwe vallen erin (tumbles), zolang er
 * winst valt. 4 of meer lolly's na de laatste tumble = 10 gratis spins; lolly's betalen zelf 3×, 5× of 100×. In de
 * gratis spins vallen kauwgomballen met een vermenigvuldiger; heeft een spin winst, dan gaat die keer de som van alle
 * ballen. 3 lolly's in een gratis spin = 5 spins erbij. Bonus kopen: 103× de inzet.
 * Vakcodes: 0-8 snoepje, 9 lolly, 10 + i kauwgombal met waarde bal.waarden[i]. Vak i = kolom × 5 + rij.
 *
 * Geen spanningsrand bij bijna-raak (bewuste keuze, eindronde M4-08): bij de rollenslots (Gouden Draak) licht de laatste rol
 * op als er al twee bonussymbolen staan, zonder extra wachttijd. Hier vallen alle zes kolommen vrijwel tegelijk en tellen
 * lolly's overal, ook pas na de laatste tumble; een rand zou pas verschijnen als de uitslag al in beeld is en dan alleen
 * "bijna" zeggen. Dat is opjagen (07 §7: geen "Bijna!"), dus laten we hem weg.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const S = C.slot;
  const { h } = OW;
  const V = S.verf, P = V.P;
  const LOL = 9, BAL = 10;
  const GOUD = ['#FFF0B0', '#F2C14E', '#A97A22', '#5A3E0A'];

  // ---------------------------------------------------------------- snoepjes (100 × 100)
  const TEKEN = [
    function drop(x) {
      const r = P('M50 10 L90 50 L50 90 L10 50 Z');
      V.slag(x, r, 4, 5, 0.34);
      V.glans(x, r, ['#5A5560', '#26222B', '#0B090D', '#000000'], { lijn: 2.4 });
      const b = P('M50 24 L76 50 L50 76 L24 50 Z');
      x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2.4; x.stroke(b);
      x.fillStyle = 'rgba(255,255,255,.75)';
      for (const [cx, cy] of [[44, 34], [58, 42], [40, 56], [56, 62], [66, 52], [48, 48]]) { x.beginPath(); x.arc(cx, cy, 1.5, 0, 7); x.fill(); }
      V.glim(x, 34, 36, 9, 3.5, -0.8, 0.55);
    },
    function zuurtje(x) {
      const r = V.rond(x, 50, 52, 34);
      V.slag(x, r, 4, 5, 0.3);
      const g = x.createRadialGradient(40, 40, 4, 50, 52, 36); g.addColorStop(0, '#D8FFB0'); g.addColorStop(0.55, '#6CD44A'); g.addColorStop(1, '#2A7A1E');
      x.fillStyle = g; x.fill(r);
      x.save(); x.clip(r);
      x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 5; x.lineCap = 'round';
      for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(50, 52, 12 + i * 9, i * 1.3, i * 1.3 + 2.2); x.stroke(); }
      x.restore();
      x.lineWidth = 2.4; x.strokeStyle = '#1E5A14'; x.stroke(r);
      V.glim(x, 38, 38, 10, 5, -0.7, 0.75);
    },
    function spek(x) {
      const r = V.rechthoek(26, 14, 48, 74, 22);
      V.slag(x, r, 4, 5, 0.3);
      x.save(); x.clip(r);
      for (let i = -6; i < 10; i++) { x.fillStyle = i % 2 ? '#FFFFFF' : '#FF8FC0'; x.beginPath(); x.moveTo(0, i * 12); x.lineTo(100, i * 12 - 30); x.lineTo(100, i * 12 - 18); x.lineTo(0, i * 12 + 12); x.fill(); }
      const g = x.createLinearGradient(26, 0, 74, 0); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(120,20,70,.35)');
      x.fillStyle = g; x.fillRect(0, 0, 100, 100);
      x.restore();
      x.lineWidth = 2.4; x.strokeStyle = '#9C2E66'; x.stroke(r);
      V.glim(x, 36, 30, 4, 10, 0, 0.6);
    },
    function gombeer(x) {
      const r = P('M50 20 a10 10 0 0 1 10 10 q0 4 -2 6 q14 4 14 18 q8 -2 10 6 q2 8 -8 8 q-2 0 -4 -1 q2 6 2 12 q8 0 8 8 q0 6 -8 6 h-12 q-4 -6 -10 -6 q-6 0 -10 6 h-12 q-8 0 -8 -6 q0 -8 8 -8 q0 -6 2 -12 q-2 1 -4 1 q-10 0 -8 -8 q2 -8 10 -6 q0 -14 14 -18 q-2 -2 -2 -6 a10 10 0 0 1 10 -10 Z');
      V.slag(x, r, 4, 5, 0.3);
      const g = x.createLinearGradient(30, 20, 70, 90); g.addColorStop(0, '#FFC15C'); g.addColorStop(0.5, '#FF6A2A'); g.addColorStop(1, '#B3260E');
      x.fillStyle = g; x.fill(r);
      x.lineWidth = 2.4; x.strokeStyle = '#7A1A08'; x.stroke(r);
      x.fillStyle = '#FF8A3A'; x.beginPath(); x.arc(38, 24, 5, 0, 7); x.arc(62, 24, 5, 0, 7); x.fill();
      x.fillStyle = '#5A1406'; x.beginPath(); x.arc(45, 30, 2, 0, 7); x.arc(55, 30, 2, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.3)'; x.beginPath(); x.ellipse(50, 58, 11, 14, 0, 0, 7); x.fill();
      V.glim(x, 40, 22, 5, 3, -0.6, 0.8);
      V.glim(x, 38, 50, 4, 9, 0.3, 0.45);
    },
    function zuurstok(x) {
      const p = P('M62 90 V34 A16 16 0 0 0 30 34 V40');
      x.save(); x.translate(4, 5); x.lineCap = 'round'; x.lineWidth = 17; x.strokeStyle = 'rgba(0,0,0,.3)'; x.stroke(p); x.restore();
      x.lineCap = 'round';
      x.lineWidth = 17; x.strokeStyle = '#7E1621'; x.stroke(p);
      x.lineWidth = 13; x.strokeStyle = '#FFFFFF'; x.stroke(p);
      x.setLineDash([8, 8]); x.lineWidth = 13; x.strokeStyle = '#E0303C'; x.stroke(p); x.setLineDash([]);
      x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(57, 86); x.lineTo(57, 36); x.stroke();
    },
    function bonbon(x) {
      const l = P('M28 50 L8 34 L12 50 L8 66 Z'), r = P('M72 50 L92 34 L88 50 L92 66 Z');
      for (const p of [l, r]) { V.glans(x, p, ['#E0C0FF', '#9B5CE0', '#5A2A9C', '#2E1158'], { lijn: 2 }); }
      const b = V.rond(x, 50, 50, 24);
      V.slag(x, b, 4, 5, 0.3);
      V.glans(x, b, ['#E0C0FF', '#9B5CE0', '#5A2A9C', '#2E1158']);
      x.strokeStyle = '#F2C14E'; x.lineWidth = 3; x.beginPath(); x.arc(50, 50, 24, -0.9, 0.9); x.stroke(); x.beginPath(); x.arc(50, 50, 24, Math.PI - 0.9, Math.PI + 0.9); x.stroke();
      x.fillStyle = '#F2C14E';
      for (const [cx, cy] of [[44, 42], [56, 46], [48, 58], [60, 58]]) { x.beginPath(); x.arc(cx, cy, 2.2, 0, 7); x.fill(); }
      V.glim(x, 42, 38, 8, 4, -0.6, 0.65);
    },
    function donut(x) {
      const ring = new Path2D(); ring.arc(50, 52, 36, 0, Math.PI * 2); ring.arc(50, 52, 12, 0, Math.PI * 2, true);
      V.slag(x, ring, 4, 5, 0.3);
      V.glans(x, ring, ['#F6D29A', '#D99A4E', '#8E5420', '#5A3210'], { regel: 'evenodd' });
      const glazuur = new Path2D();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = 31 + (i % 2 ? 3 : -1); glazuur.lineTo(50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr); }
      glazuur.closePath(); glazuur.arc(50, 50, 15, 0, Math.PI * 2, true);
      x.fillStyle = '#FF7FB8'; x.fill(glazuur, 'evenodd');
      x.save(); x.clip(glazuur, 'evenodd');
      x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(0, 0, 50, 45);
      const kl = ['#FFFFFF', '#7FD0FF', '#F6D27A', '#9CF08A', '#C9A6FF'];
      for (let i = 0; i < 18; i++) { const a = i * 2.4, rr = 18 + (i * 7) % 13; x.save(); x.translate(50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr); x.rotate(a * 1.7); x.fillStyle = kl[i % 5]; x.fillRect(-3, -1.2, 6, 2.4); x.restore(); }
      x.restore();
      x.lineWidth = 2; x.strokeStyle = '#B0306E'; x.stroke(glazuur);
      V.glim(x, 34, 32, 9, 4, -0.7, 0.55);
    },
    function wafel(x) {
      const r = V.rond(x, 50, 50, 38);
      V.slag(x, r, 4, 5, 0.3);
      V.glans(x, r, ['#F8D28A', '#D9973E', '#8A5418', '#5A3410']);
      x.save(); x.clip(V.rond(x, 50, 50, 32));
      x.strokeStyle = 'rgba(110,60,16,.7)'; x.lineWidth = 2.2;
      for (let i = -60; i < 160; i += 9) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 100, 100); x.stroke(); x.beginPath(); x.moveTo(i + 100, 0); x.lineTo(i, 100); x.stroke(); }
      x.restore();
      x.strokeStyle = '#A85A10'; x.lineWidth = 5; x.beginPath(); x.arc(50, 50, 34, 0, 7); x.stroke();
      x.strokeStyle = '#FFB64A'; x.lineWidth = 2; x.beginPath(); x.arc(50, 50, 34, 3.6, 5.2); x.stroke();
      V.glim(x, 34, 32, 9, 4, -0.7, 0.4);
    },
    function pot(x) {
      const glas = P('M24 34 Q20 36 20 48 V80 Q20 92 34 92 H66 Q80 92 80 80 V48 Q80 36 76 34 Z');
      V.slag(x, glas, 4, 5, 0.3);
      x.fillStyle = 'rgba(230,220,255,.22)'; x.fill(glas);
      const kl = [['#FF7FB8', '#B0306E'], ['#7FD0FF', '#2C6FA0'], ['#9CF08A', '#3E9C3A'], ['#F6D27A', '#A97A22'], ['#C9A6FF', '#6C3FB0'], ['#FF8A6B', '#B3260E']];
      const pos = [[32, 82], [48, 84], [64, 82], [40, 70], [56, 70], [70, 68], [30, 60], [46, 56], [62, 56], [38, 46], [56, 44]];
      x.save(); x.clip(glas);
      pos.forEach((p, i) => { const k = kl[i % kl.length]; x.fillStyle = k[1]; x.beginPath(); x.arc(p[0], p[1], 8, 0, 7); x.fill(); x.fillStyle = k[0]; x.beginPath(); x.arc(p[0] - 1, p[1] - 1, 6.6, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(p[0] - 3, p[1] - 3, 1.8, 0, 7); x.fill(); });
      x.restore();
      x.lineWidth = 2.6; x.strokeStyle = '#E8E0F8'; x.stroke(glas);
      x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.moveTo(28, 50); x.lineTo(28, 80); x.stroke();
      const deksel = V.rechthoek(18, 22, 64, 14, 5);
      V.glans(x, deksel, GOUD, { lijn: 2 });
      const knop = V.rechthoek(40, 12, 20, 10, 4);
      V.glans(x, knop, GOUD, { lijn: 2 });
      x.fillStyle = '#7E1621'; x.fillRect(19, 30, 62, 4);
    },
    function lolly(x) {
      x.lineCap = 'round';
      x.lineWidth = 8; x.strokeStyle = '#B9AFA0'; x.beginPath(); x.moveTo(56, 56); x.lineTo(74, 96); x.stroke();
      x.lineWidth = 5; x.strokeStyle = '#FFFFFF'; x.beginPath(); x.moveTo(56, 56); x.lineTo(74, 96); x.stroke();
      const r = V.rond(x, 46, 42, 34);
      V.slag(x, r, 4, 5, 0.3);
      const kl = ['#FF5E7E', '#FFB13B', '#FFE34A', '#5FD97A', '#4AB8FF', '#A57BFF'];
      x.save(); x.clip(r);
      for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(46, 42); x.arc(46, 42, 40, i * Math.PI / 6, (i + 1) * Math.PI / 6); x.closePath(); x.fillStyle = kl[i % 6]; x.fill(); }
      x.strokeStyle = '#FFFFFF'; x.lineWidth = 4.5;
      x.beginPath(); for (let t = 0; t < 22; t += 0.25) { const rr = t * 1.45; x.lineTo(46 + Math.cos(t) * rr, 42 + Math.sin(t) * rr); } x.stroke();
      const g = x.createLinearGradient(14, 10, 80, 76); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)');
      x.fillStyle = g; x.fillRect(0, 0, 100, 100);
      x.restore();
      x.lineWidth = 2.6; x.strokeStyle = '#7A2A5A'; x.stroke(r);
      V.glim(x, 32, 26, 10, 5, -0.7, 0.7);
      // sterretje
      x.fillStyle = '#FFFFFF';
      const st = (cx, cy, s) => { x.beginPath(); x.moveTo(cx, cy - s); x.quadraticCurveTo(cx, cy, cx + s, cy); x.quadraticCurveTo(cx, cy, cx, cy + s); x.quadraticCurveTo(cx, cy, cx - s, cy); x.quadraticCurveTo(cx, cy, cx, cy - s); x.fill(); };
      st(82, 14, 7); st(14, 76, 5);
    }
  ];
  const NAAM = ['Drop', 'Zuurtje', 'Spekje', 'Gombeer', 'Zuurstok', 'Bonbon', 'Donut', 'Stroopwafel', 'Snoeppot', 'Lolly'];
  const BALKLEUR = v => (v >= 100 ? ['#FFE7A0', '#F2C14E', '#A97A22', '#5A3E0A'] : v >= 20 ? ['#FFB0C8', '#E2306A', '#8A1240', '#4A0820'] : v >= 8 ? ['#D8C0FF', '#8E5CE0', '#4E2A9C', '#2A1158'] : v >= 4 ? ['#B5ECFF', '#3CA0E6', '#1A5A90', '#0E3050'] : ['#C8FFB0', '#4CC04A', '#1E7A1E', '#0E400E']);
  function bal(v) {
    return function (x) {
      const r = V.rond(x, 50, 50, 40);
      V.slag(x, r, 4, 5, 0.32);
      V.glans(x, r, BALKLEUR(v), { lijn: 3 });
      const wit = V.rond(x, 50, 52, 24);
      x.fillStyle = '#FFF8F0'; x.fill(wit); x.lineWidth = 2; x.strokeStyle = 'rgba(0,0,0,.25)'; x.stroke(wit);
      V.tekst(x, '×' + v, 50, 53, { font: `900 ${String(v).length >= 4 ? 15 : String(v).length === 3 ? 19 : 24}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`, kleur: '#2A1020' });
      V.glim(x, 34, 30, 11, 6, -0.7, 0.75);
    };
  }

  // ---------------------------------------------------------------- de snoepfabriek (1600 × 1000)
  function scene() {
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">'
      + '<defs><linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A0E30"/><stop offset=".6" stop-color="#5A1E58"/><stop offset="1" stop-color="#3A1038"/></linearGradient>'
      + '<radialGradient id="g"><stop offset="0" stop-color="#FFD58A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD58A" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8A4A1E"/><stop offset=".4" stop-color="#E8A060"/><stop offset="1" stop-color="#6A3410"/></linearGradient></defs>'
      + '<rect width="1600" height="1000" fill="url(#l)"/>';
    // behang met strepen
    for (let i = 0; i < 40; i++) s += `<rect x="${i * 40}" y="0" width="18" height="760" fill="#FF8FC0" opacity=".07"/>`;
    // koperen buizen
    s += '<g fill="none" stroke-linecap="round"><path d="M-20 150 H420 Q460 150 460 190 V420" stroke="#4A2410" stroke-width="44"/><path d="M-20 150 H420 Q460 150 460 190 V420" stroke="url(#k)" stroke-width="34"/>'
      + '<path d="M1620 210 H1180 Q1140 210 1140 250 V440" stroke="#4A2410" stroke-width="44"/><path d="M1620 210 H1180 Q1140 210 1140 250 V440" stroke="url(#k)" stroke-width="34"/></g>'
      + '<g fill="#F2C14E"><rect x="420" y="124" width="14" height="52" rx="4"/><rect x="1166" y="184" width="14" height="52" rx="4"/><circle cx="460" cy="430" r="26"/><circle cx="1140" cy="450" r="26"/></g>';
    // lampen boven het midden
    for (const lx of [560, 800, 1040]) s += `<path d="M${lx} 0 V70" stroke="#1A0A18" stroke-width="4"/><circle cx="${lx}" cy="120" r="150" fill="url(#g)"/><path d="M${lx - 40} 110 Q${lx} 60 ${lx + 40} 110Z" fill="#2A1020"/><circle cx="${lx}" cy="112" r="12" fill="#FFE7A0"/>`;
    // slinger met vlaggetjes en een plank met snoeppotten boven het midden
    s += '<path d="M380 40 Q800 140 1220 40" stroke="#F4EFE3" stroke-width="3" fill="none"/>';
    const vk = ['#FF5E7E', '#FFE34A', '#4AB8FF', '#5FD97A', '#A57BFF'];
    for (let i = 0; i < 17; i++) { const t = (i + 0.5) / 17, x = 380 + 840 * t, y = 40 + 4 * 100 * t * (1 - t); s += `<path d="M${x - 16} ${y} L${x + 16} ${y} L${x} ${y + 34} Z" fill="${vk[i % 5]}"/>`; }
    s += '<rect x="520" y="280" width="560" height="16" rx="4" fill="#8A4A1E"/><rect x="520" y="292" width="560" height="6" fill="#4A2410"/>';
    for (let i = 0; i < 6; i++) {
      const x = 560 + i * 96, hgt = 60 + (i % 3) * 14;
      s += `<rect x="${x}" y="${280 - hgt}" width="64" height="${hgt}" rx="12" fill="#F4EFE3" opacity=".22"/><rect x="${x - 4}" y="${270 - hgt}" width="72" height="14" rx="5" fill="#F2C14E"/>`;
      for (let j = 0; j < 4; j++) s += `<circle cx="${x + 16 + (j % 2) * 30}" cy="${270 - 12 - Math.floor(j / 2) * 22}" r="11" fill="${vk[(i + j) % 5]}"/>`;
    }
    // grote lolly's en kauwgomballenautomaten aan de kanten
    const lol = (x, y, r, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-8" y="0" width="16" height="${r * 3.2}" rx="8" fill="#F4EFE3"/><circle cx="0" cy="0" r="${r}" fill="#FF5E7E"/><circle cx="0" cy="0" r="${r * 0.72}" fill="#FFE34A"/><circle cx="0" cy="0" r="${r * 0.45}" fill="#4AB8FF"/><circle cx="0" cy="0" r="${r * 0.2}" fill="#FFFFFF"/></g>`;
    s += lol(110, 430, 90, -12) + lol(1490, 400, 100, 10) + lol(300, 560, 54, 8) + lol(1320, 600, 60, -8);
    const automaat = x => `<g transform="translate(${x} 560)"><rect x="-70" y="120" width="140" height="150" rx="14" fill="#C8262E"/><rect x="-24" y="170" width="48" height="40" rx="8" fill="#5A0E14"/><circle cx="0" cy="40" r="96" fill="#F4EFE3" opacity=".18"/><circle cx="0" cy="40" r="96" fill="none" stroke="#FFFFFF" stroke-width="6" opacity=".5"/>`
      + [[-40, 60, '#FF7FB8'], [0, 80, '#7FD0FF'], [40, 60, '#9CF08A'], [-20, 30, '#F6D27A'], [24, 20, '#C9A6FF'], [-50, 20, '#FF8A6B'], [50, 18, '#FFFFFF']].map(([a, b, c]) => `<circle cx="${a}" cy="${b}" r="20" fill="${c}"/>`).join('')
      + '<rect x="-60" y="-70" width="120" height="20" rx="8" fill="#C8262E"/></g>';
    s += automaat(560) + automaat(1060);
    // lopende band met snoep
    // vloer met tegels, lopende band onderin met snoep
    s += '<rect x="0" y="760" width="1600" height="240" fill="#3A1238"/>';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 20; c++) if ((r + c) % 2) s += `<rect x="${c * 80}" y="${760 + r * 40}" width="80" height="40" fill="#4E1A4A"/>`;
    s += '<rect x="0" y="900" width="1600" height="56" fill="#2A1A24"/><rect x="0" y="896" width="1600" height="10" fill="#8A7A90"/><rect x="0" y="952" width="1600" height="60" fill="#1A0A16"/>';
    for (let i = 0; i < 32; i++) s += `<circle cx="${25 + i * 50}" cy="928" r="15" fill="#3A2434"/>`;
    const kl = ['#FF7FB8', '#7FD0FF', '#9CF08A', '#F6D27A', '#C9A6FF', '#FF8A6B'];
    for (let i = 0; i < 26; i++) s += `<circle cx="${30 + i * 62}" cy="${876 - (i % 3) * 6}" r="${14 + (i % 3) * 3}" fill="${kl[i % 6]}"/><circle cx="${25 + i * 62}" cy="${870 - (i % 3) * 6}" r="4" fill="#FFFFFF" opacity=".7"/>`;
    s += '</svg>';
    return s;
  }

  // ---------------------------------------------------------------- het spel
  function maakSpel(api) {
    const D = api.D;
    const N = 30, R = 5, K6 = 6;
    let kast = null, atlas = null, ballen = null;
    // per vak: {code, dy (in cellen, negatief = hoger), s (schaal), a (dekking)}
    let vakken = [];
    let markeer = null;            // {cellen:Set, stijl}
    let uitval = null;             // {t0}: het oude rooster valt eruit
    let zaad = api.zaadVan('suikerbaron');
    const gewoon = [0, 1, 2, 3, 4, 5, 6, 7, 8], gew = D.symbolen.map(s => s.w);
    function vulRooster(seed) { const g = []; for (let i = 0; i < N; i++) g.push(api.kiesGewicht(api.hash3(seed, i, 3), gewoon, gew)); return g; }
    function zet(g) { vakken = g.map(code => ({ code, dy: 0, s: 1, a: 1 })); }
    zet(vulRooster(api.zaadVan('begin')));

    function kastMaat(W, H) {
      const cel = Math.max(40, Math.min(104, Math.floor(Math.min(W / 6.5, H / 6.1))));
      const rand = Math.round(cel * 0.25), bord = Math.round(cel * 0.62);
      kast = { cel, rand, bord, breed: 6 * cel + 2 * rand, hoog: bord + 5 * cel + 2 * rand, x0: rand, y0: bord + rand };
      return { breed: kast.breed, hoog: kast.hoog };
    }

    function bak(b) {
      const cel = kast.cel;
      atlas = TEKEN.map(t => S.sprite(b, cel, t, 0.9));
      ballen = D.bal.waarden.map(v => S.sprite(b, cel, bal(v[0]), 0.88));
      const x = b.basis.getContext('2d');
      x.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
      const K = kast;
      x.fillStyle = '#2A0E30'; x.fillRect(0, 0, K.breed, K.hoog);
      // roze gelakte kast met een rand van zuurstokstrepen
      const lak = x.createLinearGradient(0, 0, K.breed, K.hoog);
      lak.addColorStop(0, '#F06AAE'); lak.addColorStop(0.5, '#B8327A'); lak.addColorStop(1, '#6A1446');
      const kader = V.rechthoek(1, K.bord * 0.45, K.breed - 2, K.hoog - K.bord * 0.45 - 1, K.cel * 0.24);
      x.fillStyle = lak; x.fill(kader);
      x.strokeStyle = '#3A0A26'; x.lineWidth = 2; x.stroke(kader);
      const rand = V.rechthoek(K.rand * 0.35, K.y0 - K.rand * 0.65, K.breed - K.rand * 0.7, 5 * K.cel + K.rand * 1.3, K.cel * 0.16);
      x.save(); x.lineWidth = Math.max(4, K.rand * 0.4); x.strokeStyle = '#FFFFFF'; x.stroke(rand);
      x.setLineDash([K.rand * 0.5, K.rand * 0.5]); x.strokeStyle = '#E0303C'; x.stroke(rand); x.restore();
      // venster: pastel met een zacht ruitje
      const g = x.createLinearGradient(0, K.y0, 0, K.y0 + 5 * K.cel);
      g.addColorStop(0, '#FBE8F6'); g.addColorStop(1, '#E6CCF0');
      x.fillStyle = g; x.fillRect(K.x0, K.y0, 6 * K.cel, 5 * K.cel);
      for (let c = 0; c < 6; c++) for (let r = 0; r < 5; r++) if ((c + r) % 2) { x.fillStyle = 'rgba(200,140,210,.18)'; x.fillRect(K.x0 + c * K.cel, K.y0 + r * K.cel, K.cel, K.cel); }
      x.fillStyle = 'rgba(90,20,70,.25)'; x.fillRect(K.x0, K.y0, 6 * K.cel, 5);
      // bouten
      for (const [px, py] of [[K.rand * 0.5, K.y0 + K.cel], [K.breed - K.rand * 0.5, K.y0 + K.cel], [K.rand * 0.5, K.hoog - K.cel], [K.breed - K.rand * 0.5, K.hoog - K.cel]]) {
        const p = V.rond(x, px, py, Math.max(2.5, K.cel * 0.06)); V.glans(x, p, GOUD, { lijn: 1, x0: px - 5, y0: py - 5, x1: px + 5, y1: py + 5 });
      }
      // naambord met hoge hoed
      const bb = K.breed * 0.64, bh = K.bord * 0.82, bx = (K.breed - bb) / 2, by = K.bord * 0.06;
      const bord = V.rechthoek(bx, by, bb, bh, bh * 0.45);
      x.save(); x.translate(3, 4); x.fillStyle = 'rgba(0,0,0,.35)'; x.fill(bord); x.restore();
      const bg = x.createLinearGradient(bx, by, bx, by + bh); bg.addColorStop(0, '#FFF8EE'); bg.addColorStop(1, '#F2D8C8');
      x.fillStyle = bg; x.fill(bord); x.strokeStyle = '#B8327A'; x.lineWidth = 2.5; x.stroke(bord);
      V.tekst(x, 'Suikerbaron', K.breed / 2 + bh * 0.25, by + bh / 2 + 1, { font: `900 ${Math.round(bh * 0.56)}px "Big Shoulders Display", Impact, sans-serif`, kleur: '#B8327A', rand: '#FFFFFF', randDik: 3 });
      x.save(); x.translate(bx + bh * 0.62, by + bh * 0.52); x.scale(bh / 50, bh / 50);
      x.fillStyle = '#1A0A16'; x.fillRect(-9, -14, 18, 18); x.fillRect(-14, 3, 28, 4); x.fillStyle = '#C8262E'; x.fillRect(-9, -2, 18, 4);
      x.restore();
      return { atlas, ballen, kast: Object.assign({}, kast) };
    }
    function neem(c) { atlas = c.atlas; ballen = c.ballen; }

    function sprite(code) { return code >= BAL ? ballen && ballen[code - BAL] : atlas && atlas[code]; }
    function teken(x, b) {
      b.tekenBasis();
      if (!atlas) return;
      const K = kast;
      x.save();
      x.beginPath(); x.rect(K.x0, K.y0, 6 * K.cel, 5 * K.cel); x.clip();
      const t = uitval ? (api.klok() - uitval.t0) / 1000 : 0;
      if (markeer && markeer.cellen.size) {
        // gloed achter de winnende snoepjes
        x.fillStyle = markeer.stijl === 'feest' ? 'rgba(255,214,120,.75)' : 'rgba(255,255,255,.5)';
        for (const i of markeer.cellen) { const c = Math.floor(i / R), r = i % R; x.beginPath(); x.arc(K.x0 + c * K.cel + K.cel / 2, K.y0 + (r + vakken[i].dy) * K.cel + K.cel / 2, K.cel * 0.48, 0, 7); x.fill(); }
      }
      for (let i = 0; i < N; i++) {
        const v = vakken[i];
        if (!v || v.code == null || v.a <= 0) continue;
        const c = Math.floor(i / R), r = i % R;
        let dy = v.dy;
        if (uitval) { const tt = Math.max(0, t - c * 0.035 - (R - 1 - r) * 0.012); dy += 60 * tt * tt; }
        const px = K.x0 + c * K.cel, py = K.y0 + (r + dy) * K.cel;
        if (py > K.y0 + 5 * K.cel || py < K.y0 - K.cel) continue;
        const d = sprite(v.code);
        if (!d) continue;
        if (markeer && markeer.dim && !markeer.cellen.has(i)) x.globalAlpha = 0.45 * v.a; else x.globalAlpha = v.a;
        if (v.s !== 1) { x.save(); x.translate(px + K.cel / 2, py + K.cel / 2); x.scale(v.s, v.s); x.drawImage(d, -K.cel / 2, -K.cel / 2, K.cel, K.cel); x.restore(); }
        else x.drawImage(d, px, py, K.cel, K.cel);
      }
      x.globalAlpha = 1;
      x.restore();
    }

    // ---------------------------------------------------------------- afspelen
    function geld(hh) { return Math.floor(api.basisInzet() * hh / 100); }
    function band(n) { return n >= 15 ? 3 : n >= 12 ? 2 : n >= 10 ? 1 : 0; }
    // laten vallen: elk vak van dy0 naar 0, kolom voor kolom
    function val(F, van, T, o) {
      o = o || {};
      const duur = 330 * T.f + 90, perKol = 55 * T.f, perRij = 18 * T.f;
      const start = van.map((d, i) => ({ d, wacht: Math.floor(i / R) * perKol + (R - 1 - i % R) * perRij }));
      const totaal = duur + 5 * perKol + 5 * perRij;
      if (!F.niveau) for (let c = 0; c < K6; c++) if (start.some((x, i) => Math.floor(i / R) === c && x.d !== 0)) api.klank(o.klank || 'val', w.performance.now() + c * perKol + duur * 0.8, { n: c });
      return F.tween(totaal, u => {
        const t = u * totaal;
        for (let i = 0; i < N; i++) {
          const s = start[i];
          if (s.d === 0) { vakken[i].dy = 0; continue; }
          const k = Math.min(1, Math.max(0, (t - s.wacht) / duur));
          // vallen met zwaartekracht, kleine stuit op het eind
          const e = k < 0.82 ? (k / 0.82) * (k / 0.82) : 1 - Math.sin((k - 0.82) / 0.18 * Math.PI) * 0.05;
          vakken[i].dy = s.d * (1 - e);
        }
      });
    }
    async function rooster(F, g, T) {
      // een nieuw rooster valt van boven in een leeg venster
      uitval = null;
      vakken = g.map(code => ({ code, dy: -6, s: 1, a: 1 }));
      await val(F, g.map((c, i) => -(6 + (R - 1 - (i % R)) * 0.0)), T);
    }
    // tumbles van één spin; geeft de som van de h (zonder ballen)
    async function tumbles(F, stappen, tab, T, o) {
      let som = 0;
      for (let k = 0; k < stappen.length; k++) {
        const st = stappen[k];
        if (!(st.h > 0) || k === stappen.length - 1) break;
        // welke snoepjes winnen
        const tel = new Array(9).fill(0);
        st.r.forEach(c => { if (c < 9) tel[c]++; });
        const weg = new Set(), regels = [];
        tel.forEach((n, s) => { if (n >= D.min) { regels.push(`${n}× ${NAAM[s]} ${api.bedrag(geld(D.symbolen[s][tab][band(n)] * (o.x || 1)))}`); } });
        st.r.forEach((c, i) => { if (c < 9 && tel[c] >= D.min) weg.add(i); });
        markeer = { cellen: weg, stijl: o.stijl, dim: true };
        api.lijnTekst(regels.join(' · '));
        som += st.h;
        if (o.bijWinst) o.bijWinst(som, st.h);
        api.klank('tel');
        await F.wacht(560 * T.f + 80);
        // knallen
        api.klank('plof');
        await F.tween(240 * T.f + 40, u => { for (const i of weg) { vakken[i].s = u < 0.35 ? 1 + u / 0.35 * 0.22 : 1.22 * (1 - (u - 0.35) / 0.65); vakken[i].a = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4; } });
        markeer = null;
        // vallen: wat bleef zakt, nieuw komt van boven
        const volgende = stappen[k + 1].r;
        const nieuw = new Array(N), van = new Array(N);
        for (let c = 0; c < K6; c++) {
          const blijf = [];
          for (let r = 0; r < R; r++) if (!weg.has(c * R + r)) blijf.push(r);
          const erbij = R - blijf.length;
          for (let r = 0; r < erbij; r++) { nieuw[c * R + r] = { code: volgende[c * R + r], dy: 0, s: 1, a: 1 }; van[c * R + r] = -(erbij + 0.6); }
          blijf.forEach((oud, j) => { const r = erbij + j; nieuw[c * R + r] = { code: volgende[c * R + r], dy: 0, s: 1, a: 1 }; van[c * R + r] = oud - r; });
        }
        vakken = nieuw;
        await val(F, van, T, { klank: 'val' });
      }
      return som;
    }

    async function speel(r, F, o) {
      const z = r.zicht, s = z.stappen, T = api.tempo();
      const stijl = o.feest ? 'feest' : 'neutraal';
      let somH = 0;
      const toon = () => { const c = geld(Math.min(somH, z.h)); api.winst(c, { feest: o.feest }); o.toonWinst(c); };
      // wacht tot het oude rooster eruit is
      if (uitval) await F.wacht(Math.max(0, uitval.t0 + 420 - api.klok()));
      await rooster(F, s.basis[0].r, T);
      const basisSom = await tumbles(F, s.basis, 'h', T, { stijl, bijWinst: (som, hh) => { somH += hh; toon(); api.info(`Winst ${api.bedrag(geld(som))}`); } });
      const lollys = new Set();
      vakken.forEach((v, i) => { if (v.code === LOL) lollys.add(i); });
      if (s.lollyH > 0) {
        markeer = { cellen: lollys, stijl, dim: true };
        somH += s.lollyH; toon();
        api.lijnTekst(`${s.lollys} lolly's ${api.bedrag(geld(s.lollyH))}`);
        await F.wacht(700 * T.f);
      }
      if (basisSom > 0 && !s.bonus) api.info(`Winst ${api.bedrag(geld(Math.min(somH, z.h)))}`);
      if (!s.bonus) { if (basisSom > 0 || s.lollyH > 0) await F.wacht(500 * T.f); return; }
      // gratis spins
      markeer = { cellen: lollys, stijl: 'feest', dim: true };
      api.klank('bonusSb');
      await api.banner({ kop: `${D.gratis.start} gratis spins`, sub: 'Kauwgomballen vermenigvuldigen je winst.', soort: 'bonus', ms: 2000 * Math.max(0.6, T.f) }, F);
      markeer = null;
      let over = D.gratis.start, bonusH = 0;
      for (const sp of s.bonus.stappen) {
        F.punt();
        over--;
        api.hud({ teller: `Gratis spin ${sp.spin}`, extra: `nog ${over} ${over === 1 ? 'spin' : 'spins'}`, totaal: geld(Math.min(bonusH, z.h)) });
        api.info('Snoep valt…');
        api.lijnTekst('');
        uitval = { t0: api.klok() }; api.wek();
        await F.wacht(380 * T.f + 60);
        await rooster(F, sp.stappen[0].r, T);
        const spinSom = await tumbles(F, sp.stappen, 'hb', T, { stijl, bijWinst: som => api.info(`Spin ${sp.spin}: ${api.bedrag(geld(som))}`) });
        const bal = [];
        vakken.forEach((v, i) => { if (v.code >= BAL) bal.push(i); });
        if (spinSom > 0 && sp.ballen > 0) {
          markeer = { cellen: new Set(bal), stijl, dim: true };
          api.klank('bal');
          await F.tween(380 * T.f + 60, u => { for (const i of bal) vakken[i].s = 1 + Math.sin(u * Math.PI) * 0.25; });
          api.info(`${api.bedrag(geld(spinSom))} × ${sp.ballen} = ${api.bedrag(geld(sp.h))}`);
          api.lijnTekst(`Kauwgomballen samen ×${sp.ballen}`);
          await F.wacht(800 * T.f);
          markeer = null;
        } else if (sp.ballen > 0) {
          api.info(`Ballen ×${sp.ballen}, maar geen winst in deze spin`);
        }
        bonusH += sp.h; somH += sp.h; toon();
        api.hud({ totaal: geld(Math.min(bonusH, z.h)) });
        if (sp.erbij) {
          over += D.gratis.erbij;
          api.klank('bonusSb');
          await api.banner({ kop: `${D.gratis.erbij} spins erbij`, sub: "Drie lolly's in een gratis spin.", soort: 'bonus', ms: 1400 * Math.max(0.6, T.f) }, F);
        }
        await F.wacht(sp.h > 0 ? 400 * T.f : 220 * T.f);
      }
    }

    function rust(r) {
      const s = r.zicht && r.zicht.stappen;
      if (!s) return;
      uitval = null; markeer = null;
      const laatste = s.bonus && s.bonus.stappen.length ? s.bonus.stappen[s.bonus.stappen.length - 1].stappen : s.basis;
      zet(laatste[laatste.length - 1].r);
    }

    let voor = null;
    return {
      kast: kastMaat, bak, neem, teken,
      begin(k) { voor = vakken.map(v => v.code); markeer = null; uitval = { t0: k }; },
      speel, rust,
      terug() { uitval = null; markeer = null; if (voor) zet(voor); },
      versnel() { /* de tijdlijn springt; het rooster volgt uit de tweens */ },
      update(k) {
        if (uitval && k - uitval.t0 > 900) { uitval = null; for (const v of vakken) v.a = 0; }
        return !!uitval;
      },
      deeltje(x, i, m) { x.save(); x.scale(m / 100, m / 100); [TEKEN[9], bal(5), TEKEN[1], TEKEN[6]][i % 4](x); x.restore(); },
      tabel(inzet) {
        const e = c => api.bedrag(Math.floor(inzet * c / 100));
        const rij = i => h`<tr><th scope="row"><span class="sl-tabel__sym"><img src="${plaatje(TEKEN[i], 'z' + i)}" alt="" width="36" height="36">${NAAM[i]}</span></th>${D.symbolen[i].h.map(v => h`<td class="r">${e(v)}</td>`)}</tr>`;
        return h`<div class="tabel-wrap"><table class="tabel sl-tabel"><thead><tr><th scope="col">Bij ${api.bedrag(inzet)} inzet</th><th scope="col" class="r">8-9</th><th scope="col" class="r">10-11</th><th scope="col" class="r">12-14</th><th scope="col" class="r">15+</th></tr></thead>
          <tbody>${[8, 7, 6, 5, 4, 3, 2, 1, 0].map(rij)}</tbody></table></div>
          <p class="sl-tabel__regel"><img src="${plaatje(TEKEN[LOL], 'lol')}" alt="" width="36" height="36"><span><b>Lolly.</b> Geteld na de laatste tumble: 4 lolly's betalen ${e(300)}, 5 betalen ${e(500)}, 6 of meer ${e(10000)}. Vier of meer geven 10 gratis spins; drie in een gratis spin geven er 5 bij.</span></p>
          <p class="sl-tabel__regel"><img src="${plaatje(bal(10), 'bal')}" alt="" width="36" height="36"><span><b>Kauwgombal.</b> Alleen in de gratis spins, met ×2 tot ×1.000 (gemiddeld ×5,6). Heeft een spin winst, dan gaat die winst keer de som van alle ballen op het scherm.</span></p>
          <p>Acht of meer dezelfde snoepjes waar dan ook betalen. Ze knallen weg, de rest valt naar beneden en nieuwe snoepjes vallen erin, zolang er winst valt. In de gratis spins betalen snoepjes iets meer. Bonus kopen kost 103 keer je inzet (95,0% terug). Grootste winst: 5.000 keer je inzet per ronde.</p>
          <p><b>Hoogste winst per draai € 25 mln</b>, ook als 5.000 keer je inzet meer zou zijn.</p>`;
      },
      _: { vakken: () => vakken, beeld: () => vakken.map(v => v.code) }
    };
  }

  const PLAATJES = new Map();
  function plaatje(t, sleutel) {
    if (PLAATJES.has(sleutel)) return PLAATJES.get(sleutel);
    const c = document.createElement('canvas');
    c.width = 72; c.height = 72;
    const x = c.getContext('2d');
    x.scale(0.72, 0.72);
    t(x);
    const url = c.toDataURL('image/png');
    PLAATJES.set(sleutel, url);
    return url;
  }

  Object.assign(S.RECEPT, {
    val(c, t, o) { const n = (o && o.n) || 0; S.bouw.toon(c, t, 240 - n * 12, 0.08, { vorm: 'sine', naar: 120, sterkte: 0.14 }); S.bouw.ruis(c, t, 0.04, { freq: 1800, q: 2, sterkte: 0.06 }); },
    plof(c, t) { S.bouw.toon(c, t, 900, 0.12, { vorm: 'sine', naar: 260, sterkte: 0.16 }); S.bouw.ruis(c, t, 0.08, { freq: 3000, q: 1.5, sterkte: 0.1 }); },
    bal(c, t) { S.bouw.toon(c, t, 300, 0.22, { vorm: 'triangle', naar: 620, glij: 0.12, sterkte: 0.12 }); S.bouw.toon(c, t + 0.12, 620, 0.2, { vorm: 'triangle', naar: 900, sterkte: 0.08 }); },
    bonusSb(c, t) { [523, 659, 784, 1047].forEach((f, i) => S.bouw.toon(c, t + i * 0.06, f, 0.3, { vorm: 'triangle', sterkte: 0.07 })); }
  });

  C.spel('suikerbaron', {
    maak: schil => S.maak(schil, {
      id: 'suikerbaron', klasse: 'sb', naam: 'Suikerbaron', scene, draaiTekst: 'Snoep valt…',
      ante: { prijs: C.data.v1.suikerbaron.ante.prijs },
      koop: [{ keuze: true, prijs: C.data.v1.suikerbaron.koopPrijs, titel: 'Bonus kopen', tekst: "Meteen 10 gratis spins met kauwgomballen: er vallen altijd minstens vier lolly's." }],
      maak: maakSpel
    })
  });
})(globalThis);
