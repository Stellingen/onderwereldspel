// Snelle, zaaibare toevalsgenerator (sfc32) voor de simulaties. Niet voor de server: die gebruikt HMAC-SHA256 (zie 07-casino.md §4).
function hash(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}
 return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^=h>>>16)>>>0}}
function maak(zaad){const g=hash(String(zaad));let a=g(),b=g(),c=g(),d=g();
 const r=()=>{a>>>=0;b>>>=0;c>>>=0;d>>>=0;let t=(a+b)|0;a=b^b>>>9;b=c+(c<<3)|0;c=c<<21|c>>>11;d=d+1|0;t=t+d|0;c=c+t|0;return(t>>>0)/4294967296};
 for(let i=0;i<20;i++)r();return r}
module.exports={maak};
