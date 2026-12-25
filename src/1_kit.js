import * as T from 'three';
const $=id=>document.getElementById(id);
const {sin,cos,PI,hypot,min,max,abs,floor,sqrt,exp,atan2,round}=Math,TAU=PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)},mod=(a,n)=>((a%n)+n)%n;
const rng=s=>()=>{s=(s*16807)%2147483647;return s/2147483647};
const hsh=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)};
const noi=(x,y)=>{const i=floor(x),j=floor(y),u=sst(0,1,x-i),v=sst(0,1,y-j);return mix(mix(hsh(i,j),hsh(i+1,j),u),mix(hsh(i,j+1),hsh(i+1,j+1),u),v)};

// ===================================================================
// 車を組み立てる道具
// 向き：x=前、y=上、z=右。単位はメートル。車の中心の真下が原点
// ===================================================================

// 行きすぎない、なめらかな線。pts は x の小さい順
const curve=pts=>{
 if(typeof pts=='number')return()=>pts;if(typeof pts=='function')return pts;
 const n=pts.length,d=[],m=[];
 for(let i=0;i<n-1;i++)d.push((pts[i+1][1]-pts[i][1])/(pts[i+1][0]-pts[i][0]));
 for(let i=0;i<n;i++)m.push(i==0?d[0]:i==n-1?d[n-2]:d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]));
 return x=>{if(x<=pts[0][0])return pts[0][1];if(x>=pts[n-1][0])return pts[n-1][1];let i=0;while(x>pts[i+1][0])i++;
  const h=pts[i+1][0]-pts[i][0],t=(x-pts[i][0])/h,a=t*t,b=a*t;return(2*b-3*a+1)*pts[i][1]+(b-2*a+t)*h*m[i]+(3*a-2*b)*pts[i+1][1]+(b-a)*h*m[i+1]};
};

// 車体の外がわの面。どの高さ・前後の位置でも「横はば」が計算できるので、窓やすじを面にぴったり貼れる
class Shell{
 constructor(o){Object.assign(this,{rh:.16,p:2.4,r0:.4,r1:.5,pe:2.5,side:()=>1},o);for(const k of['top','bot','wid'])this[k]=curve(this[k]);this.x0=o.x0;this.x1=o.x1}
 end(x){const f=(d,r)=>d>=r?1:d<=0?0:(1-(1-d/r)**this.pe)**(1/this.pe);return f(x-this.x0,this.r0)*f(this.x1-x,this.r1)}
 W(x,y){if(x<=this.x0||x>=this.x1)return-1;const t=this.top(x),b=this.bot(x);if(y>t||y<b)return-1;const rh=min(this.rh,(t-b)*.95),ys=t-rh;
  return this.wid(x)*this.end(x)*this.side(x,min(y,ys))*(y>ys?max(0,1-((y-ys)/rh)**this.p)**(1/this.p):1)}
 geo(){const xs=[],e=9;for(let i=0;i<=e;i++)xs.push(this.x0+this.r0*(i/e)**this.pe);const a=this.x0+this.r0,b=this.x1-this.r1,n=max(2,round((b-a)/.09));for(let i=1;i<n;i++)xs.push(mix(a,b,i/n));for(let i=e;i>=0;i--)xs.push(this.x1-this.r1*(i/e)**this.pe);
  const ns=9,nr=9,P=[],m=(ns+nr)*2+1;
  for(const x of xs){const t=this.top(x),bo=this.bot(x),rh=min(this.rh,(t-bo)*.95),ys=t-rh,w=this.wid(x)*this.end(x),h=[];
   for(let i=0;i<=ns;i++){const y=mix(bo,ys,i/ns);h.push([w*this.side(x,y),y])}
   const s=w*this.side(x,ys);for(let i=1;i<=nr;i++){const q=i/nr*PI/2;h.push([s*cos(q)**(2/this.p),ys+rh*sin(q)**(2/this.p)])}
   for(const[z,y]of h)P.push(x,y,z);for(let i=h.length-2;i>=0;i--)P.push(x,h[i][1],-h[i][0])}
  const I=[];for(let i=0;i<xs.length-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1;I.push(a,c,b,b,c,d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g}
}

// 角のまるい箱
const rbox=(w,h,d,r=.04)=>{r=min(r,w/2.01,h/2.01,d/2.01);const g=new T.BoxGeometry(1,1,1,5,5,5),p=g.attributes.position,n=g.attributes.normal,D=[-1,-.5,0,0,.5,1],q=new T.Vector3();
 for(let i=0;i<p.count;i++){const c=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>round((v+.5)*5)),s=[w,h,d];q.set(D[c[0]],D[c[1]],D[c[2]]).normalize();n.setXYZ(i,q.x,q.y,q.z);
  p.setXYZ(i,...[q.x,q.y,q.z].map((v,k)=>(c[k]<2.5?-1:1)*(s[k]/2-r)+v*r))}
 return g};
const cyl=(r0,r1,h,n=20,open=false)=>new T.CylinderGeometry(r1,r0,h,n,1,open);
// 横から見た形を、はば w に押し出す
const ext=(pts,w,bev=0)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(p[0],p[1])));const g=new T.ExtrudeGeometry(s,{depth:max(.001,w-bev*2),bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:2,bevelOffset:-bev,curveSegments:8});g.translate(0,0,-w/2+bev);return g};

