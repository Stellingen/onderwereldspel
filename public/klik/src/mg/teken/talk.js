/* mg/teken/talk.js (M1-12): het beeld van Gesprek (logica in gedeeld/mg/talk.js).
 *
 * Een bruin café aan de gracht bij avond: achter het raam de grachtenpanden met warme ramen die in het water spiegelen en
 * een lantaarn, binnen een bar met flessen in het tegenlicht, een hanglamp met een warme gloed en een tafel met koffie en
 * een kaarsje. Jij zit links in beeld (van opzij, over je schouder), je gesprekspartner rechts met een gezicht dat
 * past bij hoe hij erin zit. Onder het beeld een tekstballon met wat hij zegt en hoe hij zich voelt, een balk met de
 * antwoordtijd en drie antwoorden als knoppen op het scherm (ook 1, 2 en 3 op het toetsenbord). Na je keuze kleurt je
 * antwoord groen of rood, het goede antwoord krijgt een groene rand, zijn gezicht verandert en de ballon zegt waarom.
 *
 * Mensen komen alleen uit Persoon: jij uit de sprites van het raamwerk (je eigen personage), de gesprekspartner uit
 * Persoon.beeldNu (buste, per stemming) met een vaste andere persoon (Persoon.willekeurig op een vast zaad). Alles wordt in
 * voorbereid gemaakt, ook de knoppen; tijdens het spelen verandert alleen tekst en klasse als de ronde wisselt.
 * Na je antwoord reageert hij in hetzelfde beeld: hij veert op bij een goed antwoord en schudt bij een fout.
 * Tekenen: het decor (MG.decor) in lagen vooraf; per beeld alleen wat beweegt (de tijdbalk, en kort de reactie in het vak
 * van het beeld) en bij een wissel het hele doek.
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
  const JIJ = { x: 62, y: 560, h: 420 };           // anker tussen de voeten (buiten beeld), lengte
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

  // ---- jij in beweging (B2, 19 december). Rust: onderarmen op de bar, iets naar hem toe. Antwoorden: de hand komt los van de
  // bar en gaat open naar hem toe. Raak: een korte knik, de hand gaat dicht. Mis: hij leunt terug, handen open. Klaar: rechtop,
  // kin omhoog. Alleen je bovenlijf is in beeld; jij kijkt naar rechts (gespiegeld), naar hem.
  let Pb = null, Hb = null, BEW = false;
  const DUUR = { zeg: 260, raak: 340, mis: 420, klaar: 520 };
  // de bewegingen worden geregistreerd zodra OW.Persoon er is (het raamwerk en vooraf lezen persoon.rijen pas dan)
  function bewegingen() {
    if (BEW) return true;
    const P = w.OW && w.OW.Persoon, M = w.OW && w.OW.Man;
    if (!P || !P.beweging || !P.beeldOp || !M || !M.houding || !M.ankers) return false;
    Pb = P; Hb = M.houding; BEW = true;
    const A = Hb.arm, V = Hb.been, veer = (u) => w.OW.Man.tijd.veer(u, 6, 1.4), m = (a, b) => Object.assign({}, a, b);
    const BAR = { l: V(4, 6, 0), r: V(-4, 6, 0), al: A(26, 74, 'vuist'), ar: A(20, 78, 'vuist'), buig: 12, kop: -2, draai: 3 };
    const cel = { w: 0.52, h: 1.03, ax: 0.55 };
    Pb.beweging('talk-rust', { kant: 'zij', n: 1, duur: 1, cel, sleutels: [{ t: 0, h: BAR }] });
    Pb.beweging('talk-zeg', { kant: 'zij', n: 4, duur: DUUR.zeg, cel, sleutels: [
      { t: 0, h: BAR },
      { t: 0.3, h: m(BAR, { al: A(20, 84, 'los'), buig: 10 }), in: 'uitloop' },
      { t: 1, h: m(BAR, { al: A(66, 56, 'los'), buig: 16, kop: 2, draai: 7 }), in: 'aanzet' }] });
    Pb.beweging('talk-raak', { kant: 'zij', n: 3, duur: DUUR.raak, cel, sleutels: [
      { t: 0, h: m(BAR, { al: A(66, 56, 'los'), buig: 16, kop: 2, draai: 7 }) },
      { t: 0.4, h: m(BAR, { al: A(40, 76, 'vuist'), buig: 14, kop: -10 }), in: 'uitloop' },
      { t: 1, h: BAR, in: veer }] });
    Pb.beweging('talk-mis', { kant: 'zij', n: 3, duur: DUUR.mis, cel, sleutels: [
      { t: 0, h: m(BAR, { al: A(66, 56, 'los'), buig: 16, kop: 2, draai: 7 }) },
      { t: 0.35, h: m(BAR, { al: A(24, 120, 'los'), ar: A(16, 116, 'los'), buig: -4, kop: -8, draai: -4 }), in: 'uitloop' },
      { t: 1, h: m(BAR, { al: A(30, 104, 'los'), ar: A(26, 104, 'vuist'), buig: 2, kop: -6, draai: -2 }), in: 'aanUit' }] });
    Pb.beweging('talk-klaar', { kant: 'zij', n: 2, duur: DUUR.klaar, cel, sleutels: [
      { t: 0, h: BAR },
      { t: 1, h: m(BAR, { al: A(20, 70, 'vuist'), ar: A(14, 60, 'vuist'), buig: -2, kop: 6, draai: 0 }), in: 'uitloop' }] });
    return true;
  }
  const RIJ_NIEUW = ['talk-rust', 'talk-zeg', 'talk-raak', 'talk-mis', 'talk-klaar'], RIJ_OUD = ['zij', 'staan'];
  function naamJij(tk, st, l, t) {
    if (!BEW) return 'zij:0';
    const terug = l && l.soort !== 'wacht' && st.fase !== 'ronde' ? l : null;
    if (st.fase === 'klaar') return Pb.beeldOp(terug && terug.soort !== 'raak' ? 'talk-mis' : 'talk-klaar', 1e6, tk.persoon);
    if (!terug) return 'talk-rust:0';
    const ms = t - terug.t, gekozen = terug.soort !== 'tijd';
    if (gekozen && ms < DUUR.zeg) return Pb.beeldOp('talk-zeg', ms, tk.persoon);
    return Pb.beeldOp(terug.soort === 'raak' ? 'talk-raak' : 'talk-mis', ms - (gekozen ? DUUR.zeg : 0), tk.persoon);
  }
  let vorigeJij = '';

  let K = null, gezichten = null, dom = null, vorigeSleutel = '', vorigeMaat = '', vorigeDoek = 0, vorigeBalk = -1, reactieTot = 0;
  const REACTIE_MS = 420;            // zo lang reageert hij in beeld op je antwoord (veren of schudden)

  // tokens in Nacht (MG.kleuren): het doek en de ballon zijn altijd een avondbeeld, ook in thema Dag
  function tokens() {
    const k = MG.kleuren();
    return Object.assign(k, { diep: k.bgDiep, lijn: k.lijnSterk, invoer: k.lijnInvoer, font: k.fTekst });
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
    const D = MG.decor;
    g.fillStyle = K.diep; g.fillRect(0, 0, B, H);
    const y0 = SCENE.y, y1 = SCENE.y + SCENE.h;
    g.save(); g.beginPath(); g.rect(0, y0, B, SCENE.h); g.clip();
    // muur met een warme gloed
    g.fillStyle = D.lin(g, 0, y0, 0, y1, [MUUR.d, MUUR.b, MUUR.s]); g.fillRect(0, y0, B, SCENE.h);
    // het raam: buiten de gracht bij nacht
    const rx = 112, ry = y0 + 16, rb = 236, rh = 128;
    g.save(); g.beginPath(); g.rect(rx, ry, rb, rh); g.clip();
    D.lucht(g, B, ry + rh, { zaad: 8, sterren: 16, maan: { x: rx + 200, y: ry + 22, r: 8 } });
    D.skyline(g, B, { basis: ry + 54, hoog: 44, zaad: 31 });
    D.gevels(g, rx - 10, rx + rb + 10, ry + 96, { zaad: 27, hoog: 92, licht: 0.6, plint: 6 });
    D.water(g, ry + 96, B, 32);
    D.spiegel(g, ry + 96, 32, { sterkte: 0.6, golf: 1.6, zaad: 9 });
    D.lantaarn(g, rx + 34, ry + 104, { hoog: 70, kegel: false });
    D.weerschijn(g, rx + 34, ry + 104, 24, { b: 6 });
    D.regen(g, B, ry + rh, { n: 60, zaad: 4 });
    g.restore();
    blok(g, rx - 6, ry - 6, rb + 12, 6, RAAMK);
    blok(g, rx - 6, ry + rh, rb + 12, 8, RAAMK);
    blok(g, rx - 6, ry, 6, rh, RAAMK); blok(g, rx + rb, ry, 6, rh, RAAMK); blok(g, rx + rb / 2 - 3, ry, 6, rh, RAAMK);
    g.fillStyle = 'rgba(255,220,160,0.06)'; g.fillRect(rx, ry, rb, rh);
    // links: een plank met flessen in het tegenlicht
    blok(g, 6, y0 + 58, 92, 5, LAMBRI);
    const kl = ['#7A3A2A', '#2E5A3A', '#8A6A2A', '#3A4A6A', '#6A2A3A'];
    for (let i = 0; i < 6; i++) {
      const fx = 12 + i * 14, fh = 24 + (i * 7) % 10;
      g.fillStyle = kl[i % kl.length]; g.fillRect(fx, y0 + 58 - fh, 9, fh); g.fillRect(fx + 3, y0 + 58 - fh - 7, 3, 8);
      g.fillStyle = 'rgba(255,230,170,0.35)'; g.fillRect(fx + 1, y0 + 58 - fh + 3, 2, fh - 6);
    }
    D.gloed(g, 50, y0 + 44, 50, '#FFD88A', 0.2);
    // lambrisering
    blok(g, 0, y0 + 150, B, y1 - y0 - 150, LAMBRI);
    for (let x = 30; x < B; x += 60) { g.fillStyle = LAMBRI.d; g.fillRect(x, y0 + 160, 2, y1 - y0 - 160); g.fillStyle = LAMBRI.l; g.fillRect(x + 2, y0 + 160, 1, y1 - y0 - 160); }
    // hanglamp met warme gloed
    const lx = 176;
    g.fillStyle = MUUR.o; g.fillRect(lx - 1, y0, 2, 14);
    g.fillStyle = '#2A1E16'; g.beginPath(); g.moveTo(lx - 21, y0 + 28); g.lineTo(lx + 21, y0 + 28); g.lineTo(lx + 9, y0 + 12); g.lineTo(lx - 9, y0 + 12); g.closePath(); g.fill();
    g.fillStyle = LAMP; g.fillRect(lx - 15, y0 + 28, 30, 3);
    D.gloed(g, lx, y0 + 34, 130, '#FFC870', 0.3);
    D.gloed(g, lx, y0 + 30, 22, '#FFF2C8', 0.6);
    D.vignet(g, B, y1 + 60, 0.45);
    g.restore();
    // rand onder het beeld
    g.fillStyle = K.lijn; g.fillRect(0, y1, B, 1);
  }

  function tekenTafel(g) {
    const y1 = SCENE.y + SCENE.h;
    g.fillStyle = SLAGSCHADUW; g.fillRect(0, y1 - 30, B, 4);
    blok(g, -4, y1 - 26, B + 8, 26, TAFEL);
    // een kaarsje en twee kopjes op tafel
    MG.decor.gloed(g, 178, y1 - 44, 30, '#FFD88A', 0.55);
    g.fillStyle = '#E8E2D2'; g.fillRect(175, y1 - 40, 6, 12); g.fillStyle = '#FFF2C8'; g.fillRect(177, y1 - 45, 2, 4);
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
    g.fillStyle = K.tekst;
    g.font = `700 16px ${K.fKop}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Kies wat past bij hoe hij zich voelt', B / 2, 54);
    g.fillStyle = K.tekst2;
    g.font = `400 12px ${K.font}`;
    g.fillText(MG.telefoon && MG.telefoon() ? 'Tik op een antwoord' : 'Toets 1, 2 of 3, of tik op een antwoord', B / 2, 620);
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
      Object.assign(k.style, { position: 'absolute', left: '4.4%', right: '4.4%', top: `${(420 + i * 58) / H * 100}%`, height: `${52 / H * 100}%`,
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

  function scene(g, tk, st, l, dx, dy) {
    dx = dx || 0; dy = dy || 0;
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
      MG.decor.schaduw(g, HIJ.x + 8, HIJ.onder - 30, wb * 0.55, hb * 0.5, 0.45);
      g.drawImage(bm, Math.round(HIJ.x - wb / 2 + dx), Math.round(HIJ.onder - hb + 6 + dy), wb, hb);
    }
    // jij: van opzij, over je schouder (je eigen personage uit de sprites van het raamwerk)
    if (tk.persoon) tk.persoon.teken(g, vorigeJij || 'zij:0', JIJ.x, JIJ.y, JIJ.h, { spiegel: true });
    g.drawImage(tk.laag('tafel'), 0, (SCENE.y + SCENE.h - 50) * ls, B * ls, 50 * ls, 0, SCENE.y + SCENE.h - 50, B, 50);
    g.restore();
    g.drawImage(tk.laag('kop'), 0, 0, B * ls, SCENE.y * ls, 0, 0, B, SCENE.y);
    g.drawImage(tk.laag('kop'), 0, 600 * ls, B * ls, 40 * ls, 0, 600, B, 40);
    pips(g, st);
  }

  const teken = {
    voorbereid(tk) {
      bewegingen();
      K = tokens();
      vorigeSleutel = ''; vorigeMaat = ''; vorigeDoek = 0; vorigeBalk = -1;
      tk.laag('cafe', tekenCafe);
      tk.laag('tafel', tekenTafel);
      tk.laag('kop', tekenKop);
      reactieTot = 0;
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
      const jij = naamJij(tk, st, l, t), jijAnders = jij !== vorigeJij;
      vorigeJij = jij;
      if (sleutel !== vorigeSleutel || doekMaat !== vorigeDoek) {
        vorigeSleutel = sleutel; vorigeDoek = doekMaat; vorigeBalk = -1;
        scene(g, tk, st, l);
        zetTekst(st, l);
        reactieTot = l && l.soort !== 'wacht' && st.fase !== 'ronde' && st.fase !== 'klaar' ? t + REACTIE_MS : 0;
      } else if (reactieTot && t < reactieTot + 20) {
        // hij reageert in hetzelfde beeld: veert op bij goed, schudt bij fout of te laat (alleen het vak van het beeld)
        const f = Math.max(0, Math.min(1, 1 - (reactieTot - t) / REACTIE_MS));
        const goed = l && l.soort === 'raak';
        const dx = goed ? 0 : Math.round(Math.sin(f * Math.PI * 6) * 8 * (1 - f));
        const dy = goed ? -Math.round(Math.sin(f * Math.PI) * 14) : 0;
        g.save(); g.beginPath(); g.rect(0, SCENE.y, B, SCENE.h); g.clip();
        scene(g, tk, st, l, dx, dy);
        g.restore();
        if (t >= reactieTot) reactieTot = 0;
      } else if (jijAnders) {
        // jouw beweging na het antwoord loopt langer dan zijn reactie: alleen het vak van het beeld
        g.save(); g.beginPath(); g.rect(0, SCENE.y, B, SCENE.h); g.clip();
        scene(g, tk, st, l);
        g.restore();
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
    persoon: { get rijen() { return bewegingen() ? RIJ_NIEUW : RIJ_OUD; }, hoogte: JIJ.h },
    melding: { top: '40%' }
  });
})(globalThis);
