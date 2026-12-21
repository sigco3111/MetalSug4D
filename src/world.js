// City Outpost. Static architecture is baked into spatial batches, with
// reproducible procedural surfaces and a separate far bank for the side camera.
import { makeRoad } from './terrain.js';
import {casting,millLOD} from './foundry.js';
import {riverside} from './riverside.js';
export function buildWorld(T, scene) {
  let seed = 416981;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const r = (lo, hi) => lo + (hi - lo) * random();
  const pick = a => a[Math.floor(random() * a.length)];
  const {sin, cos, PI, floor, abs, max, min} = Math;
  const fires = [];
  const fire = (x,y,z,size) => fires.push({x,y,z,size});
  function surface(s) {
    const c = document.createElement('canvas');
    c.width = c.height = s;
    return c.getContext('2d');
  }
  function texture(ctx) {
    const tex = new T.CanvasTexture(ctx.canvas);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  // Overlapping scales of grime and chipped paint. Small noise tiles are
  // enlarged in the canvas rasterizer instead of sampling noise per texel.
  function grit(g, scales) {
    const size = g.canvas.width;
    const tile = surface(256);
    const p = tile.createImageData(256,256);
    for (let i=0;i<p.data.length;i+=4) {
      const v=random()*255;
      p.data[i]=p.data[i+1]=p.data[i+2]=v;
      p.data[i+3]=255;
    }
    tile.putImageData(p,0,0);
    g.save();
    g.globalCompositeOperation='overlay';
    for (const [n,alpha] of scales) {
      g.globalAlpha=alpha;
      for(let y=0;y<n;y+=256) for(let x=0;x<n;x+=256) {
        const l=min(n-x,256), h=min(n-y,256);
        g.drawImage(tile.canvas,0,0,l,h,x*size/n,y*size/n,l*size/n,h*size/n);
      }
    }
    g.restore();
  }
  function streaks(g,count,scale) {
    const s=g.canvas.width;
    for(let i=0;i<count;i++) {
      const x=r(0,s), y=r(0,s), len=r(1,scale);
      g.fillStyle=pick(['#201c151a','#29201918','#f8eccb34']);
      g.fillRect(x,y,r(.4,3.4),len);
    }
  }
  function finish(brick) {
    const g=surface(512);
    g.fillStyle=brick?'#b5aca0':'#e2dfd6';g.fillRect(0,0,512,512);
    if(brick) {
      for(let row=0;row<32;row++) for(let k=-1;k<12;k++) {
        const x=(k+(row%2)*.5)*512/12, y=row*16;
        const v=r(165,246);
        g.fillStyle='rgb('+v+','+(v*.925)+','+(v*.84)+')';
        g.fillRect(x+1,y+1,41,14.7);
        g.fillStyle='#32221950';g.fillRect(x+1,y+13,41,2.5);
        g.fillStyle='#fffcec58';g.fillRect(x+1,y+1,41,1.5);
      }
    }
    grit(g,[[6,.32],[23,.42],[77,.4],[256,.4],[512,.38]]);
    streaks(g,980,45);
    for(let i=0;i<520;i++) {
      g.fillStyle=pick(['#38281c50','#231f1845','#fff3c62e']);
      g.fillRect(random()*512,random()*512,r(.5,4),r(.5,3));
    }
    for(let i=0;i<14;i++) {
      let x=random()*512,y=random()*512;
      g.beginPath();g.moveTo(x,y);
      for(let j=0;j<9;j++) g.lineTo(x+=r(-6,6),y+=r(2,7));
      g.strokeStyle='#2b211a55';g.lineWidth=r(.5,1.8);g.stroke();
    }
    return texture(g);
  }
  const weather=finish(false),masonry=finish(true);
  // Expose a bond of fired brick underneath a flaking lime coat, with
  // soot under the remaining eaves and hairline cracks near each split.
  function renderPlaster() {
    const g=surface(1024);
    g.fillStyle='#d7cfc1';g.fillRect(0,0,1024,1024);
    grit(g,[[5,.19],[35,.35],[128,.29],[512,.31],[1024,.28]]);
    const brickWall=surface(1024);
    brickWall.drawImage(masonry.image,0,0,1024,1024);
    brickWall.globalCompositeOperation='multiply';
    brickWall.fillStyle='#bd7956';brickWall.fillRect(0,0,1024,1024);
    for(let i=0;i<22;i++){
      const x=r(0,1024),y=r(0,1024),k=r(.35,1.39);
      g.beginPath();
      for(let j=0;j<36;j++){
        const a=j*PI/18,len=k*r(52,104)*(1+.31*sin(a*4));
        g.lineTo(x+cos(a)*len,y+sin(a)*len*1.48);
      }
      g.closePath();
      g.strokeStyle='#faf1ce99';g.lineWidth=11;g.stroke();
      g.strokeStyle='#655648';g.lineWidth=6;g.stroke();
      g.save();g.clip();g.drawImage(brickWall.canvas,0,0);g.restore();
      for(let a=0;a<3;a++){
        let px=x,py=y;const dx=r(-8,8),dy=r(-8,8);
        g.beginPath();g.moveTo(px,py);
        for(let j=0;j<23;j++){
          px+=dx+r(-5,5);py+=dy+r(-6,6);g.lineTo(px,py);
        }
        g.strokeStyle='#261d16a0';g.lineWidth=r(.95,3);g.stroke();
      }
    }
    streaks(g,1800,92);
    return texture(g);
  }
  const plaster=renderPlaster();
  const material = (map,roughness,metalness=0,bumpScale=0) => new T.MeshStandardMaterial({
    vertexColors:true, map, roughness, metalness,
    ...(bumpScale ? {bumpMap:map,bumpScale} : {})
  });
  const paint=material(weather,.79,.12,.032);
  const brick=material(masonry,.93,0,.041);
  const render=material(plaster,.86,0,.029);
  const dirt=makeRoad(T,random);
  // Keep independent scenery placement reproducible when a texture changes.
  seed=123873;
  const distant=new T.MeshLambertMaterial({map:weather,vertexColors:true});
  const grass=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // Two phase-advected, directionally spread wave bands. Store slopes,
  // not colours, so the existing sky probe and SSR both reach the surface.
  const waveMap=()=>{
    const N=384,a=new Float32Array(N*N),pixels=new Uint8Array(N*N*4);
    const tau=2*PI,keep=seed;
    for(let j=0;j<35;j++){
      const kx=floor(r(-5,5)),ky=floor(r(4,39)),phase=r(0,tau),w=2.3/ky;
      for(let y=0;y<N;y++){
        const t=phase+y*ky*tau/N;
        for(let x=0;x<N;x++)a[y*N+x]+=sin(t+x*kx*tau/N)*w;
      }
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=(x+y*N)*4;
      const dx=a[(x+1)%N+y*N]-a[(x+N-1)%N+y*N];
      const dy=a[x+((y+1)%N)*N]-a[x+((y+N-1)%N)*N];
      pixels[i]=min(255,max(0,128+dx*692));pixels[i+1]=min(255,max(0,128+dy*291));
      pixels[i+2]=min(255,max(0,128+a[y*N+x]*71));pixels[i+3]=255;
    }
    seed=keep;
    const map=new T.DataTexture(pixels,N,N,T.RGBAFormat);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    map.anisotropy=4;map.needsUpdate=true;
    return map;
  };
  const riverTex=waveMap(),flowTime={value:0};
  const water=material(null,.24,.11);
  water.color.setHex(0x737d70);
  water.customProgramCacheKey=()=> 'river-ssr-ripples-2';
  water.onBeforeCompile=shader=>{
    shader.uniforms.waves={value:riverTex};
    shader.uniforms.flowTime=flowTime;
    shader.vertexShader='varying vec3 riverXYZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n riverXYZ=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='uniform sampler2D waves; uniform float flowTime; varying vec3 riverXYZ;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        vec2 wp=riverXYZ.xz;
        float t=flowTime;
        vec3 swell=texture2D(waves,wp*vec2(.107,.132)+vec2(.019,.008)*t).xyz-.5;
        vec2 advected=mat2(.81,.58,-.58,.81)*wp;
        vec3 chop=texture2D(waves,advected*vec2(.241,.209)+.035*swell.xy+vec2(-.021,.014)*t).xyz-.5;
        float deep=1.-smoothstep(-.20,.03,riverXYZ.y);
        vec2 slope=(swell.xy+mat2(.81,-.58,.58,.81)*chop.xy*.54)*mix(.098,.145,deep);
        normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));
        diffuseColor.rgb*=.92+swell.z*.28+chop.z*.14;
        diffuseColor.rgb+=vec3(.016,.018,.014)*(1.-deep);
      `)
      .replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=.48;');
  };
  const base=new T.Group(),front=new T.Group(),farBank=new T.Group(),skyline=new T.Group(),lip=new T.Group();
  base.name='Outpost • road and fortifications';front.name='Outpost • camera-side ruins';
  farBank.name='Outpost • opposite bank';skyline.name='Outpost • industrial skyline';
  lip.name='Outpost • side camera foreground';
  scene.add(base,front,farBank,skyline,lip);
  // Bake quads and triangles directly. A city block uses one draw per surface,
  // no thousands of Object3D transforms or throwaway parametric meshes.
  let group=base, batch=new Map(), mat=paint, origin=[0,0,0], c=1,s=0;
  const cutaways=[];
  const palette=new Map();
  const color=hex=>{
    if (!palette.has(hex)) palette.set(hex,new T.Color(hex));
    return palette.get(hex);
  };
  function flush(next=base,roofLine=0){
    for(const [m,b] of batch){
      if(!b.i.length) continue;
      const geo=new T.BufferGeometry();
      const attr=(name,data,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(data,n));
      attr('position',b.p,3);attr('color',b.c,3);attr('uv',b.uv,2);
      if(roofLine) {
        // Keep the ground floor in the same place when using a cutaway.
        // Only omit overlying triangles that would hide units in RTS view.
        const low=[],high=[];
        for(let i=0;i<b.i.length;i+=3){
          const a=b.i[i],d=b.i[i+1],e=b.i[i+2];
          const dst=max(b.p[3*a+1],b.p[3*d+1],b.p[3*e+1])>roofLine?high:low;
          dst.push(a,d,e);
        }
        cutaways.push({geo,count:low.length});
        geo.setIndex(low.concat(high));
      } else geo.setIndex(b.i);
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,m);
      mesh.castShadow=m===paint||m===brick||m===render;
      mesh.receiveShadow=m!==distant;
      mesh.matrixAutoUpdate=false;
      group.add(mesh);
    }
    batch.clear(); group=next; mat=next===skyline?distant:paint;
  }
  function local(x,y,z,angle,build) {
    const oc=c,os=s,oo=origin;
    origin=[oo[0]+x*oc-z*os,oo[1]+y,oo[2]+x*os+z*oc];
    c=oc*cos(angle)-os*sin(angle);s=os*cos(angle)+oc*sin(angle);
    build();
    origin=oo;c=oc;s=os;
  }
  function face(A,B,C,D,tint,shade=1,m=mat,uv=null) {
    if(!batch.has(m)) batch.set(m,{p:[],c:[],uv:[],i:[]});
    const b=batch.get(m),start=b.p.length/3,col=color(tint);
    const n=D?4:3;
    const useX=abs(A[0]-B[0])+abs(A[0]-C[0])>=abs(A[2]-B[2])+abs(A[2]-C[2]);
    const horiz=A[1]===B[1]&&B[1]===C[1];
    const density=m===brick?.25:m===render?.185:.35;
    for(let j=0;j<n;j++) {
      const [x,y,z]=j===0?A:j===1?B:j===2?C:D;
      b.p.push(origin[0]+x*c-z*s,origin[1]+y,origin[2]+x*s+z*c);
      const ao=m===brick||m===render?.64+.36*min(1,max(0,(y+origin[1])*.55)):1;
      b.c.push(col.r*shade*ao,col.g*shade*ao,col.b*shade*ao);
      if(uv) b.uv.push(uv[2*j],uv[2*j+1]);
      else b.uv.push((horiz||useX?x:z)*density,(horiz?z:y)*density);
    }
    b.i.push(start,start+1,start+2);
    if(D) b.i.push(start,start+2,start+3);
  }
  function prism(o,u,v,w,tint,m=mat) {
    const pt=(a,b,d)=>[o[0]+a*u[0]+b*v[0]+d*w[0],o[1]+a*u[1]+b*v[1]+d*w[1],o[2]+a*u[2]+b*v[2]+d*w[2]];
    const A=pt(-1,-1,1),B=pt(1,-1,1),C=pt(1,1,1),D=pt(-1,1,1);
    const E=pt(-1,-1,-1),F=pt(1,-1,-1),G=pt(1,1,-1),H=pt(-1,1,-1);
    face(A,B,C,D,tint,.94,m);face(F,E,H,G,tint,.9,m);
    face(B,F,G,C,tint,.82,m);face(E,A,D,H,tint,.87,m);
    face(D,C,G,H,tint,1.12,m);face(E,F,B,A,tint,.54,m);
  }
  const box=(x,y,z,w,h,d,tint,m=mat)=>prism([x,y,z],[w*.5,0,0],[0,h*.5,0],[0,0,d*.5],tint,m);
  function beam(a,b,width,depth,tint,m=mat) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const len=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dz);
    if(len<.001) return;
    const cx=flat?dx/flat:1,sz=flat?dz/flat:0;
    prism([(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5],
      [dx*.5,dy*.5,dz*.5],[-dy/len*cx*width*.5,flat/len*width*.5,-dy/len*sz*width*.5],
      [-sz*depth*.5,0,cx*depth*.5],tint,m);
  }
  function column(x,y,z,rad,h,tint,n=10,top=rad,sideways=false) {
    const pt=(i,R,Y)=>sideways?[x+R*cos(i),y-R*sin(i),z+Y]:[x+R*cos(i),y+Y,z+R*sin(i)];
    for(let j=0;j<n;j++){
      const a=j*PI*2/n,b=(j+1)*PI*2/n;
      const A=pt(a,rad,0),B=pt(b,rad,0),C=pt(b,top,h),D=pt(a,top,h);
      face(A,D,C,B,tint,.94);
      face(pt(0,0,h),C,D,null,tint,1.1);
      if(sideways) face(pt(0,0,0),A,B,null,tint,.79);
    }
  }
  function plane(x1,x2,z1,z2,y,m,tint,repeatX,repeatZ){
    face([x1,y,z2],[x2,y,z2],[x2,y,z1],[x1,y,z1],tint,1,m,[0,0,repeatX,0,repeatX,repeatZ,0,repeatZ]);
  }
  const concrete=[0xaea08d,0x9b9483,0xb7a68f,0x918b7e];
  const stone=[0x897b6a,0x8b7966,0x5c5449,0xa59983,0xb7a28b,0x695848];
  const wood=[0x795338,0x8d694a,0x654731,0x936845,0x735238];
  const iron=[0x655447,0x726353,0x584d42,0x4c4a42,0x75533c];
  const black=0x292824;
  function shard(x,y,z,w,h,d,tint,n=5){
    const start=random()*PI;
    let prev=null,first=null;
    const peak=[x+r(-.19,.19)*w,y+h,z+r(-.22,.22)*d];
    for(let j=0;j<=n;j++){
      const a=j*2*PI/n+start;
      const low=[x+w*cos(a)*r(.38,.63),y,z+d*sin(a)*r(.37,.61)];
      const top=[x+(low[0]-x)*r(.47,.91),y+h*r(.54,1.02),z+(low[2]-z)*r(.55,.93)];
      const p=j===n?first:[low,top];
      if(!j) first=p;
      else if(w<.12)face(prev[0],peak,p[0],null,tint,r(.55,1.09));
      else {
        face(prev[0],prev[1],p[1],p[0],tint,r(.57,.89));
        face(prev[1],peak,p[1],null,tint,r(.84,1.22));
      }
      prev=p;
    }
  }
  function tuft(x,y,z,size){
    const tone=pick([0x7a753c,0x9c8d47,0x535b2b,0x81723e,0x8e9048]);
    for(let j=0;j<18;j++){
      const a=random()*PI*2,w=r(.006,.024)*size,dx=r(-.24,.24)*size,dz=r(-.14,.14)*size;
      const blade=r(.11,.39)*size, lx=cos(a)*.16*size,lz=sin(a)*.19*size;
      const left=[x+dx-w,y,z+dz],right=[x+dx+w,y,z+dz+w];
      const p=[x+dx+lx*.32,y+blade*.64,z+dz+lz*.38];
      const q=[p[0]+w,p[1],p[2]+w];
      face(left,right,q,p,tone,r(.39,.84),grass);
      face(p,q,[x+dx+lx,y+blade,z+dz+lz],null,tone,r(1.02,1.42),grass);
    }
  }
  const canopy=riverside(T,face);
  function scrub(x,z,size){canopy(x,.018,z,size*.72);}
  function bridge(x0,z0,x1,z1,arch=false){
    const length=Math.hypot(x1-x0,z1-z0), bays=arch?12:9,w=length/bays;
    local(x0,0,z0,Math.atan2(z1-z0,x1-x0),()=>{
      const truss=arch?0x45473f:0x51483e,rail=arch?0x6c665c:0x806854;
      const base=arch?2.53:1.66;
      const H=i=>arch ? base+.47+4.91*Math.pow(Math.sin(i*PI/bays),.62):
        base+[1.03,3.83,3.72,3.59,3.38,.92,3.28,3.24,3.14,.67][i];
      box(length/2,base,0,length,.31,4.4,0x81776a);
      const pillars=arch?[w*.32,w*4.7,w*9.4,length]:[0,w*3,w*(bays-3),length];
      for(const x of pillars){
        if(arch) {
          // Leave the approach open to the water. Pairs of piled footings
          // carry the riveted cross-heads, with daylight between them.
          for(const z of [-1.61,1.61]){
            column(x,-1.17,z,.435,base+.51,0x655e53,10,.31);
            column(x,-.99,z,.56,.49,0x524942,10,.51);
            column(x,-.51,z,.48,.098,0x786f60,10,.46);
            column(x,base-.84,z,.38,.38,0x5e574e,10,.49);
            column(x,base-.49,z,.53,.108,0x8d8270,10);
            for(let j=0;j<3;j++)column(x,.14+j*.52,z,.421-j*.022,.036,0x484038,10);
          }
          box(x,base-.358,0,.95,.24,4.27,0x54473d);
          box(x,base-.49,0,1.01,.085,4.42,0x383834);
          for(const z of [-1.54,1.54])beam([x,base-1.35,z],[x,base-.5,z*.37],.144,.17,0x51443a);
        } else {
          const concrete=0x8d806f;
          box(x,base*.5-.5,0,1.02,base+1.18,4.18,concrete);
          box(x,base-.41,0,1.45,.38,4.45,0x9c907f);
          box(x,base-.69,0,1.26,.14,4.25,0x746e61);
          box(x,-.63,0,1.46,.49,4.6,0x535246);
          for(const z of [-1.99,1.99])column(x,-.82,z,.533,base+.32,concrete,9);
          for(const z of [-1.35,1.35])box(x,base*.5-.68,z,1.125,base+.13,.43,0x847765);
        }
      }
      if(arch) {
        for(const z of [-1,0,1]) {
          box(length/2,base-.29,z,length,.29,.14,0x453a34);
          box(length/2,base-.43,z,length,.045,.23,0x302f2b);
        }
        for(let j=0;j<bays;j++){
          const x=j*w;
          for(const sign of [-1,1])beam([x,base-.32,sign*1.88],[x+w,base-.32,-sign*1.88],.067,.088,0x504033);
        }
      }
      for(const z of [-2,2]){
        const lip=z+Math.sign(z)*.16;
        box(length/2,base-.18,z,length,.41,.28,0x55453c);
        for(const y of [-.39,.15,.61,.86]) box(length/2,base+y,z,length,y<.2?.085:.043,y<.2?.37:.067,rail);
        for(let k=0;k<bays*4;k++){
          const x=k*w/4;
          box(x,base+.51,z,.048,.79,.049,truss);
          box(x,base-.14,lip,.083,.5,.079,0x413930);
          if(k%2===0)box(x,base-.13,lip,.154,.165,.09,0x837161);
        }
      }
      for(let i=0;i<=bays;i++){
        const x=i*w,h=H(i),next=H(i+1);
        box(x,base-.26,0,.32,.24,4.62,0x685547);
        if(h>base+1.8) box(x,h,0,.16,.18,4.26,truss);
        for(const z of [-2,2]){
          const out=z+(z>0?.12:-.12);
          box(x,(h+base)/2,z,.19,h-base,.18,truss);
          box(x,(h+base)/2,out,.062,h-base,.09,rail);
          box(x,base+.025,out,.37,.52,.09,0x78604f);
          if(i===bays) continue;
          if(!arch&&i===4){
            // A span torn at its joint. Buckled members and snapped gussets
            // break the otherwise regular silhouette at the burning pier.
            beam([x,h,z],[x+w*.81,next+.32,z+.27],.33,.25,truss);
            beam([x,h-.04,z],[x+w*.48,h-1.23,z-.26],.107,.16,rail);
            beam([x+w*.73,base+.16,z],[x+w*.27,base-.78,z+.37],.14,.11,0x403835);
            beam([x+w,base-.21,z],[x+w*.7,base-1.06,z-.17],.12,.13,0x54483d);
            continue;
          }
          beam([x,h,z],[x+w,next,z],.34,.25,truss);
          beam([x,h+.135,z],[x+w,next+.135,z],.062,.34,0x9c7858);
          beam([x,h-.12,z],[x+w,next-.12,z],.047,.33,0x3f3934);
          if(i>0&&i<bays-1){
            if(i%2===0||(!arch&&i===3)) beam([x,h-.1,z],[x+w,base+.15,z],.18,.14,truss);
            else beam([x,base+.16,z],[x+w,next-.1,z],.17,.14,0x78604f);
            if(arch||i<4||i>5)beam([x,h,z],[x+w,next,-z],.085,.085,0x564b41);
            box(x,h-.12,out,.37,.44,.08,0x89634a);
            for(const y of [-.21,.029])box(x,h+y,out+Math.sign(z)*.06,.078,.079,.053,0xb69372);
          }
        }
      }
    });
  }
  function tower(x,z,h,angle=0){
    local(x,0,z,angle,()=>{
      for(let k=0;k<4;k++) local(0,0,0,k*PI/2,()=>{
        beam([-.98,0,.98],[-.84,h+1.78,.84],.16,.18,0x65452e);
        for(let j=0;j<2;j++) {
          const y=j*h/2;
          beam([-.9,y,.9],[.9,y+h/2,.9],.11,.1,0x846044);
          beam([.9,y,.89],[-.9,y+h/2,.89],.099,.075,0x67432d);
          box(0,y+.13,.89,2,.13,.14,0x6a4d37);
        }
        for(let j=0;j<9;j++) {
          const x=-.97+j*.24;
          box(x,h+.48,1.03,.231,r(.8,1),.085,pick([0x786145,0x7c755f,0x957254,0x74665a]));
          if(j%3===1)box(x,h+.5,1.088,.04,.78,.035,0x75624a);
          if(j%2===0)box(x,h+.77,1.089,.056,.056,.026,0x433a30);
        }
        box(0,h+.14,1.096,2.21,.092,.071,0x625443);
        beam([-.98,h+1.87,.92],[-.68,h+1.62,.91],.085,.096,0x554032);
        beam([.98,h+1.87,.92],[.68,h+1.62,.91],.085,.096,0x554032);
        box(0,h+.91,1.055,2.28,.082,.13,0xb08862);
        box(0,h+1.8,1,2.34,.13,.13,0x6b4a31);
        const roof=pick(iron);
        face([-1.37,h+1.84,1.37],[1.37,h+1.84,1.37],[0,h+2.52,0],null,roof);
        face([1.37,h+1.81,1.37],[-1.37,h+1.81,1.37],[0,h+2.49,0],null,0x473e36);
        box(0,h+1.83,1.37,2.76,.085,.094,0x72604a);
        for(const t of [-.8,-.4,0,.4,.8])beam([t,h+1.86,1.37],[0,h+2.52,0],.031,.042,0x988060);
        beam([-1.37,h+1.84,1.37],[0,h+2.52,0],.066,.095,0x967055);
      });
      box(0,h,0,2.28,.2,2.29,0x755435);
      for(const dx of [-.26,.26]) beam([dx,0,1.76],[dx,h,1.09],.07,.064,0x7b5d40);
      for(let y=.22;y<h;y+=.34) box(0,y,1.76-.67*y/h,.56,.057,.082,0x987556);
    });
  }
  // Fully modelled openings and bitten-out parapets give the ruins a
  // silhouette in both the close first-person views and the arcade projection.
  function ruin(x,z,angle,cols,floors,red=false) {
    const distantLot=abs(z)>21;
    local(x,0,z,angle,()=>{
      const width=cols*2.4,depth=5.1;
      if(!distantLot) {
        // Thick footings on the retaining wall, including the exposed river face.
        box(0,-.53,0,width+.47,1.05,depth+.52,0x675947);
        box(0,-.084,0,width+.63,.211,depth+.73,0x85755f);
        box(0,-.77,0,width+.56,.24,depth+.61,0x453f36);
      }
      const wall=red?pick([0x9f765e,0xac836b,0x947367]):pick([0xcebea7,0xb8ab97,0xcac5b7]);
      const trim=pick(concrete),wallMat=red?brick:render;
      const floorH=2.82,steel=0x594c3d;
      const facade=(n,detail)=>{
        const breakPoint=r(.42,n-.33);
        for(let i=0;i<n;i++){
          const x=(i-(n-1)*.5)*2.4;
          const distance=abs(i+.5-breakPoint);
          const rise=max(1,floors-(distance<.64?1:0));
          const arch=red&&random()<.86;
          for(let j=0;j<rise;j++){
            const y=j*floorH,door=j===0&&i===1;
            const sill=door?.09:.65;
            const deep=distance>.63;
            for(const side of [-1,1]){
              box(x+.9*side,y+1.41,0,.6,floorH,.4,wall,wallMat);
              if(!distantLot)box(x+.58*side,y+1.22,-.04,.078,2.11,.17,steel);
            }
            if(!door)box(x,y+sill*.5,0,1.2,sill,.4,wall,wallMat);
            box(x,y+2.53,0,1.2,.58,.4,wall,wallMat);
            if(deep||j===0)box(x,y+1.15,-.59,1.54,2.39,.055,pick([0x231f1c,0x312d27,0x252321]));
            box(x,y+.075,.23,2.4,.15,.16,trim);
            if(!distantLot)box(x,y+.154,.26,2.4,.044,.21,0x83725e);
            if(arch&&!distantLot){
              for(let b=-4;b<=4;b++){
                const u=b/4,slope=-u*.43;
                const center=[x+u*.67,y+2.1+.245*(1-u*u),.207];
                prism(center,[.078,.078*slope,0],[-slope*.095,.109,0],[0,0,.092],b===0?trim:0xbb9075,brick);
              }
            }else box(x,y+2.27,.23,1.54,.155,.19,trim);
            if(!door)box(x,y+sill,.21,1.4,.125,.26,trim);
            if(!distantLot&&(red||random()<.63)){
              const wh=2.23-sill;
              box(x,y+sill+wh*.5,-.076,.048,wh,.064,0x594a39);
              box(x,y+1.78,-.094,1.17,.058,.079,0x746a59);
              if(red)box(x,y+1.19,-.094,1.16,.045,.083,0x594d3d);
              if(random()<.53)beam([x-.66,y+sill+.08,.22],[x+.55,y+1.61,.22],.103,.083,0x77563d);
              if(random()<.29)beam([x-.68,y+1.74,.24],[x+.72,y+.99,.24],.136,.071,0x5f4937);
            }
            if(detail&&i===0){
              box(x-1.02,y+1.44,.23,.35,2.6,.22,wall,wallMat);
              box(x-1.02,y+2.64,.26,.48,.13,.34,trim);
            }
            if(j===0&&door&&!distantLot&&random()<.56){
              for(let k=0;k<8;k++)box(x,y+2.16-k*.115,.03,1.13,.108,.043,0x625c4d);
              box(x,y+.08,.35,1.47,.17,.64,trim);
            }
          }
          const top=rise*floorH,ragged=detail||distance<1.25||random()<.43;
          if(!ragged)box(x,top,0,2.45,.22,.57,trim);
          else {
            // The collapsing header follows a sloped fracture, leaving the
            // stepped running bond exposed at the broken edges.
            const lift=r(.71,1.66),lean=i+.5>breakPoint?1:-1;
            for(let j=0;j<8;j++){
              const t=(j+.5)/8,course=max(0,floor((.07+lift*(lean>0?t:1-t)+r(-.17,.18))/.137));
              const px=x-1.05+j*.3,h=course*.137;
              if(h>.02)box(px,top+h*.5,0,.299,h,.398,red?wall:0xa87a61,brick);
              if(course>0&&!distantLot)box(px,top+h+.032,0,.315,.065,.42,0xac8265,brick);
            }
            if(!distantLot){
              const end=[x+lean*r(.3,1.3),top+lift+r(.2,.88),-.22];
              beam([x,top-.18,-.1],end,.035,.045,black);
              beam([end[0],end[1],end[2]],[end[0]+lean*.32,end[1]+.12,end[2]+.11],.031,.037,black);
            }
          }
        }
        if(!distantLot&&detail) {
          const edge=n*1.2-.13;
          column(edge,0,.24,.079,2.64,steel,7);
          for(const y of [.3,1.71,2.43])column(edge,y,.24,.098,.09,0x81715d,7);
          beam([edge,2.64,.24],[edge-.48,3.32,.64],.15,.15,steel);
          beam([-edge,2.82,.35],[-edge+2.1,2.39,.76],.041,.041,0x2a261e);
          beam([-edge+2.1,2.39,.76],[edge-.1,2.89,.31],.039,.041,0x2a261e);
        }
      };
      local(0,0,depth*.5,0,()=>facade(cols,true));
      for(const side of [-1,1]) local(side*width*.5,0,0,-side*PI*.5,()=>facade(2,false));
      box(0,1.55,-depth*.5,width,3.1,.36,wall,wallMat);
      box(0,.09,0,width,.18,depth,0x54483a);
      if(!distantLot){
        // An incomplete roof has buckled into the exposed rooms.
        const h=2.65+(floors-2)*2.8,sign=pick([-1,1]);
        for(let j=0;j<cols*2;j++){
          const xx=(j+.5)*1.2-width*.5;
          const yy=h+r(-.2,.1), fall=xx*sign<0?r(.4,1.96):0;
          beam([xx,yy,-depth*.5],[xx,yy-fall,depth*.5],.14,.18,0x47352a);
          if(random()<.53){
            const end=r(-.78,2.16);
            for(let k=-2;k<=2;k++)beam([xx+k*.23,yy+.084,-depth*.5],[xx+k*.23,yy+.084-fall*(end+2.55)/depth,end+r(-.51,.28)],.064,.213,pick([0x675844,0x695847,0x534939,0x725746]));
          }
        }
        for(let i=0;i<cols*9;i++) {
          const xx=r(-width*.48,width*.48),zz=r(-2.24,2.24);
          const size=r(.25,.96);
          shard(xx,.165,zz,size,r(.11,.53),size*.85,pick([0x826753,0x665042,0x86745d,0x69594c]));
          if(i%3===0)beam([xx,.33,zz],[xx+1.37,.6,zz+.85],.13,.22,pick(wood));
        }
      }
      for(let j=0;j<cols;j++){
        const xx=(j-(cols-1)*.5)*2.4;
        for(let k=0;k<(distantLot?5:24);k++){
          const w=r(.14,.87),dz=r(-.21,1.85),sx=xx+r(-1.3,1.3);
          shard(sx,-.02,depth*.5+dz,w,w*(.96-dz*.39),w,pick(stone));
          if(k%4===2&&!distantLot){
            const dx=r(-.41,.5);
            beam([sx,.1,depth*.5+dz],[sx+dx,.41,depth*.5+dz+.31],.18,.24,0x985c47,brick);
          }
        }
        if(!distantLot)beam([xx-r(.6,1.13),.11,depth*.5+1.37],[xx+.54,r(.65,1.68),depth*.5+.24],.14,.19,pick(wood));
      }
    });
  }
  function truck(x,z,angle,wreck=false) {
    local(x,0,z,angle,()=>{
      const coat=wreck?0x574838:0x73704a,tarp=0x786e50;
      box(0,.69,0,4.99,.26,1.7,0x494436);
      box(-.96,.95,0,3.17,.47,1.87,coat);
      if(!wreck){
        box(-.96,1.65,0,3.12,1.21,1.84,tarp);
        box(-.96,2.28,0,3.12,.22,1.54,0x91855e);
        box(-2.538,1.63,0,.04,1.05,1.45,0x302e25);
      } else {
        for(let n=0;n<4;n++){
          const x=-2.39+n*.71;
          const z=.89-n*.22;
          beam([x,1.16,-.92],[x+.11,1.82,z-.48],.049,.058,0x45382f);
          beam([x+.11,1.82,z-.48],[x+.42,1.59,z+.31],.049,.058,0x553b2c);
        }
        for(let j=0;j<6;j++)beam([-2.27+j*.19,1.19,-.72],[-1.3+j*.23,1.24,.68],.12,.12,0x36312b);
        box(-1.11,1.26,.68,2.34,.17,.067,0x674433);
        beam([-2.49,1.7,.86],[-.34,1.08,.96],.15,.11,0x584331);
      }
      box(1.17,1.21,0,1.17,.84,1.84,coat);
      if(!wreck)box(1.16,1.86,0,1.12,.62,1.72,0x3b4140);
      else {
        box(1.16,1.57,0,.38,.24,1.42,0x262421);
        box(1.69,1.84,0,.08,.64,.063,0x39342e);
      }
      box(1.16,2.21,0,1.29,.13,1.9,coat);
      if(wreck)beam([1.65,1.52,0],[2.46,1.94,0],.09,1.42,0x513d32);
      box(2.11,1.16,0,.89,.74,1.45,wreck?0x292622:0x777445);
      box(2.58,1.16,0,.1,.61,1.09,black);
      for(let j=-4;j<=4;j++) box(2.646,1.16,j*.103,.035,.61,.039,coat);
      box(2.6,.73,0,.18,.16,2.01,0x877b61);
      for(const side of [-1,1]) {
        const z=side*.95;
        if(!wreck)for(let j=0;j<5;j++) box(-2.47+j*.75,1.54,z,.036,1.41,.04,0x5b563c);
        box(-.96,1.13,z,3.15,.08,.09,0x505034);
        for(const x of [.62,1.68]) box(x,1.84,z*.9,.082,.75,.087,coat);
        box(1.12,1.28,z,.92,.63,.055,0x797249);
        box(.82,1.46,z*1.05,.15,.044,.05,black);
        box(2.49,1.35,side*.74,.13,.2,.2,0xe6cda0);
        box(2,.96,z,.93,.1,.28,coat);
        for(const x of [-1.92,-.82,1.98]){
          if(wreck&&x<-.91&&side===1)continue;
          column(x,.49,z-.17,.49,.34,0x2d2923,12,.49,true);
          column(x,.49,z-.19,.29,.38,coat,10,.29,true);
          column(x,.49,z-.207,.13,.414,0x5d533c,8,.13,true);
        }
      }
    });
  }
  function sandbags(x,z,a,count,rows=3,curve=.065){
    local(x,0,z,a,()=>{
      for(let j=0;j<rows;j++)for(let k=0;k<count-(j%2);k++){
        const xx=(k-(count-1)*.5+j%2*.5)*.745;
        const zz=xx*xx*curve+r(-.056,.052);
        local(xx,j*.232+.085,zz,xx*curve*1.85+r(-.14,.14),()=>{
          // Indexed rings share normals. A pinched centre seam and rounded,
          // flattening shoulders keep the sacks legible at shallow angles.
          const tint=color(pick([0xb9a077,0xc7ae83,0xaea17e,0xa38d68,0xbda27d]));
          if(!batch.has(paint))batch.set(paint,{p:[],c:[],uv:[],i:[]});
          const b=batch.get(paint),start=b.p.length/3,N=12;
          const w=r(.408,.443),d=r(.257,.308),lean=r(-.029,.03),bias=random()*6;
          const profile=[[-.141,.61,.21],[-.094,.923,.56],[-.034,.997,.76],[-.014,1.018,.97],
            [-.001,.964,.43],[.024,.978,.86],[.089,.876,1],[.143,.48,1.04],[.15,.005,1.07]];
          for(let row=0;row<profile.length;row++){
            const [y,f,shade]=profile[row];
            for(let i=0;i<N;i++){
              const a=i*2*PI/N,px=cos(a),pz=sin(a);
              const fold=sin(a*4+bias)*sin(a*5-bias);
              const X=Math.sign(px)*Math.pow(abs(px),.69)*f*w*(1+.041*fold);
              const Z=Math.sign(pz)*Math.pow(abs(pz),.73)*f*d*(1+.085*fold);
              const sag=.019*cos(2*a+bias)*f+.017*fold;
              b.p.push(origin[0]+X*c-Z*s,origin[1]+y+lean*px*f+sag,origin[2]+X*s+Z*c);
              const tone=shade*r(.93,1.05);
              b.c.push(tint.r*tone,tint.g*tone,tint.b*tone);
              b.uv.push(bias+X*.87,bias+Z*.94+y*.65);
              if(row>0){
                const a=start+(row-1)*N+i,b0=start+(row-1)*N+(i+1)%N;
                b.i.push(a,a+N,b0+N,a,b0+N,b0);
              }
            }
          }
        });
      }
    });
  }
  function defences(x,z,a,n=6){
    local(x,0,z,a,()=>{
      const span=n*.72;
      for(let j=0;j<3;j++)box(0,.085+j*.16,.37,span,.145,.13,pick(wood));
      for(let k=0;k<=3;k++)box((k/3-.5)*span,.27,.44,.105,.66,.13,0x5a402b);
      sandbags(0,0,0,n,3,.076);
      for(let j=0;j<19;j++){
        const px=r(-span*.5,span*.5),v=r(.16,.61),pz=r(-.52,.21)+px*px*.072;
        shard(px,-.02,pz,v,v*r(.29,.6),v,pick([0x73634e,0x736450,0x625543,0x554632]));
        if(j%4===0)tuft(px,0,pz-.18,r(.51,1.05));
      }
    });
  }
  function divider(x,z,a) {
    local(x,0,z,a,()=>{
      const tint=pick([0xa7a092,0x878377,0x8d8675]);
      box(0,.12,0,1.62,.24,.61,tint);
      box(0,.5,0,1.62,.65,.29,tint);
      for(const s of [-1,1]) {
        const yy=s*.147;
        beam([-s*.81,.25,yy],[s*.81,.25,yy],.14,.14,0x726e65);
        for(const dx of [-.45,.45])
          beam([dx-.11,.32,yy*1.05],[dx+.11,.806,yy*1.05],.147,.023,0x9a6846);
        box(s*.55,.84,0,.12,.042,.18,0x514435);
      }
    });
  }
  function wire(x,z,len,angle=0){
    local(x,0,z,angle,()=>{
      for(let xx=0;xx<len+.4;xx+=2.4) {
        beam([xx-.4,0,0],[xx+.43,1.29,0],.103,.12,pick(wood));
        beam([xx+.4,0,.05],[xx-.4,1.29,.05],.096,.12,pick(wood));
      }
      box(len*.5,.6,0,len,.046,.055,0x504635);
      const point=(i,off)=>[i*.046,.7+(.41+off)*cos(i*.65),.32*sin(i*.65)+off];
      for(let i=0;i<len/.046;i++){
        face(point(i,-.014),point(i,.014),point(i+1,.014),point(i+1,-.014),0x423e36,1,grass);
        if(i%5===0) {
          const [x,y,z]=point(i,0);
          face([x-.054,y-.04,z],[x+.065,y+.07,z],[x-.016,y+.012,z+.067],null,0x41372c,1,grass);
        }
      }
    });
  }
  function barrel(x,z,tint) {
    column(x,0,z,.32,.93,tint,10);
    for(const y of [.06,.32,.64,.9]) column(x,y,z,.337,.038,0x51473b,10);
    column(x+.13,.93,z,.047,.037,0x403c31,7);
  }
  function hedgehog(x,z,a) {
    local(x,0,z,a,()=>{
      beam([-.69,0,0],[.69,1.37,0],.129,.193,0x634532);
      beam([.69,0,0],[-.69,1.37,0],.129,.193,0x594132);
      for(const sign of [-1,1]){
        box(0,.69,sign*.097,.29,.29,.043,0x966143);
      }
      box(0,.69,0,.18,.18,1.57,0x645246);
    });
  }
  function fence(x,z,a) {
    local(x,0,z,a,()=>{
      for(let j=0;j<2;j++) box(0,.45+j*.99,0,4.8,.14,.15,0x533c29);
      for(const xx of [-2.15,0,2.15]) box(xx,.9,.04,.18,1.8,.15,0x816143);
      for(let j=0;j<5;j++){
        const h=r(1.46,2.1),tint=pick([0x88725b,0x948573,0x6b6b64,0x956047,0x8b918c]);
        const xx=-1.92+j*.96;
        box(xx,h*.5,.12,.935,h,.056,tint);
        for(let k=-2;k<=2;k++) box(xx+k*.18,h*.5,.16,.058,h,.036,tint);
        for(let k=0;k<6;k++) {
          const t=r(.06,.73);
          box(xx+r(-.42,.42),h-t*.5,.19,r(.024,.062),t,.01,0x835139);
        }
      }
    });
  }
  function poles(x,z,count,step){
    for(let k=0;k<count;k++){
      const xx=x+k*step;
      column(xx,0,z,.126,5.37,0x765943,7,.082);
      for(const y of [4.55,5.03]) box(xx,y,z,1.49,.096,.13,0x644930);
      for(const j of [-1,0,1]){
        const x0=xx+j*.56,y=5.22-abs(j)*.48;
        box(x0,y-.1,z,.07,.23,.07,0x493c32);
        box(x0,y,z,.108,.099,.129,0x988673);
        if(k===count-1) continue;
        const h=.53+.19*(j+1);
        const pt=t=>[x0+step*t,y-4*t*(1-t)*h,z+.13*sin(PI*t)];
        for(let i=0;i<9;i++) beam(pt(i/9),pt((i+1)/9),.023,.023,0x332f29);
      }
    }
  }
  function crater(x,z,size){
    const N=29,outline=Array.from({length:N},(_,i)=>{
      const a=i*PI*2/N,k=size*r(.81,1.18);
      return [k*cos(a),k*.79*sin(a),r(.66,1.24)];
    });
    const pt=(j,f,y)=>[x+outline[j%N][0]*f,y*outline[j%N][2],z+outline[j%N][1]*f];
    for(let i=0;i<N;i++){
      const h=size*.12;
      face(pt(i,.39,.014),[x,.011,z],pt(i+1,.39,.014),null,0x413831,r(.73,1.12));
      face(pt(i,.39,.014),pt(i+1,.39,.014),pt(i+1,.78,h*.73),pt(i,.78,h*.73),0x514034,r(.7,1.05));
      face(pt(i,.78,h*.73),pt(i+1,.78,h*.73),pt(i+1,.91,h),pt(i,.91,h),0x69513c,r(.69,1.09));
      face(pt(i,.91,h),pt(i+1,.91,h),pt(i+1,1.15,.004),pt(i,1.15,.004),0x84725e,r(.61,1.18));
      for(let k=0;k<3;k++){
        const [sx,sy,sz]=pt(i,r(.72,1.24),h*r(.07,.62)),w=size*r(.036,.23);
        shard(sx,.01,sz,w,sy+w*.47,w*.8,pick([0x584537,0x5d5141,0x655743,0x473b32]),5);
      }
    }
  }
  // The shallow relief is deliberately below boot height in the traversable
  // lane and rises into deeper, irregular shoulders at the water's edge.
  function raisedRoad(lo,hi) {
    const grid=dirt.userData.heights;
    const point=(x,z)=>{
      const U=(x-lo)/24,V=(z+8.8)/17.6;
      const u=U*128,v=V*96,i=floor(u),j=floor(v),fx=u-i,fy=v-j;
      const sample=(a,b)=>grid[(b%96)*128+(a%128)];
      const a=sample(i,j)*(1-fx)+sample(i+1,j)*fx,b=sample(i,j+1)*(1-fx)+sample(i+1,j+1)*fx;
      const blend=min(1,(x-lo)*2,(hi-x)*2,abs(x-6.6)*.47);
      const shoulder=max(0,abs(z)-4.84);
      const detail=sin(x*4.33+.3*sin(z*8.71))*sin(z*6.84+x*3.66);
      const terracing=shoulder*min(1,abs(x-5.45)*.21)*(.046+.019*sin(x*.89+z*1.22)+.026*cos(x*1.5+z*.47));
      const y0=(a*(1-fy)+b*fy+detail*.014)*min(1,blend)+terracing;
      const y=abs(x-ford(z))<2.32?min(.007,y0):y0;
      return [x,y,z,U,1-V];
    };
    const ford=z=>6.83-.19*z+.26*sin(1.82*z);
    for(let start=lo;start<hi;start+=22){
      const end=min(start+22,hi),step=start>118||end< -8?.7:.208;
      const rows=Math.ceil(17.6/step),cols=Math.ceil((end-start)/step);
      const p=[],uv=[],idx=[],col=[];
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++) {
        const x=start+(end-start)*i/cols,z=-8.8+17.6*j/rows;
        const [px,y,pz,u,v]=point(x,z);
        p.push(px,y,pz);uv.push(u,v);
        const verge=min(1,max(0,(abs(z)-4.9)*.39));
        const cast=(.93+.07*sin(x*.65+sin(z*1.2)))*(1+min(0,y)*2);
        col.push(cast*(.95-.14*verge),cast*(.896-.073*verge),cast*(.824-.22*verge));
        if(i&&j) {
          const k=j*(cols+1)+i;
          idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(idx);geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,dirt);
      mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;base.add(mesh);
    }
  }
  // Beyond the second fort the avenue crosses a canal on a riveted deck.
  // Its top plane shares the road's collision height, including at the joints.
  const canal0=49,canal1=56;
  for(const [lo,hi] of [[-52,canal0],[canal1,176]]) raisedRoad(lo,hi);
  for(const [lo,hi] of [[-52,0],[37,canal0],[canal1,176]])plane(lo,hi,8.8,17,-.04,dirt,0xaaa37b,(hi-lo)/20,.45);
  plane(-57,0,17,55,-.04,dirt,0x999368,3,2.55);
  plane(37,184,17,55,-.04,dirt,0x999368,7,2.55);
  plane(0,37,32.5,55,-.04,dirt,0xa09873,2,1.5);
  plane(-.2,37.2,8.8,32.5,-.84,water,0x8dabbc,3.2,2);
  function shore(x,z,length,angle){
    local(x,0,z,angle,()=>{
      const steps=Math.ceil(length/.45),step=length/steps;
      const pt=(i,t)=>{
        const dx=i*step,h=.43+.17*sin(i*.719)+.18*sin(i*.25)+.1*cos(i*5.7);
        const slope=.055+h*.48-t*(1.17+h*.44)+sin(t*PI)*(.11*cos(i*.8)+.07*sin(t*13.7+i*.29));
        return [dx,slope,-.91+t*(2.93+h*1.54)+.14*cos(i*2.94)+.15*sin(i*.46)];
      };
      // The bank is one eroded ribbon, with damp silt at the toe, earth
      // higher up and lighter, dry roots at the crest. Share normals across
      // the contours so that each exposed pebble reads against soft earth.
      if(!batch.has(mat))batch.set(mat,{p:[],c:[],uv:[],i:[]});
      const g=batch.get(mat),first=g.p.length/3,stride=8;
      const tones=[0x807c47,0x7d7640,0x756636,0x82704b,0x735f45,0x644e36,0x493d2d,0x463932];
      for(let i=0;i<=steps;i++)for(let k=0;k<stride;k++){
        const [u,v,w]=pt(i,k/(stride-1));
        g.p.push(origin[0]+u*c-w*s,origin[1]+v,origin[2]+u*s+w*c);
        g.uv.push(u*.82,w*.64);
        const tone=color(tones[k]),light=r(.73,1.1)+.14*sin(i*.43+k);
        g.c.push(tone.r*light,tone.g*light,tone.b*light);
        if(i&&k){
          const n=first+i*stride+k;
          g.i.push(n-stride-1,n-stride,n,n-stride-1,n,n-1);
        }
      }
      const silt=[0x554838,0x695539,0x463c33,0x514834,0x5c503f,0x796445];
      for(let i=0;i<steps;i++){
        if(random()<.7){
          const [px,y,pz]=pt(i,r(.49,.78)),w=r(.17,.84);
          shard(px,y-.12,pz,w,w*r(.24,.54),w*r(.66,1.27),pick(silt),7);
        }
        const ridge=sin(i*.23)+cos(i*.42);
        if(ridge>-.6)for(let j=0;j<(ridge>.9?3:1);j++){
          const [px,y,pz]=pt(i+r(-.4,.4),r(.035,.36));
          tuft(px,y-.033,pz,r(.62,1.38));
        }
        for(let j=0;j<3;j++){
          const [px,y,pz]=pt(i+r(-.4,.4),r(.29,.83)),w=r(.061,.32);
          shard(px,y-.036,pz,w,.43*w,w*.77,pick(silt),5);
        }
      }
    });
  }
  const shoreSeed=seed;
  for(const coords of [[0,8.8,37,0],[37,8.8,23.7,PI/2],[37,32.5,37,PI],[0,32.5,23.7,-PI/2],
    [49,-8.8,64,PI],[126,-8.8,70,PI],[-15,-23,142,0]])shore(...coords);
  seed=shoreSeed;
  flush();
  plane(canal0,canal1,-8.8,17,-.84,water,0xb6c2c1,.78,3);
  for(const x of [canal0-.16,canal1+.16])box(x,-.59,4,.33,1.18,26,0x797468);
  box(52.5,-.172,0,7.1,.28,12,0x494337);
  for(let k=0;k<17;k++){
    const x=49+(k+.5)*7/17;
    box(x,-.078,0,.4,.156,11.93,[0x8c7962,0x84765e,0x7e705d,0x72634e][k%4]);
    for(const z of [-5.12,-2.9,2.9,5.12]){
      box(x,.009,z,.409,.021,.22,0x5d5850);
      box(x,.025,z,.062,.015,.062,0xb09b73);
    }
  }
  for(const z of [-5.99,5.99]){
    box(52.5,-.28,z,7.7,.48,.26,0x574636);
    box(52.5,.09,z,7.7,.18,.35,0x928473);
    for(let i=0;i<=8;i++){
      const x=48.8+i*.925;
      box(x,.42,z,.107,.88,.109,0x4a3b32);
      if(i<8)beam([x,.14,z],[x+.925,.82,z],.082,.065,0x765645);
    }
    box(52.5,.86,z,7.64,.101,.162,0xad7e58);
    for(const x of [48.58,56.42]){
      box(x,.55,z,.6,1.15,.61,0x8a8075);
      box(x,1.18,z,.68,.13,.68,0xb2aa9b);
    }
  }
  plane(-55,180,-24,-8.8,-.84,water,0xb6c2c1,19,2);
  // Dark damp soil beneath the overhanging grass at the bank lip.
  for(const [a,b] of [[-55,49],[56,180]])box((a+b)/2,-.51,-8.7,b-a,.982,.19,0x4e4436);
  box(18.5,-.51,8.77,37,.98,.19,0x4e4436);
  flush();
  for(let sector=-1;sector<=5;sector++) {
    const start=sector*22;
    for(let j=0;j<428;j++){
      const x=start+22*random(),z=r(-8.7,8.8);
      if(x>canal0&&x<canal1)continue;
      const w=abs(z)<4.6?r(.036,.21):r(.075,.51);
      shard(x,-.007,z,w,w*r(.13,.37),w*r(.39,1.18),pick(stone),4);
      if(j<147){
        const side=pick([-1,1]),zz=side*r(4.82,8.66);
        tuft(x,.001,zz,r(.47,1.42));
      }
    }
    // Debris accumulates in eddies and around shell impacts, leaving
    // stretches of open mud between piles rather than an even scatter.
    for(let j=0;j<31;j++){
      const x=start+22*random(),z=r(-5.95,5.95);
      if(x>canal0-1&&x<canal1+1)continue;
      for(let k=0;k<13;k++){
        const theta=random()*PI*2,distance=r(.05,.84);
        const sx=x+cos(theta)*distance,sz=z+sin(theta)*distance*.58,w=r(.033,.29)*(1-.77*distance);
        shard(sx,-.004,sz,w,w*r(.18,.42),w*.69,pick(stone),4);
        if(k===0&&abs(z)>2.8)beam([sx,.025,sz],[sx+.46,.067,sz+.31],.054,.11,pick(wood));
      }
    }
    if(sector!==2)crater(start+5.36,r(-4.72,-3.46),r(.64,1.13));
    crater(start+16.5,r(2.72,4.97),r(.79,1.35));
    if(sector!==2){
      wire(start+1.83,-6.8,4.92,.042);
      wire(start+10.72,6.87,4.94,-.089);
      defences(start+8.98,-5.66,-.23,6);
      barrel(start+7.67,6.73,0x87634a);barrel(start+8.31,6.68,0x676743);
      defences(start+10.9,5.86,.32,6);
      divider(start+5.23,5.54,-.21);
      if(sector%2===0)divider(start+14.24,-5.55,.23);
    }
    sandbags(start+.54,6.09,.17,4,2);
    sandbags(start+18.75,-5.47,.29,4,3);
    hedgehog(start+3.71,6.42,.56);hedgehog(start+16.7,-5.94,.48);
    flush();
  }
  bridge(-16.42,-9.1,11.53,-23.4);
  bridge(27.5,-23.4,46,-7.7,true);
  bridge(76,-7.7,97,-23.4,true);
  fire(-1.23,1.78,-14.84,2.49);
  fire(40,1.98,-18.7,1.22);fire(87,1.98,-16.5,1.79);
  flush();
  for(const [x,z,h] of [[14.47,-7.57,4.93],[32,-7.25,4.74],[61.4,-7.38,4.42],[86.4,-7.46,4.89],[107,-7.2,4.61]]) tower(x,z,h,.18);
  poles(5.92,-8.44,8,15.4);
  flush();
  for(const [x,z,cols,n,red] of [[-9.7,-9.51,3,2,true],[19.28,-9.94,3,2,false],[27.2,-10.15,3,3,true],[44.8,-9.96,3,2,false],[67,-9.92,3,3,true],[80,-9.9,3,2,false],[97,-9.9,3,3,true],[119,-9.9,4,2,false]]){
    if(![-9.7,19.28,67,97].includes(x))ruin(x,z,r(-.09,.09),cols,n,red);
    fire(x-.34,2.95,z+2.75,1.17);
    flush();
  }
  const mills=[];
  for(const [x,z,w,h,angle] of [[-9.8,-10.41,1.18,1.18,-.072],[12.47,-10.99,.611,.842,.023],
    [19.38,-10.55,.767,1.07,-.057],[66.8,-10.67,1.04,1.31,-.076],[97.1,-10.55,1.07,.94,.03],
    [6.61,-35,1.26,1.79,-.18],[31,-34,1.5,1.38,.17],[52.7,-36.1,1.96,1.32,-.13]]){
    const mesh=casting('Mill');
    mesh.position.set(x,-.064,z);mesh.rotation.y=angle;
    if(x===12.47||x===31||x===97.1)mesh.rotation.y+=PI;
    mesh.scale.set(w,h,1.03);
    base.add(mesh);mills.push(mesh);
  }
  fire(-8.32,4.38,-7.88,1.08);fire(11.85,3.16,-8.52,.91);
  for(const x of [17.66,27.2,45,69,97])fence(x,-6.6,.042);
  for(const x of [22.8,38.2,58.8,73.4,91,111.8]) truck(x,-7.06,r(-.19,.19));
  // A stripped-out carrier, left on its axle beside the first crossing.
  truck(-2.81,-7.42,.205,true);
  truck(22.5,7.1,PI+.17,true);
  fire(-3.72,1.09,-7.42,.77);fire(22.45,1.14,7.1,.88);
  fire(22.7,1.33,-6.73,1.1);fire(73.7,1.33,-6.74,1.58);
  flush(front);
  // The first boulevard opens into an industrial basin to the right.
  // Keep the reverse bank and its arch truss in the same coordinates in every view.
  bridge(17.54,9.83,31.5,33.2,true);
  tower(29.7,7.36,5.13,-.48);
  flush(front);
  for(const x of [-13,-5.65,39.6,45,61.8,73,93.5,110.8,124]){
    ruin(x,10.56,PI+r(-.14,.14),pick([3,4]),pick([2,2,3]),random()>.4);
    flush(front,3.15);
  }
  for(const x of [31.6,47,82,101.8]) truck(x,7.53,PI+.19);
  poles(30,7.74,7,15.7);
  flush(front);
  // Rear service streets back the gaps between the ruined buildings.
  for(let i=0;i<22;i++) {
    const x=i*7.6-20,z=x>-5&&x<46?r(51,55):r(21,26),h=x>0&&x<48?r(2.6,4.68):r(3,11),w=r(6,11);
    const wall=pick([0x938a79,0x827462,0x877766,0x897a6d]);
    box(x,h*.5,z,w,h,8,wall,distant);
    box(x,h,z,w+.34,.26,8.35,0x796c5a,distant);
    box(x+.84,h+.49,z,1.5,1.09,2.1,wall,distant);
    for(let y=.62;y<h-1.3;y+=2.3) for(let j=0;j<4;j++){
      const xx=x+(j-1.5)*w*.23;
      face([xx+.44,y,z-4.03],[xx-.44,y,z-4.03],[xx-.44,y+1.44,z-4.03],[xx+.44,y+1.44,z-4.03],0x463e35,1,distant);
    }
    if(i%3===1) column(x-1,0,z+2,.9,h+3.7,0x755a45,9,.54);
  }
  // Service blocks are beyond the cutaway section and should disappear
  // entirely in the overhead command view, including all of their windows.
  flush(front,-1);
  for(let i=0;i<26;i++) {
    const x=i*5.5-12,z=r(13,17);
    if((x>46&&x<59)||(x>-1&&x<39))continue;
    scrub(x,z,r(1.23,2.77));
    for(let j=0;j<28;j++){
      const xx=x+r(-2.7,2.7),zz=z+r(-2,2),w=r(.37,1.5);
      shard(xx,-.06,zz,w,r(.12,.61),w*.78,pick(stone));
      if(j%3===0)tuft(xx,-.04,zz,r(.9,1.75));
    }
  }
  flush(lip);
  plane(0,37,8.8,22,-.04,dirt,0x8b8166,2,.73);
  // The nearby bank acts as a dark repoussoir in orthographic view. Keep
  // all of it beyond the playable lane and outside the perspective camera.
  for(let i=-1;i<7;i++) {
    const x=i*19;
    if(i!==2){
      wire(x+7,13.8,6.2,-.06);
      sandbags(x+13.99,13.2,-.15,5,3);
    }
    for(let j=0;j<98;j++){
      const xx=x+r(-4,15),zz=r(9.6,19.2);
      if(xx>48&&xx<57)continue;
      const mound=.46+.29*cos(xx*1.2)+.1*sin(xx*5);
      const size=r(.27,1.81);
      shard(xx,-.11,zz,size,mound*r(.42,1.39),size*1.67,pick([0x514538,0x4d3d30,0x624c3b,0x62584b]));
      tuft(xx,.04,zz,r(.7,1.62));
    }
    for(let j=0;j<5;j++) {
      const xx=x+r(-6.1,-2),zz=r(12.4,16.6);
      if(xx>48&&xx<57)continue;
      const y=r(.19,.93);
      beam([xx-1.51,y+.53,zz],[xx+1.7,y-.4,zz+.73],.163,.52,pick(iron));
      beam([xx-1.51,y+.52,zz],[xx+1.7,y-.41,zz+.73],.42,.123,pick(iron));
    }
    flush(lip);
  }
  flush(farBank);
  plane(-53,184,-38,-23,0,dirt,0xc1bd92,12,1);
  for(const x of [-21,-8,1,18,27,40,52,65,72,80,99,113,126]){
    ruin(x,-28.1,r(-.24,.24),pick([2,3,4]),pick([1,2]),random()>.51);
    flush(farBank);
  }
  flush(skyline);
  // Smokestacks, roof vents and dark repetitive factory fenestration in haze.
  for(let i=0;i<36;i++){
    const x=i*5.75-38,z=r(-47,-39),w=r(5.83,8.1),h=r(3.39,10.67);
    const wall=pick([0x897f72,0x999486,0x746c60,0x9a8772,0x9e9184]);
    const age=seed;
    const scar=i%3===0;
    if(!scar){
      box(x,h*.5-2,z,w,h+4,6.6,wall);
      box(x,h-.18,z,w+.14,.19,6.87,0x625f57);
      for(let k=0;k<5;k++){
        const xx=x-w*.5+k*w*.2;
        box(xx+.12,h+.22,z,.19,.44,6.3,0x746e61);
        beam([xx,h+.46,z],[xx+w*.2,h+.04,z],.12,6.34,0x524f49);
      }
      box(x+r(-1.4,1.4),h+.35,z,r(.76,2.48),.93,2.11,wall);
    }else{
      // Exposed, stepped floor slabs in the shattered mill buildings.
      const floors=4+i%4;
      for(let k=0;k<=floors;k++){
        const y=k*2.07,len=k<floors-1?w:w*.61;
        box(x-w*.5+len*.5,y,z,len,.23,6.44,wall);
        if(k<floors)for(let j=0;j<5;j++){
          if(k>=floors-1&&j>2)continue;
          for(const sign of [-1,1])box(x+(j-2)*w*.25,y+1,z+sign*3.11,.39,2.08,.36,wall);
          if(k===floors-1&&j<3)beam([x+(j-2)*w*.25,y+1.71,z+3.14],[x+(j-2)*w*.25+.51,y+r(2.13,3.1),z+3.15],.13,.11,0x675343);
        }
      }
    }
    if(!scar)for(let y=.49;y<h-.91;y+=1.91) for(let j=0;j<4;j++){
      const xx=x+(j-1.5)*w*.222;
      face([xx-.33,y,z+3.32],[xx+.33,y,z+3.32],[xx+.33,y+1.05,z+3.32],[xx-.33,y+1.05,z+3.32],0x4e4b44);
    }
    seed=age;
    if(i%4===0){
      const ht=r(10,14);
      column(x+1.8,0,z-1,.77,ht,0x826046,10,.51);
      column(x+1.8,ht,z-1,.58,.31,0x443c33,10);
      column(x-1.5,0,z-1,.65,ht*.81,0x866753,8,.43);
    }
  }
  flush();
  for(const x of [-11,-5.5,-.75,4.87,17.65,21,29,36,47.9,52,57.3,65.5,80,93,110]) {
    scrub(x,-7.82,r(.71,1.21));
    for(let j=0;j<6;j++) tuft(x+r(-.97,.97),0,-7.45+r(-.22,.54),1.3);
  }
  flush();
  // Extra city blocks terminate the avenue in the forward and reverse FPS views.
  for(const x of [-32,148]) for(let i=-3;i<4;i++){
    const h=r(6,17);
    box(x,h*.5,i*7,8,h,7.25,pick(stone),distant);
    box(x,h,i*7,8.3,.34,7.51,0x675f52,distant);
    const sign=x<0?1:-1;
    box(x+1.42,h+.62,i*7+1,2.1,1.19,2.29,0x827c72,distant);
    for(let y=.86;y<h-1.4;y+=2.51){
      box(x+4.01*sign,y-.21,i*7,.27,.128,7.32,0x766752,distant);
      for(let j=-2;j<=2;j++)box(x+4.02*sign,y+.56,7*i+j*1.348,.072,1.41,.834,0x363635,distant);
    }
  }
  flush();
  // A flooded ford winds in from the bend. An improvised, low Bailey span
  // carries the bank path. The shallow wheel ruts down the middle are passable.
  const bank=(z,side)=>6.83-.19*z+.26*sin(1.82*z)+side*(1.27+.104*abs(z)+.091*sin(5.2*z));
  for(let j=0;j<88;j++){
    const v=-8.8+j*.2,t=v+.2;
    const p=(z,d)=>[bank(z,d),.014,z];
    face(p(t,-1),p(t,1),p(v,1),p(v,-1),0x999782,1,water,[(j+1)/42,0,(j+1)/42,.49,j/42,.49,j/42,0]);
    for(const d of [-1,1]){
      const x=bank(v,d);
      if(abs(v)>2.33){
        shard(x,.001,v,r(.16,.69),r(.062,.26),r(.19,.44),pick(stone));
        for(let l=0;l<2;l++)tuft(x+d*r(.14,.75),.003,v,r(.34,1.04));
      }else{
        shard(x,.001,v,r(.11,.48),r(.02,.11),r(.09,.3),pick(stone));
      }
      if(j%3===0)shard(x-d*r(.25,.94),.003,v,r(.04,.35),r(.025,.094),r(.06,.32),pick(stone));
    }
  }
  // Bright shallow ripples fork around the stone edges. The wet surface
  // carries the same ripple normal and reflections as the broad channel.
  for(let i=0;i<186;i++){
    const z=r(-8.4,8.4),x=bank(z,-1)+r(.15,1.72),size=r(.09,.57);
    face([x,.023,z-size],[x+.015,.023,z],[x,.023,z+size*.52],[x-.013,.023,z],
      pick([0x847e6b,0xc8bca2,0xa89e84,0x6e7264]),.97);
  }
  local(5.45,0,7.46,-.043,()=>{
    for(let i=0;i<24;i++){
      const x=(i-11.5)*.235;
      box(x,.025,0,.225,.094,r(1.98,2.12),pick(wood));
      for(const side of [-1,1])box(x,.079,side*.72,.048,.021,.051,0x392c26);
    }
    for(const z of [-.94,.94]){
      const node=i=>[-2.74+.685*i,.18+Math.min(1,i/2,(8-i)/2)*.78,z];
      box(0,.138,z,5.54,.135,.132,0x443426);
      for(let j=1;j<=8;j++){
        const end=node(j),start=node(j-1),a=[start[0],.16,z],b=[end[0],.16,z];
        beam(start,end,.139,.145,0x5e5141);
        beam(end,b,.062,.076,0x625447);
        beam(j%2?end:start,j%2?a:b,.075,.085,0x684737);
        box(end[0],end[1],z,.2,.154,.173,0x54463a);
      }
    }
  });
  // Broken end of the revetment and a burning fuel drum by the water.
  local(7.39,.005,-4.95,-.43,()=>{
    for(let i=0;i<6;i++)box(r(-.35,.35),i*.088,0,r(.93,1.61),.105,.39,pick(wood));
    box(-.53,.43,.246,.11,.86,.119,0x4e3423);
  });
  barrel(7.83,-5.24,0x6a3725);
  fire(7.83,.52,-5.24,.68);
  defences(3.19,4.48,1.13,5);
  defences(10.58,-4.39,1.55,4);
  flush();
  // At road level the line of sight under the bridge runs for 40 metres.
  // Stagger groves and old timber pilings along that otherwise empty bank.
  flush(front);
  for(let i=0;i<112;i++){
    const x=r(15,39),z=r(32.6,37.2);
    shard(x,-.15,z,r(1.2,5.8),r(.33,1.4),r(1,4),pick([0x565438,0x756d43,0x776f52,0x555531]));
    if(i%3) scrub(x,z,r(1.12,2.58));
  }
  for(let i=0;i<57;i++){
    const x=r(38,47),z=r(12,31);
    if(i<18){
      const height=r(1.8,3.82);
      column(x,-.12,z,.135,height,0x514331,7,.069);
      for(let k=0;k<5;k++){
        const dx=r(-.9,.9),dz=r(-.81,.81);
        beam([x,height*.51,z],[x+dx,height+.37,z+dz],.099,.093,0x4c4635);
        canopy(x+dx,height-.59,z+dz,r(1.12,2.15));
      }
    }else scrub(x,z,r(1.26,3.07));
  }
  for(let j=0;j<27;j++){
    const x=24+j*1.83, z=r(33.11,38.75),height=r(3.2,7.25);
    column(x,-.18,z,.157,height,0x4a402d,8,.065);
    for(let k=0;k<7;k++){
      const dx=r(-1.7,1.7),dz=r(-1.8,1.8),q=height+r(-2.24,.51);
      beam([x,height*.49,z],[x+dx,q,z+dz],.102,.067,0x443d30);
      canopy(x+dx,q-.23,z+dz,r(1.29,2.67));
    }
  }
  for(let k=0;k<12;k++){
    const x=29+.59*k,h=r(.3,.81);
    column(x,-.91,30.7+.36*sin(k*1.5),.12,h+.91,0x48382b,8,.113);
  }
  flush();
  return {
    fires,
    update(time,camera,cam) {
      flowTime.value=time;
      front.visible=cam.side<.12;
      for(const mesh of mills){
        const distance=mesh.position.distanceTo(camera.position);
        mesh.visible=distance<85;
        millLOD(mesh,distance);
        mesh.castShadow=distance<54;
      }
      lip.visible=cam.arcade>.93;
      for(const {geo,count} of cutaways) geo.setDrawRange(0,cam.tactical>.1?count:Infinity);
      // At an orthographic tilt, every metre of distance projects equally.
      // Compress the distant skyline to preserve a strip of open sky.
      const arcade=cam.arcade;
      farBank.scale.y=1-.31*arcade;
      skyline.scale.y=1-.68*arcade;
      skyline.position.y=-3.35*arcade;
    }
  };
}
