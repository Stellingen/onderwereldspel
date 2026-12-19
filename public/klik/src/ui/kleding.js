/* ui/kleding.js (afwerkronde 2, speeltest mobiel punt 1): één bron voor wat je personage draagt.
 *
 * Wat je aan hebt staat op de server (de kast: `aan` en `toon`, GET /api/uitrusting). Elke plek die je personage tekent
 * (HUD, Start, kopbeelden, Jij, familie, profiel, Uitrusting) gaat via OW.schil.tekenPersoon, en die vraagt de kleding aan
 * OW.schil.kleding(). Dit bestand zet die functie: de kast van de server, omgezet naar de basiskleding die de tekenaar kent.
 * Na aan- of uittrekken (Uitrusting, outfits) roept de pagina OW.kleding.zet(kast) aan; dan tekent elk personage dat al in
 * beeld staat meteen opnieuw. Bij het opstarten haalt dit bestand de kast één keer op (na het eerste beeld, in rust). Tot
 * die er is, staat de laatst bekende kast van dit apparaat klaar (localStorage, alleen gemak; de server blijft de bron).
 *
 *   OW.kleding.zet(kast)            {aan, toon} van de server (elk antwoord van /api/uitrusting heeft `kast`)
 *   OW.kleding.stand()              {aan, toon} of null
 *   OW.kleding.haal()               Promise: de kast opnieuw van de server
 *   OW.kleding.voorTekenaar(aan, toon)  {plek: {id, variant}} voor OW.Persoon, aangevuld met Catalogus.START (null = niets aan)
 *   OW.kleding.metStart(z)          dezelfde aanvulling voor een eigen keuze (Uitrusting tijdens het passen)
 *   OW.kleding.zichtbaar(aan, toon, pas), OW.kleding.kleur(id, variant)   voor Uitrusting en de maker
 *
 * De omzetting heeft de catalogus nodig (OW.Catalogus, bundel persoon). Zolang die er niet is, geeft voorTekenaar null; de
 * tekenaar zelf is er dan ook nog niet, dus er wordt niets verkeerd getekend.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const CAT = () => OW.Catalogus || null;
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const BEWAAR = 'ow_kast';

  let stand = null;            // {aan, toon} van de server
  let bezig = null;
  let versie = 0;

  // ---------------------------------------------------------------- omzetten naar de tekenaar
  const stuk = id => { const C = CAT(); return C && C.PER_ID[id] ? C.PER_ID[id] : null; };
  function persoon() {
    const ch = w.S && w.S.profiel && isObj(w.S.profiel.char) && Object.keys(w.S.profiel.char).length ? w.S.profiel.char : null;
    return ch || (OW.Persoon && OW.Persoon.VOORBEELDEN ? OW.Persoon.VOORBEELDEN[0] : null);
  }
  // wat je ziet: uiterlijk los van effect (toon) over wat je draagt; pas = het stuk dat je in Uitrusting past
  function zichtbaar(aan, toon, pas) {
    const z = {};
    const C = CAT();
    if (!C) return z;
    aan = aan || {};
    for (const p of C.PLEKKEN) {
      if (pas && pas.plek === p) { if (pas.w) z[p] = pas.w; continue; }
      const t = toon && toon[p];
      if (t === false) continue;
      // alleen wat de catalogus nog kent, op zijn eigen plek (een oude kast van dit apparaat kan vervallen stukken hebben)
      const kent = x => isObj(x) && stuk(x.id) && stuk(x.id).plek === p;
      if (kent(t)) z[p] = t;
      else if (kent(aan[p])) z[p] = aan[p];
    }
    return z;
  }
  // kleur (hex) en materiaal van een variant, uit de paletten van het model via de catalogus
  const KLEUR = new Map();
  function kleur(id, variant) {
    const k = id + '|' + variant;
    let x = KLEUR.get(k);
    if (!x) {
      const s = stuk(id), p = persoon();
      const r = s && p ? CAT().stukken(p, { [s.plek]: { id, variant } })[0] : null;
      x = r && r.c ? { c: r.c.c, c2: r.c2 ? r.c2.c : null, mat: r.mat || null } : { c: '#7c7f84', c2: null, mat: null };
      if (s && p) KLEUR.set(k, x);
    }
    return x;
  }
  // Wat de tekenaar (OW.Man via Persoon.beeld) krijgt: de stukken uit de catalogus zoals je ze ziet, met op een lege plek
  // van bovenlijf, broek en schoenen de startkleren (Catalogus.START: zwart T-shirt, spijkerbroek, zwarte sneakers), zodat
  // de man nooit half bloot staat. Zonder iets: null (dan kiest de tekenaar zelf de startkleren).
  function metStart(z) {
    const C = CAT();
    if (!C || !z || !Object.keys(z).length) return null;
    const uit = Object.assign({}, z);
    const bedekt = p => Object.keys(uit).some(q => { const s = stuk(uit[q] && uit[q].id); return s && Array.isArray(s.bedekt) && s.bedekt.includes(p); });
    for (const p of Object.keys(C.START || {})) if (!uit[p] && !bedekt(p)) uit[p] = { id: C.START[p].id, variant: C.START[p].variant };
    return uit;
  }
  const tekenAan = z => metStart(z);
  const voorTekenaar = (aan, toon) => tekenAan(zichtbaar(aan, toon, null));

  // ---------------------------------------------------------------- de bron voor de schil
  // wat OW.schil.tekenPersoon tekent: de kast van de server; zonder kast null (dan de basiskleding van je personage)
  function bron() { return stand ? voorTekenaar(stand.aan, stand.toon) : null; }
  function koppel() { if (OW.schil && OW.schil.kleding !== bron) OW.schil.kleding = bron; }

  // elk personage dat al in beeld staat opnieuw tekenen (de schil zet in doek.__persoon: bundel|beeld|maat|...)
  function tekenAlles() {
    if (!OW.schil || !OW.schil.tekenPersoon || !w.document) return;
    for (const c of w.document.querySelectorAll('canvas')) {
      if (typeof c.__persoon !== 'string' || !c.isConnected) continue;
      const d = c.__persoon.split('|');
      try { const r = OW.schil.tekenPersoon(c, { beeld: d[1] || 'hoofd', maat: +d[2] || 48 }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* volgende */ }
    }
  }

  const eigenaar = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
  function zet(kast) {
    if (!isObj(kast)) return;
    const nieuw = { aan: isObj(kast.aan) ? kast.aan : {}, toon: isObj(kast.toon) ? kast.toon : {} };
    const anders = !stand || JSON.stringify(stand) !== JSON.stringify(nieuw);
    stand = nieuw;
    koppel();
    if (!anders) return;
    versie++;
    if (OW.bewaar && OW.bewaar.lokaal) OW.bewaar.lokaal(BEWAAR, { wie: eigenaar(), kast: nieuw });   // localStorage alleen via kern/bewaar.js
    tekenAlles();
    if (OW.na) OW.na(false);
  }
  function haal() {
    if (!bezig) {
      bezig = OW.api.get('/api/uitrusting').then(d => { if (d && d.kast) zet(d.kast); return stand; }, () => stand)
        .finally(() => { bezig = null; });
    }
    return bezig;
  }

  OW.kleding = { zet, stand: () => stand, haal, voorTekenaar, zichtbaar, kleur, metStart, versie: () => versie };

  // ---------------------------------------------------------------- opstarten
  // na de hele kern-bundel (de schil laadt na dit bestand): koppelen, de laatst bekende kast van dit apparaat, dan de server
  setTimeout(function start() {
    koppel();
    if (!OW.gestart || !OW.opstart) { setTimeout(start, 200); return; }
    const ik = eigenaar();
    if (!ik || !(w.S && w.S.profiel && isObj(w.S.profiel.char) && Object.keys(w.S.profiel.char).length)) {
      // nog geen personage (Wie ben jij?): later nog eens
      setTimeout(start, 2000);
      return;
    }
    if (!stand) {
      try {
        const x = JSON.parse(w.localStorage.getItem(BEWAAR) || 'null');
        if (x && x.wie === ik && isObj(x.kast)) { stand = { aan: x.kast.aan || {}, toon: x.kast.toon || {} }; koppel(); tekenAlles(); }
      } catch (e) { /* geen opslag */ }
    }
    const k = OW.opstart.kast;                    // als de opstart de kast meestuurt (verzoek aan de server), meteen die
    if (isObj(k)) zet(k);
    else haal();
    // de tekenaar en de catalogus komen later (bundel persoon, in rust): dan alles één keer opnieuw met de kast
    (function wachtOpCatalogus(n) {
      if (CAT() && OW.Persoon) { if (stand) tekenAlles(); return; }
      if (n < 150) setTimeout(() => wachtOpCatalogus(n + 1), 200);
    })(0);
  }, 0);
})(globalThis);
