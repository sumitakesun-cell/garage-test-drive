
// ===================================================================
// 診断ログ（あとから動きを確かめるための記録。個人の情報や秘密は入れない）
// ===================================================================
const LOGK='garage-shijo-log',AK='garage-shijo-alive',SK='garage-shijo-set';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let logs=load(LOGK,[]);logs=Array.isArray(logs)?logs.filter(Array.isArray):[];let logT=0;const saveLog=()=>{logT=0;save(LOGK,logs)};
function log(k,d=''){const z=logs[logs.length-1];if(z&&/error|reject/.test(k)&&z[1]==k&&z[2]===d)z[3]=(z[3]||1)+1;else{logs.push([new Date().toISOString().slice(0,19)+'Z',k,d]);while(logs.length>250){const i=logs.findIndex(l=>l[1]=='fps');logs.splice(max(0,i),1)}}if(!logT)logT=setTimeout(saveLog,800)}
addEventListener('error',e=>log('error',`${e.message} @${e.lineno}:${e.colno}`));addEventListener('unhandledrejection',e=>log('reject',String(e.reason)));
const T00=Date.now(),prevEnd=load(AK,null);let gone=false;const alive=st=>{if(!gone)save(AK,{st,sec:round((Date.now()-T00)/1000)})};alive('run');setInterval(()=>{if(!document.hidden)alive('run')},5000);
addEventListener('pagehide',()=>{log('close');alive('close');gone=true;saveLog()});addEventListener('pageshow',e=>{if(e.persisted){gone=false;alive('run')}});
log('start',{v:'1.0',前回:prevEnd&&prevEnd.st+' '+prevEnd.sec+'秒'});

const set=Object.assign({vol:1,easy:1,hq:1,others:1,auto:0,cam:0,car:'coupe',course:'circuit',cols:{},best:{}},load(SK,{}));{const ob=o=>o&&typeof o=='object'&&!Array.isArray(o)?o:{},n=(k,m,d)=>{const v=set[k];set[k]=Number.isInteger(v)&&v>=0&&v<=m?v:d};set.cols=ob(set.cols);set.best=ob(set.best);n('vol',2,1);n('easy',1,1);n('hq',1,1);n('others',1,1);n('auto',1,0);n('cam',4,0);if(!COURSES.some(c=>c.id==set.course))set.course='circuit'}if(!byId[set.car])set.car='coupe';
const keep=()=>save(SK,set);

