/* mg/mg-invoer.js (M1-09, ontwerp 02 §4.2, advies 02-techniek/10 §3.2 en §3.6, 03-ui/07 T-30 en T-31).
 *
 * Invoer van een minigame, zo direct als het kan:
 *   - één keydown en keyup op window (capture) en pointerdown, pointerup en pointercancel op het speelveld; nooit click,
 *     keyup of pointerup om iets te laten gebeuren;
 *   - besturing op e.code (indeling en NumLock maken niet uit), overtypen op e.key; e.repeat telt niet, behalve bij een
 *     actie met `vasthouden`; muis alleen de hoofdknop; elke vinger is een eigen druk;
 *   - het tijdstip komt uit de gebeurtenis zelf (e.timeStamp), niet uit het volgende beeld;
 *   - Spatie of Enter op een knop in de overlay is alleen die knop (T-30); Escape en P pauzeren (T-28);
 *   - niets zwaars in de handler: geen layout lezen (de plek van het veld komt uit een ResizeObserver in mg-doek), geen HTML.
 *
 *   MG.cijfers(n)                     {codes: Digit1..n en Numpad1..n (de tiende is 0), waarde: {code: 0..n−1}}
 *   MG.maakInvoer(o)                  → {weg(), los()}: o = {acties, veld, plek(), druk(ev, e), pauze(reden), toets(e)}
 *   MG.tijdVan(e)                     tijdstempel van de gebeurtenis op de klok van performance.now()
 *   MG.correctie.lees() / .bewaar(c)  localStorage `mg_corr` per bron (met try/catch; leeg in een privévenster)
 *   MG.correctie.voor(bron, frameMed, opgeslagen) → {ms, gekalibreerd}
 *   MG.correctie.bijstellen(timing, gebruikt, opgeslagen) → nieuwe opgeslagen waarden (of null als er te weinig drukken waren)
 * Getallen (basis 15/15/45 ms, 1,5 × de mediane frametijd, 0 tot 150 ms, bijstellen met de helft en hooguit 20 ms na 8
 * drukken) komen uit de minigametabel (CORRECTIE).
 */
