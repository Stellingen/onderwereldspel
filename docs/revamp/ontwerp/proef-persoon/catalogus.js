// Kledingcatalogus voor ontwerp 06: maakt catalogus.json en de tabellen voor het ontwerp, en rekent de balans na.
// Draaien: node catalogus.js  (schrijft catalogus.json en catalogus.md naast dit bestand)
// Effecten (waarde = hoeveel "punten" één eenheid waard is; goed = positief):
//   kans  procentpunt slaagkans        buit  % meer buit          ink  % meer inkomen     xp   % meer XP
//   en    % snellere energie            cd    % kortere wachttijd  vl   % makkelijker vluchten  heat % minder hitte erbij
'use strict';
const fs=require('fs'),path=require('path');
const W={kans:2,buit:1,ink:1,xp:.8,en:.6,cd:.8,vl:.5,heat:.6};
const NAAM={kans:'kans',buit:'buit',ink:'inkomen',xp:'XP',en:'energie',cd:'wachttijd',vl:'vluchten',heat:'hitte'};
const CAP={kans:4,buit:12,ink:12,xp:10,en:15,cd:10,vl:20,heat:15};
const RAR={G:{n:'Gewoon',net:2},O:{n:'Ongewoon',net:3.5},Z:{n:'Zeldzaam',net:5},E:{n:'Episch',net:6.5},L:{n:'Legendarisch',net:8}};
const P0={G:120,O:300,Z:800,E:2000,L:5000};
// stijlen: twee hoofdeffecten (aandeel) en het themanadeel; set3/set5 = setbonus en setnadeel
const ST={
 grijs:{n:'Grijze muis',m:'Stille Willem',pr:[['heat',.6],['kans',.4]],nd:'buit',set3:{heat:4,buit:-2},set5:{heat:8,kans:1,buit:-4}},
 atleet:{n:'Atleet',m:'Kwiek, Zwaluw',pr:[['vl',.6],['en',.4]],nd:'ink',set3:{vl:6,ink:-2},set5:{vl:10,en:4,ink:-4}},
 patser:{n:'Patser',m:'Casa Bruno, Asfalt, Dukaat',pr:[['buit',.55],['ink',.45]],nd:'heat',set3:{buit:2,heat:-4},set5:{buit:4,ink:3,heat:-8}},
 zaken:{n:'Zakenman',m:'Maison Lupo, Tijdgenoot',pr:[['ink',.6],['xp',.4]],nd:'vl',set3:{ink:2,vl:-6},set5:{ink:4,xp:3,vl:-10}},
 tac:{n:'Tactisch',m:'IJzerkop',pr:[['kans',.6],['vl',.4]],nd:'en',set3:{kans:1,en:-4},set5:{kans:1,vl:6,en:-8}},
 nacht:{n:'Nachtvlinder',m:'Fluweel & Zn',pr:[['cd',.6],['xp',.4]],nd:'en',set3:{cd:2,en:-4},set5:{cd:4,xp:3,en:-8}},
 dief:{n:'Dievenpak',m:'Nachtwacht',pr:[['kans',.5],['heat',.5]],nd:'xp',set3:{heat:3,xp:-3},set5:{kans:1,heat:5,xp:-5}},
 vechter:{n:'Straatvechter',m:'Kade 13',pr:[['en',.5],['buit',.5]],nd:'heat',set3:{en:4,heat:-3},set5:{en:6,buit:2,heat:-6}},
 werk:{n:'Werkvolk',m:'Grachtwerk',pr:[['cd',.55],['buit',.45]],nd:'vl',set3:{cd:2,vl:-4},set5:{cd:3,buit:2,vl:-8}}};
