/* mg/teken/proef.js (M1-09): het beeld van het proefspel (logica in gedeeld/mg/proef.js).
 *
 * Alleen voor de test van het raamwerk: het registreert zich alleen als de testhaak window.__OW_TOETS er is, zodat het
 * proefspel nooit in het register van een speler staat (en niet meetelt in {aantal_minigames}).
 *
 * Tekenen volgens ontwerp 02 §4.4: de achtergrond is één vooraf getekende laag (tk.laag), per beeld alleen die laag
 * plakken, de naald, de streep, de uitslag van de laatste druk en het eigen personage (tk.persoon.teken, sprites die vóór
 * het spelen klaar zijn). Geen verloop, schaduw of tekst per beeld; gehele coördinaten.
 */
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.__OW_TOETS) return;

  const B = 360, H = 640;
  const BALK = { x: 30, y: 190, b: 300, h: 28 };
  const KLEUR = { precies: '#6fcf7f', raak: '#c9a54a', vroeg: '#e0605a', laat: '#e0605a', tijd: '#e0605a', wacht: '#7c7f84' };

  const teken = {
    voorbereid(tk) {
      tk.laag('achter', (g) => {
        g.fillStyle = '#0d0f13'; g.fillRect(0, 0, B, H);
        g.fillStyle = '#171a20'; g.fillRect(0, 430, B, H - 430);                 // vloer
        g.fillStyle = '#23262d'; g.fillRect(BALK.x, BALK.y, BALK.b, BALK.h);       // baan van de naald
        g.fillStyle = '#3a3d42'; g.fillRect(BALK.x, BALK.y + BALK.h, BALK.b, 2);
      });
      tk.laag('streep', (g) => {
        g.fillStyle = '#e8e4da'; g.fillRect(B / 2 - 2, BALK.y - 14, 4, BALK.h + 28);
      });
    },
    beeld(g, spel, a, tk) {
      g.drawImage(tk.laag('achter'), 0, 0, B, H);
      const st = spel.staat();
      const t = tk.t;
      // uitslag van de laatste druk: een vlak rond de streep, 300 ms lang
      const l = st.laatste;
      if (l && t - l.t < 300) {
        g.fillStyle = KLEUR[l.soort] || '#7c7f84';
        g.fillRect(B / 2 - 40, BALK.y - 20, 80, BALK.h + 40);
      }
      g.drawImage(tk.laag('streep'), 0, 0, B, H);
      if (st.fase === 'ronde') {
        const x = Math.round(BALK.x + spel.x(t) * BALK.b);
        g.fillStyle = '#f2c230';
        g.fillRect(x - 3, BALK.y - 8, 6, BALK.h + 16);
      }
      if (tk.persoon) tk.persoon.teken(g, 'staan:0', B / 2, 612, 300);
    },
    hud(spel) {
      const st = spel.staat();
      return `Ronde ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('proef', {
    titel: 'Proefspel',
    uitleg: { tekst: 'Druk als de naald de witte streep raakt.', toetsen: [['Spatie, Enter of tik', 'drukken'], ['Escape of P', 'pauze']] },
    soort: 'timing',
    tabel: 'sneak',
    doek: { breed: B, hoog: H },
    logica: w.OW.mg.proef,
    teken,
    persoon: { rijen: ['staan'], hoogte: 300 }
  });
})(globalThis);
