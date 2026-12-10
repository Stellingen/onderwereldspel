# 02 · Techniek, specialist 3: webbeveiliging van server en klikspel

Gelezen: BRIEF, koers, inventaris 08, `server.js`, `admin.js`, `db.js`, de laders in `game.html`/`stad.html` en `public/js`.
`02-techniek.md` bestond bij het schrijven nog niet; ik toets tegen koers §2. De SQL en het beheerpaneel zijn netjes;
sessies, wachtwoorden, de inlogrem, beheerrechten en headers moeten vóór de lancering anders (M1 t/m M10).

## 1. Beste praktijk, toegespitst op dit spel

- **Sessie in een `HttpOnly`-cookie, niet in `localStorage`**: elk script kan `localStorage` lezen, dus één XSS-lek is elk
  token. Cookie met `__Host-`, `Secure`, `SameSite`; sessie die de server kan intrekken; vaste én inactieve vervaltijd,
  voor beheer veel korter (OWASP Session Management).
- **CSRF** speelt pas met cookies: `Sec-Fetch-Site` als eerste signaal, `Origin` als terugval, alleen `application/json`
  plus een eigen header (dwingt preflight af), `SameSite` als extra laag (OWASP CSRF).
- **Wachtwoorden**: geen samenstellingsregels, wel minimumlengte, lange wachtwoorden toestaan, veelgebruikte weigeren (NIST
  800-63B-4). Hash met Argon2id (19 MiB, t=2) of scrypt (N=2^15, r=8, p=3); bcrypt alleen als erfenis, ≤ 72 bytes (OWASP).
- **Inlogrem**: mislukte pogingen tellen per naam+IP en per IP over een dag (Express-handleiding). Railway zegt: de edge
  **vervangt** `X-Forwarded-For` en `X-Real-IP`, lees `X-Real-IP`; `trust proxy 1` geeft op sommige routes het adres van
  een tussenstation, dan deelt iedereen één emmer (Railway Station).
- **CSP**: nonce of hash, `object-src 'none'`, `base-uri 'none'`, geen inline handlers; eerst Report-Only (web.dev).
  `script-src-attr` regelt handlers los van `<script>` (MDN), bruikbaar als overgang. Verder HSTS, `nosniff`,
  `frame-ancestors`, COOP, CORP, `Referrer-Policy`, geen `X-Powered-By` (Helmet-standaard).
- **XSS bij veel `innerHTML`**: escapen bij het invoegen, in één functie, per context; nooit waarden in `on*` of in een
  ongecontroleerde `href` (OWASP XSS).

## 2. Toets

| Waar | Oordeel |
|---|---|
| SQL met parameters, `sort`/`filter` uit vaste lijsten (`admin.js:70-80`); geen CORS; API `no-store` (`server.js:16`) | Goed |
| Beheerpaneel escapet alles (`public/js/admin.js:5`), server stript tags in het logboek (`admin.js:44`); `admin_log` | Goed |
| `profileOf` laat alleen vaste velden door (`server.js:267-282`), namen alleen `[a-zA-Z0-9_]` (`:32`) | Goed: XSS tussen spelers is nu klein |
| Zelfde melding bij onbekende naam en fout wachtwoord (`:71-73`), maar onbekende naam antwoordt zonder hash | Tijdverschil verraadt namen (klein) |
| Terugvalgeheim voor JWT (`server.js:19`), alleen een waarschuwing (`:34`) | **Fout**: tokens na te maken, ook voor beheer |
| JWT 30 dagen in `localStorage` (`:23`, `lp-auth.js:12`), niet in te trekken; uitloggen wist alleen de browser (`state.js:89`) | **Fout** |
| Wachtwoord 6 tot 100 tekens (`:33`), bcrypt kapt na 72 bytes af; `bcryptjs` rekent op de hoofdthread (gemeten: kost 10 = 80 ms, 12 = 267 ms) | Zwak op 2 kernen |
| IP uit de eerste `X-Forwarded-For` (`:39`); één `Map` voor register, login en redeem, nooit opgeruimd (`:37`); telt ook geslaagde; geen rem per naam | **Fout** |
| `express.json` 2 MB op elke route (`:14`); `/api/state` zonder rem en vormcontrole; `xp` ongecontroleerd in een `INT` | **Fout** |
| Geen CSP, HSTS, `nosniff`, `frame-ancestors`; `X-Powered-By` aan; geen fout-middleware (kapotte JSON geeft HTML) | **Fout** |
| `ADMIN_USERS` werkt op **gebruikersnaam** (`admin.js:6, 17`): na de reset (koers 2.6) is wie de naam eerst registreert beheerder | **Ernstig** |
| Beheer met hetzelfde 30-dagentoken, geen tweede factor, geen herbevestiging | **Fout** |
| 530 inline handlers en 479× `innerHTML` in `public/js`, zes kopieën van `esc`; `new Function` in `js/stad/stad-cars.js:128` | Strikte CSP pas na omzetten |
| Inline scripts: `BRAND` (`index.html:33`, `game.html:17`, `stad.html:16`), laders (`game.html:61`, `stad.html:40`), `lp-views.js:132` | Nonce of verhuizen |
| Google Fonts in `game.html:18`, `stad.html:20`, `verhaal.html:20`, `admin.html:10`; `sid` in de querystring (`server.js:183`) | Weg |

