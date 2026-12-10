# 02 · Techniek, specialist 3: webbeveiliging van server en klikspel

Gelezen: `BRIEF.md`, `00-koers.md`, `inventaris/08-website-server.md`, `server.js`, `admin.js`, `db.js`, de laders in
`game.html`/`stad.html` en de schermcode (`public/js`). Het concept-ontwerp `02-techniek.md` bestond bij het schrijven nog
niet; ik toets daarom tegen koers §2. Kort: de SQL en het beheerpaneel zijn netjes, maar sessies, wachtwoorden, de rem op
inlogpogingen, beheerrechten en headers moeten vóór de lancering anders. Hieronder de maatregelen M1 t/m M10, met code.

## 1. Beste praktijk, toegespitst op dit spel

- **Sessie-id hoort in een `HttpOnly`-cookie, niet in `localStorage`.** Elk script op de pagina kan `localStorage` lezen; één
  XSS-lek is dan elk token (OWASP Session Management). Cookie met `__Host-`-voorvoegsel, `Secure`, `SameSite=Lax`, en een
  sessie die de server kan intrekken (uitloggen, ban, wachtwoord wijzigen). Elke sessie heeft een vaste en een inactieve
  vervaltijd; voor beheer veel korter dan voor spelers.
- **CSRF** wordt pas een risico zodra er cookies zijn. Verdediging: `Sec-Fetch-Site` als eerste signaal, `Origin` als
  terugval, alleen `application/json` accepteren plus een eigen header (dwingt een CORS-preflight af), `SameSite` als extra
  laag (OWASP CSRF).
- **Wachtwoorden**: geen samenstellingsregels, wel minimumlengte, lange wachtwoorden toestaan en een lijst met veelgebruikte
  wachtwoorden weigeren (NIST 800-63B-4). Hash met Argon2id (19 MiB, t=2) of scrypt (bijv. N=2^15, r=8, p=3); bcrypt alleen
  nog als erfenis, kost ≥ 10 en maximaal 72 bytes (OWASP Password Storage).
- **Rem op inloggen**: tel mislukte pogingen per gebruikersnaam+IP en per IP over een lange periode (Express-handleiding).
  Achter een proxy moet het IP uit een header komen die de proxy zelf zet. Railway zegt: de edge **vervangt**
  `X-Forwarded-For` en `X-Real-IP`; lees voor rate limiting `X-Real-IP`; `req.ip` met `trust proxy 1` geeft op sommige
  routes het adres van een tussenstation (Railway Station, twee draden). Dan deelt iedereen één emmer.
- **CSP**: strikt is nonce of hash, `object-src 'none'`, `base-uri 'none'`, geen inline event handlers (web.dev, Strict CSP).
  Eerst `Report-Only`, dan afdwingen. `script-src-attr` regelt handlers los van `<script>`-elementen (MDN), handig voor
  een overgangsfase. Overige headers volgens Helmet-standaard: HSTS, `nosniff`, `frame-ancestors`, COOP, CORP,
  `Referrer-Policy`, geen `X-Powered-By`.
- **XSS bij veel `innerHTML`**: alles wat geen vaste markup is, escapen op het moment van invoegen, in één functie, met de
  context in gedachten (tekst, attribuut, URL); nooit iets in `on*`-attributen of `href` zonder controle (OWASP XSS).

## 2. Toets

