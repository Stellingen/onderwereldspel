// Tafelspellen narekenen: blackjack (simulatie met basisstrategie), Perfect Pairs en 21+3 (exact), baccarat (exact),
// videopoker Jacks or Better 9/6 (exact, optimale strategie over alle 2.598.960 delingen), roulette (exact).
// Gebruik: node tafels.js [--snel]   (--snel = minder blackjackhanden)
const {maak}=require('./rng');
const P=require('./params');
const snel=process.argv.includes('--snel');
const uit={};

// ---------- Blackjack: 6 kaartspellen, nieuw geschud per hand, dealer staat op soft 17, kijkt bij aas/10,
// BJ 3:2, verdubbelen op elke 2 kaarten (ook na splitsen), één keer splitsen, azen één kaart, laat overgeven.
function bjStrategie(tot,soft,paar,up,kanD,kanS,kanSur){ // up: 2..11 (11 = aas). Geeft 'H','S','D','P','R'
 if(paar&&kanS){const v=paar;
  if(v===11||v===8)return 'P';
  if(v===9&&![7,10,11].includes(up))return 'P';
  if(v===7&&up<=7)return 'P';
  if(v===6&&up<=6)return 'P';
  if(v===4&&(up===5||up===6))return 'P';
  if((v===2||v===3)&&up<=7)return 'P';}
 if(kanSur&&!soft){if(tot===16&&up>=9&&paar!==8)return 'R';if(tot===15&&up===10)return 'R'}
 if(soft){
  if(tot>=19)return 'S';
  if(tot===18){if(kanD&&up>=3&&up<=6)return 'D';return up<=8?'S':'H'}
  if(tot===17)return kanD&&up>=3&&up<=6?'D':'H';
  if(tot===15||tot===16)return kanD&&up>=4&&up<=6?'D':'H';
  if(tot===13||tot===14)return kanD&&up>=5&&up<=6?'D':'H';
  return 'H'}
 if(tot>=17)return 'S';
 if(tot>=13)return up<=6?'S':'H';
 if(tot===12)return up>=4&&up<=6?'S':'H';
 if(tot===11)return kanD&&up<=10?'D':'H';
 if(tot===10)return kanD&&up<=9?'D':'H';
 if(tot===9)return kanD&&up>=3&&up<=6?'D':'H';
 return 'H'}
function waarde(h){let t=0,a=0;for(const c of h){t+=c;if(c===11)a++}while(t>21&&a){t-=10;a--}return {t,soft:a>0}}
function blackjack(n){const rng=maak('bj');const basis=[];for(let d=0;d<6;d++)for(let s=0;s<4;s++)for(let r=2;r<=14;r++)basis.push(r>=11&&r<=13?10:r===14?11:r);
 let som=0,som2=0;const schoen=basis.slice();
 for(let i=0;i<n;i++){let k=0;const trek=()=>{const j=k+Math.floor(rng()*(schoen.length-k));const c=schoen[j];schoen[j]=schoen[k];schoen[k]=c;k++;return c};
  const p=[trek()],d=[trek()];p.push(trek());d.push(trek());const up=d[0];
  const pBJ=waarde(p).t===21,dBJ=waarde(d).t===21;let res;
  if(pBJ||dBJ)res=pBJ&&dBJ?0:pBJ?1.5:-1;
  else{const handen=[{c:p,inz:1,klaar:false,azen:false}];let gesplitst=false;res=0;let opgegeven=false;
   for(let h=0;h<handen.length;h++){const H=handen[h];
    while(!H.klaar){const w=waarde(H.c);if(w.t>=21){H.klaar=true;break}
     const twee=H.c.length===2,paar=twee&&!gesplitst&&H.c[0]===H.c[1]?H.c[0]:0;
     const a=bjStrategie(w.t,w.soft,paar,up,twee,!!paar,twee&&!gesplitst&&handen.length===1);
     if(a==='R'){opgegeven=true;H.klaar=true;break}
     if(a==='S'){H.klaar=true;break}
     if(a==='D'){H.inz=2;H.c.push(trek());H.klaar=true;break}
     if(a==='P'){gesplitst=true;const z=H.c.pop();H.c.push(trek());const H2={c:[z,trek()],inz:1,klaar:false};handen.push(H2);
      if(z===11){H.klaar=true;H2.klaar=true}continue}
     H.c.push(trek())}}
   if(opgegeven)res=-.5;else{
    const levend=handen.some(H=>waarde(H.c).t<=21);let dt=waarde(d);
    if(levend)while(dt.t<17){d.push(trek());dt=waarde(d)}
    for(const H of handen){const pt=waarde(H.c).t;if(pt>21)res-=H.inz;else if(dt.t>21||pt>dt.t)res+=H.inz;else if(pt<dt.t)res-=H.inz}}}
  som+=res;som2+=res*res}
 const m=som/n,sd=Math.sqrt(som2/n-m*m);return {rtp:1+m,se:sd/Math.sqrt(n),n}}