// ---------- 材質 ----------
const PAL={white:0xf2f3f1,black:0x15171a,silver:0xb9bec2,yellow:0xf6bd16,red:0xc81e1e,green:0x1e7a4a,blue:0x1d58b5,orange:0xe86a17};
const std=(c,r,m,o)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const gloss=(c,met=0)=>new T.MeshPhysicalMaterial({color:c,roughness:.42,metalness:met,clearcoat:1,clearcoatRoughness:.05});
// タイヤのまわりを丸く切りぬく（面の色をぬる時に、その点だけ描かない）
const arched=(m,A)=>{m.onBeforeCompile=s=>{s.uniforms.uA={value:A};s.vertexShader='varying vec3 vOb;varying float vNa;attribute float na;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOb=position;vNa=na;');
 s.fragmentShader='varying vec3 vOb;varying float vNa;uniform vec4 uA[3];\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfor(int i=0;i<3;i++){vec4 a=uA[i];if(vNa<.5&&abs(vOb.z)>a.w&&distance(vOb.xy,a.xy)<a.z)discard;}')};m.customProgramCacheKey=()=>'arch';return m};

// 帯の色。高さ y0〜y1（前へ k ずつ上がる）を、面の色として塗る。角や先のほうでもくずれない
const banded=(m,B)=>{const old=m.onBeforeCompile;m.onBeforeCompile=s=>{old(s);s.uniforms.uB={value:B.map(b=>new T.Vector4(b[0],b[1],b[2]||0,0))};s.uniforms.uC={value:B.map(b=>new T.Color(b[3]))};
 s.fragmentShader=`uniform vec4 uB[${B.length}];uniform vec3 uC[${B.length}];\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\n{float w=fwidth(vOb.y)+.0005;for(int i=0;i<${B.length};i++){float y=vOb.y-uB[i].z*vOb.x;diffuseColor.rgb=mix(diffuseColor.rgb,uC[i],smoothstep(uB[i].x-w,uB[i].x+w,y)*smoothstep(uB[i].y+w,uB[i].y-w,y));}}`)};m.customProgramCacheKey=()=>'band'+B.length;return m};