## 3. Aanbevelingen

**M1. Geheimen.** Productie start niet zonder geldige variabelen; `app.disable('x-powered-by')`; `NODE_ENV=production`.
```js
const PROD = process.env.NODE_ENV === 'production' || !!process.env.RAILWAY_ENVIRONMENT_NAME;
for (const k of ['MYSQL_URL', 'APP_SLEUTEL']) if (PROD && !process.env[k]) { console.error(k + ' ontbreekt'); process.exit(1); }
if (PROD && Buffer.byteLength(process.env.APP_SLEUTEL) < 32) { console.error('APP_SLEUTEL te kort'); process.exit(1); }
```
`APP_SLEUTEL` (`openssl rand -base64 48`) versleutelt de TOTP-geheimen (AES-256-GCM). Straks erbij: sleutels en
webhookgeheim van betaal- en mailprovider. Alleen in Railway-variabelen; nooit `req.body`, cookies of headers loggen op
login, register en webhooks; vervangen bij de reset en bij elk vertrek van iemand met toegang.

**M2. Sessies: opaak token in een cookie, sessietabel.** Lost op: intrekken, overal uitloggen, ban meteen actief, en het
oude token dat na een reset bij een nieuwe gebruiker met hetzelfde id hoort. `jsonwebtoken` kan daarna weg.
```sql
CREATE TABLE sessions (id BINARY(32) PRIMARY KEY, user_id INT NOT NULL, soort ENUM('spel','beheer') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL, KEY k_user (user_id), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);
```
```js
const DUUR = { spel: { abs: 30 * 864e5, idle: 7 * 864e5 }, beheer: { abs: 12 * 36e5, idle: 36e5 } };
const COOKIE = { spel: PROD ? '__Host-ow' : 'ow', beheer: PROD ? '__Host-owb' : 'owb' };   // lokaal is http: geen __Host-
const sha = t => crypto.createHash('sha256').update(t).digest();
const leesCookie = (req, n) => { const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + n + '=([A-Za-z0-9_-]{43})')); return m && m[1]; };
async function nieuweSessie(res, userId, soort) {
  const t = crypto.randomBytes(32).toString('base64url'), d = DUUR[soort];
  await db.q('INSERT INTO sessions(id,user_id,soort,expires_at) VALUES(?,?,?,NOW() + INTERVAL ? SECOND)', [sha(t), userId, soort, d.abs / 1000]);
  res.cookie(COOKIE[soort], t, { httpOnly: true, secure: PROD, sameSite: soort === 'beheer' ? 'strict' : 'lax', path: '/', maxAge: d.abs });
}
const sessie = soort => async (req, res, next) => {
  const t = leesCookie(req, COOKIE[soort]); if (!t) return res.status(401).json({ error: 'Niet ingelogd' });
  const [r] = await db.q(`SELECT s.user_id, u.display, u.banned, u.tier, TIMESTAMPDIFF(SECOND, s.last_seen, NOW()) AS stil FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.soort = ? AND s.revoked_at IS NULL AND s.expires_at > NOW()`, [sha(t), soort]);
  if (!r.length || r[0].stil > DUUR[soort].idle / 1000) return res.status(401).json({ error: 'Sessie verlopen, log opnieuw in' });
  if (r[0].banned) return res.status(403).json({ error: 'Dit profiel is verbannen.', code: 'banned' });
  if (r[0].stil > 300) db.q('UPDATE sessions SET last_seen = NOW() WHERE id = ?', [sha(t)]).catch(() => {});
  req.user = { id: r[0].user_id, u: r[0].display, tier: +r[0].tier || 0 }; next();
};
```
Login en register zetten de cookie, **geen** token in de body. `POST /api/logout` trekt in, wist de cookie, stuurt
`Clear-Site-Data: "cookies"`. Wachtwoord wijzigen, ban en "overal uitloggen" trekken alle sessies in. In de browser
verdwijnt `ow_token`; `fetch` naar de eigen origin stuurt de cookie vanzelf mee; `Authorization: 'Bearer '+…` wordt
`'X-OW': '1'`; `window.__TOKEN__ = true` als vlag scheelt omzetwerk. `/verhaal` moet in dezelfde ronde mee. Het `sid`-slot
blijft spellogica, maar in body of header. Elke nacht verlopen sessies opruimen.

