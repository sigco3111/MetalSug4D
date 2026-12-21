// Expanding tongues of dust spun off by a blast. World-space arcs keep their
// foreshortening under the vertical and isometric cameras. GPU-animated so a
// static handful of draw calls covers both rocket plumes and burning vehicles.
import * as T from 'three';

const ejectVertex=`
attribute vec3 launch;
attribute vec2 life;
uniform float time,scale,age,phase;
varying vec2 strip;
varying float power,drift,jet;
void main(){
 float now=age<0.?fract((time*.65+phase)*.76+life.x):min(1.,max(.0,age*.85+life.x*.12));
 float longJet=step(.74,life.y);
 float front=now*(2.-now);
 float s=mix(max(.0,now*.65-.29),front,uv.y);
 vec3 at=launch*s;
 at.y-=(.17+life.y*.12)*s*s;
 at.y+=age<0.?.176:.07;
 at.x+=.029*s*s;
 vec3 axis=launch-vec3(.0,(.34+life.y*.24)*s,.0);
 vec4 center=modelViewMatrix*vec4(at*scale,1.);
 vec3 dir=mat3(modelViewMatrix)*axis;
 vec2 normal=normalize(vec2(-dir.y,dir.x)+.00001);
 float width=(.072-.062*uv.y)*(.71+.58*now)*mix(1.,.38,longJet);
 center.xy+=normal*scale*width*(uv.x*2.-1.);
 gl_Position=projectionMatrix*center;
 strip=uv;drift=life.x*67.+phase;jet=longJet;
 power=smoothstep(.0,.095,now)*(1.-smoothstep(.48,1.,now));
}`;
const ejectFragment=`
precision highp sampler3D;
uniform sampler3D soot;
uniform float time;
varying vec2 strip;
varying float power,drift,jet;
void main(){
 vec2 p=vec2(strip.x*2.-1.,strip.y);
 vec3 f=vec3(p.x*.21,p.y*1.73-time*.37,drift+time*.088);
 float n=textureLod(soot,f,0.).r-.5;
 float m=textureLod(soot,f*2.73,0.).r-.5;
 float v=abs(p.x+.51*n+.26*m);
 float alpha=(1.-smoothstep(.23,.91,v+.32*m))*smoothstep(.0,.26,p.y);
 alpha*=power*(1.-smoothstep(.91,.993,p.y));
 vec3 col=mix(vec3(.026,.018,.013),vec3(.35,.312,.269),clamp(.47+.83*n+.53*m+.16*p.x,.0,1.));
 col=mix(col,vec3(.72,.33,.12),.39*(1.-p.y));
 float hot=smoothstep(.85,.97,p.y)*jet;
 col+=vec3(7.,2.24,.38)*hot;
 gl_FragColor=vec4(col,alpha*(.78+.22*jet));
}`;
const fragmentVS=`
attribute vec3 launch;
attribute vec2 life;
uniform float time,scale,age,phase;
varying vec3 tint;
void main(){
 float now=age<0.?fract(time*(.5+.13*life.y)+life.x+phase):min(1.,age*.74);
 float speed=1.32*now*(1.32-now*.48);
 vec3 p=launch*speed;
 p.y-=.87*now*now;
 p.y+=age<0.?.135:.035;
 float t=life.y*24.+now*14.;
 vec3 shard=position;
 shard.yz=mat2(cos(t),-sin(t),sin(t),cos(t))*shard.yz;
 t*=1.73;
 shard.xy=mat2(cos(t),-sin(t),sin(t),cos(t))*shard.xy;
 float fade=smoothstep(.0,.07,now)*(1.-smoothstep(.66,1.,now));
 p+=shard*fade*mix(.002,.020,pow(life.x,6.));
 float heat=step(.64,life.y)*max(.0,1.-1.25*now);
 tint=mix(vec3(.024,.018,.014),vec3(.19,.145,.088),abs(sin(t))*.84)+heat*vec3(5.,1.6,.21);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p*scale,1.);
}`;

export function ejecta(scene,soot,clock){
 let seed=4301;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function field(g,n,fine){
   const geometry=new T.InstancedBufferGeometry();
   geometry.setIndex(g.index);
   geometry.setAttribute('position',g.attributes.position);
   geometry.setAttribute('uv',g.attributes.uv);
   const velocities=[],ages=[];
   for(let i=0;i<n;i++){
     const a=(i+rng())*2.39996,strength=rng(),s=rng(),jet=!fine&&i%4===0;
     const r=(fine?.32:.30)+.32*strength;
     const height=jet?1.22+s*.35:(fine?.34: .25)+.69*s;
     velocities.push(Math.cos(a)*r,height,Math.sin(a)*r);
     ages.push(fine?strength:.13*rng()+(jet?.18:.07),jet?1:rng()*.72);
   }
   geometry.setAttribute('launch',new T.InstancedBufferAttribute(new Float32Array(velocities),3));
   geometry.setAttribute('life',new T.InstancedBufferAttribute(new Float32Array(ages),2));
   geometry.instanceCount=n;
   return geometry;
 }
 const spray=field(new T.PlaneGeometry(1,1,1,16),19,false);
 const particles=field(new T.OctahedronGeometry(1,0).scale(1,.55,.41),124,true);
 const groups=new Map();
 function emit(id,p,r,phase,age){
   let batch=groups.get(id);
   if(!batch){
     const uniforms={soot:{value:soot},time:clock,phase:{value:phase},age:{value:age},scale:{value:r}};
     const cloud=new T.Mesh(spray,new T.ShaderMaterial({uniforms,vertexShader:ejectVertex,fragmentShader:ejectFragment,
       transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false}));
     const hot=new T.Mesh(particles,new T.ShaderMaterial({uniforms,vertexShader:fragmentVS,fragmentShader:`
       varying vec3 tint;
       void main(){gl_FragColor=vec4(tint,1.);}
     `}));
     cloud.frustumCulled=hot.frustumCulled=false;cloud.renderOrder=2;
     batch=new T.Group();batch.add(cloud,hot);batch.userData.uniforms=uniforms;
     scene.add(batch);groups.set(id,batch);
   }
   batch.position.copy(p);batch.visible=true;
   batch.userData.uniforms.scale.value=r;
   batch.userData.uniforms.age.value=age;
 }
 return {clear(){for(const obj of groups.values())obj.visible=false;},emit};
}

// Brass with a raised extractor rim, a narrow neck, a hollow mouth, and a
// recessed primer. The two end caps must not look like glowing yellow cubes.
export function casing(){
 const pts=[[0,-1.75],[.39,-1.75],[.47,-1.86],[.99,-1.86],[.99,-1.64],[.81,-1.59],[.81,-1.45],[1,-1.41],[.89,1.09],[.65,1.42],[.65,1.86],[.52,1.86],[.52,1.07],[0,1.02]];
 const geom=new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),16);
 const colors=[];
 for(let i=0;i<geom.attributes.position.count;i++){
   const k=i%pts.length, col=new T.Color(k>11?0x201307:k===11?0xffea9a:k<2?0x9f7942:k===5?0x624622:0xf2b653);
   colors.push(col.r,col.g,col.b);
 }
 geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 return geom;
}
