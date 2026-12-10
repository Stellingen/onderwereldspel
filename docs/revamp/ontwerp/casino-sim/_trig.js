const crypto=require('crypto');const Z=require('/home/claude/onderwereldspel/public/js/zoet.js');
let buf=new Uint32Array(0),i=0;const r=()=>{if(i>=buf.length){buf=new Uint32Array(crypto.randomBytes(4*65536).buffer);i=0}return buf[i++]/4294967296};
const {maak}=require('./rng');const tests=[['crypto',r],['sfcA',maak('a1')],['sfcB',maak('b2')]];
for(const [n,rng] of tests){let t=0;const N=3e6;for(let k=0;k<N;k++)if(Z.spin(rng,{vip:0,k:1}).trigger)t++;console.log(n,N/t,t)}