const SLOTS=['hoofd','gezicht','nek','bovenlijf','jas','handen','pols','ring','broek','schoenen'];
// [plek, id, naam, stijl, zeldzaamheid, rang, snit, kleurvarianten]
const L=`
hoofd|pet|Zwarte pet, klep laag|grijs|G|0|pet|4
hoofd|muts|Gebreide muts|grijs|G|1|beanie|6
hoofd|kadecap|Kade 13 cap|vechter|G|0|pet|5
hoofd|zwaluwband|Zwaluw zweetband|atleet|G|1|band|5
hoofd|zbeanie|Nachtwacht beanie|dief|O|3|beanie|2
hoofd|bucket|Vissershoedje|werk|O|4|bucket|4
hoofd|helm|Motorhelm met donker vizier|atleet|Z|7|helm|3
hoofd|skimask|Skimasker|dief|Z|8|skimasker|2
hoofd|tacpet|IJzerkop pet met nachtkijker|tac|Z|10|pet|2
hoofd|snapback|Snapback met gouden logo|patser|O|3|pet|4
hoofd|baret|Fluwelen baret|nacht|Z|9|baret|4
hoofd|borsalino|Borsalino|zaken|E|12|gleufhoed|3
hoofd|bontmuts|Bontmuts|patser|E|14|bontmuts|2
hoofd|lupohoed|Gleufhoed van Maison Lupo|zaken|L|17|gleufhoed|2
gezicht|leesbril|Leesbril met dun montuur|zaken|G|1|bril|4
gezicht|mondkap|Zwart mondkapje|grijs|G|0|mondkap|3
gezicht|sportbril|Kwiek sportbril|atleet|O|4|sportbril|4
gezicht|piloot|Pilotenzonnebril|patser|O|5|zonnebril|4
gezicht|nekwarmer|Nachtwacht nekwarmer|dief|O|5|nekwarmer|2
gezicht|grill|Gouden grill|patser|Z|9|grill|2
gezicht|clubbril|Ronde clubbril|nacht|Z|8|zonnebril|4
gezicht|veiligheid|Grachtwerk veiligheidsbril|werk|G|2|veiligheidsbril|2
gezicht|tacbril|IJzerkop schietbril|tac|E|13|sportbril|2
gezicht|diagrill|Diamanten grill|patser|L|18|grill|1
nek|kruisje|Klein kruisje van je oma|grijs|G|0|ketting|2
nek|bandana|Bandana|vechter|G|1|sjaal|6
nek|zilver|Zilveren schakelketting|patser|G|2|ketting|1
nek|das|Zijden das|zaken|O|4|das|8
nek|tackoord|Paracord-koord|tac|O|5|ketting|3
nek|dogtag|Hondenpenning|vechter|O|4|ketting|2
nek|sjaal|Kasjmier sjaal|zaken|Z|9|sjaal|5
nek|vlinder|Vlinderdas van zijde|nacht|Z|10|vlinderdas|5
nek|goud|Gouden schakelketting|patser|Z|8|ketting|1
nek|cuban|Cubaanse schakel van Dukaat|patser|E|13|ketting|2
nek|medaillon|Medaillon met foto|grijs|E|12|ketting|2
nek|iced|Iced-out hanger|patser|L|17|ketting|1
bovenlijf|hemd|Wit hemd|vechter|G|0|hemd|3
bovenlijf|tee|Effen T-shirt|grijs|G|0|tee|8
bovenlijf|voetbal|Voetbalshirt nummer 10|atleet|G|1|tee|6
bovenlijf|werkshirt|Grachtwerk werkshirt|werk|G|1|overhemd|4
bovenlijf|hoodie|Kade 13 hoodie|vechter|O|2|hoodie|8
bovenlijf|zhoodie|Zwarte hoodie zonder logo|dief|O|3|hoodie|1
bovenlijf|polo|Piqué polo|zaken|O|3|polo|6
bovenlijf|tracktop|Noorderzon trainingsjack|atleet|O|4|tracktop|6
bovenlijf|col|Coltrui van merinowol|grijs|Z|7|col|6
bovenlijf|zijde|Zijden overhemd|nacht|Z|8|overhemd|6
bovenlijf|tacshirt|IJzerkop gevechtsshirt|tac|Z|9|tacshirt|3
bovenlijf|overhemd|Maatoverhemd met manchetknopen|zaken|Z|10|overhemd|5
bovenlijf|velours|Velours trainingsjack|patser|Z|8|tracktop|4
bovenlijf|kevlar|Kogelwerend vest onder je shirt|tac|E|13|vest|2
bovenlijf|satijn|Satijnen blouse|nacht|E|12|blouse|5
bovenlijf|designer|Designershirt van Casa Bruno|patser|E|14|tee|3
jas|spijkerjack|Spijkerjack|grijs|G|1|jack|3
jas|windjack|Kade 13 windjack|vechter|G|0|jack|5
jas|werkjas|Werkjas met reflectiestrepen|werk|O|3|jack|3
jas|bodywarmer|Grachtwerk bodywarmer|werk|O|4|bodywarmer|5
jas|bomber|Bomberjack|atleet|O|4|bomber|5
jas|leer|Leren jack|vechter|Z|7|leer|4
jas|tacvest|IJzerkop vest met vakken|tac|Z|9|tacvest|3
jas|lang|Lange zwarte jas|grijs|Z|10|trench|2
jas|trench|Trenchcoat|zaken|Z|9|trench|4
jas|colbert|Colbert met krijtstreep|zaken|Z|8|colbert|6
jas|clubjas|Fluwelen clubjas|nacht|E|12|colbert|5
jas|regenjas|Nachtwacht regenjas|dief|E|12|trench|2
jas|bont|Bontjas|patser|E|14|bontjas|3
jas|kroko|Krokodillenleren jas|patser|L|17|leer|2
jas|kasjmier|Kasjmier overjas van Maison Lupo|zaken|L|18|trench|3
jas|nachtwacht|Dievenoverall van Nachtwacht|dief|L|16|overall|1
handen|bokswraps|Bokswraps|vechter|G|1|wraps|4
handen|werkhand|Werkhandschoenen|werk|G|2|handschoen|3
handen|fietshand|Kwiek fietshandschoenen|atleet|O|4|handschoen|4
handen|lederhand|Dunne leren handschoenen|dief|O|5|handschoen|2
handen|tachand|IJzerkop handschoenen|tac|Z|9|handschoen|2
handen|kanthand|Kanten handschoenen|nacht|Z|10|handschoen|3
handen|rijhand|Autohandschoenen van hertenleer|zaken|E|13|handschoen|3
handen|goudhand|Handschoenen met gouden knokkels|patser|E|15|handschoen|1
pols|digitaal|Digitaal horloge met stopwatch|atleet|G|0|horloge|4
pols|stappen|Stappenteller|atleet|G|1|band|4
pols|armband|Leren armband|vechter|G|1|band|3
pols|duik|Stalen duikhorloge|grijs|O|4|horloge|3
pols|smart|Slim horloge|nacht|O|5|horloge|4
pols|tacwatch|IJzerkop veldhorloge|tac|Z|8|horloge|2
pols|chrono|Chronograaf van Tijdgenoot|zaken|Z|9|horloge|3
pols|zilverarm|Zilveren armband|grijs|Z|8|band|1
pols|tennis|Tennisarmband met steentjes|nacht|E|12|band|2
pols|president|Gouden presidentshorloge|zaken|E|14|horloge|2
pols|bangle|Gouden bangle|patser|E|13|band|1
pols|icedw|Iced-out horloge|patser|L|18|horloge|1
ring|trouw|Gladde trouwring|grijs|G|0|ring|2
ring|silicoon|Siliconen ring|atleet|G|1|ring|5
ring|duim|Stalen duimring|vechter|O|3|ring|1
ring|zegel|Zilveren zegelring|zaken|O|5|ring|2
ring|matring|Matzwarte ring|dief|Z|8|ring|1
ring|tacring|Titanium ring|tac|Z|9|ring|1
ring|onyx|Onyx clubring|nacht|Z|10|ring|1
ring|famring|Familiering|zaken|E|14|ring|1
ring|zwartdiamant|Ring met zwarte diamant|patser|L|18|ring|1
broek|spijker|Spijkerbroek|grijs|G|0|jeans|5
broek|jogging|Grijze joggingbroek|atleet|G|0|jogging|5
broek|werkbroek|Grachtwerk werkbroek|werk|G|1|cargo|3
broek|kort|Korte sportbroek|vechter|G|0|kort|5
broek|cargo|Cargobroek|tac|O|4|cargo|4
broek|zcargo|Zwarte cargobroek|dief|O|4|cargo|1
broek|trackbroek|Noorderzon trainingsbroek|atleet|O|3|jogging|6
broek|chino|Chino|grijs|O|3|pantalon|6
broek|velbroek|Velours broek|patser|O|4|jogging|4
broek|pantalon|Wollen pantalon|zaken|Z|8|pantalon|5
broek|leerbroek|Leren broek|nacht|Z|9|skinny|3
broek|tacbroek|IJzerkop broek met kniestukken|tac|Z|10|cargo|2
broek|witlinnen|Witte linnen broek van Casa Bruno|patser|E|13|pantalon|2
broek|lupobroek|Zijden pantalon van Maison Lupo|zaken|E|15|pantalon|3
schoenen|slippers|Badslippers met witte sokken|vechter|G|0|slipper|3
schoenen|gympen|Zachte zwarte gympen|dief|G|1|sneaker|1
schoenen|canvas|Canvas sneakers|grijs|G|0|sneaker|6
schoenen|werkschoen|Werkschoenen met stalen neus|werk|G|2|kist|2
schoenen|zwaluw|Zwaluw Tag|atleet|O|2|sneaker|6
schoenen|kisten|Legerkisten|vechter|O|3|kist|3
schoenen|instappers|Suède instappers|zaken|O|5|net|4
schoenen|kwiek|Kwiek Runner 9|atleet|Z|8|sneaker|5
schoenen|tackist|IJzerkop kisten|tac|Z|9|kist|2
schoenen|chelsea|Chelsea boots|nacht|Z|8|kist|4
schoenen|zstealth|Zwaluw Tag Stealth|dief|Z|9|sneaker|1
schoenen|hakken|Hakken met rode zool|nacht|E|12|hak|4
schoenen|asfalt|Asfalt Air Hi|patser|E|13|sneaker|3
schoenen|slang|Laarzen van slangenleer|patser|E|15|kist|2
schoenen|lupoloafer|Loafers van Maison Lupo|zaken|L|18|net|2
`.trim().split('\n').map(r=>{const [plek,id,naam,st,rar,rang,snit,var_]=r.split('|');return {plek,id,naam,st,rar,rang:+rang,snit,var:+var_}});