// ---------- 描く道具 ----------
const cv=$('cv'),R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const pm=new T.PMREMGenerator(R),cam=new T.PerspectiveCamera(40,1,.1,3200);
{const g=R.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');log('gpu',{gpu:x?String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)).slice(0,80):'?',dpr:devicePixelRatio,size:innerWidth+'x'+innerHeight})}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();log('context-lost');saveLog();setTimeout(()=>{const d=document.createElement('div');d.id='dead';d.innerHTML='<p>画面がとまってしまいました。</p><button class="pill">開き直す</button>';d.querySelector('button').onclick=()=>location.reload();document.body.append(d)},2500)});cv.addEventListener('webglcontextrestored',()=>{log('context-back');location.reload()});
let scale=1,W=1,H=1;const calmMq=matchMedia('(prefers-reduced-motion:reduce)');
const wide=()=>W>=800||(W>H&&H<=520);
const resize=()=>{W=innerWidth;H=innerHeight;R.setPixelRatio(min(devicePixelRatio||1,set.hq?2:1.25)*scale);R.setSize(W,H,false);cam.aspect=W/H;view()};
// 案内板にかくれない所の真ん中に車がくるように、絵の中心をずらす
const view=()=>{cam.clearViewOffset();if(mode=='garage'&&!calm){const b=$('panel').getBoundingClientRect();if(wide())cam.setViewOffset(W+b.width,H,0,0,W,H);else cam.setViewOffset(W,H+b.height-50,0,0,W,H);
  if(wide())cam.setViewOffset(W,H,-b.width/2,0,W,H);else cam.setViewOffset(W,H,0,(b.height-56)/2,W,H)}cam.updateProjectionMatrix()};

// ---------- 音 ----------
const Snd=(()=>{let A,out,eng,sir,noise,skid,wind;const vol=()=>[0,.42,1][set.vol];
 // [idleの高さ, 回したときの高さ, こもり具合, 音量, ざらつき]
 const E={gas:[34,150,700,.13,.05],kei:[40,175,820,.12,.06],retro:[28,105,600,.15,.1],sport:[38,205,1250,.13,.05],v8:[30,170,1350,.15,.08],rally:[36,195,1500,.14,.1],v10:[46,330,2300,.11,.04],v12:[44,350,2600,.1,.03],diesel:[24,92,520,.17,.12],truck:[18,66,430,.21,.16],tractor:[15,58,480,.2,.2]};
 const init=()=>{if(A)return A.state!='running'&&A.resume().catch(()=>{});const C=window.AudioContext||window.webkitAudioContext;if(!C)return;A=new C();out=A.createGain();const cp=A.createDynamicsCompressor();out.connect(cp).connect(A.destination);out.gain.value=vol();const b=A.createBuffer(1,A.sampleRate*2,A.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;noise=b;
  const nz=(f,q,t)=>{const s=A.createBufferSource();s.buffer=b;s.loop=true;const l=A.createBiquadFilter();l.type=t;l.frequency.value=f;l.Q.value=q;const g=A.createGain();g.gain.value=0;s.connect(l).connect(g).connect(out);s.start();return g};skid=nz(1500,2.5,'bandpass');wind=nz(500,.5,'lowpass')};
 const engine=t=>{if(!A)return;stop();const e=E[t]||E.gas,g=A.createGain(),f=A.createBiquadFilter();g.gain.value=0;f.type='lowpass';f.Q.value=1.2;f.connect(g).connect(out);const os=[[1,'sawtooth',.5],[1.007,'sawtooth',.4],[.5,'square',.35],[2.01,'sawtooth',.16]].map(([k,ty,v])=>{const o=A.createOscillator(),q=A.createGain();o.type=ty;q.gain.value=v;o.connect(q).connect(f);o.start();return[o,k]});const n=A.createBufferSource();n.buffer=noise;n.loop=true;const ng=A.createGain();ng.gain.value=e[4];n.connect(ng).connect(f);n.start();eng={g,f,os,n,e};rpm(0,0)};
 const rpm=(r,load)=>{if(!eng)return;const e=eng.e,t=A.currentTime,h=mix(e[0],e[1],r);for(const[o,k]of eng.os)o.frequency.setTargetAtTime(h*k,t,.04);eng.f.frequency.setTargetAtTime(mix(e[2]*.45,e[2]*1.5,r*.6+load*.4),t,.06);eng.g.gain.setTargetAtTime(e[3]*(.45+.4*load+.25*r),t,.06)};
 const stop=()=>{if(eng){const q=eng;eng=null;q.g.gain.setTargetAtTime(0,A.currentTime,.08);setTimeout(()=>{q.os.forEach(o=>o[0].stop());q.n.stop();q.g.disconnect()},500)}};
 const horn=big=>{init();if(!A)return;const t=A.currentTime,g=A.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.13,t+.02);g.gain.setValueAtTime(.13,t+.42);g.gain.linearRampToValueAtTime(0,t+.5);g.connect(out);for(const f of big?[185,233,277]:[392,494]){const o=A.createOscillator();o.type='sawtooth';o.frequency.value=f;const l=A.createBiquadFilter();l.frequency.value=big?1300:2400;o.connect(l).connect(g);o.start(t);o.stop(t+.55)}};
 const siren=(k)=>{init();if(sir){sir.g.gain.setTargetAtTime(0,A.currentTime,.05);const q=sir;clearInterval(q.iv);sir=null;setTimeout(()=>{q.o.stop();q.g.disconnect()},400)}if(!k||!A)return;const o=A.createOscillator(),g=A.createGain(),l=A.createBiquadFilter();l.type='lowpass';l.frequency.value=2300;o.type=k=='ambulance'?'triangle':'sawtooth';g.gain.value=k=='ambulance'?.13:.055;o.connect(l).connect(g).connect(out);let n=A.currentTime+.05;const plan=()=>{while(n<A.currentTime+1.5){if(k=='ambulance'){o.frequency.setValueAtTime(960,n);o.frequency.setValueAtTime(770,n+.65);n+=1.3}else{const a=k=='fire'?[330,740]:[430,900];o.frequency.setValueAtTime(a[0],n);o.frequency.linearRampToValueAtTime(a[1],n+1.6);o.frequency.setValueAtTime(a[1],n+2.6);o.frequency.linearRampToValueAtTime(a[0],n+4);n+=4}}};plan();o.start();sir={o,g,iv:setInterval(plan,500)}};
 const hit=v=>{if(!A)return;const t=A.currentTime,s=A.createBufferSource(),l=A.createBiquadFilter(),g=A.createGain();s.buffer=noise;l.frequency.value=320;g.gain.setValueAtTime(min(.6,v),t);g.gain.exponentialRampToValueAtTime(.001,t+.25);s.connect(l).connect(g).connect(out);s.start(t);s.stop(t+.3)};
 return{init,engine,rpm,stop,horn,siren,hit,air:(sk,wi)=>{if(A){skid.gain.setTargetAtTime(sk,A.currentTime,.05);wind.gain.setTargetAtTime(wi,A.currentTime,.1)}},vol:()=>{if(out)out.gain.setTargetAtTime(vol(),A.currentTime,.05)},pause:()=>A&&A.suspend(),back:()=>{if(A&&A.state!='running')A.resume().catch(()=>{})},get on(){return!!eng}}})();
document.addEventListener('visibilitychange',()=>{if(document.hidden){log('hide');Snd.pause();alive('hide');keys.clear();press={}}else{log('show');Snd.back();last=performance.now()}});

// 電話などで音が止まったあと、次にさわったときに音をもどす
for(const n of['pointerup','touchend','keydown'])addEventListener(n,()=>Snd.back(),{capture:true,passive:true});

// ---------- 画面の切りかえ ----------
let mode='',garage,course,car,calm=false,drv=null,last=performance.now(),time=0,press={},ready=false;const keys=new Set();
const colorOf=d=>set.cols[d.id]??d.col;
const wipe=async f=>{$('wipe').classList.remove('off');await new Promise(r=>setTimeout(r,calmMq.matches?20:230));try{await f()}finally{last=performance.now();setTimeout(()=>$('wipe').classList.add('off'),60)}};
let tT=0;const toast=(s,ms=1700)=>{$('msg').textContent=s;$('msg').classList.add('on');clearTimeout(tT);tT=setTimeout(()=>$('msg').classList.remove('on'),ms)};
const sheet=(id,o=true)=>{$(id).hidden=!o;if(o){$(id).scrollTop=0;$(id).querySelector('[data-x]').focus({preventScroll:true});keys.clear();press={};if(mode=='drive'){Snd.air(0,0);Snd.rpm(0,0)}}else last=performance.now()};
const sheetOpen=()=>['sList','sCrs','sSet'].some(i=>!$(i).hidden);

// ---------- ガレージ ----------
const orb={az:.72,el:.2,d:9,taz:.72,tel:.2,td:9,idle:0,auto:true,y:.7,shot:0};
const fitD=()=>{const d=car.def,p=wide()?(W-$('panel').offsetWidth)/H:W/(H-$('panel').offsetHeight+40),a=calm?W/H:p,v=Math.tan(20/180*PI)*(calm||wide()?1:(H-$('panel').offsetHeight)/H),s=max(d.H*.85,(d.L*.44+.25)/min(1.9,a*1.02));const D=s/v+d.W*.5+max(0,d.L-5)*.5;orb.fv=max(1,D/15);return clamp(D,4.2,15)};
let act={t:0,on:false},rev=0,revT=0,sirenOn=false;
const actName=d=>d.act;
const showCar=(id,quiet)=>{const d=byId[id];set.car=id;keep();log('car',id);const t=performance.now();car=new Car(d,colorOf(d));garage.put(car);const dt=round(performance.now()-t);if(dt>250)log('slow-car',id+' '+dt+'ms');act={t:0,on:false};car.act?.(0);car.lights(0);if(sirenOn)siren(false);if(Snd.on)Snd.engine(d.snd);
 $('kind').textContent=d.kind;$('name').textContent=d.name;const nm=$('name');nm.style.fontSize='';const box=nm.parentElement.clientWidth;if(nm.scrollWidth>box)nm.style.fontSize=floor(parseFloat(getComputedStyle(nm).fontSize)*box/nm.scrollWidth)+'px';
 $('spec').innerHTML=[['長さ',d.L.toFixed(1)+'m'],['重さ',(d.t<1?round(d.t*1000)+'kg':d.t.toFixed(1)+'t')],['力',d.hp+'馬力'],['最高速',d.v+'km/h']].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('tip').textContent=`${d.sub}。${d.tip}`;
 $('cols').innerHTML=d.cols?d.cols.map((c,i)=>`<button data-c="${c}" aria-label="色 ${i+1}" class="${c==car.color?'on':''}"><i style="background:#${c.toString(16).padStart(6,'0')}"></i></button>`).join(''):'<p>この車の色は決まっています</p>';
 $('aSiren').hidden=!d.siren;$('aAct').hidden=!d.act;$('aAct').textContent=d.act||'';for(const b of['aLight','aSiren','aAct'])$(b).classList.remove('on');orb.y=d.H*.44;fit();neighbors()};
const fit=()=>{view();orb.td=fitD();if(!orb.set){orb.d=orb.td;orb.set=1}};
const neighbors=()=>{const i=CARS.findIndex(c=>c.id==set.car);garage.slots.forEach((s,k)=>{s.want=CARS[mod(i+[1,4,7,10,13,17,21,24][k],CARS.length)]})};
const step=d=>{if(busy)return;busy=true;const i=CARS.findIndex(c=>c.id==set.car);wipe(()=>showCar(CARS[mod(i+d,CARS.length)].id)).finally(()=>busy=false)};let busy=false;
const siren=v=>{sirenOn=v;Snd.siren(v?car.def.siren:null);$('aSiren').classList.toggle('on',v);$('dSiren').classList.toggle('on',v)};
const toGarage=()=>wipe(()=>{if(sirenOn)siren(false);Snd.stop();Snd.air(0,0);$('aEng').classList.remove('on');if(drv){log('drive-end',{course:course.def.id,car:set.car,m:round(drv.odo)});drv.ais.forEach(a=>a.car.dispose());drv=null}if(course){course.dispose();course=null}if(!garage)garage=new Garage(pm);mode='garage';$('drive').hidden=true;$('garage').hidden=false;R.toneMappingExposure=.95;orb.set=0;showCar(set.car)});
const setCalm=v=>{calm=v;$('garage').hidden=v;$('calm').hidden=!v;orb.shot=0;orb.set=0;orb.auto=true;calmText();fit();log('calm',v)};const calmText=()=>{$('cName').textContent=car.def.name;$('cTip').textContent=car.def.sub+'　画面をさわると戻ります'};
let calmN=0;
const garageTick=dt=>{
 if(calm){orb.shot+=dt;const s=orb.shot%5,k=floor(orb.shot/5);if(k>=3&&!busy){busy=true;const i=CARS.findIndex(c=>c.id==set.car);wipe(()=>{showCar(CARS[(i+1)%CARS.length].id);calmText();orb.shot=0;calmN++}).finally(()=>busy=false)}
  const V=[[.55,.16,1,.2],[2.5,.34,.92,-.16],[-1.0,.09,.78,.12]][min(k,2)];orb.az=V[0]+V[3]*s/5*(calmN%2?-1.4:1.4);orb.el=V[1];orb.d=fitD()*V[2]*(1-.04*s/5);if(car.act){car.act(act.t=sst(1,4,orb.shot-5))}if(car.def.spin)act.on=true}
 else{orb.idle+=dt;if(orb.auto&&orb.idle>2.5&&!calmMq.matches)orb.taz+=dt*.13;const k=1-exp(-dt*7);orb.az=mix(orb.az,orb.taz,k);orb.el=mix(orb.el,orb.tel,k);orb.d=mix(orb.d,orb.td,k);
  if(car.act){const g=act.on?1:0,v=dt/(car.def.id=='fire'?5:car.def.id=='shovel'?3.2:1.8);act.t=clamp(act.t+clamp(g-act.t,-v,v),0,1);car.act(act.t*act.t*(3-2*act.t))}}
 if(car.spinG&&act.on)car.spinG.rotation[car.spinAx||'x']-=dt*(car.spinAx?7:1.6);
 beacons(car,time,sirenOn);
 if(Snd.on){revT=max(0,revT-dt);rev=mix(rev,revT>0?.82:0,1-exp(-dt*(revT>0?5:2.4)));Snd.rpm(rev,revT>0?1:0);car.body.rotation.x=sin(time*46)*.0012*(1+rev*2)}else car.body.rotation.x=0;
 const tall=car.tall?car.tall(act.t):0,y=orb.y+tall*.32,D=min(orb.d+tall*1.05,19.8),c=cos(orb.el);cam.fov=Math.atan(Math.tan(PI/9)*(orb.fv||1))*360/PI;cam.position.set(cos(orb.az)*c*D,max(.32,y+sin(orb.el)*D),sin(orb.az)*c*D);cam.position.y=min(cam.position.y,8);cam.position.x=clamp(cam.position.x,-RX+.8,RX-.8);cam.position.z=clamp(cam.position.z,-RZ+.8,RZ-.8);const tg=new T.Vector3(0,y,0);cam.near=.1;cam.up.set(0,1,0);cam.lookAt(tg);cam.updateProjectionMatrix();cam.updateMatrixWorld();garage.hide(cam);
 // まわりの車は1台ずつ作る（動きが止まって見えないように）
 if(!busy){const s=garage.slots.find(s=>s.want&&s.car?.def.id!=s.want.id);if(s&&time-(garage.lt||0)>.12){garage.lt=time;garage.park(garage.slots.indexOf(s),s.want,colorOf(s.want));s.want=null}}
 if(set.hq)garage.mirror(R,cam,tg);R.render(garage.scene,cam)};
const beacons=(c,t,on)=>{for(const[k,v]of[['beaconR',on],['beaconA',true]])if(c.M[k])c.M[k].emissiveIntensity=v?(sin(t*(k=='beaconR'?15:9))>0?5:.4):.1};

// 一覧の小さな絵。1台ずつ描く
const thumb=async()=>{const S=garage.scene,q=[...document.querySelectorAll('.cell canvas')].filter(c=>!c.done);const tc=new T.PerspectiveCamera(26,1.6,.1,60);for(const c of q){if($('sList').hidden)return;const d=byId[c.dataset.id],k=new Car(d,colorOf(d)),vis=S.children.map(o=>o.visible);
  S.children.forEach(o=>{if(!o.isLight)o.visible=false});const bg=S.background;S.background=new T.Color(0xcdd2ce);S.add(k.root);const D=(d.L*1.18+1.7)*1.28;tc.position.set(.78*D,.32*D+d.H*.3,.62*D).multiplyScalar(.93);tc.lookAt(0,d.H*.45,0);const w=min(320,cv.width),h=round(w*.625),r=R.getPixelRatio();R.setViewport(0,0,w/r,h/r);R.setScissor(0,0,w/r,h/r);R.setScissorTest(true);R.render(S,tc);c.getContext('2d').drawImage(cv,0,cv.height-h,w,h,0,0,320,200);c.done=1;R.setScissorTest(false);R.setViewport(0,0,W,H);k.dispose();S.children.forEach((o,i)=>o.visible=vis[i]??true);S.background=bg;await new Promise(r=>setTimeout(r,8))}};
const listUI=()=>{$('lists').innerHTML=KINDS.map(k=>`<h3>${k}</h3><div class="grid">${CARS.filter(c=>c.kind==k).map(c=>`<button class="cell${c.id==set.car?' on':''}" data-id="${c.id}"><canvas width="320" height="200" data-id="${c.id}"></canvas><b>${c.name}</b><span>${c.sub}</span></button>`).join('')}</div>`).join('')};

// ---------- 試乗 ----------
const CAMS=['後ろから','運転席','前から','中継','上から'];
const dashBoard=(W,ez)=>{const g=new T.Group(),m=new T.MeshStandardMaterial({color:0x202426,roughness:.85}),k=new T.MeshStandardMaterial({color:0x0e1011,roughness:.5,emissive:0x15191c,emissiveIntensity:.35}),b=(w,h,d,x,y,z,q=m)=>{const o=new T.Mesh(rbox(w,h,d,.05),q);o.position.set(x,y,z);g.add(o);return o};b(.42,.9,W-.14,.82,-.82,-ez);b(1.3,.9,.08,.3,-.8,ez>0?W/2-ez-.11:-W/2-ez+.11);b(.2,.12,.44,.66,-.33,0,k);const cv=document.createElement('canvas');cv.width=192;cv.height=36;const tx=new T.CanvasTexture(cv),sc=new T.Mesh(new T.BoxGeometry(.02,.055,.3),new T.MeshBasicMaterial({map:tx}));sc.position.set(.56,-.33,0);g.add(sc);let last;g.speed=v=>{if(v===last)return;last=v;const q=cv.getContext('2d');q.fillStyle='#0c2a31';q.fillRect(0,0,192,36);q.fillStyle='#bff3ee';q.font='700 30px sans-serif';q.textAlign='right';q.fillText(v,112,29);q.font='700 18px sans-serif';q.textAlign='left';q.fillText('km/h',120,28);tx.needsUpdate=true};const w=new T.Group();w.position.set(.5,-.33,0);w.rotation.z=.32;const s=new T.Group();s.rotation.y=PI/2;w.add(s);const t=new T.Mesh(new T.TorusGeometry(.18,.017,10,36),k);s.add(t);for(const a of[0,PI,-PI/2]){const o=new T.Mesh(rbox(.17,.03,.02,.008),k);o.position.set(cos(a)*.09,sin(a)*.09,0);o.rotation.z=a;s.add(o)}s.add(new T.Mesh(new T.SphereGeometry(.05,14,10).scale(1,1,.5),k));g.add(w);g.wheel=s;g.col=w;return g};
class Drive{
 constructor(def,cid){
  const C=course;this.c=new Car(def,colorOf(def));C.scene.add(this.c.root);car=this.c;underShadow(car,.62,.05);car.act?.(0);car.lights(C.def.night?1:0);
  this.vm=(def.dv??def.v)/3.6;const dirt=C.def.dirt?(def.dirt??.8):1;this.go=def.go*mix(1,dirt,.4);this.mu=(5.4+4.6*def.grip)*dirt*(C.def.dirt?.72:1);this.LW=max(1.8,abs(car.wheels.find(w=>w.x>0)?.x-min(...car.wheels.map(w=>w.x)))||def.L*.55);
  this.dash=dashBoard(def.W,car.eye[2]);this.dash.scale.setScalar(.22);this.dash.position.set(...car.eye);this.dash.visible=false;{const e=car.eye,q=car.sh[0],h=q&&def.id!='bus'&&q.x1>e[0]+.75?q.top(e[0]+.75)+.035-e[1]:-.28,u=clamp(h,-.28,-.17);this.dash.children.forEach(o=>{if(o!=this.dash.col)o.position.y+=u+.37});this.dash.col.position.y=min(-.3,u-.18)}this.open=['formula','roadster','fork','tractor'].includes(def.id);car.root.add(this.dash);
  if(C.def.night){const l=this.lamp=new T.SpotLight(0xfff0d0,42,130,.42,.8,.8);l.position.set(def.L/2-.1,.8,0);l.target.position.set(def.L/2+22,-.9,0);car.root.add(l,l.target)}
  this.off=-C.hw*.48;this.odo=0;this.lapT=0;this.best=set.best[cid+':'+def.id]||0;this.laps=0;this.lapOK=false;this.st=0;this.roll=this.pit=0;this.vy=0;this.gas=this.brk=this.sl=this.ac=this.la=this.om=0;this.auto=!!set.auto;this.cx=new T.Vector3();this.cl=new T.Vector3();this.snap=true;this.tv=0;this.place(C.n-9);
  this.ais=[];if(set.others){const pool=CARS.filter(c=>c.id!=def.id&&(c.dv??c.v)>=90&&c.L<9&&(!C.def.dirt||c.L>3.5)).sort(()=>Math.random()-.5).slice(0,3);pool.forEach((d,i)=>{const k=new Car(d,colorOf(d),true);C.scene.add(k.root);underShadow(k,.62,.05);k.act?.(0);k.man.visible=true;k.lights(C.def.night?1:0);this.ais.push({car:k,s:22+i*46,v:0,off:-C.hw*.48,def:d,vm:min(d.v/3.6,30+i*2.5)})})}
  this.sm=[];const g=new T.InstancedMesh(new T.PlaneGeometry(2.4,2.4),new T.MeshBasicMaterial({color:C.def.night?0x4a4a50:C.def.dirt?0xc9a878:0xe6e6e6,map:canvasTex(64,64,(k,w)=>{const q=k.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=q;k.fillRect(0,0,w,w)}),transparent:true,depthWrite:false}),40);g.frustumCulled=false;g.count=0;C.scene.add(g);this.smoke=g;this.mapInit()}
 place(i){const C=course;this.i=mod(i,C.n);const[x,y,z]=C.at(this.i,this.off);this.x=x;this.z=z;this.y=y;this.th=this.ph=C.yaw(this.i);this.v=0;this.q=C.find(x,z,this.i);this.snap=true}
 // 道にそうための、ハンドルの向きと速さの目安
 guide(off){const C=course,la=5+abs(this.v)*.62,p=C.at(this.q.s+la/DS,off),a=atan2(-(p[2]-this.z),p[0]-this.x)-this.th,al=atan2(sin(a),cos(a));return clamp(-Math.atan(2*this.LW*sin(al)/la)/this.dmax(),-1,1)}
 vsafe(k=.62,v=this.v,s=this.q.s,mu=this.mu){const C=course;let m=99;const far=min(170,12+v*v/7);for(let d=2;d<far;d+=4){const K=abs(C.K[mod(round(s+d/DS),C.n)]);if(K>.002)m=min(m,sqrt(mu*k/K+2*3.6*max(0,d-8)))}return m}
 dmax(){return min(.52,Math.atan(this.LW*this.mu*1.12/max(9,this.v*this.v))+.012)}
 step(dt){const C=course,D=car.def;let gas=0,brk=0,us=0,hb=0;
  if(keys.has('ArrowUp')||keys.has('w')||press.gas)gas=1;if(keys.has('ArrowDown')||keys.has('s')||press.brk)brk=1;if(keys.has('ArrowLeft')||keys.has('a'))us-=1;if(keys.has('ArrowRight')||keys.has('d'))us+=1;if(keys.has(' '))hb=1;if(press.st)us=press.st;
  const v0=this.v,vs=this.vsafe();
  if(this.auto){// 前に遅い車がいたら、となりの車線から追いこす
   let want=-C.hw*.48;for(const a of this.ais){const ds=mod(a.s-this.q.s+C.n/2,C.n)-C.n/2;if(ds>-5&&ds*DS<10+v0*1.1&&a.v<v0+3)want=C.hw*.42}this.lane=mix(this.lane??this.off,want,1-exp(-dt*1.1));us=this.guide(this.lane);const t=min(vs,this.vm*.96);gas=v0<t-.4?1:v0<t?.4:0;brk=v0>t+1.2?clamp((v0-t)/4,.2,1):0;hb=0}
  else if(set.easy&&this.v>-.3){const e=C.hw-1.4,g=this.guide(clamp(this.q.d,-e,e));us=clamp(us+g*(1-abs(us)*.8),-1,1);if(v0>vs*1.1+1&&!brk){gas=0;brk=.55}}
  this.st+=(us-this.st)*(1-exp(-dt*(abs(us)<abs(this.st)?9:5.5)));
  const out=abs(this.q.d)-C.hw,grass=out>.6&&!C.def.night,off=grass?.62:1;
  let a=0;if(gas)a+=this.go*gas*max(0,1-(max(0,this.v)/this.vm)**1.7)*(grass?.75:1);else a-=sign(this.v)*(.55+abs(this.v)*.018);if(brk){if(this.v>.4)a-=(this.mu*.92)*brk;else a-=this.v>-4?2.2:0}if(hb)a-=sign(this.v)*4;if(grass&&this.v>this.vm*.4&&this.v>9)a-=(D.dirt?2.4:5);
  const f=C.F[this.q.i];a-=G*f[2]*.55*sign(cos(this.th-C.yaw(this.q.i))||1)*(abs(this.v)>1||gas?1:0);
  const nv=this.v+a*dt;this.v=!gas&&!brk&&nv*this.v<0?0:nv;if(!gas&&!brk&&abs(this.v)<.12)this.v=0;
  const w=-this.v*Math.tan(this.st*this.dmax())/this.LW,wm=this.mu*off/max(2,abs(this.v))*(hb?1.5:1);const om=clamp(w,-wm,wm);this.th+=om*dt;let sl=atan2(sin(this.th-this.ph),cos(this.th-this.ph));this.ph+=sl*(1-exp(-dt*(hb&&this.v>6?1.5:7.5*D.grip**.5*off)));sl=atan2(sin(this.th-this.ph),cos(this.th-this.ph));this.sl=sl;if(abs(sl)>.12)this.v-=this.v*abs(sl)*dt*.8;
  this.x+=cos(this.ph)*this.v*dt;this.z-=sin(this.ph)*this.v*dt;this.odo+=abs(this.v)*dt;
  let q=C.find(this.x,this.z,this.q.i);const lim=C.lim-D.W/2+.1;
  if(abs(q.d)>lim){const e=abs(q.d)-lim,s=sign(q.d),g=C.F[q.i];this.x+=g[1]*s*e;this.z-=g[0]*s*e;const ya=C.yaw(q.i),r=atan2(sin(this.ph-ya),cos(this.ph-ya)),into=-sin(r)*s*this.v;if(into>.4){if(into>2.5){Snd.hit(into*.06);this.shake=min(.5,into*.04);log('wall',{s:q.i,kmh:round(this.v*3.6)})}const fw=abs(r)<PI/2;const na=ya+(fw?0:PI)+(fw?1:-1)*s*.02;this.ph=na;this.th+=atan2(sin(na-this.th),cos(na-this.th))*min(1,.35+dt*6);this.v*=max(.35,1-into*.035)}q=C.find(this.x,this.z,q.i)}
  // 逆走・一周
  const p0=this.q.s,p1=q.s;let ds=p1-p0;if(ds>C.n/2)ds-=C.n;if(ds<-C.n/2)ds+=C.n;if(this.lapOK)this.lapT+=dt;this.prog=(this.prog||0)+ds;
  if(p0>C.n*.8&&p1<C.n*.2){if(this.lapOK&&this.prog>C.n*.9){const t=this.lapT,k=course.def.id+':'+D.id;this.laps++;log('lap',{course:course.def.id,car:D.id,t:+t.toFixed(2),auto:this.auto});if(!this.usedAuto&&(!this.best||t<this.best)){const first=!this.best;this.best=set.best[k]=+t.toFixed(2);keep();toast((first?'1周できました ':'自己ベスト ')+fmt(t),3000)}else toast('1周 '+fmt(t),2600)}this.lapOK=true;this.lapT=0;this.prog=0;this.usedAuto=false}if(this.auto)this.usedAuto=true;
  this.wrong=cos(this.th-C.yaw(q.i))<-.4&&this.v>3;this.q=q;this.i=q.i;this.lost=!this.auto&&(cos(this.th-C.yaw(q.i))<0||(gas||brk)&&abs(this.v)<1&&abs(q.d)>C.hw)?(this.lost||0)+dt:0;
  // ほかの車
  const rev=cos(this.th-C.yaw(q.i))<0;for(const o of this.ais){const vt=min(o.vm,this.vsafe.call({v:o.v},.42,o.v,o.s,8.5));let bl=99;for(const b of this.ais)if(b!=o){const g=mod(b.s-o.s,C.n)*DS;if(g<26)bl=min(bl,b.v*.9+(g-9)*.4)}const pg=mod(this.q.s-o.s,C.n)*DS;if(pg<22&&abs(this.q.d-o.off)<2)bl=min(bl,max(0,rev?-this.v:this.v)*.95+(pg-(D.L+o.def.L)/2-2.5)*.6);const t=max(0,min(vt,bl));o.v+=clamp(t-o.v,-7*dt,min(3.2,o.def.go)*dt);o.s=mod(o.s+o.v*dt/DS,C.n);
   const gap=mod(o.s-q.s+C.n/2,C.n)-C.n/2,dl=(D.L+o.def.L)/2,dw=(D.W+o.def.W)/2,la=q.d-o.off;if(abs(gap*DS)<dl&&abs(la)<dw){const ox=dl-abs(gap*DS),oz=dw-abs(la);if(oz<ox){const s=sign(la)||1,g=C.F[q.i];this.x-=g[1]*s*oz;this.z+=g[0]*s*oz}else if(rev){const g=C.F[q.i],s=gap>0?-1:1;this.x+=g[0]*s*ox;this.z+=g[1]*s*ox;if(gap<0&&this.v>0){if(this.v+o.v>1.5){Snd.hit((this.v+o.v)*.05);this.shake=min(.5,(this.v+o.v)*.03)}this.v*=-.15;o.v*=.2}}else if(gap>0){if(this.v>o.v+1.5)Snd.hit((this.v-o.v)*.05);this.x-=cos(this.ph)*ox;this.z+=sin(this.ph)*ox;this.v=min(this.v,o.v*.96);o.v+=1.2}else{o.v=min(o.v,max(0,this.v)*.9);o.s=mod(o.s-ox/DS,C.n)}this.q=C.find(this.x,this.z,this.q.i)}}
  this.ac=(this.v-v0)/dt;this.la=om*this.v;this.gas=gas;this.brk=brk;this.om=om;this.grass=grass}
 pose(c,x,z,th,q,v,dt,ac,la){const C=course,D=c.def,cx=cos(th),sx=-sin(th),l=D.L*.32,w=D.W*.42,h=(a,b)=>{const X=x+cx*a-sx*b,Z=z+sx*a+cx*b;return C.h(C.find(X,Z,q.i,4))},f=h(l,0),b=h(-l,0),r=h(0,w),e=h(0,-w),y=(f+b+r+e)/4;const k=1-exp(-dt*9),soft=D.t>4||D.H>2.2?.011:D.grip>1.3?.0025:.006;c.py=c.py==null?y:mix(c.py,y,1-exp(-dt*22));c.pp=mix(c.pp??0,Math.atan2(f-b,l*2),k);c.pr=mix(c.pr??0,Math.atan2(e-r,w*2),k);c.dr=mix(c.dr??0,clamp(la,-9,9)*soft,1-exp(-dt*5));c.dp=mix(c.dp??0,clamp(ac,-9,9)*soft*.55,1-exp(-dt*5));
  c.root.position.set(x,c.py,z);c.root.rotation.set(0,0,0);c.root.rotateY(th);c.root.rotateZ(c.pp);c.root.rotateX(c.pr);c.body.rotation.set(c.dr,0,c.dp);c.body.position.y=0;
  for(const s of c.wheels){s.sp.rotation.z-=v*dt/s.r}c.tracks?.forEach(t=>t(c.trk=(c.trk||0)+v*dt));if(c.def.spin&&c.spinG)c.spinG.rotation[c.spinAx||'x']-=dt*(c.spinAx?5:1)}
 draw(dt){const D=car.def;this.pose(car,this.x,this.z,this.th,this.q,this.v,dt,this.ac||0,this.la||0);const sa=-this.st*this.dmax()*1.0;for(const w of car.wheels)if(w.front)w.st.rotation.y=sa*(D.rearSteer?-1:1);car.rear(this.brk>0);
  if(D.id=='hyper')car.act(this.wing=mix(this.wing||0,this.v>28||this.brk&&this.v>12?1:0,1-exp(-dt*3)));if(D.id=='popup'&&course.def.night)car.act(1);
  for(const o of this.ais){const p=course.at(floor(o.s),o.off),p2=course.at(floor(o.s)+1,o.off),t=o.s%1,x=mix(p[0],p2[0],t),z=mix(p[2],p2[2],t),y0=course.yaw(floor(o.s)),y1=course.yaw(floor(o.s)+1),th=y0+atan2(sin(y1-y0),cos(y1-y0))*t;const K=course.K[floor(o.s)%course.n];this.pose(o.car,x,z,th,{i:floor(o.s)},o.v,dt,0,-K*o.v*o.v);for(const w of o.car.wheels)if(w.front)w.st.rotation.y=-K*3*(o.def.rearSteer?-1:1);beacons(o.car,time,false)}
  beacons(car,time,sirenOn);
  // けむり・土ぼこり
  const sk=abs(this.sl)>.075&&this.v>7,du=(course.def.dirt||this.grass)&&this.v>6;if((sk||du)&&this.sm.length<40&&Math.random()<dt*(sk?34:16)){const s=Math.random()<.5?1:-1,c=cos(this.th),n=-sin(this.th),a=-D.L*.33,b=s*D.W*.42;this.sm.push([this.x+c*a-n*b,car.py+.2,this.z+n*a+c*b,0,.8+Math.random()*.5])}
  const o=new T.Object3D();o.quaternion.copy(cam.quaternion);this.sm=this.sm.filter(p=>(p[3]+=dt)<p[4]);this.sm.forEach((p,i)=>{const k=p[3]/p[4];o.position.set(p[0],p[1]+k*1.1,p[2]);o.scale.setScalar((.22+k*1.3)*(1-k**4));o.updateMatrix();this.smoke.setMatrixAt(i,o.matrix)});this.smoke.count=this.sm.length;this.smoke.instanceMatrix.needsUpdate=true;
  // 音：速さから、ギアと回転数を決める
  const x=clamp(abs(this.v)/this.vm,0,1.05),ge=D.dv?1:D.v>250?7:5,g=min(ge-1,floor(x**.8*ge)),lo=(g/ge)**1.25,hi=((g+1)/ge)**1.25;let r=ge==1?x:mix(g?.42:.06,.96,clamp((x-lo)/(hi-lo),0,1));if(this.v<1&&this.gas)r=.3;this.rpm=mix(this.rpm||0,r,1-exp(-dt*9));Snd.rpm(this.rpm,this.gas);Snd.air(sk&&!course.def.dirt?min(.12,abs(this.sl)*.5):du?.04:0,min(.13,(abs(this.v)/60)**2*.11))}
 camera(dt){const D=car.def,m=set.cam,s=this.snap;course.roof?.forEach(o=>o.visible=m!=4);const f=new T.Vector3(cos(this.th),0,-sin(this.th)),p=car.root.position,c=D.cam,k=s?1:1-exp(-dt*6);this.dash.visible=m==1&&!this.open;if(this.dash.visible)this.dash.speed(round(abs(this.v)*3.6));car.inside(m==1);cam.up.set(0,1,0);cam.near=m==1?.03:.2;let fov=W<H?66:56;
  if(this.shake)this.shake=max(0,this.shake-dt*1.4);
  if(m==1){car.root.updateMatrixWorld();const e=new T.Vector3(...car.eye);cam.position.copy(car.root.localToWorld(e));const q=car.root.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0,-PI/2+this.st*-.1,0)));cam.quaternion.copy(q);cam.rotateX(-.05);cam.fov=W<H?74:62;this.dash.wheel.rotation.z=this.st*1.7;if(car.helm)car.helm.rotation.x=this.st*1.7;cam.updateProjectionMatrix();this.snap=false;return}
  if(m==2){this.fa=s?this.th:this.fa+atan2(sin(this.th-this.fa),cos(this.th-this.fa))*k;const d=(D.L/2+3.6+D.H*.8)*(W<H?1.15:1);cam.position.set(p.x+cos(this.fa-.32)*d,p.y+.75+D.H*.35,p.z-sin(this.fa-.32)*d);cam.lookAt(p.x,p.y+D.H*.5,p.z);fov=W<H?60:46}
  else if(m==3){const C=course,step=58,n=round(this.q.s/step),id=n;if(s||id!=this.tvi){this.tvi=id;let i=n*step+16,o=(n%2?1:-1)*(C.lim+(C.def.night?.1:1.6));if(C.def.night)i=o>0?round((i-7)/14)*14+7:round(i/14)*14;const u=C.tun,inT=u&&mod(i-u.a+20,C.n)<u.m+40;if(inT)o=u.sea*(C.lim-.3);const q=C.at(i,o),y=inT?2.6:C.def.night?3.4:n%3==0?6.5:2.6;this.tvp=new T.Vector3(q[0],q[1]+y,q[2])}cam.position.copy(this.tvp);const t=new T.Vector3(p.x,p.y+D.H*.5,p.z);if(s)this.cl.copy(t);else this.cl.lerp(t,1-exp(-dt*14));cam.lookAt(this.cl);const d=cam.position.distanceTo(p);fov=clamp(Math.atan((D.L*.95+2.2)/d*(W<H?1.5:1))*360/PI,9,62);this.tf=s?fov:mix(this.tf,fov,1-exp(-dt*5));fov=this.tf}
  else if(m==4){const t=new T.Vector3(p.x-f.x*6,p.y+38*(W<H?1.2:1),p.z-f.z*6);if(s)this.cx.copy(t);else this.cx.lerp(t,1-exp(-dt*5));cam.position.copy(this.cx);cam.lookAt(p.x+f.x*7,p.y,p.z+f.z*7);fov=50}
  else{this.ca=s?this.th:this.ca+atan2(sin(this.ph-this.ca),cos(this.ph-this.ca))*(1-exp(-dt*4.2));const d=(4.1+D.L*.62)*(W<H?1.12:1)+min(1.6,abs(this.v)*.02),h=1.15+D.H*.82;const y=p.y+h;this.cy=s?y:mix(this.cy,y,1-exp(-dt*8));cam.position.set(p.x-cos(this.ca)*d,this.cy,p.z+sin(this.ca)*d);cam.lookAt(p.x+f.x*3,p.y+D.H*.62,p.z+f.z*3);fov+=min(9,abs(this.v)*.12)}
  if(this.shake)cam.position.y+=sin(time*70)*this.shake*.16;cam.fov=fov;cam.updateProjectionMatrix();this.snap=false}
 mapInit(){const C=course,xs=C.P.map(p=>p.x),zs=C.P.map(p=>p.z),a=min(...xs),b=max(...xs),c=min(...zs),d=max(...zs),k=184/max(b-a,d-c);this.mp=(x,z)=>[104+(x-(a+b)/2)*k,104+(z-(c+d)/2)*k];const q=document.createElement('canvas');q.width=q.height=208;const g=q.getContext('2d');g.lineJoin='round';for(const[w,s]of[[13,'#0009'],[7,'#fff']]){g.lineWidth=w;g.strokeStyle=s;g.beginPath();C.P.forEach((p,i)=>{if(i%3==0)g.lineTo(...this.mp(p.x,p.z))});g.closePath();g.stroke()}this.mc=q}
 hud(){const g=$('map').getContext('2d');g.clearRect(0,0,208,208);g.drawImage(this.mc,0,0);const dot=(x,z,c,r)=>{const[a,b]=this.mp(x,z);g.fillStyle='#000a';g.beginPath();g.arc(a,b,r+3,0,TAU);g.fill();g.fillStyle=c;g.beginPath();g.arc(a,b,r,0,TAU);g.fill()};for(const o of this.ais)dot(o.car.root.position.x,o.car.root.position.z,'#f0b92b',5);dot(this.x,this.z,'#ff4a1f',9);
  $('spd').firstElementChild.textContent=round(abs(this.v)*3.6);$('lap').innerHTML=`${course.def.name}<br><b>${this.lapOK?fmt(this.lapT):'0:00.0'}</b>${this.best?`<br>ベスト ${fmt(this.best)}`:''}`;$('dRst').hidden=!(this.lost>1.5);if(this.wrong&&!this.wT){this.wT=1;toast('逆むきです')}else if(!this.wrong)this.wT=0}
}
const sign=v=>v>0?1:v<0?-1:0;
const fmt=t=>{const d=floor(t*10+1e-6);return floor(d/600)+':'+String(floor(d%600/10)).padStart(2,'0')+'.'+d%10};
const toDrive=cid=>wipe(async()=>{sheet('sCrs',false);set.course=cid;keep();if(sirenOn)siren(false);const t=performance.now();if(garage){garage.free();garage.rt.dispose();garage.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();const m=o.material;m.map?.dispose();m.dispose()}});garage.envRT.dispose();garage.key.shadow.map?.dispose();garage=null}
 const d=COURSES.find(c=>c.id==cid);course=new Course(d,pm);R.toneMappingExposure=d.exp;mode='drive';$('garage').hidden=true;$('calm').hidden=true;calm=false;$('drive').hidden=false;view();drv=new Drive(byId[set.car],cid);autoUI();$('dSiren').hidden=!car.def.siren;$('dCam').textContent=CAMS[set.cam];Snd.init();Snd.engine(car.def.snd);drv.draw(.016);drv.camera(.016);R.compile(course.scene,cam);log('drive',{course:cid,car:set.car,ms:round(performance.now()-t),auto:drv.auto});toast(drv.auto?'おまかせで走ります':matchMedia('(pointer:coarse)').matches?'左でハンドル、右でアクセル':'↑キーでスタート',2600)});
