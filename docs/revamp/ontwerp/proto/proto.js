// Prototype-schil: zet iconen en beelden inline, bouwt zijbalk, HUD en tabbalk, en regelt bladen, tabs en thema.
// In het echte spel doet ui/schil.js dit; de opbouw en de klassen zijn dezelfde.
(function () {
  const q = new URLSearchParams(location.search);
  if (q.get('thema')) document.documentElement.dataset.thema = q.get('thema');
  if (q.get('tekst')) document.documentElement.dataset.tekst = q.get('tekst');
  const plek = document.body.dataset.plek, sub = document.body.dataset.sub;
  if (plek && plek !== 'start') document.body.dataset.deel = plek;
  const ic = (n, k = 'ico') => `<svg class="${k}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const E = '€ ';   // euroteken met harde spatie: bedragen breken nooit af

  // Vijf vaste plekken. Per plek hooguit vier onderdelen; Jij is een lijst (hub) met zes regels.
  const NAV = [
    { id: 'start', naam: 'Start', ico: 'start', href: 'start.html' },
    { id: 'straat', naam: 'Straat', ico: 'straat', href: 'misdaden.html', sub: [['klussen', 'Klussen', 'misdaden.html'], ['werk', 'Werk'], ['autos', 'Auto’s']] },
    { id: 'geld', naam: 'Geld', ico: 'geld', href: 'bank.html', sub: [['bank', 'Bank', 'bank.html'], ['beurs', 'Beurs'], ['bezit', 'Bezit'], ['witwassen', 'Witwassen']] },
    { id: 'casino', naam: 'Casino', ico: 'casino', href: 'casino.html', sub: [['spellen', 'Spellen', 'casino.html'], ['kaart', 'Casinokaart'], ['grenzen', 'Grenzen']] },
    { id: 'jij', naam: 'Jij', ico: 'jij', href: 'jij.html', sub: [['uitrusting', 'Uitrusting', 'karakter.html'], ['conditie', 'Trainen en bijkomen'], ['familie', 'Familie'], ['ranglijst', 'Ranglijst'], ['lid', 'Lidmaatschap', 'lidmaatschap.html'], ['account', 'Profiel en instellingen']] },
  ];
  const vh = t => `<span class="vh">${t}</span>`;

  const zij = `<nav class="zijbalk" aria-label="Hoofdmenu">
    <a class="logo" href="start.html"><svg class="logo__merk" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="var(--messing)"/><path d="M17 6.5 26 13v14.5H8V13z" fill="var(--op-messing)"/><path d="M13.5 27.5v-6.5h7v6.5" fill="var(--messing)"/><rect x="12" y="14" width="3" height="3.5" fill="var(--messing)"/><rect x="19" y="14" width="3" height="3.5" fill="var(--messing)"/></svg><svg class="logo__woord" role="img" aria-label="Onderwereld"><use href="#logo-woord"/></svg></a>
    ${NAV.map(g => `<div class="zijbalk__groep${g.id === plek ? ' is-open' : ''}">
      <a class="zijbalk__hoofd" href="${g.href}"${g.id === plek && (!g.sub || !sub) ? ' aria-current="page"' : ''}>${ic(g.ico)}${g.naam}</a>
      ${g.sub ? `<ul class="zijbalk__sub">${g.sub.map(s => `<li><a href="${s[2] || '#'}"${s[0] === sub ? ' aria-current="page"' : ''}>${s[1]}${s[0] === 'werk' || s[0] === 'conditie' ? `<span class="stip"></span>${vh(', iets klaar')}` : ''}</a></li>`).join('')}</ul>` : ''}
    </div>`).join('')}
    <section class="zijbalk__klaar" aria-labelledby="zk-t"><h2 id="zk-t">Klaar voor je</h2>
      <a href="#">${ic('halter', 'ico kleur-messing')}Training klaar</a>
      <a href="#">${ic('zaak', 'ico kleur-geld')}Kas snackbar<span class="getal">${E}1.840</span></a>
    </section>
    <div class="zijbalk__voet">
      <a class="zijbalk__hoofd" href="#">${ic('stad')}Naar de stad <span class="chip chip--hr" style="margin-left:auto;height:22px">HR</span></a>
      <a class="zijbalk__hoofd" href="#">${ic('boek')}Verhaal</a>
    </div>
  </nav>`;

  const ring = (p) => { const r = 20, o = 2 * Math.PI * r; return `<svg class="hud__ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="${r}"/><circle class="ring-v" cx="22" cy="22" r="${r}" stroke-dasharray="${o}" stroke-dashoffset="${o * (1 - p)}"/></svg>`; };
  const H = window.HUD || {};
  const gz = H.gz ?? 1, gzWoord = ['niemand zoekt je', 'licht gezocht', 'gezocht', 'actief gezocht', 'zwaar gezocht', 'klopjacht'][gz];
  const hud = `<header class="hud">
    <div class="hud__rij">
      <a class="hud__portret" href="karakter.html">${ring(H.xp || .58)}<span class="pop" data-persoon="buste"></span>${vh(`Jouw personage, ${H.rang || 'Sjacheraar'}, ${Math.round((H.xp || .58) * 100)} procent naar de volgende rang`)}</a>
      <div class="hud__rang"><b>${H.rang || 'Sjacheraar'}</b><small>${H.naam || 'Kees de Mol'}</small></div>
      <a class="hud__vak hud__geld" href="bank.html">${ic('geld', 'ico kleur-zwart')}<span class="hud__waarde"><b class="getal">${vh('Contant, zwart geld: ')}${H.zwart || E + '3.100'}</b><small class="hud__alleen-smal">bank ${H.bank || E + '80.000'}</small><small class="hud__alleen-breed">contant</small></span></a>
      <a class="hud__vak hud__alleen-breed" href="bank.html">${ic('bank', 'ico kleur-2')}<span class="hud__waarde"><b class="getal">${vh('Op de bank: ')}${H.bank || E + '80.000'}</b><small>op de bank</small></span></a>
      <button class="hud__vak hud__energie">${ic('energie', 'ico kleur-energie')}<span class="hud__waarde"><b class="getal">${vh('Energie ')}${H.en || 112}<small>/156</small>${vh(', vol over 44 minuten')}</b><span class="meter meter--dun meter--energie" aria-hidden="true"><i style="--w:.72"></i></span></span></button>
      <button class="hud__vak hud__gezocht">${ic('gezocht', 'ico ' + (gz ? 'kleur-gezocht' : 'kleur-2'))}<span class="hud__waarde"><span class="sterren" data-n="${gz}" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= gz ? 'aan' : ''}"></i>`).join('')}</span><small class="hud__alleen-breed">${gzWoord}</small>${vh(`Gezocht, ${gz} van 5: ${gzWoord}`)}</span></button>
      <a class="hud__doel" href="#">${ic('doel', 'ico doelstrook__ico')}<span class="doelstrook__tekst"><b>${H.doel || 'Word Dief'}</b> <span>${H.doelSub || 'nog 380 XP'}</span><span class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${H.doelP || .58}"></i></span></span>${ic('pijl-r', 'ico kleur-2')}</a>
      <button class="hud__vak hud__vak--bel" aria-label="Meldingen, 3 nieuw" data-open="postvak">${ic('bel')}<span class="badge" aria-hidden="true">3</span></button>
    </div>
    <a class="doelstrook" href="#">${ic('doel', 'ico doelstrook__ico')}<span class="doelstrook__tekst"><b>${H.doel || 'Word Dief'}</b> <span>nog 380 XP</span><span class="meter meter--dun meter--messing" aria-hidden="true"><i style="--w:${H.doelP || .58}"></i></span></span>${ic('pijl-r', 'ico kleur-2')}</a>
  </header>`;

  const tab = `<nav class="tabbalk" aria-label="Hoofdmenu">${NAV.map(g => `<a class="tabbalk__knop" href="${g.href}"${g.id === plek ? ' aria-current="page"' : ''}>${ic(g.ico)}${g.naam}${g.id === 'straat' ? `<span class="stip"></span>${vh(', iets klaar')}` : ''}</a>`).join('')}</nav>`;

  const postvak = `<template id="t-postvak"><div class="scherm-donker" data-sluit></div><section class="blad" role="dialog" aria-modal="true" aria-labelledby="pv-t">
    <div class="blad__kop"><h2 id="pv-t" tabindex="-1">Meldingen</h2><button class="knop knop--stil knop--klein">Alles gelezen</button><button class="knop knop--stil knop--icoon" data-sluit aria-label="Sluiten">${ic('kruis')}</button></div>
    <div class="blad__inhoud" style="padding:0"><div class="postvak">
      <div class="postvak__dag">Vandaag</div>
      <ul class="lijst" style="border-radius:0;border-left:0;border-right:0;box-shadow:none">
        <li><a class="rij is-nieuw" href="#"><span class="rij__icoon rij__icoon--geld">${ic('zaak')}</span><span class="rij__tekst"><span class="rij__titel">De kas van de snackbar is vol</span><span class="rij__sub">Haal hem op voor er niets meer bij kan</span></span><span class="rij__meta"><b class="kleur-geld">${E}1.840</b><span class="kleur-2">10:00</span></span></a></li>
        <li><a class="rij is-nieuw" href="#"><span class="rij__icoon rij__icoon--messing">${ic('halter')}</span><span class="rij__tekst"><span class="rij__titel">Training klaar</span><span class="rij__sub">Vingervlugheid is nu niveau 4</span></span><span class="rij__meta"><span class="kleur-2">09:42</span></span></a></li>
        <li><a class="rij is-nieuw" href="#"><span class="rij__icoon rij__icoon--gezocht">${ic('boeien')}</span><span class="rij__tekst"><span class="rij__titel">Controle op de Albert Cuyp</span><span class="rij__sub">Je werkte mee: ${E}160 boete, hitte omlaag</span></span><span class="rij__meta"><span class="kleur-2">09:15</span></span></a></li>
      </ul>
      <div class="postvak__dag">Gisteren</div>
      <ul class="lijst" style="border-radius:0;border-left:0;border-right:0;box-shadow:none">
        <li><a class="rij" href="#"><span class="rij__icoon rij__icoon--messing">${ic('ster')}</span><span class="rij__tekst"><span class="rij__titel">Nieuwe rang: Sjacheraar</span><span class="rij__sub">Auto stelen, crypto en deposito’s zijn open</span></span><span class="rij__meta"><span class="kleur-2">22:10</span></span></a></li>
        <li><a class="rij" href="#"><span class="rij__icoon">${ic('familie')}</span><span class="rij__tekst"><span class="rij__titel">De Nieuwe Garde wil je spreken</span><span class="rij__sub">Kijk bij Familie</span></span><span class="rij__meta"><span class="kleur-2">18:33</span></span></a></li>
      </ul>
    </div></div></section></template>`;

  async function laad() {
    const [a, b] = await Promise.all([fetch('iconen.svg').then(r => r.text()), fetch('beeld.svg').then(r => r.text())]);
    const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; box.innerHTML = a + b; document.body.prepend(box);
    const main = document.querySelector('main');
    main.id = 'inhoud'; main.tabIndex = -1;
    const app = document.createElement('div'); app.className = 'app';
    app.innerHTML = zij + `<div class="app__kolom">${hud}</div>`;
    main.classList.add('app__hoofd');
    app.querySelector('.app__kolom').appendChild(main);
    document.body.appendChild(app);
    document.body.insertAdjacentHTML('afterbegin', '<a class="naar-inhoud" href="#inhoud">Naar de inhoud</a>');
    // aankondigen voor schermlezers: twee vaste regio's, de zichtbare meldingen zelf zijn geen live-regio
    document.body.insertAdjacentHTML('beforeend', tab + postvak + '<div id="sr-status" role="status" class="vh"></div><div id="sr-alarm" role="alert" class="vh"></div>');
    // bladen: data-open="id" opent <template id="t-id">, data-sluit sluit; focus gaat naar de kop en daarna terug naar de opener
    let opener = null;
    const sluit = l => { l?.remove(); opener?.focus?.(); opener = null; };
    document.addEventListener('click', e => {
      const o = e.target.closest('[data-open]');
      if (o) { const t = document.getElementById('t-' + o.dataset.open); if (t) { opener = o; const w = document.createElement('div'); w.className = 'laag'; w.append(t.content.cloneNode(true)); document.body.append(w); (w.querySelector('h2[tabindex]') || w.querySelector('.blad'))?.focus(); } }
      if (e.target.closest('[data-sluit]')) sluit(e.target.closest('.laag'));
      const t = e.target.closest('[role=tab]');
      if (t) { t.parentElement.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === t)); }
      const s = e.target.closest('.schakel button');
      if (s) s.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === s));
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') sluit(document.querySelector('.laag:last-of-type')); });
    if (!q.has('melding')) document.querySelectorAll('.meldingen').forEach(m => m.hidden = true);
    else document.getElementById('sr-status').textContent = document.querySelector('.melding__tekst b')?.textContent || '';
    if (q.get('open')) document.querySelector(`[data-open="${q.get('open')}"]`)?.click();
    let n = 0;
    document.querySelectorAll('[data-persoon]').forEach(el => { el.innerHTML = Persoon.svg(KEES, { beeld: el.dataset.persoon, id: 'p' + (n++) + '_' }); el.querySelector('svg').setAttribute('aria-hidden', 'true'); });
    document.documentElement.classList.add('klaar');
  }
  laad();
})();
