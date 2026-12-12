'use strict';
// Vindbaarheid van de site (BOUWPLAN M5-09, ontwerp 08 §6; FEITEN §11.5). Alles van de eigen server: geen verzoek naar een
// andere host, geen volgscript, geen cookie.
//
//   maak({ siteUrl, productie, h, TABS })  → { kop(p, meta), ogType(p) }
//       kop: de tags in <head> die het sjabloon niet zelf heeft: og:image (met maat, soort en alt), Twitter-kaart, hreflang nl
//       en de JSON-LD van de pagina (WebSite en VideoGame op /, BreadcrumbList op elke andere pagina, FAQPage op /hulp).
//   routes(app, ctx, { klaar, ALLE, siteUrl, productie })
//       GET /robots.txt, GET /sitemap.xml, GET /site/beeld/og/<naam>.jpg (deelbeelden van M5-04, met ?v=<hash> een jaar),
//       410 voor geschrapte adressen (WEG) en een 404 in de stijl van de site voor elke pagina die er niet is.
//   WEG, FAQ_AAN, ogBeeld(p), kruimels(p)  voor de tests
//
// Wat waar staat
//   - titel, beschrijving, canonical en robots: sjabloon en server/routes/site.js (uit de tekstbestanden; 08 §6.1).
//   - canonical en og:url zijn absoluut zodra OW_SITE_URL gezet is (productie); lokaal relatief.
//   - Buiten productie: noindex op elke pagina en `Disallow: /` in robots.txt (08 §6.4).
//
// Afwijking van het ontwerp: 08 §6.3 zegt geen FAQPage; de groepseigenaar vroeg hem voor de hulpvragen. Hij staat achter
// FAQ_AAN, zodat hij met één regel weg kan (zie docs/revamp/bouw/overleg/site.md, 12 december).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { asset, escH } = require('./sjabloon');
const T = require('../../gedeeld/site/teksten');
const LID = require('../../gedeeld/regels/lid');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const OG_MAP = path.join(PUBLIC, 'site', 'beeld', 'og');
const FAQ_AAN = true;

// Oude adressen zonder nieuwe plek (08 §1, 17-foutpaginas: 410). Wat wel een nieuwe plek heeft, staat als 301 in OUD
// (server/routes/site.js). De drie casinospellen van de oude site die niet terugkomen:
const WEG = new Set(['/casino/dubbel-of-niks', '/casino/kluiskraker', '/casino/three-card-poker']);

// Nooit in een zoekmachine (08 §6.4 en de opdracht van M5-09): het spel, het verhaal, de stad, account, beheer en api.
const NIET_ZOEKEN = ['/game', '/stad', '/stad2', '/verhaal$', '/verhaal/', '/beheer', '/api/', '/account', '/herroepen',
  '/e-mail-bevestigen'];

// JSON in <script type="application/ld+json">: niets dat het blok kan sluiten
const json = x => JSON.stringify(x).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

// het deelbeeld van een pagina (public/site/beeld/og/, M5-04): de tab, anders het algemene
function ogNaam(p) {
  const tab = p.tab || null;
  if (tab && fs.existsSync(path.join(OG_MAP, `og-${tab}.jpg`))) return `og-${tab}.jpg`;
  return 'og-algemeen.jpg';
}

