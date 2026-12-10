/* mg/teken/talk.js (M1-12): het beeld van Gesprek (logica in gedeeld/mg/talk.js).
 *
 * Een café bij avond. Jij zit links in beeld (van opzij, over je schouder), je gesprekspartner rechts met een gezicht dat
 * past bij hoe hij erin zit. Onder het beeld een tekstballon met wat hij zegt en hoe hij zich voelt, een balk met de
 * antwoordtijd en drie antwoorden als knoppen op het scherm (ook 1, 2 en 3 op het toetsenbord). Na je keuze kleurt je
 * antwoord groen of rood, het goede antwoord krijgt een groene rand, zijn gezicht verandert en de ballon zegt waarom.
 *
 * Mensen komen alleen uit Persoon: jij uit de sprites van het raamwerk (je eigen personage), de gesprekspartner uit
 * Persoon.beeldNu (buste, per stemming) met een vaste andere persoon (Persoon.willekeurig op een vast zaad). Alles wordt in
 * voorbereid gemaakt, ook de knoppen; tijdens het spelen verandert alleen tekst en klasse als de ronde wisselt.
 * Tekenen: lagen vooraf; per beeld alleen wat beweegt (de tijdbalk) en bij een wissel het hele doek. Eén licht van
 * linksboven, harde schaduw in twee tinten, geen verloop, filter of vervaging.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk en css-waarden (translate(-50%)), geen spelerstekst
// tekst-check: uitzondering-bestand streepje namen van css-variabelen (--lijn-sterk), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.talk) return;
  const L = w.OW.mg.talk;

  const B = 360, H = 640;
  const SCENE = { y: 72, h: 248 };                 // het beeld met jullie twee
  const JIJ = { x: 70, y: 470, h: 330 };           // anker tussen de voeten (buiten beeld), lengte
  const HIJ = { x: 250, onder: SCENE.y + SCENE.h, h: 232 };
  const TIJD = { x: 16, y: 404, b: B - 32, h: 8 };
  const ZAAD_PARTNER = 1189;

  // ---- beeld: het palet van deze scène ----
  const MUUR = { l: '#3A2A26', b: '#2E211E', s: '#241A18', d: '#1A1312', o: '#110C0B' };
  const LAMBRI = { l: '#5A4130', b: '#4A3527', s: '#3A2A1F', d: '#2A1E16', o: '#1C140E' };
  const RAAMK = { l: '#2E4A66', b: '#223A52', s: '#1A2D40', d: '#12202E', o: '#0A131B' };
  const TAFEL = { l: '#7A5A3E', b: '#654A33', s: '#4E3927', d: '#38291C', o: '#241A12' };
  const LAMP = '#FFD98A';
  const SLAGSCHADUW = '#0A0F13';
  const NACHT = { diep: '#0A1115', vlak: '#152129', vlak2: '#1C2B35', vlak3: '#243642', tekst: '#EEF0EA', tekst2: '#AAB7BC',
    messing: '#E9B949', opMessing: '#1D1505', geld: '#8EE3A8', gezocht: '#F7716A', lijn: '#3A4F5C', invoer: '#6C8591' };

  let K = null, gezichten = null, dom = null, vorigeSleutel = '', vorigeMaat = '', vorigeDoek = 0, vorigeBalk = -1;

  function tokens() {
    const root = w.document.documentElement, cs = w.getComputedStyle(root);
    const font = (cs.getPropertyValue('--f-tekst') || '').trim() || 'system-ui, sans-serif';
    if (root.getAttribute('data-thema') === 'dag') return Object.assign({ font }, NACHT);   // het doek is altijd een avondbeeld
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return { font, diep: v('--bg-diep', NACHT.diep), vlak: v('--vlak', NACHT.vlak), vlak2: v('--vlak-2', NACHT.vlak2), vlak3: v('--vlak-3', NACHT.vlak3),
      tekst: v('--tekst', NACHT.tekst), tekst2: v('--tekst-2', NACHT.tekst2), messing: v('--messing', NACHT.messing),
      opMessing: v('--op-messing', NACHT.opMessing), geld: v('--geld', NACHT.geld), gezocht: v('--gezocht', NACHT.gezocht),
      lijn: v('--lijn-sterk', NACHT.lijn), invoer: v('--lijn-invoer', NACHT.invoer) };
  }

  function blok(g, x, y, b, h, Lk, slag) {
    if (slag) { g.fillStyle = SLAGSCHADUW; g.fillRect(x + slag, y + slag, b, h); }
    g.fillStyle = Lk.o; g.fillRect(x - 1, y - 1, b + 2, h + 2);
    g.fillStyle = Lk.b; g.fillRect(x, y, b, h);
    const band = Math.max(2, Math.round(b * 0.24));
    g.fillStyle = Lk.s; g.fillRect(x + b - band, y, band, h);
    g.fillStyle = Lk.d; g.fillRect(x, y + h - 2, b, 2);
    g.fillStyle = Lk.l; g.fillRect(x, y, b - band, 2); g.fillRect(x, y, 2, h - 2);
  }

  function tekenCafe(g) {
    g.fillStyle = K.diep; g.fillRect(0, 0, B, H);
    // muur, raam met de stad bij nacht, lambrisering
    const y0 = SCENE.y, y1 = SCENE.y + SCENE.h;
    g.fillStyle = MUUR.b; g.fillRect(0, y0, B, SCENE.h);
    blok(g, 118, y0 + 22, 214, 120, RAAMK, 6);
    g.fillStyle = '#0E1824'; g.fillRect(126, y0 + 30, 198, 104);
    const gevels = [[126, 70], [160, 52], [192, 84], [236, 60], [270, 76], [300, 58]];
    for (const [gx, gh] of gevels) {
      g.fillStyle = '#16222E'; g.fillRect(gx, y0 + 134 - gh, 30, gh);
      g.fillStyle = '#F2C66A';
      for (let r = 0; r < gh - 16; r += 14) for (let c = 0; c < 2; c++) if ((gx + r + c * 7) % 3) g.fillRect(gx + 6 + c * 12, y0 + 142 - gh + r, 5, 6);
    }
    g.fillStyle = RAAMK.s; g.fillRect(224, y0 + 30, 4, 104);
    blok(g, 0, y0 + 150, B, y1 - y0 - 150, LAMBRI);
    for (let x = 30; x < B; x += 60) { g.fillStyle = LAMBRI.d; g.fillRect(x, y0 + 160, 2, y1 - y0 - 160); g.fillStyle = LAMBRI.l; g.fillRect(x + 2, y0 + 160, 1, y1 - y0 - 160); }
    // hanglamp
    g.fillStyle = MUUR.d; g.fillRect(70, y0, 2, 28);
    g.fillStyle = LAMBRI.o; g.beginPath(); g.moveTo(54, y0 + 40); g.lineTo(88, y0 + 40); g.lineTo(78, y0 + 26); g.lineTo(64, y0 + 26); g.closePath(); g.fill();
    g.fillStyle = LAMP; g.fillRect(60, y0 + 40, 22, 3);
    // rand onder het beeld
    g.fillStyle = K.lijn; g.fillRect(0, y1, B, 1);
  }

  function tekenTafel(g) {
    const y1 = SCENE.y + SCENE.h;
    g.fillStyle = SLAGSCHADUW; g.fillRect(0, y1 - 30, B, 4);
    blok(g, -4, y1 - 26, B + 8, 26, TAFEL);
    // twee kopjes op tafel
    for (const [cx, kl] of [[150, '#E8E2D2'], [204, '#E8E2D2']]) {
      g.fillStyle = SLAGSCHADUW; g.fillRect(cx + 3, y1 - 40, 18, 14);
      g.fillStyle = '#9A9284'; g.fillRect(cx - 1, y1 - 43, 20, 17);
      g.fillStyle = kl; g.fillRect(cx, y1 - 42, 18, 15);
      g.fillStyle = '#B8B0A0'; g.fillRect(cx + 13, y1 - 42, 5, 15);
      g.fillStyle = '#5A3A22'; g.fillRect(cx + 2, y1 - 42, 14, 3);
    }
  }

  function tekenKop(g) {
    g.fillStyle = K.diep; g.fillRect(0, 0, B, SCENE.y);
    g.fillStyle = K.tekst2;
    g.font = `600 13px ${K.font}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Kies wat past bij hoe hij zich voelt', B / 2, 54);
    g.font = `400 12px ${K.font}`;
    g.fillText('Toets 1, 2 of 3, of tik op een antwoord', B / 2, 620);
  }

  function pips(g, st) {
    const n = st.rondes, r = 7, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 24;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAGSCHADUW; g.fillRect(x - r + 2, y - r + 2, 2 * r, 2 * r);
      g.fillStyle = !u ? (i === st.ronde ? K.messing : K.vlak3) : u === 'raak' ? K.geld : K.gezocht;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }

  // ---------------------------------------------------------------- DOM: ballon en knoppen boven het doek (vooraf gemaakt)
  function maakDom(tk) {
    const d = w.document, veld = tk.doek.canvas.parentElement;
    const laag = d.createElement('div');
    laag.className = 'mg-talk';
    Object.assign(laag.style, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', pointerEvents: 'none',
      fontFamily: K.font, color: K.tekst });
    const ballon = d.createElement('div');
    ballon.setAttribute('aria-live', 'polite');
    Object.assign(ballon.style, { position: 'absolute', left: '4.4%', right: '4.4%', top: `${(SCENE.y + SCENE.h + 10) / H * 100}%`,
      minHeight: `${62 / H * 100}%`, boxSizing: 'border-box', padding: '0.5em 0.8em', borderRadius: '0.6em', background: K.vlak2,
      border: `1px solid ${K.lijn}`, boxShadow: `0.25em 0.25em 0 ${SLAGSCHADUW}` });
    const punt = d.createElement('div');
    Object.assign(punt.style, { position: 'absolute', right: '22%', top: '-0.55em', width: '1em', height: '1em', background: K.vlak2,
      borderLeft: `1px solid ${K.lijn}`, borderTop: `1px solid ${K.lijn}`, transform: 'rotate(45deg)' });
    const kop = d.createElement('div');
    Object.assign(kop.style, { display: 'flex', alignItems: 'center', gap: '0.5em', fontSize: '0.86em', color: K.tekst2, lineHeight: '1.3' });
    const chip = d.createElement('span');
    Object.assign(chip.style, { padding: '0.05em 0.55em', borderRadius: '999px', fontWeight: '600', background: K.vlak3, color: K.messing });
    const wie = d.createElement('span');
    kop.append(chip, wie);
    const zin = d.createElement('p');
    Object.assign(zin.style, { margin: '0.15em 0 0', fontSize: '1.06em', fontWeight: '600', lineHeight: '1.3' });
    ballon.append(punt, kop, zin);
    const knoppen = [];
    for (let i = 0; i < 3; i++) {
      const k = d.createElement('button');
      k.type = 'button';
      k.tabIndex = -1;                                  // toetsen gaan via 1, 2 en 3 (de knop heeft geen eigen klik)
      k.setAttribute('data-mg-waarde', String(i));
      k.className = 'mg-talk-knop';
      Object.assign(k.style, { position: 'absolute', left: '4.4%', right: '4.4%', top: `${(418 + i * 46) / H * 100}%`, height: `${41 / H * 100}%`,
        display: 'flex', alignItems: 'center', gap: '0.6em', padding: '0 0.7em', boxSizing: 'border-box', textAlign: 'left',
        borderRadius: '0.5em', border: `2px solid ${K.invoer}`, background: K.vlak2, color: K.tekst, font: 'inherit',
        pointerEvents: 'auto', cursor: 'pointer', touchAction: 'manipulation', boxShadow: `0.2em 0.2em 0 ${SLAGSCHADUW}` });
      const nr = d.createElement('span');
      nr.textContent = String(i + 1);
      Object.assign(nr.style, { flex: '0 0 auto', width: '1.6em', height: '1.6em', borderRadius: '0.35em', display: 'grid', placeItems: 'center',
        fontWeight: '700', background: K.messing, color: K.opMessing });
      const tekst = d.createElement('span');
      Object.assign(tekst.style, { display: 'flex', flexDirection: 'column', lineHeight: '1.2', minWidth: '0' });
      const aanpak = d.createElement('strong');
      Object.assign(aanpak.style, { fontSize: '0.92em' });
      const regel = d.createElement('span');
      Object.assign(regel.style, { fontSize: '0.86em', color: K.tekst2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });
      tekst.append(aanpak, regel);
      k.append(nr, tekst);
      laag.append(k);
      knoppen.push({ k, nr, aanpak, regel });
    }
    laag.prepend(ballon);
    veld.append(laag);
    return { laag, ballon, chip, wie, zin, knoppen };
  }

  // maat van de laag gelijk aan het doek (alleen bij een verandering; leest geen layout, alleen de stijl van het doek)
  function zetMaat(tk) {
    const c = tk.doek.canvas, m = c.style.width + 'x' + c.style.height;
    if (m === vorigeMaat) return;
    vorigeMaat = m;
    dom.laag.style.width = c.style.width;
    dom.laag.style.height = c.style.height;
    dom.laag.style.fontSize = (14 * tk.doek.cssSchaal()).toFixed(2) + 'px';
  }

  // tekst en kleuren van ballon en knoppen voor deze stand
  function zetTekst(st, l) {
    const fase = st.fase;
    const terug = l && l.soort !== 'wacht' && fase !== 'ronde' ? l : null;
    const v = fase === 'ronde' ? st.vraag : terug ? terug.vraag : null;
    const zet = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    if (!v) {
      dom.chip.style.display = 'none'; zet(dom.wie, 'Je gesprekspartner'); zet(dom.zin, 'Hij kijkt je aan.');
      for (const k of dom.knoppen) k.k.style.visibility = 'hidden';
      return;
    }
    dom.chip.style.display = '';
    zet(dom.chip, v.woord);
    if (terug) {
      const goed = terug.soort === 'raak';
      zet(dom.wie, goed ? 'Goed gelezen' : `Beter: ${v.aanpak.toLowerCase()}`);
      dom.wie.style.color = goed ? K.geld : K.tekst;
      zet(dom.zin, goed ? v.reactie.goed : terug.soort === 'tijd' ? `Te lang gewacht. ${v.reactie.fout}` : v.reactie.fout);
      dom.zin.style.color = goed ? K.geld : K.gezocht;
    } else {
      zet(dom.wie, 'Je gesprekspartner');
      dom.wie.style.color = K.tekst2;
      zet(dom.zin, `“${v.zin}”`);
      dom.zin.style.color = K.tekst;
    }
    v.opties.forEach((o, i) => {
      const k = dom.knoppen[i];
      k.k.style.visibility = 'visible';
      zet(k.aanpak, o.aanpak);
      zet(k.regel, o.zin);
      let rand = K.invoer, achter = K.vlak2, op = '1', nr = K.messing;
      if (terug) {
        if (i === terug.goed) { rand = K.geld; nr = K.geld; }
        if (i === terug.gekozen) { achter = i === terug.goed ? 'rgba(142,227,168,0.18)' : 'rgba(247,113,106,0.18)'; if (i !== terug.goed) { rand = K.gezocht; nr = K.gezocht; } }
        if (i !== terug.goed && i !== terug.gekozen) op = '0.45';
      }
      k.k.style.borderColor = rand; k.k.style.background = achter; k.k.style.opacity = op; k.nr.style.background = nr;
      k.k.setAttribute('aria-label', `${i + 1}: ${o.aanpak}. ${o.zin}`);
    });
  }

  // tijdbalk: alleen dit stuk wordt elk beeld opnieuw getekend
  function tijdbalk(g, rest) {
    const { x, y, b, h } = TIJD;
    g.fillStyle = K.diep; g.fillRect(x - 2, y - 2, b + 6, h + 6);
    g.fillStyle = K.vlak3; g.fillRect(x, y, b, h);
    if (rest == null) return;
    const vol = Math.round(b * rest);
    g.fillStyle = rest > 0.25 ? K.messing : K.gezocht;
    g.fillRect(x, y, vol, h);
    g.fillStyle = SLAGSCHADUW; g.fillRect(x + 2, y + h, vol, 2);
  }

  function scene(g, tk, st, l) {
    g.drawImage(tk.laag('cafe'), 0, 0, B, H);
    const terug = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
    const v = st.fase === 'ronde' ? st.vraag : terug ? terug.vraag : null;
    const stemming = terug ? (terug.soort === 'raak' ? 'blij' : 'boos') : v ? v.gezicht : 'rustig';
    const ls = tk.laag('cafe').width / B;
    g.save();
    g.beginPath(); g.rect(0, SCENE.y, B, SCENE.h); g.clip();
    // hij: buste uit Persoon, onderkant op de tafel
    const bm = gezichten[stemming] || gezichten.rustig;
    if (bm) {
      const hb = HIJ.h, wb = Math.round(hb * bm.width / bm.height);
      g.fillStyle = SLAGSCHADUW; g.globalAlpha = 0.5; g.fillRect(HIJ.x - wb / 2 + 10, HIJ.onder - hb + 40, wb - 20, hb); g.globalAlpha = 1;
      g.drawImage(bm, Math.round(HIJ.x - wb / 2), HIJ.onder - hb + 6, wb, hb);
    }
    // jij: van opzij, over je schouder (je eigen personage uit de sprites van het raamwerk)
    if (tk.persoon) tk.persoon.teken(g, 'zij:0', JIJ.x, JIJ.y, JIJ.h);
    g.drawImage(tk.laag('tafel'), 0, (SCENE.y + SCENE.h - 50) * ls, B * ls, 50 * ls, 0, SCENE.y + SCENE.h - 50, B, 50);
    g.restore();
    g.drawImage(tk.laag('kop'), 0, 0, B * ls, SCENE.y * ls, 0, 0, B, SCENE.y);
    g.drawImage(tk.laag('kop'), 0, 600 * ls, B * ls, 40 * ls, 0, 600, B, 40);
    pips(g, st);
  }

  const teken = {
    voorbereid(tk) {
      K = tokens();
      vorigeSleutel = ''; vorigeMaat = ''; vorigeDoek = 0; vorigeBalk = -1;
      tk.laag('cafe', tekenCafe);
      tk.laag('tafel', tekenTafel);
      tk.laag('kop', tekenKop);
      // de gesprekspartner: dezelfde tekenaar, een vaste andere persoon; een buste per gezicht, vooraf
      const P = w.OW.Persoon;
      // de teksten zeggen "hij": het eerste zaad vanaf ZAAD_PARTNER met een mannelijk figuur dat niet jij bent
      let zaad = ZAAD_PARTNER, p = P.willekeurig(zaad, { rol: 'gesprekspartner' });
      while (p.lijf.figuur !== 'm' || (tk.persoon && P.spec(p).sleutel === tk.persoon.sleutel)) p = P.willekeurig(++zaad, { rol: 'gesprekspartner' });
      const spec = P.spec(p);
      const css = tk.doek.cssSchaal(), dpr = tk.doek.pixels().dpr;
      gezichten = {};
      for (const s of L.GEZICHTEN) gezichten[s] = P.beeldNu(spec, { beeld: 'buste', maat: Math.round(HIJ.h * css), stemming: s, dpr });
      gezichten.sleutel = spec.sleutel;
      if (dom && dom.laag.isConnected) dom.laag.remove();
      dom = maakDom(tk);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      zetMaat(tk);
      // alleen bij een wissel (ronde, fase, uitslag of een nieuwe maat van het doek) alles; anders alleen de tijdbalk
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}`;
      const doekMaat = tk.doek.canvas.width * 10000 + tk.doek.canvas.height;
      if (sleutel !== vorigeSleutel || doekMaat !== vorigeDoek) {
        vorigeSleutel = sleutel; vorigeDoek = doekMaat; vorigeBalk = -1;
        scene(g, tk, st, l);
        zetTekst(st, l);
      }
      const rest = spel.rest(t);
      const r = rest == null ? -2 : Math.round(rest * TIJD.b);
      if (r !== vorigeBalk) { vorigeBalk = r; tijdbalk(g, rest); }
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('talk', {
    titel: 'Gesprek',
    uitleg: {
      tekst: 'Kijk hoe je gesprekspartner zich voelt en kies het antwoord dat daarbij past. Bang: geruststellen. Hebberig: geld bieden. Snel antwoorden levert meer op.',
      toetsen: [['1, 2 of 3, of tik', 'antwoorden'], ['Escape of P', 'pauze']]
    },
    soort: 'keuze',
    tabel: 'talk',
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { rijen: ['zij'], hoogte: JIJ.h }
  });
})(globalThis);
