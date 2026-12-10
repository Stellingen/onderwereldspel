/* kern/proef.js (M1-02): de kale proefpagina van /game tot de echte Start er is (M1-22).
 *
 * Laat zien dat de schil werkt: de opstartgegevens in één vak, een afteller naar de volgende dagwissel (alleen die tekst
 * verandert per seconde), een knop die via de actielaag een verzoek doet (GET /api/spel/opstart) en een keuze in S
 * (Lichtere weergave) die na een wijziging wordt opgeslagen. Neemt /game alleen als geen andere pagina dat doet
 * (reserve); daarnaast altijd op /game/proef.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const LID = ['Gratis', 'VIP', 'High roller'];

  // bedrag in hele centen → '€ 1.250' (vaste spatie; ronde euro's zonder ,00). M1-20 levert OW.geld; tot dan dit.
  function euro(c) {
    const n = Math.round(+c || 0);
    const neg = n < 0, a = Math.abs(n), e = Math.floor(a / 100), ct = a % 100;
    const heel = String(e).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + '€ ' + heel + (ct ? ',' + String(ct).padStart(2, '0') : '');
  }

  function rangNaam(xp) {
    const R = OW.regels && OW.regels.rangen;
    return R ? R.stand(+xp || 0).naam : '';
  }

  OW.pagina('proef', {
    pad: ['/game/proef'], reserve: true, titel: 'Start',
    bouw(root, p) {
      p.ui.n = 0;
      p.ui.t = 0;
      p.ui.binnen = Math.floor(OW.nu());
      p.vak(root, () => 1, () => h`<div class="stapel stapel--ruim">
        <div class="stapel stapel--klein"><h1>Onderwereld</h1>
        <p>Dit is de proefpagina van de nieuwe schil. De echte Start komt later.</p></div>
        <section class="stapel" data-vak="proef" aria-label="Je gegevens"></section></div>`);

      p.vak('proef', () => {
        const t = w.T;
        return [JSON.stringify(t.tegoed), JSON.stringify(t.bron), t.tier, p.ui.n, p.ui.t, !!w.S.inst.zuinig,
          OW.bewaar.rev, OW.tijd.dag(OW.nu())];
      }, () => {
        const t = w.T, o = OW.opstart || {}, ik = o.ik || {}, g = t.tegoed || {}, b = t.bron || {};
        const nu = OW.nu();
        return h`<dl class="stapel stapel--klein">
          <div class="cluster"><dt>Straatnaam</dt><dd>${ik.straatnaam || ''}</dd></div>
          <div class="cluster"><dt>Lidmaatschap</dt><dd>${LID[t.tier] || LID[0]}</dd></div>
          <div class="cluster"><dt>Zwart geld</dt><dd class="getal">${euro(g.zwart)}</dd></div>
          <div class="cluster"><dt>Bank</dt><dd class="getal">${euro(g.bank)}</dd></div>
          <div class="cluster"><dt>XP</dt><dd class="getal">${g.xp || 0} (${rangNaam(g.xp)})</dd></div>
          <div class="cluster"><dt>Energie</dt><dd class="getal">${b.energie != null ? b.energie + ' van ' + b.tank : 'onbekend'}</dd></div>
          <div class="cluster"><dt>Dag</dt><dd>${OW.tijd.dag(nu)}, nieuwe dag over ${OW.tot(OW.tijd.volgendeWissel(nu))}</dd></div>
          <div class="cluster"><dt>Op deze pagina</dt><dd>${OW.tot(p.ui.binnen, 'sinds')}</dd></div>
          <div class="cluster"><dt>Opgeslagen versie</dt><dd class="getal">${OW.bewaar.rev}</dd></div>
          <div class="cluster"><dt>Opgehaald</dt><dd>${p.ui.n ? `${p.ui.n} keer, het laatst om ${OW.tijd.klok(p.ui.t)}` : 'nog niet'}</dd></div>
        </dl>
        <div class="cluster">
          <button type="button" class="knop" data-actie="proef-ophalen">Gegevens ophalen</button>
          <label class="cluster"><input type="checkbox" data-actie="proef-zuinig"${w.S.inst.zuinig ? OW.ruw(' checked') : ''}> Lichtere weergave</label>
        </div>`;
      });

      p.actie('proef-ophalen', async () => {
        const a = await OW.api.get('/api/spel/opstart');   // T neemt kern/api.js zelf over
        if (a && a.ik) OW.opstart = Object.assign({}, OW.opstart, { ik: a.ik });
        p.ui.n++;
        p.ui.t = OW.nu();
      });
      p.actie('proef-zuinig', (arg, el) => {
        w.S.inst.zuinig = !!(el && el.checked);
        document.documentElement.classList.toggle('zuinig', w.S.inst.zuinig);
      });
    }
  });
})(globalThis);
