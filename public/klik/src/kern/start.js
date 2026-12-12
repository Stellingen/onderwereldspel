/* kern/start.js (M1-02, ontwerp 02 §2.4 stap 5, §3.8 en §3.9): het laatste bestand van de bundel `klik`.
 *
 * Leest de opstartgegevens uit <script type="application/json" id="opstart"> (geen extra verzoek), zet de klok gelijk,
 * neemt T over, migreert de stand naar S, opent de pagina van het pad, haalt het geraamte weg en start de klok.
 * Daarnaast: de balk bij een ander apparaat of tabblad ("Hier verder spelen" = POST /api/spel/claim en herladen) en de balk
 * zonder verbinding. Een fout tijdens het opstarten toont "Het spel kon niet starten." met "Opnieuw proberen".
 * Nieuwe code wist localStorage.ow_token nooit (BOUWPLAN §3.2 punt 8).
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const ANDER = 'Je speelt op een ander apparaat verder.';
  const OFFLINE = 'Geen verbinding. Je kunt rondkijken; spelen kan weer zodra je online bent.';

  // De balk bovenaan heeft één tekst tegelijk. "Ander apparaat" blijft staan tot je hier verder speelt: een korte storing
  // in de verbinding legt er tijdelijk de balk "Geen verbinding" overheen en zet hem daarna terug.
  let anderAan = false;
  const anderBalk = () => OW.balk(ANDER, { tekst: 'Hier verder spelen', actie: 'claim' });
  OW.anderApparaat = function () {
    if (OW.bewaar && OW.bewaar.stop) OW.bewaar.stop();
    anderAan = true;
    if (!offlineAan) anderBalk();
  };
  OW.actie('claim', async () => {
    await OW.api.post('/api/spel/claim', undefined, { opdracht: false });
    location.reload();
  });

  let offlineAan = false;
  OW.offline = function (aan) {
    if (aan === offlineAan) return;
    offlineAan = aan;
    if (aan) OW.balk(OFFLINE);
    else if (anderAan) anderBalk();
    else OW.balk(null);
  };
  w.addEventListener('offline', () => OW.offline(true));
  w.addEventListener('online', () => OW.offline(false));

  // Een bundel die niet meer bestaat (404 na een uitrol, of in ontwikkeling na opnieuw bundelen): een pagina die later een
  // stuk laadt (minigames, casino) vraagt dan een naam die de server niet meer kent. Nooit stil blijven hangen: de balk
  // zegt dat er een nieuwe versie is, met een knop om te herladen (de stand gaat bij het verlaten mee naar de server).
  const NIEUW = 'Er is een nieuwe versie van het spel. Herlaad de pagina om verder te spelen.';
  OW.bundelWeg = function (url) {
    if (OW.bundelWeg.gemeld) return;
    OW.bundelWeg.gemeld = String(url || '');
    if (!offlineAan) OW.balk(NIEUW, { tekst: 'Herladen', actie: 'herlaad' });
  };
  OW.actie('herlaad', () => { location.reload(); });
  w.addEventListener('error', e => {
    const el = e.target;
    if (!el || el === w || !el.tagName) return;
    const url = el.tagName === 'SCRIPT' ? el.src : el.tagName === 'LINK' ? el.href : '';
    if (!/\/b\/[a-z0-9-]+\.[0-9a-f]{10}\.(js|css)(\?|$)/.test(url)) return;
    // alleen als de server de bundel echt niet kent (niet bij een korte storing in de verbinding)
    fetch(url, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' })
      .then(r => { if (r.status === 404) OW.bundelWeg(url); }, () => {});
  }, true);

  // Terug op het tabblad na een tijd weg (of terug uit de bfcache): de stand van de server ophalen, zodat geld, energie en
  // de doelstrook kloppen met wat er intussen elders gebeurde. S neemt de server alleen over als hier niets onopgeslagen is.
  const WEG_MS = 30000;
  let wegSinds = 0;
  function bijwerken() {
    if (!OW.gestart || !OW.api) return;
    OW.api.get('/api/spel/opstart', { opnieuw: false }).then(d => {
      if (!d || typeof d !== 'object') return;
      if (d.bundels && OW.opstart) OW.opstart.bundels = d.bundels;
      if (OW.bewaar && OW.bewaar.vanServer && d.stand && Number.isInteger(d.rev)) OW.bewaar.vanServer(d.rev, d.stand);
      if (OW.na) OW.na(false);
    }, () => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wegSinds = w.performance.now(); return; }
    if (wegSinds && w.performance.now() - wegSinds >= WEG_MS) bijwerken();
    wegSinds = 0;
  });
  w.addEventListener('pageshow', e => { if (e.persisted) bijwerken(); });
  OW.bijwerken = bijwerken;

  function tabbladen() {
    if (typeof w.BroadcastChannel !== 'function') return;
    const id = OW.ulid();
    const kanaal = new w.BroadcastChannel('ow');
    kanaal.onmessage = e => { if (e.data && e.data.soort === 'open' && e.data.id !== id) OW.anderApparaat(); };
    kanaal.postMessage({ soort: 'open', id });
  }

  function start() {
    const el = document.getElementById('opstart');
    const d = JSON.parse(el ? el.textContent : 'null');
    if (!d || typeof d !== 'object') throw new Error('opstartgegevens ontbreken');
    OW.opstart = d;
    OW.klok.zet(d.nu, null);                     // rondreis onbekend; het eerste API-antwoord meet beter
    OW.tegoed.neem(d);
    OW.staat.laad(d.stand);
    // wat de server al heeft: zonder stand telt de lege stand als bekend (niets op te slaan tot er iets verandert)
    const bekend = d.stand ? JSON.stringify(d.stand) : JSON.stringify(w.S);
    OW.bewaar.init({ rev: d.rev, apparaat: d.apparaat, bekend });
    document.documentElement.classList.toggle('zuinig', !!w.S.inst.zuinig);

    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const vanHash = OW.router.vanHash();
    const doel = vanHash || location.pathname;
    // hoort er bij dit pad een bundel die nog niet in kern.js zit (Geld, Jij, ...): eerst die, het geraamte blijft staan
    const wacht = OW.laad && OW.laad.voor ? OW.laad.voor(doel) : null;
    if (wacht) wacht.then(() => { try { verder(doel, vanHash); } catch (e) { OW.fout(e, 'start'); OW.toonOpstartfout(); } });
    else verder(doel, vanHash);
  }

  function verder(doel, vanHash) {
    const uit = OW.router.open(doel, { stil: !!vanHash });
    if (uit.pad !== location.pathname || location.hash) history.replaceState({ pad: uit.pad }, '', uit.pad);

    OW.gestart = true;
    OW.gestartMs = w.performance.now();             // voor tests en metingen: wanneer de pagina speelbaar was
    document.documentElement.setAttribute('data-gestart', '');
    OW.klok.start();
    tabbladen();
    if (navigator.onLine === false) OW.offline(true);
    // na het eerste beeld: de tekenaar van het personage en de stijl van Klussen laden, de rest alvast ophalen
    if (OW.laad && OW.laad.rust) w.requestAnimationFrame(() => setTimeout(() => OW.laad.rust(), 0));
  }

  try { start(); } catch (e) { OW.fout(e, 'start'); OW.toonOpstartfout(); }
})(globalThis);
