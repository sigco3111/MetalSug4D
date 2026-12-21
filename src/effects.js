import * as T from 'three';
import {fuelFires} from './detonation.js';
import {casing,ejecta} from './shrapnel.js';
import {gunSmoke,rocket} from './powder.js';
const V=(...v)=>new T.Vector3(...v),rnd=Math.random,up=V(0,1,0);
const flameVertex=`
varying vec2 v;
uniform float radius,blast,age;
void main(){
  v=uv;
  vec4 base=modelViewMatrix*vec4(0.,0.,0.,1.);
  float tilt=abs(viewMatrix[1][2]);
  float rise=mix(5.8-1.7*blast,2.5,tilt);
  float expand=1.-exp(-age*12.);
  float lift=blast*(age*.5+.1);
  vec2 quad=vec2((uv.x-.5)*mix(3.6,3.95,blast),uv.y*rise-.16-tilt*.79);
  base.xy+=radius*(quad*mix(1.,expand,blast)+vec2(0.,lift));
  gl_Position=projectionMatrix*base;
}`;
// March through a rising, turbulent column. The hot core cools into soot.
const flameFragment=`
precision highp sampler3D;
uniform sampler3D soot;
varying vec2 v;
uniform float clock,age,blast,seed;
void main(){
 float t=mix(clock,age,blast);
 vec3 uvw=vec3(2.*v.x,v.y*2.-t*.59,seed);
 float roll=texture(soot,uvw*.55).r-.5;
 float edge=texture(soot,uvw*2.15).r-.5;
 float y=clamp(v.y+.052*roll+.047*edge,0.,1.);
 float x=(v.x-.5)*2.+y*y*.29+roll*.19;
 float cool=blast*smoothstep(.35,1.54,t);
 vec3 accum=vec3(0.);
 float tr=1.;
 vec3 xyz=vec3(x,y*2.8-t*.7,seed);
 float rad=mix(.21+.48*y,
   .20+.39*exp(-pow(abs(y-.48)*5.,2.))+.27*exp(-y*9.),blast);
 float fade=smoothstep(.0,.085,y)*(1.-smoothstep(.67,.975,y));
 float billow=texture(soot,xyz*.91+edge*.13).r-.5;
 float churn=texture(soot,uvw*4.1+roll*.16).r-.5;
 fade*=smoothstep(.0,.026,v.y);
 for(int i=0;i<8;i++){
   float z=(float(i)-3.5)*.19;
   vec3 coord=xyz+vec3(roll*.13,edge*.075,z);
   float n=textureLod(soot,coord*.82,0.).r+.31*textureLod(soot,coord*2.4,0.).r-.655;
   float shell=length(vec2(x,z))+(n*.41+billow*.25+edge*.13);
   float body=smoothstep(-.097,.102,rad-shell)*fade;
   float light=.32+(.34*x+.73*n+.3*roll+edge*.28)+.19*z;
   vec3 ash=mix(vec3(.018,.014,.017),vec3(.34,.297,.246),clamp(light,0.,1.));
   float heat=1.13-y*mix(3.32,1.21,blast)-shell*.83
              +n*.45-edge*.38+billow*.76+churn*.31-cool*1.13;
   vec3 fire=mix(vec3(.064,.012,.005),vec3(1.43,.119,.004),smoothstep(.08,.41,heat));
   fire=mix(fire,vec3(4.9,1.92,.091),smoothstep(.38,.73,heat));
   fire=mix(fire,vec3(9.,6.,1.6),smoothstep(.7,1.,heat));
   float a=body*.49;
   accum+=tr*a*mix(ash,fire,smoothstep(.0,.27,heat));
   tr*=1.-a;
 }
 float alpha=1.-tr;
 if(alpha<.012) discard;
 gl_FragColor=vec4(accum/alpha,alpha*(1.-blast*smoothstep(1.28,2.8,age)));
}`;

