// Opslaan (04 §2.5, advies 10 §3.4). Plek en camera bewaren bij een gebeurtenis, hooguit elke 30 s bij > 20 m verplaatsing
// met 2 s vertraging, en altijd meteen bij visibilitychange → hidden. In E1 alleen lokaal (localStorage en sessionStorage);
// vanaf M6-02 stuurt `opslag.verzend` S.stad naar de server via /api/spel/bewaar met fetch(..., {keepalive:true}) (D15).
//   opslag.stad() → laatst bewaarde stand of null     opslag.bewaar(reden)
const SLEUTEL = 'stad2.plek';

export function maakOpslag({ lees }) {
  let laatstePlek = null, laatsteTijd = -1e9, wachtTot = -1, simTijd = 0;
  const opslag = {
    verzend: null,      // (stand, reden) => void; M6-02
    teller: 0, laatsteReden: null,
    stad() {
      try { return JSON.parse(sessionStorage.getItem(SLEUTEL) || localStorage.getItem(SLEUTEL) || 'null'); } catch { return null; }
    },
    bewaar(reden) {
      const s = lees(); s.reden = reden; s.t = Date.now();
      const tekst = JSON.stringify(s);
      try { sessionStorage.setItem(SLEUTEL, tekst); } catch { /* geblokkeerd */ }
      try { localStorage.setItem(SLEUTEL, tekst); } catch { /* geblokkeerd */ }
      try { opslag.verzend?.(s, reden); } catch { /* server later */ }
      laatstePlek = s.pos; laatsteTijd = simTijd; wachtTot = -1; opslag.teller++; opslag.laatsteReden = reden;
    },
    // na een gebeurtenis: bewaren met 2 s vertraging
    straks() { if (wachtTot < 0) wachtTot = simTijd + 2; },
    // systeem op 2 Hz
    systeem: {
      naam: 'opslag', fase: 'sim', hz: 2, prio: 90,
      stap(dt, t) {
        simTijd = t;
        if (wachtTot >= 0 && simTijd >= wachtTot) { opslag.bewaar('gebeurtenis'); return; }
        if (simTijd - laatsteTijd < 30) return;
        const p = lees().pos;
        if (!laatstePlek || Math.hypot(p.x - laatstePlek.x, p.z - laatstePlek.z) > 20) opslag.straks();
      },
    },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) opslag.bewaar('verborgen'); });
  return opslag;
}