// ---------- Perfect Pairs en 21+3, exact voor 6 kaartspellen (312 kaarten)
function sideBets(){const D=6,kaarten=[];for(let s=0;s<4;s++)for(let r=0;r<13;r++)kaarten.push({r,s});
 // Perfect Pairs: eerste twee kaarten van de speler
 const tot=311,pp=P.blackjack.perfectPairs;
 const pPerfect=(D-1)/tot,pKleur=D/tot,pGemengd=2*D/tot;
 const ppRtp=pPerfect*(pp.perfect+1)+pKleur*(pp.kleur+1)+pGemengd*(pp.gemengd+1);
 // 21+3: twee kaarten van de speler + open kaart van de dealer
 const t3=P.blackjack.eenentwintigPlus3;let ev=0,n=0;
 for(let a=0;a<52;a++)for(let b=0;b<52;b++)for(let c=0;c<52;c++){
  const w=D*(b===a?D-1:D)*(c===a&&c===b?D-2:(c===a||c===b)?D-1:D);if(w<=0)continue;
  const A=kaarten[a],B=kaarten[b],C=kaarten[c];const rs=[A.r,B.r,C.r].sort((x,y)=>x-y);
  const kleur=A.s===B.s&&B.s===C.s,drie=rs[0]===rs[2];
  const straat=(rs[0]+1===rs[1]&&rs[1]+1===rs[2])||(rs[0]===0&&rs[1]===1&&rs[2]===12);
  const u=drie&&kleur?t3.drieGelijkKleur:straat&&kleur?t3.straatKleur:drie?t3.drieGelijk:straat?t3.straat:kleur?t3.kleur:-1;
  ev+=w*(u<0?0:u+1);n+=w}
 return {perfectPairs:ppRtp,eenentwintigPlus3:ev/n}}

// ---------- Baccarat: 8 kaartspellen, vaste trekregels, bank 5% commissie, gelijkspel 9:1 (Speler/Bank bij gelijkspel terug)
function baccarat(){const dek=8,tel=[16*dek,4*dek,4*dek,4*dek,4*dek,4*dek,4*dek,4*dek,4*dek,4*dek];let totaal=52*dek;
 let pS=0,pB=0,pG=0;
 const c=tel.slice();
 function rec(kaarten,pr,diepte){if(diepte===6){uitslag(kaarten,pr);return}
  for(let v=0;v<10;v++){if(!c[v])continue;const q=c[v]/(totaal-diepte);c[v]--;kaarten.push(v);rec(kaarten,pr*q,diepte+1);kaarten.pop();c[v]++}}
 function uitslag(k,pr){let s=(k[0]+k[2])%10,b=(k[1]+k[3])%10;
  if(s<8&&b<8){let s3=-1;if(s<=5){s3=k[4];s=(s+s3)%10}
   let bTrekt;if(s3<0)bTrekt=b<=5;else{bTrekt=b<=2||(b===3&&s3!==8)||(b===4&&s3>=2&&s3<=7)||(b===5&&s3>=4&&s3<=7)||(b===6&&(s3===6||s3===7))}
   if(bTrekt)b=(b+(s3<0?k[4]:k[5]))%10}
  if(s>b)pS+=pr;else if(b>s)pB+=pr;else pG+=pr}
 rec([],1,0);const B=P.baccarat;
 return {speler:pS*2+pG,bank:pB*(1+B.bankUitbetaling)+pG,gelijk:pG*(B.gelijkspel+1),kansen:{speler:pS,bank:pB,gelijk:pG}}}