const autoUI=()=>{$('drive').classList.toggle('auto',drv.auto);$('dAuto').classList.toggle('on',drv.auto);$('dAuto').textContent=drv.auto?'自分で運転':'おまかせ'};
const setAuto=v=>{drv.auto=v;drv.lane=drv.q.d;set.auto=+v;keep();press={};knob(0);autoUI();log('auto',v)};
const nextCam=()=>{set.cam=(set.cam+1)%CAMS.length;keep();$('dCam').textContent=CAMS[set.cam];drv.snap=true;toast(CAMS[set.cam],900)};
let acc=0;const SUB=1/120;
const driveTick=dt=>{acc=min(acc+dt,.1);while(acc>=SUB){drv.step(SUB);acc-=SUB}drv.draw(dt);course.tick(time,dt,car.root.position);drv.camera(dt);if((drv.hf=(drv.hf||0)+1)%3==0)drv.hud();R.render(course.scene,cam)};

// ---------- 操作 ----------
const on=(id,f)=>$(id).addEventListener('click',f);
on('prev',()=>step(-1));on('next',()=>step(1));on('bList',()=>{listUI();sheet('sList');thumb()});on('bSet',()=>{segs();sheet('sSet')});on('dSet',()=>{segs();sheet('sSet')});on('bCalm',()=>setCalm(true));
on('go',()=>{$('crs').innerHTML=COURSES.map(c=>{const P=sampleCourse(c),x=P.map(p=>p.x),z=P.map(p=>p.z),a=min(...x),b=min(...z),k=100/max(max(...x)-a,max(...z)-b);return`<button data-c="${c.id}" style="background:${c.bg}"><svg viewBox="-4 -4 108 108" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"><path d="M${P.filter((_,i)=>i%6==0).map(p=>((p.x-a)*k).toFixed(1)+' '+((p.z-b)*k).toFixed(1)).join('L')}Z"/></svg><b>${c.name}</b><span>${c.sub}</span></button>`}).join('');segs();sheet('sCrs')});
$('crs').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b&&!busy){busy=true;Snd.init();toDrive(b.dataset.c).finally(()=>busy=false)}});
$('lists').addEventListener('click',e=>{const b=e.target.closest('.cell');if(b&&!busy){busy=true;sheet('sList',false);wipe(()=>showCar(b.dataset.id)).finally(()=>busy=false)}});
$('cols').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=+b.dataset.c;car.setColor(c);set.cols[car.def.id]=c;keep();for(const q of $('cols').children)q.classList.toggle('on',q==b)});
on('aLight',()=>{const v=!car.lampOn;car.lights(v?1:0);$('aLight').classList.toggle('on',v);if(car.def.id=='popup'){act.on=v;$('aAct').classList.toggle('on',v)}});
on('aEng',()=>{Snd.init();if(!Snd.on){Snd.engine(car.def.snd);revT=.5;$('aEng').classList.add('on')}else{Snd.stop();$('aEng').classList.remove('on')}});
on('aHorn',()=>Snd.horn(car.def.t>4));on('dHorn',()=>Snd.horn(car.def.t>4));on('aSiren',()=>siren(!sirenOn));on('dSiren',()=>siren(!sirenOn));
on('aAct',()=>{act.on=!act.on;$('aAct').classList.toggle('on',act.on);log('act',car.def.id+' '+act.on)});on('info',()=>{const o=$('panel').classList.toggle('open');$('info').classList.toggle('on',o);fit()});
const reset=()=>{drv.off=-course.hw*.48;drv.place(drv.i);drv.lost=0;log('reset')};on('dRst',reset);on('dBack',()=>{if(!busy){busy=true;toGarage().finally(()=>busy=false)}});on('dCam',nextCam);on('dAuto',()=>setAuto(!drv.auto));
for(const b of document.querySelectorAll('[data-x]'))b.addEventListener('click',()=>sheet(b.closest('.sheet').id,false));
const segs=()=>{for(const s of document.querySelectorAll('.seg'))for(const b of s.children){const v=+b.dataset.v==set[s.dataset.k];b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)}};
for(const s of document.querySelectorAll('.seg'))s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;set[s.dataset.k]=+b.dataset.v;keep();segs();log('set',s.dataset.k+'='+b.dataset.v);if(s.dataset.k=='vol'){Snd.init();Snd.vol()}if(s.dataset.k=='hq'){scale=1;resize();if(garage&&!set.hq){R.setRenderTarget(garage.rt);R.setClearColor(0x6b6d69,1);R.clear();R.setRenderTarget(null)}}});
on('logB',async()=>{const s=logs.map(l=>l.map(v=>typeof v=='object'?JSON.stringify(v):v).join(' | ')).join('\n');try{await navigator.clipboard.writeText(s);$('logB').textContent='コピーしました'}catch(e){const t=$('logT');t.hidden=false;t.value=s;t.focus();t.select();$('logB').textContent='下の文字をコピー'}setTimeout(()=>$('logB').textContent='コピー',2500)});
// ガレージ：指やマウスで回す・近づく
const pt=new Map();let pin=0;
cv.addEventListener('pointerdown',e=>{if(calm){setCalm(false);showCar(set.car);return}pt.set(e.pointerId,[e.clientX,e.clientY]);try{cv.setPointerCapture(e.pointerId)}catch(_){}pin=0});
cv.addEventListener('pointermove',e=>{const p=pt.get(e.pointerId);if(!p||mode!='garage')return;const dx=e.clientX-p[0],dy=e.clientY-p[1];pt.set(e.pointerId,[e.clientX,e.clientY]);orb.idle=0;if(pt.size==1){orb.taz+=dx*.0075;orb.tel=clamp(orb.tel+dy*.005,-.03,1.25)}else if(pt.size==2){const[a,b]=[...pt.values()],d=hypot(a[0]-b[0],a[1]-b[1]);if(pin)zoom(pin/d);pin=d}});
const zoom=k=>{orb.idle=0;const m=car.def.L*.5+1.1;orb.td=clamp(orb.td*k,m,19.5)};
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{pt.delete(e.pointerId);pin=0});cv.addEventListener('wheel',e=>{e.preventDefault();if(mode=='garage'&&!calm)zoom(exp(clamp(e.deltaY,-120,120)*.0015))},{passive:false});
// 運転：左がわを左右になぞるとハンドル
const pad=$('pad');let pid=null,px0=0;const knob=v=>{$('knob').firstElementChild.style.transform=`translateX(${v*($('knob').clientWidth/2-36)}px)`};
pad.addEventListener('pointerdown',e=>{pid=e.pointerId;const b=$('knob').getBoundingClientRect(),c=b.left+b.width/2;px0=e.clientX>b.left&&e.clientX<b.right?c:e.clientX;pad.setPointerCapture(pid);mv(e)});const mv=e=>{if(e.pointerId!=pid)return;const v=clamp((e.clientX-px0)/62,-1,1);press.st=v*abs(v)**.35;knob(v)};pad.addEventListener('pointermove',mv);for(const n of['pointerup','pointercancel'])pad.addEventListener(n,e=>{if(e.pointerId==pid){pid=null;press.st=0;knob(0)}});
for(const[id,k]of[['gas','gas'],['brk','brk']]){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press[k]=1;b.classList.add('on')});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>{press[k]=0;b.classList.remove('on')})}
addEventListener('contextmenu',e=>{if(!e.target.closest('textarea'))e.preventDefault()});
addEventListener('keydown',e=>{if(e.target.matches('textarea')||e.metaKey||e.ctrlKey)return;const k=e.key.length==1?e.key.toLowerCase():e.key;if(k=='Escape'){const s=['sList','sCrs','sSet'].find(i=>!$(i).hidden);if(s)return sheet(s,false);if(calm)return setCalm(false);if(mode=='drive')$('dBack').click();return}if(sheetOpen()||!ready)return;
 if(calm){setCalm(false);showCar(set.car);return}
 if(mode=='garage'){if(k=='ArrowLeft')step(-1);if(k=='ArrowRight')step(1);if(k=='h')$('aHorn').click();return}
 if(k.startsWith('Arrow')||k==' ')e.preventDefault();if(e.repeat)return;if(k=='c')nextCam();else if(k=='h')$('dHorn').click();else if(k=='o')setAuto(!drv.auto);else if(k=='r')reset();else keys.add(k)});