**M3. CSRF** op alle `/api`-verzoeken behalve GET en HEAD (webhooks krijgen een handtekeningcontrole in plaats hiervan).
```js
const TOEGESTAAN = new Set([SITE, ...(process.env.EXTRA_ORIGINS || '').split(',').filter(Boolean)]);
function csrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const site = req.get('sec-fetch-site'), origin = req.get('origin');
  if (site ? site !== 'same-origin' : (origin && !TOEGESTAAN.has(origin))) return res.status(403).json({ error: 'Geweigerd' });
  if (!req.is('application/json') || req.get('x-ow') !== '1') return res.status(403).json({ error: 'Geweigerd' });
  next();
}
```

**M4. Wachtwoorden.** 10 tot 64 tekens (≤ 72 bytes zolang er bcrypt-hashes zijn), geen tekensoort-eisen, weigeren als het
op de lijst van 10.000 veelgebruikte staat (SecLists) of gelijk is aan naam of merknaam. Scrypt uit Node zelf: geen nieuwe
afhankelijkheid, draait in de threadpool (hier 180 ms); hooguit twee tegelijk. Bcrypt-hashes bij de volgende login omzetten.
```js
const P = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 2 ** 20 };
const kdf = (pw, z, o) => new Promise((ok, nee) => crypto.scrypt(pw.normalize('NFKC'), z, 32, o, (e, k) => e ? nee(e) : ok(k)));
async function maakHash(pw) { const z = crypto.randomBytes(16); return `scrypt$${P.N}$${P.r}$${P.p}$${z.toString('base64')}$${(await kdf(pw, z, P)).toString('base64')}`; }
async function klopt(pw, opg) {                  // { ok, opnieuw }: opnieuw = hash bij succes vervangen
  if (opg.startsWith('$2')) return { ok: await bcrypt.compare(pw, opg), opnieuw: true };
  const [, N, r, p, z, h] = opg.split('$'), k = await kdf(pw, Buffer.from(z, 'base64'), { N: +N, r: +r, p: +p, maxmem: P.maxmem });
  return { ok: crypto.timingSafeEqual(k, Buffer.from(h, 'base64')), opnieuw: +N < P.N };
}
```
Bij een onbekende naam toch `klopt(pw, NEPHASH)` (gelijke tijd). Wachtwoord vergeten kan pas met e-mail: token van 32
bytes, als sha256 bewaard, 30 minuten, één keer bruikbaar, daarna alle sessies intrekken.

