import * as T from 'three';
import {composite,radiance} from './grade.js';
import {volumePass} from './volumes.js';
import {cascadeSun} from './sunlight.js';
const V=(...a)=>new T.Vector3(...a);
const skyVertex=`
varying vec2 pos;
void main(){
  pos = position.xy;
  gl_Position=vec4(pos,1.,1.);
}`;
const skyFragment=`
varying vec2 pos;
uniform sampler2D layer;
uniform vec3 eye, ahead, rightAxis, upAxis;
uniform vec2 scale;
uniform float clock, flatSky,palette;
void main(){
  vec3 d=normalize(ahead+scale.x*pos.x*rightAxis+scale.y*pos.y*upAxis);
  float h=clamp(d.y+.05,0.,1.);
  vec2 uv=vec2(.25+atan(d.z,d.x)*.31831, pow(h,.78)*.49);
  uv=mix(uv,vec2(.32+eye.x*.0014+pos.x*scale.x*.135,.33+pos.y*.265),flatSky);
  vec4 mask=texture2D(layer,uv+vec2(clock*.00054,0.));
  float sun=pow(max(dot(d,normalize(vec3(-.41,.45,-.77))),.0),9.);
  float v=mix(sqrt(h),pos.y*.55+.37,flatSky);
  float detail=texture2D(layer,uv*2.8+vec2(clock*.00082,.18)).b;
  float wisps=texture2D(layer,uv*6.8-vec2(clock*.00093,0.)).g;
  float cloud=smoothstep(.27,.95,.64*mask.r+.56*detail+.18*wisps);
  float zen=smoothstep(.1,.95,v);
  vec3 zenith=mix(mix(vec3(.78,.753,.71),vec3(.116,.205,.288),zen),
                   mix(vec3(.94,.674,.42),vec3(.182,.238,.354),zen),palette);
  float value=smoothstep(.2,.96,(.72*mask.g+.28*wisps)*.89+.25*detail);
  vec3 stratus=mix(vec3(.074,.092,.11),vec3(1.01,1.,.98),value);
  stratus*=mix(vec3(1.),vec3(1.,.9,.78),palette);
  vec3 sky=mix(zenith,stratus,cloud*.86)+vec3(.75,.64,.46)*sun*(1.-cloud*.75);
  sky=mix(sky,mix(vec3(.69,.69,.66),vec3(.94,.68,.43),palette),1.-smoothstep(.0,.54,v));
  if(palette<1.){
    // Slanted layers converge into blue-grey aerial perspective. Project on
    // a curved shell instead of stretching a cloud texture at the poles.
    vec2 wind=vec2(clock*.00155,clock*.00043);
    vec2 skyUV=d.xz*(.153/(.46+max(0.,d.y)))+vec2(.131,.137);
    vec4 a=textureLod(layer,skyUV+wind,0.);
    vec4 b=textureLod(layer,skyUV*1.86+wind*1.4+vec2(.185,.615),0.);
    vec4 high=textureLod(layer,skyUV*4.83+vec2(.275,.56)+wind*2.,0.);
    float depth=smoothstep(.25,.67,a.b*.73+b.b*.25+high.b*.09);
    float edge=clamp(a.g*.58+b.g*.25+high.g*.17,.0,1.);
    float glow=pow(max(.0,dot(d,normalize(vec3(.69,.58,.43)))),7.);
    vec3 oldSky=sky;
    vec3 clear=mix(vec3(.48,.555,.592),vec3(.142,.243,.347),smoothstep(.0,.43,d.y));
    vec3 rain=mix(vec3(.127,.157,.183),vec3(.907,.88,.818),smoothstep(.26,.89,edge));
    sky=mix(clear,rain,depth*.97);
    sky+=vec3(.372,.342,.292)*glow*(1.-.52*depth);
    sky=mix(mix(vec3(.665,.667,.64),sky,smoothstep(-.065,.24,d.y)),oldSky,palette);
  }
  gl_FragColor=vec4(sky,1.);
}`;
const finish=`
varying vec2 pos;
uniform sampler2D frame, depths;
uniform vec2 pixel;
uniform float nearClip,farClip,ortho,palette,flash,injury,clock;
uniform mat4 viewToClip,clipToView;
uniform mat4 cameraBasis;
uniform vec3 worldEye;
uniform vec3 waterNormal;
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
float zAt(vec2 uv){
 float d=textureLod(depths,uv,0.).r;
 vec4 view=clipToView*vec4(0.,0.,d*2.-1.,1.);
 return -view.z/view.w;
}
vec3 grade(vec3 c){
 c=max(vec3(.0),c*.95);
 return pow(clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),.0,1.),vec3(.45455));
}
// Ray march against linearized camera depth. On a miss the material keeps its
// rough environment probe. Blend to that probe at screen borders as well.
vec3 reflection(vec2 p,vec3 base,float tag){
 vec4 v=clipToView*vec4(p*2.-1.,texture2D(depths,p).r*2.-1.,1.);
 vec3 origin=v.xyz/v.w;
 vec3 incident=mix(normalize(origin),vec3(0.,0.,-1.),ortho);
 vec3 r=reflect(incident,waterNormal);
 float grazing=1.-abs(dot(waterNormal,incident));
 float river=step(.35,tag);
 vec3 spot=mat3(cameraBasis)*origin+worldEye;
 vec2 waves=vec2(dot(spot.xz,vec2(9.,5.)),dot(spot.xz,vec2(-5.2,16.6)));
 waves+=sin(spot.zx*4.8+clock*.51)*1.65;
 r.y+=(sin(waves.x+clock*1.7)*.64+sin(waves.y+clock*2.42)*.34+sin(dot(spot.xz,vec2(-22.,7.7))-clock*2.23)*.2)*(.005+river*.035);
 float stride=0.,prev=0.;
 for(int i=0;i<20;i++){
   stride+=.072+float(i)*.076;
   vec3 samplePos=origin+r*stride;
   vec4 projected=viewToClip*vec4(samplePos,1.);
   vec2 q=projected.xy/projected.w*.5+.5;
   vec2 edge=min(q,1.-q);
   if(min(edge.x,edge.y)<0.||projected.w<=0.)break;
   float gap=-samplePos.z-zAt(q);
   if(gap>.022&&gap<.45+stride*.14&&prev<.12){
     vec3 bounced=textureLod(frame,q,0.).rgb;
     float amount=smoothstep(.0,.065,min(edge.x,edge.y))*(.23+.49*grazing*grazing);
     return mix(base,min(bounced,vec3(3.)),amount);
   }
   prev=gap;
 }
 return base;
}
`+composite;

