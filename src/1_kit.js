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
// 小さな部品用の、面の少ない角まる箱
const sbox=(w,h,d,r)=>{r=min(r,w/2.01,h/2.01,d/2.01);const g=new T.BoxGeometry(1,1,1,3,3,3),p=g.attributes.position,n=g.attributes.normal,q=new T.Vector3();for(let i=0;i<p.count;i++){const c=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>round((v+.5)*3)),s=[w,h,d];q.set(...c.map(v=>v==0?-1:v==3?1:0)).normalize();const e=c.map((v,k)=>(v<1.5?-1:1)*(s[k]/2-(v==0||v==3?0:r)));const m=c.filter(v=>v==0||v==3).length;if(m>1){const u=c.map((v,k)=>(v==0?-1:v==3?1:0));e.forEach((v,k)=>{if(u[k])e[k]=u[k]*(s[k]/2-r+r/sqrt(m))})}n.setXYZ(i,q.x,q.y,q.z);p.setXYZ(i,...e)}return g};
const cyl=(r0,r1,h,n=20,open=false)=>new T.CylinderGeometry(r1,r0,h,n,1,open);
// 横から見た形を、はば w に押し出す
const ext=(pts,w,bev=0)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(p[0],p[1])));const g=new T.ExtrudeGeometry(s,{depth:max(.001,w-bev*2),bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:2,bevelOffset:-bev,curveSegments:8});g.translate(0,0,-w/2+bev);return g};

// ---------- 材質 ----------
const PAL={white:0xf2f3f1,black:0x15171a,silver:0xb9bec2,yellow:0xf6bd16,red:0xc81e1e,green:0x1e7a4a,blue:0x1d58b5,orange:0xe86a17};
const std=(c,r,m,o)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const gloss=(c,met=0)=>new T.MeshPhysicalMaterial({color:c,roughness:.42,metalness:met,clearcoat:1,clearcoatRoughness:.05});
// タイヤのまわりを丸く切りぬく（面の色をぬる時に、その点だけ描かない）
const arched=(m,A)=>{m.onBeforeCompile=s=>{s.uniforms.uA={value:A};s.vertexShader='varying vec3 vOb;varying float vNa;attribute float na;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOb=position;vNa=na;');
 s.fragmentShader='varying vec3 vOb;varying float vNa;uniform vec4 uA[3];\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfor(int i=0;i<3;i++){vec4 a=uA[i];if(vNa<.5&&abs(vOb.z)>a.w&&distance(vOb.xy,a.xy)<a.z)discard;}').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.5,1.,smoothstep(.05,.62,vOb.y+vNa*9.));')};m.customProgramCacheKey=()=>'arch';return m};

