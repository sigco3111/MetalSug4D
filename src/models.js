// Unit workshop. All dimensions are in metres. +X is forward and +Z is starboard.
// A part owns one indexed geometry, including its small fittings and painted marks.
import {casting} from './foundry.js';
export function createModels(T) {
  const { PI, sin, cos, abs, sign, pow } = Math, half = PI / 2, turn = 2 * PI;
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const X = [0,0,-half], Z = [half,0,0], up = V(0,1,0);
  const soot=0x16181a, black=0x0b0d10, iron=0x464846, steel=0x83837a,
        brass=0xe6a745, cream=0xffebb6, red=0xca3021, olive=0x576339;
  const templates = new Map(), shapes = new Map(), paints = new Map();
  let seed = 871;
  function random() { seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const texels = new Uint8Array(128*128*4);
  for (let i=0;i<texels.length;i+=4) {
    const x=i/4%128,y=Math.floor(i/512);
    const marbling=sin(x*.098+cos(y*.147)*1.75)+.55*cos(y*.196+sin(x*.245)*1.3);
    let c = Math.max(105,Math.min(255,216+marbling*17+(random()-.45)*72));
    if (random()<.012) c=90;
    texels.set([c,c,c,255],i);
  }
  const scuff = new T.DataTexture(texels,128,128);
  scuff.wrapS = scuff.wrapT = T.RepeatWrapping;
  scuff.generateMipmaps = true;
  scuff.magFilter = T.LinearFilter; scuff.minFilter = T.LinearMipmapLinearFilter;
  scuff.needsUpdate = true;
  function finish(metalness) {
    if (!paints.has(metalness)) {
      const settings = {vertexColors:true};
      const m = metalness<0 ? new T.MeshBasicMaterial({...settings, toneMapped:false}) :
        new T.MeshStandardMaterial({...settings, map:scuff, roughness:.89-metalness*.69, metalness,
          ...(metalness>=.25?{bumpMap:scuff,bumpScale:.0026,roughnessMap:scuff}:{})});
      paints.set(metalness,m);
    }
    return paints.get(metalness);
  }
  function primitive(key,build) {
    if (!shapes.has(key)) shapes.set(key,build());
    return shapes.get(key);
  }
  const sphere = n => primitive('s'+n,()=>new T.SphereGeometry(1,n,Math.max(4,Math.round(n*.55))));
  const tube = (n,k) => primitive('t'+n+'/'+k,()=>new T.CylinderGeometry(k,1,1,n));
  const cube = primitive('b',()=>new T.BoxGeometry(1,1,1));
  const roundCube = primitive('r',()=>new T.BoxGeometry(1,1,1,3,3,3));
  const q = new T.Quaternion(), euler = new T.Euler(), p=V(), nrm=V(), col=new T.Color();
  const spow = (x,k) => sign(x)*pow(abs(x)<1e-7?0:abs(x),k);

  class Batch {
    constructor(node,metal) {
      this.node=node; this.metal=metal;
      this.v=[]; this.c=[]; this.n=[]; this.uv=[]; this.i=[];
    }
    put(g,h,x,y,z,w,d,l,rot,bevel=0,ex=1) {
      const offset = this.v.length/3, attrs=g.attributes, idx=g.index.array;
      if (rot?.isQuaternion) q.copy(rot);
      else if (rot) q.setFromEuler(euler.set(rot[0],rot[1],rot[2]));
      else q.identity();
      col.setHex(h);
      const tone = this.metal < 0 ? 1 : .98+random()*.075;
      for(let k=0;k<attrs.position.count;k++) {
        p.fromBufferAttribute(attrs.position,k);
        nrm.fromBufferAttribute(attrs.normal,k);
        if (bevel>0) {
          // Single hard-chamfer ring with smooth, weighted normals.
          const a=abs(p.x)>.4?sign(p.x):0,b=abs(p.y)>.4?sign(p.y):0,c=abs(p.z)>.4?sign(p.z):0;
          const reach=bevel/Math.sqrt(a*a+b*b+c*c);
          p.set(sign(p.x)*(w*.5-bevel)+a*reach,sign(p.y)*(d*.5-bevel)+b*reach,sign(p.z)*(l*.5-bevel)+c*reach);
          nrm.set(a,b,c).normalize();
        } else {
          if(ex!==1) {
            nrm.set(spow(p.x,2-ex),spow(p.y,2-ex),spow(p.z,2-ex));
            p.set(spow(p.x,ex),spow(p.y,ex),spow(p.z,ex));
          }
          p.set(p.x*w,p.y*d,p.z*l);
          nrm.set(nrm.x/w,nrm.y/d,nrm.z/l).normalize();
        }
        nrm.applyQuaternion(q);
        p.applyQuaternion(q);
        const ao = this.metal<0 ? 1 : tone*(.96+.16*nrm.y+.05*nrm.z);
        this.v.push(p.x+x,p.y+y,p.z+z);
        this.uv.push((p.x+x)*2.1+(p.z+z)*.88,(p.y+y)*1.7+(p.z+z)*1.15);
        this.n.push(nrm.x,nrm.y,nrm.z);
        this.c.push(col.r*ao,col.g*ao,col.b*ao);
      }
      for(let k=0;k<idx.length;k++) this.i.push(offset+idx[k]);
      return this;
    }
    box(h,x,y,z,w,d,l,r=0,rot) {
      return this.put(r?roundCube:cube,h,x,y,z,w,d,l,rot,Math.min(r,.48*Math.min(w,d,l)));
    }
    egg(h,x,y,z,a,b,c,n=9,ex=1,rot) {
      return this.put(sphere(n),h,x,y,z,a,b,c,rot,0,ex);
    }
    cyl(h,x,y,z,r,len,rot,n=10,k=1) {
      return this.put(tube(n,k),h,x,y,z,r,len,r,rot);
    }
    link(h,start,end,r,k=1,n=8) {
      const a=V(...start), b=V(...end), vec=b.clone().sub(a),len=vec.length();
      const mid=a.lerp(b,.5);
      return this.cyl(h,mid.x,mid.y,mid.z,r,len,new T.Quaternion().setFromUnitVectors(up,vec.normalize()),n,k);
    }
    hoop(h,x,y,z,r,wire,rot,n=14) {
      const circle = primitive('o'+n+'/'+wire/r,()=>new T.TorusGeometry(1,wire/r,5,n));
      return this.put(circle,h,x,y,z,r,r,r,rot);
    }
    bake(viewModel) {
      if(!this.i.length) return;
      const g=new T.BufferGeometry();
      for(const [k,attr,size] of [['position',this.v,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2]])
        g.setAttribute(k,new T.Float32BufferAttribute(attr,size));
      g.setIndex(this.i); g.computeBoundingSphere();
      const mesh = this.instances ? new T.InstancedMesh(g,finish(this.metal),this.instances.count)
                                  : new T.Mesh(g,finish(this.metal));
      if(this.instances) mesh.name=this.instances.name;
      mesh.castShadow = this.metal >= 0 && !viewModel;
      mesh.receiveShadow = !viewModel;
      this.node.add(mesh);
    }
  }
  let batches;
  function joint(parent,name,x=0,y=0,z=0) {
    const obj = new T.Group(); obj.name=name; obj.position.set(x,y,z); parent.add(obj);
    return obj;
  }
  function batch(node,metal=.02) {
    const b=new Batch(node,metal);
    batches.push(b); return b;
  }
  function human(root,kind) {
    const hero=kind==='hero', ally=kind==='ally', captive=kind==='pow', gren=kind==='grenadier';
    const civilian=hero||ally||captive;
    const skin=hero?0xdba07b:ally?0xbf8967:captive?0xcf936f:0xc88e69;
    const shadow=hero?0x98513c:0x854a37, hair=hero?0xb57a29:captive?0x53351f:0x4f2c1e;
    const jacket=hero?0xaf3328:ally?0x366282:captive?0x927653:0x485b36;
    const edge=hero?0xd65336:ally?0x5686a1:captive?0x9c825e:0x69784b;
    const pants=hero?0x745d3f:ally?0x465b6a:captive?0x665936:0x4a5534;
    const khaki=hero?0x867150:ally?0x54697a:captive?0x756540:0x5e6743;
    const leather=0x4a3324, belt=0x392b21, boot=0x493125, web=hero?0x7e5a38:0x655935;
    const canvas=hero?0x806144:ally?0x68553c:0x62603d, seam=0x423321, buckle=0xb09566;
    const body=joint(root,'body'), b=batch(body), head=joint(body,'head',.065,1.518,0), h=batch(head,.055);
    if(hero)body.add(casting('Webbing'));
    head.scale.set(.743,.748,.717);
    body.scale.z=captive?.825:.886;
    // Section rows carry centre, two radii and a local dye multiplier. Rebuild
    // normals along the real surface, including bevels, folds and cheek planes.
    function sweep(dst,color,rows,n=10,exponent=1,axis=null,warp=null) {
      const pts=[],tints=[],offset=dst.v.length/3;
      const last=rows.length-1;
      for(let i=0;i<=last;i++){
        const row=rows[i],prev=rows[Math.max(0,i-1)],next=rows[Math.min(last,i+1)];
        let u=V(1,0,0),w=V(0,0,1);
        if(axis){
          const dir=V(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize();
          u.crossVectors(dir,axis).normalize();
          if(u.lengthSq()<.01)u.set(1,0,0);
          w.crossVectors(u,dir).normalize();
        }
        for(let k=0;k<n;k++){
          const a=k*turn/n,rx=spow(cos(a),exponent),rz=spow(sin(a),exponent);
          const point=V(row[0],row[1],row[2]).addScaledVector(u,rx*row[3]).addScaledVector(w,rz*row[4]);
          const tint=warp?warp(point,i,rx,rz,a):1;
          pts.push(point); tints.push((row[5]??1)*(tint??1));
        }
      }
      const tint=new T.Color(color),v=V(),edgeNormal=V();
      for(let i=0;i<=last;i++)for(let k=0;k<n;k++){
        const j=i*n+k,next=i*n+(k+1)%n,prev=i*n+(k+n-1)%n;
        const pos=pts[j],along=v.subVectors(pts[i===last?j:j+n],pts[i===0?j:j-n]);
        along.cross(edgeNormal.subVectors(pts[next],pts[prev])).normalize();
        const ao=tints[j]*(.98+.15*along.y+.025*along.z);
        dst.v.push(pos.x,pos.y,pos.z);dst.n.push(along.x,along.y,along.z);
        dst.c.push(ao*tint.r,ao*tint.g,ao*tint.b);
        dst.uv.push(pos.x*2.1+pos.z*.88,pos.y*1.7+pos.z*1.15);
        if(i<last) dst.i.push(offset+j,offset+j+n,offset+next,offset+next,offset+j+n,offset+next+n);
      }
      const end=offset+n*last;
      for(let k=1;k<n-1;k++)dst.i.push(offset,offset+k,offset+k+1,end,end+k+1,end+k);
    }
    // Vertical garments use horizontal sections. Arms and hair use a moving
    // frame perpendicular to the local muscle or lock of hair.
    const upright=(dst,c,rows,n=12,e=.88,warp)=>sweep(dst,c,
      rows.map(([y,x,rx,rz,t=1,z=0])=>[x,y,z,rx,rz,t]),n,e,null,warp);
    const az=V(0,0,1),ax=V(1,0,0),ay=V(0,1,0);
    const strip=(dst,c,rows,n=7,e=.88,axis=az)=>sweep(dst,c,rows,n,e,axis);
    const cord=(dst,c,path,r,n=6,axis=az)=>strip(dst,c,path.map(p=>[...p.slice(0,3),p[3]??r,p[3]??r]),n,1,axis);
    const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
    // Corner cutting smooths the path of each hand-shaped lock and loose strap
    // without rounding off deliberate seams in a garment or a weapon.
    function drape(dst,c,rows,n=7,e=.9) {
      const soft=[rows[0]];
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        soft.push(mix(a,b,.24),mix(a,b,.76));
      }
      soft.push(rows.at(-1));
      strip(dst,c,soft,n,e);
    }
    const between=(dst,c,a,b,sections,n=10,e=.92)=>strip(dst,c,
      sections.map(([s,r,w=r,k=1])=>[...mix(a,b,s),r,w,k]),n,e);
    // The folds sit higher on the outer seam and tuck into each boot.
    const wrinkle=(p,i,x,z,a)=>{
      p.y+=.011*sin(2*a+i*.84)+.004*cos(5*a-i);
      return 1+.05*cos(5*a+i*.75);
    };
    for(const s of [-1,1]){
      const thigh=joint(root,'thigh'+s,0,.91,s*.095),leg=batch(thigh);
      const shin=joint(thigh,'shin'+s,.025,-.409,0),calf=batch(shin);
      const shoe=batch(joint(shin,'shoe'+s,-.034,-.342,0));
      upright(leg,pants,[
        [-.431,.025,.064,.068,.69],[-.402,.026,.095,.091,.78],[-.365,.025,.108,.096],
        [-.347,.018,.115,.103,1.16],[-.331,.016,.095,.093,.64],[-.305,.013,.113,.105],
        [-.259,.01,.112,.098,.83],[-.19,.008,.121,.112,1.15],[-.105,-.006,.145,.12],
        [-.038,-.01,.144,.118,.85],[.037,-.01,.119,.1,.77],[.083,0,.067,.07,.6]
      ],12,.84,wrinkle);
      leg.box(khaki,.006,-.19,s*.106,.173,.147,.056,.019,[0,0,.08])
         .box(pants,.002,-.141,s*.137,.172,.061,.02,.008,[0,0,.08])
         .box(seam,.002,-.172,s*.147,.156,.007,.004)
         .box(khaki,.001,-.201,s*.14,.029,.092,.008)
         .cyl(buckle,.003,-.152,s*.151,.008,.008,Z,7);
      if(hero)for(const k of [-1,1]){
        leg.link(0x988260,[k*.07,-.25,s*.136],[k*.07,-.17,s*.136],.003);
          leg.box(0x44352b,.024,-.328+k*.036,s*.087,.102,.017,.014,0,[0,0,k*.04]);
      }
      upright(calf,pants,[
        [-.224,-.031,.071,.071,.54],[-.197,-.03,.105,.093,.82],[-.185,-.023,.118,.104,1.16],
        [-.158,-.017,.086,.081,.73],[-.123,-.023,.11,.098,.96],[-.094,-.027,.104,.091,1.12],
        [-.071,-.016,.087,.083,.68],[-.035,-.006,.098,.093],[-.01,.002,.101,.091,1.15],
        [.036,.001,.084,.079],[.062,0,.059,.064,.71]
      ],11,.92,wrinkle);
      upright(calf,boot,[
        [-.365,-.033,.087,.078,.6],[-.31,-.035,.09,.078,.83],[-.291,-.036,.094,.079,1.12],
        [-.278,-.035,.079,.073,.53],[-.25,-.032,.083,.076],[-.225,-.033,.096,.087,1.13],
        [-.221,-.031,.093,.086,.66],[-.204,-.03,.105,.092],[-.19,-.031,.106,.091,1.11]
      ],10,.78);
      upright(shoe,boot,[
        [-.124,.048,.148,.087,.63],[-.105,.052,.156,.09,.85],[-.075,.054,.151,.091,1.08],
        [-.051,.054,.14,.088,1.16],[-.04,.022,.114,.084],[-.006,.002,.096,.079,.76],
        [.026,-.002,.088,.074]
      ],12,.67);
      upright(shoe,0x251e19,[[-.145,.05,.149,.084],[-.14,.049,.159,.092],[-.109,.049,.16,.092,1.15],[-.103,.05,.15,.086]],12,.62);
      // Rolled welt, reinforced heel and inset leather toe.
      upright(shoe,0x674a35,[[-.113,.05,.157,.091,.61],[-.106,.05,.16,.093,1.26],[-.101,.05,.155,.09]],12,.61);
      shoe.box(0x2b221d,-.049,-.135,0,.105,.033,.167,.009);
      cord(shoe,0x70523c,[[.122,-.1,.086],[.119,-.065,.083],[.117,-.048,.065],[.114,-.038,0],[.117,-.048,-.065],[.119,-.065,-.083],[.122,-.1,-.086]],.0035,5,ax);
      for(let j=0;j<5;j++){
        shoe.box(0x1c1916,-.052+j*.051,-.131,s*(j===0||j===4?.068:.084),.036,.018,.017);
        if(civilian)for(const side of [-1,1]){
          const x=.052+.003*j,y=.016*j-.303;
          calf.link(0xa08059,[x,y,side*.033],[x+.005,y+.015,-side*.033],.003,1,5)
            .cyl(0x806847,x,y,side*.035,.005,.01,X,6);
        }
      }
      if(civilian){
        cord(leg,0x524533,[[-.01,-.012,s*.119],[.003,-.114,s*.121],[.02,-.241,s*.109],[.009,-.333,s*.099],[.023,-.39,s*.095]],.004);
        cord(calf,0x755740,[[-.117,-.319,s*.042],[-.115,-.277,s*.043],[-.12,-.228,s*.043],[-.126,-.198,s*.043]],.005);
      }
      // Lengthen the bones in local space so that the knee and ankle still
      // rotate around circular joints instead of stretching with the pose.
      for(const mesh of [leg,calf,shoe])for(let j=0;j<mesh.v.length;j+=3){
        mesh.v[j]*=mesh===shoe?.935:.853;
        mesh.v[j+1]*=mesh===shoe?.945:mesh===leg?1.094:1.114;
        mesh.v[j+2]*=captive?.786:.843;
      }
    }
    upright(b,pants,[[.754,0,.09,.165],[.802,-.016,.159,.202,1.08],[.884,0,.148,.2,.9],[.974,.004,.135,.186]],14,.74);
    upright(b,jacket,[
      [.918,.008,.151,.201,.56],[.934,.006,.171,.217],[.948,.006,.173,.221,1.22],
      [.972,.005,.149,.201,.73],[1.016,.006,.165,.214,1.08],[1.067,.014,.14,.195,.83],
      [1.131,.012,.159,.207],[1.209,.016,.169,.222,1.07],[1.296,.02,.181,.248],
      [1.365,.027,.169,.25,1.12],[1.416,.029,.138,.231],[1.473,.044,.102,.127,.8]
    ],16,.81,(p,i,x,z,a)=>{
      p.y+=.012*sin(3*a+i*.79);
      if(i<7)p.x+=.005*sin(a*5+3*i);
      return .99+.085*cos(a*5-.2*i);
    });
    upright(b,belt,[[.885,0,.158,.217],[.893,0,.179,.224,1.2],[.951,.005,.182,.227],[.961,.005,.181,.228,1.23]],16,.65);
    b.box(buckle,.19,.92,0,.024,.059,.074,.008).box(leather,.203,.92,0,.005,.034,.052);
    if(hero||ally){
      upright(b,0xe2cda3,[[.956,.163,.015,.068],[1.13,.17,.023,.068],[1.31,.2,.022,.088],[1.414,.157,.024,.085],[1.46,.085,.021,.054]],10,.68);
    }
    upright(b,skin,[[1.389,.039,.097,.104,.46],[1.45,.048,.087,.087,.74],[1.53,.064,.067,.071,.86],[1.61,.084,.077,.073]],14);
    upright(b,jacket,[[1.396,.009,.108,.143,.5],[1.437,.025,.145,.153,.93],[1.488,.036,.143,.15,1.18],[1.495,.03,.143,.153,1.15],[1.496,.03,.124,.135,.67],[1.436,.033,.087,.105,.42]],20,.81,(p,i,x,z)=>{p.y-=.04*x+.019*x*x+.012*z;return 1;});
    for(const s of [-1,1]){
      // Folded lapel and the shoulder webbing which continues to the pack.
      strip(b,edge,[[.087,1.46,s*.102,.013,.043],[.153,1.416,s*.099,.021,.053],[.195,1.377,s*.081,.012,.037],[.211,1.306,s*.066,.011,.021],[.187,1.248,s*.06,.008,.01]],7,.72);
      if(hero){
        // A piped armhole and doubled shoulder yoke remain visible over
        // the canvas straps when the stock is planted in the right shoulder.
        drape(b,jacket,[[-.101,1.193,s*.156,.011,.03],[-.131,1.291,s*.178,.028,.067],[-.101,1.381,s*.196,.029,.051],[-.04,1.444,s*.18,.022,.049],[.037,1.45,s*.191,.021,.041],[.112,1.401,s*.173,.023,.041],[.144,1.356,s*.145,.011,.024]],10,.76);
        for(let j=0;j<2;j++){
          const m=.012*j;
          cord(b,j?0xd66a42:0x6f251a,[[-.109,1.224,s*(.183-m)],[-.151,1.298,s*(.204-m)],[-.118,1.385,s*(.215-m)],[-.053,1.447,s*(.206-m)],[.027,1.462,s*(.206-m)],[.102,1.392,s*(.186-m)]],j?.002:.004);
        }
      }
      strip(b,web,[[-.213,1.205,s*.121-.012,.018,.03],[-.183,1.30,s*.144-.008,.021,.037],[-.125,1.401,s*.155,.023,.038],[.012,1.462,s*.171,.024,.037],[.136,1.423,s*.177,.022,.038],[.196,1.299,s*.137,.025,.033],[.166,1.075,s*.14,.019,.027],[.133,.966,s*.156,.014,.026]],8,.58);
      b.box(buckle,.209,1.271,s*.143,.018,.053,.073,.006)
       .box(leather,.221,1.271,s*.143,.007,.032,.053)
       .box(canvas,-.081,.912,s*.219,.126,.144,.078,.018)
       .box(web,-.076,.94,s*.259,.125,.067,.021,.008)
       .box(belt,-.076,.911,s*.274,.019,.059,.01)
       .cyl(buckle,-.076,.91,s*.28,.009,.007,Z,6);
      if(hero){
        b.box(web,-.162,.896,s*.125,.065,.147,.116,.022)
         .box(canvas,-.201,.926,s*.125,.031,.065,.115,.012)
         .cyl(buckle,-.219,.903,s*.125,.009,.008,X,7);
        for(let i=0;i<5;i++) b.box(buckle,.2-i*.007,1.23-i*.049,s*.159,.005,.016,.004);
      }
    }
    // Gusseted canvas pack. Small fittings share the torso draw call.
    if(!captive){
      const packStart=b.v.length;
      upright(b,canvas,[
        [1.011,-.222,.094,.169,.71],[1.028,-.222,.119,.193],[1.071,-.222,.127,.201,1.1],
        [1.15,-.226,.113,.196,.89],[1.24,-.216,.127,.202,1.08],[1.37,-.196,.112,.196],
        [1.422,-.19,.092,.174,1.08],[1.438,-.179,.061,.147]
      ],16,.47,(p,i,x,z)=>{p.y+=.009*cos(4*z+i*.7);return 1-.15*abs(z);});
      upright(b,web,[[1.236,-.33,.021,.17,.58],[1.25,-.34,.025,.191],[1.298,-.331,.034,.2,1.14],[1.381,-.301,.043,.198],[1.421,-.246,.056,.183,1.2],[1.44,-.206,.049,.17]],14,.56);
      b.box(seam,-.338,1.148,0,.054,.187,.31,.024)
       .box(canvas,-.356,1.145,0,.074,.169,.307,.03)
       .box(web,-.393,1.192,0,.031,.078,.301,.014,[0,0,.035]);
      for(const s of [-1,1]){
        drape(b,leather,[[-.177,1.466,s*.123,.009,.018],[-.295,1.446,s*.123,.011,.019],[-.356,1.381,s*.12,.012,.019],[-.375,1.322,s*.12,.012,.019],[-.378,1.257,s*.117,.011,.018],[-.414,1.221,s*.115,.01,.017],[-.414,1.181,s*.115,.009,.016],[-.41,1.104,s*.113,.008,.015],[-.389,1.061,s*.11,.009,.014]],7,.52);
        b.box(buckle,-.419,1.186,s*.115,.014,.048,.045,.005)
         .box(leather,-.428,1.187,s*.115,.006,.031,.032)
         .box(buckle,-.433,1.184,s*.115,.004,.006,.037)
         .box(canvas,-.224,1.161,s*.206,.139,.194,.077,.023)
         .box(web,-.223,1.213,s*.239,.138,.085,.038,.015)
         .box(leather,-.218,1.165,s*.258,.024,.092,.011)
         .cyl(buckle,-.218,1.157,s*.266,.01,.007,Z,7);
        if(hero){
          cord(b,0x4d3826,[[-.295,1.033,s*.153],[-.339,1.058,s*.168],[-.343,1.219,s*.178],[-.329,1.322,s*.188],[-.303,1.399,s*.167]],.005);
          for(let i=0;i<7;i++)b.box(0xb79562,-.41,1.165,s*(.011+i*.018),.004,.004,.009);
          for(let i=0;i<3;i++) b.cyl(seam,-.417,1.142-i*.016,s*.115,.003,.006,X,5);
          cord(b,0xb19368,[[-.351,1.253,s*.159],[-.365,1.253,s*.102],[-.366,1.251,0]],.003,5,ay);
        }
      }
      if(hero){
        // The flap folds over the back and has a rolled welt with two rows
        // of weathered topstitching. Stress lines converge on the buckles.
        for(const s of [-1,1]){
          cord(b,0x493723,[[-.309,1.395,s*.183],[-.346,1.338,s*.191],[-.354,1.27,s*.189],[-.36,1.247,s*.166],[-.365,1.24,s*.125],[-.366,1.238,0]],.005,6,ax);
          for(let i=0;i<8;i++){
            const t=i/8;
            b.link(0xb99665,[-.367+.01*t*t,1.25+.006*t*t,s*.17*t],[-.367+.01*t*t,1.251+.006*t*t,s*(.17*t+.013)],.0016,1,4);
          }
          cord(b,0x433424,[[-.392,1.195,s*.143],[-.394,1.094,s*.144],[-.391,1.073,s*.123],[-.394,1.066,0]],.0036,6,ax);
          b.box(0x4b3420,-.396,1.123,s*.106,.018,.099,.039,.009)
           .box(0x93724d,-.41,1.111,s*.116,.018,.027,.044,.004)
           .cyl(0x9a7c50,-.416,1.084,s*.116,.006,.009,X,7);
          cord(b,0x722319,[[-.01,1.378,s*.25],[-.047,1.269,s*.235],[-.068,1.213,s*.22],[-.075,1.11,s*.195],[-.061,.972,s*.2]],.005);
          for(let j=0;j<3;j++){
            const y=1.081+j*.054;
            cord(b,0xc64f35,[[-.136,y-.017,s*.135,.001],[-.108,y,s*.172,.009],[-.022,y+.035,s*.207,.005],[.02,y+.046,s*.201,.001]],.006);
          }
        }
        b.cyl(0x896c48,-.205,1.404,0,.071,.436,Z,14);
        for(const s of [-1,1]){
          b.cyl(leather,-.205,1.404,s*.123,.075,.038,Z,12)
           .cyl(0x4f3823,-.205,1.404,s*.219,.054,.005,Z,14)
           .cyl(0x957754,-.205,1.404,s*.224,.043,.008,Z,14)
           .cyl(0x5d432f,-.205,1.404,s*.23,.027,.005,Z,14);
        }
        // Worn canvas compresses near the cinch straps and bulges between
        // them. Deform all fittings with the pocket they are attached to.
        for(let i=packStart;i<b.v.length;i+=3){
          const x=b.v[i],y=b.v[i+1],z=b.v[i+2];
          const valley=Math.exp(-((abs(z)-.115)**2)/.00053);
          const crease=.006*sin(33*y+z*11)+.003*sin(y*61-z*21);
          b.v[i]=x*.84-.01+valley*.008+crease;
          b.v[i+1]=1.193+(y-1.221)*.938+z*.053-.006*valley;
          b.v[i+2]=z*.845-.026+.005*cos(y*25);
          const tint=.92+.078*cos(y*23-z*16)+.046*sin(z*34+y*21)-.105*valley;
          b.c[i]*=tint;b.c[i+1]*=tint;b.c[i+2]*=tint;
        }
      }
    }
    // Orbital recess, cheekbone, jaw and chin share one continuous surface.
    upright(h,skin,[
      [.004,.093,.038,.045,.57],[.017,.096,.063,.066,.81],[.046,.061,.097,.098,.94],
      [.071,.042,.117,.112,.91],[.092,.038,.123,.117,.94],[.123,.026,.13,.124],
      [.148,.017,.14,.127,1.02],[.171,.016,.134,.126,.86],[.188,.015,.137,.124,.83],
      [.2,.018,.144,.13,1.1],[.238,.01,.145,.133],[.27,.008,.144,.125,.86],
      [.303,.003,.127,.111,.83],[.33,-.003,.079,.079,.64]
    ],civilian?40:24,.89,(p,i,x,z)=>{
      if(x<=0)return .8;
      const q=abs(z);
      if(i===7||i===8)p.x-=.005*sin(q*PI);
      if(i===6){p.x+=.002*sin(q*PI);p.y-=.006*q;}
      if(i===5||i===4)p.x-=.002*sin(q*PI);
      if(i<5)p.y+=.014*q*q;
      return i===7?.81:i<5?.83+.1*x:1;
    });
    upright(h,skin,[[.117,.154,.012,.011,.63],[.124,.163,.017,.018,.79],[.133,.17,.018,.019,.99],[.14,.169,.018,.018,1.09],[.15,.163,.019,.016,1.08],[.172,.153,.015,.014,.99],[.19,.152,.012,.013],[.21,.15,.009,.013]],14,.94);
    for(const s of [-1,1]){
      h.egg(skin,.16,.131,s*.017,.015,.01,.011,10)
       .egg(0x643727,.169,.126,s*.016,.006,.003,.005,7)
       .egg(skin,-.008,.134,s*.125,.031,.049,.02,9,.91,[0,0,-.27])
       .egg(shadow,-.009,.138,s*.142,.017,.027,.005,8)
       .egg(skin,-.004,.133,s*.145,.011,.018,.004,7);
      if(!ally){
        // Narrow almond-shaped lids and a recessed iris, with no projecting eyeball.
        const line=[s*.024,s*.052,s*.073,s*.084];
        strip(h,0xbca58c,[[.148,.17,line[0],.004,.001],[.142,.172,line[1],.006,.008],[.131,.172,line[2],.004,.006],[.119,.175,line[3],.002,.001]],7,.91,ay);
        h.egg(hero?0x465855:0x503929,.148,.173,s*.054,.004,.008,.009,9)
         .egg(soot,.151,.173,s*.054,.002,.006,.005,7)
         .egg(0xddd6b1,.153,.176,s*.054+.003,.001,.0017,.0017,5);
        cord(h,0x502f21,[[.15,.173,line[0],.001],[.148,.181,line[1],.003],[.137,.18,line[2],.0025],[.12,.176,line[3],.001]],.003,5,ay);
        cord(h,shadow,[[.151,.167,line[0]],[.148,.163,line[1]],[.137,.163,line[2]]],.002,5,ay);
        strip(h,hero?0x704223:0x432818,[[.16,captive?.204:.192,s*.016,.003,.004],[.156,.198,s*.039,.007,.008],[.143,.203,s*.073,.007,.006],[.116,.2,s*.093,.001,.001]],7,.79,ay);
        if(civilian){
          strip(h,skin,[[.148,.174,line[0],.002,.002],[.144,.181,line[1],.004,.004],[.132,.182,line[2],.004,.005],[.114,.18,line[3],.002,.003]],7,.9,ay);
          strip(h,skin,[[.145,.165,line[0],.001,.003],[.142,.16,line[1],.004,.005],[.132,.162,line[2],.004,.005],[.119,.165,line[3],.001,.004]],7,.95,ay);
          cord(h,0xb06d50,[[.149,.154,s*.043,.001],[.144,.151,s*.065,.002],[.127,.151,s*.082,.0005]],.001,5,ay);
          cord(h,0xab6950,[[.161,.122,s*.024,.0006],[.155,.111,s*.034,.0015],[.144,.088,s*.05,.0007]],.002,5,ay);
          for(let i=0;i<7;i++){
            const q=i*.007;
            h.link(0x694130,[.158-.49*q,.199+.005*sin(i*.34),s*(.029+q)],[.154-.49*q,.203+.006*sin(i*.34),s*(.033+q)],.0016,.25,4);
          }
        }
      }else{
        h.egg(0x1c2221,.151,.173,s*.062,.018,.038,.058,10,.65,[0,s*.34,0])
         .link(0x452a1d,[.118,.19,s*.11],[-.009,.17,s*.135],.006)
         .link(steel,[.164,.183,s*.03],[.142,.186,s*.107],.002);
      }
      h.egg(hair,-.023,.195,s*.119,.055,.039,.019,8,.77);
      if(hero||captive) strip(h,hair,[[.034,.241,s*.121,.023,.015],[.036,.165,s*.125,.019,.01],[.026,.125,s*.122,.006,.004]]);
    }
    if(ally)h.link(black,[.164,.181,-.029],[.164,.181,.029],.006);
    cord(h,0x592e26,[[.145,.079,-.055,.002],[.162,.083,-.024],[.164,.081,0],[.162,.083,.024],[.145,.078,.054,.002]],.005,7,ay);
    cord(h,0xae6148,[[.154,.073,-.033,.002],[.163,.073,0,.006],[.153,.073,.032,.002]],.004,6,ay);
    // Combed locks arc over the crown, splitting at the temples.
    if(civilian){
      upright(h,hair,[[.062,-.081,.04,.079,.47],[.094,-.073,.062,.101,.57],[.132,-.067,.077,.11,.68],[.199,-.051,.104,.133,.73],[.241,-.002,.16,.15],[.303,.004,.162,.148],[.345,.008,.128,.121,1.07],[.365,.016,.068,.061]],18,.9);
      const cadmium=hero?[0xab6e22,0xd39737,0xe7b759,0xbd8634]:captive?[0x54351f,0x734b2f,0x66442c,0x503322]:[0x4b2419,0x60341d,0x764428,0x522819];
      // A side part breaks up the silhouette. Broad overlapping locks form
      // the crown, then small ridges catch light along their changing flow.
      if(hero){
        const tones=[0xc88b2f,0xba7c25,0xdea941,0xc89034,0xd49c37,0xe3af43,0xaf7321];
        for(let i=-9;i<=9;i++){
          const t=i/9,z=t*.128,k=t*t,dx=.008*sin(i*4.17);
          const base=.388-.071*k+.014*cos(i*1.67);
          const bend=.026*cos(i*2.54)-.017;
          const rows=[
            [.159-.041*k,.242+.031*sin(i),z*.92+bend,.001,.002,.77],
            [.166-.024*k,.332-.039*k+dx,z*.84+bend,.016,.02,.95],
            [.099,.383-.062*k+dx,z*.9+bend*.68,.025,.026,1.14],
            [.02,base+.009,z+bend*.52,.025,.026,1.05],
            [-.059,base-.018+dx,z+.003,.023,.025,1.1],
            [-.13+.032*k,base-.045+dx,z+.006,.017,.022,.93],
            [-.16+.049*k,.284-.028*k,z+bend*.25,.013,.022,.85],
            [-.18+.07*k,.228+dx,z+bend*.43,.002,.004,.56]
          ];
          drape(h,tones[(i+13)%7],rows,7,.84);
          for(const j of [-1,1]){
            const ridge=rows.slice(1,7).map(([x,y,z,r,w],k)=>{
              const a=1.03-k*.49, wisp=k===0||k===5?.0005:.002;
              const lift=r*(.83+.064*sin(i*5+k));
              return [x+sin(a)*lift,y+cos(a)*lift,z+j*.007+.003*cos(i+k),wisp,wisp*1.18];
            });
            drape(h,j===1?0xf0c967:0x9d6623,ridge,4);
          }
        }
        for(const s of [-1,1])for(let i=0;i<7;i++){
          const x=.118-i*.028,z=s*(.14-.002*i),j=.013*sin(i*4);
          drape(h,tones[i],[[x+.045,.313+j,z*.69,.011,.009],[x+.02,.339+j,z*.88,.023,.026],[x-.048,.323+j,z*1.06,.02,.023],[x-.095,.265+j,z,.012,.009],[x-.104,.224+j,z*.97,.001,.002]],6,.78);
        }
      }else for(let i=-5;i<=5;i++){
        const z=i*.026,k=abs(i)/5,off=.009*sin(i*6.8);
        drape(h,cadmium[(i+6)%4],[
          [.163-.057*k,.246-.03*k,z+.011,.004,.008,.78],
          [.147-.042*k,.341-.042*k+off,z+.007,.032,.033,1.1],
          [.063,.374-.059*k+off,z,.032,.033,1.15],
          [-.052,.354-.052*k,z-.005,.029,.03,1],
          [-.13+.05*k,.302-.04*k,z-.008,.022,.026,.89],
          [-.169+.078*k,.226-.062*k+off,z-.012,.003,.006,.63]
        ],hero?9:7,.79);
      }
      if(!hero)for(let s of [-1,1])for(let i=0;i<4;i++){
        const z=s*(.157-i*.013);
        drape(h,cadmium[(i+1)%4],[[.094-i*.032,.287,z*.92,.013,.015],[.045-i*.034,.259,z,.025,.023],[-.034-i*.026,.206,z,.021,.014],[-.068-i*.021,.147-(captive?.108:0)+i*.004,z*.85,.003,.004]],7);
      }
      drape(h,cadmium[2],[[.079,.354,-.072,.038,.04],[.16,.351,-.029,.045,.044],[.191,.284,.03,.026,.032],[.165,.211,.063,.003,.005]],9);
      if(hero){
        for(const s of [-1,1])for(let j=0;j<6;j++){
          const x=.072-j*.024,z=s*(.142-.001*j);
          drape(h,cadmium[(j+1)%4],[[x,.256,z*.79,.014,.021],[x-.007,.206,z*.99,.019,.014],[x-.037,.167,z*.97,.014,.012],[x-.054,.112+.031*sin(j),z*.89,.001,.001]],6);
        }
        // Layers of overhanging hair, broken into tapered locks at the nape.
        for(let i=-7;i<=7;i++){
          const z=i*.018,t=abs(i)/7,dx=.082*t*t;
          drape(h,cadmium[(i+11)%4],[[-.096+dx,.254,z,.011,.014],[-.143+dx,.21,z,.02,.021],[-.154+dx,.155,z-.01,.018,.019],[-.13+dx,.08+.026*sin(i*4),z+.007,.001,.002]],6);
        }
        // A tapered cotton wrap follows the skull. Each folded tail has a
        // slightly different length and independent response to motion.
        upright(h,0xf1e4c8,[[.212,.003,.177,.168,.71],[.218,.004,.182,.171,1.14],[.226,.003,.179,.17,.89],[.234,.004,.181,.172,1.08],[.244,.004,.18,.171,.88],[.249,.002,.182,.172,1.16],[.255,.002,.181,.169,.85]],32,.86,
          (p,i,x,z)=>{p.y+=.017*x+.004*sin(z*4+i*.73)+.009*z;return 1;});
        h.egg(0xe4d4b5,-.171,.215,-.019,.042,.031,.037,12,.78,[0,.2,.4]);
        for(const s of [-1,1]){
          const cloth=batch(joint(head,s===1?'ribbon':'ribbonLeft',-.179,.217,-.019));
          const rows=[];
          for(let k=0;k<=22;k++){
            const f=k/22,sway=sin(6.8*f+s*.77),width=.027-.012*Math.exp(-13*f);
            rows.push([-(.194-s*.019)*f-.031*sin(4.2*f),-(.296-s*.034)*f+.018*sin(6*f),s*.093*f-.046*f+.018*sway*f,.003,width,.94+.09*cos(f*8-s)]);
          }
          sweep(cloth,0xf1e5cc,rows,12,.49,az,(p,i,x,z)=>{
            const f=i/22;
            p.x+=z*(.014*sin(f*6+s)+.007)+.0025*cos(6*z+f*8);
            p.y+=f>.95?.007*z-.009*abs(z):0;
            return 1-.18*abs(z)+.05*cos(6*z+f*8);
          });
        }
      }else if(captive){
        // Receding temples, unkempt hair behind the ears, an open mouth and
        // uneven cheek-to-chin growth give the captive a distinct expression.
        for(const s of [-1,1]){
          for(let i=0;i<7;i++){
            const z=s*(.156-.004*i),x=.081-i*.03;
            drape(h,cadmium[i%4],[[x,.307,z*.63,.017,.023],[x-.028,.211,z,.033,.026],[x-.052,.105,z,.025,.025],[x-.024,.025,z*1.07,.021,.017],[x-.053,-.044+.032*cos(i*4),z*1.12,.001,.003]],7);
          }
          for(let i=0;i<6;i++){
            const z=s*(.022+i*.018);
            drape(h,cadmium[i%4],[[.069,.34,z,.016,.017],[.132,.316,z,.031,.026],[.168-.009*i,.245,s*(.067+i*.014),.017,.017],[.131-.009*i,.214-i*.014,s*(.088+i*.011),.001,.002]],6);
          }
        }
        upright(h,0x492f23,[[-.041,.118,.032,.042],[-.023,.113,.057,.073],[.01,.108,.074,.092],[.046,.086,.084,.111],[.066,.071,.074,.107]],14,.91);
        h.egg(0x2d1916,.166,.078,0,.012,.022,.049,12,.85).egg(0xe9cba2,.176,.084,0,.004,.007,.041,9,.7);
        for(let i=-13;i<=13;i++){
          const t=abs(i)/13,z=i*.0085,x=.181-.098*t*t,k=.008*sin(i*17);
          strip(h,cadmium[(i+15)%4],[[x-.012,.055+.065*t*t,z,.006,.008],[x,.028+.048*t*t,z,.013,.01],[x-.013+k,-.012+.037*t*t,z*.94,.011,.008],[x-.025,-.054+.041*t*t+k,z*.81+.004,.001,.002]],6);
        }
        for(const s of [-1,1])for(let i=0;i<6;i++){
          const y=.11-.004*i;
          strip(h,cadmium[i%4],[[.172,y,.004*s,.006,.007],[.186,y-.006,.038*s,.011,.006],[.164,y-.024,.064*s,.01,.006],[.159,y-.056+.004*sin(i),.079*s,.001,.002]],6,.92,ay);
        }
      }
    }else{
      upright(h,0x425333,[[.194,.001,.165,.156,.49],[.201,.004,.197,.172,.7],[.216,.003,.198,.173,.88],[.233,.002,.179,.155],[.3,-.005,.165,.153],[.346,-.008,.131,.125,1.07],[.37,-.012,.086,.079,1.14],[.378,-.013,.029,.032]],18,.92,(p,i,x,z)=>{p.y+=(.028*x-.013*abs(z))*(1-i/7);return 1;});
      upright(h,0x6d7147,[[.238,0,.181,.159,.71],[.245,0,.18,.16],[.271,-.002,.177,.159],[.274,-.002,.175,.157,.67]],18,.94,(p,i,x,z)=>{p.y+=.02*x-.018*abs(z);return 1;});
      h.box(gren?0xd89b37:0x93381f,.181,.274,0,.012,.035,.041,.004);
      for(const s of [-1,1]){
        strip(h,leather,[[-.024,.201,s*.154,.009,.014],[.003,.078,s*.142,.011,.013],[.07,.033,s*.101,.009,.01],[.114,.003,s*.053,.008,.009]],6,.61);
        h.box(steel,.022,.066,s*.136,.025,.021,.013,.003);
      }
      if(gren){
        b.link(belt,[.147,1.412,.193],[.18,.96,-.17],.039);
        for(let i=0;i<3;i++)b.egg(0x343c29,.221,1.27-i*.094,.091-i*.084,.05,.065,.044,8,.74)
          .cyl(0xc69838,.221,1.33-i*.094,.091-i*.084,.027,.024);
      }
    }
    const arms=joint(body,'aim',.037,1.359,0),fixed=batch(arms,.05);
    if(captive){
      b.box(0x6a543a,-.225,1.208,0,.197,.382,.354,.053,[0,0,-.1])
       .box(0x876846,-.314,1.299,0,.057,.167,.363,.025,[0,0,-.1]);
      for(let i=0;i<4;i++){
        const y=1.079+i*.033;
        upright(b,i%2?0x9b7849:0xb28b57,[[y-.016,-.051,.283,.341,.58],[y,-.051,.298,.361,1.1],[y+.016,-.051,.284,.345,.67]],40,.79,(p,j,x,z,t)=>{
          p.y+=.022*x+(.034-i*.013)*z+.006*sin(3*t+i*.75);
          return .95+.12*sin(17*t+i+j*1.5);
        });
      }
      for(const s of [-1,1]){
        cord(b,0x684c30,[[-.064,1.397,s*.195],[-.045,1.33,s*.234],[.038,1.224,s*.209]],.01);
        for(let j=0;j<7;j++){
          const z=s*j*.028;
          strip(b,j%2?0x927756:0x786043,[[.123,.973,z,.027,.026],[.148,.929,z,.026,.023],[.126,.843-.038*sin(j*5),z+.004,.004,.009]],5);
        }
      }
    }
    for(const s of [-1,1]){
      const shoulder=[hero?-.03*s:.011,.003,s*.226];
      let a=fixed;
      if(hero&&s<0){
        const pivot=joint(arms,'throwArm',...shoulder);
        const limb=joint(pivot,'support',...shoulder.map(x=>-x));
        a=batch(limb,.05);
        joint(limb,'palm',.645,-.032,.124);
      }
      const elbow=captive?[-.129,-.271,s*.258]:s>0?[hero?.009:.034,-.256,hero?.382:.345]:[.295,-.208,-.107];
      const wrist=captive?[-.262,-.372,s*.049]:s>0?[.265,-.102,.183]:[.59,-.105,.067];
      const cuff=hero?0xe5cea6:ally?jacket:captive?0xa4854e:jacket;
      if(civilian){
        // A shared elbow ring maintains a continuous normal across the bend.
        strip(a,skin,[
          [...mix(shoulder,elbow,.18),.078,.081,.82],
          [...mix(shoulder,elbow,.43),.083,.081,1.05],
          [...mix(shoulder,elbow,.61),.093,.085,1.12],
          [...mix(shoulder,elbow,.79),.086,.08,.99],
          [...mix(shoulder,elbow,.91),.072,.068,.95],
          [...elbow,.067,.067,.85],
          [...mix(elbow,wrist,.12),.071,.068,.95],
          [...mix(elbow,wrist,.25),.083,.076,1.06],
          [...mix(elbow,wrist,.39),.078,.071,.99],
          [...mix(elbow,wrist,.61),.062,.057,1.04],
          [...mix(elbow,wrist,.84),.048,.047,.91],
          [...mix(elbow,wrist,1.05),.046,.046,.73]
        ],13,.95);
        const axis=V(...elbow).sub(V(...shoulder)).normalize();
        const sleeve=[[-.32,.033],[-.23,.072],[-.11,.094],[.1,.098],[.21,.102],[.27,.093],[.33,.098],[.41,.091],[.44,.098],[.485,.096]];
        sweep(a,cuff,sleeve.map(([t,r])=>[...mix(shoulder,elbow,t),r,r]),16,.95,az,(p,i,x,z,t)=>{
          p.addScaledVector(axis,(.014*sin(3*t-i*.51)+.005*sin(5*t+i))*Math.min(1,(9-i)*.55));
          const n=.004*sin(5*t-.5*i)+.002*sin(9*t+.63*i);
          p.z+=n*z;p.x+=n*x;
          return (i===5||i===7?.76:i===8?1.15:.99)+n*17;
        });
        between(a,captive?0x735536:hero?0xaa9573:0x314e62,shoulder,elbow,[[.453,.098],[.468,.1],[.5,.097],[.504,.085]],15);
        if(hero&&s>0){
          cord(a,0xa58c6d,[[-.081,-.002,.254],[-.076,-.049,.278],[-.057,-.112,.312]],.003,5);
          for(let j=0;j<3;j++)a.link(0x955548,[.061,-.165-j*.007,.392],[.041,-.182-j*.008,.398],.002,.25,5);
        }
        if(!captive){
          between(a,leather,elbow,wrist,[[.61,.066],[.66,.066,.061,1.16],[.84,.058],[.88,.062,.059,.84],[1.08,.061]],10);
          between(a,hero?0x922a1a:0x614021,elbow,wrist,[[.65,.069],[.68,.069,.069,1.16],[.77,.065],[.8,.065,.064,.81]],10);
        }
      }else{
        between(a,jacket,shoulder,elbow,[[-.33,.026],[-.2,.08],[-.04,.102],[.19,.104],[.37,.098,.096,.8],[.57,.092],[.7,.096,.091,1.14],[.81,.082,.081,.66],[.95,.092],[1.05,.079],[1.19,.04]],11);
        between(a,jacket,elbow,wrist,[[-.21,.042],[-.12,.081],[.07,.092],[.21,.075,.08,.74],[.3,.097,.096,1.09],[.39,.073,.08,.75],[.67,.074],[.73,.067,.067,.68],[.86,.071],[.96,.059]],11);
        between(a,edge,elbow,wrist,[[.8,.077],[.93,.07]],10);
        if(gren)between(a,0xb57830,shoulder,elbow,[[.23,.107],[.44,.102]],10);
      }
      if(captive){
        a.egg(skin,-.262,-.38,s*.039,.049,.046,.043,8,.78);
        continue;
      }
      const grip=civilian?leather:skin;
      const palm=s>0?[.308,-.084,.158]:[.634,-.088,.124];
      between(a,grip,wrist,palm,[[-.41,.045],[.41,.062,.054],[1.21,.061,.054]],9,.68);
      if(s>0){
        for(let i=0;i<4;i++){
          const y=-.043-i*.021;
          cord(a,grip,[[.294,y,.18],[.331,y,.169],[.349,y,.14],[.34,y,.102]],.0135,7,ay);
          a.egg(skin,.343,y,.107,.016,.012,.018,7,.75);
        }
        cord(a,skin,[[.302,-.055,.18],[.358,-.038,.17],[.389,-.034,.142]],.013,7);
      }else{
        for(let i=0;i<4;i++){
          const x=.61+i*.024;
          cord(a,grip,[[x,-.091,.117],[x,-.087,.158],[x,-.073,.181],[x,-.049,.186]],.014,6,ax);
          a.egg(skin,x,-.044,.186,.011,.018,.013,7,.75);
        }
        cord(a,skin,[[.595,-.082,.087],[.637,-.041,.074],[.659,-.017,.084]],.015,6,az);
      }
    }
    if(!captive){
      const gun=batch(arms,.43), stock=0x755034, dark=0x232a2b, frame=0x41494a, worn=0x717670;
      gun.box(stock,.176,-.01,.124,.245,.105,.069,.016,[0,0,.105])
         .box(soot,.056,-.024,.124,.024,.118,.077,.007,[0,0,.078])
         .box(frame,.427,.009,.129,.347,.123,.096,.014)
         .box(dark,.436,.067,.129,.31,.028,.085,.007)
         .box(worn,.43,.077,.129,.287,.009,.062)
         .box(soot,.344,.097,.128,.046,.039,.058,.006)
         .box(black,.407,.026,.179,.125,.033,.006)
         .box(worn,.434,.03,.184,.061,.016,.006)
         .box(dark,.305,-.091,.129,.062,.134,.049,.008,[0,0,-.213])
         .box(0x302a22,.316,-.091,.16,.031,.102,.015,.005,[0,0,-.213])
         .box(stock,.661,-.017,.129,.169,.088,.09,.015)
         .cyl(dark,.896,.012,.129,.029,.55,X,12)
         .cyl(frame,.898,.014,.129,hero?.047:.037,.301,X,14)
         .cyl(worn,1.056,.013,.129,.041,.028,X,12)
         .cyl(dark,1.144,.011,.129,.041,.078,X,12)
         .cyl(black,1.186,.011,.129,.027,.009,X,12)
         .box(soot,1.045,.061,.129,.024,.074,.026)
         .hoop(dark,1.045,.094,.129,.022,.006,[0,half,0],12);
      for(let i=0;i<6;i++){
        gun.cyl(black,.777+i*.049,.015,.129,.014,hero?.097:.077,Z,7)
           .box(iron,.358+i*.032,.087,.129,.014,.01,.059);
      }
      for(const s of [-1,1])for(let j=0;j<3;j++)gun.cyl(worn,.32+j*.116,-.027,.128+s*.051,.009,.011,Z,7);
      if(hero){
        gun.cyl(dark,.474,-.108,.122,.091,.141,Z,16)
           .cyl(frame,.474,-.108,.194,.083,.011,Z,16)
           .cyl(dark,.474,-.108,.204,.064,.012,Z,16)
           .cyl(iron,.474,-.108,.213,.024,.016,Z,12);
        for(let i=0;i<7;i++){
          const a=i*.22;
          gun.cyl(brass,.562,.034-.092*sin(a),.173+.091*cos(a),.01,.084,X,7)
             .cyl(0x76512c,.522,.034-.092*sin(a),.173+.091*cos(a),.011,.009,X,7);
        }
      }else gun.box(dark,.491,-.105,.126,.085,.172,.062,.009,[0,0,.18]);
    }
    joint(arms,'muzzle',1.19,.011,.129);
  }
  function armor(root,slug) {
    const armor=slug?0x676954:0x5c673e, trim=slug?0x96917b:0x8f966a,
          shadow=slug?0x434437:0x444a31, track=0x42392e, seam=0x171716;
    const carriage=batch(root,.46), length=slug?1.152:1.425, r=slug?.638:.475;
    carriage.box(shadow,0,.605,0,3,.68,1.56,.154);
    for(const s of [-1,1]) carriage.box(seam,0,r+.035,s*.888,length*2,.888,.514,.083);
    const count=slug?3:5, wheelR=slug?.488:.299, linkCount=slug?36:44;
    const wheels=batch(root,.503), tracks=batch(root,.552);
    wheels.instances={name:'wheels',count:count*2};
    wheels.cyl(track,0,0,0,wheelR+.061,.552,Z,16)
          .cyl(0x4d473a,0,0,.279,wheelR,.026,Z,16)
          .cyl(0x8a785d,0,0,.296,wheelR*.94,.025,Z,16)
          .cyl(seam,0,0,.312,wheelR*.86,.017,Z,16)
          .cyl(shadow,0,0,.32,wheelR*.773,.022,Z,16)
          .cyl(0x342e23,0,0,.339,wheelR*.481,.04,Z,12)
          .cyl(0xa89777,0,0,.362,wheelR*.415,.021,Z,12,.92)
          .cyl(iron,0,0,.389,wheelR*.324,.048,Z,10,.88)
          .cyl(steel,0,0,.419,wheelR*.208,.022,Z,8);
    for(let n=0;n<(slug?9:6);n++){
      const a=turn*n/(slug?9:6),x=wheelR*.613*cos(a),y=wheelR*.613*sin(a);
      wheels.cyl(0x2a251f,x,y,.337,slug?.061:.037,.027,Z,8)
            .cyl(n%2?0x8a7c66:0xb9a885,x,y,.359,slug?.041:.025,.031,Z,6);
      if(slug)wheels.box(0x857863,.408*cos(a),.408*sin(a),.335,.116,.055,.034,0,[0,0,a]);
    }
    if(slug)wheels.hoop(0x9d8b6d,0,0,.336,.369,.021,undefined,24)
                  .hoop(0x3b332a,0,0,.374,.176,.017,undefined,16)
                  .cyl(0x2a2621,0,0,.436,.087,.024,Z,12)
                  .cyl(0x98836c,0,0,.456,.057,.029,Z,6);
    // Each shoe carries a pivot pin, an outboard boss and a raised traction
    // bar. Cleats have a trapezoidal section and a scraped bright crown.
    const step=(4*length+turn*r)/linkCount;
    tracks.instances={name:'tracks',count:linkCount*2};
    const treadHalf=slug?.373:.322;
    tracks.box(0x302b25,0,0,0,step*.897,.107,treadHalf*2)
          .box(0x605546,0,.046,0,step*.67,.058,treadHalf*1.46)
          .box(0x897967,.017,.083,0,step*.287,.025,treadHalf*1.7)
          .box(0x50463c,-step*.09,.003,treadHalf,step*.789,.16,.075)
          .cyl(0x635746,step*.419,0,treadHalf-.008,.058,.156,Z,7)
          .cyl(0x96866e,step*.419,0,treadHalf+.076,.037,.032,Z,6);
    if(slug)for(const s of [-1,1]) {
      tracks.box(0x574e43,-.016,.068,s*.313,.107,.049,.094)
            .box(0x827261,.005,.096,s*.312,.055,.011,.09);
    }
    const suspension=joint(root,'suspension'),hull=batch(suspension,.456);
    let body=hull;
    body.box(armor,0,1.001,0,slug?3.03:3.45,.375,1.86,.12)
        .box(shadow,0,1.16,0,2.96,.128,1.62,.045)
        .box(0x444233,-1.524,.706,0,.177,.611,1.339,.059)
        .cyl(seam,0,1.209,0,.845,.179,undefined,16)
        .cyl(trim,0,1.29,0,.815,.093,undefined,16);
    for(const s of [-1,1]){
      if(slug){
        // Split, rolled mudguards with a relief cut over the front shoe.
        for(const f of [-1,1]){
          const rows=[];
          for(let i=0;i<=10;i++){
            const t=-.63+.148*i;
            rows.push([f*(length+.832*sin(t)),.724+.818*cos(t),s*.985,.434-.042*i/10,.044]);
          }
          shell(body,armor,rows,10,.45);
          for(let i=0;i<10;i++){
            const [x,y]=rows[i], [u,v]=rows[i+1];
            body.link(i%4?0x706c5c:0xa29274,[x,y,s*1.384],[u,v,s*1.384],.029,1,6);
            if(i%3===1)body.cyl(iron,x,y+.042,s*1.267,.026,.047,undefined,6);
          }
        }
        body.egg(armor,.031,1.241,s*.84,.925,.366,.505,16,.69)
            .box(0x544d41,-.861,1.535,s*.983,.32,.037,.51,.012)
            .box(0x82745b,.914,1.531,s*.997,.394,.042,.46,.017);
        for(let j=0;j<5;j++)body.box(seam,-.991+j*.061,1.562,s*.976,.028,.022,.398);
      } else {
        body.box(armor,-.046,1.104,s*.946,2*length+.29,.103,.652,.036);
        for (const f of [-1,1])body.box(armor,(length+.228)*f,1.043,s*.948,.368,.099,.665,.035,[0,0,-f*.357]);
        body.box(armor,.718,1.164,s*.984,.724,.048,.433,.021);
        for(let j=0;j<6;j++) body.cyl(iron,-1.05+j*.406,1.102,s*1.267,.024,.033,Z,6);
        body.box(shadow,-.594,1.187,s*.993,.802,.068,.37,.021);
        for(let j=0;j<8;j++) body.box(seam,-.887+j*.084,1.231,s*.993,.041,.027,.28);
      }
      body.cyl(iron,1.476,1.112,s*.684,.132,.139,X,12)
          .cyl(0xffdc92,1.559,1.112,s*.684,.102,.042,X,12);
      body.box(shadow,-1.639,.852,s*.477,.123,.213,.37,.039)
          .box(0xbc3d1b,-1.714,.875,s*.477,.043,.088,.23,.02);
      if(slug){
        // Deep cast centre saddle between the exposed idlers, with sprung
        // arms, removable service hatch and copper wear on the rim.
        const plate=s*1.31;
        body.egg(shadow,0,.873,s*1.214,.647,.581,.17,16,.56)
            .egg(armor,0,.919,plate,.574,.555,.107,16,.51)
            .box(0x393229,0,.553,s*1.37,1.178,.044,.014)
            .box(trim,0,.523,s*1.371,1.137,.021,.017)
            .egg(armor,0,1.314,s*1.049,.659,.368,.348,16,.83)
            .cyl(iron,.02,1.246,s*1.345,.134,.073,Z,12)
            .cyl(steel,.02,1.246,s*1.394,.101,.027,Z,12)
            .cyl(soot,.02,1.246,s*1.415,.062,.028,Z,12);
        for(const f of [-1,1]){
          body.box(0x352e25,.461*f,.462,s*1.367,.091,.105,.023,.011)
              .box(0xbdae88,.458*f,.52,s*1.375,.106,.017,.021)
              .box(0x766950,.572*f,.941,s*1.365,.026,.447,.02)
              .link(shadow,[f*.336,1.092,s*1.011],[f*.563,1.518,s*.709],.103,.78,10)
              .link(iron,[f*.411,1.247,s*.904],[f*.498,1.408,s*.79],.107,.88,10)
              .cyl(trim,f*.487,.998,s*1.363,.031,.031,Z,6);
          for(let i=0;i<4;i++)body.cyl(steel,f*(.133+i*.127),.613,s*1.362,.021,.033,Z,6);
        }
        body.box(0x695739,0,.37,s*1.34,1.127,.036,.026)
            .cyl(iron,-.378,1.144,s*1.345,.083,.09,Z,10)
            .cyl(0xa89875,-.378,1.144,s*1.401,.047,.033,Z,6)
            .box(shadow,.072,.919,s*1.419,.473,.276,.031,.014)
            .box(armor,.072,.918,s*1.441,.431,.226,.037,.018)
            .box(iron,.068,.969,s*1.462,.211,.023,.025)
            .box(trim,.068,.982,s*1.464,.198,.012,.021);
        // A raised inspection hatch bolted through the saddle has its own
        // lip, ventilated cover and handle following the curved side plate.
        body.box(0x2c2b24,.019,.925,s*1.421,.549,.331,.044,.021)
            .box(0x837a60,.022,.93,s*1.452,.517,.303,.035,.015)
            .box(armor,.021,.93,s*1.471,.476,.266,.027,.012)
            .box(0x272823,.014,.951,s*1.49,.271,.081,.013,.005)
            .box(trim,.014,1.003,s*1.499,.302,.024,.039,.009);
        for(const k of [-1,1]){
          body.cyl(iron,.022+k*.203,.844,s*1.492,.024,.026,Z,6)
              .cyl(0x9d927b,.022+k*.203,1.026,s*1.492,.022,.025,Z,6)
              .box(0x39372c,.022+k*.115,.801,s*1.484,.115,.041,.047,.014)
              .link(iron,[k*.117,.879,s*1.498],[k*.117,.905,s*1.541],.016);
        }
        body.link(steel,[-.118,.905,s*1.541],[.118,.905,s*1.541],.017);
        body.cyl(shadow,.02,1.242,s*1.403,.114,.061,Z,14)
            .cyl(trim,.02,1.242,s*1.438,.082,.034,Z,14)
            .cyl(iron,.02,1.242,s*1.466,.048,.031,Z,6)
            .hoop(0x9e8d67,.02,1.242,s*1.455,.083,.011,undefined,14);
        body.egg(armor,1.042,1.064,s*.418,.55,.337,.397,10,.77)
            .cyl(shadow,1.05,1.373,s*.438,.205,.054,undefined,10)
            .cyl(trim,1.05,1.406,s*.438,.168,.034,undefined,10);
        // Rear rotary exhausts and cooling jackets.
        body.egg(armor,-1.236,1.595,s*.77,.325,.299,.367,16,.89)
            .cyl(iron,-1.236,1.595,s*1.084,.209,.077,Z,16)
            .cyl(0xc19c5e,-1.236,1.595,s*1.133,.174,.053,Z,16)
            .box(0x503825,-1.236,1.595,s*1.164,.26,.032,.021,0,[0,0,-.81]);
        body
            .link(0x773e21,[-.88,1.77,s*.428],[-1.141,2.286,s*.494],.074,1,10)
            .link(0x976543,[-1.131,2.25,s*.487],[-1.159,2.314,s*.502],.098,1,10)
            .link(seam,[-1.156,2.313,s*.501],[-1.165,2.332,s*.502],.065,1,10);
      } else {
        body.box(0x687247,-.948,1.301,s*.677,.606,.218,.339,.031)
            .box(0x767d4f,.034,.993,s*1.242,2.697,.183,.143,.032)
            .box(0x403926,.034,.89,s*1.245,2.67,.043,.143);
        for(let j=0;j<5;j++) {
          body.box(j%2?0x68734c:armor,-1.053+j*.521,.947,s*1.309,.494,.279,.032,.012)
              .cyl(iron,-1.144+j*.521,1.022,s*1.331,.03,.023,Z,6);
        }
        for(let x of [-1.161,-.755]) body.box(0x353c27,x,1.316,s*.682,.04,.245,.354);
      }
    }
    body.box(armor,1.511,.805,0,.239,.639,1.184,.043,[0,0,.32])
        .box(trim,1.586,.659,0,.173,.129,1.209,.037,[0,0,.32]);
    for(let j=0;j<7;j++) body.box(seam,1.608,.884,-.323+j*.105,.028,.155,.054,0,[0,0,.32]);
    // The turret sits on a separate bearing. Drive wheels follow the hull
    // while the turret, aerials and barrel can traverse toward another target.
    const traverse=joint(suspension,'traverse');
    body=batch(traverse,.456);
    if(slug){
      // The dome is seated high on a cast race, with a wider shoulder than
      // the engine below it. Keep the gun swivel on the same turret bearing.
      traverse.scale.set(1.036,1.058,1.125);
      traverse.position.y=.039;
      body.cyl(0x313126,0,1.329,0,.834,.127,undefined,26)
          .cyl(0x8e846c,0,1.389,0,.855,.029,undefined,26)
          .cyl(armor,0,1.427,0,.843,.06,undefined,26);
      const lens=batch(traverse,-1),marker=batch(suspension,-1);
      lens.egg(0x4acdf1,.515,2.837,0,.044,.145,.145,16)
          .egg(0xa4ebff,.548,2.855,.016,.021,.108,.094,14)
          .egg(0xfafafa,.563,2.898,.034,.016,.038,.041,10);
      body.hoop(0x151c1a,.493,2.837,0,.181,.021,[0,half,0],24)
          .hoop(trim,.491,2.837,0,.218,.009,[0,half,0],24);
      for(const s of [-1,1]){
        const horn=s*.452;
        hull.egg(armor,1.447,1.032,s*.428,.394,.362,.329,16,.71)
            .cyl(iron,1.767,1.101,horn,.177,.138,X,16)
            .cyl(0x8b7b5a,1.844,1.101,horn,.167,.043,X,16)
            .cyl(soot,1.871,1.101,horn,.134,.024,X,16)
            .hoop(steel,1.884,1.101,horn,.134,.014,[0,half,0],18);
        marker.egg(0xffdb8a,1.888,1.101,horn,.032,.106,.106,12)
              .egg(0xffefc0,1.919,1.124,horn,.015,.062,.074,10)
              .cyl(0xf05427,-1.84,.823,s*.574,.041,.013,X,12);
        // Rounded bonnet, lifting eye, lower sprung bumper, tow shackles.
        hull.link(iron,[1.652,.841,s*.529],[1.722,.41,s*.423],.081,.77,10)
            .hoop(steel,1.73,.527,s*.342,.124,.023,undefined,12)
            .link(steel,[1.198,1.396,s*.872],[1.246,1.594,s*.782],.023)
            .link(steel,[1.246,1.594,s*.782],[1.146,1.62,s*.676],.023)
            .link(steel,[1.146,1.62,s*.676],[1.108,1.425,s*.627],.023);
        const bend=[[-.676,2.344,s*.549],[-.861,2.502,s*.55],[-.978,2.564,s*.565],[-1.082,2.56,s*.59]];
        for(let k=0;k<3;k++) body.link(0x39362e,bend[k],bend[k+1],.061,1.02,10);
        body.link(0x292b27,bend[3],[-1.119,2.561,s*.598],.069,1.03,10);
        // Cast turret yoke with control shafts and a heavy collar.
        body.egg(armor,.601,1.843,s*.446,.362,.399,.244,14,.74)
            .cyl(0x4b4c39,.706,1.789,s*.66,.19,.106,Z,16)
            .cyl(0x746c54,.706,1.789,s*.735,.119,.058,Z,12)
            .cyl(iron,.706,1.789,s*.769,.063,.025,Z,8)
            .link(shadow,[.678,1.648,s*.632],[.611,1.471,s*.671],.066,.917)
            .link(0xae9872,[.612,1.47,s*.675],[.558,1.343,s*.716],.042);
      }
      hull.egg(armor,1.289,1.198,0,.475,.279,.629,16,.73)
          .cyl(iron,1.374,.629,0,.159,1.293,Z,16)
          .cyl(0x59533c,1.794,.538,0,.177,.637,Z,14)
          .box(0x3c392e,1.845,.834,0,.07,.252,.58,.03);
      for(let j=-3;j<=3;j++) hull.box(seam,1.889,.826,j*.076,.037,.157,.032);
      traverse.add(casting('Casting'));
      suspension.add(casting('Drive'));
      body.cyl(iron,-.239,2.539,0,.448,.123,undefined,20)
          .cyl(armor,-.239,2.612,0,.425,.075,undefined,20)
          .cyl(shadow,.082,2.622,0,.295,.117,undefined,16)
          .egg(armor,.019,2.804,0,.308,.29,.293,18,.884)
          .cyl(seam,.207,2.837,0,.276,.211,X,20)
          .cyl(armor,.295,2.837,0,.284,.193,X,20)
          .cyl(iron,.41,2.837,0,.251,.074,X,20)
          .cyl(0xd8b582,.449,2.837,0,.211,.018,X,20)
          .cyl(0x18363d,.468,2.837,0,.192,.024,X,20)
          .egg(0x55aec6,.482,2.837,0,.047,.154,.154,14)
          .egg(0xcef9fa,.512,2.858,.017,.027,.109,.087,10)
          .egg(cream,.532,2.904,.066,.017,.041,.038,8)
          .cyl(shadow,-1.078,1.919,0,.403,.171,X,18)
          .cyl(iron,-1.161,1.919,0,.385,.046,X,18)
          .cyl(armor,-1.199,1.919,0,.349,.062,X,18)
          .cyl(seam,-1.23,1.919,0,.261,.034,X,16);
      hull.cyl(shadow,-1.397,1.307,0,.195,1.626,Z,16)
          .cyl(iron,-1.431,1.313,0,.176,.893,Z,16)
          .cyl(shadow,-1.626,.914,0,.191,1.12,Z,16)
          .box(armor,-1.67,.556,0,.26,.343,1.037,.082);
      hull.cyl(armor,-1.668,.918,0,.204,.892,Z,20)
          .box(iron,-1.849,.585,0,.133,.077,.818,.021)
          .box(shadow,-1.768,.363,0,.173,.111,1.067,.034)
          .box(0x4a4b39,-1.857,.943,0,.039,.123,.391,.019);
      for(let i=0;i<4;i++)hull.box(steel,-1.88,.937,-.115+i*.074,.015,.041,.023);
      for(let i=0;i<18;i++) {
        const ry=.41+.27*random(),rz=-.45+.894*random();
        hull.box(i%2?0x785032:0x9f8968,-1.801,ry,rz,.005,.004+.011*random(),.018+.053*random(),0,[.55*random(),0,0]);
      }
      for(let j=-2;j<=2;j++)body.box(armor,-1.251,1.912+j*.084,0,.038,.042,.478-.025*abs(j));
      for(let j=-4;j<=4;j++)hull.cyl(j%2?iron:seam,-1.434,1.313,j*.078,.191,.048,Z,12);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        body.cyl(iron,-1.239,1.919+.307*cos(a),.307*sin(a),.026,.031,X,6);
      }
      for(const s of [-1,1]){
        body.box(shadow,.093,2.701,s*.264,.116,.36,.064,.027)
            .cyl(trim,.094,2.825,s*.298,.058,.049,Z,12)
            .cyl(iron,.094,2.825,s*.326,.039,.032,Z,8);
        hull.cyl(iron,-1.627,.914,s*.366,.199,.102,Z,16)
            .cyl(armor,-1.628,.914,s*.539,.182,.064,Z,16)
            .cyl(0x3e3d34,-1.668,.918,s*.318,.22,.089,Z,20)
            .cyl(0x8c785c,-1.668,.918,s*.318,.223,.019,Z,20)
            .box(shadow,-1.85,.65,s*.352,.071,.204,.103,.024)
            .cyl(steel,-1.898,.69,s*.354,.036,.044,X,6)
            .cyl(soot,-1.729,.822,s*.57,.109,.153,X,12)
            .cyl(0x9a351d,-1.811,.822,s*.57,.08,.035,X,12)
            .cyl(0xe16b32,-1.832,.822,s*.57,.051,.013,X,12)
            .hoop(iron,-1.829,.372,s*.416,.095,.024,undefined,12);
        body.box(armor,-.383,1.91,s*.898,.471,.589,.196,.085)
            .box(shadow,-.881,2.369,s*.295,.216,.081,.116,.04,[0,0,.412])
            .link(iron,[-.947,2.358,s*.309],[-.991,2.43,s*.271],.029)
            .link(steel,[-.991,2.43,s*.271],[-.991,2.43,0],.026);
        for(let j=0;j<7;j++) {
          const t=.688+j*.299;
          body.cyl(0x575442,.387,1.89+.636*spow(cos(t),.77),s*.848*spow(sin(t),.77),.027,.039,Z,6);
          const y=1.89+.549*spow(cos(t),.77), z=s*.665*spow(sin(t),.77);
          body.cyl(0x433e2d,-.943,y,z,.027,.06,X,6);
        }
        for(let j=0;j<15;j++){
          const x=(random()-.5)*1.07, y=random()*.657+.61;
          hull.box(j%3?0x725238:0xaa9274,x,y,s*1.365,.02+.064*random(),.006+.009*random(),.006,0,[0,0,(random()-.5)*.8]);
        }
        for (const y of [1.77,2.053]) {
          body.cyl(shadow,-.318,y,s*.988,.156,.151,Z,16)
              .cyl(armor,-.318,y,s*1.054,.141,.051,Z,16)
              .cyl(iron,-.318,y,s*1.087,.104,.055,Z,12)
              .cyl(soot,-.318,y,s*1.122,.065,.022,Z,12)
              .cyl(steel,-.318,y,s*1.132,.03,.018,Z,8);
        }
        for(let j=0;j<4;j++)body.cyl(iron,-.617+.207*j,2.609,s*.247,.027,.041,undefined,6);
        for(let i=0;i<16;i++){
          const t=turn*i/16, y=1.89+.653*spow(cos(t),.784), z=.818*spow(sin(t),.784);
          const u=turn*(i+1)/16;
          if(i<8) body.link(0x77715d,[.494,y,s*z],[.494,1.89+.653*spow(cos(u),.784),s*.818*spow(sin(u),.784)],.031,1,6);
        }
        // Stamped rescue chevron on the curved flank.
        for(let i=0;i<2;i++){
          const dx=i?.091:-.091;
          body.box(cream,.179+dx,1.879,s*(.897-dx*.15),.089,.394,.016,0,[0,s*.15,i?-.48:.48])
              .box(0xe6a037,.179+dx*.655,1.907,s*(.911-dx*.095),.117,.213,.015,0,[0,s*.15,i?-.48:.48]);
        }
        body.box(cream,.179,2.054,s*.888,.429,.06,.022,0,[0,s*.15,0])
            .cyl(iron,-.661,2.42,s*.415,.093,.163)
            .cyl(trim,-.661,2.524,s*.415,.063,.077)
            .link(soot,[-.661,2.548,s*.415],[-.956,3.479,s*.496],.022,.29,7);
        for(let j=0;j<5;j++)body.cyl(steel,.384-.166*j,1.563,s*(.832-.05*abs(j-2)),.025,.044,Z,6);
      }
    } else {
      hull.box(armor,1.574,.868,0,.424,.528,1.749,.061,[0,0,.426])
          .box(0x414637,1.711,.671,0,.352,.167,1.659,.039,[0,0,.426]);
      for(const s of [-1,1]){
        hull.box(0x434834,1.345,1.219,s*.646,.251,.188,.276,.021)
            .cyl(iron,1.473,1.238,s*.647,.107,.118,X,12)
            .cyl(0xffdfa3,1.542,1.238,s*.647,.071,.034,X,12)
            .hoop(iron,1.886,.711,s*.586,.094,.025,undefined,10);
        body.link(0x464d35,[.507,1.806,s*.537],[.704,1.73,s*.503],.056,.89)
            .box(0x4e5432,-.715,1.863,s*.415,.432,.111,.139,.036)
            .box(0x43442f,-.097,1.983,s*.362,.178,.088,.089,.024);
      }
      body.cyl(iron,-.303,2.054,0,.342,.059,undefined,16)
          .cyl(armor,-.319,2.096,0,.305,.071,undefined,16)
          .box(soot,-.319,2.151,0,.224,.054,.068,.015)
          .box(0x5c603c,.011,2.124,.255,.21,.22,.086,.022)
          .cyl(soot,.439,2.194,.26,.031,.836,X,10)
          .box(iron,.157,2.182,.26,.418,.094,.136,.014)
          .box(0x444738,.181,2.111,.321,.167,.166,.111,.014);
      body.egg(armor,-.107,1.541,0,1.047,.479,.788,16,.61)
          .cyl(shadow,-.244,1.916,0,.405,.181,undefined,12,.91)
          .cyl(armor,-.244,2.018,0,.358,.09,undefined,12)
          .cyl(0x343c24,-.733,1.954,-.346,.061,.168)
          .link(iron,[-.733,1.989,-.346],[-.838,2.793,-.342],.02,.42);
      for(const s of [-1,1]){
        body.cyl(0x9c3726,.065,1.581,s*.785,.223,.019,Z,20)
            .cyl(0xe5d9ba,.065,1.581,s*.798,.169,.017,Z,16)
            .cyl(0x90301f,.065,1.581,s*.808,.103,.013,Z,14)
            .box(shadow,-.626,1.591,s*.729,.384,.252,.157,.042)
            .box(iron,-.256,1.91,s*.513,.226,.131,.115,.028)
            .box(seam,-.254,1.935,s*.576,.159,.043,.027)
            .link(iron,[.527,1.763,s*.626],[.164,1.961,s*.499],.027);
        hull.cyl(0xbd3932,-1.774,.873,s*.638,.079,.059,X,10);
        for(let j=0;j<4;j++) body.box(trim,-.737+j*.076,1.613,s*.809,.038,.186,.032);
      }
    }
    const barrel=joint(traverse,'aim',.621,slug?1.77:1.5,0),
          recoil=joint(barrel,'recoil'),gun=batch(recoil,.41), reach=slug?1.829:2.029;
    gun.egg(armor,.169,0,0,.351,.421,.421,16,.8)
       .cyl(shadow,.36,0,0,slug?.341:.257,.209,X,18,.94)
       .cyl(trim,.475,0,0,slug?.322:.224,.064,X,18)
       .cyl(iron,.511,0,0,slug?.276:.201,.073,X,18)
       .cyl(shadow,.48,0,0,slug?.245:.185,.395,X,14,.87)
       .cyl(armor,1.071,0,0,slug?.203:.115,1.334,X,14,.82)
       .cyl(trim,.685,0,0,slug?.231:.142,.098,X,14)
       .cyl(iron,reach-.191,0,0,slug?.202:.134,.358,X,14)
       .cyl(armor,reach-.127,0,0,slug?.224:.149,.233,X,14)
       .cyl(black,reach-.006,0,0,slug?.169:.106,.023,X,14)
       .hoop(0x9d8364,reach,0,0,slug?.183:.116,.011,[0,half,0],18);
    for(let j=0;j<8;j++){
      const r=slug?.291:.203;
      gun.cyl(steel,.514,r*cos(j*PI/4),r*sin(j*PI/4),.024,.026,X,6);
    }
    if(slug){
      // Flared howitzer with a recessed dark bore. The machined muzzle
      // crown is visible from the front and during shoulder-camera traverse.
      gun.cyl(armor,.598,0,0,.324,.183,X,24,.964)
         .cyl(0x353329,.714,0,0,.306,.051,X,24)
         .cyl(0x968365,.757,0,0,.31,.042,X,24)
         .cyl(armor,1.057,0,0,.291,.601,X,24,.872)
         .cyl(0x36362f,1.397,0,0,.256,.106,X,24)
         .cyl(0x847962,1.465,0,0,.286,.042,X,24)
         .cyl(0x5b5742,1.62,0,0,.289,.289,X,24,1.05)
         .cyl(0x3b372c,1.773,0,0,.298,.057,X,24)
         .hoop(0x9b8c71,1.805,0,0,.264,.034,[0,half,0],28)
         .cyl(0x121412,1.824,0,0,.225,.027,X,24);
      body.cyl(0x777461,-1.214,1.909,0,.374,.059,X,24)
          .hoop(0x423e30,-1.263,1.919,0,.341,.022,[0,half,0],24);
    }
    patina(hull,.162,1.81,true);
    patina(body,.13,2.49,true);patina(gun,-.19,.264,true);
    joint(recoil,'muzzle',reach,0,0);
  }
  function transmission({wheels,tracks},slug) {
    // Two instance buffers per vehicle. Opposite links share the same path.
    const halfBase=slug?1.152:1.425, r=slug?.638:.475, wheelR=slug?.549:.36;
    const straight=halfBase*2, arc=PI*r, perimeter=2*(straight+arc);
    const wheelCount=wheels.count/2, shoeCount=tracks.count/2;
    const matrix=new T.Matrix4(), reflect=new T.Matrix4().makeRotationY(PI);
    const updatePair=(mesh,i,x,y,a)=>{
      matrix.makeRotationZ(a).setPosition(x,y,slug?.957:.888);
      mesh.setMatrixAt(i,matrix);
      matrix.multiply(reflect).setPosition(x,y,slug?-.957:-.888);
      mesh.setMatrixAt(i+mesh.count/2,matrix);
    };
    let prior=null,distance=0;
    return (t,speed)=>{
      const dt=prior===null?0:Math.min(.1,Math.max(0,t-prior));
      const settled=prior!==null&&(!speed||!dt);
      prior=t;
      if(settled)return;
      distance+=dt*speed*(slug?4.35:.8);
      for(let i=0;i<wheelCount;i++) {
        const x=halfBase*(2*i/(wheelCount-1)-1);
        updatePair(wheels,i,x,r+(slug?.097:(i>0&&i<wheelCount-1?-.028:.028)),-distance/wheelR);
      }
      for(let i=0;i<shoeCount;i++) {
        const q=(distance+i*perimeter/shoeCount)%perimeter;
        const s=q<straight+arc?1:-1, d=s>0?q:q-straight-arc;
        const a=Math.max(0,(d-straight)/r);
        const x=Math.min(d,straight)-halfBase+r*sin(a);
        updatePair(tracks,i,s*x,r+.097+s*r*cos(a),s>0?-a:PI-a);
      }
      wheels.instanceMatrix.needsUpdate=tracks.instanceMatrix.needsUpdate=true;
    };
  }
  function aircraft(root) {
    const hull=joint(root,'body'),a=batch(hull,.409), pilot=batch(hull,.062), lights=batch(hull,-1);
    hull.add(casting('Turbines'));
    const skin=0x606752,hi=0x85876b,trim=0x454c40,rim=0x938c6e;
    // Each pane is a shallow convex patch so reflections roll across the
    // canopy as the aircraft banks. The cabin and its occupants are solid.
    const glassXYZ=[],glassN=[],glassIdx=[];
    function windshield(path,side) {
      const [a,b,c,d]=path.map(p=>V(...p));
      const normal=b.clone().sub(a).cross(d.clone().sub(a)).normalize();
      if(normal.z*side<0)normal.negate();
      const start=glassXYZ.length/3;
      for(let j=0;j<=5;j++)for(let i=0;i<=5;i++){
        const t=i/5,u=j/5;
        const lower=a.clone().lerp(b,t),upper=d.clone().lerp(c,t);
        const U=b.clone().sub(a).lerp(c.clone().sub(d),u);
        const Vv=upper.clone().sub(lower);
        const pos=lower.lerp(upper,u).addScaledVector(normal,.029*sin(PI*t)*sin(PI*u));
        U.addScaledVector(normal,.0911*cos(PI*t)*sin(PI*u));
        Vv.addScaledVector(normal,.0911*sin(PI*t)*cos(PI*u));
        const n=U.cross(Vv).normalize();if(n.dot(normal)<0)n.negate();
        glassXYZ.push(pos.x,pos.y,pos.z);glassN.push(n.x,n.y,n.z);
        if(i&&j){
          const p=start+j*6+i;
          if(side>0)glassIdx.push(p-7,p-6,p,p-7,p,p-1);
          else glassIdx.push(p-7,p,p-6,p-7,p-1,p);
        }
      }
    }
    // The lower nose and cockpit are separate surfaces. The tail tapers off
    // the cabin centreline, leaving the full windscreen visible from below.
    shell(a,skin,[[-1.326,.138,0,.239,.193],[-.987,.042,0,.396,.334],
      [-.686,-.026,0,.503,.49],[-.376,-.055,0,.557,.548],[.209,-.144,0,.561,.371],
      [.701,-.276,0,.56,.322],[1.166,-.292,0,.498,.237],[1.51,-.273,0,.396,.229],
      [1.77,-.257,0,.272,.187],[1.916,-.24,0,.162,.131],[1.961,-.243,0,.075,.077]],22,.84);
    shell(a,skin,[[-3.325,.427,0,.062,.072],[-2.984,.406,0,.115,.124],
        [-2.092,.307,0,.17,.196],[-1.127,.175,0,.262,.268],[-.632,.089,0,.385,.374]],12,.8);
    shell(a,trim,[[-.712,.321,0,.245,.209],[-.321,.414,0,.454,.245],
        [.203,.457,0,.428,.191],[.791,.524,0,.363,.067],[1.144,.468,0,.239,.043]],16,.69);
    a.box(0x202321,.409,.168,0,.066,.617,.919,.018)
     .box(0x292a26,.971,-.094,0,1.093,.13,.892,.048)
     .box(0x191f20,1.337,.012,0,.182,.162,.689,.057,[0,0,-.304])
     .box(0x2e332e,1.221,.09,0,.191,.031,.652,.012);
    for(let j=0;j<7;j++)lights.cyl(j===2||j===4?0xff7043:0x86b7ab,1.181,.047,-.227+.074*j,.019,.032,X,8);
    a.box(skin,.133,.501,0,.663,.46,.603,.104)
     .cyl(trim,.06,.762,0,.206,.132,undefined,16,.81)
     .cyl(iron,.06,.91,0,.071,.31,undefined,12)
     .cyl(soot,.06,.877,0,.155,.042)
     .cyl(steel,.06,.947,0,.121,.027)
     .cyl(iron,.06,1.032,0,.164,.052)
     .cyl(trim,1.596,-.216,0,.105,.344,X,12)
     .egg(0x363e39,1.846,-.238,0,.133,.134,.18,16,.88)
     .egg(trim,1.333,-.482,0,.244,.156,.168,16,.81)
     .cyl(iron,1.526,-.489,0,.089,.283,X,12)
     .cyl(soot,1.735,-.482,0,.051,.196,X,12)
     .cyl(0x514c3e,1.823,-.482,0,.062,.084,X,12)
     .box(skin,-2.748,.368,0,.319,.069,1.071,.024,[0,0,.144]);
    // Swept fin, anti-torque rotor and diagonal tail recognition band.
    const fin=[[-3.272,.262,0],[-2.88,.504,0],[-3.309,1.281,0],[-3.489,1.248,0]];
    function panel(b,c,points,gradient) {
      const off=b.v.length/3;
      const v=V(...points[1]).sub(V(...points[0])).cross(V(...points[3]).sub(V(...points[0]))).normalize();
      if(v.z*points[0][2]<0)v.negate();
      const paint=new T.Color(c);
      for(let j=0;j<4;j++) {
        const [x,y,z]=points[j], shade=gradient?(.45+(j<2?0:1.31)+.109*j):1;
        b.v.push(x,y,z);b.n.push(v.x,v.y,v.z);b.uv.push(x*1.2+z*.3,y);
        b.c.push(paint.r*shade,paint.g*shade,paint.b*shade);
      }
      b.i.push(off,off+1,off+2,off,off+2,off+3,off+2,off+1,off,off+3,off+2,off);
    }
    panel(a,skin,fin);
    a.link(hi,fin[0],fin[3],.037,.72).link(hi,fin[1],fin[2],.049,.62)
     .link(0xe1a833,fin[2],fin[3],.034)
     .link(0xf6c455,[-2.679,.381,0],[-2.56,.373,0],.165,1.06,12)
     .link(soot,[-2.731,.39,0],[-2.675,.38,0],.161,1.03,12)
     .cyl(soot,-3.274,.962,0,.085,.294,Z);
    for(const s of [-1,1]) {
      const P=(x,y,z)=>[x,y,z*s];
      const lower=[P(-.411,-.038,.557),P(.146,-.082,.589),P(.571,-.129,.581),
        P(1.255,-.159,.492),P(1.539,-.134,.362),P(1.801,-.086,0)];
      const upper=[P(-.337,.342,.432),P(.144,.517,.423),P(.516,.528,.413),
        P(1.044,.491,.375),P(1.202,.444,.258),P(1.286,.453,0)];
      for(let j=0;j<5;j++){
        const path=[lower[j],lower[j+1],upper[j+1],upper[j]];
        windshield(path,s);
        a.link(hi,path[0],path[1],.023)
         .link(hi,path[3],path[2],.03)
         .link(j<2?skin:rim,path[0],path[3],j===3?.017:.024);
        const f=path[2], m=path[3];
        panel(a,skin,[m,f,[f[0],f[1]-.003,0],[m[0],m[1]-.003,0]]);
      }
      const seat=s*.213;
      pilot.box(0x27251f,.547,.158,seat,.149,.478,.353,.061,[0,0,-.153])
           .egg(0x535037,.751,.059,seat,.181,.216,.189,12,.75)
           .egg(0xc27d44,.889,.264,seat,.146,.157,.142,14,.76)
           .egg(0x778050,.844,.35,seat,.182,.143,.174,16,.61)
           .egg(0x272e2c,.979,.301,seat,.073,.059,.151,14,.62)
           .egg(0x547183,1.039,.318,seat,.022,.019,.127,10,.72)
           .cyl(0x1b211c,.82,.291,seat+s*.155,.099,.071,Z,14)
           .cyl(0x928261,.82,.291,seat+s*.194,.074,.037,Z,14)
           .link(0x171916,P(.845,.273,.415),P(.971,.185,.351),.014)
           .link(0x171916,P(.968,.182,.351),P(1.028,.178,.274),.014)
           .link(0x978853,P(.758,.143,.338),P(.825,-.031,.284),.029)
           .link(0x5f603d,P(.774,.054,.354),P(1.073,.036,.321),.067,.68)
           .egg(0x513a24,1.101,.04,seat+s*.107,.06,.056,.049,10);
      // Tail stripe, inset inspection panels and turbine pressure lines.
      a.cyl(0x2d3325,-.684,.018,s*.47,.177,.034,Z,16)
       .box(0x3f4236,-.074,-.176,s*.564,.389,.266,.046,.016)
       .box(0x565e4b,-.076,-.167,s*.589,.343,.226,.022,.01)
       .link(0x35392f,P(-1.014,.294,.338),P(-2.673,.482,.116),.026,.73)
       .link(0x89755b,P(.018,.719,.532),P(-.624,.722,.536),.021)
       .link(0x767360,P(-.621,.722,.536),P(-.76,.611,.553),.022)
       .cyl(0x282e2c,-.613,.56,s*.377,.227,.017,X,20)
       .cyl(0x372e27,-.143,.56,s*.377,.216,.021,X,18)
       .cyl(0x837252,.421,.56,s*.377,.072,.046,X,14)
       .cyl(iron,.408,-.438,s*.946,.171,.089,X,14)
       .cyl(0xa16e34,-.127,-.438,s*.946,.159,.046,X,16);
      for(let j=0;j<5;j++) a.box(0x272e2b,-.198+.059*j,-.176,s*.604,.024,.146,.017,0,[0,0,.163]);
      for(let j=0;j<4;j++)a.cyl(iron,-.967+.357*j,.562,s*.424,.149,.027,X,12);
      lights.egg(s>0?0x56d4c3:0xff4335,-.026,-.253,s*1.244,.052,.037,.036,10);
      a.link(iron,P(1.184,-.411,.267),P(1.364,-.434,.269),.059)
       .cyl(0x202626,1.409,-.426,s*.271,.079,.093,X,14);
      lights.cyl(0xffce88,1.459,-.426,s*.271,.049,.009,X,12);
      a.link(hi,lower[5],upper[5],.029)
       .link(trim,P(-.43,-.051,.563),P(-.41,-.409,.506),.018)
       .link(trim,P(.636,-.12,.568),P(.631,-.444,.49),.018)
       .link(hi,P(-.365,-.181,.579),P(-.199,-.184,.581),.019)
       .link(hi,P(.212,-.146,.591),P(.345,-.152,.592),.016)
       .link(rim,P(.764,.421,.449),P(.854,.427,.44),.012)
       .link(0x67734e,P(.623,-.452,.512),P(-.414,-.413,.505),.035)
       .cyl(0xa5422b,-.682,-.056,s*.498,.126,.027,Z,12)
       .cyl(cream,-.682,-.056,s*.516,.079,.014,Z,12)
       .cyl(0xa5422b,-.682,-.056,s*.525,.043,.014,Z,10);
      for(let j=0;j<7;j++) a.cyl(steel,-.32+.141*j,-.403,s*.526,.015,.024,Z,6);
      // Twin turbine pods, fairing seams, exhaust soot, stub wings and launch tubes.
      a.cyl(skin,-.277,.56,s*.377,.216,1.127,X,18,.953)
       .cyl(hi,.232,.56,s*.377,.221,.063,X,16)
       .cyl(0x313127,.313,.56,s*.377,.194,.145,X,16)
       .cyl(iron,.391,.56,s*.377,.166,.034,X,16)
       .cyl(soot,.411,.56,s*.377,.126,.012,X,16)
       .cyl(0xb18c56,-.647,.56,s*.377,.226,.063,X,16)
       .cyl(iron,-.889,.56,s*.377,.17,.168,X,14)
       .cyl(soot,-.981,.56,s*.377,.142,.02,X,14)
       .box(skin,-.035,-.246,s*.758,.493,.076,.918,.029,[s*.057,0,.033])
       .cyl(trim,.169,-.438,s*.946,.154,1.051,X,14)
       .cyl(iron,.653,-.438,s*.946,.159,.082,X,14)
       .cyl(0x242526,.704,-.438,s*.946,.129,.028,X,14);
      for(let i=0;i<5;i++)a.cyl(steel,.727,-.438+.079*sin(i*turn/5),s*.946+.079*cos(i*turn/5),.029,.063,X,7);
      for(const x of [-.536,.809])a.link(trim,P(x,-.432,.354),P(x-.192,-.938,.638),.037,.88);
      a.cyl(0x454942,.114,-.951,s*.627,.043,2.241,X)
       .link(0x454942,P(1.234,-.951,.627),P(1.414,-.912,.628),.043)
       .link(0x454942,P(1.413,-.912,.628),P(1.532,-.798,.628),.043,.77)
       .link(iron,P(-.93,-.95,.627),P(-.776,-.95,.627),.05)
       .egg(s<0?0xc0392d:0xc9b873,-.038,-.262,s*1.212,.062,.036,.036,8);
    }
    const panes=new T.BufferGeometry();
    panes.setAttribute('position',new T.Float32BufferAttribute(glassXYZ,3));
    panes.setAttribute('normal',new T.Float32BufferAttribute(glassN,3));
    panes.setIndex(glassIdx);
    const canopy=new T.Mesh(panes,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 paneNormal,worldPt;
        void main(){
          paneNormal=normalize(mat3(modelMatrix)*normal);
          worldPt=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(worldPt,1.);
        }`,
      fragmentShader:`
        varying vec3 paneNormal,worldPt;
        void main(){
          vec3 n=normalize(paneNormal);
          vec3 v=normalize(cameraPosition-worldPt);
          vec3 r=reflect(-v,n);
          float fres=pow(1.-max(0.,dot(v,n)),3.);
          float glare=pow(max(0.,dot(r,normalize(vec3(-.55,.76,.37)))),46.);
          float horizon=smoothstep(-.09,.15,r.y);
          vec3 tint=mix(vec3(.012,.026,.036),vec3(.09,.158,.211),horizon);
          tint+=vec3(.28,.35,.36)*pow(max(0.,1.-abs(r.y-.269)),7.);
          tint+=vec3(.62,.51,.37)*glare;
          gl_FragColor=vec4(tint,clamp(.27+fres*.58+glare*.36,.2,.92));
        }`
    }));
    hull.add(canopy);
    const rotor=joint(hull,'rotor',.06,1.081,0), rotorMesh=batch(rotor,.31);
    const tail=joint(hull,'tail',-3.274,.962,.151), tailMesh=batch(tail,.37);
    for(const s of [-1,1]) {
      rotorMesh.box(iron,.332*s,0,0,.53,.044,.093)
               .box(iron,0,0,.332*s,.093,.044,.533)
               .box(0x5d5e56,.746*s,0,0,.538,.01,.075,0,[.026,0,0])
               .box(0x5d5e56,0,0,.746*s,.075,.01,.538,0,[0,0,-.026]);
      tailMesh.box(soot,.254*s,0,0,.511,.068,.027)
              .box(brass,.466*s,0,.002,.067,.073,.031);
    }
    rotorMesh.cyl(steel,0,.034,0,.128,.074);
    tailMesh.cyl(steel,0,0,0,.061,.176,Z);
    function rotorSweep(target,radius,blades,axis) {
      // Alpha falls off both angularly and radially behind each moving blade.
      const points=[],rgba=[],triangles=[];
      for(let k=0;k<blades;k++)for(let j=0;j<15;j++){
        const t=j/14,theta=k*turn/blades+(t-.29)*.491;
        const base=points.length/3;
        for(let i=0;i<4;i++){
          const r=[.135,.32,.948,1][i]*radius;
          points.push(cos(theta)*r,sin(theta)*r,0);
          const weight=Math.max(0,1-Math.abs(t-.29)/(t<.29?.29:.71));
          rgba.push(i===3?.71:.054,i===3?.603:.056,i===3?.357:.049,weight*[.19,.872,.515,.411][i]);
          if(i&&j)triangles.push(base+i-5,base+i-4,base+i,base+i-5,base+i,base+i-1);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));g.setIndex(triangles);
      const blur=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
      blur.rotation.x=axis;target.add(blur);
    }
    rotorSweep(rotor,3.089,4,half);
    rotorSweep(tail,.518,2,0);
    patina(a,-.97,.59,true);
    joint(hull,'muzzle',1.865,-.482,0);
  }
  function bunker(root) {
    root.add(casting('Fort'));
    const b=batch(root,.169),slab=0x797365,rock=0x69665b,lip=0x928c7e,groove=0x443e36;
    function pour(color,y,height,r,bevel,clip=.295) {
      // Eight planar pours with sloping shoulders and chamfered corners.
      const t=r*(1-clip), contour=[[r,t],[t,r],[-t,r],[-r,t],[-r,-t],[-t,-r],[t,-r],[r,-t]];
      const pos=[],idx=[];
      for(let i=0;i<8;i++) {
        const [x,z]=contour[i], [u,v]=contour[(i+1)%8], a=pos.length/3;
        pos.push(x,y,z,x*bevel,y+height,z*bevel,u*bevel,y+height,v*bevel,u,y,v);
        idx.push(a,a+1,a+2,a,a+2,a+3);
        pos.push(0,y+height,0,u*bevel,y+height,v*bevel,x*bevel,y+height,z*bevel);
        idx.push(a+4,a+5,a+6);
        pos.push(0,y,0,x,y,z,u,y,v);
        idx.push(a+7,a+8,a+9);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
      g.computeVertexNormals();b.put(g,color,0,0,0,1,1,1);
    }
    pour(rock,0,.266,1.754,.995);
    pour(0x625f52,.262,.048,1.731,.991);
    pour(slab,.308,.724,1.714,.966);
    pour(lip,1.028,.066,1.675,.983);
    pour(0x26231f,1.092,.473,1.238,1);
    pour(groove,1.518,.071,1.734,1);
    pour(rock,1.585,.407,1.775,1);
    pour(0x898476,1.985,.049,1.781,1);
    pour(lip,2.033,.254,1.784,.887);
    // Pour seams, runoff below the vents, oil around the inspection hatch,
    // crumbling aggregate and small fragments are visible in the high cameras.
    const roofOff=b.v.length/3, radius=1.784*.887, sections=32;
    for(let row=0;row<=sections;row++){
      const z=radius*(row*2/sections-1),edge=Math.min(radius,radius*1.705-abs(z));
      for(let col=0;col<=sections;col++){
        const x=edge*(col*2/sections-1), p=roofOff+row*(sections+1)+col;
        const hatch=Math.hypot(x+.542,z+.176);
        const vent=Math.hypot(Math.max(0,abs(x-.662)-.339),Math.max(0,abs(abs(z)-.823)-.203));
        const noise=sin(x*3.178+1.063*cos(z*6.813))*cos(z*3.065);
        const grime=Math.min(1,.33*Math.exp(-vent*5)+.54*Math.exp(-abs(hatch-.42)*7)+
          .26*Math.exp(-(edge-abs(x))*11)+.147*noise+.12*random());
        const tone=Math.max(.099,.878-grime+.084*sin(x*34+sin(z*8))*cos(z*18));
        b.v.push(x,2.295+.005*random(),z); b.n.push(0,1,0);b.uv.push(x*.642,z*.642);
        b.c.push(.261*tone,.235*tone,.192*tone);
        if(row&&col) b.i.push(p-sections-2,p-1,p,p-sections-2,p,p-sections-1);
      }
    }
    const damage=[[1.58,.18],[1.26,.33],[1.13,.216],[.92,.375],[.63,.301],[.466,.479]];
    for(let i=1;i<damage.length;i++){
      const [x,z]=damage[i-1],[u,v]=damage[i];
      b.link(0x36342c,[x,2.301,z],[u,2.302,v],.018,.79,5);
      if(i%2===0)b.link(0x524e40,[x,2.303,z],[x-.066,2.304,z-.171],.013,.63,5);
    }
    for(let i=0;i<42;i++){
      const x=-1.218+2.449*random(),z=-1.327+2.677*random(),r=.011+random()**2*.068;
      b.cyl(i%2?0x776e58:0x625b4e,x,2.303,z,r,.012,undefined,6);
      if(i%3===0)b.egg(i%2?0x857968:0x675f51,x+.017,2.314,z,r*.72,.026,r*.51,5,.71);
    }
    for(const [x,z] of [[-.99,.726],[-.687,.955],[.404,-.268],[.918,.154]]){
      b.cyl(0x4d493f,x,2.304,z,.101,.016,undefined,8)
       .cyl(0x302f29,x,2.317,z,.052,.016,undefined,8);
      for(let j=0;j<3;j++)b.egg(0x534f44,x+.107*cos(j*2.1),2.311,z+.09*sin(j*2.1),.038,.032,.054,6);
    }
    b.cyl(0x302f2a,-.542,2.319,-.176,.494,.041,undefined,20)
     .hoop(0x675742,-.542,2.384,-.176,.434,.018,[half,0,0],24)
     .box(0x4d5046,-1.123,2.357,-.228,.149,.099,.375,.024)
     .cyl(0x564d3d,-1.12,2.402,-.229,.053,.351,Z,10)
     .box(0x514c42,-1.199,2.349,.842,.259,.099,.264,.029)
     .cyl(iron,-1.196,2.436,.844,.089,.118,undefined,10)
     .link(0x302d27,[-1.196,2.464,.844],[-1.298,3.38,.821],.021,.36,7);
    // Recessed slit with steel sill, overhanging slab and corner pillars.
    b.box(0x332f29,1.607,1.079,0,.171,.083,1.956,.027)
     .box(soot,1.537,1.496,0,.268,.069,2.114,.019)
     .box(0x574e41,1.519,1.124,0,.143,.075,1.679)
     .cyl(iron,-.542,2.312,-.176,.471,.074,undefined,16)
     .cyl(0x746b56,-.542,2.367,-.176,.415,.057,undefined,16)
     .box(iron,-.542,2.484,-.176,.304,.044,.051);
    for(let j=0;j<10;j++){
      const a=turn*j/10;
      b.cyl(0x36382f,-.542+.354*cos(a),2.404,-.176+.354*sin(a),.027,.028,undefined,6);
    }
    for(const s of [-1,1]){
      b.box(iron,-.542+s*.14,2.438,-.176,.047,.103,.057)
       .box(0x444338,.662,2.301,s*.823,.688,.027,.411,.012)
       .hoop(iron,-1.154,2.293,s*.968,.112,.027,undefined,12)
       .box(slab,-.551,1.289,s*1.364,1.229,.692,.561,.054)
       .box(rock,1.517,1.289,s*1.111,.221,.632,.219,.029)
       .box(slab,1.31,1.282,s*1.312,.297,.631,.683,.041,[0,-s*PI/4,0])
       .box(groove,-.417,.886,s*1.7,1.132,1.769,.177,.044)
       .box(0x615d4e,-.417,.848,s*1.786,.921,1.662,.072,.022)
       .box(soot,-.417,1.367,s*1.826,.557,.172,.025)
       .box(0x989179,-.417,1.478,s*1.837,.635,.035,.035)
       .box(groove,-.094,.926,s*1.84,.062,.28,.042)
       .box(iron,-.166,.961,s*1.862,.193,.036,.061)
       .box(0x853d2a,.482,1.797,s*1.783,.363,.274,.018)
       .box(cream,.482,1.797,s*1.796,.103,.103,.013,0,[0,0,.76]);
      for(let j=0;j<7;j++) b.box(0x777361,.392+.09*j,2.331,s*.823,.048,.049,.378,.014,[0,0,.377]);
      b.box(0x3e3b32,.66,2.307,s*.823,.684,.016,.414)
       .box(0x4e4a40,-.183,2.304,s*1.465,1.889,.016,.026)
       .cyl(0x34342d,1.21,2.36,s*1.054,.077,.136,undefined,10)
       .cyl(0x7d6d54,1.21,2.44,s*1.054,.092,.032,undefined,10);
      for(let j=0;j<4;j++)b.box(0x544e43,.793-j*.572,2.311,s*1.465,.054,.022,.061);
      for(let j=0;j<4;j++) b.box(0x262721,-.42,.284+.077*j,s*1.833,.574,.031,.033);
      for(let j=0;j<7;j++) b.cyl(iron,-1.062+.349*j,1.693,s*1.781,.027,.035,Z,6);
      for(let j=0;j<3;j++)b.cyl(iron,-.824,.321+.492*j,s*1.846,.041,.038,Z,7);
      const crack=[[1.672,1.024,s*.697],[1.67,.929,s*.763],[1.685,.791,s*.716],[1.7,.663,s*.866],[1.707,.519,s*.845],[1.713,.392,s*1.041],[1.723,.251,s*1.007]];
      if(s<0) for(const point of crack) point[2]+=.35+.12*random();
      for(let j=1;j<crack.length;j++)b.link(groove,crack[j-1],crack[j],.016,.671,6);
      for(let i=0;i<12;i++) {
        const x=1.431*random()-.473, y=1.631+random()*.344, r=.01+.038*random();
        b.cyl(rock,x,y,s*1.779,r*1.44,.012,Z,6).cyl(groove,x+.003,y,s*1.789,r,.018,Z,7);
      }
      for(let j=0;j<3;j++)for(let k=0;k<3;k++) {
        const x=.239+.604*j+.168*(k%2), z=1.897-Math.max(0,x-1.129)*.87-.051*k;
        const angle=s*Math.max(0,x-1.071)*1.573,h=[0x8d7753,0xb59b70,0xa2885e,0x978058][(j*3+k)%4];
        b.egg(h,x,.116+k*.206,s*z,.352,.154,.253,10,.67,[s*.029,angle,.038*(j-1)]);
      }
    }
    for(let i=0;i<19;i++){
      const z=-1.11+2.22*random(),y=1.643+.279*random(),r=.006+.027*random();
      b.cyl(0x564e44,1.777,y,z,r,.009,X,7);
    }
    b.box(0x4f4639,1.786,1.824,0,.028,.303,.613,.014)
     .box(0x8d3324,1.804,1.824,0,.021,.251,.569)
     .box(0xd4bc82,1.817,1.824,0,.016,.133,.133,0,[.785,0,0]);
    // Mantlet and embrasure surround the gun's trunnion. The muzzle pivots
    // from inside the shield rather than hovering above the concrete sill.
    b.box(0x2c2c26,1.422,1.296,0,.427,.419,.974,.049)
     .box(0x59584a,1.603,1.308,0,.139,.416,.678,.043)
     .cyl(0x34342d,1.673,1.304,0,.183,.156,X,16)
     .cyl(iron,1.746,1.304,0,.161,.068,X,16);
    for(const s of [-1,1]) {
      b.box(0x423b2e,1.649,1.297,s*.331,.115,.417,.081,.023);
      for(const j of [-1,1]) b.cyl(0x9a8869,1.715,1.301+j*.131,s*.325,.028,.024,X,6);
    }
    const aim=joint(root,'aim',1.682,1.304,0),gun=batch(aim,.441);
    gun.cyl(soot,.331,0,0,.059,.659,X)
       .cyl(iron,.174,0,0,.094,.282,X)
       .cyl(0x292b29,.573,0,0,.087,.204,X,14)
       .cyl(black,.678,0,0,.059,.022,X,12)
       .box(soot,.439,.071,0,.047,.102,.043);
    for(let j=0;j<5;j++)gun.cyl(0x32302b,.089+j*.052,0,0,.106,.023,X,12);
    patina(b,.083,2.22,false);
    joint(aim,'muzzle',.689,0,0);
  }
  function crate(root, medical=false) {
    const ch=batch(root,.39), mark=batch(root,-1);
    ch.box(0x4e584d,0,.422,0,.8,.819,.8,.064)
      .box(0x242b27,0,.62,0,.842,.091,.839,.04)
      .box(0x505849,0,.75,0,.859,.183,.859,.059)
      .box(0x41483b,0,.089,0,.849,.142,.85,.049)
      .box(0x9d916d,0,.845,0,.525,.034,.525,.014)
      .box(0x433d32,0,.865,0,.478,.022,.478,.011);
    for(const s of [-1,1]){
      for(const t of [-1,1]) {
        ch.box(0x988262,s*.349,.426,t*.348,.116,.808,.114,.023);
        for(const j of [.107,.731]) ch.box(0xc5ae82,s*.351,j,t*.348,.2,.202,.203,.035);
        for(const j of [.216,.587]) {
          ch.cyl(iron,s*.35,j,t*.408,.032,.026,Z,6)
            .cyl(iron,t*.408,j,s*.35,.032,.026,X,6);
        }
        ch.box(iron,s*.246,.675,t*.397,.072,.261,.083,.018)
          .box(iron,t*.397,.675,s*.246,.083,.261,.072,.018)
          .box(steel,s*.246,.669,t*.436,.047,.101,.031)
          .box(steel,t*.436,.669,s*.246,.031,.101,.047);
      }
      ch.box(0x262d2a,s*.405,.398,0,.031,.42,.411,.013)
        .box(0x262d2a,0,.398,s*.405,.411,.42,.031,.013);
      if(medical){
        // White enamel panels and a green cross on all four sides.
        ch.box(0xfffaf0,s*.425,.398,0,.04,.45,.45)
          .box(0xfffaf0,0,.398,s*.425,.45,.45,.04);
        mark.box(0x00ab50,s*.451,.398,0,.02,.36,.133)
          .box(0x00ab50,s*.451,.398,0,.02,.133,.36)
          .box(0x00ab50,0,.398,s*.451,.133,.36,.02)
          .box(0x00ab50,0,.398,s*.451,.36,.133,.02);
        continue;
      }
      for(const x of [-.127,.127]) {
        mark.box(0xffd664,s*.425,.398,x,.045,.316,.076)
            .box(0xffd664,x,.398,s*.425,.076,.316,.045);
      }
      mark.box(0xffd057,s*.425,.398,0,.045,.074,.271)
          .box(0xffd057,0,.398,s*.425,.271,.074,.045)
          .box(0xffc638,s*.119,.885,0,.057,.016,.34)
          .box(0xffdd68,s*.434,.761,0,.017,.024,.341)
          .box(0xffdd68,0,.761,s*.434,.341,.024,.017);
    }
    if(medical){
      ch.box(0xfffaf0,0,.884,0,.51,.02,.51);
      mark.box(0x00ab50,0,.9,0,.14,.02,.41).box(0x00ab50,0,.9,0,.41,.02,.14);
    }else mark.box(0xffc638,0,.885,0,.241,.016,.064);
    patina(ch,.026,.796,true);
  }
  // Forged edges pick up a narrow warm highlight. Darker lower surfaces and
  // occasional chips are baked on the vertices, in addition to surface grain.
  function patina(b,base,top,chips) {
    for(let i=0;i<b.c.length;i+=3) {
      const y=Math.min(1,Math.max(0,(b.v[i+1]-base)/(top-base)));
      const edge=Math.abs(b.n[i+1]);
      const aged=.63+.38*y+.116*edge;
      const wear=chips && edge>.25 && edge<.98 && random()<.127 ? .065*random():0;
      b.c[i]=b.c[i]*aged+wear;
      b.c[i+1]=b.c[i+1]*aged+wear*.83;
      b.c[i+2]=b.c[i+2]*aged+wear*.62;
    }
  }
  // Sweep elliptical sections along a curved centreline. Used for the hand,
  // cast housings, engine nacelles, aircraft skin and longitudinal armour.
  function shell(b,color,rows,count=16,power=1,reference=[0,0,1]) {
    const verts=[],inds=[],tangent=V(),side=V(),upward=V(),cross=V(...reference);
    for(let i=0;i<rows.length;i++){
      const [x,y,z,width,height]=rows[i],p=rows[Math.max(i-1,0)],n=rows[Math.min(i+1,rows.length-1)];
      tangent.set(n[0]-p[0],n[1]-p[1],n[2]-p[2]).normalize();
      upward.crossVectors(cross,tangent).normalize();
      side.crossVectors(tangent,upward).normalize();
      for(let j=0;j<count;j++){
        const a=turn*j/count, u=width*spow(cos(a),power), v=height*spow(sin(a),power);
        verts.push(x+side.x*u+upward.x*v,y+side.y*u+upward.y*v,z+side.z*u+upward.z*v);
        if(i){
          const a0=(i-1)*count+j,a1=(i-1)*count+(j+1)%count;
          inds.push(a0,a0+count,a1,a1,a0+count,a1+count);
        }
      }
    }
    for(let i=1;i<count-1;i++){
      const offset=(rows.length-1)*count;
      inds.push(0,i,i+1,offset,offset+i+1,offset+i);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setIndex(inds);g.computeVertexNormals();
    b.put(g,color,0,0,0,1,1,1);
    return b;
  }
  function barrelJacket() {
    // Open bores with a rolled, exposed steel lip and a recessed dark inner tube.
    const position=[],normal=[],index=[],R=.054,cells=8;
    for(let row=0;row<7;row++)for(let az=0;az<cells;az++){
      const start=position.length/3;
      for(let j=0;j<16;j++) {
        const a=PI/4+turn*j/16, x=cos(a),y=sin(a), d=Math.max(abs(x),abs(y));
        for(let k=0;k<4;k++) {
          const t=turn*az/cells+(k===0?PI/cells*x/d:(k===1?.315:.277)*x);
          const r=k===3?.045:k===2?.052:R,u=sin(t),v=cos(t);
          position.push(u*r,v*r,-.499-.054*row+(k===0?.027*y/d:(k===1?.0198:.0175)*y));
          if(k===3) normal.push(-v*x,u*x,-y);
          else if(k===2) normal.push((u-v*x)*.707,(v+u*x)*.707,-y*.707);
          else normal.push(u,v,0);
        }
        const p=start+j*4,q=start+(j+1)%16*4;
        for(let k=0;k<3;k++)index.push(p+k,p+k+1,q+k+1,p+k,q+k+1,q+k);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    g.setIndex(index);return g;
  }
  function firstPerson(root) {
    const mount=joint(root,'mount',.266,-.222,-.24);
    mount.rotation.set(.119,.139,-.032);
    const rig=joint(mount,'receiver',.036,.016,-.147);
    rig.rotation.set(-.085,.008,-.038);
    const moving=joint(rig,'recoil'), b=batch(moving,.622),
          a=batch(joint(rig,'grip',-.025,.016,-.014),.112);
    joint(a.node,'palm',-.025,-.016,-.535);
    const oxide=0x292c2c,worn=0x918879,metal=0x53595a,dark=0x353a3d,
          edge=0xb9ab94,stock=0x744626,brassCase=0xc08e44, leather=0x583827;
    // Receiver walls, removable feed cover, pinned top rail, wood stock socket.
    b.box(dark,0,-.002,-.176,.132,.139,.451,.012)
     .box(oxide,0,-.059,-.142,.141,.059,.388,.006)
     .box(metal,0,.045,-.173,.139,.053,.439,.007)
     .box(0x252a29,0,.074,-.167,.134,.009,.396,.002)
     .box(0x64696a,0,.084,-.183,.135,.019,.427,.006)
     .box(oxide,0,.096,-.233,.089,.011,.237,.003)
     .box(metal,0,.105,-.234,.075,.018,.218,.004)
     .box(0x212321,0,.114,-.237,.044,.003,.193)
     .box(0x717474,0,.018,.043,.144,.147,.036,.014)
     .box(0x3c3c38,0,.013,.061,.139,.142,.018,.009)
     .cyl(oxide,0,.002,.089,.069,.047,Z,24)
     .cyl(metal,0,.002,.111,.065,.016,Z,22);
    shell(b,0x794221,[[0,.004,.112,.059,.064],[0,.003,.144,.061,.067],
      [0,.001,.21,.074,.071],[0,-.006,.288,.077,.081],
      [0,-.014,.403,.091,.089]],24,.85,[1,0,0]);
    for(let i=0;i<3;i++) b.cyl(i===1?oxide:worn,0,.002,.079+i*.008,.07,.005,Z,24);
    // Stain and grain are vertex color on the wood itself. There are no free
    // strips above its curved surface when recoil exposes the shoulder stock.
    for(let i=b.v.length-5*24*3;i<b.v.length;i+=3){
      const theta=Math.atan2(b.v[i+1],b.v[i]),z=b.v[i+2];
      const grain=.99+.18*sin(theta*7+z*.827)+.11*cos(theta*11+z*.92);
      for(let j=0;j<3;j++)b.c[i+j]*=grain;
    }
    for(let j=0;j<9;j++){
      const z=-.148-.022*j;
      b.box(j===0?edge:metal,0,.118,z,.069,.011,.011,.002)
       .box(worn,0,.124,z+.004,.062,.002,.0014);
    }
    for(const s of [-1,1]){
      b.box(worn,s*.067,.078,-.193,.003,.003,.39)
       .box(0x1c2122,s*.069,.007,-.093,.004,.014,.239)
       .box(0x626464,s*.068,-.042,-.115,.006,.011,.245,.002)
       .box(0x353939,s*.046,.099,-.048,.022,.032,.102,.004)
       .box(0x676862,s*.046,.113,-.051,.017,.026,.084,.006,[.127,0,0])
       .cyl(0x414448,s*.046,.123,-.031,.031,.018,X,22)
       .cyl(oxide,s*.057,.124,-.031,.022,.008,X,22)
       .cyl(worn,s*.063,.124,-.031,.017,.011,X,18)
       .cyl(0x5b554b,s*.071,.124,-.031,.011,.009,X,18)
       .box(soot,s*.076,.124,-.031,.002,.003,.017,0,[.26,0,0])
       .hoop(0x999181,s*.055,.123,-.031,.027,.0018,[0,half,0],24);
      for(let j=0;j<12;j++){
        const a=turn*j/12;
        b.cyl(iron,s*.064,.124+.0174*cos(a),-.031+.0174*sin(a),.0018,.011,X,5);
      }
      for(let i=0;i<5;i++) {
        const z=.017-i*.089;
        b.cyl(oxide,s*.07,.043,z,.009,.005,X,12)
         .cyl(worn,s*.074,.043,z,.006,.005,X,12)
         .box(soot,s*.077,.043,z,.001,.0021,.008,0,[.68,0,0]);
      }
      // Small chips on the raised edges of the cover, pin heads and cut rails.
      for(let i=0;i<26;i++) {
        const z=-.39+.401*random();
        b.box(random()<.4?0x846142:0xab9c81,s*.0676,.085+random()*.006,z,.0015,.0016,.001+random()*.014,0,[random()*.18,0,0]);
      }
    }
    b.box(metal,0,.097,-.044,.092,.016,.06,.004)
     .box(oxide,0,.106,-.044,.064,.008,.025,.003)
     .cyl(iron,0,.119,-.031,.009,.082,X,12)
     .cyl(0x30312d,0,.119,-.031,.013,.029,X,16)
     .hoop(0x272c2c,0,.14,-.032,.012,.005,undefined,20)
     .hoop(worn,0,.14,-.027,.012,.0013,undefined,20)
     .box(iron,0,.127,-.029,.017,.011,.01);
    // Breech-cover hinge, retaining brackets, extractor and selector lever.
    b.box(0x242826,0,.094,.012,.094,.011,.046,.003)
     .cyl(0x686b66,0,.105,.011,.009,.118,X,16)
     .box(0x42484a,0,.104,.025,.049,.014,.016,.004)
     .box(0x262624,-.075,-.008,-.183,.007,.059,.101,.003)
     .box(0x727069,-.081,.014,-.183,.009,.008,.108)
     .box(0x171914,-.082,-.003,-.184,.007,.018,.084)
     .box(0x967442,-.087,-.004,-.186,.003,.009,.063)
     .cyl(0x515453,-.076,-.01,-.026,.024,.017,X,16)
     .cyl(oxide,-.088,-.01,-.026,.016,.008,X,16)
     .cyl(worn,-.096,-.01,-.026,.01,.011,X,12)
     .link(0x434647,[-.093,-.011,-.026],[-.105,-.033,.036],.009,1.087,12)
     .egg(0x656355,-.107,-.034,.036,.01,.014,.018,10);
    for(let i=-1;i<=1;i++)b.cyl(oxide,i*.037,.105,.011,.011,.013,X,16);
    for(const s of [-1,1]){
      b.cyl(soot,s*.059,.105,.011,.008,.006,X,12)
       .box(iron,s*.057,.066,.069,.014,.014,.008,.002)
       .cyl(0xc2ac83,s*.057,.066,.074,.005,.004,Z,8);
    }
    // Cooling shroud, tapered front ferrule, iron sight, lower wooden handguard.
    b.cyl(oxide,0,.011,-.414,.07,.066,Z,22)
     .cyl(metal,0,.011,-.444,.064,.038,Z,24)
     .cyl(worn,0,.011,-.463,.061,.018,Z,24)
     .cyl(0x101314,0,.011,-.664,.041,.469,Z,28)
     .put(barrelJacket(),0x877f73,0,.011,0,1,1,1)
     .cyl(0x766c60,0,.011,-.859,.054,.021,Z,24)
     .cyl(oxide,0,.011,-.899,.039,.078,Z,24)
     .cyl(metal,0,.011,-.948,.046,.062,Z,24)
     .cyl(worn,0,.011,-.975,.047,.007,Z,24)
     .cyl(0x573420,0,-.052,-.558,.056,.278,Z,16)
     .box(stock,0,-.067,-.554,.14,.079,.281,.018)
     .cyl(oxide,0,-.064,-.697,.065,.025,Z,18);
    for(let i=0;i<6;i++) b.box(0x472811,-.07,-.058,-.47-.032*i,.004,.036,.011,.002);
    b.box(oxide,0,.08,-.859,.034,.059,.044,.008)
     .hoop(0x373635,0,.124,-.86,.034,.0078,undefined,28)
     .hoop(worn,0,.124,-.854,.033,.0022,undefined,28)
     .box(black,0,.106,-.859,.007,.034,.008)
     .box(0xffcc6c,0,.123,-.859,.006,.005,.008);
    // Charging handle with a fluted cap, linked rounds and stamped drum.
    b.cyl(oxide,-.094,.013,-.111,.009,.065,X,16)
     .cyl(0x505555,-.128,.013,-.111,.016,.039,X,18)
     .cyl(worn,-.148,.013,-.111,.014,.004,X,18)
     .cyl(oxide,-.152,.013,-.111,.009,.005,X,18);
    for(let i=0;i<15;i++) b.cyl(iron,-.128,.013+.0155*cos(turn*i/15),-.111+.0155*sin(turn*i/15),.0017,.034,X,5);
    b.box(oxide,-.079,.013,-.318,.046,.068,.153,.006)
     .box(0x62615b,-.086,.049,-.322,.055,.011,.153,.003)
     .box(oxide,-.078,-.091,-.298,.142,.09,.101,.01)
     .cyl(dark,-.075,-.197,-.281,.122,.12,Z,32)
     .cyl(0x131719,-.075,-.197,-.219,.111,.01,Z,32)
     .cyl(iron,-.075,-.197,-.211,.098,.012,Z,32)
     .cyl(oxide,-.075,-.197,-.201,.072,.012,Z,26)
     .cyl(metal,-.075,-.197,-.195,.034,.015,Z,22);
    for(const r of [.112,.089,.054]) b.hoop(0x6e6e61,-.075,-.197,-.196,r,.003,undefined,28);
    // A linked belt sags from the feed slot into the top of the drum.
    moving.add(casting('Feed'));
    const skin=0xce8656,wrinkle=0x30231e,stitch=0x967451;
    // Continuous forearm through the wrist. Wrist wraps overlap the rolled sleeve.
    shell(a,skin,[[-.493,-.195,-.055,.096,.099],[-.408,-.164,-.154,.103,.093],[-.372,-.148,-.21,.09,.085],[-.306,-.13,-.296,.072,.065],[-.235,-.112,-.386,.068,.055]],18);
    shell(a,0x71634a,[[-.594,-.234,.064,.132,.126],[-.463,-.182,-.086,.117,.113],[-.458,-.177,-.103,.131,.117],[-.415,-.17,-.14,.122,.113],[-.411,-.168,-.148,.107,.107]],16,.88);
    for(let i=0;i<6;i++){
      const x=-.322+i*.013,y=-.129+i*.003,z=-.273-i*.015;
      const r=[.081,.078,.082,.079,.081,.077][i];
      a.link([0x42271d,0x5e3627,0x842622,0x722623,0x9b3827,0x57271f][i],
         [x,y,z],[x+.021,y+.004,z-.018],r,.993,28);
    }
    shell(a,0x473124,[[-.257,-.113,-.34,.071,.067],[-.225,-.102,-.398,.066,.063],[-.182,-.085,-.455,.079,.071],[-.135,-.079,-.507,.083,.069],[-.085,-.066,-.544,.079,.067],[-.048,-.065,-.571,.062,.059]],18,.83);
    a.egg(0x34241e,-.165,-.023,-.473,.084,.023,.062,20,.71,[.17,.71,.112])
     .egg(0x654534,-.161,-.015,-.476,.079,.016,.058,20,.73,[.17,.71,.112])
     .link(wrinkle,[-.253,-.113,-.351],[-.233,-.104,-.383],.075,1,18)
     .link(0x825339,[-.245,-.111,-.368],[-.239,-.107,-.374],.076,1,18)
     .link(wrinkle,[-.221,-.101,-.407],[-.213,-.099,-.416],.071,1,18)
     .link(0x623c29,[-.215,-.099,-.413],[-.21,-.098,-.419],.071,1,18);
    for(let j=0;j<3;j++){
      const x=-.153+j*.023,z=-.547+j*.016;
      a.egg(0x3b2921,x,-.044,z,.027,.031,.044,12,.82,[.114,-.529,0])
       .egg(0x624431,x,-.037,z,.023,.029,.042,12,.85,[.114,-.529,0]);
    }
    // Thumb bends against the forestock. Visible fingernail and stitched padding.
    a.egg(0x593928,-.097,-.033,-.506,.047,.041,.086,14,.8,[.116,-.175,.127])
     .link(0x39241b,[-.095,-.021,-.526],[-.082,-.014,-.566],.038,.83,14)
     .link(skin,[-.084,-.014,-.555],[-.063,-.008,-.6],.029,.87,14)
     .egg(skin,-.059,-.007,-.603,.027,.027,.037,14,.78,[0,-.401,0])
     .egg(0xe5ab7e,-.062,.016,-.598,.015,.006,.022,10,.72,[0,-.441,.18]);
    for(let i=0;i<4;i++){
      const z=-.466-i*.045;
      a.link(0x4f3526,[-.099,-.111,z-.024],[.032,-.13,z],.031,.87,10)
       .link(0x73523b,[.031,-.129,z],[.079,-.098,z],.026,.901,10)
       .link(skin,[.078,-.101,z],[.083,-.051,z],.022,.95,10)
       .egg(skin,.076,-.048,z,.022,.025,.02,10,.8);
    }
    // Stitch positions sample the actual superellipsoid used for the knuckle
    // pad. A flush border and fine thread move together as the wrist rocks.
    const border=new T.Quaternion().setFromEuler(new T.Euler(.17,.71,.112));
    const pointOnPad=(t,r=.777)=>{
      const k=pow(1-pow(r,2/.73),.73*.5);
      return V(.079*r*spow(cos(t),.73),.016*k,.058*r*spow(sin(t),.73))
        .applyQuaternion(border).add(V(-.161,-.0148,-.476)).toArray();
    };
    for(let j=0;j<36;j++) {
      const u=turn*j/36;
      a.link(wrinkle,pointOnPad(u,.917),pointOnPad(u+turn/36,.917),.0015,1,5)
       .link(0xcda37a,pointOnPad(u),pointOnPad(u+.104),.0009,1,5);
    }
    // Right hand behind the receiver, fingers curled over the pistol grip.
    const trigger=batch(joint(rig,'trigger',-.025,.016,-.014),.112);
    trigger.box(stock,.012,-.121,-.074,.067,.168,.078,.012,[.28,0,0])
     .egg(0x67432f,.079,-.107,-.049,.081,.074,.092,16,.76)
     .link(leather,[.079,-.104,-.081],[.164,-.172,.045],.07,1.07,14);
    for(let j=0;j<3;j++){
      const y=-.089-.029*j;
      trigger.link(0xb76e48,[.039,y,-.117],[-.018,y-.004,-.119],.016,.96,12)
       .egg(skin,-.026,y-.004,-.111,.022,.015,.023,10,.86);
    }
    patina(b,-.23,.138,true);
    joint(moving,'muzzle',0,.011,-.98);
  }

  function build(kind) {
    const root = new T.Group(); root.name=kind; batches=[];
    switch(kind){
      case 'slug': case 'tank': armor(root,kind==='slug');break;
      case 'heli': aircraft(root);break;
      case 'bunker': bunker(root);break;
      case 'crate': case 'medkit': crate(root,kind==='medkit');break;
      case 'gun': firstPerson(root);break;
      default: human(root,kind);
    }
    for (const b of batches) b.bake(kind==='gun');
    batches=[];
    return root;
  }
  return function makeModel(kind) {
    if(!templates.has(kind)) templates.set(kind,build(kind));
    const root=templates.get(kind).clone(), parts={};
    root.traverse(o=>{ if(o.name) parts[o.name]=o; });
    const {body,aim,ribbon,rotor,tail,suspension,recoil,mount}=parts;
    const drive=suspension?transmission(parts,kind==='slug'):null;
    root.userData.muzzle=parts.muzzle;
    root.userData.palm=parts.palm;
    root.userData.turret=parts.traverse;
    const phase=random()*turn;
    root.userData.animate=(time,move=0,fire=0,pitch=0,pose=null)=>{
      const walk=Math.min(1,Math.max(0,move)), kick=Math.min(1,Math.max(0,fire));
      const t=time*12+phase, aimAngle=Math.min(1.25,Math.max(-1.05,pitch));
      if(mount) {
        const {lift,back,reach}=pose??{lift:0,back:0,reach:0};
        const grip=parts.grip;
        grip.position.set(-.025-.48*back-.27*reach,.016+.225*lift+.165*reach,-.014+.245*back-.035*reach);
        grip.rotation.set(.23*lift,.18*back-.17*reach,-.38*lift);
        mount.rotation.x=.119+kick*.041+sin(t+.4)*.011*walk;
        mount.position.x=.266+cos(t*.5)*.014*walk;
        mount.position.y=-.222+sin(t)*.007*walk+sin(time*1.92)*.002;
        recoil.position.z=kick*.052;
      } else if(rotor){
        rotor.rotation.y=time*38;tail.rotation.z=-time*55;
        body.rotation.z=-.041-.057*walk+.03*sin(time*2.2);
        body.rotation.x=.041*sin(time*2.6+phase);
      } else if(suspension){
        drive(time,walk);
        suspension.position.y=.022*sin(t)*walk;
        suspension.rotation.z=.014*cos(t)*walk+kick*.036;
        aim.rotation.z=aimAngle;
        recoil.position.x=-.188*kick;
      } else if(body){
        const stride=sin(t),lift=cos(t);
        const captive=kind==='pow',breath=sin(time*3.2+phase);
        // The captive tugs against the rope in short bursts, regains balance
        // and looks up the approach road. Keep the hands behind the spine.
        const tug=captive?pow(Math.max(0,sin(time*2.7+phase)),3):0;
        const twist=tug*sin(time*12+phase), hero=kind==='hero';
        const lean=captive?.171+.085*tug:hero?.135:.102;
        body.position.y=.012+walk*(.046*abs(lift)-.041)+.004*breath-.028*tug;
        body.rotation.z=-lean-.071*walk+.025*kick;
        body.rotation.y=(captive?-.108+.16*twist:hero?-.299:.121)+.078*walk*stride;
        body.rotation.x=(captive?.042+.055*breath+.068*twist:hero?.026:-.025)+.022*walk*lift;
        body.position.x=-.092-.029*kick-.066*tug-(hero?.024:0);
        body.position.z=-.82*body.rotation.x;
        aim.rotation.z=captive?.025*breath+.064*tug:aimAngle+lean+.071*walk+.026*kick;
        if(hero&&pose){
          // Separate the support arm from the forestock, rotate at the
          // shoulder, then extend and settle back onto the rifle.
          const {back,lift,reach}=pose;
          aim.rotation.z-=pose.lift*(aimAngle+.26*(1-kick));
          parts.throwArm.rotation.set(0,.58*lift+.26*back,2.42*back+.86*reach,'ZYX');
          body.rotation.y+=.21*back-.12*reach;
          body.rotation.z+=.07*back-.07*reach;
        }
        aim.rotation.y=captive?.052*twist:-body.rotation.y;
        aim.position.x=(hero?.019:.037)-kick*.023;
        aim.position.y=1.359+(hero?.026:0)+.022*tug;
        parts.head.rotation.z=captive?.141+.062*breath-.077*tug:.041+.48*aimAngle-.016*kick-.025*walk*lift;
        parts.head.rotation.y=-body.rotation.y+(captive?-.37+.105*sin(time*1.8+phase)+.084*twist:.055*sin(time*1.8+phase));
        parts.head.rotation.x=captive?.096*breath+.062*twist:hero?.067:.008;
        if(ribbon){
          for(const s of [-1,1]){
            const tail=s===1?ribbon:parts.ribbonLeft;
            tail.rotation.z=-.25+.18*sin(time*7+s)*(.31+walk)-.63*walk;
            tail.rotation.y=.122*sin(time*4.7+phase+s)+.07*cos(time*9);
            tail.rotation.x=.134*cos(time*3+s)+walk*.19*sin(t);
          }
        }
        // Two-link inverse kinematics. The planted boot remains level while
        // the torso bobs, and only the returning boot lifts off the road.
        const femur=.409763, tibia=.343686, hip=.835+body.position.y;
        for (const s of [-1,1]) {
          const thigh=parts['thigh'+s], shin=parts['shin'+s], shoe=parts['shoe'+s];
          const swing=Math.max(0,s*lift)*walk;
          const x=s*((captive?.116:.213)*(1-walk)+stride*.317*walk), y=hip-.141-swing*.21;
          const bend=Math.acos(Math.max(-1,Math.min(1,(x*x+y*y-femur*femur-tibia*tibia)/(2*femur*tibia))));
          const upper=Math.atan2(x,y)+Math.atan2(tibia*sin(bend),femur+tibia*cos(bend));
          thigh.position.y=hip;
          thigh.rotation.z=upper-.06105;
          thigh.rotation.x=-s*(.091-.04*walk);
          shin.rotation.z=-bend+.16014;
          shoe.rotation.y=-s*.092*(1-walk);
          shoe.rotation.z=-(thigh.rotation.z+shin.rotation.z)-swing*(.36-.31*s*stride);
        }
      } else if(aim) aim.rotation.z=aimAngle;
    };
    root.userData.animate(0);
    return root;
  };
}