| Waar | Oordeel |
|---|---|
| SQL overal met parameters; `sort`/`filter` uit vaste lijsten (`admin.js:70-80`) | Goed, houden |
| Beheerpaneel escapet alles met `esc` (`public/js/admin.js:5`); server haalt tags uit het logboek (`admin.js:44`) | Goed |
| `profileOf` geeft alleen gecontroleerde velden door (`server.js:267-282`); namen alleen `[a-zA-Z0-9_]` (`:32`) | Goed: zo blijft XSS tussen spelers nu klein |
| Zelfde foutmelding bij onbekende naam en fout wachtwoord (`server.js:71-73`) | Goed, maar onbekende naam antwoordt zonder hash: tijdverschil verraadt bestaande namen |
| API `no-store` (`:16`), geen CORS-headers, beheeracties in `admin_log` (`admin.js:220`) | Goed |
| Terugvalgeheim `onderwereld-dev-secret-verander-mij` (`server.js:19`), alleen een waarschuwing (`:34`) | **Fout**: zonder variabele kan iedereen tokens maken, ook voor beheerders |
| JWT 30 dagen, niet in te trekken, in `localStorage` (`server.js:23`, `lp-auth.js:12`); uitloggen wist alleen de browser (`state.js:89`) | **Fout** |
| Wachtwoord 6 tot 100 tekens (`server.js:33`); bcrypt kapt na 72 bytes stil af | Zwak |
| `bcryptjs` draait in JavaScript op de hoofdthread (hier gemeten: kost 10 = 80 ms, 12 = 267 ms) | Zwak op 2 kernen: elke login houdt de server even op |
| IP uit de eerste `X-Forwarded-For` (`server.js:39`); één `Map` voor register, login en redeem, nooit opgeruimd (`:37`); telt ook geslaagde pogingen; geen rem per naam | **Fout** |
| `trust proxy 1` (`:11`) wordt voor de rem niet gebruikt; als hij wél gebruikt wordt, is hij op Railway mogelijk fout | Zwak |
| `express.json` 2 MB voor elke route (`:14`); `/api/state` zonder rem en zonder vormcontrole (`:199-232`); `xp` gaat ongecontroleerd in een `INT` | **Fout** (kost CPU, en grote getallen geven een 500) |
| Geen CSP, HSTS, `nosniff`, `frame-ancestors`; `X-Powered-By` aan | **Fout** |
| `ADMIN_USERS` werkt op **gebruikersnaam** (`admin.js:6, 17`). Na de databasereset (koers 2.6) is de naam vrij: wie hem als eerste registreert, is beheerder | **Ernstig** |
| Beheer gebruikt hetzelfde 30-dagentoken als het spel; geen tweede factor, geen herbevestiging bij reset of beheerrechten | **Fout** |
| 530 inline handlers (`onclick="..."` in sjablonen) en 479× `innerHTML` in `public/js`; zes losse kopieën van `esc` | Zwak: een strikte CSP kan pas na omzetten |
| `new Function(...)` in `js/stad/stad-cars.js:128` | Dwingt `'unsafe-eval'` af; één regel om te vervangen |
| Inline scripts: `BRAND` in `index.html:33`, `game.html:17`, `stad.html:16`; laders `game.html:61`, `stad.html:40`; `lp-views.js:132` zit in de eenmalig gerenderde voorpagina | Nodig: nonce of verhuizen |
| Google Fonts in `game.html:18`, `stad.html:20`, `verhaal.html:20`, `admin.html:10` | Weg (CSP en AVG) |
| Geen fout-middleware: kapotte JSON geeft de HTML-foutpagina van Express (met stack als `NODE_ENV` niet `production` is) | Zwak |
| `sid` in de querystring (`server.js:183, 195`), komt in logboeken | Klein |

## 3. Aanbevelingen

**M1. Geheimen en opstart.** Productie start niet zonder geldige variabelen. `app.disable('x-powered-by')`, `NODE_ENV=production`.

```js
const PROD = process.env.NODE_ENV === 'production' || !!process.env.RAILWAY_ENVIRONMENT_NAME;
for (const k of ['MYSQL_URL', 'APP_SLEUTEL']) if (PROD && !(process.env[k] || '').length) { console.error(`${k} ontbreekt`); process.exit(1); }
if (PROD && Buffer.byteLength(process.env.APP_SLEUTEL) < 32) { console.error('APP_SLEUTEL te kort'); process.exit(1); }
```
`APP_SLEUTEL` (48 willekeurige bytes, `openssl rand -base64 48`) versleutelt de TOTP-geheimen van beheerders (AES-256-GCM).
Straks erbij: sleutel en webhookgeheim van de betaalprovider en de mailprovider. Alleen in Railway-variabelen, nooit in de
repo of in logboeken; nooit `req.body` loggen op `/api/login`, `/api/register` of webhooks. Bij elke reset en bij elk
vertrek van iemand met toegang: vervangen.

**M2. Sessies: opaak token in een cookie, sessietabel in de database.** Lost tegelijk op: intrekken, uitloggen op alle
apparaten, ban direct actief, en het oude token dat na een reset bij een nieuwe gebruiker met hetzelfde id hoort.

