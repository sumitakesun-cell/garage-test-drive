
// ===================================================================
// ガレージ
// ===================================================================
const canvasTex=(w,h,f,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(o.rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...o.rep)}return t};
const RX=25,RZ=22,RH=10;
// 写りこみ用の、光の帯がならんだ部屋
const studioEnv=pm=>{const s=new T.Scene(),b=(w,h,d,x,y,z,c)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:c}));m.position.set(x,y,z);s.add(m)},C=v=>new T.Color(v,v,v*.97);
 const r=new T.Mesh(new T.BoxGeometry(44,12,44),new T.MeshBasicMaterial({color:0x55595a,side:T.BackSide}));r.position.y=5;s.add(r);b(44,.1,44,0,-.95,0,0x6d6c68);b(44,2.6,.2,0,.4,-21.8,0x0f4d49);b(44,2.6,.2,0,.4,21.8,0x0f4d49);
 for(const z of[-12,-4,4,12])b(30,.1,1.0,0,9.5,z,C(9));b(.2,5,12,-21.7,4,0,C(3.2));b(.2,5,12,21.7,4,0,C(2.2));const e=pm.fromScene(s,.015);s.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});return e};
class Garage{
 constructor(pm){
  const S=this.scene=new T.Scene();S.background=new T.Color(0x2b3234);this.envRT=studioEnv(pm);S.environment=this.envRT.texture;S.environmentIntensity=.8;
  const add=(g,m,x=0,y=0,z=0,ry=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=ry;o.receiveShadow=true;S.add(o);return o};
  const M=(c,r=.8,m=0,o)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
  // かべ：上は白、下は深い緑
  const wall=canvasTex(1024,512,(k,w,h)=>{k.fillStyle='#d9d8cf';k.fillRect(0,0,w,h);k.fillStyle='#0f5b57';k.fillRect(0,h*.64,w,h*.36);k.fillStyle='#dc3b17';k.fillRect(0,h*.625,w,h*.015);k.fillStyle='#0002';for(let x=0;x<w;x+=128)k.fillRect(x,0,2,h);k.fillStyle='#0b4643';k.fillRect(0,h*.97,w,h*.03);for(let i=0;i<900;i++){k.fillStyle=`rgba(0,0,0,${hsh(i,1)*.025})`;k.fillRect(hsh(i,2)*w,hsh(i,3)*h,60*hsh(i,4),40*hsh(i,5))}},{rep:[4,1]});
  const wm=M(0xffffff,.85,0,{map:wall});
  for(const[w,x,z,r]of[[RX*2,0,-RZ,0],[RX*2,0,RZ,PI],[RZ*2,-RX,0,PI/2],[RZ*2,RX,0,-PI/2]])add(new T.PlaneGeometry(w,RH),wm,x,RH/2,z,r);
  const ce=add(new T.PlaneGeometry(RX*2,RZ*2),M(0x3a4244,.95),0,RH,0);ce.rotation.x=PI/2;
  // 天井のはりと明かり
  const lamp=new T.MeshBasicMaterial({color:new T.Color(3,2.95,2.8)}),beam=M(0x20292b,.7,.4);this.lamp=lamp;
  for(let x=-20;x<=20;x+=8)add(new T.BoxGeometry(.3,.5,RZ*2),beam,x,RH-.35,0);for(const z of[-15,-7.5,0,7.5,15])for(const x of[-14,0,14]){add(new T.BoxGeometry(9,.08,.34),lamp,x,RH-.85,z);add(new T.BoxGeometry(9.2,.1,.6),beam,x,RH-.77,z)}
  // シャッター
  const sh=canvasTex(512,512,(k,w,h)=>{for(let y=0;y<h;y+=16){const g=k.createLinearGradient(0,y,0,y+16);g.addColorStop(0,'#c9cdca');g.addColorStop(.7,'#a9afac');g.addColorStop(1,'#7f8683');k.fillStyle=g;k.fillRect(0,y,w,16)}});
  const sm=M(0xffffff,.5,.4,{map:sh}),fr=M(0x20292b,.6,.3);for(const x of[-15.5,-5.2,5.2,15.5]){add(new T.PlaneGeometry(6.4,5),sm,x,2.5,RZ-.06,PI);for(const s of[-3.35,3.35])add(new T.BoxGeometry(.3,5.3,.2),fr,x+s,2.6,RZ-.1);add(new T.BoxGeometry(7,.6,.4),fr,x,5.3,RZ-.2)}
  // 大きな看板
  const sg=canvasTex(1400,260,(k,w,h)=>{k.fillStyle='#dc3b17';k.fillRect(0,0,w,h);k.fillStyle='#fbfaf5';k.font='400 170px "Dela Gothic One","Hiragino Sans",sans-serif';k.textAlign='center';k.textBaseline='middle';k.fillText('ガレージ試乗会',w/2,h/2+8)});add(new T.PlaneGeometry(13,2.4),M(0xffffff,.6,0,{map:sg}),0,5.2,-RZ+.08);
  // 工具だな・作業台・タイヤの山・ドラム缶
  const red=M(0xb92c12,.35,.3),st=M(0x9aa2a4,.4,.7),dk=M(0x1d2224,.7,.2),wood=M(0xa87c4a,.8),rub=M(0x1b1b1c,.9);
  const boxes=(g,m,L)=>{const o=new T.InstancedMesh(g,m,L.length),q=new T.Object3D();L.forEach(([x,y,z,sx=1,sy=1,sz=1,r=0],i)=>{q.position.set(x,y,z);q.scale.set(sx,sy,sz);q.rotation.set(0,r,0);q.updateMatrix();o.setMatrixAt(i,q.matrix)});o.receiveShadow=true;S.add(o)};
  const u=new T.BoxGeometry(1,1,1),R=[],Sx=[],D=[],W=[];
  for(const x of[-19,-16.6,-14.2]){R.push([x,.95,-RZ+.6,2.2,1.7,.9]);for(let i=0;i<6;i++)Sx.push([x,.32+i*.26,-RZ+1.07,1.9,.03,.03])}
  for(const x of[14,18]){W.push([x,1,-RZ+.7,3.6,.1,1.1]);for(const s of[-1.6,1.6])D.push([x+s,.5,-RZ+.7,.1,1,1]);D.push([x,2.4,-RZ+.12,3.4,1.4,.06]);for(let i=0;i<9;i++)Sx.push([x-1.4+i*.35,2.45+hsh(i,x)*.2,-RZ+.18,.06,.5+hsh(i,3)*.5,.04])}
  for(const z of[-14,14])for(const y of[.6,1.8,3])D.push([-RX+.7,y,z,1.1,.08,5]),D.push([-RX+.7,1.6,z-2.5,1.1,3.2,.08]),D.push([-RX+.7,1.6,z+2.5,1.1,3.2,.08]);
  boxes(u,red,R);boxes(u,st,Sx);boxes(u,dk,D);boxes(u,wood,W);
  const ty=new T.TorusGeometry(.33,.13,10,22),tl=[];for(const z of[-14,14])for(const y of[1.1,2.3,3.5])for(let i=0;i<13;i++)tl.push([-RX+.72,y,z-2.1+i*.35]);boxes(ty,rub,tl);const tz=ty.clone().rotateX(PI/2);boxes(tz,rub,[0,1,2,3].flatMap(i=>[[9.6,.14+i*.26,-RZ+1.2],[10.7,.14+i*.26,-RZ+1.5]]).slice(0,7));
  boxes(new T.CylinderGeometry(.32,.32,.95,20),M(0x1d58b5,.4,.3),[[-11.6,.48,-RZ+.9],[-10.9,.48,-RZ+.9],[-11.2,.48,-RZ+1.6]]);
  // かべのポスター
  const post=(bg,fg,a,b,x,z,ry,shape)=>add(new T.PlaneGeometry(2.4,3.2),M(0xffffff,.7,0,{map:canvasTex(384,512,(k,w,h)=>{k.fillStyle=bg;k.fillRect(0,0,w,h);k.fillStyle=fg;shape(k,w,h);k.font='400 54px "Dela Gothic One",sans-serif';k.textAlign='center';k.fillText(a,w/2,400);k.font='700 27px "Zen Kaku Gothic New",sans-serif';k.fillText(b,w/2,452)})}),x,3.6,z,ry);
  const carS=(k,w)=>{k.beginPath();k.moveTo(40,270);k.lineTo(50,225);k.lineTo(120,210);k.quadraticCurveTo(170,150,240,155);k.quadraticCurveTo(280,165,300,212);k.lineTo(345,228);k.lineTo(348,270);k.closePath();k.fill();for(const x of[110,280]){k.beginPath();k.arc(x,272,30,0,TAU);k.fill()}};
  post('#f0b92b','#1a2123','安全運転','ゆっくり走ろう',RX-.06,-9,-PI/2,carS);post('#0f5b57','#fbfaf5','点検の日','タイヤとオイルを見よう',RX-.06,0,-PI/2,(k,w)=>{k.beginPath();k.arc(w/2,190,110,0,TAU);k.arc(w/2,190,52,0,TAU,true);k.fill()});post('#dc3b17','#fbfaf5','試乗会','どれでも乗れます',RX-.06,9,-PI/2,carS);
  // 床：つやのあるコンクリート。車がうっすら映る
  const fl=canvasTex(1024,1024,(k,w,h)=>{k.fillStyle='#8d8f8a';k.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=hsh(i,9)>.5?255:0;k.fillStyle=`rgba(${v},${v},${v},${hsh(i,8)*.03})`;const r=6+70*hsh(i,7);k.beginPath();k.arc(hsh(i,1)*w,hsh(i,2)*h,r,0,TAU);k.fill()}k.strokeStyle='#0003';k.lineWidth=2;for(let i=0;i<=4;i++){k.beginPath();k.moveTo(i*w/4,0);k.lineTo(i*w/4,h);k.moveTo(0,i*h/4);k.lineTo(w,i*h/4);k.stroke()}},{rep:[2.5,2.2]});
  this.rt=new T.WebGLRenderTarget(512,512,{type:T.HalfFloatType,samples:0});this.mx=new T.Matrix4();this.vc=new T.PerspectiveCamera();
  const fm=M(0xffffff,.38,.0,{map:fl});fm.onBeforeCompile=s=>{s.uniforms.tR={value:this.rt.texture};s.uniforms.mR={value:this.mx};s.vertexShader='uniform mat4 mR;varying vec4 vR;varying vec3 vFw;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 wp=modelMatrix*vec4(transformed,1.);vFw=wp.xyz;vR=mR*wp;');
   s.fragmentShader='uniform sampler2D tR;varying vec4 vR;varying vec3 vFw;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`vec2 q=vR.xy/vR.w*.5+.5;vec3 rc=vec3(0.);float k=.0035;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 t=texture2D(tR,q+vec2(float(i),float(j)*1.6)*k).rgb;if(t.r>=0.&&t.r<60.&&t.g<60.&&t.b<60.)rc+=min(t,vec3(5.));}rc/=9.;
    float fr=pow(1.-clamp(normalize(cameraPosition-vFw).y,0.,1.),2.2);outgoingLight=mix(outgoingLight,rc,.1+.5*fr);\n#include <opaque_fragment>`)};
  this.floor=add(new T.PlaneGeometry(RX*2,RZ*2),fm);this.floor.rotation.x=-PI/2;
  // 主役の車の台のしるし
  const ring=add(new T.RingGeometry(6.3,6.45,90),new T.MeshStandardMaterial({color:0xf0b92b,roughness:.6}),0,.006);ring.rotation.x=-PI/2;this.ring=ring;
  // 接地のかげ
  this.blob=canvasTex(128,128,(k,w)=>{const g=k.createRadialGradient(64,64,10,64,64,62);g.addColorStop(0,'rgba(0,0,0,.85)');g.addColorStop(.6,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,0)');k.fillStyle=g;k.fillRect(0,0,w,w)});
  S.add(this.hemi=new T.HemisphereLight(0xffffff,0x77756c,.7));const l=this.key=new T.DirectionalLight(0xfff4e2,1.7);l.position.set(5,14,6);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.radius=6;l.shadow.bias=-.0006;l.shadow.normalBias=.03;const sc=l.shadow.camera;sc.left=sc.bottom=-7;sc.right=sc.top=7;sc.near=4;sc.far=28;S.add(l);
  this.slots=[-150,-112,-72,-22,24,68,110,152].map(a=>{const r=a/180*PI;return{x:sin(r)*18.2,z:-cos(r)*15.4,a:r,car:null}});this.cur=null;
 }
 shadowOf(c){const m=new T.Mesh(new T.PlaneGeometry(c.def.L*1.12,c.def.W*1.35),new T.MeshBasicMaterial({map:this.blob,transparent:true,depthWrite:false,toneMapped:false}));m.rotation.x=-PI/2;m.position.y=.012;m.renderOrder=1;c.root.add(m);c.blobM=m}
 put(c){if(this.cur)this.cur.dispose();this.cur=c;c.root.position.set(0,0,0);c.root.rotation.set(0,0,0);this.scene.add(c.root);this.shadowOf(c);const L=max(6.3,c.def.L/2+1);this.ring.scale.setScalar(L/6.3);const s=max(7,c.def.L*.75+(c.tall?3:0)),sc=this.key.shadow.camera;sc.left=sc.bottom=-s;sc.right=sc.top=s;sc.updateProjectionMatrix()}
 // まわりにならぶ車
 park(k,def,color){const s=this.slots[k];if(s.car){if(s.car.def.id==def.id)return;s.car.dispose()}const c=s.car=new Car(def,color);c.root.position.set(s.x,0,s.z);c.root.rotation.y=PI/2+s.a+PI+(k%2?.25:-.2);c.root.traverse(o=>{o.castShadow=false});this.scene.add(c.root);this.shadowOf(c)}
 hide(cam){const l=hypot(cam.position.x,cam.position.z)||1;for(const s of this.slots)if(s.car){const d=(s.x*cam.position.x+s.z*cam.position.z)/l/hypot(s.x,s.z);s.car.root.visible=d<.25}}
 // 床にうつる絵を先に描く
 mirror(R,cam,tgt){const v=this.vc,p=cam.position;v.position.set(p.x,-p.y,p.z);v.up.set(0,-1,0);v.lookAt(tgt.x,-tgt.y,tgt.z);v.projectionMatrix.copy(cam.projectionMatrix);v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);v.updateMatrixWorld();this.mx.multiplyMatrices(v.projectionMatrix,v.matrixWorldInverse);
  this.floor.visible=this.ring.visible=false;const b=[];this.scene.traverse(o=>{if(o.renderOrder==1&&o.visible){o.visible=false;b.push(o)}});const a=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;const tm=R.toneMapping;R.toneMapping=T.NoToneMapping;R.setRenderTarget(this.rt);R.clear();R.render(this.scene,v);R.setRenderTarget(null);R.toneMapping=tm;R.shadowMap.autoUpdate=a;this.floor.visible=this.ring.visible=true;b.forEach(o=>o.visible=true)}
 free(){for(const s of this.slots)if(s.car){s.car.dispose();s.car=null}if(this.cur){this.cur.dispose();this.cur=null}}
}
