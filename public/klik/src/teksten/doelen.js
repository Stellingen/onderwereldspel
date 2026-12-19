/* teksten/doelen.js (M2-22, ontwerp 01 §2.1 en §9.7, 03 §3.4 en §7): de teksten van dagdoelen, reeks, boost,
 * contracten, gebeurtenissen en het seizoenspad (ui/doelen.js en paginas/jij-doelen.js).
 *
 * Een functie geeft een zin met de getallen erin; bedragen komen als tekst binnen (OW.geld.tekst), tijden als afteller
 * (de pagina zet die achter de zin). Draait in Node (tekst-check, tests) en in de browser (OW.teksten.doelen).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.doelen = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);
  const getal = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return {
    titel: 'Doelen',
    zin: 'Elke dag drie doelen, elke week contracten en één seizoenspad dat voor iedereen gelijk is.',
    terug: 'Jij',
    zinKort: 'Drie doelen per dag en drie contracten per week.',
    meer: 'Vaste klant, seizoen en meer',
    nieuweDag: 'Nieuwe dag over',
    laden: 'Laden…',
    fout: 'Dit kwam niet binnen. Probeer het zo nog eens.',
    opnieuw: 'Opnieuw',
    voortgang: (v, n) => `${v} van ${n}`,
    xp: n => `${getal(n)} XP`,
    punten: n => `${getal(n)} ${meer(n, 'punt', 'punten')}`,
    plafond: (ruimte, plafond) => `Geld uit doelen, contracten en het seizoen is samen hooguit ${plafond} per week. Deze week kan er nog ${ruimte} bij.`,
    plafondVol: plafond => `Je hebt deze week de ${plafond} uit doelen al binnen. XP en punten krijg je gewoon, geld weer vanaf maandag.`,

    dag: {
      titel: 'Dagdoelen',
      sub: 'Drie per dag, voor iedereen gelijk.',
      vakken: { 1: 'Klussen', 2: 'Jouw focus', 3: 'Afwisseling' },
      eerder: 'Nog open van eerdere dagen',
      telt: 'Telt nog',
      ander: (v, n) => `Of de andere weg: ${v} van ${n}`,
      ophalen: 'Ophalen',
      opgehaald: 'Opgehaald',
      ruil: 'Ruilen',
      ruilVh: tekst => `Ruil het doel “${tekst}”`,
      ruilen: 'Zoeken…',
      ruilOver: n => (n >= 2 ? `Je kunt vandaag nog ${n} keer ruilen.` : n === 1 ? 'Je kunt vandaag nog één keer ruilen.' : 'Ruilen kan na de dagwissel weer.'),
      alle: 'Alle drie',
      alleZin: (geld, p) => `Haal alle drie op en je krijgt er ${geld} en ${p} bij.`,
      alleKlaar: 'De bonus voor alle drie heb je vandaag binnen.',
      alleKort: geld => (geld ? `Alle drie: ${geld} extra` : 'Alle drie: extra punten'),
      perDoel: (geld, xp) => `Per doel ${[geld, xp].filter(Boolean).join(' en ')}.`,
      focus: 'Focus voor je tweede doel',
      focusZin: 'Kies waar je tweede dagdoel over gaat. Het geldt vanaf de volgende dag.',
      focusNu: naam => `Nu: ${naam}`,
      focussen: { klussen: 'Klussen', autos: 'Auto’s', dealen: 'Dealen', familie: 'Familie', training: 'Training', wit: 'Wit geld' },
      meldGehaald: 'Dagdoel gehaald',
      meldFocus: naam => `Focus ${naam} geldt vanaf de volgende dag`,
      meldOpgehaald: geld => (geld ? `Opgehaald: ${geld} op je bank` : 'Opgehaald'),
      meldBonus: 'Alle drie binnen',
      meldBonusTekst: (geld, p) => (geld ? `Extra ${geld} op je bank en ${p}` : `Extra ${p}`),
      leeg: 'Er staan nu geen doelen klaar. Na de dagwissel krijg je er drie.',
      bijnaAf: 'Dagdoel bijna af',
      ophalenHud: 'Haal je dagdoel op',
      hudSub: (v, n) => `${v} van ${n}`
    },

    reeks: {
      titel: 'Vaste klant',
      dagen: n => `${getal(n)} ${meer(n, 'dag', 'dagen')}`,
      eenheid: n => meer(n, 'dag', 'dagen'),
      chip: n => `Vaste klant: ${getal(n)} ${meer(n, 'dag', 'dagen')}`,
      zin: 'Elke dag waarop je minstens één dagdoel haalt, telt mee.',
      vandaagJa: 'Vandaag telt al mee.',
      vandaagNee: 'Haal vandaag één dagdoel en je reeks groeit.',
      vrij: 'Vrije dagen deze week',
      vrijOver: n => (n >= 2 ? `Je hebt deze week nog ${n} vrije dagen.` : n === 1 ? 'Je hebt deze week nog één vrije dag.' : 'Je vrije dagen van deze week zijn op.'),
      vrijGebruikt: 'gebruikt',
      vrijOpen: 'nog vrij',
      uitleg: 'Iedereen heeft elke week 2 vrije dagen, van maandag tot maandag. Een vrije dag kost je niets. Sla je drie dagen in één week over, dan gaat je reeks door de helft. Nooit naar nul, en wat je al gekregen hebt, blijft van jou.',
      beste: n => `Je langste reeks: ${getal(n)} ${meer(n, 'dag', 'dagen')}`,
      volgende: (d, rest, wat) => `Nog ${getal(rest)} ${meer(rest, 'dag', 'dagen')} tot ${d} dagen: ${wat}`,
      alles: 'Je hebt alle beloningen van de reeks gehaald.',
      mijlpalen: 'Beloningen',
      soorten: { boost: 'extra XP', kleur: 'kleurvariant', geld: 'wit geld', kleding: 'zeldzaam kledingstuk', titel: 'titel en rand' },
      binnen: 'binnen'
    },

    boost: {
      titel: 'Extra XP',
      zin: '25% meer XP uit klussen, 30 minuten lang.',
      loopt: 'Extra XP loopt nog',
      knop: 'Extra XP aanzetten',
      starten: 'Starten…',
      voorraad: 'Je hebt er nog',
      reeks: n => `${n} uit je reeks`,
      lid: n => `${n} van je lidmaatschap, vandaag`,
      geen: 'Je hebt nu geen extra XP over. Met 3 dagen op rij krijg je er elke week één keer bij.',
      meld: 'Extra XP staat aan: 30 minuten 25% meer',
      chip: 'Extra XP'
    },

    contract: {
      titel: 'Contracten',
      zin: 'Elke maandag vijf aanbiedingen. Je neemt er drie aan.',
      gekozen: (g, m) => `${g} van ${m} gekozen`,
      delenKlaar: (k, n) => `${k} van ${n} klaar`,
      jouw: 'Jouw contracten',
      aanbod: 'Aanbod van deze week',
      neem: 'Aannemen',
      neemVh: naam => `Neem het contract ${naam} aan`,
      vol: 'Je hebt deze week al drie contracten. Maandag om 05:00 staat er nieuw aanbod.',
      weekEind: 'Nieuw aanbod over',
      loopt: 'Loopt nog',
      door: 'Liep door van vorige week',
      af: 'Klaar',
      ophalen: 'Ophalen',
      opgehaald: 'Opgehaald',
      uitleg: 'Niet af aan het eind van de week? Dan loopt het een week door en hou je je voortgang. Daarna vervalt het, zonder straf.',
      bonus: 'Alle drie af: 40 seizoenspunten extra.',
      leegJouw: 'Je hebt deze week nog geen contract. Kies er hieronder een.',
      rep: 'Je naam bij de opdrachtgevers',
      repN: n => `${n} ${meer(n, 'contract', 'contracten')}`,
      meldGekozen: naam => `Contract aangenomen: ${naam}`,
      meldOpgehaald: naam => `Contract ${naam} opgehaald`
    },

    gebeurt: {
      titel: 'Gebeurtenissen',
      zin: 'Wat er nu anders is in de stad, en wat eraan komt.',
      nu: 'Nu bezig',
      straks: 'Komt eraan',
      nog: 'nog',
      begint: 'begint over',
      leeg: 'Op dit moment is er niets bijzonders. Kleine gebeurtenissen zie je hier 6 uur van tevoren.'
    },

    seizoen: {
      titel: 'Seizoenspad',
      label: 'Seizoen',
      week: (w, n) => `Week ${w} van ${n}`,
      eind: 'eindigt over',
      trede: (t, n) => `Trede ${t} van ${n}`,
      van: n => `van ${n} treden`,
      punten: n => `${getal(n)} ${meer(n, 'punt', 'punten')}`,
      tot: rest => `Nog ${getal(rest)} ${meer(rest, 'punt', 'punten')} tot de volgende trede`,
      vol: 'Je hebt het hele pad gehaald.',
      volgende: (t, wat) => `Volgende beloning: trede ${t}, ${wat}`,
      gelijk: 'Eén pad voor iedereen, en er is niets te koop. Na het seizoen blijft alles wat je hebt gewoon staan.',
      hoe: 'Punten krijg je voor dagdoelen (10 per doel en 10 voor alle drie) en voor contracten (60 per stuk en 40 extra voor alle drie).',
      inhaal: 'Je loopt achter op het schema. Tot je bij bent, krijg je dubbele punten.',
      inhaalKort: '×2',
      ophalen: n => (n === 1 ? 'Haal 1 trede op' : `Haal ${n} treden op`),
      bezig: 'Ophalen…',
      soorten: { geld: 'wit geld', kleding: 'kledingstuk', kleur: 'kleurvariant', rand: 'rand', titel: 'seizoenstitel' },
      tredeVh: (t, wat, stand) => `Trede ${t}, ${wat}, ${stand}`,
      standen: { open: 'nog niet gehaald', klaar: 'gehaald, nog op te halen', binnen: 'opgehaald' },
      meld: n => `Opgehaald: ${n} ${meer(n, 'trede', 'treden')}`,
      volgendeSeizoen: (naam) => `Daarna begint ${naam}`
    },

    blok: {
      titel: 'Dagdoelen',
      nieuw: 'nieuw over',
      alle: 'Alle doelen',
      boost: 'Extra XP nog'
    }
  };
});
