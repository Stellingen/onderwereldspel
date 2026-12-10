---
pad: /privacy
tekst: privacy
secties: tekst
concept: privacy.kop
---
# Privacyverklaring (concept)

De tekst zelf staat in `gedeeld/site/teksten/12-privacy.js` (bron: `docs/revamp/ontwerp/08-teksten/12-privacy.md`, versie 2)
en wordt door `public/site/v-juridisch.js` op `/privacy` gezet. Dit bestand zegt welke tekst bij de pagina hoort en wat er nog
open is. Een open punt blijft open tot de eigenaar of de jurist het invult in `gedeeld/site/feiten.js`; de site vult het nooit
zelf in. Buiten productie laat de site een regel met een open punt weg; in productie start de server niet zolang er één staat.

## Voor de jurist (besluit 10, advies 08-website/05)

- Het kader bovenaan (`{jurist_privacy}`) gaat pas weg als de jurist de tekst heeft nagelopen.
- Grond voor doorgifte buiten de EU bij de hoster: `{jurist_doorgifte}`.
- Bewaartermijnen in de tabel, en de 14 dagen tot verwijderen (`{verwijder_dagen}`, voorstel).

## Voor de eigenaar

- Bedrijfsgegevens: `{bedrijf_naam}`, `{bedrijf_adres}`, `{bedrijf_kvk}`, `{email_privacy}`.
- Hoster, mailprovider en betaalprovider: `{hoster_naam}`, `{hoster_plaats}`, `{hoster_termijn}`, `{mailprovider}`,
  `{betaalprovider_plaats}`.
- Datum van deze versie: `{datum_privacy}`.