addEventListener('keyup',e=>keys.delete(e.key.length==1?e.key.toLowerCase():e.key));addEventListener('blur',()=>keys.clear());
addEventListener('resize',()=>{resize();if(mode=='garage')fit();if(drv)drv.snap=true});

// ---------- オフライン ----------
// 必要なファイルを端末にとっておく。Claude のページの中など、使えない所では何も出さない
const offline=async()=>{if(!document.querySelector('link[rel=manifest]')||!('serviceWorker' in navigator)||window.self!==window.top)return;$('offR').hidden=false;$('offB').hidden=true;$('offT').textContent='準備しています';
 const say=(ok,why='')=>{$('offT').textContent=ok?navigator.standalone===false?'準備できました。長くとっておくには、ホーム画面に追加して、そこから一度開いてください':'準備できました。電波がなくても遊べます':'まだ準備できていません。電波のある所で「もう一度」を押してください';$('offB').hidden=ok;log('offline',ok?'ok '+why:'ng '+why)};
 try{const g=await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}),w=g.installing||g.waiting;
  if(!w)g.update().catch(()=>{}); // 新しい版があれば、裏で取ってくる
  if(w)await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('時間切れ')),60000),f=()=>{if(w.state=='activated'){clearTimeout(t);ok()}else if(w.state=='redundant'){clearTimeout(t);no(new Error('入れられませんでした'))}};w.addEventListener('statechange',f);f()});
  const a=g.active;if(!a)throw new Error('動いていません');const r=await new Promise((ok,no)=>{const c=new MessageChannel();c.port1.onmessage=e=>ok(e.data);setTimeout(()=>no(new Error('返事がありません')),60000);a.postMessage('check',[c.port2])});say(r.ok,r.ok?r.v:r.why);if(r.ok)navigator.storage?.persist?.().catch(()=>{})}catch(e){say(false,String(e.message||e))}};
