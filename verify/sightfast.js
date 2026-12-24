"use strict";
// 用法：node verify/sightfast.js <頁面>
// 「看到對方」快速路徑 vs 一般算法：逐一比對看到的時刻與判定；另外掃描延遲 0～0.5 s，檢查情況 A、B 的分界
const fs=require("fs");
const h=fs.readFileSync(process.argv[2],"utf8"),a=h.indexOf('"use strict";'),b=h.indexOf("// ---------- 參數表單");
const mk=fast=>new Function(h.slice(a,b)+`;SEE_FAST=${fast};return {DEFAULT,clone,analyze,outcome};`)();
const F=mk(true), Sl=mk(false), {DEFAULT,clone}=F;
let seed=99;const rnd=(x,y)=>{seed=(seed*1103515245+12345)%2147483648;return x+(y-x)*seed/2147483648;};const pick=A=>A[Math.floor(rnd(0,A.length))];
const diff=(x,y)=>(x===null)!==(y===null)?Infinity:x===null?0:Math.abs(x-y);
// 1. 隨機情境：每組幾何掃 40 個時間差（第二次起走快速路徑）
let n=0,maxSee=0,bad=0,caseB=0,tf=0,ts=0;
for(let sc=0;sc<150;sc++){
  const s=clone(DEFAULT);s.m.v=rnd(20,110);s.p.v=rnd(30,130);s.B.theta=rnd(40,140);s.m.pos=rnd(0.5,9);s.p.pos=rnd(1,8.5);
  for(const k of ["m","p"]) Object.assign(s[k],{trig:pick(["sight","sight","sight","none","time"]),act:pick(["brake","brake","accel"]),delay:rnd(0,2),dec:rnd(2,9),tt:rnd(-3,0)});
  if(rnd(0,1)<0.3) s.occ.push({name:"t",on:true,pts:[[6.8,37],[8.8,37],[8.8,48],[6.8,48]]});
  for(let i=0;i<40;i++){
    s.dt=rnd(-6,6);
    let t=performance.now();const A=F.analyze(s);tf+=performance.now()-t;
    t=performance.now();const B=Sl.analyze(s);ts+=performance.now()-t;
    n++;for(const k of ["m","p"]) maxSee=Math.max(maxSee,diff(A.see[k],B.see[k]));
    if((A.contact===null)!==(B.contact===null)||diff(A.contact,B.contact)>1e-9) bad++;
    const sm=B.see.m,sp=B.see.p;
    if(s.m.trig==="sight"&&s.p.trig==="sight"&&sm!==null&&sp!==null){const [f,g,k]=sm<=sp?[sm,sp,"m"]:[sp,sm,"p"];if(g>f+s[k].delay) caseB++;}
  }
}
console.log(`1. ${n} 次判定：看到時刻最大差 ${maxSee.toExponential(2)} s；接觸判定或時刻不一致 ${bad} 次；其中雙方看到才反應且屬情況 B ${caseB} 次`);
console.log(`   平均耗時（每組幾何只算 40 次，含建表）快速 ${(tf/n*1000).toFixed(1)} µs、一般 ${(ts/n*1000).toFixed(1)} µs`);
// 2. 延遲 0～0.5 s 細掃：雙方看到才煞車，情況 A、B 的分界附近
let m2=0,cnt={A:0,B:0},flip=0;
for(let sc=0;sc<20;sc++){
  const s=clone(DEFAULT);s.m.v=rnd(40,90);s.p.v=rnd(50,120);Object.assign(s.m,{trig:"sight",act:"brake",dec:rnd(3,8)});Object.assign(s.p,{trig:"sight",act:"brake",dec:rnd(4,8)});s.dt=rnd(-1,1);
  let prev=null;
  for(let d=0;d<=0.5+1e-9;d+=0.005){
    s.m.delay=d;s.p.delay=d;
    const A=F.analyze(s),B=Sl.analyze(s);
    for(const k of ["m","p"]) m2=Math.max(m2,diff(A.see[k],B.see[k]));
    if(B.see.m!==null&&B.see.p!==null){const isB=Math.max(B.see.m,B.see.p)>Math.min(B.see.m,B.see.p)+d;cnt[isB?"B":"A"]++;if(prev!==null&&prev!==isB) flip++;prev=isB;}
  }
}
console.log(`2. 延遲細掃：看到時刻最大差 ${m2.toExponential(2)} s；情況 A ${cnt.A} 次、B ${cnt.B} 次、A/B 切換 ${flip} 次`);