// ---------- Videopoker Jacks or Better 9/6: exacte optimale strategie
function videopoker(){const t0=Date.now();const C=[];for(let n=0;n<=52;n++){C.push([]);for(let k=0;k<=5;k++)C[n].push(k===0?1:n<k?0:(C[n-1]?C[n-1][k-1]+C[n-1][k]:0))}
 const tab=P.videopoker.tabel;
 function uitbetaling(h){const r=h.map(c=>c>>2).sort((a,b)=>a-b),s=h.map(c=>c&3);const kleur=s.every(x=>x===s[0]);
  const tel={};r.forEach(x=>tel[x]=(tel[x]||0)+1);const v=Object.values(tel).sort((a,b)=>b-a);
  const uniek=v.length===5;const straat=uniek&&(r[4]-r[0]===4||(r[4]===12&&r[3]===3));
  if(straat&&kleur)return r[0]===8&&r[4]===12?tab.royal:tab.straatKleur;
  if(v[0]===4)return tab.carre;if(v[0]===3&&v[1]===2)return tab.fullHouse;if(kleur)return tab.kleur;if(straat)return tab.straat;
  if(v[0]===3)return tab.drieGelijk;if(v[0]===2&&v[1]===2)return tab.tweePaar;
  if(v[0]===2){const p=+Object.keys(tel).find(k=>tel[k]===2);return p>=9?tab.boerenOfBeter:0}return 0}
 const T=[0,1,2,3,4,5].map(k=>new Float64Array(C[52][k]));
 const idx=sub=>{let i=0;for(let j=0;j<sub.length;j++)i+=C[sub[j]][j+1];return i};
 const h=[0,0,0,0,0];
 for(h[0]=0;h[0]<52;h[0]++)for(h[1]=h[0]+1;h[1]<52;h[1]++)for(h[2]=h[1]+1;h[2]<52;h[2]++)for(h[3]=h[2]+1;h[3]<52;h[3]++)for(h[4]=h[3]+1;h[4]<52;h[4]++){
  const p=uitbetaling(h);if(!p)continue;
  for(let m=0;m<32;m++){const sub=[];for(let j=0;j<5;j++)if(m>>j&1)sub.push(h[j]);T[sub.length][idx(sub)]+=p}}
 const noem=[0,1,2,3,4,5].map(k=>C[47][5-k]);let som=0,n=0;const f=new Float64Array(32);const pc=[];for(let m=0;m<32;m++){let c=0;for(let j=0;j<5;j++)c+=m>>j&1;pc.push(c)}
 let houdTel=new Array(6).fill(0);
 for(h[0]=0;h[0]<52;h[0]++)for(h[1]=h[0]+1;h[1]<52;h[1]++)for(h[2]=h[1]+1;h[2]<52;h[2]++)for(h[3]=h[2]+1;h[3]<52;h[3]++)for(h[4]=h[3]+1;h[4]<52;h[4]++){
  for(let m=0;m<32;m++){let i=0,j2=0;for(let j=0;j<5;j++)if(m>>j&1){j2++;i+=C[h[j]][j2]}f[m]=T[pc[m]][i]}
  for(let b=0;b<5;b++)for(let m=0;m<32;m++)if(!(m>>b&1))f[m]-=f[m|1<<b];
  let best=-1,bm=0;for(let m=0;m<32;m++){const ev=f[m]/noem[pc[m]];if(ev>best){best=ev;bm=m}}
  som+=best;n++;houdTel[pc[bm]]++}
 return {rtp:som/n,delingen:n,sec:(Date.now()-t0)/1000,houdt:houdTel.map(x=>x/n)}}

function roulette(){return {rtp:36/37}}

if(require.main===module){
 const nBJ=snel?400000:4000000;
 let t=Date.now();uit.blackjack=blackjack(nBJ);uit.blackjack.sec=(Date.now()-t)/1000;
 uit.sideBets=sideBets();uit.baccarat=baccarat();uit.roulette=roulette();
 uit.videopoker=videopoker();
 console.log(JSON.stringify(uit,null,1));
 require('fs').writeFileSync(__dirname+'/uit-tafels.json',JSON.stringify(uit,null,1));
}
module.exports={blackjack,sideBets,baccarat,videopoker,roulette};