const round=(v,e)=>Math.max(1,Math.round(v));
const nice=p=>{const m=Math.pow(10,Math.floor(Math.log10(p))-1);return Math.round(p/m/5)*5*m};
const waarde=fx=>Object.entries(fx).reduce((s,[k,v])=>s+v*W[k],0);
// per stuk: bruto = netto + nadeel; nadeel ≈ 40% van bruto. Eén effect bij handen/ring, twee bij de rest.
L.forEach((o,i)=>{const S=ST[o.st],net=RAR[o.rar].net,bruto=net/0.62,nd=bruto-net;let pr=S.pr.slice();
  if(i%2)pr=[[pr[1][0],pr[0][1]],[pr[0][0],pr[1][1]]];          // afwisselen welk effect het grootst is
  if(o.plek==='handen'||o.plek==='ring')pr=[[pr[0][0],1]];
  const fx={};pr.forEach(([k,a])=>{fx[k]=(fx[k]||0)+round(bruto*a/W[k])});
  fx[S.nd]=-round(nd/W[S.nd]);
  // bijsturen tot de netto waarde in de band valt (±0,9)
  for(let t=0;t<6;t++){const n=waarde(fx);if(n>net+.9){const k=pr[0][0];if(fx[k]>1)fx[k]--;else fx[S.nd]--}else if(n<net-.9){fx[pr[0][0]]++}else break}
  o.fx=fx;o.netto=Math.round(waarde(fx)*10)/10;
  o.prijs=o.rar==='L'?null:nice(P0[o.rar]*Math.pow(1.38,o.rang));o.waardeL=o.rar==='L'?nice(P0.L*Math.pow(1.38,o.rang)):null});

