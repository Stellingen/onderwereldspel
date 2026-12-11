// Tweebots-IK in het zijvlak (04 §6.2): heup → knie → enkel. f = naar voren (m), d = omlaag (m), beide vanaf het
// heupgewricht. Geeft de heuphoek (positief = been naar voren) en de kniebuiging (positief = gebogen, de knie wijst naar
// voren). Onbereikbaar: het been wordt gestrekt in de richting van het doel. Zonder THREE.
export function tweeBot(L1, L2, f, d, uit = { heup: 0, knie: 0, gestrekt: false }) {
  const max = (L1 + L2) * 0.9995, min = Math.abs(L1 - L2) + 1e-3;
  let D = Math.hypot(f, d);
  uit.gestrekt = D >= max;
  D = Math.min(max, Math.max(min, D));
  const cosK = (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2);
  const cosA = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D);
  uit.knie = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosK)));
  uit.heup = Math.atan2(f, d) + Math.acos(Math.max(-1, Math.min(1, cosA)));
  return uit;
}
// voorwaartse kinematica (voor de tests): enkel t.o.v. de heup bij gegeven hoeken
export function enkelVan(L1, L2, heup, knie) {
  return { f: L1 * Math.sin(heup) + L2 * Math.sin(heup - knie), d: L1 * Math.cos(heup) + L2 * Math.cos(heup - knie) };
}