// ---------- 部品をためて、材質ごとに1つにまとめる ----------
class Bag{
 constructor(car,g){this.car=car;this.g=g;this.b=new Map()}
 add(mat,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0){const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
  if(geo.index)geo=geo.toNonIndexed();geo.applyMatrix4(m);if(!this.b.has(mat))this.b.set(mat,[]);this.b.get(mat).push(geo);return this}
 // 左右に1つずつ
 two(mat,mk,x,y,z,rx=0,ry=0,rz=0){this.add(mat,mk(),x,y,z,rx,ry,rz);this.add(mat,mk(),x,y,-z,-rx,-ry,rz);return this}
 box(mat,w,h,d,x,y,z,r=.03,rx=0,ry=0,rz=0){return this.add(mat,rbox(w,h,d,r),x,y,z,rx,ry,rz)}
 box2(mat,w,h,d,x,y,z,r=.03,rx=0,ry=0,rz=0){return this.two(mat,()=>rbox(w,h,d,r),x,y,z,rx,ry,rz)}
 // 軸の向き a：'x' 'y' 'z'
 cyl(mat,r0,r1,h,x,y,z,a='y',n=20){return this.add(mat,cyl(r0,r1,h,n),x,y,z,a=='z'?PI/2:0,0,a=='x'?-PI/2:0)}
 cyl2(mat,r0,r1,h,x,y,z,a='y',n=20){this.cyl(mat,r0,r1,h,x,y,z,a,n);return this.cyl(mat,r0,r1,h,x,y,-z,a,n)}
 // 2点をむすぶ棒
 rod(mat,a,b,r=.03,n=8){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),g=cyl(r,r,d.length(),n);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));const c=A.add(B).multiplyScalar(.5);return this.add(mat,g,c.x,c.y,c.z)}
 ext(mat,pts,w,x=0,y=0,z=0,bev=.015){return this.add(mat,ext(pts,w,bev),x,y,z)}
 part(x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);this.g.add(g);const b=new Bag(this.car,g);this.car.bags.push(b);return b}
 done(){for(const[mk,gs]of this.b){let n=0;for(const g of gs)n+=g.attributes.position.count;const p=new Float32Array(n*3),q=new Float32Array(n*3);let o=0;for(const g of gs){p.set(g.attributes.position.array,o);q.set(g.attributes.normal.array,o);o+=g.attributes.position.count*3;g.dispose()}
   for(let i=0;i<q.length;i+=3){const l=hypot(q[i],q[i+1],q[i+2]);if(!(l>.2)){q[i]=p[i]>=0?1:-1;q[i+1]=q[i+2]=0}} // 向きのない点は、前か後ろ向きにする
   const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(p,3));G.setAttribute('normal',new T.BufferAttribute(q,3));if(this.g!=this.car.body)G.setAttribute('na',new T.BufferAttribute(new Uint8Array(n).fill(1),1)); // 動く部品は、タイヤの切りぬきをしない
   const m=new T.Mesh(G,typeof mk=='string'?this.car.mat(mk):mk);m.castShadow=!/glass|lamp|well/.test(mk);m.receiveShadow=true;if(m.castShadow)m.material.shadowSide=T.DoubleSide;m.name=mk;this.g.add(m)}this.b.clear()}
}

