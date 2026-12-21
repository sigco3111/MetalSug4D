// The opaque pass and its resolved depth are inputs. Integrate the medium
// up to that surface even when the camera flies through a burning wreck.
import * as T from 'three';

const columnVS=`
varying vec3 back;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  back=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const columnFS=`
precision highp sampler3D;
varying vec3 back;
uniform sampler2D opaqueDepth;
uniform sampler3D plume;
uniform mat4 viewFromClip;
uniform vec2 texel;
uniform vec3 base;
uniform float radius,time,seed,age,ortho;
float square(float a){return a*a;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec2 uv=gl_FragCoord.xy*texel;
 vec4 h=viewFromClip*vec4(uv*2.-1.,texture2D(opaqueDepth,uv).r*2.-1.,1.);
 vec3 surface=cameraPosition+(h.xyz/h.w)*mat3(viewMatrix);
 vec4 nearPoint=viewFromClip*vec4(uv*2.-1.,-1.,1.);
 vec3 ray=normalize(back-cameraPosition-(nearPoint.xyz/nearPoint.w)*mat3(viewMatrix));
 vec3 halfBox=vec3(.625,.677,.625);
 vec3 b=(back-base)/radius-vec3(0.,.595,0.);
 vec3 span=(b+sign(ray)*halfBox)/(ray+vec3(.0000001));
 float farSide=max(0.,dot(back-surface,ray)/radius);
 float nearSide=min(min(span.x,min(span.y,span.z)),dot(back-cameraPosition,ray)/radius);
 if(nearSide<=farSide)discard;
 float size=(nearSide-farSide)/48.;
 vec3 p=(back-base)/radius-ray*(nearSide-(.33+.34*hash(gl_FragCoord.xy))*size);
 vec3 stepDir=ray*size;
 bool transient=age>=0.;
 float t=transient?age:time*.59+seed;
 float cooling=transient?smoothstep(.025,1.16,t):.075+.054*cos(t*4.2);
 float speed=transient?.47:.25;
 float throttle=transient?.76+.21*smoothstep(.0,.27,t):.94+.049*sin(t*2.7);
 vec3 wind=vec3(-.081,.0,.037);
 vec3 advection=vec3(seed+t*.022,-t*speed,seed*.84);
 vec3 sum=vec3(0.);
 float tr=1.;
 for(int i=0;i<48;i++){
   vec3 q=p-wind*p.y*p.y;
   q.y/=throttle;
   if(dot(q.xz,q.xz)<.276&&q.y>-.045&&q.y<1.29){
     // Differential buoyancy shears the lobes as the burning fuel rises.
     vec4 roll=textureLod(plume,q*.92+advection*.41,0.);
     vec3 twist=vec3(roll.g,roll.r,roll.a)-.5;
     vec4 n=textureLod(plume,q*1.92+advection*.83+twist*.16,0.);
     vec4 r=textureLod(plume,q*5.4+advection*1.87+twist*.34,0.);
     float noise=dot(vec3(roll.r-.5,n.r-.5,r.r-.5),vec3(.249,.193,.132));
     float y=q.y+.126*twist.x+.043*(n.g-.5);
     float ground=1.-smoothstep(.0,.35,y);
     float range=length(q.xz+twist.xy*.11);
     float cap=length(vec2(range-.095,(y-.693)*1.12))-.212;
     float stem=range-(.094+.104*ground+.018*smoothstep(.23,.6,y));
     float sd=min(cap,max(stem,y-.64));
     sd=min(sd,length(vec2(range-.078,(y-.18)*1.12))-.172);
     // The highest shell is cooled smoke rolling away from the hottest gases.
     sd=min(sd,length(vec2(range-.071,(y-.87)*1.18))-.14);
     sd+=noise;
     float density=smoothstep(-.024,.069,-sd)*smoothstep(-.042,.065,q.y)*(1.-smoothstep(.95,1.265,q.y));
     if(density>.003){
       float direct=clamp(.51+.56*(roll.b-.5)+.58*(n.b-.5)+.33*(r.b-.5)+.48*q.x+.54*q.z+.21*(y-.6),.035,.95);
       float inner=clamp(-sd*4.5,0.,1.);
       float flame=.11+inner*.4+ground*.28-.115*y-.82*smoothstep(.666,1.,y)-cooling
         +.86*(roll.g-.5)+.79*(n.g-.5)+.48*(r.g-.5)+.37*(n.a-.5);
       // Cool, dense cores and a warm edge facing the active flame front.
       float billow=smoothstep(.23,.81,n.r*.38+r.r*.42+roll.r*.2);
       vec3 smoke=mix(vec3(.009,.008,.01),vec3(.254,.235,.21),direct*direct);
       smoke*=.62+billow*.69;
       smoke+=vec3(.18,.039,.006)*inner*(1.-cooling);
       vec3 emission=mix(smoke,vec3(.52,.065,.011),smoothstep(-.02,.18,flame));
       emission=mix(emission,vec3(3.4,.51,.038),smoothstep(.14,.42,flame));
       emission=mix(emission,vec3(6.3,2.33,.29),smoothstep(.411,.68,flame));
       emission=mix(emission,vec3(12.,9.,3.8),smoothstep(.65,.93,flame));
       float opacity=1.-exp(-density*size*mix(25.,10.,smoothstep(.76,1.15,q.y)));
       sum+=tr*opacity*emission;
       tr*=1.-opacity;
       if(tr<.009)break;
     }
   }
   p+=stepDir;
 }
 float a=1.-tr;
 if(a<.003)discard;
 float clearance=length(cameraPosition-base)/radius;
 float cover=transient?mix(.48,.93,smoothstep(.45,1.9,clearance))*(1.-smoothstep(.74,2.27,age)):1.;
 gl_FragColor=vec4(sum/max(.001,a),a*cover);
}`;

// Integrate low dust and broken shafts of sunlight at actual world positions.
// Shadow texels are Three's packed RGBA8 depth, not the camera depth texture.
const scatteringFS=`
#include <packing>
varying vec2 pos;
uniform sampler2D frame,opaqueDepth,shadowMap,field;
uniform mat4 viewFromClip,worldFromView,sunProjection;
uniform vec3 lightDir;
uniform float ortho,time;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec2 uv=pos*.5+.5;
 vec4 c=texture2D(frame,uv);
 float z=texture2D(opaqueDepth,uv).r;
 vec4 h=viewFromClip*vec4(pos,z*2.-1.,1.);
 vec3 p=h.xyz/h.w;
 vec3 end=(worldFromView*vec4(p,1.)).xyz;
 vec4 nearPoint=viewFromClip*vec4(pos,-1.,1.);
 vec3 d=mat3(worldFromView)*normalize(p-nearPoint.xyz/nearPoint.w);
 float distance=min(mix(length(p),-p.z,ortho),68.);
 if(distance>1.6&&z<.999998){
    vec3 start=end-d*distance;
    float phase=pow(max(0.,dot(d,lightDir)),4.);
    vec3 integral=vec3(0.);
    float trans=1.;
    float ds=distance/13.;
    vec3 at=start+d*ds*hash(gl_FragCoord.xy);
    for(int i=0;i<13;i++){
       // Tall views see most of their rays high above the particulate layer.
       float height=exp(-max(.0,at.y)*.221);
       vec3 s=(sunProjection*vec4(at,1.)).xyz;
       float boundary=max(abs(s.x-.5),abs(s.y-.5));
       float vis=.61;
       if(boundary<.5){
          float shadow=unpackRGBAToDepth(textureLod(shadowMap,s.xy,0.));
          vis=mix(step(s.z-.00017,shadow),.61,smoothstep(.425,.5,boundary));
       }
       float breakup=textureLod(field,at.xz*.026+at.y*.016+vec2(-time*.009,time*.001),0.).b;
       float extinction=(.00054+.009*height*breakup*breakup)*ds;
       vec3 illumination=vec3(.27,.32,.375)+vec3(.65,.536,.405)*vis*(1.+phase*1.5);
       integral+=trans*extinction*illumination;
       trans*=1.-extinction;
       at+=d*ds;
    }
    c.rgb=c.rgb*trans+integral;
 }
 gl_FragColor=c;
}`;

export function volumePass(core,camera,sun,source,field,plane,screenVS,basic){
 const output=new T.WebGLRenderTarget(1,1,{type:source.texture.type,depthBuffer:false});
 const scene=new T.Scene(),boxes=new T.Scene(),box=new T.BoxGeometry(1.25,1.354,1.25).translate(0,.595,0);
 const constants={opaqueDepth:{value:source.depthTexture},viewFromClip:{value:camera.projectionMatrixInverse},ortho:{value:0},time:{value:0},texel:{value:new T.Vector2()}};
 const params={...constants,frame:{value:source.texture},field:{value:field},worldFromView:{value:camera.matrixWorld},
   lightDir:{value:new T.Vector3()},sunProjection:{value:sun.shadow.matrix},shadowMap:{value:null}};
 const mesh=new T.Mesh(plane,new T.ShaderMaterial({vertexShader:screenVS,fragmentShader:scatteringFS,uniforms:params,depthWrite:false,depthTest:false}));
 mesh.frustumCulled=false;scene.add(mesh);
 let packed;
 const columns=new Map();
 function submit(id,pos,radius,seed,age=-1){
   if(basic)return;
   if(!packed){
     packed=new T.Data3DTexture(new Uint8Array(core.memory.buffer,core.plume(),64**3*4),64,64,64);
     packed.format=T.RGBAFormat;packed.minFilter=packed.magFilter=T.LinearFilter;
     packed.wrapS=packed.wrapT=packed.wrapR=T.RepeatWrapping;packed.needsUpdate=true;
   }
   let obj=columns.get(id);
   if(!obj){
     obj=new T.Mesh(box,new T.ShaderMaterial({vertexShader:columnVS,fragmentShader:columnFS,
       uniforms:{...constants,base:{value:new T.Vector3()},radius:{value:1},seed:{value:seed},age:{value:-1},plume:{value:packed}},
       transparent:true,side:T.BackSide,depthTest:false,depthWrite:false}));
     boxes.add(obj);columns.set(id,obj);
   }
   const u=obj.material.uniforms;
   obj.visible=true;
   u.base.value.copy(pos);obj.position.copy(pos);
   u.radius.value=radius;obj.scale.setScalar(radius);
   u.age.value=age;
 }
 function draw(renderer,screen,pixel,ortho,t){
   if(pixel||basic)return source;
   constants.time.value=t;constants.ortho.value=+ortho;
   const {width,height}=source;
   constants.texel.value.set(1/width,1/height);
   if(output.width!==width||output.height!==height)output.setSize(width,height);
   params.lightDir.value.subVectors(sun.position,sun.target.position).normalize();
   params.shadowMap.value=sun.shadow.map.texture;
   renderer.setRenderTarget(output);renderer.render(scene,screen);
   renderer.autoClear=false;renderer.render(boxes,camera);renderer.autoClear=true;
   for(const obj of columns.values())obj.visible=false;
   return output;
 }
 return {draw,submit:basic?null:submit};
}
