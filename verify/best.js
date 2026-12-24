"use strict";
// 用法：node verify/best.js <頁面>
// 「最有利的反應」：餘裕要等於三種反應各算一次的最小值；任何時間差模式下，最有利會撞的點，三種單一反應也都要會撞
const fs=require("fs");
const h=fs.readFileSync(process.argv[2],"utf8"),a=h.indexOf('"use strict";'),b=h.indexOf("// ---------- 參數表單");
const L=new Function(h.slice(a,b)+";return {DEFAULT,clone,outcome,phiAt,analyze,globalPhi,solveAny,setP,P};")();
const {DEFAULT,clone,outcome,phiAt,analyze,globalPhi,solveAny,setP,P}=L;
let seed=99;const rnd=(x,y)=>{seed=(seed*1103515245+12345)%2147483648;return x+(y-x)*seed/2147483648;};
const pick=A=>A[Math.floor(rnd(0,A.length))];
const fix=(s,k,act)=>{const y=clone(s);if(act==="none"){y[k].trig="none";y[k].act="brake";} else y[k].act=act;return y;};
const singles=s=>{let out=[s];for(const k of ["m","p"]) if(s[k].act==="best"&&s[k].trig!=="none") out=out.flatMap(x=>["none","brake","accel"].map(a=>fix(x,k,a)));return out;};
function rand(){
  const s=clone(DEFAULT);s.dt=rnd(-1,1.5);s.m.v=rnd(20,100);s.p.v=rnd(40,120);
  Object.assign(s.m,{trig:pick(["sight","sight","time"]),act:"best",delay:rnd(0.2,2),tt:rnd(-2.5,-0.5),dec:rnd(2,8),acc:rnd(1,5)});
  if(rnd(0,1)<0.3) Object.assign(s.p,{trig:pick(["sight","time"]),act:"best",delay:rnd(0.2,2),tt:rnd(-2.5,-0.5),dec:rnd(3,8),acc:rnd(1,4)});
  return s;
}
// 1. 單點：餘裕 = 三種（或九種）反應的最小值
{let n=0,badH=0,badPhi=0,badA=0,picks={};
 for(let i=0;i<1500;i++){const s=rand(),vs=singles(s);n++;
   const hb=outcome(s,false).h, hs=Math.min(...vs.map(v=>outcome(v,false).h));
   if(!(hb===hs||Math.abs(hb-hs)<1e-12)) badH++;
   const pb=phiAt(s).phi, ps=Math.min(...vs.map(v=>phiAt(v).phi));
   if(!(pb===ps||Math.abs(pb-ps)<1e-12)) badPhi++;
   const R=analyze(s); const key=Object.values(R.pick).join("+");picks[key]=(picks[key]||0)+1;
   if((R.contact!==null)!==(hb>=0)) badA++;}
 console.log(`1. ${n} 個情境：餘裕不等於最小值 ${badH}；合併餘裕不等於最小值 ${badPhi}；情境演示的判定與餘裕不一致 ${badA}`);
 console.log(`   選中的反應：${Object.entries(picks).map(([k,v])=>`${k} ${v}`).join("、")}`);}
// 2. 任何時間差：最有利會撞 ⇒ 每一種單一反應都會撞
{let n=0,hit=0,bad=0;
 for(let i=0;i<120;i++){const s=rand(),g=globalPhi(s);n++;if(g.Phi>=0){hit++;for(const v of singles(s)) if(!(globalPhi(v).Phi>=0)){bad++;break;}}}
 console.log(`2. 任何時間差 ${n} 點：最有利仍會撞 ${hit} 點，其中有某種單一反應其實避得開的（不該發生）${bad} 點`);}
// 3. 追蹤精度與耗時：機車最有利、看到才反應，初速×反應延遲
(async()=>{
  const s=clone(DEFAULT);Object.assign(s.m,{trig:"sight",act:"best",dec:5,acc:3});
  const xId="m.delay",yId="m.v",X=[P(xId).min,P(xId).max],Y=[P(yId).min,P(yId).max],W=600,H=360;
  let t=performance.now();const R=await solveAny(s,xId,yId,X,Y,{W,H,tol:1,edgeN:40,gridN:8,scan:2},async()=>{});const tt=performance.now()-t;
  const at=(px,py)=>{const w=clone(s);setP(w,xId,X[0]+(X[1]-X[0])*px/W);setP(w,yId,Y[0]+(Y[1]-Y[0])*py/H);return globalPhi(w).Phi>=0;};
  const ref=[];for(let py=6;py<H;py+=24){let x0=0,h0=at(0,py);for(let i=1;i<=100;i++){const px=W*i/100,hh=at(px,py);if(hh!==h0){let lo=x0,hi=px;for(let k=0;k<18;k++){const m=(lo+hi)/2;if(at(m,py)===h0) lo=m; else hi=m;}ref.push([(lo+hi)/2,py]);}x0=px;h0=hh;}}
  const segd=(p,a,b)=>{const ab=[b.x-a.x,b.y-a.y],l=ab[0]*ab[0]+ab[1]*ab[1],u=l?Math.max(0,Math.min(1,((p[0]-a.x)*ab[0]+(p[1]-a.y)*ab[1])/l)):0;return Math.hypot(p[0]-a.x-u*ab[0],p[1]-a.y-u*ab[1]);};
  const ds=ref.map(p=>{let d=Infinity;for(const c of R.curves) for(let k=0;k+1<c.length;k++) d=Math.min(d,segd(p,c[k],c[k+1]));return d;});
  console.log(`3. 機車最有利、看到才反應（初速×反應延遲）：追蹤 ${(tt/1000).toFixed(2)} s，${R.curves.length} 條邊界；基準 ${ref.length} 個邊界點，偏差最大 ${ds.length?Math.max(...ds).toFixed(2):"—"} px、超過 1 px 的 ${ds.filter(d=>d>1).length} 個`);
})();
