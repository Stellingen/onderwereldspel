/* kern/doel.js (M1-20, ontwerp 03 §3.4, ontwerp 01 §2.1): het volgende doel, één regel in de doelstrook en de HUD.
 *
 *   OW.doel.volgend(S, T, nu)   → { id, tekst, sub, voortgang, naar, tot } of null
 *       tekst      'Word Dief'
 *       sub        'nog 380 XP' (of het begin van een zin met een afteller: 'vrij over'; de afteller zelf is `tot`)
 *       voortgang  0 tot 1, of null als er niets te meten is
 *       naar       '/game/...' waar je het doel haalt
 *       tot        ms servertijd waarop iets afloopt (de schil toont dan een afteller achter sub), of null
 *   OW.doel.meld(prio, id, fn)  een bron erbij; fn(S, T, nu) geeft een doel of null. Geeft een afmelder.
 *   OW.doel.PRIO               de vaste volgorde van 01 §2.1
 *   OW.doel.strook(S, T, nu)   wat in de strook onder de HUD mag (besluit 19 december): alleen een open vlucht of Mo's
 *                              opdracht als die nu kan; anders null. Geen rang, dagdoel of bajes (die staat in de tab).
 *   OW.doel.kanNu(d)           of een doel nu te doen is: niet als d.kan === false, en voor Mo niet als zijn opdracht
 *                              wacht op een rang of als de server nog niet zei welke opdracht kan (OW.eersteDag)
 *
 * Volgorde (laag getal eerst): bajes of ziekenhuis (10) > kas vol (20) > dagdoel bijna af (30) > promotie binnen 10% (40)
 * > nieuwe klus vrij (50) > goedkoopste nuttige aankoop (60) > de volgende rang (90, altijd). Mo's eerste dag (M1-24)
 * meldt zich op 15: na de bajes en het ziekenhuis (wie vastzit, kan Mo's opdracht niet doen), vóór de rest. Kas, dagdoelen, klussen en aankopen melden later pakketten hier aan; dit bestand kent alleen wat al
 * in T staat: cel, ziekenhuis en XP.
 *
 * Draait in Node (tests) en in de browser (bundel kern, na gedeeld/regels/). Geen DOM, geen klok: nu komt van buiten.
 */
