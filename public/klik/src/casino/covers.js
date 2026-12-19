/* casino/covers.js (M4-04, ontwerp 07 v2 §3.1, advies 07-casino/06 §3.4): een eigen beeld per spel.
 *
 * Elke cover is een SVG van 320 × 200, gemaakt uit de dingen van het spel zelf (geen icoon, geen foto, geen emoji, geen
 * extern beeld). Stijl van het spel (ontwerp 03 §2.5): licht van linksboven, elk voorwerp een lichte en een donkere tint,
 * een harde slagschaduw naar rechtsonder in twee tinten (kern en rand), omtrek in de donkerste toon van de eigen kleur.
 * Geen vervaging. De naam staat niet in het beeld (die staat eronder, leesbaar en vertaalbaar).
 *
 *   OW.casino.covers.svg(id)          de SVG-tekst (320 × 200)
 *   OW.casino.covers.url(id, 'mini')  data-url voor <img>; 'mini' is een vierkante uitsnede rond het onderwerp (72 × 72)
 * Eén keer gemaakt en bewaard; hooguit 8 KB per cover (tests/speel/casino/lobby.test.js meet het).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};

  /* beeld: eigen kleuren van de covers (hex mag hier, onder dit kopje) */
  const K = {
    inkt: '#120B10', schaduw: '#000000', maan: '#F3E7C8', goud: '#E9B949', goudL: '#F6D27A', goudD: '#A97A22', goudDD: '#6E4C12',
    rood: '#C8323C', roodL: '#E25560', roodD: '#7E1621', zwart: '#1E2228', zwartL: '#3A414B', groen: '#1F8A5B', groenL: '#3BB27B',
    wit: '#F4EFE3', witD: '#CFC6B2', hout: '#7A4A2A', houtL: '#A0683F', houtD: '#4A2A17'
  };
  const r1 = n => Math.round(n * 10) / 10;

  // achtergrond: vlak met licht van linksboven (één verloop om licht te tekenen), vloer en een hoekschaduw
  function achter(id, boven, onder, vloer) {
    return `<defs><linearGradient id="${id}l" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="${boven}"/><stop offset="1" stop-color="${onder}"/></linearGradient></defs>`
      + `<rect width="320" height="200" fill="url(#${id}l)"/>`
      + (vloer ? `<path d="M0 150 Q160 132 320 150 V200 H0Z" fill="${vloer}"/>` : '')
      + `<path d="M0 0 H320 V200 H0Z M14 14 V186 H306 V14Z" fill="${K.schaduw}" fill-opacity=".14" fill-rule="evenodd"/>`;
  }
  // harde slagschaduw van een vorm: twee tinten (kern donker, rand iets lichter), naar rechtsonder
  const slag = (d, dx, dy) => `<g fill="${K.schaduw}"><path d="${d}" transform="translate(${dx + 2} ${dy + 2})" fill-opacity=".22"/><path d="${d}" transform="translate(${dx} ${dy})" fill-opacity=".34"/></g>`;
  const cirkel = (cx, cy, r) => `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
  const ronde = (x, y, b, hgt, r) => `M${x + r} ${y}h${b - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${hgt - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(b - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(hgt - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  const TXT = 'font-family="Arial Narrow,Roboto Condensed,sans-serif" font-weight="700"';

  // speelkaart: rang en kleur (h harten, r ruiten, s schoppen, k klaveren), gedraaid om het midden
  function kaart(x, y, rot, rang, kl, extra) {
    const rood = kl === 'h' || kl === 'r';
    const c = rood ? K.rood : K.zwart;
    const tekens = { h: 'M0 4 C-7-2-5-9 0-5 C5-9 7-2 0 4Z', r: 'M0-6 L5 0 L0 6 L-5 0Z', s: 'M0-6 C5-1 8 4 2 3 L3 7 H-3 L-2 3 C-8 4-5-1 0-6Z', k: 'M0-7a3 3 0 1 1 0 .1M-4-1a3 3 0 1 1 0 .1M4-1a3 3 0 1 1 0 .1M-1 1h2l1 6h-4z' };
    const vorm = ronde(-28, -40, 56, 80, 6);
    return `<g transform="translate(${x} ${y}) rotate(${rot})">${slag(vorm, 5, 6)}<path d="${vorm}" fill="${K.wit}" stroke="${K.witD}" stroke-width="1.5"/>`
      + `<path d="${ronde(-28, 26, 56, 14, 6)}" fill="${K.witD}" fill-opacity=".45"/>`
      + `<text x="-20" y="-22" ${TXT} font-size="15" fill="${c}">${rang}</text>`
      + `<path d="${tekens[kl]}" fill="${c}" transform="translate(-15 -10) scale(.8)"/>`
      + `<path d="${tekens[kl]}" fill="${c}" transform="translate(4 8) scale(2)"/>${extra || ''}</g>`;
  }
  // fiche van boven, schuin
  function fiche(x, y, kleur, licht, donker, r) {
    r = r || 16;
    const rr = r * .86, om = Math.PI * (rr + rr * .7);
    return `<ellipse cx="${x + 4}" cy="${y + 7}" rx="${r}" ry="${r * .7}" fill="${K.schaduw}" fill-opacity=".3"/>`
      + `<ellipse cx="${x}" cy="${y + 4}" rx="${r}" ry="${r * .7}" fill="${donker}"/>`
      + `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .7}" fill="${kleur}"/>`
      + `<ellipse cx="${x}" cy="${y}" rx="${r1(rr)}" ry="${r1(rr * .7)}" fill="none" stroke="${K.wit}" stroke-width="${r1(r * .26)}" stroke-dasharray="${r1(om / 12)}"/>`
      + `<ellipse cx="${x}" cy="${y}" rx="${r1(r * .55)}" ry="${r1(r * .38)}" fill="${licht}"/>`;
  }
  function stapel(x, y, n, kleur, licht, donker) {
    let s = '';
    for (let i = 0; i < n; i++) s += fiche(x, y - i * 5, kleur, licht, donker, 15);
    return s;
  }
  // munt met vierkant gat
  function munt(x, y, r) {
    return `<ellipse cx="${x + 4}" cy="${y + 5}" rx="${r}" ry="${r}" fill="${K.schaduw}" fill-opacity=".32"/>`
      + `<circle cx="${x}" cy="${y}" r="${r}" fill="${K.goudD}"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="${r - 2}" fill="${K.goud}"/>`
      + `<circle cx="${x - 1.5}" cy="${y - 1.5}" r="${r * .62}" fill="none" stroke="${K.goudD}" stroke-width="1.5"/>`
      + `<rect x="${x - 1.5 - r * .2}" y="${y - 1.5 - r * .2}" width="${r * .4}" height="${r * .4}" fill="${K.goudDD}"/>`
      + `<path d="M${x - r * .8} ${y - r * .35} A${r - 3} ${r - 3} 0 0 1 ${x - r * .1} ${y - r * .85}" stroke="${K.goudL}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }

  // ---------------------------------------------------------------- de spellen
  const TEKEN = {
    roulette() {
      const ROOD = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
      const WIEL = (C.data && C.data.v1.roulette.wiel) || [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
      const cx = 160, cy = 100, R = 66, r = 44;
      // vakken als twee ringen met een streepjespatroon: zwart, rood om en om, en de groene nul bovenaan
      const rm = (R + r) / 2, omtrek = 2 * Math.PI * rm, seg = omtrek / 37;
      let vakken = `<circle cx="${cx}" cy="${cy}" r="${rm}" fill="none" stroke="${K.zwart}" stroke-width="${R - r}"/>`
        + `<circle cx="${cx}" cy="${cy}" r="${rm}" fill="none" stroke="${K.rood}" stroke-width="${R - r}" stroke-dasharray="${r1(seg)} ${r1(seg)}" stroke-dashoffset="${r1(-seg / 2)}" transform="rotate(-90 ${cx} ${cy})"/>`
        + `<circle cx="${cx}" cy="${cy}" r="${rm}" fill="none" stroke="${K.groen}" stroke-width="${R - r}" stroke-dasharray="${r1(seg)} ${r1(omtrek)}" stroke-dashoffset="${r1(seg / 2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      for (let i = 0; i < 37; i++) {
        const a = (i + .5) / 37 * 2 * Math.PI - Math.PI / 2;
        vakken += `<path d="M${Math.round(cx + Math.cos(a) * r)} ${Math.round(cy + Math.sin(a) * r)}L${Math.round(cx + Math.cos(a) * R)} ${Math.round(cy + Math.sin(a) * R)}" stroke="${K.goudD}" stroke-width="1"/>`;
      }
      let spaken = '';
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        spaken += `<path d="M${cx} ${cy}L${r1(cx + Math.cos(a) * 26)} ${r1(cy + Math.sin(a) * 26)}" stroke="${K.goud}" stroke-width="4" stroke-linecap="round"/>`;
      }
      return achter('ro', '#6E1A26', '#2A0910', null)
        + slag(cirkel(cx, cy, 86), 8, 9)
        + `<circle cx="${cx}" cy="${cy}" r="86" fill="${K.houtD}"/><circle cx="${cx - 2}" cy="${cy - 2}" r="84" fill="${K.hout}"/>`
        + `<path d="M${cx - 74} ${cy - 40} A84 84 0 0 1 ${cx + 30} ${cy - 80}" stroke="${K.houtL}" stroke-width="6" fill="none" stroke-linecap="round"/>`
        + `<circle cx="${cx}" cy="${cy}" r="72" fill="${K.inkt}"/>` + vakken
        + `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${K.goud}" stroke-width="2"/>`
        + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${K.houtD}"/><circle cx="${cx - 2}" cy="${cy - 2}" r="${r - 3}" fill="${K.houtL}"/>`
        + `<circle cx="${cx}" cy="${cy}" r="22" fill="${K.goudD}"/>` + spaken + `<circle cx="${cx - 1}" cy="${cy - 1}" r="9" fill="${K.goudL}"/>`
        + `<circle cx="${cx + 2}" cy="${cy - 52}" r="6" fill="${K.schaduw}" fill-opacity=".4"/><circle cx="${cx}" cy="${cy - 55}" r="6" fill="${K.wit}"/><circle cx="${cx - 2}" cy="${cy - 57}" r="2" fill="#FFFFFF"/>`
        + stapel(52, 160, 4, K.rood, K.roodL, K.roodD) + stapel(270, 166, 3, K.zwartL, '#5A6470', K.zwart);
    },
    suikerbaron() {
      const pot = 'M118 70 Q112 72 112 86 V160 Q112 176 130 176 H190 Q208 176 208 160 V86 Q208 72 202 70Z';
      let ballen = '';
      const kl = [['#F2A452', '#C9762B'], ['#7FD69A', '#3E9C62'], ['#5AA8F2', '#2C6FB3'], ['#F7716A', '#B8403A'], ['#B78CF7', '#7A53C0'], ['#F6D27A', '#B88B2E']];
      const pos = [[132, 158], [156, 162], [182, 158], [144, 138], [170, 140], [192, 136], [128, 116], [156, 118], [184, 114], [140, 96], [170, 94]];
      pos.forEach((p, i) => { const k = kl[i % kl.length]; ballen += `<circle cx="${p[0]}" cy="${p[1]}" r="11" fill="${k[1]}"/><circle cx="${p[0] - 1.5}" cy="${p[1] - 1.5}" r="9.5" fill="${k[0]}"/><circle cx="${p[0] - 4}" cy="${p[1] - 4}" r="2.5" fill="#FFFFFF" fill-opacity=".8"/>`; });
      let spiraal = '';
      for (let i = 0; i < 4; i++) spiraal += `<circle cx="252" cy="74" r="${30 - i * 7}" fill="${i % 2 ? '#FBE3F0' : '#D46CAC'}"/>`;
      return achter('sb', '#8E3A78', '#3B1440', '#2A0E2E')
        + slag(pot, 7, 8) + `<path d="${pot}" fill="#F3D9EE" fill-opacity=".22" stroke="#F8E6F3" stroke-width="3"/>` + ballen
        + `<path d="M122 84 V156" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>`
        + `<rect x="110" y="56" width="100" height="18" rx="6" fill="${K.goudD}"/><rect x="108" y="53" width="100" height="16" rx="6" fill="${K.goud}"/><rect x="146" y="44" width="28" height="12" rx="5" fill="${K.goudL}"/>`
        + `<path d="M252 104 L238 190" stroke="${K.witD}" stroke-width="7" stroke-linecap="round"/><path d="M252 104 L240 186" stroke="${K.wit}" stroke-width="4" stroke-linecap="round"/>`
        + slag(cirkel(252, 74, 30), 6, 7) + spiraal + `<path d="M232 58 A26 26 0 0 1 256 46" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" stroke-opacity=".8"/>`
        + `<circle cx="62" cy="150" r="18" fill="#B8403A"/><circle cx="59" cy="147" r="16" fill="#F7716A"/><circle cx="54" cy="141" r="4" fill="#FFFFFF" fill-opacity=".8"/>`
        + `<text x="59" y="153" ${TXT} font-size="13" fill="#FFFFFF" text-anchor="middle">×5</text>`;
    },
    visdief() {
      const vis = 'M150 128 Q178 104 214 118 L236 102 L234 134 L214 124 Q182 152 150 128Z';
      return achter('vd', '#14385A', '#081A2C', '#0C2A44')
        + `<circle cx="58" cy="46" r="22" fill="${K.maan}"/><circle cx="66" cy="40" r="20" fill="#14385A" fill-opacity=".25"/>`
        + `<path d="M0 118 Q40 110 80 118 T160 118 T240 118 T320 118 V200 H0Z" fill="#0F3354"/><path d="M0 132 Q40 124 80 132 T160 132 T240 132 T320 132" stroke="#5A8FB8" stroke-width="2" fill="none" stroke-opacity=".6"/>`
        + `<path d="M40 190 Q90 70 196 34" stroke="${K.houtD}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M40 188 Q90 70 194 34" stroke="${K.houtL}" stroke-width="4" fill="none" stroke-linecap="round"/>`
        + `<path d="M194 34 L196 98" stroke="${K.maan}" stroke-width="1.5"/>`
        + slag(vis, 6, 7) + `<path d="${vis}" fill="#2C7FB0"/><path d="M150 128 Q178 104 214 118 Q182 124 150 128Z" fill="#5AA8F2"/>`
        + `<circle cx="166" cy="122" r="3.5" fill="${K.inkt}"/><path d="M196 98 Q192 110 168 118" stroke="${K.maan}" stroke-width="1.5" fill="none"/>`
        + `<g transform="rotate(-10 120 150)"><rect x="98" y="140" width="44" height="22" rx="4" fill="${K.goudD}"/><rect x="96" y="138" width="44" height="22" rx="4" fill="${K.goud}"/>`
        + `<text x="118" y="154" ${TXT} font-size="12" fill="${K.goudDD}" text-anchor="middle">×50</text></g>`
        + `<g transform="translate(266 150)"><circle r="20" fill="#B8403A"/><circle r="20" fill="none" stroke="${K.wit}" stroke-width="7" stroke-dasharray="15.7 15.7"/><circle r="9" fill="#0F3354"/></g>`;
    },
    draak() {
      const gong = cirkel(160, 104, 50);
      return achter('dr', '#8A1C1C', '#3A0808', '#2A0606')
        + `<rect x="92" y="36" width="12" height="150" fill="${K.houtD}"/><rect x="216" y="36" width="12" height="150" fill="${K.houtD}"/><rect x="80" y="30" width="160" height="14" rx="4" fill="${K.hout}"/>`
        + `<path d="M120 44 L140 60 M200 44 L180 60" stroke="${K.goudD}" stroke-width="2"/>`
        + slag(gong, 7, 8) + `<circle cx="160" cy="104" r="50" fill="${K.goudD}"/><circle cx="157" cy="101" r="47" fill="${K.goud}"/>`
        + `<circle cx="157" cy="101" r="30" fill="none" stroke="${K.goudD}" stroke-width="3"/>`
        + `<path d="M140 112 Q146 84 164 90 Q180 96 170 110 Q162 120 152 108 Q148 100 158 98" stroke="${K.roodD}" stroke-width="5" fill="none" stroke-linecap="round"/>`
        + `<path d="M120 84 A44 44 0 0 1 150 58" stroke="${K.goudL}" stroke-width="4" fill="none" stroke-linecap="round"/>`
        + munt(52, 150, 17) + munt(84, 168, 14) + munt(262, 156, 18) + munt(286, 124, 12)
        + `<g transform="translate(40 60)"><rect x="-12" y="0" width="24" height="34" rx="11" fill="${K.roodD}"/><rect x="-13" y="-2" width="24" height="34" rx="11" fill="${K.rood}"/><rect x="-6" y="-8" width="10" height="6" fill="${K.goud}"/><path d="M-1 32 V44" stroke="${K.goud}" stroke-width="2"/></g>`;
    },
    hoogvlieger() {
      let sterren = '';
      [[30, 30], [80, 20], [120, 46], [250, 24], [290, 50], [200, 16]].forEach(p => { sterren += `<circle cx="${p[0]}" cy="${p[1]}" r="1.5" fill="${K.maan}"/>`; });
      const vlieg = 'M0 0 L40 -6 Q52 -6 54 0 Q52 6 40 6 L0 4Z M14 0 L30 -22 L38 -22 L30 1Z M4 2 L-6 -10 L0 -10 L10 1Z';
      return achter('hv', '#1F2E52', '#3E3358', null) + sterren
        + `<path d="M0 200 V156 H22 V138 H38 V150 H52 V126 H64 V150 H86 V142 H110 V160 H140 V132 H150 V120 H160 V132 H170 V160 H200 V146 H224 V156 H250 V134 H262 V156 H290 V144 H320 V200Z" fill="#0E1528"/>`
        + `<path d="M0 186 H320 V200 H0Z" fill="#0A0F1E"/><path d="M40 174 H70 M230 178 H270" stroke="${K.goud}" stroke-opacity=".5" stroke-width="2"/>`
        + `<path d="M30 168 Q120 150 196 84" stroke="${K.maan}" stroke-opacity=".35" stroke-width="3" fill="none" stroke-dasharray="2 8" stroke-linecap="round"/>`
        + `<g transform="translate(192 82) rotate(-32)">${slag(vlieg, 5, 6)}<path d="${vlieg}" fill="#D3E0E8"/><path d="M0 2 L40 3 Q50 3 54 0 Q52 6 40 6 L0 4Z" fill="#8FA3B3"/><path d="M14 0 L30 -22 L38 -22 L30 1Z" fill="${K.rood}"/><circle cx="44" cy="-1" r="2.5" fill="#5AA8F2"/></g>`
        + `<g transform="translate(232 128)"><rect x="-38" y="-16" width="80" height="32" rx="8" fill="${K.goudDD}"/><rect x="-40" y="-18" width="80" height="32" rx="8" fill="${K.goud}"/><text x="0" y="5" ${TXT} font-size="18" fill="${K.goudDD}" text-anchor="middle">2,41×</text></g>`;
    },
    mijnenveld() {
      let vakjes = '';
      const open = { '1-2': 'g', '2-3': 'g', '3-1': 'b' };
      for (let r = 0; r < 5; r++) for (let k = 0; k < 5; k++) {
        const x = 70 + k * 36 + r * 8, y = 22 + r * 32;
        const s = open[r + '-' + k];
        vakjes += `<path d="M${x + 4} ${y + 4} h30 l2 26 h-30Z" fill="${K.schaduw}" fill-opacity=".3"/>`;
        if (s) vakjes += `<path d="M${x} ${y} h30 l2 26 h-30Z" fill="#0C3A24"/>`;
        else vakjes += `<path d="M${x} ${y} h30 l2 26 h-30Z" fill="#2E9E64"/><path d="M${x} ${y} h30 l.5 6 h-30Z" fill="#5CC98E"/>`;
        if (s === 'g') vakjes += `<path d="M${x + 16} ${y + 5} l9 8 -9 9 -9 -9Z" fill="#7FD69A"/><path d="M${x + 16} ${y + 5} l9 8 h-18Z" fill="#C9F5DA"/>`;
        if (s === 'b') vakjes += `<circle cx="${x + 16}" cy="${y + 14}" r="8" fill="${K.zwart}"/><circle cx="${x + 13}" cy="${y + 11}" r="2" fill="${K.zwartL}"/><path d="M${x + 21} ${y + 8} l4 -4" stroke="${K.goud}" stroke-width="2"/>`;
      }
      return achter('mv', '#1E5A3C', '#0B2618', null) + vakjes;
    },
    kraslot() {
      const lot = ronde(70, 34, 180, 132, 10);
      let vak = '';
      const vakken = [['€ 50', 1], ['€ 50', 1], ['', 0], ['€ 5', 1], ['', 0], ['', 0], ['€ 50', 1], ['', 0], ['', 0]];
      vakken.forEach((v, i) => {
        const x = 86 + (i % 3) * 52, y = 50 + Math.floor(i / 3) * 36;
        vak += v[1] ? `<rect x="${x}" y="${y}" width="46" height="30" rx="5" fill="#EFE6FF"/><text x="${x + 23}" y="${y + 20}" ${TXT} font-size="12" fill="#5B2E9A" text-anchor="middle">${v[0]}</text>`
          : `<rect x="${x}" y="${y}" width="46" height="30" rx="5" fill="#A9A2B8"/><rect x="${x}" y="${y}" width="46" height="8" rx="4" fill="#C9C3D6"/>`;
      });
      return achter('kl', '#5B2E9A', '#22103E', null)
        + `<g transform="rotate(-6 160 100)">${slag(lot, 7, 8)}<path d="${lot}" fill="#7A45C9"/><path d="${ronde(74, 38, 172, 124, 8)}" fill="#9B6BE0"/>${vak}</g>`
        + `<g transform="translate(262 150) rotate(20)">${munt(0, 0, 20)}</g>`
        + `<path d="M222 120 q6 -4 12 0 q6 4 12 0" stroke="#C9C3D6" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    },
    blackjack() {
      return achter('bj', '#1F6B48', '#0A2C1C', null)
        + `<path d="M20 200 Q160 120 300 200" stroke="${K.goud}" stroke-opacity=".35" stroke-width="2" fill="none"/>`
        + kaart(132, 96, -12, 'A', 's') + kaart(184, 92, 10, 'B', 'h')
        + stapel(60, 150, 5, K.rood, K.roodL, K.roodD) + stapel(264, 150, 3, '#2C6FB3', '#5AA8F2', '#174578') + stapel(290, 170, 2, K.zwartL, '#5A6470', K.zwart);
    },
    holdem() {
      return achter('he', '#16585E', '#082427', null)
        + kaart(80, 96, -4, '10', 'r') + kaart(130, 92, 0, 'B', 'r') + kaart(180, 92, 0, 'V', 'r') + kaart(230, 96, 4, 'H', 'r')
        + stapel(282, 168, 3, K.goud, K.goudL, K.goudD) + stapel(36, 170, 4, K.zwartL, '#5A6470', K.zwart);
    },
    videopoker() {
      const vast = `<g><rect x="-22" y="44" width="44" height="18" rx="5" fill="${K.goud}"/><text x="0" y="57" ${TXT} font-size="11" fill="${K.goudDD}" text-anchor="middle">Vast</text></g>`;
      return achter('vp', '#18535E', '#06222A', null)
        + `<rect x="18" y="20" width="284" height="140" rx="14" fill="#0A1C22"/><rect x="18" y="20" width="284" height="6" rx="3" fill="#2B6E7C"/>`
        + kaart(58, 84, 0, 'H', 'k', vast) + kaart(118, 84, 0, 'H', 'h', vast) + kaart(178, 84, 0, '7', 's') + kaart(238, 84, 0, '3', 'r') + kaart(290, 84, 0, '9', 'k');
    },
    baccarat() {
      const vak = (x, t) => `<rect x="${x}" y="40" width="110" height="80" rx="12" fill="none" stroke="${K.goud}" stroke-width="2.5"/><text x="${x + 55}" y="138" ${TXT} font-size="14" fill="${K.goud}" text-anchor="middle">${t}</text>`;
      return achter('bc', '#2A2418', '#0C0A08', null) + vak(36, 'Speler') + vak(174, 'Bank')
        + kaart(78, 80, -6, '8', 'h') + kaart(106, 82, 6, 'A', 's') + kaart(218, 80, -4, '5', 'k') + kaart(244, 82, 8, '2', 'r')
        + stapel(160, 176, 3, K.goud, K.goudL, K.goudD);
    },
    rad() {
      const cx = 160, cy = 108, R = 76;
      let vakken = '';
      const kl = ['#E9B949', '#C8323C', '#2C6FB3', '#1F8A5B', '#B78CF7'];
      for (let i = 0; i < 20; i++) {
        const a0 = i / 20 * 2 * Math.PI - Math.PI / 2, a1 = (i + 1) / 20 * 2 * Math.PI - Math.PI / 2;
        vakken += `<path d="M${cx} ${cy}L${r1(cx + Math.cos(a0) * R)} ${r1(cy + Math.sin(a0) * R)}A${R} ${R} 0 0 1 ${r1(cx + Math.cos(a1) * R)} ${r1(cy + Math.sin(a1) * R)}Z" fill="${i === 11 ? K.goudL : kl[i % 5]}" stroke="${K.goudDD}" stroke-width="1"/>`;
      }
      return achter('rd', '#6E5214', '#2A1E06', null)
        + slag(cirkel(cx, cy, 84), 8, 9) + `<circle cx="${cx}" cy="${cy}" r="84" fill="${K.goudD}"/><circle cx="${cx - 2}" cy="${cy - 2}" r="82" fill="${K.goud}"/>` + vakken
        + `<circle cx="${cx}" cy="${cy}" r="14" fill="${K.goudDD}"/><circle cx="${cx - 1}" cy="${cy - 1}" r="11" fill="${K.goudL}"/>`
        + `<path d="M${cx - 11} 14 H${cx + 11} L${cx} 38Z" fill="${K.roodD}"/><path d="M${cx - 12} 12 H${cx + 10} L${cx - 1} 35Z" fill="${K.rood}"/>`;
    }
  };

  // sfeerbeeld boven de lobby: de speelzaal van Casino Royaal bij avond (1600 × 400, onderwerp rechts van het midden)
  function sfeer() {
    let ramen = '', lampen = '', bogen = '';
    for (let i = 0; i < 7; i++) {
      const x = 40 + i * 230;
      bogen += `<path d="M${x} 400 V150 Q${x + 95} 40 ${x + 190} 150 V400Z" fill="#2A1219"/><path d="M${x + 20} 400 V160 Q${x + 95} 70 ${x + 170} 160 V400Z" fill="#3B1A22"/>`;
      ramen += `<path d="M${x + 50} 330 V175 Q${x + 95} 112 ${x + 140} 175 V330Z" fill="#5B2A22"/><path d="M${x + 58} 322 V180 Q${x + 95} 126 ${x + 132} 180 V322Z" fill="#F2A452" fill-opacity=".22"/>`
        + `<path d="M${x + 95} 130 V322 M${x + 58} 240 H${x + 132}" stroke="#2A1219" stroke-width="5"/>`;
    }
    const kroon = (x, s) => {
      let armen = '';
      for (let i = -3; i <= 3; i++) armen += `<path d="M${x} ${46 * s} Q${x + i * 20 * s} ${60 * s} ${x + i * 26 * s} ${46 * s}" stroke="${K.goudD}" stroke-width="${3 * s}" fill="none"/><circle cx="${x + i * 26 * s}" cy="${42 * s}" r="${5 * s}" fill="${K.goudL}"/><circle cx="${x + i * 26 * s}" cy="${42 * s}" r="${14 * s}" fill="${K.goudL}" fill-opacity=".14"/>`;
      return `<path d="M${x} 0 V${40 * s}" stroke="${K.goudD}" stroke-width="${2 * s}"/>${armen}<path d="M${x - 10 * s} ${50 * s} H${x + 10 * s} L${x} ${70 * s}Z" fill="${K.goud}"/>`;
    };
    lampen = kroon(330, 1.4) + kroon(1010, 1.8) + kroon(1450, 1.2);
    // tafel met vilt en een wiel, in perspectief
    const tafel = `<path d="M560 400 L700 262 H1360 L1520 400Z" fill="${K.houtD}"/><path d="M590 400 L716 272 H1344 L1488 400Z" fill="#0E3B2A"/>`
      + `<path d="M620 400 L730 286 H1330 L1456 400Z" fill="#17573E"/><path d="M736 292 H1324" stroke="${K.goud}" stroke-opacity=".5" stroke-width="2"/>`
      + `<ellipse cx="900" cy="338" rx="104" ry="42" fill="${K.schaduw}" fill-opacity=".35" transform="translate(10 8)"/><ellipse cx="900" cy="338" rx="104" ry="42" fill="${K.houtL}"/>`
      + `<ellipse cx="900" cy="334" rx="88" ry="34" fill="${K.inkt}"/><ellipse cx="900" cy="334" rx="74" ry="28" fill="${K.rood}" stroke="${K.zwart}" stroke-width="10" stroke-dasharray="9 9"/>`
      + `<ellipse cx="900" cy="332" rx="42" ry="16" fill="${K.houtL}"/><ellipse cx="900" cy="330" rx="12" ry="5" fill="${K.goud}"/>`
      + fiche(1120, 330, K.rood, K.roodL, K.roodD, 16) + fiche(1150, 318, K.rood, K.roodL, K.roodD, 16) + fiche(1200, 344, '#2C6FB3', '#5AA8F2', '#174578', 16) + fiche(1236, 330, K.zwartL, '#5A6470', K.zwart, 16);
    return `<defs><linearGradient id="sfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A0A10"/><stop offset="1" stop-color="#3A1820"/></linearGradient>`
      + `<radialGradient id="sfg" cx=".62" cy=".55" r=".6"><stop offset="0" stop-color="#F2A452" stop-opacity=".28"/><stop offset="1" stop-color="#F2A452" stop-opacity="0"/></radialGradient></defs>`
      + `<rect width="1600" height="400" fill="url(#sfl)"/>` + bogen + ramen + `<rect width="1600" height="400" fill="url(#sfg)"/>` + lampen
      + `<path d="M0 360 H1600 V400 H0Z" fill="#12070B"/>` + tafel
      + `<rect width="1600" height="400" fill="#0A0306" fill-opacity=".18"/>`;
  }

  // vierkante uitsnede rond het onderwerp voor de strook Jouw spellen
  const MINI = { roulette: '78 18 164 164', suikerbaron: '96 34 152 152', visdief: '120 40 140 140', draak: '96 40 128 128', hoogvlieger: '140 40 120 120',
    mijnenveld: '76 20 170 170', kraslot: '80 30 150 150', blackjack: '90 40 140 140', holdem: '60 30 180 180', videopoker: '30 20 200 200',
    baccarat: '40 20 180 180', rad: '76 24 168 168' };

  const svgs = new Map(), urls = new Map();
  function svg(id, mini) {
    const sleutel = id + (mini ? ':m' : '');
    if (svgs.has(sleutel)) return svgs.get(sleutel);
    if (id === 'sfeer') { const x = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 400" width="1600" height="400" preserveAspectRatio="xMidYMid slice">${sfeer()}</svg>`; svgs.set(sleutel, x); return x; }
    const teken = TEKEN[id] || TEKEN.roulette;
    const vb = mini ? MINI[id] || '80 20 160 160' : '0 0 320 200';
    const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${mini ? 72 : 320}" height="${mini ? 72 : 200}"${mini ? ' preserveAspectRatio="xMidYMid slice"' : ''}>${teken()}</svg>`;
    svgs.set(sleutel, s);
    return s;
  }
  function url(id, soort) {
    const sleutel = id + ':' + (soort || '');
    if (!urls.has(sleutel)) urls.set(sleutel, 'data:image/svg+xml,' + encodeURIComponent(svg(id, soort === 'mini')));
    return urls.get(sleutel);
  }
  C.covers = { svg: id => svg(id, false), url, ids: Object.keys(TEKEN) };
})(globalThis);
