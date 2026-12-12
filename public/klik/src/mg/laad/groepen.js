/* mg/laad/groepen.js (A2-5, afwerkronde 2, koude start): het laatste bestand van de bundel mg.
 *
 * De bundel mg is alleen het raamwerk (met de tabel en het proefspel). De spellen zelf (logica en tekenaar) zitten in vijf
 * groepsbundels (public/klik/bundels.json): mg-klus1, mg-klus2, mg-klus3, mg-actie en mg-bajes. Zo blijft mg binnen het budget
 * van FEITEN §11.1 en wordt een spel niet later klaar:
 *   - MG.speel(id) (en MG.klus) laadt eerst de groep van dat spel als die er nog niet is, en gaat dan gewoon verder;
 *   - MG.laadSpel(id) laadt die groep alvast (bijvoorbeeld bij het openen van het klusblad); MG.def(id) doet dat ook en geeft
 *     zolang een voorlopige beschrijving ({id, titel, voorlopig: true}), zodat een pagina het spel nooit mist;
 *   - in rust (na het laden van mg, als de pagina niets te doen heeft) komen de groepen één voor één binnen.
 *   MG.groepVan(id) → de naam van de groepsbundel of null; MG.GROEPEN = {groep: [tabel-id's]}.
 */
(function (w) {
  'use strict';
  const MG = w.MG, OW = w.OW;
  if (!MG || !OW) return;
  const GROEPEN = MG.GROEPEN = Object.freeze({
    'mg-klus1': ['grab', 'sneak', 'talk', 'lock', 'lookout', 'call'],
    'mg-klus2': ['hack', 'saw', 'heist', 'wire', 'deal', 'sort'],
    'mg-klus3': ['peek', 'route', 'follow', 'safe', 'check', 'memory'],
    'mg-actie': ['rennen', 'plankgas', 'carjack'],
    'mg-bajes': ['ontsnap', 'bajeswerk', 'verhoor', 'oefen', 'opdracht', 'slag']
  });
  const VAN = {};
  for (const g of Object.keys(GROEPEN)) for (const id of GROEPEN[g]) VAN[id] = g;
  MG.groepVan = function (id) {
    const s = String(id || '');
    return VAN[s] || VAN[s.replace(/^carjack-.*$/, 'carjack').replace(/^bajes-.*$/, 'bajeswerk')] || null;
  };
  const kanLaden = g => typeof OW.laad === 'function' && OW.opstart && OW.opstart.bundels && !!OW.opstart.bundels[g];
  const echtDef = MG.def;
  MG.laadSpel = function (id) {
    if (echtDef(id)) return Promise.resolve(true);
    const g = MG.groepVan(id);
    if (!g || !kanLaden(g)) return Promise.resolve(false);
    return OW.laad(g).then(() => !!echtDef(id));
  };
  // MG.def van een spel dat nog moet komen: een voorlopige beschrijving ({id, titel, voorlopig: true}) en de groep komt alvast.
  // Pagina's gebruiken MG.def als "bestaat dit spel?" en voor de titel; zo kan een pagina nooit een spel missen dat nog laadt.
  // MG.speel en MG.klus wachten zelf op de groep. Wie de echte beschrijving nodig heeft: `await MG.laadSpel(id)`.
  MG.def = function (id) {
    const d = echtDef(id);
    if (d) return d;
    const g = MG.groepVan(id);
    if (!g || !kanLaden(g)) return null;
    MG.laadSpel(id);
    const T = OW.mg && OW.mg.tabel, S = T && T.SPELLEN && T.SPELLEN[id];
    return { id, voorlopig: true, titel: S && S.naam ? S.naam : null };
  };
  const speel = MG.speel;
  MG.speel = function (id, o) {
    if (echtDef(id) || !MG.groepVan(id)) return speel.call(this, id, o);
    return MG.laadSpel(id).then(() => speel.call(this, id, o));
  };
  // in rust: de groepen één voor één (niet tijdens een spel; niet bij Databesparing)
  function rust() {
    const zuinig = !!(w.S && w.S.inst && w.S.inst.zuinig);
    if (zuinig) return;
    const rij = Object.keys(GROEPEN).filter(kanLaden);
    const volgende = () => {
      if (!rij.length) return;
      if (MG.bezig) { later(volgende, 2000); return; }
      OW.laad(rij.shift()).then(() => later(volgende, 300));
    };
    later(volgende, 1500);
  }
  function later(f, ms) {
    if (typeof w.requestIdleCallback === 'function') w.setTimeout(() => w.requestIdleCallback(f, { timeout: 4000 }), ms);
    else w.setTimeout(f, ms);
  }
  rust();
})(globalThis);
