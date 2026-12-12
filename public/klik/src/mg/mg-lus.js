/* mg/mg-lus.js (M1-09, ontwerp 02 §4.1 en §4.3, advies 02-techniek/10 §3.3 en 02-techniek/08 §3.5).
 *
 * De spelkern zonder DOM: dezelfde code speelt in de browser (met de lus op requestAnimationFrame) en in Node (bots, test,
 * later naspelen op de server met het zaad uit het ticket).
 *
 *   MG.STAP                      1000 / 120 ms: de vaste stap van elke simulatie
 *   MG.HAPERING                  250 ms: een gat tussen twee beelden boven deze grens telt als pauze (geen sprong)
 *   MG.maakSim(o)                → sim: de logica van één spel met zijn ctx, een invoerrij en de vaste stap.
 *       o = { def, id, st, zaad, opties, venster(bron), haken: {melding, geluid, verwerkt} }
 *       sim.geef(ev)             invoer in de rij (op volgorde van ev.t)
 *       sim.tot(doelT)           stappen tot doelT; invoer met ev.t ≤ de nieuwe sim.t gaat vóór de stap naar de logica
 *       sim.uitslag()            {treffers, missers, fouten, precies, duur_ms, s, reden, gewonnen, invoer}
 *   MG.maakLus(o)                → {start(), stop(), frames}: de lus in de browser.
 *       o = { sim, klok: {start, pauzeTotaal}, raf, teken(a, tTeken), naFrame(d), hapering(d) }
 *   MG.sim(def, opties, bot, {bron, maxMs})
 *                                → uitslag: speelt zonder browser; bot(staat, t) geeft geplande drukken [{actie, t, waarde}]
 *
 * ctx voor de logica (ontwerp 02 §4.1): t (speltijd in ms), st (de stand uit de tabel), rng(), einde(u), oordeel(tDoel, ev),
 * venster(bron), melding(soort, tekst), geluid(naam); in de browser ook laag(naam, fn), persoon en telefoon (mg-kern).
 * De logica (`maak(ctx, opties) → {stap(dt), invoer(ev), staat()}`) raakt geen DOM en geen canvas.
 * ev = { id, actie, waarde, t, t_ruw, geleden, bron: 'toets'|'tik'|'muis', los, x, y }.
 */
