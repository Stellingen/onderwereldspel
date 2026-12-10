// Gebeurtenissen (04 §2.2): speler:plek, camera:stand, tijd:uur, kwaliteit:stand, context:weg/terug, ...
// De engine weet niets van geld of missies; wie iets wil weten luistert hier.
export function maakBus() {
  const lijsten = new Map();
  return {
    aan(naam, f) { let l = lijsten.get(naam); if (!l) { l = []; lijsten.set(naam, l); } l.push(f); return () => { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }; },
    stuur(naam, data) { const l = lijsten.get(naam); if (!l) return; for (let i = 0; i < l.length; i++) l[i](data); },
  };
}