function maak({ siteUrl, productie, h, TABS }) {
  const basis = siteUrl || '';
  const abs = pad => basis + pad;
  const kader = T.pagina('kader');
  const tabNaam = naam => kader.tabbalk.tabs[TABS.findIndex(t => t.naam === naam)];
  const start = T.pagina('start');

  // kruimelpad: Onderwereld › tab › onderpagina (08 §6.3); [naam, pad]
  function kruimels(p, titel) {
    const k = [[kader.kruimelpad.begin, '/']];
    if (p.pad === '/') return k;
    const tab = p.tab && TABS.find(t => t.naam === p.tab);
    if (tab) k.push([tabNaam(tab.naam), tab.pad]);
    if (!tab || tab.pad !== p.pad) k.push([p.kruimelNaam || titel.replace(/ · Onderwereld$/, '').split(':')[0], p.pad]);
    return k;
  }

  // VideoGame op / (08 §6.3): drie Offer met de prijzen uit LID, per maand, btw erin. Nooit een beoordeling of sterren.
  function videoGame(beschrijving) {
    const prijs = c => (c / 100).toFixed(2);
    const aanbod = LID.tiers.map(t => ({
      '@type': 'Offer', name: LID.naam[t], price: prijs(t === 'gratis' ? 0 : LID.prijs[t].maand), priceCurrency: 'EUR',
      url: abs('/lidmaatschap'),
      ...(t === 'gratis' ? {} : { priceSpecification: { '@type': 'UnitPriceSpecification', price: prijs(LID.prijs[t].maand),
        priceCurrency: 'EUR', billingDuration: 'P1M', valueAddedTaxIncluded: true } })
    }));
    return { '@context': 'https://schema.org', '@type': 'VideoGame', name: 'Onderwereld', url: abs('/'), description: beschrijving,
      inLanguage: 'nl', genre: 'Misdaad', gamePlatform: 'Webbrowser', applicationCategory: 'Game',
      contentRating: h.tekst('{leeftijd_min}+'), audience: { '@type': 'PeopleAudience', suggestedMinAge: Number(h.f.leeftijd_min) },
      offers: aanbod };
  }

  // FAQPage op /hulp: elke vraag uit hulp-data.js met het antwoord als platte tekst (open punten weggelaten)
  function faq() {
    const vragen = h.hulp.VRAGEN.map(v => {   // dezelfde stand als de pagina (zonder betalen geen vragen over betalen)
      const vraag = h.tekst(v.vraag), antwoord = h.tekst(v.antwoord);
      return vraag && antwoord ? { '@type': 'Question', name: vraag, acceptedAnswer: { '@type': 'Answer', text: antwoord } } : null;
    }).filter(Boolean);
    return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: vragen };
  }

  function kop(p, { titel, beschrijving, alt }) {
    const og = ogNaam(p);
    const beeld = abs(asset('/site/beeld/og/' + og, PUBLIC));
    const altTekst = alt || titel;
    const regels = [
      `<meta property="og:image" content="${escH(beeld)}">`,
      '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
      '<meta property="og:image:type" content="image/jpeg">',
      `<meta name="twitter:title" content="${escH(titel)}">`, `<meta name="twitter:description" content="${escH(beschrijving)}">`,
      `<meta name="twitter:image" content="${escH(beeld)}">`, `<meta name="twitter:image:alt" content="${escH(altTekst)}">`,
      `<link rel="alternate" hreflang="nl" href="${escH(abs(p.pad))}">`,
      `<link rel="alternate" hreflang="x-default" href="${escH(abs(p.pad))}">`
    ];
    const ld = [];
    if (p.pad === '/') {
      ld.push({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Onderwereld', alternateName: 'Onderwereld maffiaspel',
        url: abs('/'), inLanguage: 'nl' });
      ld.push(videoGame(beschrijving));
    } else if (!p.geenKruimel) {
      ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: kruimels(p, titel).map(([naam, pad], i) => ({ '@type': 'ListItem', position: i + 1, name: naam, item: abs(pad) })) });
    }
    if (FAQ_AAN && p.pad === '/hulp') ld.push(faq());
    for (const x of ld) regels.push(`<script type="application/ld+json">${json(x)}</script>`);
    return regels.join('\n');
  }

  const ogType = p => (p.slug ? 'article' : 'website');
  return { kop, ogType, kruimels, startTitel: start.zoek.titel };
}

// ---------------------------------------------------------------- 404 en 410 (08-teksten/17)

// knoppen zonder adres in 17-foutpaginas: waar ze heen gaan
const FOUT_NAAR = { 'Naar de startpagina': '/', 'Zo werkt het spel': '/spel', 'Hulp': '/hulp' };

function foutMain(h, code) {
  const f = T.pagina('fouten');
  const [kopBlok, lijf] = (code === 410 ? f.pagina_410_weg : f.pagina_404_niet_gevonden).blokken;
  const knoppen = [...String(lijf.knop || lijf.links).matchAll(/\[([^\]]+)\](?:\(([^)]+)\))?/g)]
    .map((m, i) => h.knop(m[2] || FOUT_NAAR[m[1]] || '/', m[1], i === 0 ? 'messing' : ''));
  const titel = h.tekst(kopBlok.titel);
  const main = h.banner({ kop: lijf.kop.replace(/\*\*/g, ''), tekst: lijf.tekst, knoppen });
  return { pad: code === 410 ? '/weg' : '/niet-gevonden', titel, beschrijving: h.tekst(lijf.tekst), main };
}

// ---------------------------------------------------------------- routes

