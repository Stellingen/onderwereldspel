// Instellingen per apparaat (04 §8.2, advies 08 §3.5), bewaard in localStorage. Een lege of geblokkeerde opslag mag
// nooit iets breken: dan gelden de standaardwaarden.
const SLEUTEL = 'stad2.inst';
export const STANDAARD = {
  muis: 0.12,              // graden per pixel
  vingerX: 0.30, vingerY: 0.22,
  controllerYaw: 200, controllerPitch: 140,   // graden per seconde
  schaal: 1,               // ×0,25-4 op alle kijkgevoeligheden
  omkerenMuis: false, omkerenVinger: false, omkerenController: false,
  beeldhoekDerde: 86, beeldhoekEerste: 90,   // horizontaal op 16:9
  hoofdbeweging: 0, schudden: 0.6,
  meedraaien: null,        // null = standaard (telefoon en controller aan, pc uit)
  cameraWissel: 'vloeiend',// of 'direct'
  rennen: 'vasthouden',    // of 'wisselen'
  knopGrootte: 1, spiegelen: false,
  toetsenbord: 'qwerty',   // of 'azerty' (alleen labels; toetsen gaan op e.code)
  camera: null,            // laatst gekozen camerastand
};

export function maakInstellingen() {
  let opgeslagen = {};
  try { opgeslagen = JSON.parse(localStorage.getItem(SLEUTEL) || '{}') || {}; } catch { opgeslagen = {}; }
  const inst = { ...STANDAARD, ...opgeslagen };
  return {
    w: inst,
    zet(k, v) {
      inst[k] = v;
      try { const uit = {}; for (const key of Object.keys(inst)) if (inst[key] !== STANDAARD[key]) uit[key] = inst[key]; localStorage.setItem(SLEUTEL, JSON.stringify(uit)); } catch { /* opslag geblokkeerd */ }
    },
  };
}
