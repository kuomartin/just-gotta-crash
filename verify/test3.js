"use strict";
const {exact,exactSetup,polyK,rectAt,L}=require("./exact.js");
const {DEFAULT,clone,geometry,mkVeh,simulate,overlap}=L;
let seed=777;const rnd=(a,b)=>{seed=(seed*1103515245+12345)%2147483648;return a+(b-a)*seed/2147483648;};
function pointIn(P,q){for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];if((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])<-1e-12)return false;}return true;}
function intervals(f,a,b,N,iters){const xs=[],ys=[];for(let i=0;i<=N;i++){const x=a+(b-a)*i/N;xs.push(x);ys.push(f(x));}
  const cuts=[];for(let i=1;i<=N;i++)if(ys[i]!==ys[i-1]){let lo=xs[i-1],hi=xs[i];for(let k=0;k<iters;k++){const m=(lo+hi)/2;if(f(m)===ys[i-1])lo=m;else hi=m;}cuts.push((lo+hi)/2);}
  return cuts;}
const f6=a=>a.map(x=>x.toFixed(4)).join("…")||"不撞";
console.log("θ      K頂點  SAT不一致 | 不反應：閉式 dt 區間 / 模擬        | 雙方看到後煞車：解析 / 模擬");
for(const th of [20,45,60,76,89,89.99,90,90.01,91,105,120,160]){
  const s=clone(DEFAULT);s.B.theta=th;
  const G=geometry(s),m=mkVeh(s.m,G.dB,G.C,0,G.uEm),p0=mkVeh(s.p,G.dA,G.C,0,G.uEp);
  const K=polyK(m,p0);let bad=0;
  const R=Math.max(...K.map(q=>Math.max(Math.abs(q[0]),Math.abs(q[1]))))*1.3;
  for(let i=0;i<50000;i++){const a=rnd(-R,R),b=rnd(-R,R);if(pointIn(K,[a,b])!==overlap(rectAt(m,a),rectAt(p0,b)))bad++;}
  const e=exact(m,p0); // 警車不反應：Ψ(dt)=Ψ₀+dt
  const cf=e.lo<=e.hi?[-e.hi,-e.lo]:[];
  const sim=intervals(d=>{const w=clone(s);w.dt=d;return simulate(w).contact!==null;},-3,3,600,16);
  const b2=clone(s);Object.assign(b2.m,{trig:"sight",act:"brake",delay:1.0,dec:5});Object.assign(b2.p,{trig:"sight",act:"brake",delay:1.0,dec:7});b2.m.v=50;b2.p.v=70;
  const sB=intervals(d=>{const w=clone(b2);w.dt=d;return simulate(w).contact!==null;},-3,3,600,16);
  const eB=intervals(d=>{const w=clone(b2);w.dt=d;const X=exactSetup(w);return exact(X.m,X.p).hit;},-3,3,600,50);
  console.log(`${String(th).padEnd(6)} ${String(K.length).padEnd(5)} ${String(bad).padEnd(8)} | ${f6(cf).padEnd(15)} / ${f6(sim).padEnd(15)} | ${f6(eB).padEnd(15)} / ${f6(sB)}`);
}
