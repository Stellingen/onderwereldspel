// Ontwerpgetallen van het casino (07-casino.md versie 2). Bij de bouw wordt dit `gedeeld/casino/casino-data.js`; tot dan is
// dit de bron voor de rekenscripts. Alles in hele getallen waar het de uitkomst bepaalt: gewichten als hele getallen, kansen
// per 1.000, slotuitbetalingen in honderdsten van de totale inzet (h). Inzet altijd in hele euro's, uitbetaling in centen:
// inzet €e met uitbetaling h geeft precies e × h cent, dus nooit afronden bij slots, kraslot, roulette en baccarat.
// U = uurinkomen en I = daginkomen van de rang (ontwerp 01: U = 60 × W, I = 1.000 × W).
const LIJNEN_VIS=[[1,1,1,1,1],[2,2,2,2,2],[0,0,0,0,0],[3,3,3,3,3],[0,1,2,1,0],[3,2,1,2,3],[1,2,3,2,1],[2,1,0,1,2],[0,1,1,1,0],[3,2,2,2,3],
 [1,0,0,0,1],[2,3,3,3,2],[1,2,2,2,1],[2,1,1,1,2],[0,0,1,2,3],[3,3,2,1,0],[1,1,0,1,1],[2,2,3,2,2],[0,1,0,1,0],[3,2,3,2,3]];
const LIJNEN_DRAAK=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[1,0,1,2,1],
 [1,2,1,0,1],[0,1,1,1,0],[2,1,1,1,2],[0,1,0,1,0],[2,1,2,1,2],[1,1,0,1,1],[1,1,2,1,1],[0,0,2,0,0],[2,2,0,2,2],[0,2,0,2,0]];