**M5. Rate limits achter de Railway-proxy.** Niet `req.ip`, niet de eerste `X-Forwarded-For`, maar een instelbare header
die de edge zelf zet (`IP_HEADER=x-real-ip`). `trust proxy` mag blijven voor `req.protocol`.
```js
function clientIp(req) {
  const v = process.env.IP_HEADER && String(req.get(process.env.IP_HEADER) || '').trim();
  const ip = (v && net.isIP(v) ? v : req.socket.remoteAddress || '?').replace(/^::ffff:/, '');
  return net.isIPv6(ip) ? ip.split(':').slice(0, 4).join(':') + '::/64' : ip;      // IPv6 per /64
}
function rem(max, ms, sleutel) {
  const m = new Map(); setInterval(() => { const t = Date.now(); for (const [k, v] of m) if (v.tot < t) m.delete(k); }, 6e4).unref();
  return (req, res, next) => { const k = sleutel(req), t = Date.now(); let v = m.get(k);
    if (!v || v.tot < t) m.set(k, v = { n: 0, tot: t + ms });
    if (++v.n <= max) return next();
    const s = Math.ceil((v.tot - t) / 1000); res.set('Retry-After', String(s));
    res.status(429).json({ error: `Te veel pogingen. Probeer het over ${Math.ceil(s / 60)} minuten opnieuw.`, wacht: s }); };
}
```

| Route | Sleutel | Grens | Telt |
|---|---|---|---|
| `POST /api/login` | naam + IP / naam / IP | 5 per 15 min / 30 per uur / 100 per dag | alleen mislukte; naam+IP terug op 0 bij succes; geen accountblokkade, wel wachten |
| `POST /api/register` | IP | 5 per uur | alle |
| `POST /api/redeem` · `POST /api/state` | gebruiker | 10 per min · 30 per min | alle |
| `GET /api/leaderboard`, `/api/profile/:name` | IP | 120 per min (ranglijst 30 s in geheugen) | alle |
| `/api/admin/*` · alle `/api` | beheerder · IP | 60 per min · 600 per min | alle |

De client toont `wacht` (nu zegt `lp-auth.js:117` "een minuut" bij 10 minuten). Eén instantie: geheugen volstaat; bij
replica's de tellers in MySQL. Vóór de lancering op staging één keer `X-Real-IP`, `X-Forwarded-For` en het socketadres
loggen voor een eigen verzoek, ook met een vervalste `X-Forwarded-For`, en opnieuw als er een CDN voor komt.

**M6. Headers en CSP.** Eigen middleware (`helmet` kan ook). `page()` vult de sjablonen al per verzoek, dus `{{NONCE}}` erbij.
```js
app.use((req, res, next) => { res.locals.nonce = crypto.randomBytes(16).toString('base64');
  res.set({ 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), fullscreen=(self)' });
  next(); });
const csp = (n, soort) => ["default-src 'self'", "img-src 'self' data: blob:", "font-src 'self'", "media-src 'self'",
  "connect-src 'self'", "style-src 'self' 'unsafe-inline'", "manifest-src 'self'", "worker-src 'none'", "object-src 'none'",
  "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ...(soort === 'overgang'          // /game, /stad, /verhaal zolang er onclick="..." in de sjablonen staat
    ? ["script-src 'self' 'unsafe-inline'", `script-src-elem 'self' 'nonce-${n}'`, "script-src-attr 'unsafe-inline'"]
    : [`script-src 'self' 'nonce-${n}'`, "script-src-attr 'none'"])].join('; ');
```
- **Strikt** voor de publieke pagina's en `/admin` (heeft geen inline scripts), later ook het spel. Nodig: `BRAND` als
  `<script type="application/json" id="brand">` (wordt niet uitgevoerd), het script van `lp-views.js:132` naar
  `lp-home.js`, de laders met `nonce="{{NONCE}}"` of als bestand. Geen `'strict-dynamic'`: de laders voegen eigen
  bestanden toe, dat dekt `'self'`. `data: blob:` is voor canvasbeelden en SVG in CSS; stijlattributen houden
  `'unsafe-inline'` voor stijl (519 stuks, laag risico).
- **Overgang**: geïnjecteerde `<script>` en scripts van buiten werken niet, `connect-src 'self'` houdt `fetch` naar
  buiten tegen; een geïnjecteerde `<img onerror>` werkt nog wél. Daarom M7.
