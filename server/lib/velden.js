'use strict';
// Alleen bekende velden (integrator ronde 2, 12 dec): een schrijfroute neemt geen veld aan dat hij niet kent. Zo kan een
// verzoek nooit stilletjes iets meesturen wat de server (nu of later) zou kunnen vertrouwen, zoals een tijd, een bedrag of
// een ander account. `opdracht` (de sleutel van lib/opdracht.js) mag altijd.
//
//   velden.eis(body, ['klus', 'bron'])   gooit SpelFout 400 'onbekend_veld' {veld} bij een veld dat niet in de lijst staat
//                                        of bij een lijf dat geen object is (een lijst, een getal)
// Gebruik in een route binnen de foutafhandeling (doe/asyncR), voor opdracht.voer; de lijst is dezelfde als die van
// `verzoek` (de velden die de route leest).

const { SpelFout } = require('./boek');

const ALTIJD = Object.freeze(['opdracht']);
const TEKST = 'Dit verzoek klopt niet. Laad de pagina opnieuw en probeer het nog eens.';

function eis(body, toegestaan) {
  if (body == null) return;
  if (typeof body !== 'object' || Array.isArray(body)) throw new SpelFout(400, 'onbekend_veld', TEKST, { veld: null });
  for (const k of Object.keys(body)) {
    if (!ALTIJD.includes(k) && !toegestaan.includes(k)) throw new SpelFout(400, 'onbekend_veld', TEKST, { veld: k.slice(0, 40) });
  }
}

module.exports = { eis, ALTIJD };
