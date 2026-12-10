// Systemenlijst (04 §2.1). Elk systeem hoort bij een fase en draait daarbinnen op prioriteit:
//   invoer  per beeld, vóór de simulatie (controller pollen, invoer samenvoegen)
//   sim     vaste stap (hz 60, 30, 10 of 2) met stap(dt, t); teken(alpha) per beeld voor interpolatie
//   na      per beeld na de simulatie (interpoleren)
//   camera  per beeld, met de kijkinvoer van dit beeld
//   teken   culling, uploads, render
//   hud     debugpaneel en DOM, alleen bij verandering
// S2.systeem({ naam, fase, prio, hz, stap(dt, t), teken(alpha), beeld(alpha, dt) })
export const FASEN = ['invoer', 'sim', 'na', 'camera', 'teken', 'hud'];

export function maakSystemen() {
  const lijst = [];
  const perFase = Object.fromEntries(FASEN.map(f => [f, []]));
  return {
    lijst, perFase,
    voeg(s) {
      if (!FASEN.includes(s.fase)) throw new Error('onbekende fase ' + s.fase);
      s.prio = s.prio ?? 50; s.hz = s.hz ?? 60; s._acc = 0; s.aan = s.aan ?? true;
      lijst.push(s); perFase[s.fase].push(s); perFase[s.fase].sort((a, b) => a.prio - b.prio);
      return s;
    },
  };
}