on('offB',offline);

// ---------- くり返し ----------
let fn=0,ft=0,fw=0,slow=0,lt0=0;
const loop=now=>{requestAnimationFrame(loop);if(!ready||document.hidden)return;const raw=(now-last)/1000;last=now;if(sheetOpen())return;const dt=clamp(raw,.001,.05);time+=dt;if(mode=='garage')garageTick(dt);else if(mode=='drive'&&drv)driveTick(dt);
 // 速さを記録し、重いときは画質を下げる
 if(raw<1){fn++;ft+=raw;fw=max(fw,raw)}if(ft>=2){const f=fn/ft;if(f<33&&time>4){if(++slow>=2&&scale>.5){scale=max(.5,scale-.17);slow=0;resize();log('quality',scale.toFixed(2)+' fps'+round(f))}}else slow=0;if(time-lt0>30||lt0==0&&time>8){lt0=time;log('fps',{at:mode=='drive'?course.def.id:'garage',car:set.car,avg:round(f),worstMs:round(fw*1000),scale:+scale.toFixed(2),draws:R.info.render.calls})}fn=ft=fw=0}};
const start=async st=>{try{await Promise.race([Promise.all([document.fonts.load('400 40px "Dela Gothic One"','ガレージ試乗会夜の高速道路みどりサーキット海ぞい採石場土'),document.fonts.load('900 40px "Zen Kaku Gothic New"','救急消防さあた')]),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 if(st?.car&&byId[st.car])set.car=st.car;resize();garage=new Garage(pm);mode='garage';$('garage').hidden=false;R.toneMappingExposure=.95;showCar(set.car);garageTick(.016);ready=true;window.__ok=1;$('load').remove();$('wipe').classList.add('off');last=performance.now();log('ready',round(performance.now())+'ms');requestAnimationFrame(loop);offline();if(st?.drive)toDrive(st.drive)};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({car:set.car,drive:mode=='drive'?set.course:null}));hot?.ready?hot.ready(start):start(hot?.data);
window.__g={T,set,COURSES,CARS,get drv(){return drv},get car(){return car},get course(){return course},get garage(){return garage},orb,toDrive,toGarage,showCar,cam,R,keys,logs,garageTick,driveTick,Car,stop(){ready=false},go(){ready=true}};
</script>
</body>
</html>
