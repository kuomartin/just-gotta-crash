"use strict";
const {exact,exactSetup,L}=require("./exact.js");
const {DEFAULT,clone,simulate}=L;
function intervals(f,a,b,N,iters){const xs=[],ys=[];for(let i=0;i<=N;i++){const x=a+(b-a)*i/N;xs.push(x);ys.push(f(x));}
  const cuts=[];for(let i=1;i<=N;i++)if(ys[i]!==ys[i-1]){let lo=xs[i-1],hi=xs[i];for(let k=0;k<iters;k++){const m=(lo+hi)/2;if(f(m)===ys[i-1])lo=m;else hi=m;}cuts.push((lo+hi)/2);}
  return cuts;}
for(const [dm,dp] of [[1.0,1.0],[0.75,0.75],[1.6,1.0]]){
  const base=clone(DEFAULT);Object.assign(base.m,{trig:"sight",act:"brake",delay:dm,dec:5});Object.assign(base.p,{trig:"sight",act:"brake",delay:dp,dec:7});
  const fs=d=>{const w=clone(base);w.dt=d;return simulate(w).contact!==null;};
  const fe=d=>{const w=clone(base);w.dt=d;const X=exactSetup(w);return exact(X.m,X.p).hit;};
  const S=intervals(fs,-3,3,600,16),E=intervals(fe,-3,3,600,50);
  console.log(`雙方看到後煞車（機車 ${dm} s/5、警車 ${dp} s/7，67.8/87.4 km/h）\n  模擬 ${S.map(x=>x.toFixed(6)).join(" … ")}\n  解析 ${E.map(x=>x.toFixed(6)).join(" … ")}`);
}