- `'unsafe-eval'` nergens: `stad-cars.js:128` wordt `const GAME_MODELS = () => typeof CARS !== 'undefined' ? CARS : [];`,
  ook in de bevroren kopie voor `/verhaal`.
- Uitrol: twee weken de strikte variant als `Content-Security-Policy-Report-Only` naast de afgedwongen variant, met
  `report-uri /api/csp` (60 per minuut per IP, alleen tellen). Rooktest: geen CSP-meldingen op `/`, `/game`, `/stad`,
  `/verhaal`, `/admin`.

**M7. XSS met `innerHTML`.** Eén getagde sjabloonfunctie die elke waarde escapet, behalve wat als vaste markup is
gemarkeerd. Vervangt de zes kopieën van `esc`.
```js
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
const esc = v => String(v ?? '').replace(/[&<>"'`]/g, c => ESC[c]);
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const raw = s => new Html(String(s));                        // alleen markup uit de code zelf (iconen, SVG)
const deel = x => x instanceof Html ? x.s : Array.isArray(x) ? x.map(deel).join('') : esc(x);
const h = (str, ...v) => new Html(str.reduce((a, s, i) => a + s + (i < v.length ? deel(v[i]) : ''), ''));
// el.innerHTML = h`<b>${S.name}</b> ${raw(ICON.geld)} <ul>${lijst.map(x => h`<li>${x.n}</li>`)}</ul>`;
```
Inline handlers eruit per scherm tijdens de bouw van de nieuwe schil (koers 2.2), met delegatie:
```js
const ACT = Object.create(null);                             // <button data-act="bank.stort" data-v="1000">
for (const type of ['click', 'input', 'change']) document.addEventListener(type, e => {
  const a = type === 'click' ? 'act' : 'on' + type, el = e.target.closest(`[data-${a}]`);
  const f = el && ACT[el.dataset[a]]; if (f) f(el.dataset.v, el, e); });
ACT['bank.stort'] = v => bankStort(+v);
```
Regels: tekst van spelers (namen, straks familienamen, berichten) alleen via `h` of `textContent`, nooit in `on*` of
`style`; URL's alleen als ze met `/` of `https:` beginnen. De server stuurt nooit andermans vrije tekst met HTML door;
`profileOf` is het voorbeeld. `scripts/check-html.js` in de controle vóór elke deploy: faalt op `innerHTML = \`` zonder
`h`, op `on[a-z]+="` en op `new Function`/`eval(`. Doel bij de lancering: 0 inline handlers in `/game`.

**M8. Invoercontrole.** `express.json({ limit: '32kb' })` overal, alleen `/api/state` een eigen parser van `512kb`. De stand
vóór de database controleren: `__proto__`, `constructor`, `prototype` weigeren, diepte ≤ 8, ≤ 20.000 velden, teksten ≤ 2.000
tekens, getallen eindig en binnen ±1e15, alleen bekende velden op het hoogste niveau. `rankname`, `networth` en `xp` rekent
de server zelf uit (`rankOf`, begrensd op de kolom). Fout-middleware als laatste (`res.status(err.status||500).json(…)`) en
`process.on('unhandledRejection')`. Geen open redirects: terugkeer-URL's van de betaalprovider uit een vaste lijst.

**M9. Beheer.**
1. `ADMIN_USERS` schrappen. Eerste beheerder via `railway run node scripts/maak-beheerder.js <naam>` (zet `is_admin=1`,
   start de TOTP-koppeling). Rechten komen dan alleen uit de database.
2. Aparte beheersessie (`soort='beheer'`, 12 uur vast, 1 uur inactief, `SameSite=Strict`): op `/admin` opnieuw wachtwoord
   plus TOTP (RFC 6238, 30 s, 6 cijfers, ±1 stap). `/api/admin/*` accepteert alleen die cookie.