// tekst-check: uitzondering-bestand hoofdletters tagnamen (BUTTON), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};
  const SLEUTEL = 'mg_corr';
  const KNOP = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/;
  const klem = (x, a, b) => (x < a ? a : x > b ? b : x);

  MG.cijfers = function (n) {
    const codes = [], waarde = {};
    for (let i = 1; i <= n; i++) {
      const c = i === 10 ? 0 : i;
      for (const pre of ['Digit', 'Numpad']) { codes.push(pre + c); waarde[pre + c] = i - 1; }
    }
    return { codes, waarde };
  };

  // geldig als het tijdstempel op de klok van performance.now() ligt en niet ouder is dan 1 s
  MG.tijdVan = function (e) {
    const nu = w.performance.now();
    const ts = e && e.timeStamp;
    return ts > 0 && ts <= nu + 1 && nu - ts < 1000 ? ts : nu;
  };

  // acties uit het spel of de tabel → opzoektabellen
  function kaart(acties) {
    const code = new Map();
    const tekens = [];
    const tik = { veld: null, zones: {}, knop: null };
    for (const [actie, a] of Object.entries(acties || {})) {
      let codes = a.codes;
      let waardeVan = null;
      if (codes === 'cijfers') { const c = MG.cijfers(a.n || 9); codes = c.codes; waardeVan = c.waarde; }
      else if (codes && !Array.isArray(codes) && codes.codes) { waardeVan = codes.waarde; codes = codes.codes; }
      for (const c of codes || []) code.set(c, { actie, waarde: waardeVan ? waardeVan[c] : null, vasthouden: !!a.vasthouden });
      (a.extra || []).forEach((c, i) => code.set(c, { actie, waarde: i, vasthouden: !!a.vasthouden }));
      if (a.tekens) {
        const re = a.tekens instanceof RegExp ? a.tekens : null;
        const lijst = re ? null : String(a.tekens).toUpperCase();
        tekens.push({ actie, past: k => k.length === 1 && (re ? re.test(k) : lijst.includes(k.toUpperCase())) });
      }
      if (a.tik === 'veld') tik.veld = { actie, vasthouden: !!a.vasthouden };
      else if (typeof a.tik === 'string' && a.tik.startsWith('zone:')) tik.zones[a.tik.slice(5)] = { actie, vasthouden: !!a.vasthouden };
      else if (a.tik) tik.knop = tik.knop || { actie, vasthouden: !!a.vasthouden };
    }
    return { code, tekens, tik };
  }
  MG.invoerKaart = kaart;

  MG.maakInvoer = function (o) {
    const k = kaart(o.acties);
    const vast = new Map();                         // code of pointerId → actie (vasthouden)
    const veld = o.veld;

    function opToets(e) {
      if (e.code === 'Escape' || (e.code === 'KeyP' && !k.code.has('KeyP'))) {
        if (!e.repeat) o.pauze('toets', e);
        return;
      }
      if (e.target && KNOP.test(e.target.tagName)) return;          // T-30: de knop zelf handelt Spatie en Enter af
      let m = k.code.get(e.code);
      if (!m && e.key) {
        const t = k.tekens.find(x => x.past(e.key));
        if (t) m = { actie: t.actie, waarde: e.key.toUpperCase(), vasthouden: false };
      }
      if (!m) { if (o.toets) o.toets(e); return; }
      e.preventDefault();
      if (e.repeat && !m.vasthouden) return;
      if (m.vasthouden) { if (vast.has(e.code)) return; vast.set(e.code, m); }
      o.druk({ actie: m.actie, waarde: m.waarde, bron: 'toets', ts: MG.tijdVan(e), code: e.code, los: false }, e);
    }
    function opToetsLos(e) {
      const m = vast.get(e.code);
      if (!m) return;
      vast.delete(e.code);
      o.druk({ actie: m.actie, waarde: m.waarde, bron: 'toets', ts: MG.tijdVan(e), code: e.code, los: true }, e);
    }
    function opTik(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const knop = e.target && e.target.closest ? e.target.closest('[data-mg-waarde],[data-mg-actie],button') : null;
      if (knop && knop.tagName === 'BUTTON' && !knop.hasAttribute('data-mg-waarde')) return;   // pauzeknop e.d.
      const p = o.plek ? o.plek(e.clientX, e.clientY) : { x: 0, y: 0, deel: 0.5 };
      let m = null, waarde = null;
      if (knop && knop.hasAttribute('data-mg-waarde')) {
        m = knop.hasAttribute('data-mg-actie') ? { actie: knop.getAttribute('data-mg-actie') } : k.tik.knop;
        waarde = knop.getAttribute('data-mg-waarde');
        if (/^-?\d+$/.test(waarde)) waarde = +waarde;
      } else if (k.tik.zones.links || k.tik.zones.rechts || k.tik.zones.midden) {
        const z = p.deel < 1 / 3 ? 'links' : p.deel > 2 / 3 ? 'rechts' : 'midden';
        m = k.tik.zones[z] || (z === 'midden' ? k.tik.veld : null);
      } else m = k.tik.veld;
      const bron = e.pointerType === 'mouse' ? 'muis' : 'tik';
      if (!m) { o.druk({ actie: null, bron, ts: MG.tijdVan(e), x: p.x, y: p.y, los: false }, e); return; }
      e.preventDefault();
      if (m.vasthouden) vast.set('p' + e.pointerId, m);
      o.druk({ actie: m.actie, waarde, bron, ts: MG.tijdVan(e), x: p.x, y: p.y, los: false }, e);
    }
    function opTikLos(e) {
      const m = vast.get('p' + e.pointerId);
      if (!m) return;
      vast.delete('p' + e.pointerId);
      o.druk({ actie: m.actie, waarde: m.waarde, bron: e.pointerType === 'mouse' ? 'muis' : 'tik', ts: MG.tijdVan(e), los: true }, e);
    }
    const geenMenu = e => e.preventDefault();

    w.addEventListener('keydown', opToets, true);
    w.addEventListener('keyup', opToetsLos, true);
    veld.addEventListener('pointerdown', opTik);
    veld.addEventListener('pointerup', opTikLos);
    veld.addEventListener('pointercancel', opTikLos);
    veld.addEventListener('contextmenu', geenMenu);

    return {
      kaart: k,
      // alles wat vastgehouden wordt, los (bij pauze)
      los() {
        const ts = w.performance.now();
        for (const [c, m] of vast) o.druk({ actie: m.actie, waarde: m.waarde, bron: c[0] === 'p' ? 'tik' : 'toets', ts, los: true }, null);
        vast.clear();
      },
      weg() {
        w.removeEventListener('keydown', opToets, true);
        w.removeEventListener('keyup', opToetsLos, true);
        veld.removeEventListener('pointerdown', opTik);
        veld.removeEventListener('pointerup', opTikLos);
        veld.removeEventListener('pointercancel', opTikLos);
        veld.removeEventListener('contextmenu', geenMenu);
        vast.clear();
      }
    };
  };

  // ---------------------------------------------------------------- correctie per bron
  MG.correctie = {
    lees() {
      try {
        const x = JSON.parse(w.localStorage.getItem(SLEUTEL) || 'null');
        return x && typeof x === 'object' ? x : {};
      } catch (e) { return {}; }
    },
    bewaar(c) {
      try { w.localStorage.setItem(SLEUTEL, JSON.stringify(c)); } catch (e) { /* vol, uit of privé */ }
    },
    voor(bron, frameMed, opgeslagen) {
      const C = MG.tabel().CORRECTIE;
      const eigen = opgeslagen && typeof opgeslagen[bron] === 'number' && isFinite(opgeslagen[bron]);
      if (eigen) return { ms: klem(opgeslagen[bron], 0, C.max), gekalibreerd: true };
      const f = isFinite(frameMed) && frameMed > 0 ? frameMed : 1000 / 60;
      return { ms: klem(C.basis[bron] + C.perFrame * f, 0, C.max), gekalibreerd: false };
    },
    // na een spel: per bron met genoeg drukken binnen 2 × het venster de helft van de mediane fout erbij, hooguit 20 ms
    bijstellen(timing, gebruikt, opgeslagen) {
      const C = MG.tabel().CORRECTIE;
      const uit = Object.assign({}, opgeslagen || {});
      let veranderd = false;
      for (const bron of ['toets', 'tik', 'muis']) {
        const f = timing.filter(x => x.bron === bron && x.binnen).map(x => x.fout).sort((a, b) => a - b);
        if (f.length < C.bijstellen.minDrukken || !(bron in gebruikt)) continue;
        const med = f[Math.floor(f.length / 2)];
        const stap = klem(C.bijstellen.deel * med, -C.bijstellen.max, C.bijstellen.max);
        uit[bron] = Math.round(klem(gebruikt[bron] + stap, 0, C.max) * 10) / 10;
        veranderd = true;
      }
      return veranderd ? uit : null;
    }
  };
})(globalThis);