```sql
CREATE TABLE sessions (id BINARY(32) PRIMARY KEY, user_id INT NOT NULL, soort ENUM('spel','beheer') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL, ua VARCHAR(120) NULL, KEY k_user (user_id), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);
```
```js
const DUUR = { spel: { abs: 30 * 864e5, idle: 7 * 864e5 }, beheer: { abs: 12 * 36e5, idle: 36e5 } };
const COOKIE = { spel: PROD ? '__Host-ow' : 'ow', beheer: PROD ? '__Host-owb' : 'owb' };   // __Host- eist Secure, lokaal is http
const sha = t => crypto.createHash('sha256').update(t).digest();
const leesCookie = (req, n) => { const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + n + '=([A-Za-z0-9_-]{43})')); return m && m[1]; };
async function nieuweSessie(req, res, userId, soort) {
  const t = crypto.randomBytes(32).toString('base64url'), d = DUUR[soort];          // 256 bits
  await db.q('INSERT INTO sessions(id,user_id,soort,expires_at,ua) VALUES(?,?,?,NOW() + INTERVAL ? SECOND,?)',
    [sha(t), userId, soort, d.abs / 1000, String(req.get('user-agent') || '').slice(0, 120)]);
  res.cookie(COOKIE[soort], t, { httpOnly: true, secure: PROD, sameSite: soort === 'beheer' ? 'strict' : 'lax', path: '/', maxAge: d.abs });
}
const sessie = soort => async (req, res, next) => {
  const t = leesCookie(req, COOKIE[soort]); if (!t) return res.status(401).json({ error: 'Niet ingelogd' });
  const [r] = await db.q(`SELECT s.user_id, u.display, u.banned, u.tier, TIMESTAMPDIFF(SECOND, s.last_seen, NOW()) AS stil
    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.soort = ? AND s.revoked_at IS NULL AND s.expires_at > NOW()`, [sha(t), soort]);
  if (!r.length || r[0].stil > DUUR[soort].idle / 1000) return res.status(401).json({ error: 'Sessie verlopen, log opnieuw in' });
  if (r[0].banned) return res.status(403).json({ error: 'Dit profiel is verbannen.', code: 'banned' });
  if (r[0].stil > 300) db.q('UPDATE sessions SET last_seen = NOW() WHERE id = ?', [sha(t)]).catch(() => {});
  req.user = { id: r[0].user_id, u: r[0].display, tier: +r[0].tier || 0 }; next();
};
```
- Inloggen en registreren zetten de cookie en geven **geen** token in de body. `POST /api/logout` zet `revoked_at`, wist de
  cookie en stuurt `Clear-Site-Data: "cookies"`. Wachtwoord wijzigen, ban en "overal uitloggen" trekken alle sessies van de
  gebruiker in. Na het inloggen altijd een nieuwe sessie (geen fixatie).
- In de browser: `localStorage.ow_token` en `window.__TOKEN__` als token verdwijnen. `fetch` naar dezelfde origin stuurt de
  cookie vanzelf mee; vervang `Authorization: 'Bearer '+…` door `'X-OW': '1'` (zie M3). `window.__TOKEN__ = true` als vlag
  houden scheelt omzetwerk in `state.js`, `actions.js`, `profiel.js`, `main.js`. `/verhaal` moet in dezelfde ronde mee.
- Het `sid`-slot (één apparaat) blijft spellogica; stuur `sid` in de body of een header, niet in de querystring.
- Opruimen: elke nacht `DELETE FROM sessions WHERE expires_at < NOW() - INTERVAL 7 DAY`. `jsonwebtoken` kan dan weg.

**M3. CSRF.** Op alles onder `/api` behalve GET en HEAD, ook op webhooks niet (die krijgen een handtekeningcontrole).

```js
const TOEGESTAAN = new Set([SITE].concat((process.env.EXTRA_ORIGINS || '').split(',').filter(Boolean)));
function csrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const site = req.get('sec-fetch-site'), origin = req.get('origin');
  if (site ? site !== 'same-origin' : (origin && !TOEGESTAAN.has(origin))) return res.status(403).json({ error: 'Geweigerd' });
  if (!req.is('application/json') || req.get('x-ow') !== '1') return res.status(403).json({ error: 'Geweigerd' });
  next();
}
```

