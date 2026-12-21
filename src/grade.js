// HDR bloom pyramid: threshold only on the first downsample so small hot
// sparks can illuminate the smoke without making the entire sky glow.
import * as T from 'three';

export function radiance(plane,vertexShader,type){
 const levels=[2,4,8,16,32].map(div=>new T.WebGLRenderTarget(2,2,{depthBuffer:false,type}));
 const scene=new T.Scene(),params={src:{value:null},stepUV:{value:new T.Vector2()},first:{value:0}};
 const fs=`varying vec2 pos;
 uniform vec2 stepUV;
 uniform sampler2D src;
 uniform float first;
 vec3 tap(vec2 uv){
   vec3 a=texture2D(src,uv).rgb;
   float v=max(a.r,max(a.b,a.g));
   return min(vec3(7.),a*mix(1.,smoothstep(.96,1.9,v),first));
 }
 void main(){
   vec2 uv=pos*.5+.5;
   vec2 s=stepUV,x=vec2(s.x,0.),y=vec2(0.,s.y);
   vec3 blur=tap(uv)*4.+2.*(tap(uv-x)+tap(uv+x)+tap(uv-y)+tap(uv+y));
   blur+=tap(uv-s)+tap(uv+s)+tap(uv+x-y)+tap(uv+y-x);
   gl_FragColor=vec4(blur*.0625,1.);
 }`;
 const node=new T.Mesh(plane,new T.ShaderMaterial({uniforms:params,vertexShader,fragmentShader:fs,depthTest:false,depthWrite:false}));
 node.frustumCulled=false;scene.add(node);
 return {maps:{halo:{value:levels[1].texture},air:{value:levels[3].texture},veil:{value:levels[4].texture}},
   draw(renderer,camera,target){
     let src=target;
     for(const dst of levels){
       const w=Math.max(1,src.width>>1),h=Math.max(1,src.height>>1);
       if(w!==dst.width||h!==dst.height)dst.setSize(w,h);
       params.first.value=+(src===target);params.src.value=src.texture;
       params.stepUV.value.set(1.15/src.width,1.15/src.height);
       renderer.setRenderTarget(dst);renderer.render(scene,camera);
       src=dst;
     }
   }
 };
}