module.exports={
 grenzen:{rtpMin:.94,rtpMax:.996,slotDoel:.96,slotBand:.0005},   // elk spel en elke inzetsoort 94% tot 99,6%; slots 96,00 ± 0,05 (exact)

 // ---------------------------------------------------------------- limieten (advies 10, besluit 6), K = lidK
 limieten:{lidK:[1,1.25,1.5],maxUitU:25,dagWinstI:1,dagVerliesI:2,eigenVerliesStandaardI:.5,minInzetU:.0005,
  ladder:[1,2,5,10,20,25,50,100,200,250,500],                     // × 10ⁿ, hele euro's
  g:{suikerbaron:.005,visdief:.005,draak:.005,hoogvlieger:.01,mijnenveld:.005,kraslot:.005,roulette:.025,blackjack:.05,bijzet:.005,
     baccarat:.05,baccaratGelijk:.005,videopoker:.02,holdem:.02},
  maxMult:{suikerbaron:5000,visdief:10000,draak:2000,hoogvlieger:1000,mijnenveld:5000,kraslot:1000,roulette:36,blackjack:8,bijzet:101,
     baccarat:2,baccaratGelijk:10,videopoker:800,holdem:105},
  rondesPerUur:{suikerbaron:2400,visdief:2400,draak:2400,hoogvlieger:900,mijnenveld:1800,kraslot:1800,roulette:900,blackjack:450,
     baccarat:700,videopoker:700,holdem:450},                       // snelste spel dat de regels toelaten (rem, tempo)
  minRondeMs:{alles:1000,hoogvlieger:4000,mijnenveld:2000},
  automatisch:25},

 // ---------------------------------------------------------------- slots
 slots:{
  suikerbaron:{kolommen:6,rijen:5,min:8,
   symbolen:[
    {id:'drop',n:'Drop',w:230,h:[46,109,273,728],hb:[66,157,393,1048]},
    {id:'zuurtje',n:'Zuurtje',w:210,h:[73,146,364,910],hb:[105,210,524,1310]},
    {id:'spek',n:'Spekje',w:190,h:[91,182,546,1457],hb:[131,262,786,2097]},
    {id:'gombeer',n:'Gombeer',w:160,h:[146,273,728,1821],hb:[210,393,1048,2621]},
    {id:'zuurstok',n:'Zuurstok',w:135,h:[182,364,1093,2731],hb:[262,524,1572,3931]},
    {id:'bonbon',n:'Bonbon',w:110,h:[273,546,1457,3642],hb:[393,786,2097,5242]},
    {id:'donut',n:'Donut',w:85,h:[364,910,2185,5463],hb:[524,1310,3145,7862]},
    {id:'wafel',n:'Stroopwafel',w:65,h:[546,1457,3642,9104],hb:[786,2097,5242,13104]},
    {id:'pot',n:'Snoeppot',w:45,h:[1457,3642,9104,21851],hb:[2097,5242,13104,31450]}],
   lolly:{w:21,wBonus:24,betaalt:{4:300,5:500,6:10000}},
   bal:{w:100,waarden:[[2,30000],[3,23000],[4,17000],[5,13000],[6,9000],[8,7000],[10,5500],[12,3500],[15,2500],[20,1600],[25,1000],
    [50,400],[100,160],[250,60],[500,25],[1000,15]]},
   gratis:{start:10,erbij:5,erbijBij:3,trigger:4},koopPrijs:102,maxWin:5000,maxSpins:300},
  visdief:{rollen:5,rijen:4,lijnen:LIJNEN_VIS,
   symbolen:[
    {id:'dobber',n:'Dobber',w:3000,h:[90,339,1355],hb:[81,304,1215]},
    {id:'haak',n:'Haak',w:3000,h:[90,339,1355],hb:[81,304,1215]},
    {id:'blik',n:'Wormen',w:2700,h:[113,452,1806],hb:[101,405,1620]},
    {id:'molen',n:'Molen',w:2500,h:[113,564,2258],hb:[101,506,2025]},
    {id:'net',n:'Visnet',w:2300,h:[135,677,2709],hb:[121,608,2430]},
    {id:'koffer',n:'Koffer',w:1300,h:[339,1355,5645],hb:[304,1215,5063]},
    {id:'boot',n:'Speedboot',w:1000,h:[452,2032,9032],hb:[405,1823,8100]},
    {id:'hengel',n:'Hengel',w:800,h:[677,3387,15805],hb:[608,3038,14175]},
    {id:'vis',n:'Vis',w:1400,h:[226,903,3387],hb:[203,810,3038]}],
   wildBetaaltAls:7,boei:77,koop:{prijs:74,p:77},
   bonus:{visW:5000,wild:[188,179,160,135],rondeX:[1,2,3,10],perRonde:4,start:{3:10,4:12,5:15},nieuweRonde:10,
    // [waarde in h, gewicht, gewicht per ronde 1-4 voor de grote vissen]
    vissen:[[50,30000],[100,26000],[200,20000],[300,14000],[500,11000],[1000,7000],[1500,4000],[2500,2200],[5000,1000],
     [10000,600,[600,900,1500,3000]],[25000,120,[120,216,360,960]],[50000,30,[30,60,120,900]],[100000,8,[8,16,40,1600]]]},
   maxWin:10000,maxSpins:300},
  draak:{rollen:5,rijen:3,lijnen:LIJNEN_DRAAK,
   symbolen:[
    {id:'koekje',n:'Gelukskoekje',w:30,cw:160,h:[68,205,685],hb:[23,68,228]},
    {id:'stokjes',n:'Eetstokjes',w:30,cw:160,h:[68,205,685],hb:[23,68,228]},
    {id:'theepot',n:'Theepot',w:27,cw:150,h:[86,257,856],hb:[28,85,284]},
    {id:'jade',n:'Jade',w:25,cw:140,h:[86,342,1027],hb:[28,114,341]},
    {id:'waaier',n:'Waaier',w:15,cw:100,h:[171,685,2055],hb:[57,228,683]},
    {id:'lantaarn',n:'Lantaarn',w:12,cw:80,h:[257,1027,3425],hb:[85,341,1138]},
    {id:'kat',n:'Gelukskat',w:9,cw:60,h:[342,1370,5137],hb:[114,455,1706]},
    {id:'draak',n:'Draak',w:6,cw:40,h:[514,2569,10274],hb:[171,853,3413]}],
   parel:{w:5,cw:22},gong:{p:160,cw:30},
   gratis:{start:10,erbij:3,gongBuiten:200},
   munt:{q:115,trigger:6,spins:3,pk:[75,75,75,75,75,75,75,75,75,75,75,70,60,40,5]},
   // [waarde in h, gewicht, naam]; Mini 10×, Minor 25×, Major 100×; Mega (alle 15 vakjes) 2.000×
   munten:[[100,3000],[200,2400],[300,1700],[400,1200],[500,900],[800,550],[1000,400],[1500,220],[2000,140],[2500,90],[5000,20],
    [1000,70,'mini'],[2500,20,'minor'],[10000,3,'major']],
   mega:2000,maxWin:2000,maxSpins:200,koop:{fs:53,munten:40}}},

 // ---------------------------------------------------------------- snel
 mijnenveld:{rtp:97,maxMult:5000,bommen:[1,24]},                    // vermenigvuldiger = 0,97 / P(k veilig), exact als breuk
 hoogvlieger:{rtp:97,max:100000,groei:.12,minUit:101,venster:{min:150,max:500,plus:80}},   // knalpunt in honderdsten
 kraslot:{prijzen:[[1,12000],[2,10000],[5,2400],[10,600],[20,150],[100,30],[1000,1]],noemer:60000,hoog:[20,100,1000]},

 // ---------------------------------------------------------------- tafels
 roulette:{laPartage:true},
 blackjack:{perfectPairs:{perfect:27,kleur:12,gemengd:6},eenentwintigPlus3:{drieGelijkKleur:100,straatKleur:40,drieGelijk:30,straat:10,kleur:5}},
 baccarat:{bankUitbetaling:.95,gelijkspel:9},
 videopoker:{tabel:{royal:800,straatKleur:50,carre:25,fullHouse:9,kleur:6,straat:4,drieGelijk:3,tweePaar:2,boerenOfBeter:1}},
 holdem:{ante:{royal:100,straatKleur:20,carre:10,fullHouse:3,kleur:2,rest:1},dealerVanaf:'paar vieren',meespelen:2,
  referentieHuisvoordeel:.0216},                                    // per ante, beste keuze (Wizard of Odds, exact)

 // ---------------------------------------------------------------- gratis
 // rad: 20 gelijke vakken; waarde in U. 'kraslot' = gratis kraslot van 0,02 U; 'goud' = bonusrad met 10 gelijke vakken
 rad:{vakken:[[.05,9],[.1,5],[.25,2],['kraslot',2],[.5,1],['goud',1]],bonus:[[.5,8],[2,1],[10,1]],kraslotInzet:.02},
 uitdaging:{kraslotInzet:.02,punten:20},
};
