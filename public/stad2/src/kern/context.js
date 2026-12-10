// Contextverlies, herstel en crashwacht (04 §11.7, advies 10 §3.4).
// - webglcontextlost: lus pauzeren, bewaren, "Beeld wordt hersteld". three roept zelf preventDefault aan.
// - webglcontextrestored: three bouwt zijn toestand opnieuw; wij werken omgevingskaart, LUT en schaduw bij en compileren
//   achter het scherm (opwarmen). Doel ≤ 2 s. Geen herstel binnen 3 s, of twee keer verlies binnen 60 s: herladen op één
//   stand lager. Debug: ?verlies=10 (elke 10 s), en S2.context.verlies() in de console.
// - Crashwacht: localStorage['stad2.start'] bij de start, wissen na 60 s; staat hij er nog, dan was de vorige keer een crash:
//   één stand lager; twee keer achter elkaar: stand laag met een korte uitleg.
export function lees(sleutel) { try { return localStorage.getItem(sleutel); } catch { return null; } }
export function schrijf(sleutel, v) { try { if (v === null) localStorage.removeItem(sleutel); else localStorage.setItem(sleutel, v); } catch { /* geblokkeerd */ } }

// vóór het maken van de renderer: welke stand mag het hoogstens worden na een crash?
export function crashwacht() {
  const vorige = lees('stad2.start');
  let crashes = +(lees('stad2.crashes') || 0);
  if (vorige) crashes++; else crashes = 0;
  schrijf('stad2.crashes', String(crashes));
  schrijf('stad2.start', String(Date.now()));
  let lagerNaHerladen = false;
  try { lagerNaHerladen = sessionStorage.getItem('stad2.lager') === '1'; sessionStorage.removeItem('stad2.lager'); } catch { /* */ }
  return { crashes, lager: crashes > 0 || lagerNaHerladen, uitleg: crashes >= 2 };
}

export function maakContextWacht({ canvas, gl, lus, opslag, melding, naHerstel, bus }) {
  const ext = gl.getExtension('WEBGL_lose_context');
  const st = { weg: false, tWeg: 0, tTerug: 0, hersteld: [], verliezen: [], veilig: false, wacht: false };
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    st.weg = true; st.tWeg = performance.now(); st.verliezen.push(st.tWeg);
    lus.pauze('context'); opslag?.bewaar('context'); melding.toon('Beeld wordt hersteld');
    bus?.stuur('context:weg');
    const binnen60 = st.verliezen.filter(t => st.tWeg - t < 60000).length;
    if (binnen60 >= 2 && !st.test) return herlaadLager();
    // geen herstel binnen 3 s: herladen op één stand lager (rAF-wacht, geen setTimeout)
    const wacht = () => { if (!st.weg) return; if (performance.now() - st.tWeg > 3000) return herlaadLager(); requestAnimationFrame(wacht); };
    requestAnimationFrame(wacht);
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    st.tTerug = performance.now();
    naHerstel();                                     // omgevingskaart, LUT, schaduw, opwarmen achter het scherm
    st.weg = false; melding.verberg(); lus.hervat('context');
    st.hersteld.push({ msNaTerug: +(performance.now() - st.tTerug).toFixed(1), msTotaal: +(performance.now() - st.tWeg).toFixed(1) });
    bus?.stuur('context:terug');
  }, false);
  function herlaadLager() {
    try { sessionStorage.setItem('stad2.lager', '1'); } catch { /* */ }
    location.reload();
  }
  const cw = {
    st,
    // debug en test: context weggooien en na `ms` terugzetten (de test zet st.test om herladen te voorkomen)
    verlies(ms = 300) {
      if (!ext || st.weg) return false;
      ext.loseContext();
      const t0 = performance.now(), terug = () => { if (performance.now() - t0 >= ms) ext.restoreContext(); else requestAnimationFrame(terug); };
      requestAnimationFrame(terug);
      return true;
    },
    // na 60 s stabiel spelen: crashwacht wissen
    systeem: {
      naam: 'crashwacht', fase: 'sim', hz: 2, prio: 95,
      stap(dt, t) {
        if (!st.veilig && t > 60) { st.veilig = true; schrijf('stad2.start', null); schrijf('stad2.crashes', '0'); }
        const elke = +new URLSearchParams(location.search).get('verlies');
        if (elke > 0 && t > 3 && Math.floor(t / elke) !== Math.floor((t - dt) / elke)) { st.test = true; cw.verlies(400); }
      },
    },
  };
  return cw;
}