export function effects(scene,camera,core,fires,volume,grenade){
 const thrown=[];
 const handoff=new WeakMap();
 const data=new Uint8Array(core.memory.buffer,core.density(664073),64**3);
 const noise=new T.Data3DTexture(data,64,64,64);
 noise.format=T.RedFormat;noise.minFilter=noise.magFilter=T.LinearFilter;
 noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping;noise.needsUpdate=true;
 const clock={value:0},quad=new T.PlaneGeometry(1,1);
 const plumes3D=ejecta(scene,noise,clock);
 const gas=gunSmoke(scene,noise);
 const inferno=fuelFires(scene,noise,clock,volume,plumes3D);
 function flame(blast) {
   const obj=new T.Mesh(quad,new T.ShaderMaterial({vertexShader:flameVertex,fragmentShader:flameFragment,
     transparent:true,depthWrite:false,uniforms:{soot:{value:noise},clock,radius:{value:1},seed:{value:rnd()*30},age:{value:0},blast:{value:+blast}}}));
   obj.frustumCulled=false;obj.visible=false;obj.renderOrder=3;scene.add(obj);
   return obj;
 }
 const plumes=fires.map(f=>{
   const o=flame(false);o.position.copy(f);o.material.uniforms.radius.value=f.size;return o;
 });
 const blasts=Array.from({length:14},()=>flame(true));
 let cycle=0;
 const glare=document.createElement('canvas');glare.width=glare.height=128;
 const g=glare.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);
 for (const [p,c] of [[0,'#fffce5'],[.08,'#ffda76ef'],[.20,'#ffa53794'],[.5,'#ff521a30'],[1,'#f2210000']])gr.addColorStop(p,c);
 g.fillStyle=gr;g.fillRect(0,0,128,128);
 const glow=new T.CanvasTexture(glare);
 // Exhaust puffs linger at their world coordinates, including across a switch.
 const puffCanvas=document.createElement('canvas');puffCanvas.width=puffCanvas.height=64;
 const pg=puffCanvas.getContext('2d'),pixels=pg.createImageData(64,64);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const i=y*64+x,n=data[11*4096+i]/255,edge=Math.max(0,1-Math.hypot(x-32,y-32)/32);
   pixels.data.set([210+n*45,192+n*58,178+n*58,Math.min(255,edge*(.3+1.8*n)*245)],i*4);
 }
 pg.putImageData(pixels,0,0);
 const wisps=new T.CanvasTexture(puffCanvas),exhaust=Array.from({length:52},()=>{
   const puff=new T.Sprite(new T.SpriteMaterial({map:wisps,depthWrite:false,transparent:true}));
   puff.visible=false;puff.renderOrder=2;scene.add(puff);return puff;
 });
 let puffIndex=0,lastPuff=-1;
 // Emit at the track contact patch, in world coordinates. Skid dust keeps
 // drifting when the hull turns. The shallow ford kicks up paler spray.
 function treads(t,mesh,unit){
   if(unit.move<.14||t-(mesh.userData.shed??-1)<.085)return;
   mesh.userData.shed=t;
   const wet=Math.abs(unit.x-6.83+.19*unit.z)<1.72;
   for(const side of [-1,1]){
     const o=exhaust[puffIndex++%exhaust.length];
     o.position.set(-1.46,.132,side*(.95+rnd()*.21)).applyQuaternion(mesh.quaternion).add(mesh.position);
     o.visible=true;o.userData.start=t;o.userData.surface=wet?2:1;
     o.userData.speed=.91+unit.move*.51+rnd()*.41;
     o.material.color.setHex(wet?0xd6dbd5:0xae8b63);
     o.material.rotation=rnd()*6.28;
   }
 }
 const glareMat=new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 const flashes=Array.from({length:24},()=>{
   const o=new T.Sprite(glareMat.clone());o.visible=false;scene.add(o);o.renderOrder=4;return o;
 });
 let burst=0,lightSlot=0;
 const lights=Array.from({length:3},()=>{const o=new T.PointLight(0xff812b,0,6,1.8);scene.add(o);return o;});
 function flash(p,size,bright=true){
   const o=flashes[(burst++)%flashes.length];o.position.copy(p);o.scale.setScalar(size);
   o.visible=true;o.userData.ttl=.125;o.material.opacity=1;
   if(bright){
     const l=lights[(lightSlot++)%lights.length];l.position.copy(p);l.intensity=5*size;l.distance=4+size;
   }
 }
 const dummy=new T.Object3D(),color=new T.Color();
 function batch(geo,mat,n){
   const o=new T.InstancedMesh(geo,mat,n);o.count=0;o.frustumCulled=false;
   o.instanceMatrix.setUsage(T.DynamicDrawUsage);
   scene.add(o);return o;
 }
 const solids=batch(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.48,metalness:.43}),240);
 // Dented stone and thin twisted plate have different silhouettes in flight.
 const stone=new T.DodecahedronGeometry(.69,0);
 const plate=new T.BoxGeometry(1.01,.19,.74,3,1,2);
 for(const geo of [stone,plate]){
   const pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     pos.setXYZ(i,x*(.9+.36*z)+.13*y,y+.17*Math.sin(5.4*x+2.1*z),z*(1.+.39*x)-.12*y);
   }
   geo.computeVertexNormals();
 }
 const rubble=batch(stone,new T.MeshStandardMaterial({roughness:.91,flatShading:true}),192);
 const flakes=batch(plate,new T.MeshStandardMaterial({roughness:.41,metalness:.66}),128);
 const streaks=batch(new T.CylinderGeometry(.32,1,1,6),new T.MeshBasicMaterial({fog:false}),480);
 const cases=batch(casing(),new T.MeshStandardMaterial({vertexColors:true,roughness:.285,metalness:.72}),140);
 const rockets=batch(rocket(),new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.31}),48);
 const sparks=[],traces=[],debris=[];
 let shake=0;
 function put(o,p,dir,x,y,z,tint){
   if(o.count>=o.instanceMatrix.count)return;
   dummy.position.copy(p);dummy.scale.set(x,y,z);
   if(dir.isVector3)dummy.quaternion.setFromUnitVectors(up,dir);
   else dummy.rotation.set(dir,dir*.6,dir*.47);
   dummy.updateMatrix();o.setMatrixAt(o.count,dummy.matrix);
   if(tint)o.setColorAt(o.count,tint);
   o.count++;
 }
 function trail(a,b,w,c){
   const dir=V().subVectors(b,a),len=dir.length();
   if(len>.001)put(streaks,V().addVectors(a,b).multiplyScalar(.5),dir.normalize(),w,len,w,c);
 }
 function addSparks(p,s){
   for(let i=0;i<Math.min(48,10+s*13);i++)sparks.push({p:V().copy(p),v:V(rnd()-.5,rnd()*.88,rnd()-.5).multiplyScalar(3+6*s),life:.1+rnd()*.49});
 }
 function eject(p,v,spent,size=spent?.023:.055+rnd()*.14){
   debris.push({p:V().copy(p),v,life:spent?1.18:1.7,angle:rnd()*6,spent,size,twisted:rnd()<.39});
 }
 function onEvent(e,muzzle,first,actor){
   const p=V(e.x,e.y,e.z);
   if(e.type==='explosion'){
     const o=blasts[(cycle++)%blasts.length];o.userData.active=true;o.position.copy(p);
     o.position.y-=Math.min(e.y-.03,.47*e.size);
     o.material.uniforms.age.value=0;o.material.uniforms.radius.value=e.size*(e.z< -9?.66:.91);
     flash(p,e.size*3);addSparks(p,e.size);
     for(let i=0;i<e.size*6;i++)eject(p,V((rnd()-.5)*9,rnd()*9+1,(rnd()-.5)*9),false);
     shake=Math.max(shake,Math.min(.23,.048*e.size)*(e.z< -9?.32:1));
   } else if(e.type==='tracer'){
     const q=V(e.tx,e.ty,e.tz);
     traces.push({a:muzzle||p,b:q,life:.096,w:e.kind==='cannon'?.061:.020,tracer:true});
   } else if(e.type==='spark'){
     addSparks(p,e.size);flash(p,e.size*1.6,false);
   } else if(e.type==='fire'){
     if(e.kind==='grenade')return;
     const cannon=e.kind==='cannon',source=muzzle||p;
     const size=cannon?2.9:first?.66:1.13;
     flash(source,size);
     const dx=V(Math.cos(actor?.yaw||0),Math.sin(actor?.pitch||0),Math.sin(actor?.yaw||0)).normalize();
     gas.shoot(source,dx,first?.37:size);
     for(let i=0;i<10;i++){
       const end=V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(i<4?.135:.58).addScaledVector(dx,i===0?.98:.14+rnd()*.53).multiplyScalar(size*.51).add(source);
       traces.push({a:source,b:end,life:.065,w:(i===0?.079:i<4?.044:.015)*size,filament:true});
     }
     if(!cannon&&e.kind!=='missile'){
       if(first){
         const pos=V(.288,-.161,-.521).applyQuaternion(camera.quaternion).add(camera.position);
         eject(pos,V(1.14+rnd()*.44,1.55+rnd()*.36,-.35).applyQuaternion(camera.quaternion),true,.014);
       } else eject(V().copy(source).addScaledVector(dx,-.67),V(-.94*dx.x,1.64+rnd()*.54,2.26),true);
     }
   }
 }
 function update(t,dt,shots,focus,mode,pixel,palm){
   clock.value=t;
   gas.step(dt,pixel);
   plumes3D.clear();
   inferno(t,focus,mode,pixel);
   for(const o of plumes){
     o.visible=Math.abs(o.position.x-focus)<(mode===1?16:43)&&(!(mode===1||mode===7)||o.position.z<6);
   }
   for(const o of blasts)if(o.userData.active){
     const u=o.material.uniforms,age=u.age.value+=dt;
     o.userData.active=age<2.68;
     o.visible=o.userData.active&&(pixel||!volume);
     if(!o.visible&&o.userData.active)volume(o,o.position,u.radius.value*(1.2+1.08*(1.-Math.exp(-age*5.)))*Math.min(age*8.,1.),u.seed.value,age);
     if(!pixel&&age<1.34&&u.radius.value>1.1)plumes3D.emit(o,o.position,u.radius.value*1.96,u.seed.value,age);
   }
   for(const o of flashes)if(o.visible){
     o.userData.ttl-=dt;o.visible=o.userData.ttl>0;o.material.opacity=Math.max(0,o.userData.ttl*11);
   }
   for(const l of lights)l.intensity*=Math.exp(-dt*20);
   for(const o of exhaust)if(o.visible){
     const age=t-o.userData.start;
     if(o.userData.surface){
       const wet=o.userData.surface===2;
       const progress=age/(wet?.33:.72);
       o.visible=progress<1;
       o.material.opacity=(wet?.41:.32)*Math.max(0,1-progress)**1.62;
       o.position.y+=dt*o.userData.speed*(wet?1.4-progress*1.73:.36);
       o.position.x-=dt*.46;
       o.scale.setScalar((wet?.26:.46)+o.userData.speed*progress*(wet?.37:.76));
       continue;
     }
     o.visible=age<.72;
     o.material.opacity=Math.max(0,.73-age);o.position.y+=dt*.43;
     o.scale.setScalar(.35+.98*age);
   }
   shake*=Math.exp(-dt*9);
   solids.count=streaks.count=cases.count=rockets.count=flakes.count=rubble.count=0;
   for(let i=traces.length-1;i>=0;i--){
     const s=traces[i];s.life-=dt;
     if(s.tracer&&!pixel){
       const k=1.-Math.max(.0,s.life/.096);
       const from=s.a.clone().lerp(s.b,Math.max(.0,k*1.24-.39));
       const to=s.a.clone().lerp(s.b,Math.min(1.,k*1.32+.22));
       trail(from,to,s.w*.63,color.setRGB(9,3.22,.72));
     }else if(pixel||!s.filament)trail(s.a,s.b,s.w*Math.max(.12,s.life*12),color.setRGB(6,2.5,.32));
     if(s.life<=0)traces.splice(i,1);
   }
   for(let i=sparks.length-1;i>=0;i--){
     const s=sparks[i];s.life-=dt;
     s.v.x=core.drag_step(s.v.x,.34,1.8,dt);s.v.z=core.drag_step(s.v.z,-.73,1.8,dt);
     s.v.y=core.drag_step(s.v.y,-15,1.8,dt);
     const from=s.p.clone();s.p.addScaledVector(s.v,dt);
     trail(from,s.p,.024,color.setRGB(6,1+3*s.life,.12));
     if(s.life<=0||s.p.y<0)sparks.splice(i,1);
   }
   // Match the f32 timestep ABI. Comparing the returned no-hit time to
   // the original JS double caused false bounces on some frame lengths.
   const step=Math.fround(dt);
   for(let i=debris.length-1;i>=0;i--){
     const s=debris[i],p=s.p,v=s.v,rad=s.size;s.life-=dt;
     const h=core.impact_time(p.y-rad,v.y,15,step);
     p.x+=v.x*dt;p.z+=v.z*dt;p.y=core.ballistic(p.y,v.y,15,h);v.y-=15*h;
     if(h<step){p.y=rad;v.y=-v.y*.35;v.x*=.66;v.z*=.66;}
     s.angle+=dt*(Math.abs(v.y)+3)*4;
     if(s.spent)put(cases,p,s.angle,rad*.81,rad*1.09,rad*.81);
     else if(s.twisted)put(flakes,p,s.angle,rad*1.32,rad,rad,color.set(0x564f45));
     else put(rubble,p,s.angle,rad*.86,rad*.76,rad,color.set(0x544337));
     if(s.life<=0)debris.splice(i,1);
   }
   let grenadeCount=0;
   for(const s of shots){
     const pos=V().copy(s),dir=V(s.vx,s.vy,s.vz).normalize(),end=pos.clone().addScaledVector(dir,-.77);
     if(s.kind==='grenade'){
       // The FPS glove has its own scale. Join its release point to the
       // shared physics arc over the first tenth of a second of flight.
       if(s.hand&&s.flight<.11){
         if(!handoff.has(s)){
           const offset=palm?V().subVectors(palm,pos).addScaledVector(V(s.vx,s.vy,s.vz),s.flight):V();
           handoff.set(s,offset);
         }
         pos.addScaledVector(handoff.get(s),1-T.MathUtils.smoothstep(s.flight,0,.11));
       }
       if(!thrown[grenadeCount]){
         const model=grenade.clone();scene.add(model);thrown.push(model);
       }
       const model=thrown[grenadeCount++];
       model.visible=true;
       model.position.copy(pos);
       model.rotation.set(s.flight*10,1.44+s.flight*4,s.flight*7);
       model.scale.setScalar(pixel?2.1:1.65);
       end.copy(pos).addScaledVector(dir,-Math.min(.58,s.flight*4));
       trail(pos,end,.045,color.setRGB(2.4,1.22,.21));
     }else{
       const missile=s.kind==='missile',bullet=s.kind==='bullet';
       if(missile)put(rockets,pos,dir,1,1,1);
       else if(!bullet)put(solids,pos,dir,.17,.36,.17,color.set(0x524735));
       if(missile){
         trail(pos.clone().addScaledVector(dir,-.43),end.addScaledVector(dir,-.7),.089,color.setRGB(9,3.15,.44));
         if(t-lastPuff>.028){
           const puff=exhaust[puffIndex++%exhaust.length];
           puff.position.copy(end);puff.userData.start=t;puff.visible=true;
           puff.userData.surface=0;puff.material.color.setHex(0xffffff);
           puff.scale.setScalar(.32);puff.material.opacity=.74;puff.material.rotation=rnd()*6;
         }
       }else trail(pos,end,bullet?.048:.103,color.setRGB(5,s.team==='friendly'?3.2:.85,.095));
     }
   }
   if(t-lastPuff>.028)lastPuff=t;
   for(let i=grenadeCount;i<thrown.length;i++)thrown[i].visible=false;
   for(const o of [cases,solids,streaks,rockets,rubble,flakes]){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;}
 }
 function reset(){gas.reset();traces.length=sparks.length=debris.length=0;for(const o of [...blasts,...flashes,...exhaust])o.visible=o.userData.active=false;shake=0;lastPuff=-1;}
 return {update,onEvent,reset,treads,get shake(){return shake;}};
}
