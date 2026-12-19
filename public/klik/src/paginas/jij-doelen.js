/* paginas/jij-doelen.js (M2-22, ontwerp 01 §2.1 en §9.7, 03 §4 en §7): Jij › Doelen op /game/jij/doelen.
 *
 * Kort (speeltest eenvoud punt 13, was 5.150 px): de grote kop, de drie dagdoelen als regels met de bonus voor alle drie,
 * daaronder één regel per contract (een tik klapt de delen en de beloning uit). De rest (focus, vaste klant, extra XP,
 * seizoen, gebeurtenissen) staat achter één knop; op de computer staat die open. Bedragen komen van de server, dezelfde
 * die ophalen uitbetaalt; ophalen geeft de feestbanner (OW.uitslagLos).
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

  // ---------------------------------------------------------------- de pagina
  function geraamte() {
    const t = TX();
    return h`<div class="dg dg--kort" data-doelen-pagina>
      <a class="terug" href="/game/jij" data-nav>${ico('pijl-l', 'ico ico--s')}${t.terug}</a>
      <header class="plekkop dg__kop"><h1 id="dg-t" tabindex="-1">${t.titel}</h1><p>${t.zinKort}</p></header>
      <div class="dg-raster">
        <div class="kolom">
          <section class="kaart kaart--ruim" aria-labelledby="dg-dag-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-dag-t">${t.dag.titel}</h2><span class="dg-klein" data-vak="dg-wissel"></span></div>
            <div data-vak="dg-dag"></div>
          </section>
          <section class="kaart kaart--ruim" aria-labelledby="dg-c-t">
            <div class="sectie__kop"><h2 class="kaart__titel" id="dg-c-t">${t.contract.titel}</h2></div>
            <div data-vak="dg-contract"></div>
          </section>
        </div>
        <div class="kolom">
          <button type="button" class="knop knop--stil dg-meer__knop" data-actie="dg-meer" aria-expanded="false" aria-controls="dg-meer">
            <span class="dg-chips" data-vak="dg-chips"></span><span class="duw">${t.meer}</span>${ico('pijl-o', 'ico ico--s')}</button>
          <div id="dg-meer" class="dg-meer" hidden>
            <section class="kaart kaart--ruim" aria-label="${t.dag.focus}"><div data-vak="dg-focus"></div></section>
            <section class="kaart kaart--ruim reeks" aria-labelledby="dg-r-t">
              <div class="sectie__kop"><h2 class="kaart__titel" id="dg-r-t">${t.reeks.titel}</h2></div>
              <div data-vak="dg-reeks"></div>
            </section>
            <section class="kaart kaart--ruim" aria-labelledby="dg-x-t">
              <div class="sectie__kop"><h2 class="kaart__titel" id="dg-x-t">${t.boost.titel}</h2></div>
              <div data-vak="dg-extra"></div>
            </section>
            <section class="kaart kaart--ruim seizoen" aria-labelledby="dg-seizoen-t" data-vak="dg-seizoen"></section>
            <section class="kaart kaart--ruim" aria-labelledby="dg-g-t">
              <div class="sectie__kop"><h2 class="kaart__titel" id="dg-g-t">${t.gebeurt.titel}</h2></div>
              <div data-vak="dg-gebeurt"></div>
            </section>
          </div>
        </div>
      </div>
    </div>`;
  }

  // de rest (focus, vaste klant, extra XP, seizoen, gebeurtenissen) achter één tik; op de computer staat hij open
  OW.actie('dg-meer', (arg, knop) => {
    const el = document.getElementById('dg-meer');
    const b = knop || document.querySelector('[data-actie="dg-meer"]');
    if (!el || !b) return;
    const open = el.hidden;
    el.hidden = !open;
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  function chips() {
    const D = OW.doelen, t = TX();
    const d = D.st.d, s = D.st.s;
    const tot = D.extraNu();
    return h`${d ? h`<span class="chip">${ico('ster-vol', 'ico ico--s')}${t.reeks.chip(d.reeks.lengte)}</span>` : ''}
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
      p.vak('dg-dag', S.dag, H.dagKort);
      p.vak('dg-focus', S.focus, H.focus);
      p.vak('dg-reeks', S.reeks, H.reeks);
      p.vak('dg-extra', S.boost, H.boost);
      p.vak('dg-contract', S.contracten, H.contractenKort);
      p.vak('dg-gebeurt', S.gebeurtenissen, H.gebeurtenissen);
      p.vak('dg-seizoen', S.seizoen, H.seizoen);
      // op de computer is er ruimte: de rest staat meteen open
      if (w.matchMedia && w.matchMedia('(width >= 1024px)').matches) {
        const el = root.querySelector('#dg-meer'), kn = root.querySelector('[data-actie="dg-meer"]');
        if (el && kn) { el.hidden = false; kn.setAttribute('aria-expanded', 'true'); }
      }
      D.haal(['d', 'c', 's', 'g']);
    }
  });
})(globalThis);
