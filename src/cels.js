// Integer-rasterized infantry cels. One texel is one painted dot, with no
// antialiasing or PBR. The shared battle still supplies feet, aim and cadence.
import * as T from 'three';
import {RELEASE,THROW_TIME} from './battle.js';
const ink='#201910',face=['#6e351f','#b45d31','#e89a56','#ffcb84','#ffe6b3'];
const khaki=['#382a1b','#58422a','#816339','#ad8d50','#d2b773'];
const fatigues=['#202217','#384026','#556434','#818d44','#b2bd6c'];
const leather=['#241811','#453021','#65432a','#8f653e','#b68e59'];
const blue=['#15232b','#223d53','#326584','#5295b5','#a2cbda'];
const vest=['#390f10','#792316','#c33d22','#ee5931','#ff9755'];
const brass=['#582d1e','#a95b1f','#e49626','#ffcf43','#fff390'];
const gun=['#131415','#302f2d','#565554','#939086','#ede0c3'];
const white=['#332e2c','#655a50','#a8a6a0','#e5e2d4','#fff9e9'];
const cache=new Map();
// Elbow and palm, in sprite pixels. Pose 5 is the release frame.
const throws=[null,[-12,-36,-16,-44],[-15,-41,-21,-53],[-16,-45,-17,-59],
  [-9,-50,-4,-66],[7,-50,19,-57],[12,-44,25,-46],[7,-37,18,-33]];
