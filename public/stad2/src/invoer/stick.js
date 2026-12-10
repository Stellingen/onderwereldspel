// Zwevende stick voor aanraakschermen (04 §8.2, advies 08 §3.6): de stick verschijnt waar de duim landt; voet 56 px,
// knop 26 px, dode zone 12% (radiaal geschaald), > 85% = rennen, de voet schuift mee na 1,4 × de straal. In rust vaag
// zichtbaar linksonder. Alleen transform en opacity veranderen; geen layout lezen tijdens het bewegen.
export const STICK = { voet: 56, knop: 26, dood: 0.12, ren: 0.85, mee: 1.4 };

export function maakStick(laag) {
  const voet = document.createElement('div'), knop = document.createElement('div');
  voet.className = 's2-stick'; knop.className = 's2-stick-knop'; voet.appendChild(knop); laag.appendChild(voet);
  const st = { actief: false, id: -1, x0: 0, y0: 0, x: 0, y: 0, ren: false, schaal: 1 };
  const rust = () => {
    voet.style.opacity = '0.35';
    voet.style.transform = `translate(${96 - STICK.voet}px, ${innerHeight - 96 - STICK.voet}px)`;
    knop.style.transform = 'translate(0px, 0px)';
  };
  rust();
  return {
    st,
    // zit dit punt in de stickzone? liggend linker 45% en onderste 65%, staand linker 50% en onderste 42%
    inZone(px, py, w, h) {
      if (px < 20 || px > w - 20) return false;                 // dode strook langs de randen
      const staand = h > w;
      return px < w * (staand ? 0.5 : 0.45) && py > h * (staand ? 0.58 : 0.35);
    },
    neer(id, px, py) {
      st.actief = true; st.id = id; st.x0 = px; st.y0 = py; st.x = 0; st.y = 0; st.ren = false;
      voet.style.opacity = '0.8'; voet.style.transform = `translate(${px - STICK.voet}px, ${py - STICK.voet}px)`;
      knop.style.transform = 'translate(0px, 0px)';
    },
    beweeg(px, py) {
      const R = STICK.voet * st.schaal;
      let dx = px - st.x0, dy = py - st.y0; let l = Math.hypot(dx, dy);
      if (l > R * STICK.mee) {                               // voet schuift mee
        const k = (l - R * STICK.mee) / l; st.x0 += dx * k; st.y0 += dy * k;
        dx = px - st.x0; dy = py - st.y0; l = Math.hypot(dx, dy);
        voet.style.transform = `translate(${st.x0 - STICK.voet}px, ${st.y0 - STICK.voet}px)`;
      }
      const m = Math.min(1, l / R), r = m < STICK.dood ? 0 : (m - STICK.dood) / (1 - STICK.dood);
      st.x = l > 0 ? dx / l * r : 0; st.y = l > 0 ? -dy / l * r : 0; st.ren = m > STICK.ren;
      const kl = Math.min(l, R);
      knop.style.transform = `translate(${l > 0 ? dx / l * kl : 0}px, ${l > 0 ? dy / l * kl : 0}px)`;
    },
    los() { st.actief = false; st.id = -1; st.x = 0; st.y = 0; st.ren = false; rust(); },
  };
}
