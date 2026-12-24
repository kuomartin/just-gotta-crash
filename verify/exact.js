"use strict";
// 用模擬器自己的運動學程式碼，比對「(u機車, u警車) 平面」上的解析判定
const fs=require("fs");
const html=fs.readFileSync(process.argv[2],"utf8");
const A=html.indexOf('"use strict";'), B=html.indexOf("// ---------- 可掃描的參數");
const L=new Function(html.slice(A,B)+";return {DEFAULT,clone,geometry,mkVeh,timeAt,uAt,simulate,impact,overlap,sees,add,sub,mul,dot,cross,leftN};")();
const {DEFAULT,clone,geometry,mkVeh,timeAt,uAt,simulate,impact,overlap,sees,add,sub,mul,cross,leftN}=L;

// ---------- 碰撞多邊形 K：兩車車頭位置 (a,b) 使外框重疊的集合 ----------
function rectAt(v,u){const f=add(v.C,mul(v.dir,u)),n=leftN(v.dir),bk=mul(v.dir,-v.L),h=mul(n,v.W/2);
  return [add(f,h),sub(f,h),add(add(f,bk),mul(h,-1)),add(add(f,bk),h)];}
function hull(P){P=P.slice().sort((p,q)=>p[0]-q[0]||p[1]-q[1]);const lo=[],up=[];
  for(const p of P){while(lo.length>1&&cross(sub(lo.at(-1),lo.at(-2)),sub(p,lo.at(-2)))<=0)lo.pop();lo.push(p);}
  for(const p of P.reverse()){while(up.length>1&&cross(sub(up.at(-1),up.at(-2)),sub(p,up.at(-2)))<=0)up.pop();up.push(p);}
  return lo.slice(0,-1).concat(up.slice(0,-1));}
function polyK(m,p){
  const Rm=rectAt(m,0),Rp=rectAt(p,0),M=[];for(const q of Rp)for(const r of Rm)M.push(sub(q,r));
  const c1=m.dir,c2=mul(p.dir,-1),det=cross(c1,c2);
  return hull(hull(M).map(w=>[cross(w,c2)/det,cross(c1,w)/det]));
}
function clip(P,axis,lim){ // 保留 x[axis] <= lim
  const out=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],ia=a[axis]<=lim,ib=b[axis]<=lim;
    if(ia)out.push(a);if(ia!==ib){const t=(lim-a[axis])/(b[axis]-a[axis]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}}
  return out;}

// ---------- 單車：位置 u 處的 v² = α + βu（各段為仿射），分段點，停止位置 ----------
function prof(v){
  const v0=v.v0;
  if(!isFinite(v.tr)) return {brk:[],stop:Infinity,v2:()=>[v0*v0,0]};
  const ur=v0*(v.tr-v.T);
  if(v.act==="brake"){const s=ur+v0*v0/(2*v.dec);
    return {brk:[ur],stop:s,v2:u=>u<ur?[v0*v0,0]:[v0*v0+2*v.dec*ur,-2*v.dec]};}
  if(v.vmax<=v0) return {brk:[],stop:Infinity,v2:()=>[v0*v0,0]};
  const um=ur+(v.vmax*v.vmax-v0*v0)/(2*v.acc);
  return {brk:[ur,um],stop:Infinity,v2:u=>u<ur?[v0*v0,0]:u<um?[v0*v0-2*v.acc*ur,2*v.acc]:[v.vmax*v.vmax,0]};
}

// ---------- 解析判定：Ψ(a,b)=τ警(b)−τ機(a) 在 K 上的值域含 0 ⇔ 會撞 ----------
// 極值只可能在 K 的頂點，或某邊上 v機/v警 = 邊的斜率處（一角沿對方側面擦過）；v² 對位置是仿射，所以這是一次方程
function exact(m,p){
  const Pm=prof(m),Pp=prof(p);
  let K=polyK(m,p);K=clip(K,0,Pm.stop);if(K.length)K=clip(K,1,Pp.stop);
  if(K.length<3) return {hit:false,lo:Infinity,hi:-Infinity};
  const psi=(a,b)=>timeAt(p,b)-timeAt(m,a);
  let lo=Infinity,hi=-Infinity,arg=null;
  const take=(a,b)=>{const x=psi(a,b);if(!isFinite(x))return;if(x<lo){lo=x;arg=[a,b];}if(x>hi)hi=x;};
  for(let i=0;i<K.length;i++){
    const P0=K[i],P1=K[(i+1)%K.length],da=P1[0]-P0[0],db=P1[1]-P0[1];
    const cuts=[0,1];
    for(const u of Pm.brk) if(da!==0){const l=(u-P0[0])/da;if(l>0&&l<1)cuts.push(l);}
    for(const u of Pp.brk) if(db!==0){const l=(u-P0[1])/db;if(l>0&&l<1)cuts.push(l);}
    cuts.sort((x,y)=>x-y);
    for(let k=0;k+1<cuts.length;k++){
      const l0=cuts[k],l1=cuts[k+1];take(P0[0]+l0*da,P0[1]+l0*db);
      if(da*db<=0) continue;
      const lm=(l0+l1)/2,[am,bm]=Pm.v2(P0[0]+lm*da),[ap,bp]=Pp.v2(P0[1]+lm*db);
      const den=db*db*bm*da-da*da*bp*db;if(den===0) continue;
      const l=(da*da*(ap+bp*P0[1])-db*db*(am+bm*P0[0]))/den;
      if(l>l0&&l<l1) take(P0[0]+l*da,P0[1]+l*db);
    }
  }
  // 停住的車佔住整條「停止邊」：之後到的一方必撞
  const eps=1e-9;
  if(K.some(q=>q[0]>=Pm.stop-eps)) lo=-Infinity;
  if(K.some(q=>q[1]>=Pp.stop-eps)) hi=Infinity;
  return {hit:lo<=0&&hi>=0,lo,hi,arg};
}

