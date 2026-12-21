// Actor material variations stay in object space, so neither scratches nor
// weave slide over the model during recoil, walking or a camera transition.
import * as T from 'three';
export function actorFinish(){
 const arcade={value:1},seen=new WeakSet();
 const N=512,grain=new Uint8Array(N*N*4);
 let seed=531;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const j=(x+y*N)*4;
   grain[j]=rnd()*255;grain[j+1]=rnd()*255;
   grain[j+2]=125+Math.sin(x*1.57+y*1.57)*47+Math.cos(x*1.57-y*1.57)*43+rnd()*29;
   grain[j+3]=0;
 }
 for(let k=0;k<4250;k++){
   const x=rnd()*N,y=rnd()*N,d=rnd()*6.28,len=1+Math.pow(rnd(),6)*27;
   for(let h=0;h<len;h++){
     const tx=Math.floor(x+Math.cos(d)*h+N)%N,ty=Math.floor(y+Math.sin(d)*h+N)%N;
     grain[(tx+ty*N)*4+3]=rnd()*115+140;
   }
 }
 const map=new T.DataTexture(grain,N,N);map.generateMipmaps=true;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 function apply(root){
   root.traverse(o=>{
     const mat=o.material;
     if(!mat?.isMeshStandardMaterial||mat.userData.foundry||seen.has(mat))return;
     seen.add(mat);
     mat.onBeforeCompile=shader=>{
       shader.uniforms.finishMap={value:map};shader.uniforms.arcade=arcade;
       shader.vertexShader='varying vec3 workshop;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworkshop=position;');
       shader.fragmentShader='varying vec3 workshop; uniform sampler2D finishMap; uniform float arcade;\n'+shader.fragmentShader
       .replace('#include <color_fragment>',`#include <color_fragment>
         vec2 surf=vMapUv*.87;
         vec4 grit=texture2D(finishMap,surf);
         vec4 mottle=texture2D(finishMap,surf*.073);
         float metal=smoothstep(.13,.33,metalness);
         float paintWear=clamp((mottle.r-.45)*.66+grit.a*1.18-.19,0.,1.);
         float streak=texture2D(finishMap,surf*vec2(.7,.054)).a;
         float coat=grit.r*.18+mottle.g*.19+streak*.17;
         diffuseColor.rgb*=mix(.74+coat+grit.b*.16,.83+coat+grit.g*.17,metal);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.37,.28),metal*paintWear*.51);
         diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.49,.36),metal*mottle.r*smoothstep(.48,.76,mottle.g));
         vec4 pores=texture2D(finishMap,workshop.xz*vec2(.33,.18)+workshop.y*vec2(.051,.44));
         vec4 pits=texture2D(finishMap,workshop.xy*vec2(.117,.38)+workshop.z*vec2(.28,.075));
         vec3 basis=normalize(vNormal);
         // Curvature per unit of surface rather than per pixel. Painted
         // surfaces lose colour along exposed metal bevels first.
         float curve=(length(dFdx(basis))+length(dFdy(basis)))/max(.001,length(fwidth(vViewPosition)));
         float chip=smoothstep(8.,37.,curve)*smoothstep(.28,.76,pores.r*.61+pits.r*.39);
         float pitting=smoothstep(.59,.87,pits.g*.63+pores.g*.37);
         float rub=metal*clamp(.87*chip+.29*pitting+grit.a*.4,0.,1.)*(1.-arcade);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.322,.267),rub*.77);
         diffuseColor.rgb*=1.+(pores.r*.23+pits.g*.205-.219)*metal*(1.-arcade);
       `)
       .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
         roughnessFactor=clamp(roughnessFactor+.12*metal+(.5-grit.r)*.15+.13*mottle.b-.26*metal*paintWear,.25,.99);
         roughnessFactor=clamp(roughnessFactor-.044*metal*(1.-arcade)-rub*.106,.29,.99);
       `)
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
         vec3 va=dFdx(vViewPosition),vb=dFdy(vViewPosition);
         vec2 ht=vec2(dFdx(grit.b),dFdy(grit.b));
         vec3 micro=normalize(va+vec3(1.e-7))*ht.x+normalize(vb+vec3(1.e-7))*ht.y;
         normal=normalize(normal+micro*mix(.063,.16,metal)*(1.-arcade));
       `)
       .replace('#include <opaque_fragment>',`
         float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
         vec3 lum=vec3(.28,.59,.13);
         if(arcade>.5){
           // Palette lighting is quantized before tone mapping. Highlights
           // are tinted ivory, the deepest shade is warm black.
           float value=dot(outgoingLight,lum)/max(.015,dot(diffuseColor.rgb,lum));
           float shade=.16+step(.30,value)*.21+step(.58,value)*.34+step(.9,value)*.36+step(1.24,value)*.45;
           vec3 highlight=vec3(.54,.47,.31)*(step(1.66,value)*.22+step(.51,rim)*.35);
           outgoingLight=mix(diffuseColor.rgb*shade+highlight,outgoingLight,.18)+max(vec3(.0),outgoingLight-1.6);
         }else{
           outgoingLight+=rim*vec3(.082,.093,.113)*(.36+metal);
           outgoingLight+=rub*vec3(.037,.033,.023);
         }
         #include <opaque_fragment>
         gl_FragColor.a=.746;
       `);
     };
   });
 }
 return {apply,arcade};
}