function draw(kind,phase,angle,rear,firing,mirror,front,pose){
 const cv=document.createElement('canvas');cv.width=88;cv.height=80;
 const g=cv.getContext('2d');
 if(mirror){g.translate(88,0);g.scale(-1,1);}
 g.translate(43,76);
 function r(c,x,y,w=1,h=1){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
 function p(c,...a){
   const ys=a.filter((_,i)=>i%2);
   for(let y=Math.min(...ys);y<Math.max(...ys);y++){
     const v=[];
     for(let i=0;i<a.length;i+=2){
       let j=(i+2)%a.length,b=a[i+1],d=a[j+1];
       if((b<=y&&y<d)||(d<=y&&y<b))v.push(Math.round(a[i]+(y+.5-b)*(a[j]-a[i])/(d-b)));
     }
     v.sort((x,y)=>x-y);
     for(let i=0;i<v.length;i+=2)r(c,v[i],y,v[i+1]-v[i],1);
   }
 }
 function line(c,x,y,u,v,w=1){
   let n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
   for(let i=0;i<=n;i++)r(c,x+(u-x)*i/n-Math.floor(w/2),y+(v-y)*i/n-Math.floor(w/2),w,w);
 }
 function piece(x,y,u,v,width,pal){
   const d=Math.floor(width/2);
   line(ink,x,y,u,v,width+2);line(pal[1],x,y,u,v,width);
   line(pal[2],x+1,y-1,u+1,v-1,width-2);
   line(pal[3],x-d+2,y-d+1,u-d+2,v-d+1,2);
 }
 const hero=kind==='hero',buddy=kind==='ally',pow=kind==='pow',gren=kind==='grenadier',friend=hero||buddy||pow;
 const shirt=hero?vest:buddy?blue:pow?khaki:fatigues, pants=buddy?blue:friend?khaki:fatigues;
 const stride=phase<0?0:Math.sin(phase*Math.PI/4);
 const bounce=phase<0?0:Math.round(Math.abs(Math.cos(phase*Math.PI/4))*2);
 for(let i of [1,-1]){
   const dx=phase<0?i*10:Math.round(stride*i*14);
   const dy=phase<0?0:Math.round(Math.max(0,-Math.cos(phase*Math.PI/4)*i)*8);
   const ankle=-5-dy,knee=Math.round(dx*.6)+5,ky=-14-Math.round(dy*.72);
   piece(i*4,-23+bounce,knee,ky,8,pants);
   piece(knee,ky,dx,ankle-2,6,pants);
   line(pants[1],knee-3,ky-4,knee+2,ky-2);
   line(pants[4],knee-1,ky-4,knee+2,ky-4);
   r(pants[0],dx-4,ankle-4,8,3);r(pants[2],dx-3,ankle-4,6,1);
   r(ink,dx-4,ankle-2,7,7);r(ink,dx-3,ankle+1,11,4);
   r(leather[1],dx-3,ankle-1,5,5);r(leather[2],dx-2,ankle+1,5,2);r(leather[3],dx+2,ankle+2,4,1);
   r(leather[3],dx-3,ankle-1,4,1);r(leather[2],dx-2,ankle+4,8,1);
 }
 g.translate(firing?-1:0,bounce);
 if(hero){
   const drift=phase%3;
   p(ink,-2,-53,-15,-47,-23,-50+drift,-19,-44+drift,-23,-42,-12,-43,-3,-50);
   p(white[3],-3,-52,-15,-46,-21,-48+drift,-18,-44+drift,-12,-44);
   line(white[2],-6,-48,-16,-42,2);
 }
 if(!rear){
   r(ink,-13,-41,9,17);r(leather[2],-12,-40,7,14);r(leather[3],-12,-40,2,12);
   r(ink,-13,-44,9,6);r(khaki[2],-12,-43,7,4);r(khaki[4],-11,-42,5,1);
   r(khaki[1],-10,-43,2,4);
 }
 p(ink,-9,-39,-4,-45,6,-45,10,-39,8,-25,5,-20,-8,-20,-11,-24);
 p(shirt[1],-8,-39,-4,-44,5,-44,9,-39,7,-24,-8,-23,-10,-27);
 p(shirt[2],-5,-42,5,-43,8,-39,6,-28,-5,-26);
 p(shirt[3],-4,-42,4,-43,8,-39,3,-40,1,-31,-4,-35);
 line(shirt[4],-5,-42,-1,-43);
 if(buddy||hero)p(white[2],3,-43,6,-40,6,-26,2,-26,4,-36);
 r(ink,-8,-26,16,5);r(leather[2],-8,-25,15,2);r(khaki[4],2,-25,4,3);r(leather[0],3,-24,2,1);
 r(leather[0],-6,-26,5,6);r(leather[2],-5,-25,3,4);r(khaki[3],-5,-25,3,1);
 if(!friend){
   r(fatigues[0],4,-38,4,6);r(fatigues[2],4,-37,4,4);r(fatigues[3],4,-37,4,1);
 }
 const fx=pow?4:1;
 g.save();g.translate(fx,firing?1:0);
 p(ink,-7,-55,-3,-61,7,-61,10,-57,10,-52,13,-49,10,-48,10,-43,7,-41,0,-41,-7,-47);
 p(face[1],-6,-54,0,-59,7,-58,9,-56,9,-51,11,-49,9,-49,8,-43,0,-43,-6,-48);
 p(face[2],0,-54,8,-55,8,-50,10,-49,7,-49,9,-44,3,-43,0,-47);
 p(face[3],2,-52,7,-54,9,-50,11,-49,7,-49,8,-46,4,-47);
 r(face[3],-6,-51,4,5);r(face[1],-5,-50,3,3);r(face[2],-4,-49,1,2);
 r(ink,2,-53,6,2);r(ink,6,-52,3,2);r(white[4],4,-51,3,2);r(ink,6,-51,1,2);
 r(ink,4,-47,6,firing?4:2);r(white[3],5,-47,4,1);
 if(firing)r(vest[3],6,-44,2,1);
 if(friend){
   let hair=buddy?leather:brass;
   p(ink,-8,-49,-10,-55,-7,-61,-1,-62,4,-66,5,-63,12,-65,11,-61,14,-59,10,-54,-4,-51);
   p(hair[1],-7,-49,-9,-55,-6,-60,0,-61,3,-64,4,-62,11,-64,9,-60,12,-59,9,-55,-4,-52);
   p(hair[3],-7,-55,-5,-60,3,-62,10,-63,7,-60,10,-59,7,-56,1,-56);
   p(hair[4],-6,-57,-3,-60,2,-60,-2,-58,2,-58,-2,-56);
   if(hero){
     r(ink,-9,-56,20,4);r(white[2],-8,-56,18,3);r(white[4],-3,-56,12,2);r(white[4],-7,-55,5,1);
     p(hair[2],3,-61,8,-59,5,-54,5,-58);
   }
   if(buddy){r(ink,0,-53,11,4);r(gun[3],2,-52,3,1);}
   if(pow){
     p(ink,-9,-54,-4,-50,0,-45,10,-44,10,-39,6,-35,-2,-38,-7,-44,-11,-42);
     p(hair[1],-8,-54,-4,-47,1,-44,9,-43,8,-38,4,-36,-2,-40,-5,-45,-10,-44);
     line(hair[3],0,-44,3,-39,2);line(hair[3],6,-42,5,-38,2);
   }
 }else{
   p(ink,-10,-53,-9,-59,-6,-62,2,-64,8,-62,10,-56,12,-54,12,-52,-5,-51,-6,-48,-10,-48);
   p(fatigues[1],-9,-52,-8,-58,-6,-61,2,-63,7,-61,10,-55,11,-53,-6,-52,-7,-49,-9,-49);
   p(fatigues[2],-8,-55,-6,-60,1,-62,6,-61,9,-55);
   p(fatigues[3],-7,-56,-4,-60,0,-61,4,-60,1,-57);
   r(fatigues[4],-4,-60,4,2);r(khaki[4],-6,-59,2,2);
   line(fatigues[3],-7,-54,10,-55);r(fatigues[0],-7,-53,16,1);
   line(fatigues[0],-3,-49,0,-43,2);
 }
 if(rear){
   r(ink,-8,-52,17,7);r(friend?brass[1]:fatigues[1],-7,-52,15,6);
   r(friend?brass[2]:fatigues[2],-6,-52,12,4);r(face[1],-3,-46,6,3);
 }
 g.restore();
 if(!pow){
   const a=angle*Math.PI/12;
   function pt(d,t=0){
     const l=front?d*.44:d;
     return[(rear?10:7)+Math.round(Math.cos(a)*l+Math.sin(a)*t),-36+Math.round(-Math.sin(a)*l+Math.cos(a)*t)];
   }
   function seg(c,i,j,w,t=0){line(c,...pt(i,t),...pt(j,t),w);}
   piece(4,-39,...pt(12,3),5,friend?face:shirt);
   if(gren){
     piece(6,-39,13,-49,5,shirt);piece(13,-49,12,-58,4,face);
     line(ink,11,-57,15,-66,4);line(leather[3],11,-58,15,-66,2);r(ink,13,-70,6,7);r(gun[2],14,-69,4,5);r(gun[3],14,-69,2,3);
   }else{
     seg(ink,-8,14,7);seg(gun[1],-7,14,5);seg(gun[2],-3,14,2,-1);
     seg(ink,13,29,4);seg(gun[2],13,29,1,-1);seg(ink,27,29,5);seg(gun[3],27,29,1,-2);
     seg(ink,3,6,4,5);seg(gun[2],4,6,2,5);seg(gun[3],-2,12,1,-2);
     seg(ink,0,3,2,-4);seg(ink,24,24,2,-3);
     for(let i=14;i<23;i+=3)seg(gun[3],i,i+1,1,-1);
     if(front){
       const [x,y]=pt(29);
       r(ink,x-3,y-3,6,7);r(gun[3],x-2,y-2,5,5);r(gun[0],x-1,y-1,3,3);r(gun[4],x,y-2,2,1);
     }
     line(ink,...pt(12,2),...pt(15,2),5);line(face[2],...pt(12,2),...pt(15,2),3);seg(face[4],13,15,1,1);
   }
   if(!pose){
     piece(-6,-38,-5,-29,7,friend?face:shirt);
     piece(-5,-29,...pt(0,3),5,friend?face:shirt);
     line(friend?face[4]:shirt[4],-7,-39,-8,-35,2);
     seg(leather[0],-4,-3,5,4);seg(leather[2],-4,-4,3,4);
     seg(ink,-1,2,5,2);seg(face[2],-1,2,3,2);seg(face[3],0,2,1,1);
   }
 }else{
   piece(-5,-39,-11,-31,6,face);
   for(let i=0;i<3;i++){line(ink,-10,-31+i*3,8,-30+i*3,3);line(khaki[4],-10,-32+i*3,8,-31+i*3);}
 }
 if(rear){
   r(ink,-11,-41,19,18);r(leather[1],-10,-40,17,16);r(khaki[2],-9,-39,14,13);
   r(khaki[3],-8,-38,11,4);r(khaki[4],-8,-38,10,1);r(khaki[1],-8,-34,11,1);
   r(leather[1],-5,-40,2,10);r(brass[3],-5,-34,2,2);
   r(khaki[1],-9,-31,8,7);r(khaki[3],-8,-31,6,2);
 }
 if(pose){
   const [ex,ey,x,y]=throws[pose];
   piece(-6,-38,ex,ey,7,face);piece(ex,ey,x,y,5,face);
   r(ink,x-4,y-3,8,7);r(leather[2],x-3,y-2,6,5);
   if(pose<5){
     r(ink,x-3,y-9,6,9);r(ink,x-5,y-7,10,6);
     r(fatigues[2],x-4,y-6,8,5);r(fatigues[4],x-3,y-7,4,2);
     r(brass[3],x-4,y-4,8,1);r(gun[4],x-1,y-10,4,2);
   }else line(face[3],x,y-2,x+4,y-4,2);
 }
 const tex=new T.CanvasTexture(cv);
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;
 const mat=new T.SpriteMaterial({map:tex,transparent:false,alphaTest:.51,fog:false});
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=.615;');};
 return mat;
}
export function infantryCel(kind){
 if(!['hero','ally','rifle','grenadier','pow'].includes(kind))return;
 const sprite=new T.Sprite(null),muzzle=new T.Vector3(),axis=new T.Vector3();
 const size=kind==='pow'?2.08:2.25;
 sprite.scale.set(88*size/64,80*size/64,1);sprite.center.set(.5,.05);
 sprite.visible=false;
 function sync(u,t,camera,mode,cabinet){
   const top=cabinet>.5, first=mode===3||mode===4||mode===5;
   const m=camera.matrixWorld.elements;
   const dx=Math.cos(u.yaw),dz=Math.sin(u.yaw);
   const side=dx*m[0]+dz*m[2],rear=top?dx>.3:first&&(dx*m[8]+dz*m[10])<-.35;
   const mirror=top?dz<-.18:side<0;
   const step=u.move>.05?(Math.floor(t*14)+u.id)%8:-1;
   const front=first&&!rear&&Math.abs(side)<.33;
   const angle=top&&rear?5:top?-2:first?0:Math.round(T.MathUtils.clamp(u.pitch,-.78,1.05)*12/Math.PI);
   const age=u.throwing?.age;
   const pose=age==null?0:age<RELEASE?1+Math.floor(age/RELEASE*4):5+Math.floor((age-RELEASE)/(THROW_TIME-RELEASE)*3);
   const args=[kind,step,angle,rear,u.fire>.1,mirror,front,pose],key=args.join('/');
   if(!cache.has(key))cache.set(key,draw(...args));
   sprite.position.copy(u);sprite.material=cache.get(key);
   // In the cabinet projection depth is height above the street. Elevate
   // the billboard without moving the projected boot contact point.
   if(cabinet>0){
     // Neutralize the shear along the current optical axis, including rolls
     // into and out of the overhead view, so the boots stay on the road.
     sprite.position.addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,2),1.06*cabinet)
       .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,1),-1.06*.91*cabinet*cabinet);
   }
   const f=first?(kind==='pow'?.81:.85):1;
   sprite.scale.set(88*size*f/64,80*size*f/64,1);
   // Work in the exact view-facing plane of the cel. The simulation keeps
   // its world-space shot, but the tracer begins at the painted barrel.
   const reach=front?13:29,a=angle*Math.PI/12,dot=size*f/64;
   const x=(rear?10:7)+Math.cos(a)*reach-(u.fire>.1?1:0);
   const y=36+Math.sin(a)*reach-(step<0?0:2*Math.abs(Math.cos(step*Math.PI/4)));
   muzzle.copy(sprite.position)
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,0),x*dot*(mirror?-1:1))
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,1),y*dot)
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,2),.025);
 }
 return {sprite,sync,muzzle};
}
