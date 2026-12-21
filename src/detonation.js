// Fuel fires: primary column and a rolling cap of hot gases. Sample each
// lobe in its own local coordinates so the rim turns as the hot core rises.
import * as T from 'three';
const vertexShader=`
varying vec2 coord;
uniform float scale;
void main(){
 vec4 clip=modelViewMatrix*vec4(0.,0.,0.,1.);
 float elevation=abs(viewMatrix[1][2]);
 coord=uv;
 clip.xy+=scale*vec2((uv.x-.5)*1.23,(uv.y-.045)*mix(1.18,.72,elevation)-.042*elevation);
 gl_Position=projectionMatrix*clip;
}`;
const fragmentShader=`
precision highp sampler3D;
varying vec2 coord;
uniform sampler3D volume;
uniform float clock,phase,pixelStyle;
float noise3(vec3 p){return textureLod(volume,p,0.).r;}
void main(){
 float t=clock*.36+phase;
 float f=.84+.1*sin(t*4.)+.06*sin(t*7.1);
 vec2 q=vec2((coord.x-.5)*1.29,(coord.y-.03)/f);
 vec3 sampleAt=vec3(q.x,q.y-t*.43,t*.125);
 float n=noise3(sampleAt*1.26)-.5;
 float n2=noise3(sampleAt*3.51+n*.23)-.5;
 float n3=noise3(sampleAt*8.3+n2*.16)-.5;
 q.x+=.055*sin(q.y*7.+t*1.5)*q.y+n*.116+n2*.056+n3*.02;
 q.y+=n*.097+n2*.052+n3*.027;
 // Surface of a cluster of overlapping spheres, with a rising stem.
 float best=1.,illum=.0,sd=.0;
 for(int i=0;i<12;i++){
    float k=float(i),a=k*2.4+sin(t*.8)*.18;
    float swell=.5+.5*sin(t*2.+3.83*k);
    vec2 c=vec2(.19*cos(a)+.022*q.y,.66+.126*sin(a)+.044*swell);
    float r=.124+.059*swell;
    if(i>=8){
      c=vec2(.05*sin(a),.115+.134*(k-8.));
      r=.14+.074*swell+.04*(k-8.)/4.;
    }
    vec2 b=(q-c)/r;
    float surface=length(b)-1.;
    float d=surface*r;
    float lit=dot(normalize(vec3(b,sqrt(max(.0,1.-dot(b,b))))),vec3(-.47,.68,.43));
    float kMix=smoothstep(-.036,.036,best-d);
    illum=mix(illum,lit,kMix);
    sd=mix(sd,surface,kMix);
    best=min(d,best);
 }
 float alpha=(1.-smoothstep(-.028,.011,best))*smoothstep(.042,.208,coord.y)*(1.-smoothstep(.9,1.,coord.y));
 if(alpha<.005)discard;
 float fire=.49-abs(q.x)*1.05-.44*q.y+.21*illum-sd*.17+n*.81+n2*.46+n3*.23;
 fire+=.25*(1.-smoothstep(.0,.7,q.y))+.045*sin(13.*t+q.y*18.);
 fire-=.13*smoothstep(.48,.84,q.y);
 float grade=clamp(illum*.52+.3+n*.48,.0,1.);
 if(pixelStyle>.5){
   fire=floor(fire*10.+.42)*.1;
   grade=floor(grade*4.+.5)*.25;
   alpha=smoothstep(.25,.32,alpha);
 }
 vec3 ash=mix(vec3(.014,.009,.008),vec3(.193,.139,.101),grade);
 vec3 c=mix(ash,vec3(.37,.048,.012),smoothstep(.0,.21,fire));
 c=mix(c,vec3(2.8,.33,.023),smoothstep(.15,.42,fire));
 c=mix(c,vec3(5.4,2.26,.175),smoothstep(.37,.65,fire));
 c=mix(c,vec3(7.,5.8,2.28),smoothstep(.67,1.,fire));
 gl_FragColor=vec4(c,alpha*.985);
}`;

// Oil drums & bridge demolition are scenery. They never take damage, block
// projectiles or turn into extra combatants when the view changes.
export function fuelFires(scene,noise,clock,volume,plumes){
 const plane=new T.PlaneGeometry(1,1),pixelStyle={value:1};
 const sites=[[-1.1,1.58,-16.3,7.3],[17.8,.18,4.85,8.68],[40.2,1.45,-17,7.5],[44.3,.1,6.1,5.4],[72.4,.12,-6.57,6.9],[88,1.88,-17,6.5],[103,.04,5.44,7.1]];
 const clouds=sites.map(([x,y,z,scale],i)=>{
   const cloud=new T.Mesh(plane,new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
     uniforms:{volume:{value:noise},clock,pixelStyle,scale:{value:scale},phase:{value:i*5.72}}}));
   cloud.position.set(x,y,z);cloud.frustumCulled=false;cloud.renderOrder=3;
   scene.add(cloud);return cloud;
 });
 const firelight=new T.PointLight(0xff7928,0,11,1.84);scene.add(firelight);
 // Small, drifting, sub-pixel-tapered sparks around the columns.
 const ashes=new T.BufferGeometry(),pts=[],phases=[];
 for(const [x,y,z,r] of sites)for(let j=0;j<86;j++){
    pts.push(x,y,z);phases.push(Math.sin(j*83.19)*r*.38,Math.sin(j*13.3)*.41+.5,r);
 }
 ashes.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 ashes.setAttribute('flights',new T.Float32BufferAttribute(phases,3));
 const embers=new T.Points(ashes,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{clock,pixelStyle},vertexShader:`
    attribute vec3 flights;
    uniform float clock,pixelStyle;
    varying float hot;
    void main(){
      float age=fract(flights.y+clock*(.235+flights.y*.49));
      float vel=flights.x;
      vec3 p=position+vec3(vel*age*1.45,flights.z*age*(1.58-age*.6),sin(vel*8.)*age*3.);
      hot=(1.-age*age)*(.62+.38*sin(vel+clock*10.));
      vec4 cp=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_Position=cp;
      gl_PointSize=(1.-pixelStyle*.4)*min(4.,max(1.,23./max(5.,cp.w)))*(1.1-.32*age);
    }`,
   fragmentShader:`varying float hot;void main(){gl_FragColor=vec4(3.,.94,.134,hot);}`
 }));
 embers.frustumCulled=false;embers.renderOrder=4;scene.add(embers);
 return (t,focus,mode,pixel)=>{
   pixelStyle.value=+pixel;
   let nearest=Infinity;
   const side=mode===1||mode===7;
   for(const cloud of clouds){
     const distance=Math.abs(cloud.position.x-focus);
     const active=distance<(side?20:46)&&(!side||cloud.position.z<0);
     cloud.visible=active&&(!volume||pixel);
     if(active&&!cloud.visible){
       const u=cloud.material.uniforms;
       volume(cloud,cloud.position,u.scale.value,u.phase.value);
       plumes.emit(cloud,cloud.position,u.scale.value,u.phase.value,-1);
     }
     if(active&&distance<nearest){firelight.position.copy(cloud.position);firelight.position.y+=2.9;nearest=distance;}
   }
   firelight.intensity=nearest<28?(pixel?86:170)+28*Math.sin(7.5*t)+23*Math.sin(13*t):0;
 };
}
