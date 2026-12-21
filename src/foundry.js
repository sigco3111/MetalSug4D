// Blender assets. One interleaved little-endian mesh per animated joint,
// gzip-compressed at build time and unpacked locally before the first frame.
import * as T from 'three';
const assets=new Map();
export async function unpackFoundry(){
  const packed=Uint8Array.from(atob(FOUNDRY_PACK),c=>c.charCodeAt(0));
  const source=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data=new DataView(await new Response(source).arrayBuffer());
  const b=i=>data.getUint8(i),u=i=>data.getUint32(i,true),str=(i,n)=>String.fromCharCode(...new Uint8Array(data.buffer,i,n)).split('\0')[0];
  if(str(0,4)!=='FDR1')throw Error('Invalid workshop assets');
  const linear=Array.from({length:256},(_,i)=>new T.Color(i/255,0,0).convertSRGBToLinear().r);
  for(let offset=4;offset<data.byteLength;){
    const name=str(offset,16),unit=data.getFloat32(offset+16,true),count=u(offset+20),length=u(offset+24);
    const geo=new T.BufferGeometry(),pos=new Float32Array(3*count),normal=new Int8Array(3*count),paint=new Float32Array(3*count),coat=new Uint8Array(2*count);
    offset+=28;
    for(let j=0;j<count;j++,offset+=14){
      for(let k=0;k<3;k++){
        pos[3*j+k]=data.getInt16(offset+k*2,true)*unit;
        normal[3*j+k]=data.getInt8(offset+6+k);
        paint[3*j+k]=linear[b(offset+9+k)];
      }
      coat[2*j]=b(offset+12);coat[2*j+1]=b(offset+13);
    }
    const stride=count<65536?2:4;
    const ids=stride===2?new Uint16Array(length):new Uint32Array(length);
    for(let j=0;j<length;j++,offset+=stride)ids[j]=stride===2?data.getUint16(offset,true):u(offset);
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    geo.setAttribute('color',new T.BufferAttribute(paint,3));
    geo.setAttribute('coating',new T.BufferAttribute(coat,2,true));
    geo.setIndex(new T.BufferAttribute(ids,1));
    geo.computeBoundingSphere();
    assets.set(name,geo);
  }
}

const dirty=new Map();
function patina(architecture){
  if(dirty.has(architecture))return dirty.get(architecture);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.74});
  mat.userData.foundry=true;
  mat.customProgramCacheKey=()=>architecture?'mill/3':'gear/3';
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 partCoord, partNormal; varying vec2 metalRough; varying float district;\n';
    shader.vertexShader=vary+'attribute vec2 coating;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npartCoord=position; partNormal=normal; metalRough=coating; district=fract(abs(modelMatrix[3].x)*.364);');
    shader.fragmentShader=(architecture?'#define FOUNDRY_MILL\n':'')+vary+`
     float rnd2(vec2 p){
         vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103, .0973));
         q+=dot(q,q.yzx+33.33);
         return fract((q.x+q.y)*q.z);
     }
     float value2(vec2 p){
         vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
         return mix(mix(rnd2(i),rnd2(i+vec2(1,0)),f.x),mix(rnd2(i+vec2(0,1)),rnd2(i+1.),f.x),f.y);
     }
     `+shader.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
       vec3 nAbs=abs(partNormal);
       vec2 st=nAbs.x>nAbs.z?partCoord.zy:partCoord.xy;
       if(nAbs.y>max(nAbs.x,nAbs.z))st=partCoord.xz;
       float heightField,polish=0.;
       #ifdef FOUNDRY_MILL
         float scale=length(fwidth(st));
         float dust=value2(st*17.)*.38+value2(st*5.)*.33+value2(st*1.7)*.29;
         float flow=value2(st*vec2(10.,.53));
         float wet=1.-smoothstep(.12,1.31,partCoord.y+flow*.45);
         float crack=value2(st*49.)-.5;
         heightField=(dust-.5)*.01;
         if(abs(metalRough.x-.00392)<.001){
           vec2 tile=st*vec2(2.85,6.4)+crack*.024;
           tile.x+=.5*mod(floor(tile.y),2.);
           vec2 edge=abs(fract(tile)-.5);
           float groove=max((edge.x-.457)*2.1,edge.y-.412);
           float paste=smoothstep(-.036,.058,groove)*(1.-smoothstep(.055,.2,scale));
           vec3 kiln=mix(vec3(.59,.56,.48),vec3(1.53,1.54,1.62),rnd2(floor(tile)));
           diffuseColor.rgb*=mix(kiln,vec3(1.),smoothstep(.06,.21,scale));
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.104,.077),paste*.84);
           float coat=value2(st*1.1+district)*.54+dust*.39+crack*.085+.09*flow;
           float plaster=smoothstep(.51,.563,coat+district*.29-.19);
           float chip=smoothstep(.502,.519,coat+district*.29-.19)-plaster;
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.321,.268,.202)*(.55+dust),plaster);
           diffuseColor.rgb+=chip*vec3(.099,.078,.052);
           heightField+=plaster*.023-paste*.014*(1.-plaster);
         }
         float scorch=1.-smoothstep(.42,1.51,length((partCoord.xy-vec2(1.45,4.71))*vec2(.7,.41))+dust*.53);
         diffuseColor.rgb*=max(.23,.36+dust*1.07+flow*.31-wet*.4-.65*scorch+crack*.27);
       #else
         // Broad oxidation is filtered separately from scratches so distant
         // armour retains a solid silhouette instead of sparkling.
         vec2 uv=partCoord.xy+partCoord.z*vec2(.59,.7);
         float wear=value2(uv*23.),grime=value2(uv*4.5);
         float fleck=value2(uv*167.)-.5;
         float fine=1.-smoothstep(.002,.021,length(fwidth(uv)));
         float curve=(length(dFdx(partNormal))+length(dFdy(partNormal)))/max(.00001,length(fwidth(vViewPosition)));
         polish=smoothstep(8.,54.,curve)*(.12+.88*wear)*smoothstep(.15,.45,metalRough.x);
         float corrosion=smoothstep(.64,.89,wear*.49+grime*.51+fleck*.22*fine);
         diffuseColor.rgb*=.57+.53*grime+.36*wear+.39*fleck*fine;
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.104,.047,.019),corrosion*.57);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.384,.25),polish*.61);
         heightField=fleck*fine*.00132+wear*.0021;
       #endif
     `)
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=metalRough.x;')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(metalRough.y-polish*.16+heightField*7.,.235,.97);')
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
       vec3 tx=cross(dy,normal),ty=cross(normal,dx);
       float det=dot(tx,dx);
       vec3 grad=(tx*dFdx(heightField)+ty*dFdy(heightField))*sign(det);
       normal=normalize(normal+grad/(max(1.e-9,abs(det))+length(grad)*1.61));
     `)
     .replace('#include <opaque_fragment>',architecture?'#include <opaque_fragment>':'#include <opaque_fragment>\ngl_FragColor.a=.746;');
  };
  dirty.set(architecture,mat);
  return mat;
}
export function casting(name){
  const mesh=new T.Mesh(assets.get(name),patina(name==='Mill'||name==='Fort'));
  mesh.name='Foundry • '+name;
  mesh.castShadow=mesh.receiveShadow=name!=='Feed';
  return mesh;
}
export function millLOD(mesh,distance){
  // Hysteresis keeps a slow pan near the threshold from oscillating.
  if(distance>40)mesh.geometry=assets.get('MillFar');
  else if(distance<37)mesh.geometry=assets.get('Mill');
}
