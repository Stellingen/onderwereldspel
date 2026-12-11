/* paginas/jij-doelen.js (M2-22, ontwerp 01 §2.1 en §9.7, 03 §4 en §7): Jij › Doelen op /game/jij/doelen.
 *
 * Alles wat je dagelijks en wekelijks najaagt op één pagina: bovenaan het sfeerbeeld (een café aan de gracht met een
 * krijtbord, canvas) met de afteller tot de dagwissel om 05:00, dan de dagdoelen met de bonus voor alle drie, ruilen en
 * de focus, de reeks "Vaste klant" met de vrije dagen, extra XP, de contracten van de week, de gebeurtenissen die nu
 * gelden of eraan komen, en onderaan het seizoenspad met alle treden en beloningen.
 *
 * De onderdelen en acties komen uit ui/doelen.js (OW.doelen); deze pagina zet ze neer en haalt bij het openen alles op.
 * Elk deel is een eigen vak met een eigen sleutel: alleen wat verandert, tekent opnieuw. Aftellers zijn [data-tot].
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.doelen;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // ---------------------------------------------------------------- sfeerbeeld: café "De Vaste Klant" met een krijtbord
  function tekenKop(doek) {
    const dagdeel = document.documentElement.getAttribute('data-dagdeel') || 'avond';
    if (doek.__doelen === dagdeel) return;
    doek.__doelen = dagdeel;
    if (OW.straatbeeld) { doek.__straat = null; OW.straatbeeld.teken(doek, { zaad: 53 }); }
    const g = doek.getContext('2d');
    const B = doek.width, KADE = 262;
    const donker = dagdeel === 'avond' || dagdeel === 'nacht';
    // het café rechts: een lage gevel met een luifel en een groot verlicht raam
    const x = B - 430, bb = 360, top = KADE - 168;
    g.fillStyle = '#2A1E1A'; g.fillRect(x, top, bb, 168);
    const licht = g.createLinearGradient(x, top, x + bb, KADE);
    licht.addColorStop(0, 'rgba(255,255,255,.08)'); licht.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = licht; g.fillRect(x, top, bb, 168);
    // lijst met naam
    g.fillStyle = '#141012'; g.fillRect(x + 14, top + 12, bb - 28, 30);
    g.fillStyle = donker ? '#F4C86A' : '#C9A24E';
    g.font = '600 19px Georgia, "Times New Roman", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CAFÉ DE VASTE KLANT', x + bb / 2, top + 28);
    // luifel in banen
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? '#5B1E22' : '#7A2A2C';
      g.beginPath();
      const lx = x + 6 + i * ((bb - 12) / 12), lb = (bb - 12) / 12;
      g.moveTo(lx, top + 50); g.lineTo(lx + lb, top + 50); g.lineTo(lx + lb + 3, top + 74); g.lineTo(lx - 3, top + 74); g.closePath(); g.fill();
    }
    // raam met warm licht
    const rx = x + 22, ry = top + 84, rb = 200, rh = 70;
    const raam = g.createLinearGradient(0, ry, 0, ry + rh);
    raam.addColorStop(0, donker ? '#FFE3A0' : '#C8D3D6'); raam.addColorStop(1, donker ? '#D99640' : '#8FA2A8');
    g.fillStyle = raam; g.fillRect(rx, ry, rb, rh);
    g.fillStyle = 'rgba(40,24,16,.55)';
    for (const [px, ph] of [[34, 34], [70, 42], [128, 30], [160, 38]]) { g.beginPath(); g.ellipse(rx + px, ry + rh - ph / 2, 11, ph / 2, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(rx + px, ry + rh - ph - 6, 8, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#1A1412'; g.fillRect(rx + rb / 2 - 1, ry, 2, rh); g.fillRect(rx, ry + rh / 2 - 1, rb, 2);
    if (donker) {
      const gl = g.createRadialGradient(rx + rb / 2, KADE, 10, rx + rb / 2, KADE, 220);
      gl.addColorStop(0, 'rgba(255,200,110,.28)'); gl.addColorStop(1, 'rgba(255,200,110,0)');
      g.fillStyle = gl; g.fillRect(rx - 200, KADE - 120, rb + 400, 160);
    }
    // deur
    g.fillStyle = '#1E3A33'; g.fillRect(x + bb - 104, top + 86, 46, KADE - top - 86);
    g.fillStyle = donker ? 'rgba(244,200,106,.6)' : 'rgba(200,210,214,.6)'; g.fillRect(x + bb - 98, top + 94, 34, 26);
    // krijtbord op de stoep met drie doelen en vinkjes
    const kx = x + bb - 150, ky = KADE - 92;
    g.fillStyle = '#4A3326';
    g.beginPath(); g.moveTo(kx - 6, KADE); g.lineTo(kx + 8, ky - 6); g.lineTo(kx + 76, ky - 6); g.lineTo(kx + 90, KADE); g.lineTo(kx + 84, KADE); g.lineTo(kx + 72, ky); g.lineTo(kx + 12, ky); g.lineTo(kx, KADE); g.closePath(); g.fill();
    g.fillStyle = '#1F2A26'; g.fillRect(kx + 10, ky, 64, 74);
    g.strokeStyle = 'rgba(240,240,230,.85)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ly = ky + 16 + i * 20;
      g.beginPath(); g.moveTo(kx + 16, ly); g.lineTo(kx + 21, ly + 5); g.lineTo(kx + 29, ly - 5); g.stroke();
      g.globalAlpha = 0.7; g.beginPath(); g.moveTo(kx + 34, ly); g.lineTo(kx + 66 - i * 6, ly); g.stroke(); g.globalAlpha = 1;
    }
    g.fillStyle = '#F4C86A'; g.beginPath(); g.arc(kx + 62, ky + 58, 4, 0, Math.PI * 2); g.fill();
    // weerkaatsing van het raam in het water
    g.fillStyle = '#F4C86A';
    for (let i = 0; i < 7; i++) { g.globalAlpha = 0.1 + (i % 3) * 0.06; g.fillRect(rx + 10 + i * 26, KADE + 14 + (i % 4) * 9, 18, 4); }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    const t = TX();
    return h`<div class="dg" data-doelen-pagina>
      <section class="dg-kop" aria-labelledby="dg-t">
        <canvas class="dg-kop__beeld" width="1200" height="330" aria-hidden="true" data-eigen></canvas>
        <span data-vak="dg-beeld" hidden></span>
        <div class="dg-kop__tekst">
          <a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a>
          <h1 id="dg-t" tabindex="-1">${t.titel}</h1>
          <p>${t.zin}</p>
          <div class="dg-kop__chips" data-vak="dg-chips"></div>
        </div>
      </section>
      <div class="dg-raster">
        <div class="kolom">
          <section class="kaart kaart--ruim" aria-labelledby="dg-dag-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-dag-t">${t.dag.titel}</h2><span class="kleur-2 dg-klein" data-vak="dg-wissel"></span></div>
            <p class="kaart__sub dg-sub">${t.dag.sub}</p>
            <div data-vak="dg-dag"></div>
          </section>
          <section class="kaart kaart--ruim" aria-labelledby="dg-c-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-c-t">${t.contract.titel}</h2></div>
            <p class="kaart__sub dg-sub">${t.contract.zin}</p>
            <div data-vak="dg-contract"></div>
          </section>
        </div>
        <div class="kolom">
          <section class="kaart kaart--ruim reeks" aria-labelledby="dg-r-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-r-t">${t.reeks.titel}</h2></div>
            <div data-vak="dg-reeks"></div>
          </section>
          <section class="kaart kaart--ruim" aria-labelledby="dg-x-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-x-t">${t.boost.titel}</h2></div>
            <div data-vak="dg-extra"></div>
          </section>
          <section class="kaart kaart--ruim" aria-labelledby="dg-g-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-g-t">${t.gebeurt.titel}</h2></div>
            <p class="kaart__sub dg-sub">${t.gebeurt.zin}</p>
            <div data-vak="dg-gebeurt"></div>
          </section>
        </div>
      </div>
      <section class="kaart kaart--ruim seizoen" aria-labelledby="dg-seizoen-t" data-vak="dg-seizoen"></section>
    </div>`;
  }

  function chips() {
    const D = OW.doelen, t = TX();
    const d = D.st.d, s = D.st.s;
    const wissel = d ? d.volgendeWissel : OW.tijd.volgendeWissel(OW.nu());
    const tot = D.extraNu();
    return h`<span class="chip">${ico('klok', 'ico ico--s')}${t.nieuweDag} ${OW.tot(wissel)}</span>
      ${d ? h`<span class="chip">${ico('ster-vol', 'ico ico--s')}${t.reeks.chip(d.reeks.lengte)}</span>` : ''}
      ${s ? h`<span class="chip">${ico('trofee', 'ico ico--s')}${t.seizoen.trede(s.treden, s.spoor.length)}</span>` : ''}
      ${tot ? h`<span class="chip">${ico('xp', 'ico ico--s')}${t.blok.boost} ${OW.tot(tot)}</span>` : ''}`;
  }

  OW.pagina('jij-doelen', {
    pad: '/game/jij/doelen', titel: 'Doelen',
    bouw(root, p) {
      const D = OW.doelen;
      OW.morph(root, geraamte().html);
      const S = D.sleutel, H = D.html;
      p.vak('dg-chips', () => [D.st.versie.d, D.st.versie.s, D.st.lv, D.extraNu() > 0], chips);
      p.vak('dg-wissel', () => [D.st.versie.d], () => {
        const d = D.st.d;
        return h`${ico('klok', 'ico ico--s')}${TX().blok.nieuw} ${OW.tot(d ? d.volgendeWissel : OW.tijd.volgendeWissel(OW.nu()))}`;
      });
      p.vak('dg-dag', S.dag, H.dag);
      p.vak('dg-reeks', S.reeks, H.reeks);
      p.vak('dg-extra', S.boost, H.boost);
      p.vak('dg-contract', S.contracten, H.contracten);
      p.vak('dg-gebeurt', S.gebeurtenissen, H.gebeurtenissen);
      p.vak('dg-seizoen', S.seizoen, H.seizoen);
      const beeld = root.querySelector('.dg-kop__beeld');
      p.vak('dg-beeld', () => document.documentElement.getAttribute('data-dagdeel') || '', () => { tekenKop(beeld); return ''; });
      D.haal(['d', 'c', 's', 'g']);
    }
  });
})(globalThis);