export function createDisplay(canvas,core){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
  const gl=renderer.getContext();
  const hdr=!!gl.getExtension('EXT_color_buffer_float');
  const gpu=gl.getExtension('WEBGL_debug_renderer_info');
  const device=gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):'WebGL 2';
  const basic=/swiftshader|llvmpipe|basic render/i.test(device);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(65,1,.036,190);
  const sun=new T.DirectionalLight(0xffe8c9,3.65);
  const fill=new T.HemisphereLight(0xd4e6ff,0x967c64,.46);
  scene.add(camera,sun,sun.target,fill);
  const rim=new T.DirectionalLight(0xfff0d6,.75);
  rim.position.set(4,3,-9);scene.add(rim);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  sun.castShadow=true;sun.shadow.mapSize.setScalar(basic?1024:Math.min(4096,renderer.capabilities.maxTextureSize));
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.5,far:90});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.000106;sun.shadow.normalBias=.011;sun.shadow.radius=2.28;
  const trackSun=cascadeSun(renderer,scene,sun,basic);
  scene.fog=new T.Fog(0xddc4a4,32,100);
  const cloudData=new Uint8Array(core.memory.buffer,core.weather(73732),1024*512*4);
  const layer=new T.DataTexture(cloudData,1024,512);
  layer.wrapS=layer.wrapT=T.RepeatWrapping;layer.minFilter=layer.magFilter=T.LinearFilter;layer.needsUpdate=true;
  // Build a matching HDR probe: upper sky, bright slit of sunlight, dark ground.
  const probe=new Uint16Array(256*128*4);
  for(let j=0;j<128;j++)for(let i=0;i<256;i++){
    const h=(j-64)/64, idx=(i*4+Math.abs(j-64)*6*1024)*4;
    let n=cloudData[idx+1]/255, sunDot=Math.exp(-((i-146)**2+(j-92)**2)/19)*26;
    // Irregular dark skyline and sunlit gaps put a legible horizon line
    // into glossy paint, machined surfaces and cockpit glazing.
    const skyline=.022+.107*((Math.floor(i/6)*29)%17)/17;
    const energy=h<0?.138:h<skyline?.07+.12*n:.36+n*.8+sunDot;
    const color=h<0?[.88,.64,.47]:[.912,.97,1.045];
    for(let c=0;c<4;c++)probe[(j*256+i)*4+c]=T.DataUtils.toHalfFloat(c===3?1:energy*color[c]);
  }
  const hdri=new T.DataTexture(probe,256,128,T.RGBAFormat,T.HalfFloatType);
  hdri.mapping=T.EquirectangularReflectionMapping;hdri.needsUpdate=true;
  if(hdr){scene.environment=hdri;scene.environmentIntensity=.27;}
  const skyParams={palette:{value:1},layer:{value:layer},clock:{value:0},eye:{value:camera.position},flatSky:{value:0},
    ahead:{value:V()},upAxis:{value:V()},rightAxis:{value:V()},scale:{value:new T.Vector2()}};
  const plane=new T.PlaneGeometry(2,2);
  const sky=new T.Mesh(plane,new T.ShaderMaterial({uniforms:skyParams,vertexShader:skyVertex,fragmentShader:skyFragment,depthWrite:false,depthTest:false}));
  sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
  const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const pass=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const bloom=radiance(plane,skyVertex,target.texture.type);
  const medium=volumePass(core,camera,sun,target,layer,plane,skyVertex,basic);
  const uniforms={...bloom.maps,mode:{value:1},enhanced:{value:+!basic},frame:{value:target.texture},depths:{value:target.depthTexture},pixel:{value:new T.Vector2()},
    viewToClip:{value:camera.projectionMatrix},clipToView:{value:camera.projectionMatrixInverse},waterNormal:{value:V()},clock:{value:0},
    cameraBasis:{value:camera.matrixWorld},worldEye:{value:camera.position},
    palette:{value:1},ortho:{value:0},flash:{value:0},injury:{value:0},nearClip:{value:camera.near},farClip:{value:camera.far}};
  const post=new T.Mesh(plane,new T.ShaderMaterial({vertexShader:skyVertex,fragmentShader:finish,uniforms,depthTest:false,depthWrite:false}));
  post.frustumCulled=false;pass.add(post);
  const stats={device,hdr,cascades:trackSun?2:1,draws:0,triangles:0,fps:0};
  // GPU timings are opt-in so ordinary play never has to wait on queries.
  const ext=location.hash==='#profile'&&gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let query=null,measuring=false;
  let quality=basic?.7:1, accum=0, frames=0,last=0,slowWindows=0;
  const warmMist=new T.Color(0xd5ad87),coldMist=new T.Color(0x919ca0);
  function draw(t,mode,style,injury,cam){
    const {ortho,focus}=cam,pixel=style===1;
    const w=innerWidth,h=innerHeight, ratio=Math.min(2,devicePixelRatio,2880/w,1800/h);
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
    // One image sample per cabinet pixel. Keep the grid integral on common
    // desktop sizes and tall screens, separately from the native HUD.
    const div=Math.max(1,Math.round(Math.max(w/(mode===3?590:542),h/(mode===2?580:416))));
    const res=pixel?1/div:ratio*quality;
    const samples=pixel||basic?0:Math.min(W*H>3200000?2:4,gl.getParameter(gl.MAX_SAMPLES));
    if(samples!==target.samples){target.dispose();target.samples=samples;}
    uniforms.mode.value=mode;skyParams.palette.value=style;
    const rw=Math.max(2,Math.round(res*w)),rh=Math.max(2,Math.round(res*h));
    if(target.width!==rw||target.height!==rh)target.setSize(rw,rh);
    const step=1+style*Math.max(0,div*res-1);
    uniforms.pixel.value.set(step/rw,step/rh);uniforms.palette.value=style;
    uniforms.clock.value=t;uniforms.waterNormal.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
    uniforms.ortho.value=+ortho;uniforms.flash.value=0;uniforms.injury.value=injury;
    const center=focus;
    sun.target.position.set(center,1,-2);
    sun.position.set(center+14-22*style,18+3*style,12+6*style);
    sun.color.setHex(0xffebce);sun.intensity=4.28-.63*style;
    fill.intensity=.5-.04*style;rim.intensity=.67+.08*style;rim.position.set(-5+9*style,4-style,-9);
    scene.environmentIntensity=.368-.098*style;
    trackSun?.();
    const sp=skyParams;
    sp.clock.value=t;sp.flatSky.value=cam.arcade;
    sp.ahead.value.set(0,0,-1).applyQuaternion(camera.quaternion);
    sp.rightAxis.value.set(1,0,0).applyQuaternion(camera.quaternion);
    sp.upAxis.value.set(0,1,0).applyQuaternion(camera.quaternion);
    const s=Math.tan(camera.fov*Math.PI/360);
    sp.scale.value.set(s*camera.aspect,s);
    scene.fog.color.copy(coldMist).lerp(warmMist,style);
    scene.fog.near=cam.fog;scene.fog.far=cam.fog+cam.falloff;
    if(ext){
      if(query&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
        if(!gl.getParameter(ext.GPU_DISJOINT_EXT)){
          stats.gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
          stats.sample=(stats.sample||0)+1;
        }
        gl.deleteQuery(query);query=null;
      }
      if(!query){
        query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);measuring=true;
      }
    }
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;
    const lit=medium.draw(renderer,screen,pixel,ortho,t);
    uniforms.frame.value=lit.texture;
    bloom.draw(renderer,screen,lit);
    renderer.setRenderTarget(null);renderer.render(pass,screen);
    if(measuring){gl.endQuery(ext.TIME_ELAPSED_EXT);measuring=false;}
    const now=performance.now();
    if(last&&now-last<500){accum+=now-last;frames++;}
    last=now;
    if(accum>1200){
      stats.fps=Math.round(frames*1000/accum);
      // Compiling a new shader or generating an RTS portrait may stall a
      // single frame. Scale down only for sustained low frame rates.
      slowWindows=stats.fps<40?slowWindows+1:0;
      if(!pixel) quality=T.MathUtils.clamp(quality+(slowWindows>1?-.08:stats.fps>=54?.04:0),.63,1);
      accum=frames=0;
    }
    stats.width=rw;stats.height=rh;stats.samples=target.samples;
  }
  function unitPhoto(model){
    const n=192,photo=new T.Scene(),tank=model.name==='slug',r=tank?2.32:.63;
    const lens=new T.OrthographicCamera(-r,r,r,-r,.01,30);
    lens.position.set(6,tank?5:2.64,4.6);lens.lookAt(.04,tank?1.37:1.48,0);
    photo.background=new T.Color(0x202922);
    const key=new T.DirectionalLight(0xffe4b8,3.14);key.position.set(2.7,6,2);
    photo.add(model,key,new T.HemisphereLight(0xe5f2ff,0xb9b396,1.65));
    const rt=new T.WebGLRenderTarget(n,n,{colorSpace:T.SRGBColorSpace});
    renderer.setRenderTarget(rt);renderer.render(photo,lens);
    const bytes=new Uint8Array(n*n*4);
    renderer.readRenderTargetPixels(rt,0,0,n,n,bytes);
    renderer.setRenderTarget(null);rt.dispose();
    model.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    const card=document.createElement('canvas');card.width=card.height=n;
    const ctx=card.getContext('2d'),image=ctx.createImageData(n,n);
    for(let y=0;y<n;y++)image.data.set(bytes.subarray(y*n*4,(y+1)*n*4),(n-y-1)*n*4);
    ctx.putImageData(image,0,0);
    return card;
  }
  return {renderer,scene,camera,draw,stats,basic,unitPhoto,submitVolume:medium.submit};
}
