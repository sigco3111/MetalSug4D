// World-space muzzle gas. The bright inner cone lasts for a few frames.
// The denser ring of unburned powder is carried upward as the shot cools.
import * as T from 'three';

const vs=`
varying vec2 coord;
uniform vec3 axis;
uniform float seconds,size;
void main(){
 vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
 vec3 bore=mat3(viewMatrix)*axis;
 vec2 dir=normalize(bore.xy+vec2(1.e-6));
 float breadth=length(bore.xy);
 vec2 u=uv*2.-1.;
 coord=u;
 vec2 pt=vec2(u.x*(.76+.26*breadth),u.y*.757);
 float t=min(1.,seconds*2.6);
 p.xy+=size*((dir*pt.x+vec2(-dir.y,dir.x)*pt.y)*(.53+t)+bore.xy*(.19+t*.49));
 p.xy+=size*vec2(-.07,.33)*seconds;
 gl_Position=projectionMatrix*p;
}`;
const fs=`
precision highp sampler3D;
varying vec2 coord;
uniform sampler3D soot;
uniform float seconds,phase;
void main(){
 vec2 q=coord;
 vec3 p=vec3(q.x*.48-seconds,q.y*.46,phase+seconds*.68);
 float a=textureLod(soot,p,0.).r-.5;
 float b=textureLod(soot,p*3.17+a*.21,0.).r-.5;
 float c=textureLod(soot,p*7.48+b*.131,0.).r-.5;
 float n=a*.48+b*.23+c*.125;
 float sweep=abs(q.y+.14*n);
 float x=q.x+.15;
 float angle=atan(q.y,x+.0001);
 float star=pow(max(0.,cos(5.*angle+phase+.52*b)),9.);
 float plume=length(vec2(x*.92,sweep*1.48))-.19*star-.09*sin(x*8.);
 float outer=length(q*vec2(.91,1.));
 float gas=(1.-smoothstep(.065,.73,outer+n))*(1.-smoothstep(.07,.56,seconds));
 float hot=1.-smoothstep(.018,.087,seconds);
 float core=1.-smoothstep(.01,.66,plume+n);
 float jet=1.-smoothstep(.0,.12,sweep+.14*n);
 jet*=smoothstep(-.26,.24,x)*(1.-smoothstep(.43,1.02,x));
 float fire=clamp(core+jet*.69,.0,1.)*hot;
 vec3 residual=mix(vec3(.097,.083,.069),vec3(.67,.649,.603),clamp(a+.52+b*.39,.0,1.));
 vec3 amb=mix(residual,vec3(1.94,.48,.058),smoothstep(.0,.23,fire));
 vec3 col=mix(amb,vec3(13.,7.9,2.83),smoothstep(.21,.75,fire));
 float alpha=clamp(fire*1.53+gas*.41,.0,1.)*(1.-smoothstep(.8,1.,outer));
 if(alpha<.005)discard;
 gl_FragColor=vec4(col,alpha);
}`;
export function gunSmoke(scene,soot){
 const plane=new T.PlaneGeometry(1,1),ring=[];
 let i=0;
 return {
   shoot(point,axis,size){
     i=(i+1)%28;
     let s=ring[i];
     if(!s){
       s=ring[i]=new T.Mesh(plane,new T.ShaderMaterial({
         vertexShader:vs,fragmentShader:fs,depthWrite:false,transparent:true,
         uniforms:{soot:{value:soot},axis:{value:new T.Vector3()},phase:{value:0},seconds:{value:0},size:{value:1}}
       }));
       s.renderOrder=4;s.frustumCulled=false;scene.add(s);
     }
     s.position.copy(point).addScaledVector(axis,.027);
     const p=s.material.uniforms;p.seconds.value=0;p.phase.value=Math.random()*12;
     p.axis.value.copy(axis);p.size.value=size;s.userData.live=true;
   },
   step(dt,pixel){
     for(const o of ring)if(o&&o.userData.live){
       const t=o.material.uniforms.seconds;
       o.visible=!pixel&&t.value<.56;
       o.userData.live=t.value<.56;
       t.value+=dt;
     }
   },
   reset(){for(const o of ring)if(o)o.visible=o.userData.live=false;}
 };
}

export function rocket(){
 const vertices=[],colors=[],normals=[],triangles=[];
 const tint=new T.Color(),P=new T.Vector3();
 function part(shape,c,turn=0){
   const base=vertices.length/3;
   tint.setHex(c);
   shape.rotateY(turn);
   for(let j=0;j<shape.attributes.position.count;j++){
     P.fromBufferAttribute(shape.attributes.position,j);vertices.push(P.x,P.y,P.z);
     P.fromBufferAttribute(shape.attributes.normal,j);normals.push(P.x,P.y,P.z);
     colors.push(tint.r,tint.g,tint.b);
   }
   for(const i of shape.index.array)triangles.push(base+i);
   shape.dispose();
 }
 part(new T.CylinderGeometry(.074,.075,.685,14),0xd8d3bf);
 part(new T.CylinderGeometry(.015,.075,.209,14).translate(0,.446,0),0xb74022);
 part(new T.CylinderGeometry(.076,.076,.068,14).translate(0,.208,0),0x3b3836);
 part(new T.CylinderGeometry(.083,.094,.112,14).translate(0,-.386,0),0x46433b);
 for(let i=0;i<4;i++)part(new T.BoxGeometry(.132,.185,.016).translate(.106,-.291,0),0x858172,i*Math.PI*.5);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(triangles);
 return geometry;
}
