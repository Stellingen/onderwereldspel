// Knoppen op het scherm (04 §8.2). Alleen DOM; de luisteraars zitten in invoer.js (de enige plek met luisteraars).
// Een knop heeft `data-knop="naam"` en vuurt bij neer. In E1: camera en tijd bovenaan (44 px), Ren rechtsonder op
// aanraakschermen. Actie en situatieknop komen met de gameplay (M6).
export function maakKnoppen(laag, aanraak) {
  const maak = (naam, label, klasse) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.knop = naam; b.className = 's2-knop ' + klasse;
    b.textContent = label; b.setAttribute('aria-label', label); laag.appendChild(b); return b;
  };
  const knoppen = {
    camera: maak('camera', 'Camera', 's2-knop-boven s2-knop-camera'),
    tijd: maak('tijd', 'Tijd', 's2-knop-boven s2-knop-tijd'),
  };
  if (aanraak) knoppen.rennen = maak('rennen', 'Ren', 's2-knop-ren');
  return {
    knoppen,
    // zichtbare drukstand in dezelfde handler als de invoer
    druk(naam, aan) { const b = knoppen[naam]; if (b) b.classList.toggle('s2-in', aan); },
    label(naam, tekst) { const b = knoppen[naam]; if (b && b.textContent !== tekst) b.textContent = tekst; },
  };
}
