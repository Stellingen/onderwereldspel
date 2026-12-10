// Prototype-schil: zet iconen en beelden inline, bouwt zijbalk, HUD en tabbalk, en regelt bladen, tabs en thema.
// In het echte spel doet ui/schil.js dit; de opbouw en de klassen zijn dezelfde.
(function () {
  const q = new URLSearchParams(location.search);
  if (q.get('thema')) document.documentElement.dataset.thema = q.get('thema');
  const plek = document.body.dataset.plek, sub = document.body.dataset.sub;
  const ic = (n, k = 'ico') => `<svg class="${k}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  const NAV = [
    { id: 'start', naam: 'Start', ico: 'start', href: 'start.html' },
    { id: 'straat', naam: 'Straat', ico: 'straat', href: 'misdaden.html', sub: [['klussen', 'Klussen', 'misdaden.html'], ['werk', 'Werk en dealen'], ['hits', 'Huurmoorden'], ['autos', "Auto's"], ['uitrusting', 'Uitrusting']] },
    { id: 'geld', naam: 'Geld', ico: 'geld', href: 'bank.html', sub: [['bank', 'Bank en beleggen', 'bank.html'], ['bezit', 'Bezit'], ['witwassen', 'Witwassen'], ['stromen', 'Geldstromen']] },
    { id: 'casino', naam: 'Casino', ico: 'casino', href: 'casino.html', sub: [['lobby', 'Alle spellen', 'casino.html'], ['kaart', 'Casinokaart'], ['grenzen', 'Je grenzen']] },
    { id: 'jij', naam: 'Jij', ico: 'jij', href: 'karakter.html', sub: [['karakter', 'Personage en kleding', 'karakter.html'], ['conditie', 'Trainen en bijkomen'], ['familie', 'Familie'], ['ranglijst', 'Ranglijst'], ['lid', 'Lidmaatschap', 'lidmaatschap.html'], ['instellingen', 'Instellingen']] },
  ];

  const zij = `<nav class="zijbalk" aria-label="Hoofdmenu">
    <a class="logo" href="start.html"><svg class="logo__merk" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="var(--messing)"/><path d="M17 6.5 26 13v14.5H8V13z" fill="var(--op-messing)"/><path d="M13.5 27.5v-6.5h7v6.5" fill="var(--messing)"/><rect x="12" y="14" width="3" height="3.5" fill="var(--messing)"/><rect x="19" y="14" width="3" height="3.5" fill="var(--messing)"/></svg><b>Onderwereld</b></a>
    ${NAV.map(g => `<div class="zijbalk__groep${g.id === plek ? ' is-open' : ''}">
      <a class="zijbalk__hoofd" href="${g.href}"${g.id === plek && !g.sub ? ' aria-current="page"' : ''}>${ic(g.ico)}${g.naam}</a>
      ${g.sub ? `<ul class="zijbalk__sub">${g.sub.map(s => `<li><a href="${s[2] || '#'}"${s[0] === sub ? ' aria-current="page"' : ''}>${s[1]}${s[0] === 'werk' ? '<span class="zijbalk__stip" aria-label="iets klaar"></span>' : ''}</a></li>`).join('')}</ul>` : ''}
    </div>`).join('')}
    <div class="zijbalk__voet">
      <a class="zijbalk__hoofd" href="#">${ic('stad')}Naar de stad <span class="chip chip--hr" style="margin-left:auto;height:22px">HR</span></a>
      <a class="zijbalk__hoofd" href="#">${ic('boek')}Verhaal</a>
    </div>
  </nav>`;

  const ring = (p) => { const r = 20, o = 2 * Math.PI * r; return `<svg class="hud__ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="${r}"/><circle class="ring-v" cx="22" cy="22" r="${r}" stroke-dasharray="${o}" stroke-dashoffset="${o * (1 - p)}"/></svg>`; };
  const H = window.HUD || {};
  const hud = `<header class="hud">
    <div class="hud__rij">
      <a class="hud__portret" href="karakter.html" aria-label="Jouw personage, ${H.rang || 'Sjacheraar'}, ${Math.round((H.xp || .58) * 100)} procent naar de volgende rang">${ring(H.xp || .58)}<span class="pop" data-persoon="buste"></span></a>
      <div class="hud__rang"><b>${H.rang || 'Sjacheraar'}</b><small>${H.naam || 'Kees de Mol'}</small></div>
      <a class="hud__vak hud__geld" href="bank.html" aria-label="Contant, zwart geld">${ic('geld', 'ico kleur-zwart')}<span class="hud__waarde"><b class="getal">${H.zwart || '€ 3.100'}</b><small class="hud__alleen-smal">bank ${H.bank || '€ 80.000'}</small><small class="hud__alleen-breed">contant</small></span></a>
      <a class="hud__vak hud__alleen-breed" href="bank.html">${ic('bank', 'ico kleur-bank')}<span class="hud__waarde"><b class="getal">${H.bank || '€ 80.000'}</b><small>op de bank</small></span></a>
      <button class="hud__vak hud__energie" aria-label="Energie ${H.en || 112} van 156, vol over 44 minuten">${ic('energie', 'ico kleur-energie')}<span class="hud__waarde"><b class="getal">${H.en || 112}<small style="display:inline;font-size:12px">/156</small></b><span class="meter meter--dun meter--energie"><i style="--w:72%"></i></span></span></button>
      <button class="hud__vak hud__gezocht" aria-label="Gezocht: ${H.gz || 1} van 5">${ic('gezocht', 'ico ' + ((H.gz || 1) ? 'kleur-gezocht' : 'kleur-3'))}<span class="hud__waarde"><span class="sterren">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= (H.gz ?? 1) ? 'aan' : ''}"></i>`).join('')}</span><small class="hud__alleen-breed" style="display:${innerWidth >= 1024 ? 'block' : 'none'}">${(H.gz ?? 1) ? 'licht gezocht' : 'niemand zoekt je'}</small></span></button>
      <a class="hud__doel" href="#">${ic('doel', 'ico doelstrook__ico')}<span class="doelstrook__tekst"><b>${H.doel || 'Word Dief'}</b> <span>${H.doelSub || 'nog 380 XP'}</span><span class="meter meter--dun meter--messing"><i style="--w:${(H.doelP || .58) * 100}%"></i></span></span>${ic('pijl-r', 'ico kleur-3')}</a>
      <button class="hud__vak hud__vak--bel" aria-label="Meldingen, 3 nieuw" data-open="postvak">${ic('bel')}<span class="badge">3</span></button>
    </div>
    <a class="doelstrook" href="#">${ic('doel', 'ico doelstrook__ico')}<span class="doelstrook__tekst"><b>${H.doel || 'Word Dief'}</b> <span>nog 380 XP</span><span class="meter meter--dun meter--messing"><i style="--w:${(H.doelP || .58) * 100}%"></i></span></span>${ic('pijl-r', 'ico kleur-3')}</a>
  </header>`;

  const tab = `<nav class="tabbalk" aria-label="Hoofdmenu">${NAV.map(g => `<a class="tabbalk__knop" href="${g.href}"${g.id === plek ? ' aria-current="page"' : ''}>${ic(g.ico)}${g.naam}${g.id === 'straat' ? '<span class="tabbalk__stip" aria-label="klaar"></span>' : ''}</a>`).join('')}</nav>`;

  const postvak = `<template id="t-postvak"><div class="scherm-donker" data-sluit></div><section class="blad" role="dialog" aria-modal="true" aria-labelledby="pv-t">
    <div class="blad__kop"><h2 id="pv-t">Meldingen</h2><button class="knop knop--stil knop--klein">Alles gelezen</button><button class="knop knop--stil knop--icoon" data-sluit aria-label="Sluiten">${ic('kruis')}</button></div>
    <div class="blad__inhoud" style="padding:0"><div class="postvak">
      <div class="postvak__dag">Vandaag</div>
      <ul class="lijst" style="border-radius:0;border-left:0;border-right:0;box-shadow:none">
        <li><a class="rij is-nieuw" href="#"><span class="rij__icoon rij__icoon--geld">${ic('zaak')}</span><span class="rij__tekst"><span class="rij__titel">De kas van de snackbar is vol</span><span class="rij__sub">Haal hem op voor er niets meer bij kan</span></span><span class="rij__meta"><b class="kleur-geld">€ 1.840</b><span class="kleur-3">10:00</span></span></a></li>
        <li><a class="rij is-nieuw" href="#"><span class="rij__icoon rij__icoon--messing">${ic('halter')}</span><span class="rij__tekst"><span class="rij__titel">Training klaar</span><span class="rij__sub">Vingervlugheid is nu level 4</span></span><span class="rij__meta"><span class="kleur-3">09:42</span></span></a></li>
        <li><a class="rij is-nieuw" href="#"><span class="rij__icoon rij__icoon--gezocht">${ic('boeien')}</span><span class="rij__tekst"><span class="rij__titel">Controle op de Albert Cuyp</span><span class="rij__sub">Je werkte mee: € 160 boete, hitte omlaag</span></span><span class="rij__meta"><span class="kleur-3">09:15</span></span></a></li>
      </ul>
      <div class="postvak__dag">Gisteren</div>
      <ul class="lijst" style="border-radius:0;border-left:0;border-right:0;box-shadow:none">
        <li><a class="rij" href="#"><span class="rij__icoon rij__icoon--messing">${ic('ster')}</span><span class="rij__tekst"><span class="rij__titel">Nieuwe rang: Sjacheraar</span><span class="rij__sub">Auto stelen, crypto en deposito's zijn open</span></span><span class="rij__meta"><span class="kleur-3">22:10</span></span></a></li>
        <li><a class="rij" href="#"><span class="rij__icoon">${ic('familie')}</span><span class="rij__tekst"><span class="rij__titel">De Nieuwe Garde wil je spreken</span><span class="rij__sub">Solliciteer bij Familie</span></span><span class="rij__meta"><span class="kleur-3">18:33</span></span></a></li>
      </ul>
    </div></div></section></template>`;

  async function laad() {
    const [a, b] = await Promise.all([fetch('iconen.svg').then(r => r.text()), fetch('beeld.svg').then(r => r.text())]);
    const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; box.innerHTML = a + b; document.body.prepend(box);
    const main = document.querySelector('main');
    const app = document.createElement('div'); app.className = 'app';
    app.innerHTML = zij + `<div class="app__kolom">${hud}</div>`;
    main.classList.add('app__hoofd');
    app.querySelector('.app__kolom').appendChild(main);
    document.body.appendChild(app);
    document.body.insertAdjacentHTML('beforeend', tab + postvak);
    // vensters en bladen: data-open="id" opent <template id="t-id">, data-sluit sluit
    document.addEventListener('click', e => {
      const o = e.target.closest('[data-open]');
      if (o) { const t = document.getElementById('t-' + o.dataset.open); if (t) { const w = document.createElement('div'); w.className = 'laag'; w.append(t.content.cloneNode(true)); document.body.append(w); w.querySelector('.blad,[role=dialog]')?.focus?.(); } }
      if (e.target.closest('[data-sluit]')) e.target.closest('.laag')?.remove();
      const t = e.target.closest('[role=tab]');
      if (t) { t.parentElement.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === t)); }
      const s = e.target.closest('.schakel button');
      if (s) s.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === s));
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.laag:last-of-type')?.remove(); });
    if (!q.has('melding')) document.querySelectorAll('.meldingen').forEach(m => m.hidden = true);
    if (q.get('open')) document.querySelector(`[data-open="${q.get('open')}"]`)?.click();
    let n = 0;
    document.querySelectorAll('[data-persoon]').forEach(el => { el.innerHTML = Persoon.svg(KEES, { beeld: el.dataset.persoon, id: 'p' + (n++) + '_' }); el.querySelector('svg').setAttribute('aria-hidden', 'true'); });
    document.documentElement.classList.add('klaar');
  }
  laad();
})();