**M4. Wachtwoorden.** Regels: 10 tot 64 tekens (en ≤ 72 bytes zolang er bcrypt-hashes zijn), geen eisen aan soorten
tekens, weigeren als het wachtwoord op de lijst van 10.000 veelgebruikte staat (SecLists) of gelijk is aan de naam of
"onderwereld". Hash met scrypt uit Node zelf: geen nieuwe afhankelijkheid, draait in de threadpool en houdt de hoofdthread
vrij (hier 180 ms). Hooguit twee tegelijk (2 kernen, 32 MiB per hash). Oude bcrypt-hashes bij de volgende login omzetten.

```js
const P = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 2 ** 20 };
const kdf = (pw, zout, o) => new Promise((ok, nee) => crypto.scrypt(pw.normalize('NFKC'), zout, 32, o, (e, k) => e ? nee(e) : ok(k)));
async function maakHash(pw) { const z = crypto.randomBytes(16); return `scrypt$${P.N}$${P.r}$${P.p}$${z.toString('base64')}$${(await kdf(pw, z, P)).toString('base64')}`; }
async function klopt(pw, opgeslagen) {           // { ok, opnieuw }: opnieuw = hash bij succes vervangen
  if (opgeslagen.startsWith('$2')) return { ok: await bcrypt.compare(pw, opgeslagen), opnieuw: true };
  const [, N, r, p, z, h] = opgeslagen.split('$'), k = await kdf(pw, Buffer.from(z, 'base64'), { N: +N, r: +r, p: +p, maxmem: P.maxmem });
  return { ok: crypto.timingSafeEqual(k, Buffer.from(h, 'base64')), opnieuw: +N < P.N };
}
```
Bij een onbekende naam toch `klopt(pw, NEPHASH)` uitrekenen, zodat de tijd niets verraadt. Wachtwoord vergeten kan pas met
een e-mailadres (inventaris 08 §4.3): token van 32 bytes, als sha256 opgeslagen, 30 minuten geldig, één keer bruikbaar,
daarna alle sessies intrekken.

**M5. Rate limits achter de Railway-proxy.** Niet `req.ip` en niet de eerste `X-Forwarded-For`, maar de header die de
Railway-edge zelf zet, instelbaar zodat het na een meting op staging of een CDN aan te passen is:

```js
const net = require('net');
function clientIp(req) {           // Railway: IP_HEADER=x-real-ip (de edge vervangt wat de bezoeker meestuurt)
  const v = process.env.IP_HEADER && String(req.get(process.env.IP_HEADER) || '').trim();
  const ip = v && net.isIP(v) ? v : (req.socket.remoteAddress || '?');
  return net.isIPv6(ip) && !ip.startsWith('::ffff:') ? ip.split(':').slice(0, 4).join(':') + '::/64' : ip.replace(/^::ffff:/, '');
}
function rem(max, ms, sleutel) {
  const m = new Map(); setInterval(() => { const t = Date.now(); for (const [k, v] of m) if (v.tot < t) m.delete(k); }, 6e4).unref();
  const mw = (req, res, next) => { const k = sleutel(req), t = Date.now(); let v = m.get(k);
    if (!v || v.tot < t) m.set(k, v = { n: 0, tot: t + ms });
    if (++v.n > max) { const s = Math.ceil((v.tot - t) / 1000); res.set('Retry-After', String(s));
      return res.status(429).json({ error: `Te veel pogingen. Probeer het over ${Math.ceil(s / 60)} minuten opnieuw.`, wacht: s }); }
    next(); };
  mw.reset = k => m.delete(k); return mw;
}
```

