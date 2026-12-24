"use strict";
const {exact,exactSetup,polyK,rectAt,L}=require("./exact.js");
const {DEFAULT,clone,geometry,mkVeh,simulate,overlap}=L;
let seed=12345;const rnd=(a,b)=>{seed=(seed*1103515245+12345)%2147483648;return a+(b-a)*seed/2147483648;};
const pick=a=>a[Math.floor(rnd(0,a.length))];
function pointIn(P,q){for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];if((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])<-1e-12)return false;}return true;}

// 0. K 多邊形 vs 模擬器的 SAT 重疊檢查
{const s=clone(DEFAULT),G=geometry(s),m=mkVeh(s.m,G.dB,G.C,0,G.uEm),p=mkVeh(s.p,G.dA,G.C,s.dt,G.uEp);
 const K=polyK(m,p);let bad=0;
 for(let i=0;i<200000;i++){const a=rnd(-8,8),b=rnd(-8,8);if(pointIn(K,[a,b])!==overlap(rectAt(m,a),rectAt(p,b)))bad++;}
 console.log(`0. K 頂點數 ${K.length}；20 萬個隨機點與 SAT 不一致 ${bad} 個`);
 console.log("   K =",K.map(q=>`(${q[0].toFixed(3)},${q[1].toFixed(3)})`).join(" "));}

function randScenario(){
  const s=clone(DEFAULT);s.dt=rnd(-0.8,0.8);s.m.v=rnd(15,110);s.p.v=rnd(20,130);s.B.theta=rnd(50,110);
  for(const k of ["m","p"]){const q=s[k];q.trig=pick(["none","time","sight","sight"]);q.act=pick(["brake","brake","accel"]);
    q.delay=rnd(0,2);q.tt=rnd(-3,0.5);q.dec=rnd(1,9);q.acc=rnd(0.5,6);q.off=rnd(-1,1);}
  return s;
}
// 1. 隨機情境：模擬（1 ms 步進）vs 解析
{let n=0,hits=0,badA=0,badB=0,seeErr=0,both=0;const worst=[];
 for(let i=0;i<3000;i++){const s=randScenario();const R=simulate(s),sim=R.contact!==null;
   const ea=exact(R.V.m,R.V.p);                    // 1a：反應時刻取模擬器算的
   const X=exactSetup(s),eb=exact(X.m,X.p);        // 1b：反應時刻也用解析求
   n++;if(sim)hits++;if(isFinite(R.V.m.tr)&&isFinite(R.V.p.tr))both++;
   for(const k of ["m","p"]){const a=R.see[k],b=X.see[k]===undefined?null:X.see[k];
     if((a===null)!==(b===null)) seeErr=Infinity; else if(a!==null) seeErr=Math.max(seeErr,Math.abs(a-b));}
   if(ea.hit!==sim){badA++;worst.push(Math.min(Math.abs(ea.lo),Math.abs(ea.hi)));}
   if(eb.hit!==sim)badB++;}
 console.log(`1. ${n} 個隨機情境（${hits} 撞，${both} 個雙方都有反應）`);
 console.log(`   1a 反應時刻沿用模擬：判定不一致 ${badA}；不一致者離邊界 ${worst.map(x=>(x*1000).toFixed(2)+" ms").join(", ")||"—"}`);
 console.log(`   1b 看到時刻也解析求：看到時刻最大差 ${seeErr.toExponential(2)} s；判定不一致 ${badB}`);}

// 2. 單一參數 dt 的會撞區間：模擬器作法（600 點掃描＋二分）vs 解析函數求根
function intervals(f,a,b,N,iters){const xs=[],ys=[];for(let i=0;i<=N;i++){const x=a+(b-a)*i/N;xs.push(x);ys.push(f(x));}
  const cuts=[];for(let i=1;i<=N;i++)if(ys[i]!==ys[i-1]){let lo=xs[i-1],hi=xs[i];for(let k=0;k<iters;k++){const m=(lo+hi)/2;if(f(m)===ys[i-1])lo=m;else hi=m;}cuts.push((lo+hi)/2);}
  return {start:ys[0],cuts};}
const CASES=[
  ["雙方都不反應（事故預設）",s=>{}],
  ["機車看到後煞車 1.6 s / 5",s=>{Object.assign(s.m,{trig:"sight",act:"brake",delay:1.6,dec:5});s.m.v=40;}],
  ["雙方看到後煞車 1.0 s",s=>{Object.assign(s.m,{trig:"sight",act:"brake",delay:1.0,dec:5});Object.assign(s.p,{trig:"sight",act:"brake",delay:1.0,dec:7});s.m.v=40;s.p.v=60;}],
  ["機車看到後煞車、警車看到後加速",s=>{Object.assign(s.m,{trig:"sight",act:"brake",delay:0.75,dec:6});Object.assign(s.p,{trig:"sight",act:"accel",delay:0.5,acc:3});s.m.v=45;s.p.v=60;}],
  ["雙方固定時刻煞車",s=>{Object.assign(s.m,{trig:"time",tt:-1.5,act:"brake",delay:0.5,dec:4});Object.assign(s.p,{trig:"time",tt:-1.2,act:"brake",delay:0.4,dec:6});}],
];
console.log("2. 會撞的 dt 區間（s）");
for(const [name,mod] of CASES){
  const base=clone(DEFAULT);mod(base);
  const fs=d=>{const w=clone(base);w.dt=d;return simulate(w).contact!==null;};
  const fe=d=>{const w=clone(base);w.dt=d;const X=exactSetup(w);return exact(X.m,X.p).hit;};
  let t0=performance.now();const S=intervals(fs,-3,3,600,16);const ts=performance.now()-t0;
  t0=performance.now();const E=intervals(fe,-3,3,600,50);const te=performance.now()-t0;
  const show=r=>(r.start?"−∞… ":"")+r.cuts.map(x=>x.toFixed(6)).join(" … ");
  const diff=S.cuts.length===E.cuts.length?Math.max(0,...S.cuts.map((x,i)=>Math.abs(x-E.cuts[i]))):NaN;
  console.log(`   ${name}\n     模擬：${show(S)}（${ts.toFixed(0)} ms）\n     解析：${show(E)}（${te.toFixed(0)} ms）  最大差 ${(diff*1000).toFixed(3)} ms`);
}

// 3. 反應時刻固定、警車不反應：dt 區間一步算出，不用任何搜尋
{const base=clone(DEFAULT);Object.assign(base.m,{trig:"time",tt:-1.0,act:"brake",delay:0.3,dec:5});
 const w=clone(base);w.dt=0;const G=geometry(w),m=mkVeh(w.m,G.dB,G.C,0,G.uEm),p=mkVeh(w.p,G.dA,G.C,0,G.uEp);m.tr=w.m.tt+w.m.delay;
 const e=exact(m,p); // Ψ(a,b;dt)=Ψ(a,b;0)+dt ⇒ 會撞 ⇔ dt ∈ [−maxΨ₀, −minΨ₀]
 const fs=d=>{const x=clone(base);x.dt=d;return simulate(x).contact!==null;};
 const S=intervals(fs,-3,3,600,16);
 console.log(`3. 機車固定時刻煞車：閉式 [${(-e.hi).toFixed(6)}, ${(-e.lo).toFixed(6)}]；模擬 ${S.cuts.map(x=>x.toFixed(6)).join(" … ")}`);}