// 窓の穴。車1台に1枚の絵を作り、赤=横の窓、緑=前後のななめの窓（上半分）と床の穴（下半分）、青=まっすぐな前後の窓 として、その点だけ描かない
class Cut{
 constructor(){this.S=[];this.T=[];this.E=[];this.D=[];this.mid=0}
 tex(def){if(this.t)return this.t;const X=this.X=def.L/2+.4,Y=this.Y=def.H+.4,Z=this.Z=def.W/2+.1,w=1024,h=512,c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,w,h);k.globalCompositeOperation='lighter';
  const pol=(col,P)=>{k.fillStyle=col;k.beginPath();for(const[a,b]of P)k.lineTo(a*w,b*h);k.fill()},x=v=>(v+X)/X/2,z=v=>(v+Z)/Z/2;
  for(const P of this.S)pol('#f00',P.map(p=>[x(p[0]),p[1]/Y]));for(const P of this.T)pol('#0f0',P.map(p=>[x(p[0]),z(p[1])/2]));for(const P of this.D)pol('#0f0',P.map(p=>[x(p[0]),.5+z(p[1])/2]));for(const[f,P]of this.E)pol('#00f',P.map(p=>[(f>0?0:.5)+z(p[0])/2,p[1]/Y]));
  const t=this.t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;return t}
 // mode：'~' 屋根のまわり、'^' 下の車体
 put(m,def,mode){const t=this.tex(def),old=m.onBeforeCompile,key=m.customProgramCacheKey();m.side=T.DoubleSide;m.onBeforeCompile=s=>{old(s);s.uniforms.uM={value:t};s.uniforms.uS={value:new T.Vector4(this.X,this.Y,this.Z,this.mid)};
   s.fragmentShader='uniform sampler2D uM;uniform vec4 uS;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n{float ux=(vOb.x+uS.x)/uS.x*.5,uz=(vOb.z+uS.z)/uS.z*.5,uy=vOb.y/uS.y;'+(mode=='^'?'if(texture2D(uM,vec2(ux,.5+uz*.5)).g>.5)discard;}':'if(max(max(texture2D(uM,vec2(ux,uy)).r,texture2D(uM,vec2(ux,min(uz*.5,.498))).g),texture2D(uM,vec2((vOb.x>uS.w?0.:.5)+uz*.5,uy)).b)>.5)discard;}')).replace('#include <opaque_fragment>','if(!gl_FrontFacing)outgoingLight=vec3(dot(outgoingLight,vec3(.3)))*.3;\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>key+mode;return m}
}
// 車の下の影。角のまるい四角
let blobT;const underShadow=(c,o=1,y=.012)=>{blobT??=canvasTex(128,128,k=>{k.shadowColor='#000';k.shadowBlur=22;k.shadowOffsetX=300;k.fillStyle='#000';k.beginPath();k.roundRect(-300+17,17,94,94,16);k.fill()});const m=new T.Mesh(new T.PlaneGeometry(c.def.L*1.2,c.def.W*1.42),new T.MeshBasicMaterial({map:blobT,transparent:true,opacity:o,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.rotation.x=-PI/2;m.position.y=y;m.renderOrder=1;c.root.add(m);c.blobM=m};
// すける窓。色は暗くし、うつりこみはそのままの強さで重ねる
const pane=a=>{const m=new T.MeshStandardMaterial({color:0x000000,roughness:.04,metalness:0,transparent:true,opacity:a,depthWrite:false,premultipliedAlpha:true,envMapIntensity:1.7});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <premultiplied_alpha_fragment>','').replace('#include <fog_fragment>',T.ShaderChunk.fog_fragment.replace('fogColor,','fogColor*diffuseColor.a,'))};m.customProgramCacheKey=()=>'pane';return m};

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
 box(mat,w,h,d,x,y,z,r=.03,rx=0,ry=0,rz=0){return this.add(mat,(r<.02||max(w,h,d)<.3||/seat|dark|steel|wood/.test(mat)?sbox:rbox)(w,h,d,r),x,y,z,rx,ry,rz)}
 box2(mat,w,h,d,x,y,z,r=.03,rx=0,ry=0,rz=0){return this.two(mat,()=>(r<.02||max(w,h,d)<.3?sbox:rbox)(w,h,d,r),x,y,z,rx,ry,rz)}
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
   const m=new T.Mesh(G,typeof mk=='string'?this.car.mat(mk):mk);m.castShadow=!/glass|win|lamp|well|tub/.test(mk);m.receiveShadow=true;if(m.castShadow)m.material.shadowSide=T.DoubleSide;m.name=mk;this.g.add(m)}this.b.clear()}
}

// ---------- 車 ----------
class Car extends Bag{
 constructor(def,color,lite){
  super(null,new T.Group());this.lite=lite;this.car=this;this.def=def;this.bags=[this];this.body=new T.Group();this.g.add(this.body);const root=this.g;this.g=this.body;this.root=root;
  this.M={};this.arch=[0,0,0].map(()=>new T.Vector4(0,-99,0,0));this.sh=[];this.wheels=[];this.beacons=[];this.color=color??def.col;this.lampOn=0;this.actV=0;this.actT=0;
  this.eye=[.2,1.1,.36];this.cut=new Cut();def.make(this);if(this.cabX)furnish(this,def.room);this.driver();for(const b of this.bags)b.done();this.disposables=[];
 }
 // 運転する人。走るときだけ見せる
 driver(){const e=this.eye,b=this.part(e[0]-.04,e[1],e[2]);this.man=b.g;this.man.visible=false;if(this.def.id=='formula')return;b.add('skin',new T.SphereGeometry(.1,16,12).scale(.95,1.15,.85),0,-.02,0);b.add('hair',new T.SphereGeometry(.112,16,10,0,TAU,0,PI*.52).scale(1,1.1,.92),-.012,.0,0,0,0,.25);b.cyl('skin',.045,.05,.12,-.01,-.15,0,'y',10);b.box('cloth',.21,.42,.4,-.05,-.4,0,.09);const[hx,hy,fy]=this.hand??[.42,-.28];for(const s of[1,-1]){const q=[hx*.42,min(-.44,hy-.06),s*.22];b.rod('cloth',[-.03,-.27,s*.19],q,.05,8);b.rod('skin',q,[hx,hy,s*.13],.034,8);if(fy){b.rod('cloth',[0,-.6,s*.1],[.4,-.6,s*.13],.075,8);b.rod('cloth',[.4,-.6,s*.13],[.47,fy+.08,s*.13],.055,8);b.box('dark',.26,.09,.1,.53,fy+.03,s*.13,.03)}}if(this.house){this.house.add(this.man);this.man.position.sub(this.house.position)}}
 // 運転席から見るときは、運転する人と窓のガラスをかくす
 inside(v){this.man.visible=!v;if(this.halo)this.halo.visible=!v;for(const k in this.M)if(k.startsWith('win')||k=='clear')this.M[k].visible=!v}
 mat(k){if(this.M[k])return this.M[k];const q=k[k.length-1];if(q=='~'||q=='^'){const z=k.slice(0,-1),had=this.M[z];delete this.M[z];const m=this.cut.put(this.mat(z),this.def,q);delete this.M[z];if(had)this.M[z]=had;return this.M[k]=m}
  let m;const A=x=>arched(x,this.arch);
  if(k=='paint'){m=A(gloss(this.color,this.def.met??.35));if(this.def.bands)banded(m,this.def.bands)}
  else if(k[0]=='#')m=A(gloss(parseInt(k.slice(1),16)));           // 塗り分けの色
  else if(k=='glass')m=A(new T.MeshStandardMaterial({color:0x0c1114,roughness:.06,metalness:.1,envMapIntensity:1.5}));
  else if(k=='winF')m=pane(.3);else if(k=='win')m=pane(.46);else if(k=='winD')m=pane(.8);
  else if(k=='tub')m=new T.MeshStandardMaterial({color:0x2a2b2d,roughness:.95,side:T.BackSide});else if(k=='skin')m=std(0xd8a27e,.7,0);else if(k=='hair')m=std(0x2a211c,.8,0);else if(k=='cloth')m=std(0x3d5f86,.9,0);
  else if(k=='clear')m=new T.MeshStandardMaterial({color:0xaac4cc,roughness:.05,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false,envMapIntensity:1.6});
  else if(k=='trim')m=A(std(0x17191b,.62,.1));else if(k=='dark')m=std(0x1d1f22,.7,.2);else if(k=='well')m=new T.MeshBasicMaterial({color:0x040405,side:T.DoubleSide});
  else if(k=='chrome')m=A(std(0xe4e8ea,.16,1));else if(k=='steel')m=std(0x8b9196,.42,.75);else if(k=='rim'){m=std(this.def.rim??0xc3c8cc,.26,.85);m.side=T.DoubleSide}else if(k=='rubber')m=std(0x1a1a1b,.88,0);
  else if(k=='seat')m=std(this.def.seat??0x8a7a68,.7,0,{side:T.DoubleSide});else if(k=='wood')m=std(0xa9824f,.8,0);else if(k=='load')m=std(0x8a6d4b,1,0);
  else if(k=='lampF')m=A(std(0xe6edf0,.12,.25,{emissive:0xfff3d8,emissiveIntensity:0}));else if(k=='lampR')m=A(std(0x9c0d10,.18,.1,{emissive:0xff1a12,emissiveIntensity:.12}));else if(k=='lampA')m=A(std(0xf08a12,.2,.1,{emissive:0xff8a00,emissiveIntensity:.05}));
  else if(k=='beaconR')m=std(0xc0141a,.2,.1,{emissive:0xff1420,emissiveIntensity:.1});else if(k=='beaconA')m=std(0xe88a10,.2,.1,{emissive:0xff9a10,emissiveIntensity:.1});
  else throw new Error('mat '+k);return this.M[k]=m}
 setColor(c){this.color=c;for(const k of['paint','paint~','paint^'])if(this.M[k])this.M[k].color.set(c)}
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
 // 窓：ガラスを貼り、その内がわの車体に穴をあける
 winSide(mat,x0,x1,lo,up,rd=.05){const L=typeof lo=='function'?lo:()=>lo,U=typeof up=='function'?up:()=>up,e=.007,P=[],Q=[],cr=x=>{const d=min(x-x0,x1-x);return d>=rd?0:rd-sqrt(max(0,rd*rd-(rd-d)**2))};for(let i=0;i<=40;i++){const v=i/40,x=mix(x0+e,x1-e,v-sin(TAU*v)/TAU*.8),a=L(x)+cr(x)+e,b=U(x)-cr(x)-e;if(b>a){P.push([x,a]);Q.unshift([x,b])}}this.cut.S.push([...P,...Q]);return this.sideSkin(mat,x0,x1,lo,up,.005,rd)}
 winTop(mat,x0,x1,w,rd=.07){const e=.007,cr=x=>{const d=max(0,min(x-x0,x1-x));return d>=rd?0:rd-sqrt(max(0,rd*rd-(rd-d)**2))},f=x=>w(x)-cr(x),P=[],Q=[];for(let i=0;i<=40;i++){const v=i/40,x=mix(x0+e,x1-e,v-sin(TAU*v)/TAU*.8);P.push([x,f(x)-e]);Q.unshift([x,-f(x)+e])}this.cut.T.push([...P,...Q]);return this.topSkin(mat,x0,x1,x=>-f(x),f,.005,false,max(18,round((x1-x0)/.045)),12)}
 winEnd(mat,f,z0,z1,lo,up,rd=.06){const e=.007,cr=z=>{const d=max(0,min(z-z0,z1-z));return d>=rd?0:rd-sqrt(max(0,rd*rd-(rd-d)**2))},P=[],Q=[];for(let i=0;i<=40;i++){const v=i/40,z=mix(z0+e,z1-e,v-sin(TAU*v)/TAU*.8);P.push([z,lo+cr(z)+e]);Q.unshift([z,up-cr(z)-e])}this.cut.E.push([f,[...P,...Q]]);
  const X=f*(this.def.L/2+.3),n=24;return this.skin(mat,n,10,(u,v)=>{const z=mix(z0,z1,u-sin(TAU*u)/TAU*.7),c=cr(z);return[X,mix(lo+c,up-c,v),z]},[-f,0,0],this.def.L*.6,.005)}
 // 上から見た、面の高さ
 topY(x,z){const p=this.hit([x,this.def.H+.5,z],[0,-1,0],this.def.H+.5);return p?p[1]:0}
 // 座席
 seatAt(x,y,z,w=.48,h=.6,mat='seat'){this.box(mat,.5,.15,w,x+.12,y,z,.06,0,0,.08);this.box(mat,.14,h,w*.96,x-.15,y+h/2,z,.06,0,0,.2);for(const s of[1,-1])this.box(mat,.17,h*.8,.07,x-.12,y+h*.45,z+s*(w/2-.035),.03,0,0,.2);this.rod('steel',[x-.21,y+h*.95,z-.05],[x-.235,y+h+.08,z-.05],.007,5);this.rod('steel',[x-.21,y+h*.95,z+.05],[x-.235,y+h+.08,z+.05],.007,5);return this.box(mat,.09,.16,.25,x-.235,y+h+.13,z,.04,0,0,.15)}
 bench(x,y,w,h=.58,mat='seat'){this.box(mat,.48,.15,w,x+.12,y,0,.06,0,0,.08);this.box(mat,.15,h,w,x-.15,y+h/2,0,.06,0,0,.22);for(const z of w>1.15?[-w*.33,0,w*.33]:[-w*.27,w*.27])this.box(mat,.08,.13,.23,x-.24,y+h+.08,z,.04,0,0,.15);return this}
 steer(x,y,z,r=.18,tilt=.42){this.add('dark',new T.TorusGeometry(r,.015,8,28),x,y,z,0,PI/2,0);this.box('dark',.03,.03,r*1.9,x+.01,y,z,.01);this.box('dark',.035,.11,.12,x+.01,y-.02,z,.015);this.rod('dark',[x+.01,y,z],[x+.3,y-.12,z],.025);return this}
 // 横のすじ（ドアの合わせ目など）
 line(pts,w=.0085,mat='trim',eps=.003){for(let i=0;i<pts.length-1;i++){const[a,b]=[pts[i],pts[i+1]],dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy),nx=-dy/l*w/2,ny=dx/l*w/2,n=max(2,round(l/.025));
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
     const q=t-w-.03,n=30,P=[],I=[],R=ar+.004,at=a=>this.sh[0].W(x+cos(a)*ar*1.015,r+.01+sin(a)*ar*1.015);const lim=k=>max(-.35,min(0,Math.asin(clamp((this.sh[0].bot(clamp(x+k*ar,this.sh[0].x0,this.sh[0].x1))-r-.005)/ar,-1,1)))),a0=lim(1),a1=PI-lim(-1);let lw=t;for(let i=0;i<=n;i++)if(at(i/n*PI)>0){lw=at(i/n*PI);break}for(let i=0;i<=n;i++){const a=mix(a0,a1,i/n),W=at(a);if(W>0)lw=W;const X=x+cos(a)*R,Y=r+.01+sin(a)*R;P.push(X,Y,s*q,X,Y,s*(lw-.006));if(i<n)I.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();this.add('well',g);this.add('well',new T.CircleGeometry(ar+.006,24,a0,a1-a0),x,r+.01,s*q)}
   const T0=this.sh[0],tp=min(r+ar-.01,T0.top(x)-.13,T0.top(x+ar)-.1,T0.top(x-ar)-.1);this.box('well',ar*2,tp-.14,2*(t-w-.03),x,(tp+.14)/2,0,.01)}
  for(const s of[1,-1]){const st0=new T.Group();st0.position.set(x,r,s*t);this.root.add(st0);const sp=new T.Group();st0.add(sp);if(st!='plain'&&st!='farm'&&st!='steel'&&!this.lite){const k=new Bag(this,st0);this.bags.push(k);const R=r*(st=='steel'?.6:.72);k.box(this.def.cal??(this.def.go>4.4?'#c21f1f':'dark'),R*.24,R*.62,.06,(front?-1:1)*R*.56,.02,(s>0?1:-1)*w*.12,.015)}const b=new Bag(this,sp);this.bags.push(b);const f=s>0?1:-1;wheelGeo(b,r,w,st,f);if(dual)wheelGeo(b,r,w,'plain',f,-f*(w+.05));this.wheels.push({st:st0,sp,r,front,s,x,t})}
  return this}
 dispose(){this.cut.t?.dispose();this.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();const m=o.material;if(m.map)m.map.dispose();m.dispose()}});this.root.removeFromParent()}
}
// タイヤとホイールの形
const wheelGeo=(b,r,w,st,f,dz=0)=>{
 const R=st=='steel'||st=='plain'?r*.6:st=='farm'?r*.55:r*.72,h=w/2,V=P=>P.map(p=>new T.Vector2(p[0],p[1]));
 // 接地面のみぞ
 const gr=[-.42,0,.42].flatMap(k=>[[r,k*h-.012],[r-.012,k*h-.008],[r-.012,k*h+.008],[r,k*h+.012]]);
 const half=[[R*.98,.8],[R*1.03,.93],[mix(R,r,.35),1.0],[mix(R,r,.6),1.01],[mix(R,r,.66),.985],[mix(R,r,.85),.95],[r*.985,.83],[r,.68]].map(p=>[p[0],p[1]*h]),pts=[...half.map(p=>[p[0],-p[1]]),...(st=='farm'?[]:gr),...half.reverse()];
 b.add('rubber',new T.LatheGeometry(V(pts),40),0,0,dz,PI/2);const z=dz+f*h*.6,ring=(m,P,n=40)=>{if(f<0)P=P.map(p=>[p[0],-p[1]]).reverse();const g=new T.LatheGeometry(V(P),n);b.add(m,g,0,0,dz,PI/2)};
 if(st=='plain'){b.add('dark',cyl(R*.98,R*.98,w*.5,24),0,0,dz,PI/2);return}
 if(st=='farm')for(let i=0;i<22;i++){const a=i/22*TAU,k=i%2?1:-1,g=sbox(r*.1,r*.09,w*.6,.008);g.rotateY(k*.55);g.translate(0,r*.99,k*w*.22);b.add('rubber',g,0,0,dz,0,0,a)}
 // リムの筒と、外のふち
 ring('rim',[[R*1.0,-h*.86],[R*.8,-h*.75],[R*.9,h*.2],[R*.925,h*.72],[R*.955,h*.84],[R*1.0,h*.9],[R*1.02,h*.86]]);b.add('dark',cyl(R*.9,R*.9,.01,28),0,0,dz-f*h*.55,PI/2);
 const spoke=(a,w0,w1,l0,l1,th,mat='rim')=>{const s=new T.Shape(V([[l0,-w0/2],[l1,-w1/2],[l1,w1/2],[l0,w0/2]])),bv=min(.007,w1*.2),g=new T.ExtrudeGeometry(s,{depth:th,steps:1,bevelEnabled:true,bevelSize:bv,bevelThickness:bv,bevelSegments:1,bevelOffset:-bv}),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=p.getX(i)/R;p.setZ(i,p.getZ(i)-th/2+(k*k-.5)*R*.11)}if(f<0){g.scale(1,1,-1);for(let i=0;i<p.count;i+=3)for(const A of[p,g.attributes.normal]){const x=A.getX(i),y=A.getY(i),q=A.getZ(i);A.setXYZ(i,A.getX(i+1),A.getY(i+1),A.getZ(i+1));A.setXYZ(i+1,x,y,q)}}g.computeVertexNormals();b.add(mat,g,0,0,z,0,0,a)};
 if(st=='five')for(let i=0;i<5;i++){spoke(i/5*TAU+PI/2,R*.36,R*.26,R*.1,R*.95,.03);spoke(i/5*TAU+PI/2,R*.07,R*.07,R*.3,R*.86,.044,'dark')}
 else if(st=='twin')for(let i=0;i<5;i++)for(const k of[-.17,.17])spoke(i/5*TAU+PI/2+k,R*.12,R*.13,R*.12,R*.95,.03);
 else if(st=='multi')for(let i=0;i<10;i++)spoke(i/10*TAU,R*.13,R*.1,R*.1,R*.95,.028);
 else if(st=='mesh')for(let i=0;i<16;i++)spoke(i/16*TAU+(i%2?.05:-.05),R*.07,R*.055,R*.1,R*.95,.026);
 else if(st=='cap'){b.add('rim',cyl(R*.94,R*.8,.03,30),0,0,z,f*PI/2);b.add('chrome',new T.SphereGeometry(R*.42,20,8,0,TAU,0,PI/2).scale(1,.6,1),0,0,z,f*PI/2);ring('chrome',[[R*.66,h*.7],[R*.7,h*.74],[R*.74,h*.7]])}
 else if(st=='steel'||st=='farm'){ring('rim',[[R*.93,h*.5],[R*.8,h*.42],[R*.66,h*.55],[R*.5,h*.6],[R*.44,h*.4],[R*.3,h*.4]]);b.add('rim',cyl(R*.34,R*.26,h*.55,20),0,0,dz+f*h*.5,f*PI/2);for(let i=0;i<10;i++){const a=i/10*TAU;b.add('well',cyl(R*.07,R*.07,.012,10),cos(a)*R*.73,sin(a)*R*.73,dz+f*h*.51,PI/2)}for(let i=0;i<8;i++){const a=(i+.5)/8*TAU;b.add('steel',cyl(R*.045,R*.045,.035,6),cos(a)*R*.55,sin(a)*R*.55,dz+f*(h*.58+.012),PI/2)}}
 else if(st=='cover'){ring('rim',[[R*.94,h*.7],[R*.8,h*.78],[R*.3,h*.74],[.001,h*.76]]);for(let i=0;i<9;i++){const g=sbox(R*.4,R*.085,.014,.006);b.add('well',g,cos(i/9*TAU)*R*.63,sin(i/9*TAU)*R*.63,dz+f*h*.765,0,0,i/9*TAU)}}
 if(st=='steel'||st=='farm'||st=='cap')return;
 b.add('rim',cyl(R*.21,R*.17,.045,20),0,0,z+f*.006,f*PI/2);b.add('rim',cyl(R*.1,R*.085,.012,16),0,0,z+f*.032,f*PI/2);
 if(st!='cover'){for(let i=0;i<5;i++){const a=i/5*TAU+PI/10*3;b.add('dark',cyl(R*.03,R*.03,.02,6),cos(a)*R*.145,sin(a)*R*.145,z+f*.028,PI/2)}b.add('steel',cyl(R*.72,R*.72,.018,32),0,0,dz+f*w*.1,PI/2);b.add('dark',cyl(R*.34,R*.34,.05,20),0,0,dz+f*w*.12,PI/2)}
};