// plafond: lineair tot de helft, daarboven half zo hard, nooit boven het plafond. Nadelen: zelfde vorm, nooit lager dan −plafond.
const zacht=(raw,cap)=>{const s=Math.sign(raw),a=Math.abs(raw),h=cap/2;return s*Math.min(cap,a<=h?a:h+(a-h)/2)};
function totaal(stukken,achter){const t={};const add=fx=>Object.entries(fx||{}).forEach(([k,v])=>{t[k]=(t[k]||0)+v});
  stukken.forEach(o=>add(o.fx));const n={};stukken.forEach(o=>{n[o.st]=(n[o.st]||0)+1});
  Object.entries(n).forEach(([st,c])=>{if(c>=5)add(ST[st].set5);else if(c>=3)add(ST[st].set3)});if(achter)add(achter);
  const e={};Object.keys(W).forEach(k=>{e[k]=zacht(t[k]||0,CAP[k])});return {ruw:t,eff:e}}
const score=e=>Object.entries(e).reduce((s,[k,v])=>s+v*W[k],0);

// 1. per effect: het hoogst haalbare (beste stuk per plek voor dat effect, plus beste set en beste achtergrond)
const ACH={straat:{vl:6,en:4,ink:-3},monteur:{buit:4,cd:2,xp:-4},student:{xp:6,buit:-3},bokser:{en:6,buit:2,cd:-4},barman:{cd:5,ink:2,en:-5},
  zakkenroller:{kans:1,heat:3,buit:-2},boekhouder:{ink:5,vl:-6},teler:{en:5,heat:3,cd:-3}};
const perEffect={};Object.keys(W).forEach(k=>{let ruw=0;SLOTS.forEach(sl=>{ruw+=Math.max(0,...L.filter(o=>o.plek===sl).map(o=>o.fx[k]||0))});
  const set=Math.max(0,...Object.values(ST).map(s=>s.set5[k]||0)),ach=Math.max(0,...Object.values(ACH).map(a=>a[k]||0));
  perEffect[k]={stukken:ruw,set,ach,ruw:ruw+set+ach,eff:zacht(ruw+set+ach,CAP[k])}});

