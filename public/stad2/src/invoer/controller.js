// Controller (04 §8.2, advies 08 §3.6): alleen `mapping === 'standard'`; elk beeld gepold, gelijke timestamp = niets nieuws.
// Sticks met een radiaal geschaalde dode zone van 0,15 en daarna x². Knoppen naar dezelfde namen als het toetsenbord.
const KNOPPEN = [[0, 'actie'], [1, 'sluipen'], [2, 'rennen'], [3, 'instappen'], [9, 'pauze'], [11, 'camera'], [12, 'telefoon'], [13, 'kaart']];

function stick(x, y) {
  const l = Math.hypot(x, y); if (l < 0.15) return [0, 0];
  const m = Math.min(1, (l - 0.15) / 0.85), k = m * m / l; return [x * k, y * k];
}

export function leesController(ctl) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let p = null; for (const g of pads) if (g && g.connected && g.mapping === 'standard') { p = g; break; }
  if (!p) { ctl.aan = pads.some?.(g => g && g.connected) || false; return null; }
  const [x, y] = stick(p.axes[0], p.axes[1]), [kx, ky] = stick(p.axes[2], p.axes[3]);
  const uit = { x, y: -y, kx, ky, knoppen: [] };
  if (p.timestamp !== ctl.laatste) { ctl.laatste = p.timestamp; for (const [i, naam] of KNOPPEN) uit.knoppen.push([naam, !!p.buttons[i]?.pressed]); }
  return uit;
}
