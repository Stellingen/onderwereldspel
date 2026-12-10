// Ontwerpgetallen van het casino (07-casino.md). Bij de bouw wordt dit `shared/casino/casino-data.js`; tot dan is dit de bron
// voor de simulaties. Bedragen in "× inzet" tenzij anders vermeld. U = referentie-uurinkomen van de rang (ontwerp economie).
module.exports={
 grenzen:{rtpMin:.94,rtpMax:.996,cashbackDeelMax:.5},  // elk spel en elke inzetsoort: 94% ≤ RTP ≤ 99,6%; cashback ≤ 50% van het huisvoordeel
 slots:{
  doel:.96,
  // ingevuld na kalibratie: gemiddelde van twee onafhankelijke runs (node slots.js --ijk en node alles.js), zie uit-alles.json
  suikerbaron:{basisK:1.0146,koopK:0.9813,koopPrijs:100},
  visdief:{basisK:1.0645,koopPrijs:67},
  draak:{basisK:1.0712,koopFs:53,koopMunten:42},
 },
 mines:{rtp:.97,bommen:[1,3,5,10,15,20,24],maxMult:5000},
 hoogvlieger:{rtp:.97,max:1000,groei:.12,minUit:1.01},   // m(t)=e^(0,12·t), t in seconden
 kraslot:{prijzen:[[1,.2],[2,1/6],[5,.04],[10,.01],[20,.0025],[100,.0005],[1000,1/60000]]},
 blackjack:{perfectPairs:{perfect:27,kleur:12,gemengd:6},eenentwintigPlus3:{drieGelijkKleur:100,straatKleur:40,drieGelijk:30,straat:10,kleur:5}},
 baccarat:{bankUitbetaling:.95,gelijkspel:9},
 videopoker:{tabel:{royal:800,straatKleur:50,carre:25,fullHouse:9,kleur:6,straat:4,drieGelijk:3,tweePaar:2,boerenOfBeter:1}},
 rad:{vakken:[[.05,.40],[.1,.25],[.25,.15],['kraslot',.12],[.5,.06],[2,.018],[10,.002]],kraslotInzet:.05}, // waarde in U
};