| Route | Sleutel | Grens | Telt |
|---|---|---|---|
| `POST /api/login` | naam + IP | 5 per 15 min | alleen mislukte; reset bij succes |
| `POST /api/login` | naam | 30 per uur | mislukte (tegen raden vanaf veel IP's; geen blokkade van het account, wel wachten) |
| `POST /api/login` | IP | 100 per dag | mislukte |
| `POST /api/register` | IP | 5 per uur | alle |
| `POST /api/redeem` | gebruiker | 10 per minuut | alle |
| `POST /api/state` | gebruiker | 30 per minuut | alle (de nieuwe schil slaat pas op na een wijziging) |
| `GET /api/leaderboard`, `/api/profile/:name` | IP | 120 per minuut | alle; ranglijst 30 s in het geheugen bewaren |
| `/api/admin/*` | beheerder | 60 per minuut | alle |
| alle `/api` | IP | 600 per minuut | alle |

De client leest `wacht` en noemt de echte tijd (nu zegt `lp-auth.js:117` "een minuut" bij 10 minuten blokkade). Eén
instantie op Railway: geheugen volstaat. Bij meer replica's: dezelfde tellers in een MySQL-tabel. Meting vóór de lancering:
op een staging-omgeving één keer `X-Real-IP`, `X-Forwarded-For` en `socket.remoteAddress` loggen voor een verzoek van
jezelf, ook met een zelf meegestuurde `X-Forwarded-For`. `trust proxy` mag blijven voor `req.protocol`.

**M6. Headers en CSP.** Eigen middleware (twintig regels, geen afhankelijkheid; `helmet` kan ook). Nonce per verzoek:
`page()` vult `{{NONCE}}` in de sjablonen al per verzoek in (`server.js:346-364`).

```js
app.use((req, res, next) => {
  res.locals.nonce = crypto.randomBytes(16).toString('base64');
  res.set({ 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)' });
  next();
});
const csp = (n, soort) => [
  "default-src 'self'", "img-src 'self' data: blob:", "font-src 'self'", "media-src 'self'", "connect-src 'self'",
  "style-src 'self' 'unsafe-inline'", "manifest-src 'self'", "worker-src 'none'", "object-src 'none'", "base-uri 'none'",
  "form-action 'self'", "frame-ancestors 'none'",
  ...(soort === 'spel'                     // overgang voor /game, /stad, /verhaal zolang er onclick="..." in de sjablonen staat
    ? ["script-src 'self' 'unsafe-inline'", `script-src-elem 'self' 'nonce-${n}'`, "script-src-attr 'unsafe-inline'"]
    : [`script-src 'self' 'nonce-${n}'`, "script-src-attr 'none'"])
].join('; ');
```
- **Publiek, beheer, en straks ook het spel**: de strikte variant. Daarvoor: `BRAND` als `<script type="application/json"
  id="brand">` (wordt niet uitgevoerd, valt buiten CSP) en uitlezen in het eerste script; het inline script uit
  `lp-views.js:132` naar `lp-home.js`; `classList.add('js')` en de laders krijgen `nonce="{{NONCE}}"` of gaan naar een
  bestand. `admin.html` heeft geen inline scripts en kan meteen strikt.
- **Spel in de overgang**: injectie van `<script>` en scripts van buiten zijn geblokkeerd, en `connect-src 'self'` blokkeert
  het wegsturen van gegevens met `fetch`. Een geïnjecteerde `<img onerror>` werkt dan nog wél; daarom M7.
- `'unsafe-eval'` nergens: vervang `stad-cars.js:128` door `const GAME_MODELS = () => typeof CARS !== 'undefined' ? CARS : [];`
  (ook in de bevroren kopie voor `/verhaal`, anders daar tijdelijk `'unsafe-eval'`). Geen `'strict-dynamic'`: de laders
  voegen scripts van de eigen origin toe, dat dekt `'self'` al. `img-src data: blob:` is voor canvasbeelden en SVG in CSS.
- Eerst twee weken `Content-Security-Policy-Report-Only` met de strikte variant naast de afgedwongen overgangsvariant, met
  `report-uri /api/csp` (rem 60 per minuut per IP, alleen tellen en voorbeelden loggen). Daarna afdwingen. Rooktest in
  Playwright: geen CSP-meldingen in de console op `/`, `/game`, `/stad`, `/verhaal`, `/admin`.

**M7. XSS in een app vol `innerHTML`.** Eén getagde sjabloonfunctie die elke ingevoegde waarde escapet, tenzij die
uitdrukkelijk als vaste markup is gemarkeerd; die vervangt de zes kopieën van `esc`.

```js
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
const esc = v => String(v ?? '').replace(/[&<>"'`]/g, c => ESC[c]);
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const raw = s => new Html(String(s));                       // alleen voor markup uit de code zelf (iconen, SVG)
const deel = x => x instanceof Html ? x.s : Array.isArray(x) ? x.map(deel).join('') : esc(x);
const h = (str, ...v) => new Html(str.reduce((a, s, i) => a + s + (i < v.length ? deel(v[i]) : ''), ''));
// el.innerHTML = h`<b>${S.name}</b> ${raw(ICON.geld)} ${lijst.map(x => h`<li>${x.n}</li>`)}`;
```
En inline handlers eruit, per scherm tijdens de bouw van de nieuwe schil (koers 2.2), met delegatie:

```js
const ACT = Object.create(null);                             // <button data-act="bank.stort" data-v="1000">
for (const type of ['click', 'input', 'change']) document.addEventListener(type, e => {
  const el = e.target.closest(`[data-${type === 'click' ? 'act' : 'on' + type}]`); if (!el) return;
  const f = ACT[el.dataset[type === 'click' ? 'act' : 'on' + type]]; if (f) f(el.dataset.v, el, e);
});
ACT['bank.stort'] = v => bankStort(+v);
```
- Regels: tekst van spelers (namen, straks familienamen, berichten, chat) alleen via `h` of `textContent`, nooit in een
  `on*`-attribuut, nooit in `style`; URL's alleen met `/^(https?:|\/)/` en na `esc`. De server stuurt spelers nooit
  andermans vrije tekst met HTML erin; `profileOf` (alleen vaste velden en patronen) is het voorbeeld.
- Controle bij elke build: `scripts/check-html.js` faalt op `innerHTML = \`` zonder `h\`` ervoor, op `on[a-z]+="` in
  `public/js` en op `new Function`/`eval(`. Teller nu: 530 handlers; doel bij de lancering 0 in `/game`.