export const composite=`
uniform sampler2D halo,air,veil;
uniform float mode, enhanced;
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 pointAt(vec2 p){
 vec4 v=clipToView*vec4(p*2.-1.,textureLod(depths,p,0.).r*2.-1.,1.);
 return v.xyz/v.w;
}
// Contact occlusion in camera space. Select the side of the difference with
// the smaller jump so silhouettes do not borrow the normal of a distant wall.
float contact(vec2 p, vec2 x,vec2 y,float z){
 if(z>99.||enhanced<.5)return 1.;
 vec3 o=pointAt(p);
 vec3 a=pointAt(p+x)-o,b=o-pointAt(p-x),c=pointAt(p+y)-o,d=o-pointAt(p-y);
 vec3 vx=abs(a.z)<abs(b.z)?a:b,vy=abs(c.z)<abs(d.z)?c:d;
 vec3 n=normalize(cross(vx,vy)+vec3(0.,0.,1.e-9));
 float stepSize=length(vx);
 float radius=clamp(z*.057,.053,1.16);
 float extent=clamp(radius/max(stepSize,.00005),5.,64.);
 float ang=6.283*grain(gl_FragCoord.xy);
 vec2 dir=vec2(cos(ang),sin(ang));
 float occ=0.;
 for(int i=0;i<16;i++){
    float f=(float(i)+.32)/16.;
    vec2 uv=p+round(dir*(1.4+extent*f*f))*pixel;
    vec3 offset=pointAt(uv)-o;
    float r=length(offset);
    float cosA=dot(n,offset)/max(r,.00005);
    occ+=max(0.,cosA-.077)*max(0.,1.-r*r/(radius*radius));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return max(.46,1.-occ*.127);
}
float actor(float a){return 1.-smoothstep(.011,.052,abs(a-.746));}
float cel(float a){return 1.-smoothstep(.008,.019,abs(a-.615));}
vec3 film(vec3 c){
 c=max(c,vec3(.0));
 vec3 v=grade(c*.87);
 float light=luma(v);
 // Desaturated sky fill, tungsten highlights and lifted cool toe.
 vec3 result=mix(vec3(light),v,.831+.23*smoothstep(.72,2.4,c.r-c.b));
 float t=smoothstep(.12,.87,light);
 result+=(1.-t)*vec3(-.008,.006,.023)+t*vec3(.022,.009,-.006);
 return .008+.996*((result-.4)*1.087+.4);
}
vec3 arcadePalette(vec3 src,vec2 ij,float figure,float z){
 vec3 c=grade(src);
 float Y=luma(c);
 float O=clamp((src.r-src.b)*1.2,0.,1.)*smoothstep(.74,3.,src.r);
 // Separate paint ramps for the fighting layer and the scenery. Background
 // colours converge to a smoky sienna at the horizon.
 vec3 mono=vec3(Y);
 vec3 tint=mix(vec3(.075,.041,.034),vec3(.055,.032,.04),figure);
 c=mix(mono,c,mix(.84,1.24,figure));
 c=c*vec3(1.,.966,.874)+tint*max(.0,1.-Y*1.9);
 c=mix(c,mix(vec3(.5,.477,.454),vec3(.88,.733,.555),smoothstep(.38,.89,Y)),.21*smoothstep(18.,50.,z)*(1.-figure));
 // Keep hot cores yellow rather than clipping them to plain white.
 c=mix(c,mix(vec3(1.0,.41,.08),vec3(1.,.972,.716),smoothstep(.26,3.2,src.g)),O*.77);
 float levels=mix(17.,10.,figure);
 float dith=(fract(dot(mod(ij,2.),vec2(.5,.75)))-.375)*.48;
 float value=luma(c);
 float shade=floor(value*levels+.5+dith)/levels;
 c+=vec3((shade-value)*.83);
 return clamp(floor(c*31.+.5)/31.,vec3(.032,.021,.021),vec3(1.));
}
void main(){
 vec2 uv=pos*.5+.5;
 vec2 ij=floor(uv/pixel);
 vec2 p=mix(uv,(ij+.5)*pixel,palette);
 vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
 vec4 f=texture2D(frame,p);
 vec3 raw=f.rgb;
 float z=zAt(p);
 vec4 a=texture2D(frame,p-x),b=texture2D(frame,p+x),c=texture2D(frame,p-y),d=texture2D(frame,p+y);
 vec3 avg=(a.rgb+b.rgb+c.rgb+d.rgb)*.25;
 float vign=dot(pos,pos);
 vec3 glow=texture2D(halo,p).rgb*.133+texture2D(air,p).rgb*.24+texture2D(veil,p).rgb*.29;
 vec3 col=vec3(0.);
 if (palette>0.) {
   float figure=actor(f.a),paper=cel(f.a);
   float leftZ=zAt(p-x),rightZ=zAt(p+x),bottomZ=zAt(p-y),topZ=zAt(p+y);
   float nearZ=min(min(leftZ,rightZ),min(bottomZ,topZ));
   float threshold=mix(.055+z*.011,.112+z*.001,ortho);
   float outline=smoothstep(threshold,threshold*2.,z-nearZ);
   float detail=smoothstep(.075,.224,luma(grade(avg))-luma(grade(raw)));
   float neighbor=max(max(actor(a.a),actor(b.a)),max(actor(c.a),actor(d.a)));
   float nearCel=max(max(cel(a.a),cel(b.a)),max(cel(c.a),cel(d.a)));
   float ink=outline*mix(.57,.15,smoothstep(22.,52.,nearZ));
   ink=max(ink,max(neighbor*(1.-figure),nearCel*(1.-paper))*.97);
   ink=max(ink,outline*figure*.91);
   ink=max(ink,detail*mix(.26,.79,figure));
   ink*=1.-smoothstep(.8,2.2,raw.r);
   col=arcadePalette(raw,ij,figure,z);
   // Light travels along the inside upper contour of the cutout.
   float glint=figure*step(.22,topZ-z)*(1.-ink);
   col=mix(col,vec3(1.,.91,.69),glint*.34);
   col=mix(col,vec3(.079,.055,.045),ink);
   col=mix(col,raw,paper);
   col+=min(glow*vec3(.29,.16,.05),vec3(.18,.12,.045));
   float crt=1.-smoothstep(.18,.56,abs(fract(uv.y/pixel.y)-.5));
   col*=mix(mode==2.?.905:.967,1.016,crt);
   if(mode==2.){
     vec2 side=abs(pos);float roundoff=pow(side.x,12.)+pow(side.y,12.);
     col*=1.-smoothstep(.97,1.21,roundoff);
   }
 }
 if(palette<1.) {
   if(f.a<.51&&flash<.02&&(abs(f.a-.48)<.012||abs(f.a-.22)<.012))raw=reflection(p,raw,f.a);
   float ao=contact(p,x,y,z);
   // A small detail pass removes the softness of multisample resolve.
   vec3 detail=clamp(f.rgb-avg,-.17,.17);
   vec3 exposed=max(raw+detail*.182,vec3(.0))*ao;
   float haze=1.-exp(-max(0.,z-mix(mode==6.?17.:mode==7.?16.:5.,mode==8.?39.:27.,ortho))*.002);
   if(z<farClip-.1)exposed=mix(exposed,vec3(.46,.468,.448),haze*.41);
   vec3 full=film(exposed+glow*vec3(.63,.472,.341));
   full+=(grain(gl_FragCoord.xy+vec2(4.1,0.))-.5)*.013;
   col=mix(full,col,palette);
 }
 col*=1.-(palette>.5?.073:.063)*vign*vign;
 col=mix(col,vec3(.75,.037,.016),injury*smoothstep(.12,1.37,vign));
 col+=vec3(.82,.55,.28)*flash*(.18+.55*vign);
 gl_FragColor=vec4(col,1.);
}`;