// ---------- 車 ----------
class Car extends Bag{
 constructor(def,color){
  super(null,new T.Group());this.car=this;this.def=def;this.bags=[this];this.body=new T.Group();this.g.add(this.body);const root=this.g;this.g=this.body;this.root=root;
  this.M={};this.arch=[0,0,0].map(()=>new T.Vector4(0,-99,0,0));this.sh=[];this.wheels=[];this.beacons=[];this.color=color??def.col;this.lampOn=0;this.actV=0;this.actT=0;
  this.eye=[.2,1.1,-.36];def.make(this);for(const b of this.bags)b.done();this.disposables=[];
 }
 mat(k){if(this.M[k])return this.M[k];let m;const A=x=>arched(x,this.arch);
  if(k=='paint'){m=A(gloss(this.color,this.def.met??.35));if(this.def.bands)banded(m,this.def.bands)}
  else if(k[0]=='#')m=A(gloss(parseInt(k.slice(1),16)));           // 塗り分けの色
  else if(k=='glass')m=A(new T.MeshStandardMaterial({color:0x0c1114,roughness:.06,metalness:.1,envMapIntensity:1.5}));
  else if(k=='clear')m=new T.MeshStandardMaterial({color:0xaac4cc,roughness:.05,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false,envMapIntensity:1.6});
  else if(k=='trim')m=A(std(0x17191b,.62,.1));else if(k=='dark')m=std(0x1d1f22,.7,.2);else if(k=='well')m=new T.MeshBasicMaterial({color:0x040405,side:T.DoubleSide});
  else if(k=='chrome')m=A(std(0xe4e8ea,.16,1));else if(k=='steel')m=std(0x8b9196,.42,.75);else if(k=='rim')m=std(this.def.rim??0xc3c8cc,.26,.85);else if(k=='rubber')m=std(0x1a1a1b,.88,0);
  else if(k=='seat')m=std(this.def.seat??0x5a3426,.7,0,{side:T.DoubleSide});else if(k=='wood')m=std(0xa9824f,.8,0);else if(k=='load')m=std(0x8a6d4b,1,0);
  else if(k=='lampF')m=A(std(0xe6edf0,.12,.25,{emissive:0xfff3d8,emissiveIntensity:0}));else if(k=='lampR')m=A(std(0x9c0d10,.18,.1,{emissive:0xff1a12,emissiveIntensity:.12}));else if(k=='lampA')m=A(std(0xf08a12,.2,.1,{emissive:0xff8a00,emissiveIntensity:.05}));
  else if(k=='beaconR')m=std(0xc0141a,.2,.1,{emissive:0xff1420,emissiveIntensity:.1});else if(k=='beaconA')m=std(0xe88a10,.2,.1,{emissive:0xff9a10,emissiveIntensity:.1});
  else throw new Error('mat '+k);return this.M[k]=m}
 setColor(c){this.color=c;if(this.M.paint)this.M.paint.color.set(c)}
 lights(v){this.lampOn=v;if(this.M.lampF)this.M.lampF.emissiveIntensity=v?3.2:0;this.rear()}
 rear(brake=this.braking){this.braking=brake;if(this.M.lampR)this.M.lampR.emissiveIntensity=brake?3.4:this.lampOn?1.1:.12}
 // 面に当たる所をさがす
 in(x,y,z){for(const s of this.sh)if(s.W(x,y)>=abs(z))return true;return false}
 hit(o,d,L){const f=t=>this.in(o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t),N=90;for(let i=1;i<=N;i++)if(f(L*i/N)){let a=L*(i-1)/N,b=L*i/N;for(let k=0;k<11;k++){const m=(a+b)/2;f(m)?b=m:a=m}return[o[0]+d[0]*a,o[1]+d[1]*a,o[2]+d[2]*a]}return null}
 // 面に貼る布。f(u,v)→貼る前の点、d=貼る向き
 skin(mat,nu,nv,f,d,L,eps){const P=[],ok=[],I=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const h=this.hit(f(i/nu,j/nv),d,L);ok.push(!!h);const q=h||[0,0,0];P.push(q[0],q[1],q[2])}
  const V=i=>[P[i*3],P[i*3+1],P[i*3+2]],m=nv+1;for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*m+j,b=a+1,c=a+m,e=c+1;if(!(ok[a]&&ok[b]&&ok[c]&&ok[e]))continue;
   const A=V(a),B=V(b),C=V(c),u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],s=n[0]*d[0]+n[1]*d[1]+n[2]*d[2];
   s<0?I.push(a,b,c,b,e,c):I.push(a,c,b,b,c,e)}
  if(!I.length)return this;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*eps,p.getY(i)+n.getY(i)*eps,p.getZ(i)+n.getZ(i)*eps);
  return this.add(mat,g)}
 // 横に貼る（左右とも）。x0〜x1、下の線 lo(x)、上の線 up(x)
 sideSkin(mat,x0,x1,lo,up,eps=.004,rd=0,nv=5){const L=typeof lo=='function'?lo:()=>lo,U=typeof up=='function'?up:()=>up,W=x1-x0,n=max(4,round(W/.07));
  const cr=x=>{if(!rd)return 0;const d=min(x-x0,x1-x);return d>=rd?0:rd-sqrt(max(0,rd*rd-(rd-d)**2))};
  // 角のまるみがきれいに出るように、はしは細かく分ける
  const X=u=>{if(!rd)return mix(x0,x1,u);const k=.18;return u<k?x0+rd*(1-cos(u/k*PI/2)):u>1-k?x1-rd*(1-cos((1-u)/k*PI/2)):mix(x0+rd,x1-rd,(u-k)/(1-2*k))};
  for(const s of[1,-1])this.skin(mat,rd?max(n,16):n,nv,(u,v)=>{const x=X(u),c=cr(x),a=L(x)+c,b=max(a+.002,U(x)-c);return[x,mix(a,b,v),s*2.2]},[0,0,-s],2.2,eps);return this}
 // 前か後ろに貼る。z0〜z1、下と上の線（zの関数）
 endSkin(mat,f,z0,z1,lo,up,eps=.004,both=false,nu=0,nv=5){const L=typeof lo=='function'?lo:()=>lo,U=typeof up=='function'?up:()=>up,X=f*(this.def.L/2+.3);const go=(a,b)=>this.skin(mat,nu||max(6,round(abs(b-a)/.05)),nv,(u,v)=>{const z=mix(a,b,u);return[X,mix(L(abs(z)),U(abs(z)),v),z]},[-f,0,0],this.def.L*.6,eps);go(z0,z1);if(both)go(-z1,-z0);return this}
 // 上から貼る。x0〜x1、横はば w(x)
 topSkin(mat,x0,x1,w0,w1,eps=.004,both=false,nu=0,nv=10){const A=typeof w0=='function'?w0:()=>w0,B=typeof w1=='function'?w1:()=>w1;const go=s=>this.skin(mat,nu||max(4,round((x1-x0)/.06)),nv,(u,v)=>{const x=mix(x0,x1,u);return[x,3.6,s*mix(A(x),B(x),v)]},[0,-1,0],3.4,eps);go(1);if(both)go(-1);return this}
 // 横のすじ（ドアの合わせ目など）
 line(pts,w=.011,mat='trim',eps=.003){for(let i=0;i<pts.length-1;i++){const[a,b]=[pts[i],pts[i+1]],dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy),nx=-dy/l*w/2,ny=dx/l*w/2,n=max(2,round(l/.07));
   for(const s of[1,-1])this.skin(mat,n,1,(u,v)=>{const k=v*2-1;return[a[0]+dx*u+nx*k,a[1]+dy*u+ny*k,s*2.2]},[0,0,-s],2.2,eps)}return this}
 ring(x,y,r0,r1,mat='trim',eps=.006,a0=-.1,a1=PI+.1){for(const s of[1,-1])this.skin(mat,26,2,(u,v)=>{const a=mix(a0,a1,u),r=mix(r0,r1,v);return[x+cos(a)*r,y+sin(a)*r,s*2.2]},[0,0,-s],2.2,eps);return this}
 shell(mat,o){const s=new Shell(o);this.sh.push(s);this.add(mat,s.geo());return s}
 // 文字
 text(str,h,x,y,z,ry,fg='#111',bg=null,to=this.g,mw=99){const c=document.createElement('canvas'),k=c.getContext('2d'),F=`900 100px "Zen Kaku Gothic New","Hiragino Sans",sans-serif`;k.font=F;const w=k.measureText(str).width+30;c.width=w;c.height=130;if(bg){k.fillStyle=bg;k.fillRect(0,0,w,130)}k.font=F;k.fillStyle=fg;k.textBaseline='middle';k.fillText(str,15,70);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(min(mw,h*w/130),h),new T.MeshStandardMaterial({map:t,transparent:!bg,roughness:.5,polygonOffset:true,polygonOffsetFactor:-2}));m.position.set(x,y,z);m.rotation.y=ry;m.name='text';to.add(m);return this}
 text2(str,h,x,y,z,fg,bg,to){this.text(str,h,x,y,z,0,fg,bg,to);return this.text(str,h,x,y,-z,PI,fg,bg,to)}
 plate(x,y,f,k){this.box(k||'#f4f4f0',.012,.165,.33,x,y,0,.004);this.text((k=='#2f7a4b'?'あ':this.def.siren?'た':'さ')+'・'+(10+floor(hsh(this.def.L,this.def.H)*89))+'-'+(10+floor(hsh(this.def.H,this.def.W)*89)),.115,x+f*.0075,y,0,f*PI/2,k=='#2f7a4b'?'#fff':k?'#111':'#17452c',null,this.g,.31);return this}
 // 前の下のひさし。車体の丸みに合わせる
 lip(x0,y,out=.03,mat='trim'){const s=this.sh[0],P=[],n=16;for(let i=0;i<=n;i++){const x=s.x1-(s.x1-x0)*(i/n)**2.2;P.push([x+out*(1-i/n),s.wid(x)*s.end(x)+out*.6])}const q=[...P,...P.slice(1).reverse().map(p=>[p[0],-p[1]])];const g=new T.ExtrudeGeometry(new T.Shape(q.map(p=>new T.Vector2(p[0],p[1]))),{depth:.018,bevelEnabled:false});return this.add(mat,g,0,y,0,PI/2,0,0)}
 // タイヤ。x=前後の位置 r=半径 w=はば t=左右の中心 st=ホイールの形
 wheel(x,r,w,t,st='five',front=x>0,dual=false,ar=0){if(ar){const i=this.arch.findIndex(a=>a.y<-9);this.arch[i].set(x,r+.01,ar,t-w-.03);
   for(const s of[1,-1]){// 内がわのおおい。外のふちを、車体の面にぴったり合わせる
     const q=t-w-.03,n=30,P=[],I=[],R=ar+.004,at=a=>this.sh[0].W(x+cos(a)*ar*1.015,r+.01+sin(a)*ar*1.015);let lw=t;for(let i=0;i<=n;i++)if(at(i/n*PI)>0){lw=at(i/n*PI);break}for(let i=0;i<=n;i++){const a=-.35+i/n*(PI+.7),W=at(a);if(W>0)lw=W;const X=x+cos(a)*R,Y=r+.01+sin(a)*R;P.push(X,Y,s*q,X,Y,s*(lw-.006));if(i<n)I.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();this.add('well',g)}
   const T0=this.sh[0],tp=min(r+ar-.01,T0.top(x)-.13,T0.top(x+ar)-.1,T0.top(x-ar)-.1);this.box('well',ar*2,tp-.14,2*(t-w-.03),x,(tp+.14)/2,0,.01)}
  for(const s of[1,-1]){const st0=new T.Group();st0.position.set(x,r,s*t);this.root.add(st0);const sp=new T.Group();st0.add(sp);const b=new Bag(this,sp);this.bags.push(b);const f=s>0?1:-1;wheelGeo(b,r,w,st,f);if(dual)wheelGeo(b,r,w,'plain',f,-f*(w+.05));this.wheels.push({st:st0,sp,r,front,s,x,t})}
  return this}
 dispose(){this.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();const m=o.material;if(m.map)m.map.dispose();m.dispose()}});this.root.removeFromParent()}
}
// タイヤとホイールの形
const wheelGeo=(b,r,w,st,f,dz=0)=>{
 const R=st=='steel'||st=='plain'?r*.6:st=='farm'?r*.55:r*.72,h=w/2,pts=[[R,-h*.9],[r*.93,-h],[r*.985,-h*.86],[r,-h*.6],[r,h*.6],[r*.985,h*.86],[r*.93,h],[R,h*.9]].map(p=>new T.Vector2(p[0],p[1])),tire=new T.LatheGeometry(pts,40);b.add('rubber',tire,0,0,dz,PI/2);
 const z=dz+f*h*.62;if(st=='plain')return;
 if(st=='farm'){for(let i=0;i<18;i++){const a=i/18*TAU;b.add('rubber',rbox(r*.12,r*.07,w*.52,.01),cos(a)*r*.99,sin(a)*r*.99,dz+(i%2?1:-1)*w*.22,0,(i%2?1:-1)*.0,a)}}
 b.add('dark',cyl(R*.99,R*.99,w*.7,28,true),0,0,dz,PI/2);b.add('dark',cyl(R*.97,R*.97,.02,28),0,0,z-f*w*.32,PI/2);
 b.add('rim',new T.TorusGeometry(R*.965,R*.05,8,36),0,0,dz+f*h*.86);
 const spoke=(a,w0,w1,l0,l1,th,mat='rim')=>{const g=new T.BoxGeometry(l1-l0,1,th);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)*(p.getX(i)<0?w0:w1));g.translate((l0+l1)/2,0,0);g.computeVertexNormals();b.add(mat,g,0,0,z,0,0,a)};
 if(st=='five')for(let i=0;i<5;i++)spoke(i/5*TAU+PI/2,R*.3,R*.22,R*.1,R*.97,.035);
 else if(st=='twin')for(let i=0;i<5;i++)for(const k of[-.17,.17])spoke(i/5*TAU+PI/2+k,R*.1,R*.12,R*.12,R*.97,.032);
 else if(st=='multi')for(let i=0;i<10;i++)spoke(i/10*TAU,R*.12,R*.1,R*.1,R*.97,.03);
 else if(st=='mesh')for(let i=0;i<16;i++)spoke(i/16*TAU,R*.07,R*.06,R*.1,R*.97,.028);
 else if(st=='cap'){b.add('rim',cyl(R*.94,R*.8,.03,30),0,0,z,f*PI/2);b.add('chrome',new T.SphereGeometry(R*.42,20,8,0,TAU,0,PI/2),0,0,z,f*PI/2)}
 else if(st=='steel'||st=='farm'){b.add('rim',cyl(R*.95,R*.55,.05,28),0,0,z-f*.03,f*PI/2);b.add('rim',cyl(R*.5,R*.42,.09,20),0,0,z,f*PI/2);for(let i=0;i<8;i++){const a=i/8*TAU;b.add('steel',cyl(R*.05,R*.05,.05,6),cos(a)*R*.62,sin(a)*R*.62,z,PI/2)}}
 else if(st=='cover'){b.add('rim',cyl(R*.95,R*.9,.02,30),0,0,z,f*PI/2);for(let i=0;i<7;i++)spoke(i/7*TAU,R*.14,R*.2,R*.2,R*.9,.045)}
 b.add('rim',cyl(R*.19,R*.15,.05,16),0,0,z+f*.012,f*PI/2);if(st!='steel'&&st!='farm'&&st!='cap'){b.add('steel',cyl(R*.68,R*.68,.02,28),0,0,z-f*w*.2,PI/2);b.add('#c21f1f',rbox(R*.2,R*.5,.05,.01),R*.55,0,z-f*w*.16)}
};