3. Opnieuw TOTP (10 minuten geldig) voor beheerder maken of afnemen, reset, ban opheffen en bedragen boven €1 mld.
4. `admin_log` krijgt IP (afgekapt op /24) en sessie-hash, en is niet te wissen. `MAX_MONEY` (`admin.js:7`) terug naar het
   economieplafond. `admin.html`: strikte CSP, geen Google Fonts, `no-store`, `X-Robots-Tag: noindex`.

**M10. Onderhoud.** `express` naar de laatste 4.22.x (of bewust naar 5.x; let op de padsyntaxis van `app.get('*')`),
`npm audit --omit=dev` vóór elke deploy, lockfile houden. `/api/health` geeft alleen `{ ok }`, 503 zonder database.
Logboek in JSON zonder wachtwoorden, tokens of cookies.

## 4. Wat eruit kan en wat moet blijven

- **Eruit**: token in `localStorage`, `jsonwebtoken`, het terugvalgeheim, de eigen `X-Forwarded-For`-ontleding en de
  gedeelde `hits`-Map, `ADMIN_USERS`, de `vip`-terugval (`server.js:95, 250, 291`), Google Fonts, `new Function`, inline
  scripts en (per scherm) inline handlers, zes kopieën van `esc`, 2 MB JSON op elke route, `sid` in de querystring.
- **Blijven**: parameters in alle SQL en vaste lijsten voor `ORDER BY`, het witlijstpatroon van `profileOf`, `esc` in het
  beheerpaneel, `admin_log`, het `sid`-slot als spellogica, geen CORS, de cacheregels, bcrypt-controle voor bestaande
  hashes tot ze zijn omgezet (bij een volledige reset kan die ook weg).

## 5. Vijf beslispunten

1. **Cookiesessie in de database in plaats van JWT in `localStorage`.** Advies: ja, samen met de reset. Risico zonder: één
   XSS-lek geeft 30 dagen toegang tot elk account dat de pagina opent, ook beheer, en niemand kan dat intrekken.
2. **Inline handlers omzetten zodat `/game` een strikte CSP krijgt.** Advies: ja, in de nieuwe schil; is het niet af bij
   de lancering, dan de overgangs-CSP afdwingen en de strikte in Report-Only. Risico zonder: CSP stopt geen
   `<img onerror>`, en 479 `innerHTML`-plekken blijven de grootste aanvalsweg.
3. **Beheer: `ADMIN_USERS` weg, TOTP en een aparte korte sessie.** Advies: ja, vóór de reset. Risico zonder: na de reset
   registreert een vreemde de beheernaam, of een gestolen spelerstoken is volledige macht over geld, rangen en bans.
4. **Wachtwoorden: scrypt uit Node, 10 tot 64 tekens, lijst met veelgebruikte wachtwoorden.** Advies: ja (Argon2id via het
   `argon2`-pakket mag ook). Risico zonder: wachtwoorden van 6 tekens en een server die bij een golf logins vastloopt.
5. **Client-IP uit `X-Real-IP` via `IP_HEADER`, plus remmen per gebruikersnaam.** Advies: ja, en meten op staging.
   Risico zonder: of de rem is te omzeilen (nu), of alle spelers delen één emmer en niemand kan inloggen.

## Bronnen

- OWASP, Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP, Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP, CSRF Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP, XSS Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- web.dev, Mitigate XSS with a strict Content Security Policy: https://web.dev/articles/strict-csp
- MDN, CSP script-src-attr: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/script-src-attr
- Helmet, standaardheaders en standaard-CSP: https://helmet.js.org/
- Express, Security best practices for production: https://expressjs.com/en/advanced/best-practice-security.html
- Express, Behind proxies: https://expressjs.com/en/guide/behind-proxies.html
- express-rate-limit, Troubleshooting proxy issues: https://express-rate-limit.mintlify.app/guides/troubleshooting-proxy-issues
- Railway Station, express trust proxy: https://station.railway.com/questions/express-trust-proxy-1-can-railway-in-66578809
- Railway Station, Does the edge strip X-Forwarded-For?: https://station.railway.com/questions/does-the-edge-strip-client-x-forwarded-f-613e5cb6
- NIST SP 800-63B-4: https://pages.nist.gov/800-63-4/sp800-63b.html