// 2. beste complete outfit (zoeken: willekeurige start + steeds per plek het beste stuk, 300 starts)
let best=null;const perSlot=SLOTS.map(sl=>L.filter(o=>o.plek===sl));let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(let s=0;s<300;s++){let cur=perSlot.map(a=>a[Math.floor(rnd()*a.length)]);let sc=score(totaal(cur).eff),beter=true;
  while(beter){beter=false;for(let i=0;i<cur.length;i++)for(const o of perSlot[i]){const t=cur.slice();t[i]=o;const v=score(totaal(t).eff);if(v>sc+1e-9){sc=v;cur=t;beter=true}}}
  if(!best||sc>best.sc)best={sc,cur}}
const bestTot=totaal(best.cur);
// 3. de sterkste "één richting"-outfit: zoveel mogelijk buit
const maxEen=k=>{let cur=perSlot.map(a=>a.reduce((x,o)=>(o.fx[k]||0)>(x.fx[k]||0)?o:x));return totaal(cur)};

const fxTxt=fx=>Object.entries(fx).filter(([,v])=>v>0).map(([k,v])=>(k==='cd'||k==='heat'?'−':'+')+v+(k==='kans'?' ':'% ')+NAAM[k]).join(', ');
const ndTxt=fx=>Object.entries(fx).filter(([,v])=>v<0).map(([k,v])=>(k==='cd'||k==='heat'?'+':'−')+(-v)+(k==='kans'?' ':'% ')+NAAM[k]).join(', ');
const eur=p=>p==null?'beloning':'€ '+p.toLocaleString('nl-NL');
let md='| # | Plek | Stuk | Stijl | Zeldz. | Rang | Prijs | Bonus | Nadeel | Netto |\n|---|---|---|---|---|---|---|---|---|---|\n';
L.forEach((o,i)=>{md+=`| ${i+1} | ${o.plek} | ${o.naam} | ${ST[o.st].n} | ${RAR[o.rar].n} | ${o.rang} | ${eur(o.prijs)} | ${fxTxt(o.fx)} | ${ndTxt(o.fx)} | ${o.netto} |\n`});
md+='\n\nPer effect (ruw = stukken + set + achtergrond → effectief na plafond):\n\n| Effect | Stukken | Set | Achtergrond | Ruw | Plafond | Effectief |\n|---|---|---|---|---|---|---|\n';
Object.entries(perEffect).forEach(([k,v])=>{md+=`| ${NAAM[k]} | ${v.stukken} | ${v.set} | ${v.ach} | ${v.ruw} | ${CAP[k]} | ${Math.round(v.eff*10)/10} |\n`});
md+=`\nBeste outfit (zoeken over alle combinaties, score ${best.sc.toFixed(1)}): ${best.cur.map(o=>o.naam).join(' · ')}\nRuw: ${JSON.stringify(bestTot.ruw)}\nEffectief: ${JSON.stringify(Object.fromEntries(Object.entries(bestTot.eff).map(([k,v])=>[k,Math.round(v*10)/10])))}\n`;
['buit','ink','kans'].forEach(k=>{const t=maxEen(k);md+=`\nAlles op ${NAAM[k]}: ruw ${JSON.stringify(t.ruw)} → eff ${JSON.stringify(Object.fromEntries(Object.entries(t.eff).map(([a,v])=>[a,Math.round(v*10)/10])))}\n`});
const tel={};L.forEach(o=>{tel[o.plek]=(tel[o.plek]||0)+1});const telR={};L.forEach(o=>{telR[o.rar]=(telR[o.rar]||0)+1});
md+=`\nAantal: ${L.length} stukken, ${L.reduce((s,o)=>s+o.var,0)} kleurvarianten. Per plek ${JSON.stringify(tel)}. Per zeldzaamheid ${JSON.stringify(telR)}.\n`;
fs.writeFileSync(path.join(__dirname,'catalogus.md'),md);
fs.writeFileSync(path.join(__dirname,'catalogus.json'),JSON.stringify({gewicht:W,plafond:CAP,zeldzaamheid:RAR,stijlen:ST,achtergronden:ACH,stukken:L.map(({plek,id,naam,st,rar,rang,snit,var:v,fx,prijs})=>({plek,id,naam,st,rar,rang,snit,varianten:v,fx,prijs}))},null,1));
console.log(md.split('\n\nPer effect')[1]);