- Optioneel later: `require-trusted-types-for 'script'` in Report-Only (alleen Chromium) om de laatste `innerHTML`-plekken
  te vinden.

**M8. Invoercontrole.** `express.json({ limit: '32kb' })` voor alles, alleen `/api/state` krijgt een eigen parser met
`512kb`. Op die route de stand controleren vóór de database: sleutels `__proto__`, `constructor` en `prototype` weigeren,
diepte ≤ 8, ≤ 20.000 velden, teksten ≤ 2.000 tekens, getallen eindig en tussen -1e15 en 1e15, alleen bekende velden op
het hoogste niveau (lijst uit het nieuwe statemodel). `rankname`, `networth` en `xp` rekent de server zelf uit
(`rankOf`, begrensd op de kolom). Kapotte JSON en te grote bodies: JSON-antwoord via een fout-middleware als laatste
`app.use((err, req, res, next) => res.status(err.status || 500).json({ error: … }))`, plus
`process.on('unhandledRejection', …)`. Geen open redirects: de terugkeer-URL van de betaalprovider komt uit een vaste lijst.

**M9. Beheer.**
1. `ADMIN_USERS` schrappen. Eerste beheerder via `railway run node scripts/maak-beheerder.js <naam>` (zet `is_admin=1`,
   vraagt meteen een TOTP-koppeling aan). Rechten komen dan alleen uit de database en zijn niet te kapen door een naam.
2. Aparte beheersessie (`soort='beheer'`, 12 uur vast, 1 uur inactief, `SameSite=Strict`): op `/admin` opnieuw wachtwoord
   plus TOTP-code (RFC 6238, 30 s, 6 cijfers, ±1 stap; geheim AES-GCM-versleuteld met `APP_SLEUTEL`). `/api/admin/*`
   accepteert alleen die cookie, nooit de spelerscookie.
3. Opnieuw TOTP (geldig 10 minuten) voor: beheerder maken of afnemen, reset, ban opheffen, bedragen boven €1 mld.
4. `admin_log` krijgt het IP (afgekapt op /24) en de sessie-id-hash; beheerders kunnen het logboek niet wissen.
   `MAX_MONEY` (`admin.js:7`) terug naar het economieplafond. `tier` niet meer los zetten zodra er abonnementen zijn.
5. `admin.html`: strikte CSP, geen Google Fonts, `Cache-Control: no-store`, `X-Robots-Tag: noindex`.

