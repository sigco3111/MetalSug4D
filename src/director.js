import * as T from 'three';
const {cos,sin,PI}=Math, V=(...a)=>new T.Vector3(...a);
export const pov=m=>m>=3&&m<=5;
export const side=m=>m===1||m===7;
const clamp=T.MathUtils.clamp;
export function director(camera,core){
 const pos=V();
 const mix=T.MathUtils.lerp, ease=t=>.5-.5*cos(PI*clamp(t,0,1));
 // Interpolate a tracked pivot and its boom, keeping the horizon level even
 // when the camera passes through the vertical cabinet view.
 const pivot=V(),axis=V(),heroAtCut=V(),fromPivot=V();
 const shot={},from={};
 let elapsed=0,duration=0,last=1,lensArc=false,shoulderArc=false,unwrapped;
 function switchTo(mode,b){
   if(mode===last)return;
   if(shot.range){
     Object.assign(from,shot);
     fromPivot.copy(pivot);heroAtCut.copy(b.hero);
     lensArc=(mode===3&&last===4)||(mode===4&&last===3);
     shoulderArc=pov(mode)&&pov(last)&&!lensArc;
     const tacticalPan=(side(mode)&&last===8)||(side(last)&&mode===8);
     duration=pov(mode)&&pov(last) ? .78 : tacticalPan ? .9 : 1.1;
     unwrapped=from.heading;
     elapsed=0;
   }
   if(mode===8)pan.set(b.hero.x+6,0,0);
   last=mode;
 }
 const center=V(),pan=V(),right=V(),forward=V(),ray=new T.Ray();
 const drag={x:0,speed:0};
 function panCamera(dx,dy,dt){
   if(last!==8)return;
   forward.set(.61,0,-.793);right.set(.793,0,.61);
   pan.addScaledVector(forward,dy*dt*16).addScaledVector(right,dx*dt*16);
   pan.x=clamp(pan.x,-6,110);pan.z=clamp(pan.z,-12,9);
 }
 function update(dt,b,view,shake){
   const {mode,yaw,pitch}=view,h=b.hero,ar=innerWidth/innerHeight;
   const base=h.mounted?2.39:1.61;
   drag.speed=core.spring_velocity(drag.x,drag.speed,h.x,15,dt);
   drag.x=core.advance(drag.x,drag.speed,dt,-6,110);
   if(Math.abs(h.x-drag.x)>3.5)drag.x=h.x;
   const x=drag.x;
   let fov=65,orthoHeight=0,focus=h.x;
   if(side(mode)){
     const width=clamp((mode===1?11:10.76)*ar,ar<.8?13.7:ar<1.14?15:mode===1?19:18.65,26),z=mode===1?32:18;
     const height=Math.min(32,width/ar);
     // Keep the near verge in view even when a portrait window is very tall.
     const angle=mode===1?Math.max(.136,Math.asin(height*.26/31)):.139;
     focus=x+width*(mode===1?.154:.14);
     center.set(focus,height*.323+h.y*.1,0);
     pos.set(focus,center.y+z*sin(angle),z*cos(angle));
     fov=2*Math.atan(height/36)*180/PI;
     if(mode===1)orthoHeight=height;
   }else if(mode===2){
     orthoHeight=clamp(19.1/ar,21.7,27);
     focus=x+orthoHeight*.285;
     center.set(focus,0,h.z*.24);
     pos.set(focus,29,center.z);
   }else if(pov(mode)){
     const third=mode===5;
     const bob=Math.sin(b.time*13)*h.move*(third?.013:.032);
     const kick=h.fire*(third?.012:.016);
     const a=pitch+kick, dir=V(cos(yaw)*cos(a),sin(a),sin(yaw)*cos(a));
     pos.set(h.x,h.y+base+bob,h.z);
     if(third){
       pos.addScaledVector(dir,h.mounted?-5.65:-2.04);
       pos.addScaledVector(V(-sin(yaw),0,cos(yaw)),h.mounted?1.32:.63);
       pos.y=Math.max(.54,pos.y+(h.mounted?.41:.271));
       const reach=pos.z-h.z;
       if(Math.abs(pos.z)>6.42){
         const fraction=(Math.sign(pos.z)*6.42-h.z)/reach;
         pos.lerp(V(h.x,h.y+base,h.z),1-fraction);
       }
     }
     center.copy(pos).addScaledVector(dir,third?6.4:4.36);focus=h.x+8*cos(yaw);
     fov=third?61:mode===4?73:68;
   }else if(mode===6){
     focus=x+(ar<1?10.03:8.6);
     pos.set(x-(ar<1?10.37:10.7),ar<1?11.2:11.9,h.z*.62);
     center.set(focus,0,h.z*.44);fov=ar<1?54:48;
   }else{
     focus=pan.x;center.copy(pan);
     pos.set(pan.x-18,22,pan.z+29);
     orthoHeight=clamp(43.5/ar,22,36);
   }
   elapsed+=dt;
   const t=duration?Math.min(1,elapsed/duration):1,k=ease(t);
   const blend=(key,v)=>t===1?v:mix(from[key],v,k);
   const travel=(key,v)=>t===1?v:Math.exp(mix(Math.log(from[key]),Math.log(v),k));
   const range=pos.distanceTo(center);
   axis.subVectors(center,pos).normalize();
   const heading=mode===2?0:Math.atan2(axis.z,axis.x);
   const arc=lensArc?sin(PI*k)**2:0;
   if(t<1){
     const delta=heading-unwrapped;
     unwrapped+=Math.atan2(sin(delta),cos(delta));
   }
   shot.heading=t===1?heading:mix(from.heading,unwrapped,k);
   shot.pitch=blend('pitch',Math.asin(clamp(axis.y,-1,1)));
   shot.range=travel('range',range);
   shot.height=travel('height',orthoHeight*.5||range*Math.tan(fov*PI/360))*(1-.091*arc);
   shot.ortho=blend('ortho',+!!orthoHeight);
   shot.cabinet=blend('cabinet',+(mode===2));
   shot.arcade=blend('arcade',+(mode===1));
   shot.side=blend('side',+side(mode));
   shot.tactical=blend('tactical',+(mode===8));
   shot.focus=blend('focus',focus);
   shot.fog=blend('fog',mode===1?33:mode===2?28:mode===8?42:mode===7?19:mode===6?21:13);
   shot.falloff=blend('falloff',mode===1?49:mode===6?89:68);
   shot.fov=blend('fov',fov);
   shot.progress=t;
   if(t===1)pivot.copy(center);
   else {
     pivot.subVectors(h,heroAtCut).multiplyScalar(1-from.tactical).add(fromPivot).lerp(center,k);
     // Pull past the shoulder instead of passing through the player's head.
     const swing=shoulderArc&&!h.mounted ? sin(PI*k)**2 : 0;
     const offset=arc*.105+swing*.56;
     pivot.y+=arc*.055+swing*.08;
     pivot.x-=offset*sin(yaw);pivot.z+=offset*cos(yaw);
   }
   // An upward-looking boom can grow faster than its pivot rises. Ease off
   // its elevation near the road, keeping both the focal point and distance.
   if(t<1){
     const eye=pivot.y-sin(shot.pitch)*shot.range;
     const margin=.2*sin(PI*t)**2;
     if(margin>0&&eye<.34+margin){
       const safe=.34+margin*Math.exp((eye-.34-margin)/margin);
       shot.pitch=Math.asin(clamp((pivot.y-safe)/shot.range,-1,1));
     }
   }
   camera.aspect=ar;camera.fov=shot.fov;
   camera.rotation.set(shot.pitch,-PI/2-shot.heading,0,'YXZ');
   if(t===1)camera.position.copy(pos);
   else camera.position.set(0,0,shot.range).applyQuaternion(camera.quaternion).add(pivot);
   // Interpolate the half-height at the pivot. At view depth d, clip W is
   // slope*d + offset. Both end planes stay at NDC -1/+1 for every lens.
   const {near,far}=camera;
   const slope=(1-shot.ortho)*shot.height/shot.range,offset=shot.ortho*shot.height;
   const depth=-(slope*(far+near)+2*offset)/(far-near);
   const shear=.91*shot.cabinet;
   camera.projectionMatrix.set(1/ar,0,0,0, 0,1,shear,shear*shot.range,
     0,0,depth,near*depth-near*slope-offset, 0,0,-slope,offset);
   camera.projectionMatrix.multiplyScalar(1/(slope||offset));
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   camera.isOrthographicCamera=shot.ortho===1;
   camera.isPerspectiveCamera=!camera.isOrthographicCamera;
   const clearance=camera.position.distanceTo(axis.set(h.x,h.y+base,h.z));
   const limit=h.mounted?2.45:view.pixel?1.52:.69;
   shot.hidePlayer=clearance<limit;
   shot.weapon=(1-T.MathUtils.smoothstep(clearance,.18,limit))*
     (1-T.MathUtils.smoothstep(shot.ortho,.003,.065));
   if(shake>.001){camera.position.x+=shake*(Math.random()-.5);camera.position.y+=shake*(Math.random()-.5);}
   camera.updateMatrixWorld();
   return shot;
 }
 function project(p,dy=0){
   const v=V(p.x,p.y+dy,p.z).project(camera);
   return {x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5,visible:Math.abs(v.z)<1&&Math.abs(v.x)<1.1&&Math.abs(v.y)<1.1};
 }
 function getRay(x,y){
   x=2*x/innerWidth-1;y=1-2*y/innerHeight;
   ray.origin.set(x,y,-1).unproject(camera);
   ray.direction.set(x,y,.9).unproject(camera).sub(ray.origin).normalize();
   return ray;
 }
 function point(x,y,axis='y',offset=0){
   const r=getRay(x,y);
   const k=(offset-r.origin[axis])/r.direction[axis];
   return r.at(k>0&&k<150?k:70,V());
 }
 function pick(b,team,x,y){
   const r=getRay(x,y);
   let best=null,dist=Infinity;
   for(const u of b.units){
     if(u.team!==team||u.mounted||u.hp<=0)continue;
     const h=u.kind==='heli'?0:u.height*.52;
     const mid=V(u.x,u.y+h,u.z);
     const cp=project(mid);if(!cp.visible)continue;
     const extra=pov(last)?.045:last===8?.44:.22;
     const radius=u.radius+extra;
     const k=r.intersectBox(new T.Box3(V(u.x-radius,mid.y-u.height*.51,u.z-radius),
       V(u.x+radius,mid.y+u.height*.51,u.z+radius)),V());
     if(k){
       const range=k.distanceToSquared(r.origin);
       if(range<dist){best=u;dist=range;}
     }
   }
   return best;
 }
 function aim(b,mode,x,y){
   if(pov(mode)){x=innerWidth/2;y=innerHeight/2;}
   const enemy=pick(b,'enemy',x,y);
   if(enemy)return {id:enemy.id,x:enemy.x,y:enemy.y+(enemy.kind==='heli'?0:enemy.height*.54),z:enemy.z};
   if(pov(mode))return getRay(x,y).at(26,V());
   return side(mode)?point(x,y,'z',b.hero.z):point(x,y);
 }
 return {switchTo,update,panCamera,pan,project,point,pick,aim,get station(){return shot.focus;},get shot(){return shot;},
   reset(){drag.x=drag.speed=duration=shot.range=0;last=1;}};
}
