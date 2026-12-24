"use strict";
// 用法：node verify/compare.js <舊版頁面> <新版頁面>
// 舊版逐步模擬（每 1 ms 檢查外框、每 10 ms 掃描視線）是基準；新版是解析判定
const fs=require("fs");
const load=(file,end,names)=>{const h=fs.readFileSync(file,"utf8"),a=h.indexOf('"use strict";'),b=h.indexOf(end);
  return new Function(h.slice(a,b)+`;return {${names}};`)();};
const O=load(process.argv[2],"// ---------- 可掃描的參數","DEFAULT,clone,simulate,impact");
const N=load(process.argv[3],"// ---------- 參數表單","DEFAULT,clone,analyze,impact,solveRow,anyHit,setP");
const {DEFAULT,clone}=N;
// 舊版用「車道＋車道內橫移」，新版用橫向位置：換算回舊版的欄位
function toOld(s){const o=clone(s);for(const k of ["m","p"]){const w=k==="m"?s.B.w:s.A.w,lane=Math.floor(s[k].pos/w)+1;o[k].lane=lane;o[k].off=(lane-0.5)*w-s[k].pos;}return o;}
const simOld=s=>O.simulate(toOld(s));
let seed=2024;const rnd=(a,b)=>{seed=(seed*1103515245+12345)%2147483648;return a+(b-a)*seed/2147483648;};
const pick=a=>a[Math.floor(rnd(0,a.length))];
const q=(xs,p)=>{if(!xs.length) return 0;const s=xs.slice().sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*s.length))];};

// 1. 隨機情境逐一比對
{let n=0,hits=0,both=0,bad=0,badT=0;const dC=[],dS=[],dG=[],near=[];let tOld=0,tNew=0;
 for(let i=0;i<3000;i++){
   const s=clone(DEFAULT);s.dt=rnd(-0.8,0.8);s.m.v=rnd(15,110);s.p.v=rnd(20,130);s.B.theta=rnd(30,150);
   for(const k of ["m","p"]){const v=s[k];v.trig=pick(["none","time","sight","sight"]);v.act=pick(["brake","brake","accel"]);
     v.delay=rnd(0,2);v.tt=rnd(-3,0.5);v.dec=rnd(1,9);v.acc=rnd(0.5,6);v.pos=rnd(v.W/2,(k==="m"?3.3:3.2)*3-v.W/2);}
   // 第二個遮蔽物：讓兩個遮蔽物之間出現短暫的可視窗
   if(rnd(0,1)<0.3) s.occ.push({name:"測試遮蔽物",on:true,pts:[[6.8,37],[8.8,37],[8.8,48],[6.8,48]]});
   let t=performance.now();const A=simOld(s);tOld+=performance.now()-t;
   t=performance.now();const B=N.analyze(s);tNew+=performance.now()-t;
   n++;if(B.contact!==null) hits++;if(isFinite(B.V.m.tr)&&isFinite(B.V.p.tr)) both++;
   for(const k of ["m","p"]) if((A.see[k]===null)!==(B.see[k]===null)) dS.push(Infinity); else if(A.see[k]!==null) dS.push(Math.abs(A.see[k]-B.see[k]));
   if((A.contact===null)!==(B.contact===null)){bad++;near.push(B.contact!==null?"新版撞":"舊版撞");continue;}
   if(B.contact!==null){dC.push(Math.abs(A.contact-B.contact));if(O.impact(A).type!==N.impact(B).type) badT++;}
   else dG.push(A.gap.d-B.gap.d);
 }
 console.log(`1. ${n} 個隨機情境：新版 ${hits} 撞，${both} 個雙方都有反應；平均耗時 舊 ${(tOld/n).toFixed(3)} ms、新 ${(tNew/n).toFixed(3)} ms`);
 console.log(`   判定不一致 ${bad} 個（${near.join("、")||"—"}）；撞擊型態不一致 ${badT} 個`);
 console.log(`   接觸時刻差：中位數 ${(q(dC,0.5)*1000).toFixed(3)} ms、最大 ${(q(dC,1)*1000).toFixed(3)} ms`);
 console.log(`   看到時刻差：最大 ${q(dS,1).toExponential(2)} s`);
 console.log(`   最近距離（舊 − 新）：最小 ${(q(dG,0)*100).toFixed(3)} cm、最大 ${(q(dG,1)*100).toFixed(3)} cm`);}
// 不一致的情境，找出離邊界多近：沿時間差微調，看舊版在多少 ms 內翻轉
{const s=clone(DEFAULT);void s;}