(function (wortel) {
  'use strict';
  function maak(rangen) {
  'use strict';
  const PRIO = Object.freeze({ vast: 10, mo: 15, kas: 20, dagdoel: 30, promotie: 40, klus: 50, aankoop: 60, rang: 90 });
  const R = rangen.RANGEN;
  const punten = n => String(Math.max(0, Math.ceil(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // de volgende rang (of stap of ster na Peetvader) en hoe ver je bent
  function rangDoel(xp) {
    const st = rangen.stand(xp);
    const r = st.rang;
    let tekst, van, tot;
    if (r + 1 < R.length) {
      tekst = 'Word ' + R[r + 1].naam;
      van = R[r].xp; tot = R[r + 1].xp;
    } else {
      // Peetvader: eerst de vijf stappen, daarna een ster per XP_PER_STER
      tot = st.volgendeXp;
      if (st.stap < rangen.STAPPEN) {
        tekst = 'Haal stap ' + (st.stap + 1) + ' van ' + rangen.STAPPEN;
        van = rangen.stapBegin(r, st.stap);
      } else {
        tekst = 'Haal ster ' + (st.sterren + 1);
        van = tot - rangen.XP_PER_STER;
      }
    }
    const rest = Math.max(0, tot - xp);
    const voortgang = Math.max(0, Math.min(1, (xp - van) / Math.max(1, tot - van)));
    return { id: 'rang', tekst, sub: 'nog ' + punten(rest) + ' XP', voortgang, naar: '/game/straat/klussen', tot: null, rest, deel: rest / Math.max(1, tot - van) };
  }

  function vast(S, T, nu) {
    const b = T && T.bron;
    const j = T && T.justitie;
    const cel = (b && b.cel && b.cel.tot) || (j && j.cel_tot) || 0;
    if (cel > nu) return { id: 'bajes', tekst: 'Je zit in de bajes', sub: 'vrij over', voortgang: null, naar: '/game/bajes', tot: cel };
    const zh = (b && b.ziekenhuis && b.ziekenhuis.tot) || (j && j.ziekenhuis_tot) || 0;
    if (zh > nu) return { id: 'ziekenhuis', tekst: 'Je ligt in het ziekenhuis', sub: 'beter over', voortgang: null, naar: '/game/jij/trainen', tot: zh };
    return null;
  }

  function xpVan(T) { return (T && T.tegoed && +T.tegoed.xp) || 0; }

  const bronnen = [
    { prio: PRIO.vast, id: 'vast', fn: vast },
    { prio: PRIO.promotie, id: 'promotie', fn: (S, T) => { const d = rangDoel(xpVan(T)); return d.deel <= 0.1 ? Object.assign(d, { id: 'promotie' }) : null; } },
    { prio: PRIO.rang, id: 'rang', fn: (S, T) => rangDoel(xpVan(T)) }
  ];

  function meld(prio, id, fn) {
    const b = { prio: +prio, id: String(id), fn };
    let i = bronnen.length;
    while (i > 0 && bronnen[i - 1].prio > b.prio) i--;
    bronnen.splice(i, 0, b);
    return () => { const j = bronnen.indexOf(b); if (j >= 0) bronnen.splice(j, 1); };
  }

  function schoon(d) {
    return {
      id: String(d.id || 'doel'), tekst: String(d.tekst || ''), sub: d.sub == null ? '' : String(d.sub),
      voortgang: typeof d.voortgang === 'number' && isFinite(d.voortgang) ? Math.max(0, Math.min(1, d.voortgang)) : null,
      naar: typeof d.naar === 'string' && /^\/game(\/|$)/.test(d.naar) ? d.naar : '/game',
      tot: typeof d.tot === 'number' && isFinite(d.tot) ? d.tot : null
    };
  }

  function volgend(S, T, nu) {
    for (const b of bronnen) {
      let d = null;
      try { d = b.fn(S, T, nu); } catch (e) { d = null; if (typeof console === 'object') console.error('[OW] doel ' + b.id, e); }
      if (d && d.tekst) return schoon(d);
    }
    return null;
  }

  // Mo's opdracht kan nu: geen wacht op een rang ("Word Loopjongen" is geen opdracht), en behalve de eerste klussen
  // pas als de server zei welke opdracht op jouw rang kan (hertest punt 4: Mo vroeg iets wat nog niet kon)
  function kanNu(d) {
    if (!d || d.kan === false) return false;
    if (!/^mo-/.test(d.id) || d.id === 'mo-achtergrond') return true;
    const ED = wortel.OW && wortel.OW.eersteDag;
    if (!ED || typeof ED.opdracht !== 'function') return true;
    const o = ED.opdracht();
    if (!o || o.wacht) return false;
    return !!ED.laatst || /^klus\d$/.test(o.id);
  }

  function strook(S, T, nu) {
    for (const b of bronnen) {
      if (b.prio <= PRIO.vast || b.prio > PRIO.mo) continue;
      let d = null;
      try { d = b.fn(S, T, nu); } catch (e) { d = null; }
      if (d && d.tekst && kanNu(d)) return schoon(d);
    }
    return null;
  }

  return { volgend, meld, PRIO, rangDoel, strook, kanNu };
  }

  const inNode = typeof module === 'object' && module && module.exports;
  const rangen = inNode ? require('../../../../gedeeld/regels/rangen.js') : (wortel.OW && wortel.OW.regels && wortel.OW.regels.rangen);
  if (!rangen || !rangen.RANGEN) throw new Error('doel.js: laad eerst gedeeld/regels/rangen.js');
  const mod = maak(rangen);
  if (inNode) module.exports = mod;
  else { wortel.OW = wortel.OW || {}; wortel.OW.doel = mod; }
})(globalThis);