// ---------- 解析「看到對方」時刻：視線掃過遮蔽物頂點 ⇔ 一個對 (u_i,u_j) 雙線性的方程；沿時間為 ≤4 次多項式 ----------
function uPiece(v){ // 時間分段點
  if(!isFinite(v.tr)) return [];
  if(v.act==="brake") return [v.tr,v.tr+v.v0/v.dec];
  return v.vmax>v.v0?[v.tr,v.tr+(v.vmax-v.v0)/v.acc]:[v.tr];
}
function solve(Mx,y){const n=y.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(Mx[r][i])>Math.abs(Mx[p][i]))p=r;
  [Mx[i],Mx[p]]=[Mx[p],Mx[i]];[y[i],y[p]]=[y[p],y[i]];for(let r=i+1;r<n;r++){const f=Mx[r][i]/Mx[i][i];for(let c=i;c<n;c++)Mx[r][c]-=f*Mx[i][c];y[r]-=f*y[i];}}
  const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=y[i];for(let c=i+1;c<n;c++)s-=Mx[i][c]*x[c];x[i]=s/Mx[i][i];}return x;}
const pev=(c,x)=>c.reduceRight((r,k)=>r*x+k,0);
function realRoots(c,lo,hi){
  const sc=Math.max(...c.map(Math.abs));if(sc===0) return [];
  while(c.length>1&&Math.abs(c.at(-1))<1e-11*sc) c=c.slice(0,-1);
  if(c.length<2) return [];
  if(c.length===2){const r=-c[0]/c[1];return r>=lo&&r<=hi?[r]:[];}
  const pts=[lo,...realRoots(c.slice(1).map((k,i)=>k*(i+1)),lo,hi),hi],out=[];
  for(let i=0;i+1<pts.length;i++){let a=pts[i],b=pts[i+1],fa=pev(c,a),fb=pev(c,b);
    if(fa===0){out.push(a);continue;} if(fa*fb>0) continue;
    for(let k=0;k<200&&b-a>1e-15;k++){const mm=(a+b)/2,fm=pev(c,mm);if(fa*fm<=0)b=mm;else{a=mm;fa=fm;}}out.push((a+b)/2);}
  return out;
}
// 在 [t0,t1] 上把 f 擬合成 4 次多項式（f 本身最多 4 次，所以是精確的），回傳實根
function rootsOf(f,t0,t1){
  const tm=(t0+t1)/2,h=(t1-t0)/2,S=[-1,-0.5,0,0.5,1];
  const c=solve(S.map(s=>[1,s,s*s,s**3,s**4]),S.map(s=>f(tm+h*s)));
  return realRoots(c,-1,1).map(s=>tm+h*s);
}
function exactSee(vi,vj,occ,tStart,tEnd){
  const cuts=[tStart,...uPiece(vi),...uPiece(vj),tEnd].filter(t=>t>=tStart&&t<=tEnd).sort((x,y)=>x-y);
  const eyeAt=t=>sub(add(vi.C,mul(vi.dir,uAt(vi,t))),mul(vi.dir,vi.eye));
  const cornerAt=(k,t)=>rectAt(vj,uAt(vj,t))[k];
  const ev=[tStart];
  for(let s=0;s+1<cuts.length;s++){const t0=cuts[s],t1=cuts[s+1];if(t1-t0<1e-12) continue;
    for(const o of occ){if(!o.on) continue;const Pg=o.pts;
      for(let k=0;k<4;k++){
        for(const V of Pg) ev.push(...rootsOf(t=>{const e=eyeAt(t);return cross(sub(cornerAt(k,t),e),sub(V,e));},t0,t1));
        for(let i=0;i<Pg.length;i++){const P0=Pg[i],d=sub(Pg[(i+1)%Pg.length],P0);
          ev.push(...rootsOf(t=>cross(d,sub(cornerAt(k,t),P0)),t0,t1));
          ev.push(...rootsOf(t=>cross(d,sub(eyeAt(t),P0)),t0,t1));}
      }}}
  ev.sort((x,y)=>x-y);
  if(sees(vi,vj,tStart,occ)) return tStart;
  for(let i=0;i<ev.length;i++){const a=ev[i],b=i+1<ev.length?ev[i+1]:tEnd;if(b-a<1e-13) continue;
    if(sees(vi,vj,(a+b)/2,occ)) return a;}
  return null;
}
// 不經模擬，解析求出兩車反應時刻（看到對方的先後依序處理）
function exactSetup(s){
  const G=geometry(s),m=mkVeh(s.m,G.dB,G.C,0,G.uEm),p=mkVeh(s.p,G.dA,G.C,s.dt,G.uEp),V={m,p};
  const tStart=Math.min(m.T,p.T)-4.5,tEnd=Math.max(m.T,p.T)+2.5;
  for(const k of ["m","p"]) if(s[k].trig==="time") V[k].tr=s[k].tt+s[k].delay;
  const see={m:undefined,p:undefined};
  for(let round=0;round<2;round++){
    const cand={};
    for(const [i,j] of [["m","p"],["p","m"]]) if(see[i]===undefined) cand[i]=exactSee(V[i],V[j],s.occ,tStart,tEnd);
    const ks=Object.keys(cand).filter(k=>cand[k]!==null).sort((x,y)=>cand[x]-cand[y]);
    if(!ks.length) break;
    const k=ks[0];see[k]=cand[k];if(s[k].trig==="sight") V[k].tr=see[k]+s[k].delay;
  }
  return {m,p,see};
}

module.exports={exact,exactSetup,polyK,rectAt,L};
