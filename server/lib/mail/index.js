'use strict';
// Mail (M5-05, ontwerp 08 §8 en §9). Eén adapter voor alle pakketten: ctx.mail (gezet door server/routes/auth.js).
//
//   maakMail({config, log, env})        → mail
//   mail.stuur(soort, aan, waarden, {bijlagen}) → {ok, id} ; gooit nooit, logt een fout (zonder adres of inhoud)
//   mail.verzender.naam                 'nep' | 'echt' | 'geen'
//   mail.verzonden()                    alleen bij de nep-verzender: de mails in het geheugen
//
// Keuze van de verzender:
//   - buiten productie ALTIJD de nep-verzender, ook als de variabelen van de echte er zijn. Lokaal gaat er nooit echte mail
//     de deur uit. De nep schrijft naar OW_MAIL_MAP (of, zonder die variabele, naar <tmp>/ow-mail-<poort>) en houdt de mails
//     in het geheugen.
//   - in productie de echte verzender als OW_MAIL_API_URL, OW_MAIL_API_SLEUTEL en OW_MAIL_VAN er zijn (lib/mail/echt.js);
//     zonder die variabelen 'geen': niets verstuurd, een waarschuwing in het log, de site werkt verder (herstel kan dan
//     alleen met de herstelcode).
// Soorten en teksten: lib/mail/sjablonen.js.

const os = require('os');
const path = require('path');
const SJ = require('./sjablonen');
const { maakNep } = require('./nep');
const ECHT = require('./echt');

const ADRES = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i;
const geldigAdres = s => typeof s === 'string' && s.length <= 254 && ADRES.test(s);

function kies({ config, log, env }) {
  if (config.productie) {
    const inst = ECHT.instellingen(env);
    if (inst) return ECHT.maakEcht(inst);
    log.let('mail staat uit: OW_MAIL_API_URL, OW_MAIL_API_SLEUTEL of OW_MAIL_VAN ontbreekt');
    return { naam: 'geen', async stuur() { return { ok: false, uit: true }; } };
  }
  const map = env.OW_MAIL_MAP || path.join(os.tmpdir(), `ow-mail-${config.poort || 'dev'}`);
  return maakNep({ map });
}

function maakMail({ config, log, env = process.env, verzender = null }) {
  const v = verzender || kies({ config, log, env });
  const site = (config.siteUrls && config.siteUrls[0]) || `http://localhost:${config.poort || 3101}`;
  return {
    verzender: v,
    site,
    verzonden: v.verzonden || (() => []),
    // maakt de mail en verstuurt hem; nooit een uitzondering naar de route (een mail mag een verzoek niet laten falen)
    async stuur(soort, aan, waarden, extra) {
      if (!geldigAdres(aan)) return { ok: false, fout: 'adres' };
      let m;
      try {
        m = SJ.maak(soort, waarden, { site, productie: !!config.productie && !config.testfase });   // testfase: open punten weglaten
      } catch (e) {
        log.fout('mail niet gemaakt', { soort, melding: e.message });
        return { ok: false, fout: 'sjabloon' };
      }
      try {
        const r = await v.stuur(Object.assign({ soort, aan }, m, { bijlagen: (extra && extra.bijlagen) || [] }));
        if (!r.ok && !r.uit) log.fout('mail niet verstuurd', { soort, status: r.status || null });
        return r;
      } catch (e) {
        log.fout('mail niet verstuurd', { soort, melding: e.name });
        return { ok: false, fout: 'verzenden' };
      }
    }
  };
}

module.exports = { maakMail, geldigAdres, SOORTEN: SJ.SOORTEN };