// tekst-check: uitzondering-bestand plaatshouder foutmelding voor ontwikkelaars, geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};
  const STAP = MG.STAP = 1000 / 120;
  MG.HAPERING = 250;
  const MAX_INVOER = 300;                    // zoveel drukken gaan hooguit mee naar de server (≤ 2 KB gzip)
  const MAX_STAPPEN_PER_BEELD = 120;         // 1 s simulatie per beeld; meer kan alleen na een fout in de klok

  function maakSim(o) {
    const T = MG.tabel();
    const def = o.def;
    const st = o.st;
    const rij = [];
    const timing = [];                       // per oordeel: {bron, fout, raak}
    const invoerLog = [];
    const drukLog = [];                      // de ene plek waar elke druk vastligt (voor naspelen op de server), zie MG.drukRegel
    let klaar = false, eind = null, eindT = null;
    const haken = o.haken || {};
    const sim = { t: 0, st, rij, timing, stappen: 0, verwerkt: 0, get klaar() { return klaar; } };

    const ctx = {
      get t() { return sim.t; },
      st,
      opties: o.opties || {},
      zaad: o.zaad >>> 0,
      rng: T.rng(o.zaad >>> 0),
      telefoon: false,
      persoon: null,
      venster: bron => o.venster(bron),
      oordeel(tDoel, ev) {
        const v = o.venster(ev.bron);
        const r = MG.oordeel(tDoel, ev, v);
        timing.push({ bron: ev.bron, fout: r.fout, raak: r.raak, binnen: Math.abs(r.fout) < 2 * v.vroeg });
        return r;
      },
      einde(u) {
        if (klaar) return;
        klaar = true;
        eind = Object.assign({}, u);
        eindT = sim.t;
      },
      melding(soort, tekst) { if (haken.melding) haken.melding(soort, tekst, sim.t); },
      geluid(naam) { if (haken.geluid) haken.geluid(naam); },
      laag() { return null; }
    };
    sim.ctx = ctx;
    const spel = sim.spel = def.logica.maak(ctx, o.opties || {});
    if (!spel || typeof spel.stap !== 'function' || typeof spel.invoer !== 'function' || typeof spel.staat !== 'function') {
      throw new Error(`MG: de logica van ${o.id} geeft geen {stap, invoer, staat}`);
    }

    sim.geef = function (ev) {
      if (klaar) return false;
      // een druk vlak na het aftellen ligt na de correctie van de bron (15 tot 150 ms) vóór speltijd 0: dan telt hij op 0.
      // Voor de logica maakt dat niets uit (elk spel begint met een pauze), en de opname heeft nooit een negatieve tijd.
      if (ev.t < 0) ev.t = 0;
      let i = rij.length;
      while (i > 0 && rij[i - 1].t > ev.t) i--;
      rij.splice(i, 0, ev);
      if (invoerLog.length < MAX_INVOER) invoerLog.push(ev.waarde == null ? [ev.actie, Math.round(ev.t)] : [ev.actie, Math.round(ev.t), ev.waarde]);
      if (drukLog.length < MAX_INVOER) { const r = MG.drukRegel(ev); ev._regel = r; drukLog.push(r); }
      return true;
    };

    // Na een hapering (een gat boven MG.HAPERING) telt het raamwerk het gat als pauze en loopt de speltijd terug. Een druk die
    // in dat gat binnenkwam, kreeg zijn tijd nog met de oude pauzetijd en zou pas een paar beelden later aan de beurt zijn.
    // Hij komt op het moment dat het scherm stilstond (doelT): het oordeel staat dan toch in het eerstvolgende beeld.
    sim.klem = function (doelT) {
      for (const ev of rij) if (ev.t > doelT) { ev.t = doelT; if (ev._regel) ev._regel[1] = tiende(doelT); }   // de opname krijgt dezelfde tijd
    };

    sim.tot = function (doelT) {
      let n = 0;
      while (!klaar && sim.t + STAP <= doelT + 1e-9 && n < MAX_STAPPEN_PER_BEELD) {
        sim.t += STAP;
        while (rij.length && rij[0].t <= sim.t + 1e-9 && !klaar) {
          const ev = rij.shift();
          ev.geleden = Math.max(0, sim.t - ev.t);
          if (ev._regel) ev._regel[7] = tiende(sim.t);   // v: de stap waarin de logica de druk kreeg
          spel.invoer(ev);
          sim.verwerkt++;
          if (haken.verwerkt) haken.verwerkt(ev);
        }
        if (!klaar) spel.stap(STAP);
        sim.stappen++;
        n++;
      }
      return n;
    };

    sim.uitslag = function () {
      const N = st.rondes;
      const e = eind || {};
      const treffers = Math.max(0, Math.min(N, e.treffers | 0));
      const fouten = Math.max(0, Math.min(N - treffers, e.fouten | 0));
      const precies = Math.max(0, Math.min(treffers, e.precies | 0));
      const u = { treffers, missers: N - treffers, fouten, precies, duur_ms: Math.round(eindT == null ? sim.t : eindT) };
      u.s = T.score(o.tabelId, u, st);
      u.reden = e.reden || (klaar ? 'klaar' : 'bezig');
      u.gewonnen = u.reden === 'klaar' && u.s >= 0.5;
      u.invoer = invoerLog.slice();
      u.drukken = drukLog.slice();
      return u;
    };
    return sim;
  }
  MG.maakSim = maakSim;

  // Eén regel per druk, precies zoals de logica hem kreeg (afspraak met A2-9, naspelen op de server):
  //   [actie, t, waarde, bron, x, y, los, v]
  //   t      speltijd in ms na de correctie van de bron, op 0,1 ms (dit is ev.t: het tijdstip waarop de logica oordeelt)
  //   waarde de waarde van de toets of knop, of null (een tik op het veld: dan kiest de logica uit x en y)
  //   bron   'k' toets, 't' tik (vinger of pen), 'm' muis: het venster hangt van de bron af
  //   x, y   plek van een tik in spel-eenheden op 0,1 (null bij een toets)
  //   los    1 bij het loslaten van een vastgehouden actie, anders 0
  //   v      speltijd (0,1 ms) van de stap waarin de lus de druk aan de logica gaf; null als hij nooit doorging (spel al klaar)
  // Kost niets merkbaars: één kleine lijst per druk, in sim.geef (de handler doet verder niets extra's).
  const BRON = { toets: 'k', tik: 't', muis: 'm' };
  const tiende = v => (v == null || !isFinite(v) ? null : Math.round(v * 10) / 10);
  MG.drukRegel = ev => [ev.actie, tiende(ev.t), ev.waarde == null ? null : ev.waarde, BRON[ev.bron] || 'k', tiende(ev.x), tiende(ev.y), ev.los ? 1 : 0, null];
  MG.BRON_LETTER = BRON;

  // ---------------------------------------------------------------- de lus in de browser
  MG.maakLus = function (o) {
    const sim = o.sim, klok = o.klok;
    let vorig = null, id = 0, aan = false;
    const lus = { frames: 0 };
    function frame(nu) {
      if (!aan) return;
      let gehaperd = false;
      if (vorig != null) {
        const d = nu - vorig;
        if (d > MG.HAPERING) { klok.pauzeTotaal += d - MG.HAPERING; gehaperd = true; if (o.hapering) o.hapering(d); }
        if (o.naFrame) o.naFrame(Math.min(d, MG.HAPERING));
      }
      vorig = nu;
      const doelT = nu - klok.start - klok.pauzeTotaal;
      if (gehaperd) sim.klem(doelT);
      sim.tot(doelT);
      const a = Math.max(0, Math.min(1, (doelT - sim.t) / STAP));
      lus.frames++;
      o.teken(a, sim.t + a * STAP);
      if (aan) id = o.raf(frame);
    }
    lus.start = function () { if (aan) return; aan = true; vorig = null; id = o.raf(frame); };
    lus.stop = function () { aan = false; if (id && o.stopRaf) o.stopRaf(id); id = 0; };
    return lus;
  };

  // ---------------------------------------------------------------- zonder browser: bots en tests
  MG.sim = function (def, opties, bot, extra) {
    opties = opties || {};
    extra = extra || {};
    const T = MG.tabel();
    const tabelId = opties.mg || def.tabel || def.id;
    const st = T.stand(tabelId, opties);
    const bron = extra.bron || 'toets';
    const gekalibreerd = !!extra.gekalibreerd;
    const sim = maakSim({
      def, id: def.id, tabelId, st, zaad: opties.zaad || 1, opties,
      venster: b => MG.venster(st, b, { gekalibreerd })
    });
    const maxMs = extra.maxMs || 600000;
    let id = 0;
    while (!sim.klaar && sim.t < maxMs) {
      const plan = bot ? bot(sim.spel.staat(), sim.t) : null;
      if (plan) for (const p of plan) {
        const t = p.t == null ? sim.t : p.t;
        sim.geef({ id: ++id, actie: p.actie, waarde: p.waarde == null ? null : p.waarde, t, t_ruw: t, bron: p.bron || bron, los: !!p.los });
      }
      sim.tot(sim.t + STAP);
    }
    const u = sim.uitslag();
    u.st = st;
    u.timing = sim.timing.slice();
    return u;
  };
})(globalThis);
