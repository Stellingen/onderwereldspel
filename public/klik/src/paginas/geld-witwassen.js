/* paginas/geld-witwassen.js (M2-17, ontwerp 03 §4.5, 01 §10): Geld › Witwassen op /game/geld/witwassen.
 *
 * Bovenaan het sfeerbeeld (een wasserette in de regen) met hoeveel zwart je bij je hebt en hoeveel er nu wit wordt.
 * "Lopend": elke ronde met afteller en wat je krijgt; is de tijd om, dan staat er "Innen". Daaronder de routes als rijen:
 * kosten, duur, risico (chip met woord), wat er vandaag nog door kan (meter). Een route openen geeft een blad met een
 * bedragveld, snelknoppen (25%, de helft, 75%, alles: het echte maximum) en de uitkomst in euro's met de kloktijd. Route
 * auto kiest een gestolen auto uit je garage; route vastgoed gaat via Bezit (een pand kopen met een zwart deel).
 *
 * De server beslist (server/routes/witwas.js): GET /api/witwas rondt af wat klaar is en geeft het overzicht (dat is
 * innen), POST /api/witwas start een ronde. Het zwart gaat er bij de start af, het wit komt bij het innen op je bank.
 * Gedeelde hulp (OW.geldbron, OW.geldbeeld, OW.bedragveld, OW.geldLaden) staat in paginas/geld-bezit.js.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => (OW.teksten && OW.teksten.witwassen) || null;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const euro = (c, soort) => OW.geld.tekst(c, { soort: soort || 'gewoon' });
  const pct = x => OW.geld.procent(x);
  const tegoed = () => (w.T && w.T.tegoed) || {};
  const rangNaam = r => { const R = OW.regels && OW.regels.rangen; return (R && R.RANGEN[r] && R.RANGEN[r].naam) || ''; };
  const bron = () => OW.geldbron;
  const data = () => bron().data('witwas');
  const ROUTE_ICO = { zaak: 'zaak', kees: 'gleufhoed', kassa: 'fiche', crypto: 'munt', vastgoed: 'pand', auto: 'auto' };
  const MIN = 10000;                 // € 100, zoals de server

  function duurTekst(s) {
    s = Math.round(+s || 0);
    if (s < 3600) return Math.round(s / 60) + ' min';
    return OW.tijd.duur(s * 1000);
  }
  const routeVan = id => data() && data().routes.find(r => r.id === id);
  const routeNaam = id => { const r = routeVan(id); return r ? r.naam : id; };

  // ---------------------------------------------------------------- stukken
  function kopStats(t, d) {
    const lopend = d.rondes.filter(r => r.status === 'loopt').reduce((s, r) => s + r.verwacht, 0);
    return h`<div class="stat"><span class="stat__label">${t.contant}</span><span class="stat__getal getal">${euro(+tegoed().zwart || 0, 'bezit')}</span></div>
      <div class="stat"><span class="stat__label">${t.wordtWit}</span><span class="stat__getal getal">${euro(lopend, 'bezit')}</span></div>`;
  }

  function lopendHtml(t, d) {
    const nu = OW.nu();
    const l = d.rondes.filter(r => r.status === 'loopt').sort((a, b) => a.klaar - b.klaar);
    if (!l.length) {
      // klein: zonder lopende ronde staan de routes zo hoog mogelijk
      return h`<h2 class="kaart__titel" id="ww-lopend-t">${t.lopend}</h2>
        <p class="ww-geen"><span class="rij__icoon">${ico('witwassen')}</span><span><b>${t.geenLopend}.</b> <span class="kleur-2">${t.geenLopendZin}</span></span></p>`;
    }
    const klaar = l.filter(r => r.klaar <= nu).length;
    return h`<div class="sectie__kop"><h2 class="kaart__titel" id="ww-lopend-t">${t.lopend}</h2>
        ${klaar ? h`<button type="button" class="knop knop--hoofd" data-actie="witwas-innen">${t.innen}</button>` : ''}</div>
      <ul class="ww-lopend" role="list">${l.map(r => {
        const af = r.klaar <= nu;
        return h`<li class="ww-ronde${af ? ' is-klaar' : ''}">
          <span class="rij__icoon rij__icoon--${af ? 'geld' : 'zwart'}">${ico(ROUTE_ICO[r.route] || 'witwassen')}</span>
          <div class="krimp ww-ronde__tekst"><b>${routeNaam(r.route)}</b><span class="kleur-2">${t.ingelegd(euro(r.bedrag, 'bezit'))}</span>
            ${af ? '' : h`<span class="ww-balk" aria-hidden="true"><i ${OW.cdBalk(r.start, r.klaar)}></i></span>`}</div>
          <div class="ww-ronde__meta"><b class="getal kleur-geld">${euro(r.verwacht, 'bezit')}</b>
            <span class="teller">${af ? h`${ico('vink', 'ico ico--s')}${t.klaar}` : h`${ico('klok', 'ico ico--s')}${OW.tot(r.klaar)}`}</span></div>
        </li>`;
      })}</ul>`;
  }

  function routeStatus(t, r) {
    if (!r.beschikbaar) {
      if (r.waarom === 'rang') return { slot: h`<span class="chip chip--slot">${ico('slot', 'ico ico--s')}${t.vanaf(rangNaam(r.vanafRang))}</span>` };
      if (r.waarom === 'geen_zaak') return { zin: t.waarom.geen_zaak, link: ['/game/geld/bezit', t.naarZaken] };
      if (r.waarom === 'leeftijd') return { zin: t.waarom.leeftijd };
    }
    if (r.id === 'vastgoed') return { zin: t.waarom.vastgoed, link: ['/game/geld/bezit', t.naarPanden] };
    if (r.loopt) return { zin: t.loopt };
    if (r.id === 'auto') {
      const b = bron().data('bezit');
      if (b && !b.autos.van.some(a => a.gestolen)) return { zin: t.waarom.auto, link: ['/game/straat/autos', t.naarAutos] };
    }
    if (r.id === 'kassa' && !r.plafond) return { zin: t.waarom.kassa };
    if (r.ruimte <= 0) return { zin: r.id === 'auto' ? t.morgenWeerAuto(r.plafond) : t.morgenWeer(euro(r.plafond, 'bezit')) };
    return null;
  }

  function routeHtml(t, r) {
    const st = routeStatus(t, r);
    const kan = !st;
    const kosten = r.kostenMax > r.kosten + 1e-9 ? t.kostenTot(pct(r.kosten), pct(r.kostenMax)) : pct(r.kosten);
    const risico = t.risicoWoord(r.risico);
    const plafond = r.id === 'vastgoed' ? '' : r.id === 'auto'
      ? h`<div class="meter__rij"><span>${t.vandaag}</span><b>${t.autoPlafond(r.vandaag, r.plafond)}</b></div>
          <div class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${Math.min(1, r.vandaag / Math.max(1, r.plafond)).toFixed(3)}"></i></div>`
      : r.plafond > 0 ? h`<div class="meter__rij"><span>${t.vandaag}</span><b>${t.plafond(euro(r.vandaag, 'bezit'), euro(r.plafond, 'bezit'))}</b></div>
          <div class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${Math.min(1, r.vandaag / Math.max(1, r.plafond)).toFixed(3)}"></i></div>` : '';
    const binnen = h`<span class="rij__icoon${kan ? ' rij__icoon--messing' : ''}">${ico(ROUTE_ICO[r.id] || 'witwassen')}</span>
      <span class="rij__tekst">
        <span class="rij__titel">${r.naam}</span>
        <span class="rij__sub">${t.uitleg[r.id] || ''}</span>
        <span class="feiten">
          <span><span class="vh">${t.kosten} </span>${ico('munt')}${kosten}</span>
          ${r.duurS ? h`<span><span class="vh">${t.duur} </span>${ico('klok')}${duurTekst(r.duurS)}</span>` : ''}
          <span class="ww-risico ww-risico--${r.risico <= 0 ? 'geen' : r.risico <= 0.025 ? 'klein' : 'mid'}">${ico('let-op')}${risico}</span>
        </span>
        ${st && st.slot ? h`<span class="ww-route__slot">${st.slot}</span>` : plafond}
        ${st && st.zin ? h`<span class="ww-route__waarom">${st.zin}</span>` : ''}
        ${st && st.link ? h`<a class="link ww-route__link" href="${st.link[0]}" data-nav>${st.link[1]}${ico('pijl-r', 'ico ico--s')}</a>` : ''}
      </span>`;
    if (kan) {
      return h`<li><button type="button" class="rij ww-route" data-actie="witwas-open" data-arg="${r.id}">${binnen}
        <span class="ww-route__pijl">${ico('pijl-r', 'ico')}</span></button></li>`;
    }
    return h`<li><div class="rij ww-route is-dicht">${binnen}</div></li>`;
  }

  function routesHtml(t, d) {
    // eerst wat nu kan, dan de rest in de volgorde van de server
    const kan = d.routes.filter(r => !routeStatus(t, r));
    const niet = d.routes.filter(r => routeStatus(t, r));
    return h`<div class="sectie__kop"><h2 id="ww-routes-t">${t.routes}</h2></div>
      <ul class="lijst ww-routes" role="list">${kan.concat(niet).map(r => routeHtml(t, r))}</ul>`;
  }

  function laatstHtml(t, d) {
    const l = d.rondes.filter(r => r.status !== 'loopt').slice(0, 6);
    if (!l.length) return '';
    return h`<div class="sectie__kop"><h2 id="ww-laatst-t">${t.laatst}</h2></div>
      <ul class="lijst" role="list">${l.map(r => h`<li><div class="rij ww-oud">
        <span class="rij__icoon rij__icoon--${r.status === 'gelukt' ? 'geld' : 'gezocht'}">${ico(r.status === 'gelukt' ? 'vink' : 'let-op')}</span>
        <span class="rij__tekst"><span class="rij__titel">${routeNaam(r.route)}</span>
          <span class="rij__sub">${r.status === 'gelukt' ? h`${t.ingelegd(euro(r.bedrag, 'bezit'))}, ${OW.tijd.klok(r.klaar)}` : (t.mislukt[r.route] || t.misluktKop)}</span></span>
        <span class="rij__meta"><b class="getal ${r.wit > 0 ? 'kleur-geld' : 'kleur-2'}">${euro(r.wit || 0, 'bezit')}</b>
          ${r.zwartTerug ? h`<span class="kleur-zwart">${t.uitkomstZwart(euro(r.zwartTerug, 'bezit'))}</span>` : h`<span class="kleur-2">${r.status === 'gelukt' ? t.gelukt : t.misluktKop}</span>`}</span>
      </div></li>`)}</ul>`;
  }

  // ---------------------------------------------------------------- de pagina
  OW.pagina('geld-witwassen', {
    pad: '/game/geld/witwassen', titel: 'Witwassen',
    bouw(root, p) {
      p.vak(root, () => !!TX(), () => {
        const t = TX();
        if (!t) return '';
        return h`<div class="witwassen geldpagina">
          <section class="geldbeeld geldbeeld--was" aria-labelledby="ww-t">
            <canvas class="geldbeeld__doek" width="1200" height="320" aria-hidden="true" data-eigen></canvas>
            <canvas class="geldbeeld__pop" width="1" height="1" aria-hidden="true" data-eigen hidden></canvas>
            <span data-vak="ww-beeld" hidden></span>
            <div class="geldbeeld__tekst"><h1 id="ww-t" tabindex="-1">${t.titel}</h1><p>${t.zin}</p>
              <div class="geldbeeld__stats" data-vak="ww-stats"></div></div>
          </section>
          <div class="geld-raster">
            <div class="kolom">
              <section class="bz-sectie ww-routes-sectie" aria-labelledby="ww-routes-t" data-vak="ww-routes"></section>
            </div>
            <div class="kolom ww-zij">
              <section class="kaart kaart--ruim ww-lopend-kaart" aria-labelledby="ww-lopend-t" data-vak="ww-lopend"></section>
              <section class="bz-sectie ww-laatst" aria-labelledby="ww-laatst-t" data-vak="ww-laatst"></section>
              <a class="link ww-stromen" href="/game/geld/stromen" data-nav>${t.stromen}${ico('pijl-r', 'ico ico--s')}</a>
            </div>
          </div></div>`;
      });
      p.vak('ww-beeld', () => document.documentElement.getAttribute('data-dagdeel') || '', () => {
        OW.geldbeeld.teken(root.querySelector('.geldbeeld__doek'), 'wasserette');
        OW.geldbeeld.persoon(root);
        return '';
      });
      const S = () => bron().sleutel('witwas');
      const met = (f, laden) => () => {
        const t = TX(), d = data();
        if (!t) return '';
        if (!d) return laden ? OW.geldLaden(t, 'witwas') : '';
        return f(t, d);
      };
      const klaarTel = () => { const d = data(); const nu = OW.nu(); return d ? d.rondes.filter(r => r.status === 'loopt' && r.klaar <= nu).length : 0; };
      p.vak('ww-stats', () => [S(), +tegoed().zwart || 0], met(kopStats));
      p.vak('ww-lopend', () => [S(), klaarTel()], met(lopendHtml, true));
      p.vak('ww-routes', () => [S(), bron().sleutel('bezit'), +tegoed().zwart || 0], met(routesHtml));
      p.vak('ww-laatst', () => [S()], met(laatstHtml));
      bron().haal('witwas').catch(() => {});
      bron().haal('bezit').catch(() => {});        // voor route auto: staat er een gestolen auto in je garage?
    }
  });

  // ---------------------------------------------------------------- acties
  const neem = a => bron().neem('witwas', a);

  OW.actie('witwas-innen', async () => {
    const t = TX();
    const a = await bron().haal('witwas');
    const af = (a && a.afgerond) || [];
    if (af.length) await bron().haal('witwas').catch(() => {});      // het tegoed na het boeken (zie geldbron.neem)
    const wit = af.reduce((s, r) => s + (r.wit || 0), 0);
    if (af.length) OW.meld({ soort: wit > 0 ? 'winst' : 'verlies', titel: wit > 0 ? t.geind(euro(wit, 'bezit')) : (t.mislukt[af[0].route] || t.misluktKop), ico: 'witwassen' });
    else OW.meld({ soort: 'info', titel: t.nietsTeInnen, ico: 'klok' });
  });

  async function start(lijf) {
    const t = TX();
    const a = neem(await OW.api.post('/api/witwas', lijf));
    if (a && a.gestart) OW.meld({ soort: 'info', titel: t.gestart(euro(a.gestart.bedrag, 'bezit'), OW.tijd.klok(a.gestart.klaar)), ico: 'witwassen' });
    return a;
  }

  // het blad voor route auto: kies een gestolen auto
  function autoBlad(t, r, opener) {
    const v = OW.venster({
      titel: r.naam, uitleg: t.bladZin(r.naam, pct(r.kosten)), opener, klasse: 'blad--geld',
      inhoud: doos => {
        const teken = () => {
          const b = bron().data('bezit');
          if (!b) { OW.morph(doos, OW.geldLaden(TX(), 'bezit').html); return; }
          const autos = b.autos.van.filter(a => a.gestolen);
          OW.morph(doos, h`${autos.length ? h`<p class="veld__label">${t.kiesAuto}</p><ul class="lijst lijst--plat" role="list">${autos.map(a => {
            const k = b.autos.klassen.find(x => x.id === a.klasse);
            return h`<li><div class="rij"><span class="rij__icoon">${ico('auto')}</span>
              <span class="rij__tekst"><span class="rij__titel">${a.model || (k ? k.naam : a.klasse)}</span>
              <span class="rij__sub">${t.autoWaarde(euro(a.waarde, 'bezit'))}, ${t.uitkomstWit(euro(Math.floor(a.waarde * (1 - r.kosten)), 'bezit'))}</span></span>
              <button type="button" class="knop knop--klein" data-auto="${a.id}">${t.autoKnop}</button></div></li>`;
          })}</ul>` : h`<div class="leeg leeg--klein"><span class="leeg__ico">${ico('auto')}</span><p>${t.waarom.auto}</p>
              <a class="knop" href="/game/straat/autos" data-nav>${t.naarAutos}</a></div>`}
            <p class="risico-regel">${ico('let-op')}<span>${t.risicoZin.auto}</span></p>
            <p class="foutvak geld-fout" hidden>${ico('info')}<span></span></p>`.html);
        };
        teken();
        if (!bron().data('bezit')) bron().haal('bezit').then(teken, () => teken());
        let bezig = false;
        doos.addEventListener('click', async e => {
          const k = e.target.closest('[data-auto]');
          if (k && !bezig) {
            bezig = true; k.setAttribute('aria-busy', 'true');
            const fv = doos.querySelector('.geld-fout');
            try { await start({ route: 'auto', id: +k.getAttribute('data-auto') }); bron().haal('bezit').catch(() => {}); v.sluit(); }
            catch (f) { fv.hidden = false; fv.querySelector('span').textContent = (f && f.fout) || 'Er ging iets mis. Probeer het nog eens.'; }
            finally { bezig = false; k.removeAttribute('aria-busy'); OW.na(); }
          } else if (e.target.closest('a[data-nav]')) v.sluit();
        });
      }
    });
    return v;
  }

  OW.actie('witwas-open', (arg, el) => {
    const t = TX(), r = routeVan(String(arg));
    if (!t || !r) return;
    if (r.id === 'auto') { autoBlad(t, r, el); return; }
    const zwart = +tegoed().zwart || 0;
    const max = Math.max(0, Math.min(zwart, r.ruimte));
    const duurMs = r.duurS * 1000;
    let bedrag = null, bezig = false;
    const kn = () => document.querySelector('dialog.blad--was .blad__voet .knop--hoofd');
    const reken = doos => {
      const u = doos.querySelector('.wasblad__uitkomst');
      let fout = '';
      if (bedrag == null) fout = doos.querySelector('.bedragveld input').value ? t.geenBedrag : '';
      else if (bedrag < MIN) fout = t.min;
      else if (bedrag > zwart) fout = t.teVeel;
      else if (bedrag > r.ruimte) fout = t.boven(euro(r.ruimte, 'bezit'));
      OW.bedragveld.fout(doos, fout);
      const ok = bedrag != null && !fout;
      const klok = OW.tijd.klok(OW.nu() + duurMs);
      u.textContent = ok
        ? (r.kostenMax > r.kosten + 1e-9
          ? t.uitkomstCrypto(euro(Math.floor(bedrag * (1 - r.kostenMax)), 'bezit'), euro(Math.floor(bedrag * (1 - r.kosten)), 'bezit'), klok)
          : t.uitkomst(euro(Math.floor(bedrag * (1 - r.kosten)), 'bezit'), klok))
        : '';
      const k = kn();
      if (k) {
        k.textContent = ok ? t.wasKnop(euro(bedrag, 'bezit')) : t.wasLeeg;
        if (ok) k.removeAttribute('aria-disabled'); else k.setAttribute('aria-disabled', 'true');
      }
    };
    OW.venster({
      titel: r.naam, uitleg: t.bladZin(r.naam, r.kostenMax > r.kosten + 1e-9 ? t.kostenTot(pct(r.kosten), pct(r.kostenMax)) : pct(r.kosten)),
      opener: el, klasse: 'blad--geld blad--was',
      inhoud: doos => {
        OW.morph(doos, h`<div class="wasblad">
          ${OW.bedragveld.html({ id: 'ww-bedrag', label: t.bedrag, hulp: t.bedragHulp(euro(zwart, 'bezit'), euro(r.ruimte, 'bezit')),
            snel: [[t.snel.kwart, Math.floor(max / 4)], [t.snel.helft, Math.floor(max / 2)], [t.snel.drie, Math.floor(max * 3 / 4)], [t.snel.alles, max]] })}
          <p class="wasblad__uitkomst getal" aria-live="polite"></p>
          ${t.risicoZin[r.id] ? h`<p class="risico-regel${r.risico ? '' : ' risico-regel--zacht'}">${ico('let-op')}<span>${t.risicoZin[r.id]}</span></p>` : ''}
          <p class="foutvak geld-fout" hidden>${ico('info')}<span></span></p></div>`.html);
        OW.bedragveld.koppel(doos, c => { bedrag = c; reken(doos); });
      },
      bijOpen: v => { reken(v.doos); const i = v.doos.querySelector('input'); if (i && matchMedia('(pointer: fine)').matches) i.focus(); },
      knoppen: [{
        tekst: t.wasLeeg, soort: 'hoofd', blijf: true,
        doe: async (v, k) => {
          if (bezig || k.getAttribute('aria-disabled') === 'true') { if (bedrag == null) OW.bedragveld.fout(v.doos, t.leegBedrag); return; }
          const fv = v.doos.querySelector('.geld-fout');
          bezig = true; k.setAttribute('aria-busy', 'true'); fv.hidden = true;
          try { await start({ route: r.id, bedrag }); v.sluit(); OW.bedragblad.schild(); }
          catch (e) {
            fv.hidden = false; fv.querySelector('span').textContent = (e && e.fout) || 'Er ging iets mis. Probeer het nog eens.';
            if (!(e && e.name === 'ApiFout')) OW.fout(e, 'witwassen');
          } finally { bezig = false; k.removeAttribute('aria-busy'); OW.na(); }
        }
      }]
    });
  });
})(globalThis);
