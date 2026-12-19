/* paginas/straat-werk.js (M2-18, ontwerp 03 §4.3, 01 §5 en §11): Straat › Werk, met het baantje en het dealen.
 *
 * Baantje: GET /api/klusje; POST /api/klusje/start {baantje, uren}, /stoppen {id}, /ophalen. Een lopende dienst toont
 * een afteller, een balk (css, zonder klok) en wat je tot nu toe verdiend hebt; afgelopen → "Haal € 450 op".
 * Dealen: GET /api/dealen; POST /api/dealen/inkoop {product, aantal}, /terug {product, aantal}, /verkoop {product, buurt,
 * aantal}. De prijsstand geldt per uur van de server: de afteller zegt wanneer de volgende komt en haalt hem dan op.
 * De server beslist alles; de browser rekent alleen wat er op het scherm staat (prijs × aantal).
 *
 * Ook hier, voor de drie schermen van Straat (Werk, Auto's, Huurmoord): OW.straatWerk met het sfeerbeeld (canvas met
 * een eigen tekening per scherm en je personage ervoor), de tabel met wachttijden per lidmaatschap en wat kleins.
 *   OW.straatWerk.sfeerHtml(soort, {titel, zin, chips})   kop van de pagina met beeld (één h1)
 *   OW.straatWerk.tekenSfeer(root)                         beeld en personage tekenen (na het eerste tekenen)
 *   OW.straatWerk.lidTabel(titel, rijen)                   rijen = [[label, f(tier) → tekst]]; jouw kolom gemarkeerd
 *   OW.straatWerk.duur(s)                                  "2 min", "1 min 36 s", "1 uur 18 min"
 *   OW.straatWerk.toestand()                               {nu, rang, tier, energie, cel, zh, hitte}
 *   OW.straatWerk.foutTekst(e, TX), laadHtml(TX, fout, actie), slotHtml(...)
 * Teksten: teksten/werk.js (OW.teksten.werk).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.werk) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const geld = (c, soort) => OW.geld.tekst(c, { soort: soort || 'gewoon' });
  // prijs per stuk bij het dealen: met centen, zodat aantal × prijs klopt met het totaal op de knop ("€ 9,20")
  const stuk = c => OW.geld.tekst(c, { centen: true });
  const TIERS = ['gratis', 'vip', 'hr'];
  const regels = n => OW.regels && OW.regels[n];
  const geluid = n => { try { if (OW.geluid) OW.geluid.speel(n); } catch (e) { /* geen geluid is geen fout */ } };

  // ================================================================ gedeeld voor Werk, Auto's en Huurmoord
  function toestand() {
    const nu = OW.nu(), b = (w.T && w.T.bron) || {}, t = (w.T && w.T.tegoed) || {}, j = (w.T && w.T.justitie) || {};
    const R = regels('rangen');
    const xp = +t.xp || 0;
    const rang = R ? R.stand(xp).rang : (+t.rang || 0);
    const cel = (b.cel && b.cel.tot) || j.cel_tot || 0;
    const zh = (b.ziekenhuis && b.ziekenhuis.tot) || j.ziekenhuis_tot || 0;
    let e = Math.floor(+b.energie || 0);
    if (OW.schil && OW.schil.energieNu) { const x = OW.schil.energieNu(); if (x) e = x.e; }
    return { nu, xp, rang, tier: TIERS[(w.T && w.T.tier) || 0] || 'gratis', zwart: +t.zwart || 0, bank: +t.bank || 0, energie: e,
      cel: cel > nu ? cel : 0, zh: zh > nu ? zh : 0, hitte: +b.hitte || 0 };
  }
  const punten = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  function rangNaam(r) { const R = regels('rangen'); return R && R.RANGEN[r] ? R.RANGEN[r].naam : String(r); }
  function xpTot(r) { const R = regels('rangen'); return R && R.RANGEN[r] ? Math.max(0, R.RANGEN[r].xp - toestand().xp) : 0; }

  // een vaste wachttijd in woorden, zoals op de rest van het spel: "2 min", "1 min 36 s", "16 min", "1 uur 18 min".
  // Niet "1:36": dat is de vorm van een afteller die loopt en leest in een tabel als een kloktijd.
  function duur(s) {
    s = Math.max(0, Math.round(s));
    const r = s % 60;
    if (!r || s >= 3600) return OW.tijd.duurWoorden(s * 1000);
    return (s >= 60 ? Math.floor(s / 60) + ' min ' : '') + r + ' s';
  }

  function foutTekst(e, t) {
    if (e && e.code === 'geen_verbinding') return t.offline;
    return (e && e.status && e.status < 500 && e.fout) || t.foutAlgemeen;
  }

  // de kolommen Gratis, VIP en High roller, met jouw kolom gemarkeerd (ontwerp: wachttijden eerlijk zichtbaar)
  // o.staand: de lidmaatschappen als rijen en de wachttijden als kolommen (voor lange cellen als "16 tot 48 min", die
  // in drie smalle kolommen op een telefoon woord voor woord zouden breken)
  function lidTabel(titel, rijen, namen, jij, wat, o) {
    const mijn = toestand().tier;
    if (o && o.staand) {
      return h`<div class="tabel-wrap werk-lid werk-lid--staand"><table class="tabel">
      <caption class="vh">${titel}</caption>
      <thead><tr><th scope="col"><span class="vh">${wat || ''}</span></th>${rijen.map(([label]) => h`<th scope="col" class="r">${label}</th>`)}</tr></thead>
      <tbody>${TIERS.map(tr => h`<tr${tr === mijn ? OW.ruw(' class="is-jij"') : ''}><th scope="row">${namen[tr]}${tr === mijn ? h`<small> ${jij}</small>` : ''}</th>${rijen.map(([, f]) => h`<td class="r">${f(tr)}</td>`)}</tr>`)}</tbody>
    </table></div>`;
    }
    return h`<div class="tabel-wrap werk-lid"><table class="tabel">
      <caption class="vh">${titel}</caption>
      <thead><tr><th scope="col"><span class="vh">${wat || ''}</span></th>${TIERS.map(tr => h`<th scope="col" class="r${tr === mijn ? ' is-jij' : ''}">${namen[tr]}${tr === mijn ? h`<small> ${jij}</small>` : ''}</th>`)}</tr></thead>
      <tbody>${rijen.map(([label, f]) => h`<tr><th scope="row">${label}</th>${TIERS.map(tr => h`<td class="r${tr === mijn ? ' is-jij' : ''}">${f(tr)}</td>`)}</tr>`)}</tbody>
    </table></div>`;
  }

  function laadHtml(t, fout, actie) {
    if (fout) {
      return h`<div class="foutvak" role="alert" data-k="fout">${ico('info')}<div class="stapel stapel--klein"><p>${t.fout} ${fout.fout || ''}</p>
        <button type="button" class="knop knop--klein" data-actie="${actie}">${t.opnieuw}</button></div></div>`;
    }
    return h`<div class="werk-laden" aria-busy="true" data-k="laden"><span class="vh">${t.laden}</span><span class="skelet"></span><span class="skelet"></span>
      <span class="skelet"></span><p class="werk-laden__traag kleur-2">${t.traag}</p></div>`;
  }

  // ---------------------------------------------------------------- het sfeerbeeld (canvas 1200 × 360)
  const B = 1200, HG = 360;
  function toeval(zaad) {
    let a = zaad >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let x = a;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function kleurVan(n, s) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    return v || s;
  }
  function gloed(g, x, y, r, kleur, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${kleur},${a})`); gr.addColorStop(1, `rgba(${kleur},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function lucht(g, rnd, donker) {
    const l = g.createLinearGradient(0, 0, 0, HG);
    l.addColorStop(0, kleurVan('--lucht-1', '#0F1A2C')); l.addColorStop(0.6, kleurVan('--lucht-2', '#28304E')); l.addColorStop(1, kleurVan('--lucht-3', '#5B4459'));
    g.fillStyle = l; g.fillRect(0, 0, B, HG);
    if (donker) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) { g.globalAlpha = 0.2 + rnd() * 0.5; g.fillRect(Math.round(rnd() * B), Math.round(rnd() * 130), 1.5, 1.5); }
      g.globalAlpha = 1;
    }
  }
  // verre hoogbouw met kranen (Rotterdam erachter), in de kleur van de lucht
  function skyline(g, rnd, y, donker, kranen) {
    g.fillStyle = donker ? 'rgba(20,28,44,.9)' : 'rgba(70,90,110,.55)';
    let x = 0;
    while (x < B) {
      const b = 30 + rnd() * 60, hg = 40 + rnd() * (rnd() < 0.15 ? 150 : 70);
      g.fillRect(x, y - hg, b, hg + 2);
      if (donker) {
        g.fillStyle = 'rgba(255,214,140,.55)';
        for (let i = 0; i < hg / 9; i++) if (rnd() < 0.35) g.fillRect(x + 4 + Math.floor(rnd() * (b - 8) / 6) * 6, y - hg + 6 + i * 9, 2, 3);
        g.fillStyle = 'rgba(20,28,44,.9)';
      }
      x += b + 4 + rnd() * 10;
    }
    if (kranen) {
      g.strokeStyle = donker ? 'rgba(30,40,58,.95)' : 'rgba(70,90,110,.6)'; g.lineWidth = 4;
      for (const kx of kranen) {
        g.beginPath(); g.moveTo(kx, y); g.lineTo(kx, y - 150); g.lineTo(kx + 110, y - 150); g.moveTo(kx - 30, y - 150); g.lineTo(kx, y - 150);
        g.moveTo(kx, y - 175); g.lineTo(kx + 110, y - 150); g.moveTo(kx, y - 175); g.lineTo(kx - 30, y - 150); g.stroke();
        if (donker) { g.fillStyle = '#FF5A4E'; g.fillRect(kx - 2, y - 178, 4, 4); }
      }
    }
  }
  function natteGrond(g, y, donker, lichten) {
    const gr = g.createLinearGradient(0, y, 0, HG);
    gr.addColorStop(0, donker ? '#1A2229' : '#56626A'); gr.addColorStop(1, donker ? '#0A0F13' : '#2F383E');
    g.fillStyle = gr; g.fillRect(0, y, B, HG - y);
    // klinkers: korte lijnen in rijen die naar voren groter worden
    g.strokeStyle = donker ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.12)'; g.lineWidth = 1;
    for (let r = 0, yy = y + 6; yy < HG; r++, yy += 6 + r * 2) {
      g.beginPath(); g.moveTo(0, yy); g.lineTo(B, yy); g.stroke();
    }
    // spiegeling van de lichten in de natte straat
    for (const [lx, kleur, a] of lichten) {
      const gr2 = g.createLinearGradient(0, y, 0, HG);
      gr2.addColorStop(0, `rgba(${kleur},${a})`); gr2.addColorStop(1, `rgba(${kleur},0)`);
      g.fillStyle = gr2; g.fillRect(lx - 14, y, 28, HG - y);
    }
  }
  // regen: dunne schuine strepen, licht van boven
  function regen(g, rnd, donker, n) {
    g.strokeStyle = donker ? 'rgba(190,210,235,.16)' : 'rgba(255,255,255,.22)'; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < n; i++) { const x = rnd() * (B + 80), y = rnd() * HG, l = 10 + rnd() * 16; g.moveTo(x, y); g.lineTo(x - l * 0.28, y + l); }
    g.stroke();
  }
  function lantaarn(g, x, voet, donker) {
    if (donker) gloed(g, x, voet - 118, 70, '255,206,120', 0.5);
    g.fillStyle = '#10171C'; g.fillRect(x - 2, voet - 112, 4, 112); g.fillRect(x - 6, voet - 6, 12, 6);
    g.beginPath(); g.moveTo(x - 9, voet - 112); g.lineTo(x + 9, voet - 112); g.lineTo(x + 6, voet - 128); g.lineTo(x - 6, voet - 128); g.closePath(); g.fill();
    g.fillStyle = donker ? '#FFD98A' : '#9AA096'; g.fillRect(x - 6, voet - 125, 12, 11);
  }
  function raam(g, x, y, b, hg, aan) {
    if (aan) { const r = g.createLinearGradient(0, y, 0, y + hg); r.addColorStop(0, '#FFE6A8'); r.addColorStop(1, '#E3A044'); g.fillStyle = r; }
    else g.fillStyle = '#18222B';
    g.fillRect(x, y, b, hg);
    g.fillStyle = 'rgba(230,224,210,.45)'; g.fillRect(x + b / 2 - 0.5, y, 1, hg); g.fillRect(x, y + hg / 2, b, 1);
  }

  // Werk: winkelstraat met een snackbar, een kraam en een bezorgfiets
  function sceneWerk(g, rnd, donker) {
    lucht(g, rnd, donker);
    skyline(g, rnd, 190, donker, null);
    const voet = 268;
    const panden = [['#5E3A31', 150], ['#3F4B55', 170], ['#6E4636', 205], ['#344339', 160], ['#5A3D44', 190], ['#4B3C38', 175], ['#6A4A3A', 160]];
    let x = -10;
    const lichten = [];
    panden.forEach(([c, b], i) => {
      const top = voet - 170 - Math.round(rnd() * 50);
      g.fillStyle = c; g.fillRect(x, top, b, voet - top);
      const sch = g.createLinearGradient(x, 0, x + b, 0); sch.addColorStop(0, 'rgba(255,255,255,.10)'); sch.addColorStop(1, 'rgba(0,0,0,.25)');
      g.fillStyle = sch; g.fillRect(x, top, b, voet - top);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, top - 8, b, 8);
      for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) raam(g, x + 18 + k * (b - 36) / 2.6, top + 18 + r * 44, 18, 28, rnd() < (donker ? 0.5 : 0.15));
      // winkelpui
      const pui = voet - 64;
      const aan = donker || i % 2 === 0;
      if (i === 2) {
        // de snackbar met luifel en bord
        g.fillStyle = aan ? '#FFD27A' : '#3A4650'; g.fillRect(x + 12, pui, b - 24, 58);
        if (donker) gloed(g, x + b / 2, pui + 30, 120, '255,190,90', 0.35);
        for (let s = 0; s < 8; s++) { g.fillStyle = s % 2 ? '#E9E2D2' : '#C2412F'; g.fillRect(x + 4 + s * (b - 8) / 8, pui - 18, (b - 8) / 8 + 1, 16); }
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 4, pui - 3, b - 8, 3);
        g.fillStyle = '#1D1505'; g.fillRect(x + b / 2 - 46, top + 104, 92, 22);
        g.fillStyle = '#F6C26B'; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('SNACKBAR', x + b / 2, top + 120);
        g.fillStyle = 'rgba(60,30,20,.55)'; g.fillRect(x + 22, pui + 30, b - 44, 6);
        lichten.push([x + b / 2, '255,190,90', donker ? 0.32 : 0.12]);
      } else {
        g.fillStyle = aan && rnd() < 0.7 ? 'rgba(255,214,150,.85)' : '#1F2A33'; g.fillRect(x + 14, pui + 6, b - 60, 50);
        g.fillStyle = '#243A33'; g.fillRect(x + b - 40, pui + 4, 22, 54);
        if (aan && donker) lichten.push([x + b / 2 - 20, '255,214,150', 0.16]);
      }
      x += b + 3;
    });
    natteGrond(g, voet, donker, lichten);
    g.fillStyle = '#2A3034'; g.fillRect(0, voet, B, 6);
    lantaarn(g, 560, voet + 2, donker); lantaarn(g, 1150, voet + 2, donker);
    // marktkraam met kratten
    const kx = 820;
    g.fillStyle = '#3B2C22'; g.fillRect(kx, voet - 40, 4, 44); g.fillRect(kx + 150, voet - 40, 4, 44);
    for (let s = 0; s < 6; s++) { g.fillStyle = s % 2 ? '#2E5E55' : '#E9E2D2'; g.fillRect(kx - 8 + s * 28, voet - 66, 29, 22); }
    g.fillStyle = '#5A4030'; g.fillRect(kx - 4, voet - 22, 162, 12);
    for (let s = 0; s < 5; s++) { g.fillStyle = ['#C9792F', '#7AA33E', '#B3403A', '#D9A441', '#6D8F3C'][s]; g.beginPath(); g.arc(kx + 12 + s * 31, voet - 25, 9, Math.PI, 0); g.fill(); }
    // bezorgfiets
    const fx = 640, fy = voet + 34;
    g.strokeStyle = '#0F1418'; g.lineWidth = 4;
    g.beginPath(); g.arc(fx, fy, 18, 0, Math.PI * 2); g.arc(fx + 70, fy, 18, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 30, fy - 26); g.lineTo(fx + 70, fy); g.moveTo(fx + 30, fy - 26); g.lineTo(fx + 62, fy - 30); g.lineTo(fx + 70, fy);
    g.moveTo(fx + 60, fy - 30); g.lineTo(fx + 56, fy - 44); g.stroke();
    g.fillStyle = '#1F6F5C'; g.fillRect(fx - 16, fy - 52, 40, 30);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(fx - 16, fy - 52, 40, 5);
    g.fillStyle = '#F6C26B'; g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('BEZORG', fx + 4, fy - 33);
    regen(g, rnd, donker, 170);
  }

  // Auto's: steeg met garagedeuren, één open met licht, een auto onder een zeil en havenkranen erachter
  function sceneAutos(g, rnd, donker) {
    lucht(g, rnd, donker);
    skyline(g, rnd, 200, donker, [140, 980]);
    const voet = 272;
    // bakstenen loods
    g.fillStyle = donker ? '#3A2A25' : '#6E4A3A'; g.fillRect(0, 96, B, voet - 96);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
    for (let yy = 100; yy < voet; yy += 9) { g.beginPath(); g.moveTo(0, yy); g.lineTo(B, yy); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 88, B, 10);
    const lichten = [];
    const deuren = [60, 300, 540, 780];
    deuren.forEach((dx, i) => {
      const open = i === 2;
      g.fillStyle = '#20292F'; g.fillRect(dx - 6, 146, 192, voet - 146);
      if (open) {
        const bin = g.createLinearGradient(0, 160, 0, voet); bin.addColorStop(0, '#C98F45'); bin.addColorStop(1, '#5C3D22');
        g.fillStyle = bin; g.fillRect(dx, 176, 180, voet - 176);
        g.fillStyle = '#7C8A92'; for (let s = 0; s < 4; s++) g.fillRect(dx, 152 + s * 6, 180, 4);
        if (donker) gloed(g, dx + 90, voet - 20, 170, '255,190,100', 0.28);
        lichten.push([dx + 90, '255,190,100', donker ? 0.3 : 0.1]);
        g.fillStyle = '#FFE3A0'; g.fillRect(dx + 60, 180, 60, 4);
      } else {
        for (let s = 0; s < 18; s++) { g.fillStyle = s % 2 ? '#56636B' : '#46525A'; g.fillRect(dx, 152 + s * 6.7, 180, 6.7); }
        g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(dx, 152, 60, voet - 152);
      }
      g.fillStyle = '#E9E2D2'; g.font = 'bold 14px system-ui, sans-serif'; g.textAlign = 'center'; g.globalAlpha = 0.7;
      g.fillText(String(i + 11), dx + 90, 140); g.globalAlpha = 1;
    });
    // lamp boven de deuren
    for (const dx of deuren) { g.fillStyle = '#10171C'; g.fillRect(dx + 80, 118, 20, 6); if (donker) gloed(g, dx + 90, 126, 40, '255,220,150', 0.35); }
    natteGrond(g, voet, donker, lichten);
    // auto onder een zeil voor de open deur
    const ax = 545, ay = voet + 50;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(ax + 100, ay + 6, 120, 10, 0, 0, Math.PI * 2); g.fill();
    const zeil = g.createLinearGradient(ax, ay - 70, ax, ay);
    zeil.addColorStop(0, '#6F7F86'); zeil.addColorStop(1, '#3B474D');
    g.fillStyle = zeil;
    g.beginPath(); g.moveTo(ax - 10, ay); g.bezierCurveTo(ax - 8, ay - 34, ax + 20, ay - 40, ax + 50, ay - 44);
    g.bezierCurveTo(ax + 80, ay - 76, ax + 140, ay - 76, ax + 160, ay - 46); g.bezierCurveTo(ax + 196, ay - 40, ax + 212, ay - 30, ax + 214, ay);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ax + 60, ay - 44); g.quadraticCurveTo(ax + 70, ay - 20, ax + 56, ay); g.moveTo(ax + 150, ay - 44); g.quadraticCurveTo(ax + 140, ay - 18, ax + 158, ay); g.stroke();
    g.fillStyle = '#11171B'; g.fillRect(ax + 18, ay - 8, 30, 12); g.fillRect(ax + 160, ay - 8, 30, 12);
    // tweede auto, zijaanzicht, met koplamp
    tekenAuto(g, 790, voet + 64, 0.95, '#8E1F26', donker, 'sport');
    lantaarn(g, 1150, voet + 2, donker);
    regen(g, rnd, donker, 140);
  }

  // een auto in zijaanzicht (ook voor de autokaarten): x is de linkerkant, y de grond
  function tekenAuto(g, x, y, s, kleur, donker, klasse) {
    const vorm = {
      brik: { l: 170, h: 50, dak: [40, 120], dakH: 38, neus: 14 }, stad: { l: 175, h: 50, dak: [38, 132], dakH: 40, neus: 12 },
      midden: { l: 215, h: 46, dak: [55, 150], dakH: 36, neus: 22 }, sport: { l: 225, h: 38, dak: [70, 150], dakH: 28, neus: 34 },
      luxe: { l: 245, h: 46, dak: [70, 170], dakH: 34, neus: 30 }, exoot: { l: 240, h: 32, dak: [80, 160], dakH: 24, neus: 44 }
    }[klasse] || { l: 200, h: 46, dak: [50, 145], dakH: 34, neus: 20 };
    g.save(); g.translate(x, y); g.scale(s, s);
    const L = vorm.l, Hh = vorm.h;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(L / 2, 2, L * 0.55, 8, 0, 0, Math.PI * 2); g.fill();
    // carrosserie
    const kl = g.createLinearGradient(0, -Hh - vorm.dakH, 0, 0);
    kl.addColorStop(0, '#ffffff33'); kl.addColorStop(0.45, kleur); kl.addColorStop(1, '#00000066');
    g.fillStyle = kleur;
    g.beginPath(); g.moveTo(4, -14); g.lineTo(4, -Hh + 10); g.quadraticCurveTo(6, -Hh, 22, -Hh);
    g.lineTo(vorm.dak[0], -Hh); g.lineTo(vorm.dak[0] + 22, -Hh - vorm.dakH); g.lineTo(vorm.dak[1] - 16, -Hh - vorm.dakH);
    g.lineTo(vorm.dak[1] + 10, -Hh); g.lineTo(L - vorm.neus, -Hh + 4); g.quadraticCurveTo(L, -Hh + 8, L, -Hh + 22); g.lineTo(L, -14); g.closePath(); g.fill();
    g.fillStyle = kl; g.fill();
    // ruiten
    g.fillStyle = donker ? '#1C2A36' : '#3D5466';
    g.beginPath(); g.moveTo(vorm.dak[0] + 8, -Hh - 2); g.lineTo(vorm.dak[0] + 26, -Hh - vorm.dakH + 5); g.lineTo(vorm.dak[1] - 18, -Hh - vorm.dakH + 5);
    g.lineTo(vorm.dak[1] + 2, -Hh - 2); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect((vorm.dak[0] + vorm.dak[1]) / 2, -Hh - vorm.dakH + 5, 4, vorm.dakH - 7);
    // lijn, deurgreep, lampen
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(10, -Hh / 2 - 2, L - 20, 2);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect((vorm.dak[0] + vorm.dak[1]) / 2 - 10, -Hh + 12, 10, 2);
    g.fillStyle = '#FFE9B0'; g.fillRect(L - 8, -Hh + 12, 7, 7);
    g.fillStyle = '#E04A3C'; g.fillRect(3, -Hh + 14, 5, 8);
    if (donker) gloed(g, L + 6, -Hh + 16, 46, '255,233,176', 0.45);
    // wielen
    for (const wx of [L * 0.2, L * 0.8]) {
      g.fillStyle = '#0C1013'; g.beginPath(); g.arc(wx, -10, 17, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8B969C'; g.beginPath(); g.arc(wx, -10, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4E585E'; g.beginPath(); g.arc(wx, -10, 3, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // Huurmoord: op een dak bij nacht, de stad diep beneden, een verrekijker en een dossier op de rand, een rode gloed
  function sceneHuurmoord(g, rnd, donker) {
    lucht(g, rnd, donker);
    g.fillStyle = kleurVan('--maan', '#F3E7C8'); g.globalAlpha = 0.9; g.beginPath(); g.arc(860, 84, 24, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // verre stad met de hoge toren
    skyline(g, rnd, 250, donker, null);
    g.fillStyle = donker ? 'rgba(14,20,34,.95)' : 'rgba(60,78,98,.7)';
    g.fillRect(1120, 60, 34, 190); g.fillRect(1132, 30, 10, 30);
    if (donker) { g.fillStyle = '#FF5A4E'; g.fillRect(1135, 26, 4, 4); }
    // mist
    const mist = g.createLinearGradient(0, 190, 0, 260); mist.addColorStop(0, 'rgba(180,190,210,0)'); mist.addColorStop(1, donker ? 'rgba(120,130,160,.22)' : 'rgba(255,255,255,.3)');
    g.fillStyle = mist; g.fillRect(0, 190, B, 70);
    // het pand aan de overkant met één verlicht raam (het doelwit) en de rode gloed van een zwaailicht in de straat
    g.fillStyle = donker ? '#2A2430' : '#5B4A52'; g.fillRect(600, 120, 240, 160);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) raam(g, 620 + k * 56, 136 + r * 46, 24, 30, r === 1 && k === 2);
    if (donker) gloed(g, 744, 197, 60, '255,214,140', 0.4);
    // vizierring rond het verlichte raam: dit is je doelwit
    g.strokeStyle = 'rgba(255,110,100,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(744, 197, 30, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(744, 160); g.lineTo(744, 172); g.moveTo(744, 222); g.lineTo(744, 234); g.moveTo(707, 197); g.lineTo(719, 197); g.moveTo(769, 197); g.lineTo(781, 197); g.stroke();
    gloed(g, 640, 310, 300, '230,60,60', donker ? 0.24 : 0.1);
    // ons dak: rand, schoorsteen, antenne
    const dak = 262;
    g.fillStyle = donker ? '#141B21' : '#3E474D';
    g.beginPath(); g.moveTo(0, dak); g.lineTo(B, dak - 26); g.lineTo(B, HG); g.lineTo(0, HG); g.closePath(); g.fill();
    g.fillStyle = donker ? '#222C34' : '#566068'; g.beginPath(); g.moveTo(0, dak); g.lineTo(B, dak - 26); g.lineTo(B, dak - 16); g.lineTo(0, dak + 10); g.closePath(); g.fill();
    g.fillStyle = donker ? '#3B2A26' : '#7A5244'; g.fillRect(470, dak - 82, 46, 86); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(464, dak - 88, 58, 8);
    g.strokeStyle = '#0E1418'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(1170, dak - 26); g.lineTo(1170, dak - 120); g.moveTo(1140, dak - 100); g.lineTo(1200, dak - 100); g.moveTo(1148, dak - 82); g.lineTo(1192, dak - 82); g.stroke();
    // dossier en verrekijker op de rand
    const mx = 640, my = dak - 12;
    g.save(); g.translate(mx, my); g.rotate(-0.05);
    g.fillStyle = '#C9A15A'; g.fillRect(0, -10, 120, 16); g.fillStyle = '#E8DCC0'; g.fillRect(8, -14, 104, 6);
    g.fillStyle = '#8B2C24'; g.fillRect(82, -10, 26, 16);
    g.fillStyle = '#F3EEE2'; g.fillRect(14, -26, 30, 20); g.fillStyle = '#6B7A84'; g.beginPath(); g.arc(29, -19, 5, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = '#0D1216';
    g.beginPath(); g.roundRect ? g.roundRect(800, dak - 40, 34, 22, 6) : g.rect(800, dak - 40, 34, 22); g.fill();
    g.beginPath(); g.roundRect ? g.roundRect(834, dak - 42, 34, 22, 6) : g.rect(834, dak - 42, 34, 22); g.fill();
    g.fillStyle = '#7FA3BC'; g.globalAlpha = 0.6; g.beginPath(); g.arc(800, dak - 29, 6, 0, Math.PI * 2); g.moveTo(874, dak - 31); g.arc(868, dak - 31, 6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  }

  const SCENES = { werk: sceneWerk, autos: sceneAutos, huurmoord: sceneHuurmoord };
  function tekenScene(doek, soort) {
    const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
    const sleutel = soort + '|' + dagdeel;
    if (doek.__sfeer === sleutel) return;
    doek.__sfeer = sleutel;
    if (doek.width !== B) doek.width = B;
    if (doek.height !== HG) doek.height = HG;
    const g = doek.getContext('2d');
    g.clearRect(0, 0, B, HG);
    const donker = dagdeel !== 'middag';
    (SCENES[soort] || sceneWerk)(g, toeval(soort.length * 977 + 13), donker);
    // vignet onderaan en links, zodat de tekst altijd leesbaar is
    const v = g.createLinearGradient(0, 0, 0, HG); v.addColorStop(0.55, 'rgba(6,10,14,0)'); v.addColorStop(1, 'rgba(6,10,14,.55)');
    g.fillStyle = v; g.fillRect(0, 0, B, HG);
  }

  function sfeerHtml(soort, o) {
    return h`<section class="sfeer sfeer--${soort}" aria-labelledby="sfeer-t-${soort}">
      <canvas class="sfeer__beeld" width="${B}" height="${HG}" aria-hidden="true" data-eigen data-sfeer="${soort}"></canvas>
      <canvas class="sfeer__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
      <div class="sfeer__tekst">
        <h1 id="sfeer-t-${soort}" tabindex="-1">${o.titel}</h1>
        <p>${o.zin}</p>
        <div class="sfeer__chips" data-vak="${o.chips}"></div>
      </div>
    </section>`;
  }
  function tekenSfeer(root) {
    const c = root.querySelector('.sfeer__beeld');
    if (c) tekenScene(c, c.getAttribute('data-sfeer'));
    const pop = root.querySelector('.sfeer__pop');
    if (pop && !pop.__getekend && OW.schil && OW.schil.tekenPersoon) { pop.__getekend = true; OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 300 }); }
  }

  // een rij met een slot: naam blijft leesbaar, met de eis als chip (ontwerp 03 §4)
  function slotKaart(t, rang, extra) {
    return h`<div class="kaart leeg werk-slot"><span class="leeg__ico">${ico('slot')}</span>
      <p>${t(rangNaam(rang), punten(xpTot(rang)))}</p>${extra || ''}</div>`;
  }

  OW.straatWerk = { toestand, rangNaam, xpTot, punten, duur, foutTekst, lidTabel, laadHtml, sfeerHtml, tekenSfeer, tekenAuto, slotKaart, geluid, TIERS };

  // ================================================================ Werk
  const BUURT_DEEL = {
    overkant: 'ams', lichtkwartier: 'ams', gordel: 'ams', zuidkant: 'ams',
    stationskwartier: 'utr', torenkwartier: 'utr', laankwartier: 'utr', tunnelbuurt: 'utr', rijnstad: 'utr',
    delfshoek: 'rdam', blaakhaven: 'rdam', wielhaven: 'rdam', kopvandemaas: 'rdam', haak: 'rdam'
  };
  const DEAL_RANG = 2;
  const PROD_ICO = { p1: 'pakket', p2: 'raket', p3: 'diamant', p4: 'telefoon', p5: 'horloge', p6: 'kroon' };
  const BAAN_ICO = { b01: 'krant', b02: 'pizzadoos', b03: 'fiets', b04: 'pakket', b05: 'deur', b06: 'auto', b07: 'fiche', b08: 'verrekijker', b09: 'laptop', b10: 'zegelring' };

  const st = {
    baan: null, baanFout: null, deal: null, dealFout: null,
    keuzeBaan: null, keuzeUren: 4, product: null, aantal: 10, laatste: null, haalUur: 0
  };

  function haalBaan() {
    return OW.api.get('/api/klusje').then(a => { st.baan = a; st.baanFout = null; OW.na(false); }, e => { st.baanFout = e; OW.na(false); });
  }
  function haalDeal() {
    return OW.api.get('/api/dealen').then(a => { st.deal = a; st.dealFout = null; OW.na(false); }, e => { st.dealFout = e; OW.na(false); });
  }

  // ---------------------------------------------------------------- baantje
  function lopendVan(d) { return (d && d.lopend) || []; }
  function teHalen(d) { const nu = OW.nu(); return lopendVan(d).filter(l => l.klaar <= nu).reduce((s, l) => s + l.loon, 0); }
  function vrijePlek(d) { return d && lopendVan(d).length < d.plekken; }
  function verdiendNu(l) {
    const nu = OW.nu();
    if (nu >= l.klaar) return l.loon;
    return Math.floor(l.loon * Math.max(0, nu - l.start) / Math.max(1, l.klaar - l.start));
  }

  function dienstHtml(t, l) {
    const naam = t.baan.namen[l.baantje] || l.baantje;
    const klaar = l.klaar <= OW.nu();
    return h`<div class="dienst${klaar ? ' is-klaar' : ''}" data-k="d${l.id}">
      <div class="dienst__kop"><span class="rij__icoon rij__icoon--geld">${ico(BAAN_ICO[l.baantje] || 'zak')}</span>
        <div class="krimp"><b class="dienst__naam">${naam}</b><span class="kleur-2">${t.baan.uur(l.uren)} · ${geld(l.loon)}</span></div>
        ${klaar ? h`<span class="chip chip--geld">${ico('vink')}${t.baan.klaar}</span>` : h`<span class="teller dienst__teller">${ico('klok', 'ico ico--s')}${t.baan.nogTijd} ${OW.tot(l.klaar)}</span>`}</div>
      <span class="dienst__balk" aria-hidden="true"><i${klaar ? OW.ruw(' class="vol"') : OW.ruw(' ' + OW.cdBalk(l.start, l.klaar))}></i></span>
      ${klaar ? '' : h`<div class="dienst__voet"><span class="kleur-2 dienst__verdiend" data-verdiend="${l.id}">${t.baan.verdiend(geld(verdiendNu(l), 'bezit'))}</span>
        <span class="kleur-2">${t.baan.klaarOm(OW.tijd.klok(l.klaar))}</span>
        <button type="button" class="knop knop--klein knop--stil" data-actie="werk-stop" data-arg="${l.id}">${t.baan.stoppen}</button></div>`}
    </div>`;
  }

  function baanKiesHtml(t, d, i) {
    const open = d.baantjes.filter(b => b.open);
    const dicht = d.baantjes.filter(b => !b.open).slice(0, 2);
    if (!st.keuzeBaan || !open.some(b => b.id === st.keuzeBaan)) st.keuzeBaan = open.length ? open[open.length - 1].id : null;
    const over = Math.max(0, d.urenPerDag - d.urenVandaag);
    const vol = over < Math.min(...d.keuzes);
    if (!d.keuzes.includes(st.keuzeUren) || st.keuzeUren > over) st.keuzeUren = d.keuzes.filter(u => u <= over).pop() || d.keuzes[0];
    const reden = i.cel ? h`${t.redenen.cel} ${OW.tot(i.cel)}.` : i.zh ? h`${t.redenen.ziekenhuis} ${OW.tot(i.zh)}.` : vol ? h`${t.baan.plafondVol} ${OW.tot(d.volgendeDag)}.` : '';
    return h`<fieldset class="baan-keuze"><legend class="werk-label">${t.baan.kies}</legend>
        <div class="baan-lijst">${open.slice().reverse().map(b => h`<label class="rij baan-rij${b.id === st.keuzeBaan ? ' is-gekozen' : ''}">
          <input type="radio" name="werk-baan" value="${b.id}" data-actie-change="werk-baan" data-arg="${b.id}"${b.id === st.keuzeBaan ? OW.ruw(' checked') : ''}>
          <span class="rij__icoon">${ico(BAAN_ICO[b.id] || 'zak')}</span>
          <span class="rij__tekst"><span class="rij__titel">${t.baan.namen[b.id]}</span><span class="rij__sub">${t.baan.zinnen[b.id]}</span></span></label>`)}
        ${dicht.map(b => h`<div class="rij baan-rij is-op-slot"><span class="rij__icoon">${ico('slot')}</span>
          <span class="rij__tekst"><span class="rij__titel">${t.baan.namen[b.id]}</span><span class="rij__sub">${t.baan.zinnen[b.id]}</span>
            <span class="chip chip--slot baan-rij__slot">${t.baan.opSlot(rangNaam(b.vanafRang))}</span></span></div>`)}</div>
      </fieldset>
      <p class="kleur-2 baan-uitleg">${t.baan.loonUitleg}</p>
      <div class="werk-label" id="werk-duur-l">${t.baan.duur}${!vol && over < Math.max(...d.keuzes) ? h` <span class="kleur-2 werk-over">${t.baan.nogOver(over)}</span>` : ''}</div>
      <div class="schakel baan-uren" role="group" aria-labelledby="werk-duur-l">${d.keuzes.map(u => h`<button type="button" aria-pressed="${u === st.keuzeUren ? 'true' : 'false'}" data-actie="werk-uren" data-arg="${u}"${u > over ? OW.ruw(' data-uit') : ''}>${t.baan.uur(u)}</button>`)}</div>
      ${reden ? h`<p class="foutvak werk-reden" id="werk-baan-reden">${ico('info')}<span>${reden}</span></p>` : ''}
      <button type="button" class="knop knop--hoofd knop--groot knop--breed" data-actie="werk-start"${reden || !st.keuzeBaan ? OW.ruw(' data-uit aria-describedby="werk-baan-reden"') : ''}>${vol ? t.baan.morgen : t.baan.begin(geld(d.loonPerUur * st.keuzeUren))}</button>`;
  }

  function baanSleutel() {
    const d = st.baan, i = toestand();
    if (!d) return ['laad', !!st.baanFout];
    const nu = OW.nu();
    return ['b', JSON.stringify(d.lopend), d.urenVandaag, d.plekken, d.loonPerUur, st.keuzeBaan, st.keuzeUren, !!i.cel, !!i.zh, i.rang,
      lopendVan(d).filter(l => l.klaar <= nu).length];
  }
  function baanHtml() {
    const t = TX(), d = st.baan, i = toestand();
    if (!d) return laadHtml(t, st.baanFout, 'werk-opnieuw');
    const lopend = lopendVan(d), halen = teHalen(d);
    const bezet = lopend.length;
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--geld">${ico('zak')}</span>
        <div class="krimp"><h2 class="kaart__titel">${t.baan.kop}</h2><p class="kaart__sub">${t.baan.sub}</p></div>
        <span class="chip werk-loon">${t.baan.loonPerUur(geld(d.loonPerUur))}</span></div>
      ${lopend.map(l => dienstHtml(t, l))}
      ${halen > 0 ? h`<button type="button" class="knop knop--geld knop--groot knop--breed werk-ophalen" data-actie="werk-ophalen">${ico('zak')}${t.baan.ophalen(geld(halen))}</button>` : ''}
      ${vrijePlek(d) ? h`${bezet ? h`<p class="werk-label werk-tweede">${t.baan.tweedePlek}</p>` : ''}${baanKiesHtml(t, d, i)}` : ''}
      <div class="meter__rij werk-uren"><span>${t.baan.vandaag(d.urenVandaag, d.urenPerDag)}</span><b>${t.baan.plekken(bezet, d.plekken)}</b></div>
      <span class="meter meter--dun meter--geld" style="--w:${Math.min(1, d.urenVandaag / d.urenPerDag)}"><i></i></span>
      <details class="werk-meer"><summary>${ico('pijl-r', 'ico ico--s werk-meer__pijl')}${t.baan.lid}</summary>
        <p class="kleur-2">${t.baan.lidZin}</p>
        ${lidTabel(t.baan.lid, [[t.baan.lidRijKort, tr => String(regels('lid').baantjes[tr])]], t.lidNamen, t.jij, t.wat)}</details>`;
  }

  // ---------------------------------------------------------------- dealen
  function producten(d) { return Object.keys(d.prijzen).sort(); }
  function kiesProduct(d) {
    const open = producten(d).filter(p => d.prijzen[p].open);
    if (st.product && open.includes(st.product)) return st.product;
    const met = open.filter(p => d.voorraad[p] && d.voorraad[p].aantal > 0);
    st.product = (met.length ? met[met.length - 1] : open[open.length - 1]) || null;
    return st.product;
  }

  function dealSleutel() {
    const d = st.deal, i = toestand();
    if (i.rang < DEAL_RANG) return ['slot', i.rang, i.xp];
    if (!d) return ['laad', !!st.dealFout];
    return ['d', d.uur.van, JSON.stringify(d.prijzen), JSON.stringify(d.voorraad), d.wachtTot || 0, (d.wachtTot || 0) > OW.nu(), st.product, st.aantal,
      i.energie >= d.energie, !!i.cel, !!i.zh, i.zwart, JSON.stringify(st.laatste)];
  }
  function dealHtml() {
    const t = TX(), i = toestand();
    if (i.rang < DEAL_RANG) {
      return h`<div class="kaart__kop"><span class="rij__icoon">${ico('handel')}</span><div class="krimp"><h2 class="kaart__titel">${t.deal.kop}</h2><p class="kaart__sub">${t.deal.sub}</p></div></div>
        ${slotKaart(t.deal.slot, DEAL_RANG)}`;
    }
    const d = st.deal;
    if (!d) return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--zwart">${ico('handel')}</span><div class="krimp"><h2 class="kaart__titel">${t.deal.kop}</h2></div></div>${laadHtml(t, st.dealFout, 'werk-opnieuw')}`;
    const p = kiesProduct(d);
    const pr = d.prijzen[p];
    const v = d.voorraad[p] || { aantal: 0, kost: 0 };
    const gem = v.aantal ? v.kost / v.aantal : 0;
    const ruimte = d.voorraadMax - v.aantal;
    if (st.aantal > Math.max(1, ruimte)) st.aantal = Math.max(1, ruimte);
    const n = Math.max(1, Math.min(st.aantal, ruimte || 1));
    const kosten = pr.groothandel * n;
    const verkoopN = Math.min(d.perRonde, v.aantal);
    const wacht = (d.wachtTot || 0) > OW.nu() ? d.wachtTot : 0;
    const blok = i.cel ? h`${t.redenen.cel} ${OW.tot(i.cel)}.` : i.zh ? h`${t.redenen.ziekenhuis} ${OW.tot(i.zh)}.` : i.energie < d.energie ? t.redenen.energie(i.energie, d.energie) : '';
    const buurten = d.buurten.map(b => [b, pr.straat[b]]);
    const top = Math.max(...buurten.map(x => x[1]));
    const delen = ['ams', 'utr', 'rdam'];
    const L = regels('tijden');
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--zwart">${ico('handel')}</span>
        <div class="krimp"><h2 class="kaart__titel">${t.deal.kop}</h2><p class="kaart__sub">${t.deal.sub}</p></div>
        <span class="chip deal-uur">${ico('klok')}<span class="vh">${t.deal.nieuwOver} </span>${OW.tot(d.uur.tot)}</span></div>

      <div class="werk-label" id="deal-prod-l">${t.deal.product}</div>
      <div class="deal-producten" role="radiogroup" aria-labelledby="deal-prod-l">${producten(d).map(id => {
        const x = d.prijzen[id], vr = d.voorraad[id];
        if (!x.open) return h`<span class="deal-prod is-op-slot">${ico('slot', 'ico ico--s')}<span class="deal-prod__naam">${t.deal.producten[id]}</span><small>${t.baan.opSlot(rangNaam(Math.max(x.vanafRang, DEAL_RANG)))}</small></span>`;
        return h`<button type="button" class="deal-prod${id === p ? ' is-gekozen' : ''}" role="radio" aria-checked="${id === p ? 'true' : 'false'}" data-actie="deal-product" data-arg="${id}">
          ${ico(PROD_ICO[id] || 'pakket')}<span class="deal-prod__naam">${t.deal.producten[id]}</span><small>${vr ? t.deal.opVoorraad(vr.aantal) : t.deal.perStuk(stuk(x.groothandel))}</small></button>`;
      })}</div>

      <div class="deal-groot">
        <div class="stat"><span class="stat__label">${t.deal.groothandel}</span><span class="stat__getal getal">${stuk(pr.groothandel)}</span><span class="stat__extra">${t.deal.prijzenUur}</span></div>
        <div class="stat"><span class="stat__label">${t.deal.voorraad}</span><span class="stat__getal getal">${t.deal.voorraadTekst(v.aantal, d.voorraadMax)}</span>
          <span class="stat__extra">${v.aantal ? t.deal.ingekocht(geld(v.kost, 'kosten')) : t.deal.leeg}</span></div>
      </div>
      <div class="deal-koop">
        <div class="stapper" role="group" aria-label="${t.deal.aantal}">
          <button type="button" data-actie="deal-aantal" data-arg="-10" aria-label="${t.deal.minder}">${ico('min')}</button>
          <output aria-live="polite">${n}</output>
          <button type="button" data-actie="deal-aantal" data-arg="10" aria-label="${t.deal.meer}">${ico('plus')}</button></div>
        <button type="button" class="knop krimp deal-koopknop" data-actie="deal-inkoop"${ruimte <= 0 || kosten > i.zwart || i.cel || i.zh ? OW.ruw(' data-uit aria-describedby="deal-koop-r"') : ''}>${t.deal.inkopen(n, geld(kosten, 'kosten'))}</button>
        ${v.aantal ? h`<button type="button" class="knop knop--stil knop--klein" data-actie="deal-terug" title="${t.deal.terugUitleg}">${t.deal.terug(Math.min(n, v.aantal))}</button>` : ''}
      </div>
      ${ruimte <= 0 ? h`<p class="kleur-2 deal-r" id="deal-koop-r">${t.redenen.vol(d.voorraadMax)}</p>` : kosten > i.zwart ? h`<p class="kleur-2 deal-r" id="deal-koop-r">${t.redenen.geld(geld(kosten - i.zwart, 'kosten'))}</p>` : ''}

      <div class="deal-straat-kop"><h3 class="werk-label">${t.deal.buurten}</h3><span class="kleur-2">${t.deal.buurtenSub(d.perRonde, d.energie)}</span></div>
      ${st.laatste ? h`<p class="deal-laatste deal-laatste--${st.laatste.opgepakt ? 'mis' : 'goed'}" data-k="l${st.laatste.n}">${ico(st.laatste.opgepakt ? 'boeien' : 'vink')}<span><b>${t.deal.laatste}: </b>${st.laatste.opgepakt ? t.deal.laatsteGepakt(t.deal.buurtNamen[st.laatste.buurt]) : t.deal.laatsteGoed(st.laatste.aantal, t.deal.buurtNamen[st.laatste.buurt], geld(st.laatste.bedrag, 'bezit'))}</span>
        ${st.laatste.opgepakt ? h`<a class="link" href="/game/bajes" data-nav>${t.deal.naarBajes}</a>` : ''}</p>` : ''}
      ${wacht ? h`<p class="deal-wacht teller teller--lang">${ico('klok', 'ico ico--s')}${t.deal.wacht} ${OW.tot(wacht)}</p>` : ''}
      ${blok ? h`<p class="foutvak werk-reden" id="deal-blok">${ico('info')}<span>${blok}</span></p>` : !v.aantal ? h`<p class="tipvak deal-tip">${ico('info')}<span class="tipvak__tekst">${t.deal.geenVoorraad(t.deal.producten[p])}</span></p>` : ''}
      <div class="deal-delen">${delen.map(dl => h`<div class="deal-deel"><h4 class="deal-deel__kop"><i class="deal-stip deal-stip--${dl}" aria-hidden="true"></i>${t.deal.stadsdelen[dl]}</h4>
        <ul class="lijst deal-buurten" role="list">${buurten.filter(([b]) => BUURT_DEEL[b] === dl).map(([b, prijs]) => {
          const best = prijs === top;
          const marge = gem ? Math.round((prijs / gem - 1) * 100) : null;
          const kan = verkoopN > 0 && !wacht && !blok;
          return h`<li class="deal-buurt${best ? ' is-best' : ''}"><span class="deal-buurt__naam">${t.deal.buurtNamen[b]}${best ? h`<span class="chip chip--geld chip--klein">${t.deal.beste}</span>` : ''}</span>
            <span class="deal-buurt__prijs"><b class="getal">${stuk(prijs)}</b>${marge != null ? h`<small class="${marge >= 0 ? 'kleur-geld' : 'kleur-gezocht'}">${marge >= 0 ? t.deal.marge('+' + marge + '%') : t.deal.onder}</small>` : ''}</span>
            <button type="button" class="knop knop--klein" data-actie="deal-verkoop" data-arg="${b}" aria-label="${t.deal.verkoopLabel(verkoopN || d.perRonde, t.deal.buurtNamen[b], geld(prijs * (verkoopN || d.perRonde), 'bezit'))}"${kan ? '' : OW.ruw(' data-uit')}>${t.deal.verkoop(verkoopN || d.perRonde)}</button></li>`;
        })}</ul></div>`)}</div>
      <p class="werk-risico">${ico('gezocht', 'ico ico--s')}<span>${t.deal.risico}</span></p>
      <details class="werk-meer"><summary>${ico('pijl-r', 'ico ico--s werk-meer__pijl')}${t.deal.lid}</summary>
        ${lidTabel(t.deal.lid, [[t.deal.lidRijKort, tr => duur(L.duur('dealRonde', tr))]], t.lidNamen, t.jij, t.wat)}</details>`;
  }

  // ---------------------------------------------------------------- acties
  // Eén verzoek tegelijk per soort actie: een tweede tik terwijl het eerste verzoek loopt, of de tweede helft van een
  // dubbele tik vlak na het antwoord (400 ms), doet niets: geen dubbele invoer en geen foutmelding over de stand die het
  // eerste verzoek net veranderde.
  const loopt = new Set();
  const eenTegelijk = (naam, fn) => async (...a) => {
    if (loopt.has(naam)) return;
    loopt.add(naam);
    try { return await fn(...a); } finally { setTimeout(() => loopt.delete(naam), 400); }
  };
  async function start() {
    const t = TX(), d = st.baan;
    if (!d || !st.keuzeBaan) return;
    const i = toestand();
    if (i.cel || i.zh) { geluid('fout'); OW.meld({ soort: 'fout', titel: i.cel ? t.redenen.cel + ' ' + OW.tijd.duur(i.cel - OW.nu()) : t.redenen.ziekenhuis + ' ' + OW.tijd.duur(i.zh - OW.nu()) }); return; }
    try {
      const a = await OW.api.post('/api/klusje/start', { baantje: st.keuzeBaan, uren: st.keuzeUren });
      st.baan = a;
      if (a.betaald && a.betaald.length) geluid('geld-erbij'); else geluid('bevestiging');
      OW.meld({ soort: 'info', titel: t.baan.meldGestart(t.baan.namen[a.gestart.baantje], OW.tijd.klok(a.gestart.klaar)), ico: 'klok' });
    } catch (e) { geluid('fout'); OW.meld({ soort: 'fout', titel: foutTekst(e, t) }); haalBaan(); }
  }
  async function ophalen() {
    const t = TX();
    try {
      const a = await OW.api.post('/api/klusje/ophalen', {});
      st.baan = a;
      const som = (a.betaald || []).reduce((s, b) => s + b.loon, 0);
      geluid('geld-erbij');
      OW.meld({ soort: 'winst', titel: t.baan.meldOpgehaald(geld(som, 'bezit')), ico: 'bank' });
    } catch (e) { geluid('fout'); OW.meld({ soort: 'fout', titel: foutTekst(e, t) }); haalBaan(); }
  }
  function vraagStop(id, el) {
    const t = TX(), l = lopendVan(st.baan).find(x => String(x.id) === String(id));
    if (!l) return;
    const krijg = verdiendNu(l);
    OW.venster({
      vorm: 'midden', titel: t.baan.vraagStop, uitleg: t.baan.vraagStopZin(geld(krijg, 'bezit'), geld(l.loon - krijg)), opener: el, veilig: 1,
      knoppen: [
        { tekst: t.baan.stopKnop(geld(krijg, 'bezit')), soort: 'gevaar', actie: 'werk-stop-ja', arg: String(l.id) },
        { tekst: t.baan.doorwerken, soort: 'stil' }
      ]
    });
  }
  async function stop(id) {
    const t = TX();
    try {
      const a = await OW.api.post('/api/klusje/stoppen', { id: +id });
      st.baan = a;
      const bedrag = a.gestopt ? a.gestopt.loon : (a.betaald || []).reduce((s, b) => s + b.loon, 0);
      if (bedrag > 0) geluid('geld-erbij');
      OW.meld({ soort: 'winst', titel: t.baan.meldGestopt(geld(bedrag, 'bezit')), ico: 'bank' });
    } catch (e) { geluid('fout'); OW.meld({ soort: 'fout', titel: foutTekst(e, t) }); haalBaan(); }
  }

  async function inkoop(el) {
    const t = TX(), d = st.deal, i = toestand();
    const p = st.product;
    if (!d || !p) return;
    const v = d.voorraad[p] || { aantal: 0 };
    const n = Math.max(1, Math.min(st.aantal, d.voorraadMax - v.aantal));
    const kosten = d.prijzen[p].groothandel * n;
    if (d.voorraadMax - v.aantal <= 0) { geluid('fout'); OW.meld({ soort: 'fout', titel: t.redenen.vol(d.voorraadMax) }); return; }
    if (kosten > i.zwart) { geluid('fout'); OW.meld({ soort: 'fout', titel: t.redenen.geld(geld(kosten - i.zwart, 'kosten')) }); return; }
    if (i.cel || i.zh) { geluid('fout'); OW.meld({ soort: 'fout', titel: (i.cel ? t.redenen.cel : t.redenen.ziekenhuis) + ' ' + OW.tijd.duur((i.cel || i.zh) - OW.nu()) }); return; }
    try {
      const a = await OW.api.post('/api/dealen/inkoop', { product: p, aantal: n });
      st.deal = a;
      geluid('bevestiging');
      OW.meld({ soort: 'info', titel: t.deal.meldGekocht(a.gekocht.aantal, t.deal.producten[p], geld(a.gekocht.totaal, 'kosten')), ico: 'handel' });
    } catch (e) { geluid('fout'); OW.meld({ soort: 'fout', titel: foutTekst(e, t) }); haalDeal(); }
  }
  async function terug() {
    const t = TX(), d = st.deal, p = st.product;
    if (!d || !p) return;
    const v = d.voorraad[p];
    if (!v) return;
    try {
      const a = await OW.api.post('/api/dealen/terug', { product: p, aantal: Math.min(st.aantal, v.aantal) });
      st.deal = a;
      if (a.terug.bedrag > 0) geluid('geld-erbij');
      OW.meld({ soort: 'info', titel: t.deal.meldTerug(a.terug.aantal, geld(a.terug.bedrag, 'bezit')), ico: 'handel' });
    } catch (e) { geluid('fout'); OW.meld({ soort: 'fout', titel: foutTekst(e, t) }); haalDeal(); }
  }
  async function verkoop(buurt) {
    const t = TX(), d = st.deal, p = st.product, i = toestand();
    if (!d || !p) return;
    const v = d.voorraad[p];
    const wacht = (d.wachtTot || 0) > OW.nu() ? d.wachtTot : 0;
    let reden = null;
    if (!v || !v.aantal) reden = t.deal.geenVoorraad(t.deal.producten[p]);
    else if (i.cel) reden = t.redenen.cel + ' ' + OW.tijd.duur(i.cel - OW.nu()) + '.';
    else if (i.zh) reden = t.redenen.ziekenhuis + ' ' + OW.tijd.duur(i.zh - OW.nu()) + '.';
    else if (wacht) reden = t.deal.wacht + ' ' + OW.tijd.duur(wacht - OW.nu()) + '.';
    else if (i.energie < d.energie) reden = t.redenen.energie(i.energie, d.energie);
    if (reden) { geluid('fout'); OW.meld({ soort: 'fout', titel: reden }); return; }
    try {
      const a = await OW.api.post('/api/dealen/verkoop', { product: p, buurt, aantal: Math.min(d.perRonde, v.aantal) });
      st.deal = a;
      const r = a.ronde;
      st.laatste = { n: (st.laatste ? st.laatste.n : 0) + 1, opgepakt: r.opgepakt, buurt: r.buurt, aantal: r.aantal, bedrag: r.bedrag };
      if (r.opgepakt) {
        geluid('fout');
        OW.meld({ soort: 'verlies', titel: t.deal.meldGepakt, tekst: t.deal.gepaktTekst(Math.max(1, Math.round(((r.cel && r.cel.duurS) || 60) / 60))), ico: 'boeien', naar: '/game/bajes' });
      } else {
        geluid('geld-erbij');
        OW.meld({ soort: 'winst', titel: t.deal.meldVerkocht(geld(r.bedrag, 'bezit'), t.deal.buurtNamen[r.buurt]), ico: 'zak' });
      }
    } catch (e) {
      geluid('fout');
      if (e && e.code === 'wacht' && e.lijf && e.lijf.tot && st.deal) st.deal = Object.assign({}, st.deal, { wachtTot: e.lijf.tot });
      OW.meld({ soort: 'fout', titel: foutTekst(e, t) });
      haalDeal();
    }
  }

  // ---------------------------------------------------------------- de pagina
  let opening = 0;
  OW.pagina('straat-werk', {
    pad: ['/game/straat/werk'], titel: 'Werk',
    bouw(root, p) {
      const t = TX();
      const mijn = ++opening;
      OW.morph(root, h`<div class="werk">
        ${sfeerHtml('werk', { titel: t.titel, zin: t.zin, chips: 'werk-chips' })}
        <div class="werk-raster">
          <section class="kaart werk-baan" aria-label="${t.baan.kop}" data-vak="werk-baan"></section>
          <section class="kaart werk-deal" aria-label="${t.deal.kop}" data-vak="werk-deal"></section>
        </div></div>`.html);
      OW.naTekenen(() => tekenSfeer(root));
      haalBaan();
      if (toestand().rang >= DEAL_RANG) haalDeal();

      p.vak('werk-chips', () => {
        const d = st.baan, nu = OW.nu();
        const l = lopendVan(d);
        return [!!d, l.map(x => x.klaar).join(','), l.some(x => x.klaar <= nu), st.deal ? st.deal.uur.tot : 0];
      }, () => {
        const d = st.baan, nu = OW.nu(), l = lopendVan(d), c = t.beeldChip;
        const delen = [];
        if (d) {
          if (l.some(x => x.klaar <= nu)) delen.push(h`<span class="chip chip--geld">${ico('zak')}${c.klaar}</span>`);
          else if (l.length) delen.push(h`<span class="chip">${ico('klok')}${c.loopt(OW.tijd.klok(Math.min(...l.map(x => x.klaar))))}</span>`);
          else delen.push(h`<span class="chip">${ico('zak')}${c.vrij}</span>`);
        }
        if (st.deal) delen.push(h`<span class="chip">${ico('handel')}<span>${c.uur} ${OW.tot(st.deal.uur.tot)}</span></span>`);
        return h`${delen}`;
      });
      p.vak('werk-baan', baanSleutel, baanHtml);
      p.vak('werk-deal', dealSleutel, dealHtml);

      // de prijsstand van het volgende uur ophalen zodra het uur om is (één keer)
      const uit = OW.klok.op(nu => {
        if (mijn !== opening || !root.isConnected) { uit(); return; }
        if (st.deal && nu >= st.deal.uur.tot + 500 && st.haalUur !== st.deal.uur.tot) { st.haalUur = st.deal.uur.tot; haalDeal(); }
        for (const el of root.querySelectorAll('[data-verdiend]')) {
          const l = lopendVan(st.baan).find(x => String(x.id) === el.getAttribute('data-verdiend'));
          if (!l) continue;
          const s = TX().baan.verdiend(geld(verdiendNu(l), 'bezit'));
          if (el.textContent !== s) el.textContent = s;
        }
      });

      p.actie('werk-opnieuw', () => { haalBaan(); if (toestand().rang >= DEAL_RANG) haalDeal(); });
      p.actie('werk-baan', arg => { st.keuzeBaan = arg; OW.na(false); });
      p.actie('werk-uren', arg => {
        const d = st.baan; if (!d) return;
        const over = Math.max(0, d.urenPerDag - d.urenVandaag);
        if (+arg > over) { geluid('fout'); OW.meld({ soort: 'fout', titel: over ? t.baan.teVeelUren(over) : t.baan.plafondVol + ' ' + OW.tijd.duur(d.volgendeDag - OW.nu()) + '.' }); return; }
        st.keuzeUren = +arg; OW.na(false);
      });
      const startEen = eenTegelijk('baan', start), ophalenEen = eenTegelijk('baan', ophalen), stopEen = eenTegelijk('baan', stop);
      const inkoopEen = eenTegelijk('voorraad', inkoop), terugEen = eenTegelijk('voorraad', terug), verkoopEen = eenTegelijk('straat', verkoop);
      p.actie('werk-start', () => startEen());
      p.actie('werk-ophalen', () => ophalenEen());
      p.actie('werk-stop', (id, el) => vraagStop(id, el));
      p.actie('werk-stop-ja', id => stopEen(id));
      p.actie('deal-product', arg => { st.product = arg; OW.na(false); });
      p.actie('deal-aantal', arg => {
        const d = st.deal; if (!d) return;
        const v = d.voorraad[st.product] || { aantal: 0 };
        const max = Math.max(1, d.voorraadMax - v.aantal);
        let n = st.aantal + (+arg);
        if (+arg < 0 && st.aantal <= 10) n = 1;
        if (+arg > 0 && st.aantal === 1) n = 10;
        st.aantal = Math.max(1, Math.min(max, n));
        OW.na(false);
      });
      p.actie('deal-inkoop', (a, el) => inkoopEen(el));
      p.actie('deal-terug', () => terugEen());
      p.actie('deal-verkoop', b => verkoopEen(b));
    }
  });
})(globalThis);