// 2. 一列的會撞區間：新版 solveRow vs 舊版 600 點掃描＋16 次二分
function oldRow(base,id,x0,x1){const w=clone(base),f=x=>{N.setP(w,id,x);return O.impact(simOld(w)).type;};
  const xs=[],ts=[];for(let i=0;i<=600;i++){const x=x0+(x1-x0)*i/600;xs.push(x);ts.push(f(x));}
  const cuts=[];for(let i=1;i<=600;i++) if(ts[i]!==ts[i-1]){let lo=xs[i-1],hi=xs[i];for(let k=0;k<16;k++){const m=(lo+hi)/2;if(f(m)===ts[i-1]) lo=m; else hi=m;}cuts.push([(lo+hi)/2,ts[i-1],ts[i]]);}
  return cuts;}
function newRow(base,id,x0,x1){const out=[];for(const g of N.solveRow(base,id,x0,x1,160)){if(g.l0!=="cut"&&g.x0>x0) out.push([g.x0,0,g.type]);out.push([g.x1,g.type,g.l1==="cut"?null:0]);}
  return out.filter(c=>c[2]!==undefined&&c[0]<x1).map((c,i,a)=>c[2]===null?[c[0],c[1],(a[i+1]||[])[1]]:c);}
const CASES=[
  ["事故預設，v機 67.8",s=>{}],
  ["事故預設，v機 40",s=>{s.m.v=40;}],
  ["機車看到後煞車 1.6 s/5，v機 40",s=>{Object.assign(s.m,{trig:"sight",delay:1.6,dec:5});s.m.v=40;}],
  ["雙方看到後煞車 1.0 s",s=>{Object.assign(s.m,{trig:"sight",delay:1.0,dec:5});Object.assign(s.p,{trig:"sight",delay:1.0,dec:7});}],
  ["機車固定時刻煞車（閉式）",s=>{Object.assign(s.m,{trig:"time",tt:-1.0,delay:0.3,dec:5});}],
  ["雙方固定時刻煞車",s=>{Object.assign(s.m,{trig:"time",tt:-1.5,delay:0.5,dec:4});Object.assign(s.p,{trig:"time",tt:-1.2,delay:0.4,dec:6});}],
];
console.log("2. 時間差 −1.5～1.5 s 一列的邊界（s）：舊 / 新");
for(const [name,mod] of CASES){const b=clone(DEFAULT);mod(b);
  let t=performance.now();const A=oldRow(b,"dt",-1.5,1.5),ta=performance.now()-t;
  t=performance.now();const Bn=newRow(b,"dt",-1.5,1.5),tb=performance.now()-t;
  const fmt=a=>a.map(c=>`${c[0].toFixed(5)}(${c[1]}→${c[2]})`).join(" ")||"不撞";
  const d=A.length===Bn.length?Math.max(0,...A.map((c,i)=>Math.abs(c[0]-Bn[i][0])))*1000:NaN;
  console.log(`   ${name}\n     舊 ${fmt(A)}（${ta.toFixed(0)} ms）\n     新 ${fmt(Bn)}（${tb.toFixed(0)} ms）  最大差 ${isNaN(d)?"段數不同":d.toFixed(3)+" ms"}`);}

// 3. 機車安全速度上限表
{const DL=[0,0.5,0.75,1.0,1.6,2.0],DC=[3,5,6.17,7];
 const table=safe=>DL.map(dl=>DC.map(dc=>{let lo=5,hi=150;if(!safe(lo,dl,dc)) return "<5";if(safe(hi,dl,dc)) return ">150";for(let k=0;k<9;k++){const m=(lo+hi)/2;if(safe(m,dl,dc)) lo=m; else hi=m;}return Math.floor(lo);}));
 const w=clone(DEFAULT);w.m.trig="sight";w.m.act="brake";
 const oldSafe=(v,dl,dc)=>{w.m.v=v;w.m.delay=dl;w.m.dec=dc;for(let d=-3;d<=3.0001;d+=0.04){w.dt=d;if(simOld(w).contact!==null) return false;}return true;};
 const newSafe=(v,dl,dc)=>{w.m.v=v;w.m.delay=dl;w.m.dec=dc;return !N.anyHit(w,"dt",-3,3,150);};
 let t=performance.now();const A=table(oldSafe),ta=performance.now()-t;t=performance.now();const Bt=table(newSafe),tb=performance.now()-t;
 console.log(`3. 安全速度上限（km/h）舊 ${(ta/1000).toFixed(1)} s、新 ${(tb/1000).toFixed(1)} s`);
 DL.forEach((dl,i)=>console.log(`   ${String(dl).padEnd(4)} 舊 ${A[i].map(x=>String(x).padStart(4)).join("")}   新 ${Bt[i].map(x=>String(x).padStart(4)).join("")}`));}