function routes(app, ctx, { klaar, ALLE, siteUrl, productie }) {
  const basis = siteUrl || '';

  // robots.txt (08 §6.4): buiten productie alles dicht
  app.get('/robots.txt', (req, res) => {
    const regels = ['User-agent: *'];
    if (!productie) regels.push('Disallow: /');
    else {
      for (const d of NIET_ZOEKEN) regels.push('Disallow: ' + d);
      regels.push('Allow: /', '', `Sitemap: ${basis}/sitemap.xml`);
    }
    res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }).send(regels.join('\n') + '\n');
  });

  // sitemap.xml uit dezelfde routetabel: alleen indexeerbare pagina’s met 200, zonder changefreq en priority (08 §6.4)
  let sitemap = null;
  app.get('/sitemap.xml', (req, res) => {
    if (!sitemap) {
      const adres = pad => (basis || `${req.protocol}://${req.get('host')}`) + pad;
      const urls = ALLE.filter(p => p.index).map(p => `<url><loc>${escH(adres(p.pad))}</loc></url>`);
      sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
      if (!basis) { const s = sitemap; sitemap = null; return stuurXml(res, s); }
    }
    stuurXml(res, sitemap);
  });
  const stuurXml = (res, s) => res.set({ 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600',
    'X-Robots-Tag': 'noindex' }).send(s);

  // deelbeelden: public/site/beeld/og/*.jpg uit het geheugen, met ?v=<hash> een jaar immutable
  const og = new Map();
  for (const f of fs.existsSync(OG_MAP) ? fs.readdirSync(OG_MAP) : []) {
    if (!/^[a-z0-9-]+\.jpg$/.test(f)) continue;
    const ruw = fs.readFileSync(path.join(OG_MAP, f));
    og.set(f, { ruw, hash: crypto.createHash('sha1').update(ruw).digest('hex').slice(0, 10) });
  }
  app.get(/^\/site\/beeld\/og\/([a-z0-9-]+\.jpg)$/, (req, res, next) => {
    const b = og.get(req.params[0]);
    if (!b) return next();
    const tag = `"${b.hash}"`;
    res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': req.query.v === b.hash ? 'public, max-age=31536000, immutable' : 'public, max-age=86400',
      'ETag': tag, 'X-Content-Type-Options': 'nosniff' });
    if ((req.get('if-none-match') || '').split(',').map(x => x.trim()).includes(tag)) return res.status(304).end();
    res.set('Content-Length', String(b.ruw.length)).status(200).end(req.method === 'HEAD' ? undefined : b.ruw);
  });

  // foutpagina’s in de stijl van de site (08-teksten/17), één keer gemaakt
  const fouten = {};
  function foutPagina(code) {
    if (fouten[code]) return fouten[code];
    const site = klaar();
    if (!site || !site.losPagina) return null;
    const p = foutMain(site.h, code);
    let html = site.losPagina({ pad: p.pad, titel: p.titel, beschrijving: p.beschrijving, main: p.main, tab: 'voet', robots: 'noindex', css: false });
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, '');   // een foutpagina heeft geen kruimelpad
    html = html.replace('<!--banner-beeld-->', site.h.bannerBeeld({ naam: 'fout', tab: null, kleur: 'voet' }));
    fouten[code] = html;
    return html;
  }
  function stuurFout(req, res, code) {
    const html = foutPagina(code);
    if (!html) return false;
    const site = klaar();
    res.status(code).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Language': 'nl',
      'Content-Security-Policy': site.csp, 'X-Robots-Tag': 'noindex' });
    res.end(req.method === 'HEAD' ? undefined : html);
    return true;
  }

  for (const pad of WEG) app.get(pad, (req, res, next) => { if (!stuurFout(req, res, 410)) next(); });

  // 404: het vangnet van server/mw/fouten.js geeft een kale pagina; voor wie een pagina vraagt (GET, geen /api/, accepteert
  // html) komt hier de pagina in de stijl van de site voor in de plaats. Andere routes en API-fouten blijven zoals ze zijn.
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/') || !req.accepts('html')) return next();
    const send = res.send;
    res.send = function (body) {
      res.send = send;
      if (res.statusCode === 404 && typeof body === 'string' && /^<!doctype html>/i.test(body) && !/data-tab=/.test(body) && stuurFout(req, res, 404)) return res;
      return send.call(this, body);
    };
    next();
  });
}

module.exports = { maak, routes, WEG, FAQ_AAN, NIET_ZOEKEN, ogNaam };