**M10. Onderhoud.** `express` naar de laatste 4.22.x (of bewust naar 5.x; let op de nieuwe padsyntaxis voor `app.get('*')`),
`npm audit --omit=dev` in de controle vóór elke deploy, lockfile in de repo houden. `/api/health` geeft alleen
`{ ok }` en 503 zonder database. Logboek in JSON zonder wachtwoorden, tokens, cookies of `Authorization`-headers.

## 4. Wat eruit kan en wat moet blijven

- **Eruit**: token in `localStorage` en `window.__TOKEN__` als token, `jsonwebtoken`, het terugvalgeheim, de eigen
  `X-Forwarded-For`-ontleding en de gedeelde `hits`-Map, `ADMIN_USERS`, de `vip`-terugval (`server.js:95, 250, 291`),
  Google Fonts, `new Function`, inline scripts in de sjablonen, inline handlers (per scherm), zes kopieën van `esc`,
  2 MB JSON op elke route, `sid` in de querystring, de melding "Maak een nieuw profiel aan" bij een ban.
- **Blijven**: parameters in alle SQL en vaste lijsten voor `ORDER BY`, het witlijstpatroon van `profileOf`, `esc` in het
  beheerpaneel, `admin_log`, het `sid`-slot als spellogica, geen CORS, de cacheregels, bcrypt-controle alleen voor
  bestaande hashes tot ze zijn omgezet (bij een volledige reset kan ook die weg).

## 5. Vijf beslispunten

1. **Cookiesessie in de database in plaats van JWT in `localStorage`.** Advies: ja, samen met de reset. Risico zonder: één
   XSS-lek geeft 30 dagen toegang tot elk account dat de pagina opent, ook beheer, en niemand kan dat intrekken.
2. **Inline handlers omzetten in de nieuwe schil, zodat `/game` een strikte CSP krijgt.** Advies: ja; als het bij de
   lancering niet af is, de overgangs-CSP afdwingen en de strikte in Report-Only. Risico zonder: CSP stopt geen
   `<img onerror>`, en de 479 `innerHTML`-plekken blijven de grootste aanvalsweg.
3. **Beheer: `ADMIN_USERS` weg, TOTP en een aparte korte sessie.** Advies: ja, vóór de reset. Risico zonder: na de reset
   registreert een vreemde de beheernaam, of een gestolen spelerstoken is volledige macht over geld, rangen en bans.
4. **Wachtwoorden: scrypt uit Node, 10 tot 64 tekens, lijst met veelgebruikte wachtwoorden.** Advies: ja (geen nieuwe
   afhankelijkheid; Argon2id via het `argon2`-pakket mag ook). Risico zonder: zwakke wachtwoorden van 6 tekens en een
   server die bij een golf logins vastloopt op `bcryptjs`.
5. **Client-IP uit `X-Real-IP` (via `IP_HEADER`) en remmen per gebruikersnaam.** Advies: ja, en één keer meten op
   staging, ook als er een CDN voor komt. Risico zonder: of de rem is te omzeilen (nu), of alle spelers delen één emmer
   en niemand kan meer inloggen.

## Bronnen

- OWASP, Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP, Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP, Cross-Site Request Forgery Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP, Cross Site Scripting Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- web.dev, Mitigate cross-site scripting (XSS) with a strict Content Security Policy: https://web.dev/articles/strict-csp
- MDN, CSP: script-src-attr: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/script-src-attr
- Helmet (standaardheaders en standaard-CSP): https://helmet.js.org/
- Express, Security best practices for production: https://expressjs.com/en/advanced/best-practice-security.html
- Express, Behind proxies: https://expressjs.com/en/guide/behind-proxies.html
- express-rate-limit, Troubleshooting proxy issues: https://express-rate-limit.mintlify.app/guides/troubleshooting-proxy-issues
- Railway Station, "express trust proxy 1": https://station.railway.com/questions/express-trust-proxy-1-can-railway-in-66578809
- Railway Station, "Does the edge strip client X-Forwarded-For?": https://station.railway.com/questions/does-the-edge-strip-client-x-forwarded-f-613e5cb6
- NIST SP 800-63B-4, Authentication and Authenticator Management: https://pages.nist.gov/800-63-4/sp800-63b.html
