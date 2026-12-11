// Het personagemodel (gedeeld/persoon/persoon.js) in de stad: hetzelfde bestand als in het klikspel en op de server.
// Het is een UMD-bestand dat zich als OW.Persoon aan globalThis hangt; als ES-module geladen doet het precies dat.
// In de bundel (E8, esbuild) gaat het mee; los geserveerd moet /gedeeld/persoon/persoon.js bereikbaar zijn. Daarna de
// tekenlijst van het klikspel (public/klik/src/persoon/persoon-lijst.js) voor Persoon.basisKleding.
// Lukt laden niet, dan null: de stad houdt dan het blokpoppetje en draait verder.
export async function laadPersoonModel() {
  if (globalThis.OW && globalThis.OW.Persoon) return globalThis.OW.Persoon;
  try { await import('../../../../gedeeld/persoon/persoon.js'); } catch (e) { console.warn('personagemodel niet geladen', e && e.message); return null; }
  // de basiskleding van het klikspel (zelfde kleren als daar); zonder dit bestand een effen basis
  try { await import('../../../klik/src/persoon/persoon-lijst.js'); } catch (e) { console.warn('basiskleding niet geladen', e && e.message); }
  return (globalThis.OW && globalThis.OW.Persoon) || null;
}

// Wie ben jij in de stad: het personage uit de stand van het spel (S.persoon), anders ?persoon=0..7 (een voorbeeldpersoon
// van "Wie ben jij?"), anders ?persoonZaad=… (willekeurig), anders voorbeeld 1.
export function spelerPersoon(Persoon, Q) {
  const S = globalThis.S;
  if (S && S.persoon && typeof S.persoon === 'object') return Persoon.schoon(S.persoon);
  if (Q && Q.has('persoonZaad')) return Persoon.willekeurig(Q.get('persoonZaad'));
  const i = Q && Q.has('persoon') ? Math.max(0, Math.min(7, +Q.get('persoon') || 0)) : 0;
  return Persoon.VOORBEELDEN[i];
}
