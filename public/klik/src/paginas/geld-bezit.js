/* paginas/geld-bezit.js (M2-16, ontwerp 03 §4.5, 01 §9.8 tot §9.10): Geld › Bezit op /game/geld/bezit.
 *
 * Wat je bezit en wat het oplevert: bovenaan het sfeerbeeld met wat alles samen per dag oplevert, daaronder de kas met één
 * hoofdknop "Kas ophalen: € 8.120". Dan Zaken (aantal van 9, kas per zaak met meter, verbouwen, verkopen, te koop),
 * Panden (waarde, huur, verkopen na 72 uur, kopen met eventueel een zwart deel), Woning (huren, kopen, verhuizen),
 * Vermogensbelasting en een verwijzing naar je auto's (Straat › Auto's). Sloten: alleen de volgende twee rangen, de rest als
 * één regel (03 §4).
 *
 * De server beslist alles (server/routes/bezit.js): GET /api/bezit en de POST-routes daar. Elk antwoord bevat het hele
 * overzicht; dat wordt meteen de nieuwe stand (OW.geldbron.neem). De kas loopt op de klok van de server: tussen twee
 * antwoorden rekent de pagina hem door met hetzelfde netto per dag (alleen de tekst van de bedragen, via OW.klok.op).
 *
 * Gedeeld met paginas/geld-witwassen.js en geld-stromen.js (deze file laadt eerst in de map):
 *   OW.geldbron.haal(soort)   soort 'bezit' | 'witwas' | 'bank': GET /api/<soort>, één verzoek tegelijk
 *   OW.geldbron.neem(soort, antwoord), .data(soort), .fout(soort), .sleutel(soort)
 *   OW.geldbeeld.teken(canvas, soort)   sfeerbeeld 1200 × 320 voor 'winkels', 'wasserette' of 'haven'
 *   OW.bedragveld.lees(tekst)  '2,5m' of '€ 25.000' → centen (of null); .html(o) het veld met snelknoppen
 *   OW.geldvraag(o)            een vraag in het midden met Annuleren en één hoofdknop die een serveractie doet; een fout
 *                              blijft in het venster staan
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.bezit) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'gewoon' });
  const DAG = 864e5;
  const tegoed = () => (w.T && w.T.tegoed) || {};
  const rangNaam = r => { const R = OW.regels && OW.regels.rangen; return (R && R.RANGEN[r] && R.RANGEN[r].naam) || ''; };
  const uitAttr = b => (b ? OW.ruw(' aria-disabled="true"') : '');

  // ================================================================ gedeeld: gegevens van de server
  const bronnen = {};
  function bronVan(s) { return bronnen[s] || (bronnen[s] = { data: null, fout: null, bezig: null, versie: 0 }); }
  const geldbron = OW.geldbron = {
    haal(s) {
      const b = bronVan(s);
      if (!b.bezig) {
        b.bezig = OW.api.get('/api/' + s)
          .then(a => geldbron.neem(s, a), e => { b.fout = e; OW.na(false); throw e; })
          .finally(() => { b.bezig = null; });
      }
      return b.bezig;
    },
    neem(s, a) {
      const b = bronVan(s);
      if (a && typeof a === 'object') { b.data = a; b.fout = null; b.versie++; }
      // GET /api/witwas rondt af en boekt, maar geeft het tegoed van vóór het boeken mee: één keer opnieuw vragen
      if (s === 'witwas' && a && a.afgerond && a.afgerond.length && !b.na) {
        b.na = true;
        setTimeout(() => geldbron.haal('witwas').catch(() => {}).finally(() => { b.na = false; }), 0);
      }
      OW.na(false);
      return a;
    },
    data: s => bronVan(s).data,
    fout: s => bronVan(s).fout,
    sleutel: s => { const b = bronVan(s); return b.versie + ':' + (b.data ? 1 : 0) + ':' + (b.fout ? 1 : 0); }
  };

  // ================================================================ gedeeld: het bedragveld (eenvoudig, eigen aan Geld)
  // '25.000', '€ 25.000', '2,5m', '25k', '1,2 mln' → centen; null als het geen bedrag is
  function leesBedrag(x) {
    let s = String(x == null ? '' : x).toLowerCase().replace(/[€\s ]/g, '');
    if (!s) return null;
    const m = /^(\d[\d.,]*)(k|m|mln|mld|miljoen)?$/.exec(s);
    if (!m) return null;
    let g = m[1];
    const maal = m[2] === 'k' ? 1e3 : m[2] === 'm' || m[2] === 'mln' || m[2] === 'miljoen' ? 1e6 : m[2] === 'mld' ? 1e9 : 1;
    if (maal > 1) g = g.replace(/\./g, '').replace(',', '.');
    else if (/,\d{1,2}$/.test(g)) g = g.replace(/\./g, '').replace(',', '.');
    else g = g.replace(/[.,]/g, '');
    const e = Number(g) * maal;
    if (!isFinite(e) || e < 0) return null;
    return Math.round(e * 100);
  }
  const punten = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  OW.bedragveld = {
    lees: leesBedrag,
    // tekst in het veld voor een bedrag in centen (hele euro's naar beneden, zonder €)
    vul: c => (c > 0 ? punten(Math.floor(c / 100)) : ''),
    // o = { id, label, hulp, snel: [[label, centen], ...], waarde }
    html(o) {
      return h`<div class="veld bedragveld">
        <label class="veld__label" for="${o.id}">${o.label}</label>
        <div class="invoer-groep"><span class="invoer-groep__voor" aria-hidden="true">€</span>
          <input class="invoer" id="${o.id}" name="bedrag" inputmode="decimal" autocomplete="off" spellcheck="false" value="${o.waarde || ''}"
            aria-describedby="${o.id}-hulp ${o.id}-fout"></div>
        ${o.snel && o.snel.length ? h`<div class="snelbedrag">${o.snel.map(s => h`<button type="button" data-snel="${s[1]}"${s[1] > 0 ? '' : OW.ruw(' disabled')}>${s[0]}</button>`)}</div>` : ''}
        <p class="veld__hulp" id="${o.id}-hulp">${o.hulp || ''}</p>
        <p class="veld__fout" id="${o.id}-fout" aria-live="polite"></p>
      </div>`;
    },
    // koppelt de snelknoppen en het invoerveld in een doos; bij elke wijziging fn(centen|null)
    koppel(doos, fn) {
      const inv = doos.querySelector('.bedragveld input');
      const zet = () => fn(leesBedrag(inv.value));
      doos.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('[data-snel]');
        if (!b || b.disabled) return;
        inv.value = OW.bedragveld.vul(+b.getAttribute('data-snel'));
        for (const x of doos.querySelectorAll('[data-snel]')) x.setAttribute('aria-pressed', String(x === b));
        zet();
      });
      inv.addEventListener('input', () => { for (const x of doos.querySelectorAll('[data-snel]')) x.removeAttribute('aria-pressed'); zet(); });
      inv.addEventListener('keydown', e => {
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          const k = doos.closest('dialog') && doos.closest('dialog').querySelector('.blad__voet .knop--hoofd');
          if (k) k.click();
        }
      });
      zet();
      return inv;
    },
    fout(doos, tekst) {
      const f = doos.querySelector('.bedragveld .veld__fout');
      const v = doos.querySelector('.bedragveld');
      if (f) f.textContent = tekst || '';
      if (v) v.classList.toggle('is-fout', !!tekst);
    }
  };

  // ================================================================ gedeeld: een vraag met één serveractie
  // o = { titel, zin, knop, soort ('hoofd'|'gevaar'), doe: async () => {}, opener }
  OW.geldvraag = function (o) {
    let bezig = false;
    return OW.venster({
      vorm: 'midden', titel: o.titel, uitleg: o.zin, opener: o.opener, veilig: 0, klasse: 'blad--geld',
      inhoud: h`<p class="foutvak geld-fout" hidden>${ico('info')}<span></span></p>`,
      knoppen: [
        { tekst: TX() ? TX().annuleren : 'Annuleren', soort: 'stil' },
        {
          tekst: o.knop, soort: o.soort || 'hoofd', blijf: true,
          doe: async (v, k) => {
            if (bezig) return;
            bezig = true;
            k.setAttribute('aria-busy', 'true');
            const fv = v.doos.querySelector('.geld-fout');
            try {
              await o.doe();
              v.sluit();
              OW.bedragblad.schild();
            } catch (e) {
              v.doos.hidden = false;
              fv.hidden = false;
              fv.querySelector('span').textContent = (e && e.fout) || 'Er ging iets mis. Probeer het nog eens.';
              if (!(e && e.name === 'ApiFout')) OW.fout(e, 'geldvraag');
            } finally {
              bezig = false;
              k.removeAttribute('aria-busy');
              OW.na();
            }
          }
        }
      ]
    });
  };

  // ================================================================ gedeeld: het sfeerbeeld (canvas, één keer per soort en dagdeel)
  const BB = 1200, HH = 320, STRAAT = 262;
  function toeval(zaad) {
    let a = zaad >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const STEEN = ['#5E3A31', '#4B3C38', '#3E4A54', '#6D4434', '#34463F', '#56403A', '#47394A', '#6A4A3A'];
  const NEON = ['#FF5FA2', '#3FE0D0', '#FFC15A', '#8F7BFF', '#5FE38A'];

  function lucht(g, donker, kleur, rnd) {
    const l = g.createLinearGradient(0, 0, 0, HH);
    l.addColorStop(0, kleur('--lucht-1', '#0F1A2C'));
    l.addColorStop(0.6, kleur('--lucht-2', '#28304E'));
    l.addColorStop(1, kleur('--lucht-3', '#5B4459'));
    g.fillStyle = l; g.fillRect(0, 0, BB, HH);
    if (donker) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 34; i++) {
        g.globalAlpha = 0.2 + rnd() * 0.5;
        g.beginPath(); g.arc(rnd() * BB, rnd() * 110, rnd() * 1.1 + 0.3, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.globalAlpha = 0.9; g.fillStyle = kleur('--maan', '#F3E7C8');
    g.beginPath(); g.arc(1010, 62, 20, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }

  // een gevel met een winkelpui; geeft het midden van de pui
  function gevel(g, rnd, x, b, hg, o) {
    const top = STRAAT - hg;
    g.fillStyle = o.steen; g.fillRect(x, top, b, hg);
    // lijst bovenop
    g.fillStyle = 'rgba(230,222,205,.35)'; g.fillRect(x - 3, top - 8, b + 6, 8);
    const licht = g.createLinearGradient(x, 0, x + b, 0);
    licht.addColorStop(0, 'rgba(255,255,255,.10)'); licht.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = licht; g.fillRect(x, top, b, hg);
    // ramen boven de pui
    const puiH = 74, kol = b > 190 ? 4 : 3, rb = 18, rh = 28, gat = (b - kol * rb) / (kol + 1);
    const rijen = Math.max(1, Math.floor((hg - puiH - 30) / 46));
    for (let r = 0; r < rijen; r++) for (let k = 0; k < kol; k++) {
      const wx = x + gat + k * (rb + gat), wy = top + 18 + r * 46;
      const aan = rnd() < (o.donker ? 0.4 : 0.1);
      g.fillStyle = 'rgba(233,226,210,.45)'; g.fillRect(wx - 2, wy - 2, rb + 4, rh + 4);
      g.fillStyle = aan ? '#F2C873' : (o.donker ? '#141C25' : '#2C3A46'); g.fillRect(wx, wy, rb, rh);
      if (aan) { g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(wx, wy, rb, 6); }
    }
    // de pui: verlicht glas, kozijn, deur
    const px = x + 10, pw = b - 20, py = STRAAT - puiH + 6, ph = puiH - 6;
    g.fillStyle = '#1B1410'; g.fillRect(px - 4, py - 4, pw + 8, ph + 4);
    const glas = g.createLinearGradient(0, py, 0, py + ph);
    glas.addColorStop(0, o.licht[0]); glas.addColorStop(1, o.licht[1]);
    g.fillStyle = glas; g.fillRect(px, py, pw, ph);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px + pw - 30, py + 8, 24, ph - 8);
    // luifel
    if (o.luifel) {
      const ly = py - 18;
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? o.luifel : 'rgba(240,232,215,.85)';
        const sx = px - 6 + i * (pw + 12) / 8;
        g.beginPath(); g.moveTo(sx, ly); g.lineTo(sx + (pw + 12) / 8, ly); g.lineTo(sx + (pw + 12) / 8 + 3, ly + 20); g.lineTo(sx + 3, ly + 20); g.closePath(); g.fill();
      }
    }
    // uithangbord met gloed
    if (o.neon) {
      const nx = x + b / 2, ny = py - (o.luifel ? 34 : 16);
      if (o.donker) {
        const gl = g.createRadialGradient(nx, ny, 0, nx, ny, 70);
        gl.addColorStop(0, o.neon + '66'); gl.addColorStop(1, o.neon + '00');
        g.fillStyle = gl; g.fillRect(nx - 70, ny - 70, 140, 140);
      }
      g.fillStyle = '#0E0B0A'; g.fillRect(nx - b * 0.3, ny - 9, b * 0.6, 18);
      g.fillStyle = o.neon; g.globalAlpha = o.donker ? 1 : 0.7;
      g.fillRect(nx - b * 0.3 + 6, ny - 3, b * 0.6 - 12, 6);
      g.globalAlpha = 1;
    }
    return { px, pw, py, ph };
  }

  function straat(g, donker, licht) {
    const s = g.createLinearGradient(0, STRAAT, 0, HH);
    s.addColorStop(0, donker ? '#1E252B' : '#3A4248'); s.addColorStop(1, donker ? '#0C1013' : '#22292E');
    g.fillStyle = s; g.fillRect(0, STRAAT, BB, HH - STRAAT);
    g.fillStyle = 'rgba(200,205,210,.25)'; g.fillRect(0, STRAAT, BB, 3);
    // natte weerspiegeling van de verlichte puien
    for (const [x, b, k] of licht) {
      const r = g.createLinearGradient(0, STRAAT, 0, HH);
      r.addColorStop(0, k + '55'); r.addColorStop(1, k + '00');
      g.fillStyle = r; g.fillRect(x, STRAAT + 4, b, HH - STRAAT);
    }
    g.fillStyle = 'rgba(255,255,255,.08)';
    for (let i = 0; i < 9; i++) g.fillRect(40 + i * 140, STRAAT + 30, 60, 3);
  }

  function lantaarn(g, lx, donker) {
    if (donker) {
      const gl = g.createRadialGradient(lx, STRAAT - 84, 0, lx, STRAAT - 84, 46);
      gl.addColorStop(0, 'rgba(255,217,138,.5)'); gl.addColorStop(1, 'rgba(255,217,138,0)');
      g.fillStyle = gl; g.fillRect(lx - 46, STRAAT - 130, 92, 92);
    }
    g.fillStyle = '#10171C'; g.fillRect(lx - 2, STRAAT - 80, 4, 80);
    g.beginPath(); g.moveTo(lx - 7, STRAAT - 80); g.lineTo(lx + 7, STRAAT - 80); g.lineTo(lx + 5, STRAAT - 92); g.lineTo(lx - 5, STRAAT - 92); g.closePath(); g.fill();
    g.fillStyle = donker ? '#FFD98A' : '#8A8F86'; g.fillRect(lx - 4, STRAAT - 90, 8, 9);
  }

  function winkels(g, rnd, donker, wasserette) {
    const licht = [];
    let x = -30, n = 0;
    const midden = BB * 0.62;
    while (x < BB + 10) {
      const b = 170 + Math.round(rnd() * 70), hg = 170 + Math.round(rnd() * 60);
      const isWas = wasserette && x < midden && x + b > midden;
      const neon = NEON[n % NEON.length];
      const kleur = isWas ? ['#CFF4F2', '#7FD0D6'] : n % 3 === 0 ? ['#FFE2A6', '#E2A24E'] : n % 3 === 1 ? ['#F6D9B0', '#C98B4A'] : ['#D9EEF0', '#8FBFC6'];
      const pui = gevel(g, rnd, x, b, hg, { steen: STEEN[n % STEEN.length], donker, licht: donker || isWas ? kleur : ['#7E8A92', '#5A666E'],
        luifel: !isWas && n % 2 === 0 ? ['#7B2E2E', '#2E5A4B', '#2F3F6E'][n % 3] : null, neon: isWas ? '#3FE0D0' : neon });
      if (isWas) {
        // wasmachines achter het glas
        const m = 5, mb = (pui.pw - 40) / m;
        for (let i = 0; i < m; i++) {
          const mx = pui.px + 8 + i * mb, my = pui.py + 18;
          g.fillStyle = '#EEF2F2'; g.fillRect(mx, my, mb - 8, pui.ph - 22);
          g.fillStyle = '#26333A'; g.beginPath(); g.arc(mx + (mb - 8) / 2, my + (pui.ph - 22) / 2 + 4, Math.min(mb, pui.ph) * 0.26, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(90,190,220,.75)'; g.beginPath(); g.arc(mx + (mb - 8) / 2, my + (pui.ph - 22) / 2 + 6, Math.min(mb, pui.ph) * 0.2, 0, Math.PI); g.fill();
          g.fillStyle = '#9AA6AB'; g.fillRect(mx + 4, my + 4, mb - 16, 5);
        }
        // neon: WASSERETTE
        const nx = x + b / 2, ny = pui.py - 22;
        g.font = '700 22px "Bitter", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        if (donker) { g.shadowColor = '#3FE0D0'; g.shadowBlur = 18; }
        g.fillStyle = '#B9FFF6'; g.fillText('WASSERETTE', nx, ny);
        g.shadowBlur = 0;
      }
      if (donker || isWas) licht.push([pui.px, pui.pw, isWas ? '#7FD0D6' : kleur[1]]);
      x += b + 4; n++;
    }
    straat(g, donker, licht);
    for (const lx of [110, 470, 840, 1150]) lantaarn(g, lx, donker);
    if (wasserette) {
      // regen
      g.strokeStyle = donker ? 'rgba(200,220,255,.16)' : 'rgba(255,255,255,.18)'; g.lineWidth = 1;
      for (let i = 0; i < 140; i++) {
        const rx = rnd() * BB, ry = rnd() * HH;
        g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 4, ry + 14); g.stroke();
      }
    }
  }

  function haven(g, rnd, donker) {
    const WATER = 232;
    // skyline in de verte
    for (let i = 0; i < 16; i++) {
      const tx = i * 78 + rnd() * 30, tb = 34 + rnd() * 30, th = 40 + rnd() * (i % 4 === 1 ? 140 : 80);
      g.fillStyle = donker ? '#141C2A' : '#4A5868'; g.fillRect(tx, WATER - th, tb, th);
      if (donker) for (let k = 0; k < 14; k++) {
        if (rnd() < 0.45) { g.fillStyle = 'rgba(255,214,140,.7)'; g.fillRect(tx + 4 + (k % 3) * 10, WATER - th + 8 + Math.floor(k / 3) * 14, 4, 6); }
      }
      if (i % 4 === 1) { g.fillStyle = '#FF5A4E'; g.fillRect(tx + tb / 2 - 1.5, WATER - th - 6, 3, 3); }
    }
    // brug met pyloon
    g.strokeStyle = donker ? '#C9D3DA' : '#E9EEF1'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(140, WATER - 150); g.lineTo(170, WATER - 20); g.stroke();
    g.lineWidth = 1; g.globalAlpha = 0.6;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(142 + i * 2, WATER - 145 + i * 12); g.lineTo(200 + i * 34, WATER - 22); g.stroke(); }
    g.globalAlpha = 1; g.lineWidth = 4; g.beginPath(); g.moveTo(0, WATER - 22); g.lineTo(520, WATER - 22); g.stroke();
    // kranen
    for (const kx of [700, 860, 1010]) {
      g.fillStyle = donker ? '#1C2733' : '#56677A';
      g.fillRect(kx, WATER - 130, 10, 130); g.fillRect(kx - 60, WATER - 130, 150, 8); g.fillRect(kx + 70, WATER - 124, 4, 40);
      g.fillStyle = '#FF5A4E'; g.fillRect(kx + 3, WATER - 136, 4, 4);
    }
    // containers
    const CK = ['#9C3B2E', '#2F5B7A', '#C08A2E', '#3E6B4E', '#6B3F6E'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
      if (r === 2 && i % 3 === 0) continue;
      g.fillStyle = CK[(i + r * 2) % CK.length]; g.globalAlpha = donker ? 0.75 : 1;
      g.fillRect(640 + i * 58, WATER - 18 - r * 17, 54, 15);
      g.globalAlpha = 1;
    }
    // water en spiegeling
    const wt = g.createLinearGradient(0, WATER, 0, HH);
    wt.addColorStop(0, donker ? '#16232E' : '#3C5566'); wt.addColorStop(1, donker ? '#070C11' : '#1E2E3A');
    g.fillStyle = wt; g.fillRect(0, WATER, BB, HH - WATER);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = donker ? (i % 5 ? 'rgba(255,210,140,.22)' : 'rgba(255,90,78,.25)') : 'rgba(255,255,255,.18)';
      g.fillRect(rnd() * BB, WATER + 8 + rnd() * (HH - WATER - 10), 14 + rnd() * 30, 2);
    }
    // kade vooraan met een bolder
    g.fillStyle = donker ? '#0E1418' : '#2A3238'; g.fillRect(0, HH - 22, BB, 22);
    g.fillStyle = 'rgba(200,205,210,.22)'; g.fillRect(0, HH - 22, BB, 2);
    g.fillStyle = '#0A0E11'; g.fillRect(380, HH - 38, 16, 18); g.fillRect(376, HH - 40, 24, 5);
    lantaarn(g, 560, donker);
  }

  OW.geldbeeld = {
    // je personage groot in het beeld (bitmap, één keer per bezoek)
    persoon(root) {
      const pop = root.querySelector('.geldbeeld__pop');
      if (!pop) return;
      // het personage is versiering: lukt tekenen niet, dan staat het beeld er zonder
      try {
        if (OW.schil && OW.schil.tekenPersoon) Promise.resolve(OW.schil.tekenPersoon(pop, { beeld: 'heel', maat: 300 })).catch(() => { pop.hidden = true; });
        else pop.hidden = true;
      } catch (e) { pop.hidden = true; }
    },
    teken(doek, soort) {
      const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
      const sleutel = soort + '|' + dagdeel;
      if (!doek || doek.__geld === sleutel) return;
      doek.__geld = sleutel;
      if (doek.width !== BB) doek.width = BB;
      if (doek.height !== HH) doek.height = HH;
      const g = doek.getContext('2d');
      if (!g) return;
      const cs = getComputedStyle(document.documentElement);
      const kleur = (n, s) => (cs.getPropertyValue(n).trim() || s);
      const donker = dagdeel === 'avond' || dagdeel === 'nacht';
      const rnd = toeval(soort === 'haven' ? 41 : soort === 'wasserette' ? 23 : 11);
      lucht(g, donker, kleur, rnd);
      if (soort === 'haven') haven(g, rnd, donker);
      else winkels(g, rnd, donker, soort === 'wasserette');
    }
  };

  // ================================================================ Bezit: rekenen
  const ZAAK_ICO = { fietsenmaker: 'fiets', kapper: 'zaak', snackbar: 'pizzadoos', wasserette: 'witwassen', belwinkel: 'telefoon',
    nagelstudio: 'zaak', autowas: 'auto', cafe: 'beker', kleding: 'hanger', nachtclub: 'kaarten', garage: 'gereedschap', bouw: 'hamer',
    transport: 'pakket', hotel: 'bed', jachthaven: 'boot', overslag: 'koffer', casino: 'fiche', rederij: 'boot' };
  const data = () => geldbron.data('bezit');

  // kas nu, doorgerekend vanaf het antwoord van de server (zelfde formule: netto × tijd / dag, naar beneden)
  function kasNu(kas, netto, d) {
    const dt = Math.max(0, OW.nu() - (d.nu || OW.nu()));
    return kas + Math.floor(netto * dt / DAG);
  }
  function eigenZaken(d) { return d.zaken.lijst.filter(z => z.van); }
  function kasTotaal(d) {
    let s = 0;
    for (const z of eigenZaken(d)) s += kasNu(z.kas, z.netto, d);
    for (const p of d.panden.van) s += kasNu(p.kas, p.netto, d);
    return Math.max(0, s);
  }
  function perDag(d) {
    let s = 0;
    for (const z of eigenZaken(d)) s += z.netto;
    for (const p of d.panden.van) s += p.netto;
    return s;
  }
  OW.bezitReken = { kasNu, perDag, kasTotaal };

  // getallen uit gedeeld/data (één bron); de kosten van route vastgoed komen van de server (GET /api/witwas) zodra die er is
  const DATA = n => (OW.data && OW.data[n]) || null;
  function nettoOp(id, n, nu) { const Z = DATA('zaken'); const z = Z && Z.zaak(id); return z ? Z.netto(z, n) : nu; }
  const notaris = x => (DATA('panden') ? DATA('panden').notaris(x) : Math.floor(x * 0.01));
  const zwartMax = x => (DATA('panden') ? DATA('panden').zwartMax(x) : Math.floor(x * 0.3));
  const pandNetto = x => (DATA('panden') ? DATA('panden').nettoPerDag(x) : 0);
  function vastgoedKosten() {
    const w8 = geldbron.data('witwas');
    const r = w8 && w8.routes.find(x => x.id === 'vastgoed');
    return r ? r.kosten : 0.12;
  }

  // sloten: alles wat open is, plus de dichte van de volgende twee rangen; de rest telt als één regel
  function zichtbaar(lijst, rang, rangVan) {
    const open = lijst.filter(x => rangVan(x) <= rang);
    const dicht = lijst.filter(x => rangVan(x) > rang);
    const rangen = [...new Set(dicht.map(rangVan))].sort((a, b) => a - b);
    const twee = new Set(rangen.slice(0, 2));
    const toon = dicht.filter(x => twee.has(rangVan(x)));
    const rest = dicht.filter(x => !twee.has(rangVan(x)));
    return { open, toon, rest, restRang: rest.length ? Math.min(...rest.map(rangVan)) : null };
  }

  // ================================================================ Bezit: stukken
  // een inklapbaar blok; open blijft open zolang je op de pagina bent (ook als het vak opnieuw tekent)
  const openBlok = new Set();
  function meer(kop, standaardOpen, inhoud, id) {
    const open = openBlok.has(id) || (standaardOpen && !openBlok.has('dicht:' + id));
    return h`<details class="bz-meer" data-blok="${id}"${open ? OW.ruw(' open') : ''}><summary class="bz-meer__kop">${kop}${ico('pijl-r', 'ico ico--s bz-meer__pijl')}</summary>
      <div class="bz-meer__inhoud">${inhoud}</div></details>`;
  }
  document.addEventListener('toggle', e => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.hasAttribute('data-blok')) return;
    const id = d.getAttribute('data-blok');
    if (d.open) { openBlok.add(id); openBlok.delete('dicht:' + id); } else { openBlok.delete(id); openBlok.add('dicht:' + id); }
  }, true);
  function kasHtml(t, d) {
    const kas = kasTotaal(d), dag = perDag(d);
    const heeft = eigenZaken(d).length + d.panden.van.length > 0;
    return h`<div class="bz-kas__stats">
        <div class="stat"><span class="stat__label">${t.perDag}</span><span class="stat__getal getal kleur-geld">${euro(dag, 'bezit')}</span></div>
        <div class="stat"><span class="stat__label">${t.inKas}</span><span class="stat__getal stat__getal--groot getal" data-kas-totaal>${euro(kas, 'bezit')}</span></div>
      </div>
      ${heeft ? h`<button type="button" class="knop knop--hoofd knop--groot knop--breed" data-actie="bezit-ophalen"${uitAttr(kas < 100)}>
          <span data-kas-knop>${kas >= 100 ? t.kasKnop(euro(kas, 'bezit')) : t.kasLeeg}</span></button>
        <p class="bz-kas__zin kleur-2">${kas >= 100 ? t.kasNaarBank : t.kasLeegSub}</p>` : ''}
      <a class="link" href="/game/geld/stromen" data-nav>${t.stromen}${ico('pijl-r', 'ico ico--s')}</a>`;
  }

  function zaakKaart(t, d, z) {
    const vol = Math.floor(z.netto * d.zaken.kasVolUur / 24);
    const kas = kasNu(z.kas, z.netto, d);
    const isVol = kas >= vol;
    const bank = +tegoed().bank || 0;
    return h`<li class="zaak${isVol ? ' is-vol' : ''}" data-zaak="${z.id}">
      <div class="zaak__kop">
        <span class="rij__icoon rij__icoon--messing">${ico(ZAAK_ICO[z.id] || 'zaak')}</span>
        <div class="krimp"><h3 class="zaak__naam">${z.naam}</h3>
          <div class="chips"><span class="chip">${t.niveau(z.niveau)}</span>${isVol ? h`<span class="chip chip--messing">${t.kasVol}</span>` : ''}</div></div>
        <div class="zaak__netto"><b class="getal kleur-geld">${euro(z.netto, 'bezit')}</b><span>per dag</span></div>
      </div>
      <div class="meter__rij"><span>${t.kasZaak}</span><b class="getal" data-kas="z:${z.id}" data-k0="${z.kas}" data-n="${z.netto}">${euro(kas, 'bezit')}</b></div>
      <div class="meter meter--${isVol ? 'messing' : 'geld'}" aria-hidden="true"><i style="--w:${Math.min(1, kas / Math.max(1, vol)).toFixed(3)}"></i></div>
      ${z.bouwt ? h`<p class="zaak__bouw">${ico('hamer', 'ico ico--s')}<span>${t.bouwt(z.bouwt.naar)} ${OW.tot(z.bouwt.klaar)}</span></p>` : ''}
      <div class="zaak__voet">
        ${z.verbouw
          ? h`<button type="button" class="knop knop--klein" data-actie="bezit-verbouw" data-arg="${z.id}"${uitAttr(bank < z.verbouw.prijs)}>${t.verbouw(euro(z.verbouw.prijs, 'kosten'))}</button>`
          : z.bouwt ? '' : h`<span class="chip chip--geld">${ico('vink', 'ico ico--s')}${t.verbouwMax}</span>`}
        <button type="button" class="knop knop--klein knop--stil" data-actie="bezit-zaak-verkoop" data-arg="${z.id}">${t.verkopen}</button>
      </div>
      ${z.verbouw ? h`<p class="zaak__sub kleur-2">${bank < z.verbouw.prijs ? t.teWeinig : t.verbouwSub(z.verbouw.naar, euro(nettoOp(z.id, z.verbouw.naar, z.netto), 'bezit'))}</p>` : ''}
    </li>`;
  }

  function koopRij(t, o) {
    // o = { id, icoon, naam, feiten: [Ruw], prijs, open, rang, actie, kan, sub }
    return h`<li><div class="rij koop-rij${o.open ? '' : ' is-op-slot'}">
      <span class="rij__icoon">${ico(o.open ? o.icoon : 'slot')}</span>
      <span class="rij__tekst"><span class="rij__titel">${o.naam}</span><span class="feiten">${o.feiten}</span></span>
      <span class="koop-rij__knop">${o.open
        ? h`<button type="button" class="knop knop--klein" data-actie="${o.actie}" data-arg="${o.id}"${uitAttr(!o.kan)}>${t.koop(euro(o.prijs, 'kosten'))}</button>${o.kan ? '' : h`<small class="kleur-2">${t.teWeinig}</small>`}`
        : h`<span class="chip chip--slot">${ico('slot', 'ico ico--s')}${t.vanaf(rangNaam(o.rang))}</span>`}</span>
    </div></li>`;
  }

  function zakenHtml(t, d) {
    const rang = +tegoed().rang || 0, bank = +tegoed().bank || 0;
    const eigen = eigenZaken(d);
    const vrij = d.zaken.lijst.filter(z => !z.van);
    const v = zichtbaar(vrij, rang, z => z.vanafRang);
    const vol = eigen.length >= d.zaken.max;
    const koop = z => koopRij(t, { id: z.id, icoon: ZAAK_ICO[z.id] || 'zaak', naam: z.naam, prijs: z.prijs, open: z.vanafRang <= rang, rang: z.vanafRang,
      actie: 'bezit-zaak-koop', kan: bank >= z.prijs,
      feiten: h`<span class="kleur-geld">${ico('munt')}${t.netto(euro(z.netto, 'bezit'))}</span><span>${ico('klok')}${t.terug(Math.round(z.terugDagen))}</span>` });
    let leeg = '';
    if (!eigen.length) {
      const goedkoop = vrij.filter(z => z.vanafRang <= rang).sort((a, b) => a.prijs - b.prijs)[0];
      const eerste = vrij.slice().sort((a, b) => a.prijs - b.prijs)[0];
      leeg = h`<div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('zaak')}</span><h3>${t.geenZaken}</h3>
        <p>${goedkoop ? t.geenZakenZin(goedkoop.naam, euro(goedkoop.prijs, 'kosten'), Math.round(goedkoop.terugDagen)) : t.geenZakenSlot(eerste.naam, rangNaam(eerste.vanafRang))}</p></div>`;
    }
    return h`<div class="sectie__kop"><h2 id="bz-zaken-t">${t.zaken}</h2><span class="chip">${t.zakenTeller(eigen.length, d.zaken.max)}</span></div>
      ${eigen.length ? h`<ul class="zaken" role="list">${eigen.map(z => zaakKaart(t, d, z))}</ul>` : leeg}
      ${vol ? h`<p class="tipvak">${ico('info')}<span class="tipvak__tekst">${t.zakenVol(d.zaken.max)}</span></p>`
        : v.open.length + v.toon.length ? meer(t.teKoopZaken(v.open.length), !eigen.length, h`<ul class="lijst" role="list">${v.open.concat(v.toon).map(koop)}</ul>
          ${v.rest.length ? h`<p class="bz-rest kleur-2">${ico('slot', 'ico ico--s')}${t.slotRest(v.rest.length, rangNaam(v.restRang))}</p>` : ''}`, 'zaken') : ''}`;
  }

  function pandKaart(t, d, p) {
    const soort = d.panden.soorten.find(s => s.id === p.pand) || { naam: p.pand, stadsdeel: '' };
    const kas = kasNu(p.kas, p.netto, d);
    const nu = OW.nu();
    const mag = nu >= p.verkopenVanaf;
    const winst = p.waarde - p.aankoop;
    return h`<li class="zaak pand" data-pand="${p.id}">
      <div class="zaak__kop">
        <span class="rij__icoon rij__icoon--messing">${ico('pand')}</span>
        <div class="krimp"><h3 class="zaak__naam">${soort.naam}</h3><div class="chips"><span class="chip">${t.stadsdelen[soort.stadsdeel] || soort.stadsdeel}</span></div></div>
        <div class="zaak__netto"><b class="getal kleur-geld">${euro(p.netto, 'bezit')}</b><span>per dag</span></div>
      </div>
      <dl class="pand__feiten">
        <div><dt>${t.waarde}</dt><dd class="getal">${euro(p.waarde, 'bezit')} ${Math.abs(winst) >= 100 ? h`<small class="${winst > 0 ? 'kleur-geld' : 'kleur-gezocht'}">${OW.geld.tekst(winst, { teken: true })}</small>` : ''}</dd></div>
        <div><dt>${t.kasZaak}</dt><dd class="getal" data-kas="p:${p.id}" data-k0="${p.kas}" data-n="${p.netto}">${euro(kas, 'bezit')}</dd></div>
      </dl>
      <div class="zaak__voet">
        ${mag ? h`<button type="button" class="knop knop--klein" data-actie="bezit-pand-verkoop" data-arg="${p.id}">${t.verkoopPand(euro(p.waarde - notaris(p.waarde), 'bezit'))}</button>`
          : h`<span class="zaak__sub kleur-2">${ico('klok', 'ico ico--s')} ${t.verkopenOver} ${OW.tot(p.verkopenVanaf)}</span>`}
        <span class="zaak__sub kleur-2">${t.gekochtVoor(euro(p.aankoop, 'bezit'))}</span>
      </div>
    </li>`;
  }

  function pandenHtml(t, d) {
    const rang = +tegoed().rang || 0, bank = +tegoed().bank || 0;
    const vol = d.panden.van.length >= d.panden.max;
    const v = zichtbaar(d.panden.soorten, rang, p => p.vanafRang);
    const koop = p => koopRij(t, { id: p.id, icoon: 'pand', naam: p.naam, prijs: p.prijs + p.overdracht, open: p.vanafRang <= rang, rang: p.vanafRang,
      actie: 'bezit-pand-koop', kan: bank + Math.floor(Math.min(+tegoed().zwart || 0, zwartMax(p.prijs)) * (1 - vastgoedKosten())) >= p.prijs + p.overdracht,
      feiten: h`<span>${t.stadsdelen[p.stadsdeel] || ''}</span><span class="kleur-geld">${ico('munt')}${t.netto(euro(pandNetto(p.prijs), 'bezit'))}</span>` });
    let leeg = '';
    if (!d.panden.van.length) {
      const g = d.panden.soorten.filter(p => p.open).sort((a, b) => a.prijs - b.prijs)[0];
      const e = d.panden.soorten[0];
      leeg = h`<div class="kaart leeg leeg--klein"><span class="leeg__ico">${ico('pand')}</span><h3>${t.geenPanden}</h3>
        <p>${g ? t.geenPandenZin(g.naam, euro(g.prijs + g.overdracht, 'kosten')) : t.geenPandenSlot(e.naam, rangNaam(e.vanafRang))}</p></div>`;
    }
    return h`<div class="sectie__kop"><h2 id="bz-panden-t">${t.panden}</h2><span class="chip">${t.zakenTeller(d.panden.van.length, d.panden.max)}</span></div>
      <p class="bz-zin kleur-2">${t.pandenZin}</p>
      ${d.panden.van.length ? h`<ul class="zaken" role="list">${d.panden.van.map(p => pandKaart(t, d, p))}</ul>` : leeg}
      ${vol ? h`<p class="tipvak">${ico('info')}<span class="tipvak__tekst">${t.pandenVol(d.panden.max)}</span></p>`
        : v.open.length + v.toon.length ? meer(t.teKoopPanden(v.open.length), !d.panden.van.length, h`<ul class="lijst" role="list">${v.open.concat(v.toon).map(koop)}</ul>
          ${v.rest.length ? h`<p class="bz-rest kleur-2">${ico('slot', 'ico ico--s')}${t.pandRest(v.rest.length, rangNaam(v.restRang))}</p>` : ''}`, 'panden') : ''}`;
  }

  // ---------------------------------------------------------------- statusbezit (A2-9: GET /api/bezit → status)
  // Een kleine vitrine per ding: getekend als svg (licht linksboven, goud op nacht), zodat het iets is om naar te sparen.
  const VITRINE = {
    speedboot: `<path d="M18 66h112l14-10H40z" fill="url(#vg)"/><path d="M58 56l18-14h26l10 14z" fill="#1B2A36"/><path d="M80 44h18l6 10H74z" fill="#9FD3F2" opacity=".75"/>
      <path d="M10 72c20 4 40-4 60 0s40 4 60 0 20-4 30 0" stroke="#7FB8D6" stroke-width="2" fill="none" opacity=".6"/><path d="M130 64c10 2 18 0 26-4" stroke="#F3E7C8" stroke-width="2" fill="none" opacity=".7"/>`,
    renpaard: `<path d="M98 78V66c0-10-5-18-12-24 4-3 8-3 12-1l6-5c-3-9-10-16-20-19l-3-7-4 7c-13 1-22 10-22 21 0 7 4 12 9 15l2 6c-6 4-9 11-9 19v12z" fill="url(#vg)"/>
      <rect x="50" y="78" width="60" height="6" rx="2" fill="#8A5F10"/><path d="M80 18c-8 4-12 12-11 22M84 22c-6 4-8 10-8 18" stroke="#F3E7C8" stroke-width="1.6" fill="none" opacity=".55"/>
      <circle cx="74" cy="31" r="2" fill="#1B2A36"/><path d="M62 42c3 1 6 1 8-1" stroke="#1B2A36" stroke-width="1.6" fill="none"/>`,
    kunst: `<rect x="44" y="14" width="72" height="62" rx="2" fill="url(#vg)"/><rect x="52" y="22" width="56" height="46" fill="#1B2A36"/>
      <path d="M52 62l16-18 12 12 10-8 18 14v6H52z" fill="#5A8F7B"/><circle cx="96" cy="34" r="6" fill="#F3C969"/><path d="M80 8l-12 6h24z" fill="#C9A44E"/>`,
    jacht: `<path d="M12 66h126l10-12H26z" fill="url(#vg)"/><path d="M40 54l10-12h60l8 12z" fill="#EDE6D3"/><path d="M58 42l6-8h36l4 8z" fill="#EDE6D3"/>
      <path d="M54 46h56M66 38h30" stroke="#1B2A36" stroke-width="3"/><path d="M84 34V18M84 18l14 10H84" stroke="#C9A44E" stroke-width="2" fill="none"/>
      <path d="M6 72c22 4 44-4 66 0s44 4 66 0" stroke="#7FB8D6" stroke-width="2" fill="none" opacity=".6"/>`,
    eiland: `<ellipse cx="80" cy="70" rx="58" ry="10" fill="url(#vg)"/><path d="M84 66c0-16 2-30 8-42" stroke="#8A6A3A" stroke-width="4" fill="none"/>
      <path d="M92 24c-12-6-24-2-30 6 10-4 20-4 30-6zM92 24c10-8 22-6 28 2-10-4-18-4-28-2zM92 24c-4 8-14 12-22 12 8-4 14-8 22-12zM92 24c6 6 16 10 24 8-8-2-16-4-24-8z" fill="#5FA77A"/>
      <path d="M8 76c24 4 48-4 72 0s48 4 72 0" stroke="#7FB8D6" stroke-width="2" fill="none" opacity=".6"/>`
  };
  function vitrine(id, open) {
    return OW.ruw(`<svg class="vitrine__beeld${open ? '' : ' is-dicht'}" viewBox="0 0 160 88" aria-hidden="true" focusable="false">
      <defs><linearGradient id="vg-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6D27A"/><stop offset=".55" stop-color="#E9B949"/><stop offset="1" stop-color="#8A5F10"/></linearGradient></defs>
      ${(VITRINE[id] || '').replace(/url\(#vg\)/g, `url(#vg-${id})`)}</svg>`);
  }

  function statusKaart(t, x) {
    const bank = +tegoed().bank || 0;
    const vol = x.aantal >= x.max;
    const rand = (t.rand && t.rand[x.rand]) || x.rand;
    let voet;
    if (!x.open) voet = h`<span class="chip chip--slot">${ico('slot', 'ico ico--s')}${t.vanaf(rangNaam(x.vanafRang))}</span>`;
    else if (vol) voet = h`<span class="chip chip--messing">${ico('vink', 'ico ico--s')}${x.max > 1 ? t.statusAantal(x.aantal, x.max) : t.statusVanJou}</span>`;
    else voet = h`<button type="button" class="knop knop--klein" data-actie="bezit-status-koop" data-arg="${x.id}"${uitAttr(bank < x.prijs)}>${t.statusKoop(euro(x.prijs, 'kosten'))}</button>
      ${bank < x.prijs ? h`<small class="kleur-2">${t.teWeinig}</small>` : x.max > 1 && x.aantal ? h`<small class="kleur-2">${t.statusAantal(x.aantal, x.max)}</small>` : ''}`;
    return h`<li class="vitrine vitrine--${x.rand}${x.open ? '' : ' is-op-slot'}${x.aantal ? ' is-van-jou' : ''}" data-status="${x.id}">
      ${vitrine(x.id, x.open)}
      <div class="vitrine__tekst"><h3 class="vitrine__naam">${x.naam}</h3>
        <p class="vitrine__prijs getal">${euro(x.prijs, 'kosten')}</p>
        <p class="vitrine__geeft"><span class="vitrine__rand" aria-hidden="true"></span>${t.statusGeeft(x.titel, rand)}</p></div>
      <div class="vitrine__voet">${voet}</div></li>`;
  }

  function statusHtml(t, d) {
    const st = d.status;
    if (!st || !st.lijst) return '';
    return h`<div class="sectie__kop"><h2 id="bz-status-t">${t.status}</h2><span class="chip${st.titel ? ' chip--messing' : ''}">${st.titel ? t.statusTitel(st.titel) : t.statusGeenTitel}</span></div>
      <p class="bz-zin kleur-2">${t.statusZin}</p>
      ${st.uitgegeven > 0 ? h`<p class="bz-zin bz-status__uit">${ico('aanzien', 'ico ico--s')}<span>${t.statusUitgegeven(euro(st.uitgegeven, 'bezit'))}</span></p>` : ''}
      <ul class="vitrines" role="list">${st.lijst.map(x => statusKaart(t, x))}</ul>`;
  }

  function woningFeiten(t, x) {
    return h`<span>${ico('energie')}${t.tank(x.tank)}</span>${x.herstel ? h`<span>${ico('hart')}${t.herstel(OW.geld.procent(x.herstel))}</span>` : ''}<span>${ico('kluis')}${t.kluis(x.kluisMax)}</span>`;
  }

  function woningHtml(t, d) {
    const rang = +tegoed().rang || 0, bank = +tegoed().bank || 0;
    const nu = d.woning.nu;
    const hier = d.woning.soorten.find(x => x.id === nu.id) || d.woning.soorten[0];
    const tier = (w.T && w.T.tier) || 'gratis';
    const lijst = d.woning.soorten.filter(x => x.id !== nu.id && (!x.alleen || x.alleen === tier || x.vanafRang <= rang));
    const v = zichtbaar(lijst, rang, x => x.vanafRang);
    const rij = x => {
      const open = x.open;
      const brug = x.koop === 0;
      return h`<li><div class="rij woning-rij${open ? '' : ' is-op-slot'}">
        <span class="rij__icoon">${ico(open ? (brug ? 'bed' : 'deur') : 'slot')}</span>
        <span class="rij__tekst"><span class="rij__titel">${x.naam}</span><span class="feiten">${woningFeiten(t, x)}</span></span>
        <span class="woning-rij__knoppen">${!open
          ? h`<span class="chip ${x.alleen === 'hr' && x.vanafRang <= rang ? 'chip--hr' : 'chip--slot'}">${ico('slot', 'ico ico--s')}${x.alleen === 'hr' && x.vanafRang <= rang ? t.alleenHr : t.vanaf(rangNaam(x.vanafRang))}</span>`
          : brug ? h`<button type="button" class="knop knop--klein" data-actie="bezit-woning" data-arg="${x.id}:gratis">${t.terugNaarBrug}</button>`
          : h`<button type="button" class="knop knop--klein" data-actie="bezit-woning" data-arg="${x.id}:huur"${uitAttr(bank < x.huur)}>${t.huren(euro(x.huur, 'kosten'))}</button>
             <button type="button" class="knop knop--klein" data-actie="bezit-woning" data-arg="${x.id}:koop"${uitAttr(bank < x.koop)}>${t.kopen(euro(x.koop, 'kosten'))}</button>`}</span>
      </div></li>`;
    };
    return h`<div class="kaart__kop"><span class="rij__icoon rij__icoon--messing">${ico('deur')}</span>
        <div class="krimp"><h2 class="kaart__titel" id="bz-woning-t">${t.woning}</h2><p class="kaart__sub">${t.woningZin}</p></div></div>
      <div class="woning-nu">
        <span class="chip chip--messing">${ico('vink', 'ico ico--s')}${t.hierWoon}</span>
        <b class="woning-nu__naam">${hier.naam}</b>
        <span class="kleur-2 woning-nu__wijze">${nu.wijze === 'huur' ? t.gehuurd(euro(hier.huur, 'kosten')) : nu.wijze === 'koop' ? t.gekochtWoning : t.gratis}</span>
        <span class="feiten">${woningFeiten(t, hier)}</span>
        ${nu.achterstand ? h`<p class="foutvak">${ico('let-op')}<span>${t.achterstand(nu.achterstand)}</span></p>` : ''}
      </div>
      ${v.open.length + v.toon.length ? meer(t.verhuizen, false, h`<ul class="lijst lijst--plat" role="list">${v.open.concat(v.toon).map(rij)}</ul>
        ${v.rest.length ? h`<p class="bz-rest kleur-2">${ico('slot', 'ico ico--s')}${t.woningRest(v.rest.length, rangNaam(v.restRang))}</p>` : ''}`, 'woning') : ''}`;
  }

  function belastingHtml(t, d) {
    const b = d.belasting;
    return h`<div class="kaart__kop"><span class="rij__icoon">${ico('bank')}</span>
        <div class="krimp"><h2 class="kaart__titel" id="bz-bel-t">${t.belasting}</h2>
        <p class="kaart__sub">${b.morgen > 0 ? t.belastingMorgen(euro(b.morgen, 'kosten')) : t.belastingGeen(euro(b.vrijstelling, 'bezit'))}</p></div></div>
      <div class="bz-twee">
        <div class="stat"><span class="stat__label">${t.vermogen}</span><span class="stat__getal getal">${OW.geld.tekst(b.vermogen, { soort: 'bezit', ruimte: 'krap' })}</span></div>
        <div class="stat"><span class="stat__label">${t.vrijstelling}</span><span class="stat__getal getal">${OW.geld.tekst(b.vrijstelling, { soort: 'bezit', ruimte: 'krap' })}</span></div>
      </div>`;
  }

  function autosHtml(t, d) {
    const n = d.autos.van.length;
    return h`<a class="rij" href="/game/straat/autos" data-nav>
      <span class="rij__icoon">${ico('auto')}</span>
      <span class="rij__tekst"><span class="rij__titel">${t.autos}</span><span class="rij__sub">${t.autosZin(n)}</span></span>
      <span class="rij__meta"><b>${n} / ${d.autos.garage}</b></span>${ico('pijl-r', 'ico rij__pijl')}</a>`;
  }

  function laadHtml(t, soort) {
    const fout = geldbron.fout(soort);
    return fout
      ? h`<div class="foutvak">${ico('info')}<div class="stapel stapel--klein"><p>${t.fout} ${fout.fout || ''}</p>
          <button type="button" class="knop knop--klein" data-actie="geld-opnieuw" data-arg="${soort}">${t.opnieuw}</button></div></div>`
      : h`<div class="geld-laden" aria-busy="true"><span class="vh">${t.laden}</span><span class="skelet geld-laden__balk"></span>
          <span class="skelet geld-laden__balk"></span><span class="skelet geld-laden__balk"></span><p class="geld-laden__traag kleur-2">${t.traag}</p></div>`;
  }
  OW.geldLaden = laadHtml;

  // live kas: alleen de tekst van de bedragen, één keer per tik
  let opening = 0;
  function kasKlok(pagina) {
    const mijn = ++opening;
    const root = document.getElementById('pagina');
    const uit = OW.klok.op(() => {
      if (mijn !== opening || !OW.router.huidig || OW.router.huidig.id !== pagina || !root) { uit(); return; }
      const d = data(), t = TX();
      if (!d || !t) return;
      for (const el of root.querySelectorAll('[data-kas]')) {
        const s = euro(kasNu(+el.getAttribute('data-k0'), +el.getAttribute('data-n'), d), 'bezit');
        if (el.textContent !== s) el.textContent = s;
      }
      const tot = kasTotaal(d);
      const a = root.querySelector('[data-kas-totaal]');
      if (a) { const s = euro(tot, 'bezit'); if (a.textContent !== s) a.textContent = s; }
      const k = root.querySelector('[data-kas-knop]');
      if (k && tot >= 100) { const s = t.kasKnop(euro(tot, 'bezit')); if (k.textContent !== s) k.textContent = s; }
    });
    return uit;
  }
  OW.bezitReken.klok = kasKlok;

  // ================================================================ de pagina
  OW.pagina('geld-bezit', {
    pad: '/game/geld/bezit', titel: 'Bezit',
    bouw(root, p) {
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="bezit geldpagina">
          <section class="geldbeeld" aria-labelledby="bz-t">
            <canvas class="geldbeeld__doek" width="1200" height="320" aria-hidden="true" data-eigen></canvas>
            <canvas class="geldbeeld__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
            <span data-vak="bz-beeld" hidden></span>
            <div class="geldbeeld__tekst"><h1 id="bz-t" tabindex="-1">${t.titel}</h1><p>${t.zin}</p></div>
          </section>
          <div class="geld-raster">
            <div class="kolom">
              <section class="kaart kaart--ruim bz-kas" aria-label="${t.inKas}" data-vak="bz-kas"></section>
              <section class="bz-sectie" aria-labelledby="bz-zaken-t" data-vak="bz-zaken"></section>
              <section class="bz-sectie" aria-labelledby="bz-panden-t" data-vak="bz-panden"></section>
              <section class="bz-sectie bz-status" aria-labelledby="bz-status-t" data-vak="bz-status"></section>
            </div>
            <div class="kolom">
              <section class="kaart kaart--ruim bz-woning" aria-labelledby="bz-woning-t" data-vak="bz-woning"></section>
              <section class="kaart kaart--ruim bz-bel" aria-labelledby="bz-bel-t" data-vak="bz-bel"></section>
              <div class="lijst bz-autos" data-vak="bz-autos"></div>
            </div>
          </div></div>`;
      });
      const doek = () => root.querySelector('.geldbeeld__doek');
      p.vak('bz-beeld', () => document.documentElement.getAttribute('data-dagdeel') || '', () => { OW.geldbeeld.teken(doek(), 'winkels'); OW.geldbeeld.persoon(root); return ''; });

      const S = () => geldbron.sleutel('bezit');
      const T0 = () => [JSON.stringify(tegoed()), (w.T && w.T.tier) || ''];
      const met = (f, extra) => () => {
        const t = TX(), d = data();
        if (!t) return '';
        if (!d) return extra === 'kas' ? laadHtml(t, 'bezit') : '';
        return f(t, d);
      };
      // een verbouwing of verkooptermijn die afloopt: één keer opnieuw ophalen
      const wacht = () => {
        const d = data();
        if (!d) return 0;
        const nu = OW.nu();
        let m = 0;
        for (const z of eigenZaken(d)) if (z.bouwt && z.bouwt.klaar <= nu) m = Math.max(m, z.bouwt.klaar);
        let v = 0;
        for (const x of d.panden.van) if (x.verkopenVanaf <= nu) v++;
        if (m && p.ui.opgehaaldVoor !== m) { p.ui.opgehaaldVoor = m; setTimeout(() => geldbron.haal('bezit').catch(() => {}), 0); }
        return m + ':' + v;
      };
      p.vak('bz-kas', () => [S(), ...T0()], met(kasHtml, 'kas'));
      p.vak('bz-zaken', () => [S(), wacht(), ...T0()], met(zakenHtml));
      p.vak('bz-panden', () => [S(), wacht(), ...T0()], met(pandenHtml));
      p.vak('bz-status', () => [S(), ...T0()], met(statusHtml));
      p.vak('bz-woning', () => [S(), ...T0()], met(woningHtml));
      p.vak('bz-bel', () => [S()], met(belastingHtml));
      p.vak('bz-autos', () => [S()], met(autosHtml));

      kasKlok('geld-bezit');
      geldbron.haal('bezit').catch(() => {});
    }
  });

  // ================================================================ acties
  const neem = a => geldbron.neem('bezit', a);
  const post = (url, lijf) => OW.api.post(url, lijf).then(neem);
  const zaakVan = id => data() && data().zaken.lijst.find(z => z.id === id);
  const uit = el => el && el.getAttribute('aria-disabled') === 'true';

  OW.actie('geld-opnieuw', arg => geldbron.haal(String(arg || 'bezit')));

  OW.actie('bezit-ophalen', async (arg, el) => {
    if (uit(el)) return;
    const a = await post('/api/bezit/ophalen', {});
    const s = a && a.opgehaald ? a.opgehaald.samen : 0;
    OW.meld({ soort: s > 0 ? 'winst' : 'info', titel: s > 0 ? TX().opgehaald(euro(s, 'bezit')) : TX().nietsOpTeHalen, ico: 'zak' });
  });

  OW.actie('bezit-zaak-koop', async (arg, el) => {
    const t = TX(), z = zaakVan(String(arg));
    if (!z || uit(el)) return;
    const bank = +tegoed().bank || 0;
    const koop = async () => {
      await post('/api/bezit/zaak/koop', { zaak: z.id });
      OW.meld({ soort: 'winst', titel: t.gekocht(z.naam), ico: ZAAK_ICO[z.id] || 'zaak' });
    };
    if (z.prijs * 2 >= bank) OW.geldvraag({ titel: t.vraagKoop(z.naam), zin: t.vraagKoopZin(euro(z.prijs, 'kosten'), euro(bank, 'bezit')), knop: t.koop(euro(z.prijs, 'kosten')), doe: koop, opener: el });
    else await koop();
  });

  OW.actie('bezit-verbouw', async (arg, el) => {
    const t = TX(), z = zaakVan(String(arg));
    if (!z || !z.verbouw || uit(el)) return;
    const bank = +tegoed().bank || 0;
    const doe = async () => {
      const a = await post('/api/bezit/zaak/verbouw', { zaak: z.id });
      if (a && a.verbouw) OW.meld({ soort: 'info', titel: t.verbouwBegonnen(z.naam, a.verbouw.naar), ico: 'hamer' });
    };
    if (z.verbouw.prijs * 2 >= bank) OW.geldvraag({ titel: z.naam, zin: t.vraagKoopZin(euro(z.verbouw.prijs, 'kosten'), euro(bank, 'bezit')), knop: t.verbouw(euro(z.verbouw.prijs, 'kosten')), doe, opener: el });
    else await doe();
  });

  OW.actie('bezit-zaak-verkoop', (arg, el) => {
    const t = TX(), z = zaakVan(String(arg));
    if (!z) return;
    OW.geldvraag({
      titel: t.vraagVerkoop(z.naam), zin: t.vraagVerkoopZin(euro(z.verkoop, 'bezit'), euro(z.inleg, 'bezit')), knop: t.verkopen, soort: 'gevaar', opener: el,
      doe: async () => {
        const a = await post('/api/bezit/zaak/verkoop', { zaak: z.id });
        if (a && a.verkocht) OW.meld({ soort: 'info', titel: t.verkochtZaak(z.naam, euro(a.verkocht.terug + a.verkocht.kas, 'bezit')), ico: 'zak' });
      }
    });
  });

  OW.actie('bezit-pand-verkoop', (arg, el) => {
    const t = TX(), d = data();
    const pd = d && d.panden.van.find(x => x.id === +arg);
    if (!pd) return;
    const naam = (d.panden.soorten.find(s => s.id === pd.pand) || {}).naam || pd.pand;
    OW.geldvraag({
      titel: t.vraagPandVerkoop(naam), zin: t.vraagPandVerkoopZin(euro(pd.waarde - notaris(pd.waarde), 'bezit'), euro(pd.waarde, 'bezit')),
      knop: t.verkopen, soort: 'gevaar', opener: el,
      doe: async () => {
        const a = await post('/api/bezit/pand/verkoop', { id: pd.id });
        if (a && a.verkocht) OW.meld({ soort: 'info', titel: t.pandVerkocht(naam, euro(a.verkocht.terug, 'bezit')), ico: 'pand' });
      }
    });
  });

  // een pand kopen: hetzelfde bedragblad als op de bank. Het bedrag is het zwarte deel (mag 0 zijn); de uitkomst rekent
  // koopsom, overdracht, wat het zwart dekt en wat er van je bank gaat. Het blad is dicht voor de server antwoordt.
  OW.actie('bezit-pand-koop', (arg, el) => {
    const t = TX(), d = data();
    const pd = d && d.panden.soorten.find(x => x.id === String(arg));
    if (!pd || uit(el)) return;
    const plafond = zwartMax(pd.prijs), kosten = vastgoedKosten();
    const dekt = c => Math.floor(c * (1 - kosten));
    const vanBank = c => pd.prijs - dekt(c) + pd.overdracht;
    const regel = (a, b, k) => h`<div><dt>${a}</dt><dd class="getal${k ? ' ' + k : ''}">${b}</dd></div>`;
    OW.bedragblad({
      titel: t.pandKoopTitel(pd.naam), uitleg: t.pandKoopZin, opener: el, klasse: 'blad--pand',
      label: t.zwartLabel, nulMag: true,
      // in hele euro's, zodat het veld, de som en de knop hetzelfde bedrag tonen
      max: () => Math.floor(Math.min(plafond, +tegoed().zwart || 0) / 100) * 100,
      maxTekst: () => t.zwartHulp(euro(plafond, 'bezit')),
      knop: c => t.pandKoopKnop(euro(vanBank(c), 'kosten')),
      fout: c => (vanBank(c) > (+tegoed().bank || 0) ? t.teWeinigBank(euro(vanBank(c), 'kosten')) : ''),
      uitkomst: c => h`<dl class="pandkoop__som">${regel(t.koopsom, euro(pd.prijs, 'kosten'))}${regel(t.overdrachtLabel, euro(pd.overdracht, 'kosten'))}
        ${c > 0 ? regel(t.zwartLabel, '−' + euro(c, 'bezit'), 'kleur-zwart') : ''}
        <div class="pandkoop__totaal"><dt>${t.vanBank}</dt><dd class="getal">${euro(vanBank(c), 'kosten')}</dd></div></dl>
        ${c > 0 ? h`<p class="pandkoop__dekt kleur-2">${t.zwartDekt(euro(c, 'bezit'), euro(dekt(c), 'bezit'))}</p>
          <p class="risico-regel">${ico('let-op')}<span>${t.zwartRisico}</span></p>` : ''}`,
      doe: c => post('/api/bezit/pand/koop', c > 0 ? { pand: pd.id, zwart: c } : { pand: pd.id }).then(a => {
        if (a && a.mislukt) OW.meld({ soort: 'verlies', titel: t.pandMislukt(euro(a.mislukt.zwart)), ico: 'pand' });
        else OW.meld({ soort: 'winst', titel: t.pandGekocht(pd.naam), ico: 'pand' });
      }, e => {
        if (!(e && e.code === 'ander_apparaat')) OW.meld({ soort: 'fout', titel: (e && e.name === 'ApiFout' && e.status < 500 && e.fout) || 'Dat lukte niet. Probeer het nog eens.', ico: 'let-op' });
        if (!(e && e.name === 'ApiFout')) OW.fout(e, 'pand kopen');
      })
    });
  });

  // statusbezit kopen: een vraag met het bedrag en dat het geld weg is (OW.geldvraag: één verzoek tegelijk, een fout blijft
  // in het venster, daarna het schild tegen de tweede tik)
  OW.actie('bezit-status-koop', (arg, el) => {
    const t = TX(), d = data();
    const x = d && d.status && d.status.lijst.find(s => s.id === String(arg));
    if (!x || !x.open || uit(el) || x.aantal >= x.max) return;
    const rand = (t.rand && t.rand[x.rand]) || x.rand;
    OW.geldvraag({
      titel: t.statusVraag(x.naam), zin: t.statusVraagZin(euro(x.prijs, 'kosten'), x.titel, rand), knop: t.statusBetaal(euro(x.prijs, 'kosten')), opener: el,
      doe: async () => {
        const a = await post('/api/bezit/status/koop', { ding: x.id });
        const g = a && a.gekocht;
        if (!g) return;
        OW.meld({ soort: 'winst', titel: x.max > 1 && g.aantal > 1 ? t.statusGekochtMeer(g.aantal, x.max) : t.statusGekocht(x.naam, (a.status && a.status.titel) || x.titel), ico: 'aanzien' });
      }
    });
  });

  OW.actie('bezit-woning', (arg, el) => {
    const t = TX(), d = data();
    const [id, wijze] = String(arg).split(':');
    const x = d && d.woning.soorten.find(s => s.id === id);
    if (!x || uit(el)) return;
    const nu = d.woning.nu;
    let oud = '';
    if (nu.wijze === 'koop') {
      const W = OW.data && OW.data.woningen;
      const ow = W && W.woning(nu.id);
      if (ow) oud = t.oudVerkocht(ow.naam, euro(W.terug(ow), 'bezit'));
    }
    const zin = wijze === 'huur' ? t.vraagVerhuisHuur(euro(x.huur, 'kosten'), oud) : wijze === 'koop' ? t.vraagVerhuisKoop(euro(x.koop, 'kosten'), oud) : oud;
    OW.geldvraag({
      titel: t.vraagVerhuis(x.naam), zin: zin || ' ', knop: wijze === 'koop' ? t.kopen(euro(x.koop, 'kosten')) : wijze === 'huur' ? t.huren(euro(x.huur, 'kosten')) : t.verhuisKnop, opener: el,
      doe: async () => {
        await post('/api/bezit/woning', { woning: x.id, wijze });
        OW.meld({ soort: 'info', titel: t.verhuisd(x.naam), ico: 'deur' });
      }
    });
  });
})(globalThis);
