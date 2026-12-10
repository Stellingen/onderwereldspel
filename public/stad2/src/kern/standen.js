// Kwaliteitsstanden (04 §11.1, FEITEN §11.6). De regelaar (kern/kwaliteit.js) komt in E8; in E1 kiest de pagina de stand
// uit het toestel (telefoon = midden, desktop = hoog) of uit `?stand=laag|midden|hoog`. Alles wat per stand verschilt is
// resolutie, een uniform, een aantal of een kaartmaat: nooit een programma.
export const STANDEN = {
  laag:   { naam: 'laag',   telefoonPx: 330, desktopPx: 450, fps: 30, calls: 60, glDraws: 120, driehoeken: 110000, schaduwDriehoeken: 30000, cpu: 10, gpuMB: 80,  heapMB: 90,  schaduwKaart: 1024, schaduwDoos: 40, schaduwElkBeeld: false, gloedN: 4, gloed: 0,    lod: 0.7 },
  midden: { naam: 'midden', telefoonPx: 390, desktopPx: 450, fps: 30, calls: 95, glDraws: 160, driehoeken: 170000, schaduwDriehoeken: 45000, cpu: 8,  gpuMB: 110, heapMB: 110, schaduwKaart: 1024, schaduwDoos: 32, schaduwElkBeeld: false, gloedN: 4, gloed: 1,    lod: 0.85 },
  hoog:   { naam: 'hoog',   telefoonPx: 420, desktopPx: 450, fps: 60, calls: 125, glDraws: 220, driehoeken: 330000, schaduwDriehoeken: 90000, cpu: 6,  gpuMB: 200, heapMB: 160, schaduwKaart: 2048, schaduwDoos: 40, schaduwElkBeeld: true,  gloedN: 8, gloed: 1,    lod: 1 },
};
export const PROGRAMMA_PLAFOND = 24;
export const VOLGORDE = ['laag', 'midden', 'hoog'];
export const lager = naam => VOLGORDE[Math.max(0, VOLGORDE.indexOf(naam) - 1)];
