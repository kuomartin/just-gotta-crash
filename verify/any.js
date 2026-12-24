"use strict";
// 用法：node verify/any.js <頁面>
// 「任何時間差」追蹤結果 vs 逐列全面搜尋：比較邊界距離（像素）與耗時
const fs=require("fs");
const h=fs.readFileSync(process.argv[2],"utf8"),a=h.indexOf('"use strict";'),b=h.indexOf("// ---------- 參數表單");
const L=new Function(h.slice(a,b)+";return {DEFAULT,clone,solveAny,globalPhi,setP,P};")();
const {DEFAULT,clone,solveAny,globalPhi,setP,P}=L;
const CASES=[
  ["機車看到才煞車、警車不反應：初速×反應延遲",s=>{Object.assign(s.m,{trig:"sight",act:"brake",dec:5});},"m.delay","m.v"],
  ["機車看到才煞車、警車看到才煞車：初速×反應延遲",s=>{Object.assign(s.m,{trig:"sight",act:"brake",dec:5});Object.assign(s.p,{trig:"sight",act:"brake"});},"m.delay","m.v"],
  ["機車看到才煞車、警車固定時刻煞車：初速×減速度",s=>{Object.assign(s.m,{trig:"sight",act:"brake",delay:1});Object.assign(s.p,{trig:"time",act:"brake",tt:-1.5});},"m.dec","m.v"],
  ["雙方看到才煞車：機車初速×警車初速",s=>{Object.assign(s.m,{trig:"sight",act:"brake",dec:5,delay:1});Object.assign(s.p,{trig:"sight",act:"brake",delay:1});},"p.v","m.v"],
  ["機車看到才煞車、警車看到才煞車：夾角×初速",s=>{Object.assign(s.m,{trig:"sight",act:"brake",dec:5,delay:1});Object.assign(s.p,{trig:"sight",act:"brake"});},"B.theta","m.v"],
  ["機車固定時刻煞車、警車不反應（平移）：初速×反應延遲",s=>{Object.assign(s.m,{trig:"time",act:"brake",tt:-1.5,dec:5});},"m.delay","m.v"],
];
const W=600,H=360;
(async()=>{for(const [name,mod,xId,yId] of CASES){
  const s=clone(DEFAULT);mod(s);const X=[P(xId).min,P(xId).max],Y=[P(yId).min,P(yId).max];
  let t=performance.now();
  const R=await solveAny(s,xId,yId,X,Y,{W,H,tol:1,edgeN:40,gridN:8,scan:2},async()=>{});
  const tt=performance.now()-t;
  // 基準：每 12 px 一列、每列 150 點全面搜尋，變號處二分
  const at=(px,py)=>{const w=clone(s);setP(w,xId,X[0]+(X[1]-X[0])*px/W);setP(w,yId,Y[0]+(Y[1]-Y[0])*py/H);return globalPhi(w).Phi>=0;};
  const ref=[];t=performance.now();
  for(let py=6;py<H;py+=12){let px0=0,h0=at(0,py);for(let i=1;i<=150;i++){const px=W*i/150,hh=at(px,py);if(hh!==h0){let lo=px0,hi=px;for(let k=0;k<20;k++){const m=(lo+hi)/2;if(at(m,py)===h0) lo=m; else hi=m;}ref.push([(lo+hi)/2,py]);}px0=px;h0=hh;}}
  const tr=performance.now()-t;
  const segd=(p,a,b)=>{const ab=[b.x-a.x,b.y-a.y],l=ab[0]*ab[0]+ab[1]*ab[1],u=l?Math.max(0,Math.min(1,((p[0]-a.x)*ab[0]+(p[1]-a.y)*ab[1])/l)):0;return Math.hypot(p[0]-a.x-u*ab[0],p[1]-a.y-u*ab[1]);};
  const ds=ref.map(p=>{let d=Infinity;for(const c of R.curves) for(let k=0;k+1<c.length;k++) d=Math.min(d,segd(p,c[k],c[k+1]));return d;});
  const pts=R.curves.reduce((n,c)=>n+c.length,0);
  console.log(`${name}\n  追蹤 ${(tt/1000).toFixed(2)} s（${R.curves.length} 條、${pts} 點、全面搜尋 ${R.stat.evals} 次；時間差範圍 ${R.stat.shift?"平移不限":R.stat.D0.toFixed(1)+"～"+R.stat.D1.toFixed(1)}${R.stat.capped?"，碰到上限":""}）`);
  console.log(`  基準 ${(tr/1000).toFixed(1)} s，${ref.length} 個邊界點；偏差 最大 ${ds.length?Math.max(...ds).toFixed(2):"—"} px、超過 1 px 的有 ${ds.filter(d=>d>1).length} 個`);
}})();
