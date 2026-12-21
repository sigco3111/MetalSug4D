// A single deterministic batch of soil samples drives albedo, height, water
// coverage and reflection roughness. Generated once, never in the game loop.
export function makeRoad(T, random) {
  const W=2048,H=1536;
  const context=(w=W,h=H)=>{
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d',{willReadFrequently:true});
  };
  const field=context();
  const rand=(a,b)=>a+(b-a)*random();
  // Make tileable value noise with a wrap row and column. The different
  // channels drive independent changes to colour, grade and pool shapes.
  function octave(w,h,weight){
    const g=context(w+1,h+1);
    const a=g.createImageData(w+1,h+1),p=a.data;
    for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
      const i=4*(y*(w+1)+x),j=4*((y%h)*(w+1)+(x%w));
      for(let k=0;k<3;k++)p[i+k]=i===j?random()*255:p[j+k];
      p[i+3]=255;
    }
    g.putImageData(a,0,0);
    field.globalAlpha=weight;
    field.drawImage(g.canvas,.5,.5,w,h,0,0,W,H);
  }
  octave(9,12,1);octave(21,24,.53);octave(53,67,.38);
  octave(131,127,.27);octave(365,389,.21);octave(802,643,.15);
  const noise=field.getImageData(0,0,W,H).data;
  const base=context(),shade=context();
  const albedo=base.createImageData(W,H),orm=shade.createImageData(W,H);
  const pixels=albedo.data,props=orm.data;
  const clamp=x=>x<0?0:x>1?1:x;
  const groove=new Float32Array(H),drain=new Float32Array(H);
  const pooling=Array.from({length:68},()=>[random()*W,rand(.21,.79)*H,rand(33,163),rand(13,47),rand(.56,1.65)]);
  // The ferries churn a pair of long, deep grooves by the river crossing.
  pooling.push([713,749,141,42,1.48],[955,1037,131,51,1.9],[621,491,150,53,1.73],
    [544,789,211,34,2.02],[588,933,192,34,1.69],[428,642,163,35,1.68],
    [480,684,73,46,1.19],[667,939,117,54,1.5],[991,714,126,26,1.57]);
  const tracks=[[.372,94,41],[.48,94,41],[.527,-147,53],[.644,-147,53],[.28,173,30],[.77,63,29]];
  const trackAt=(x,v,shift)=>v*H+shift*Math.sin(x/W*6.2831853)+23*Math.cos(x/W*12.56637+.5)+9*Math.sin(x/W*25.132741);
  const heights=new Float32Array(128*96);
  for(let x=0;x<W;x++){
    groove.fill(0);
    drain.fill(0);
    for(const [cx,cy,rx,ry,d] of pooling){
      const dx=Math.min(Math.abs(x-cx),W-Math.abs(x-cx))/rx;
      if(dx>=1.42)continue;
      const lo=Math.floor(cy-ry*1.42),hi=cy+ry*1.42;
      for(let y=lo;y<hi;y++){
        const dz=(y-cy)/ry;
        drain[y]=Math.max(drain[y],d*(1-.58*(dx*dx+dz*dz)));
      }
    }
    for(const [v,shift,width] of tracks){
      const y0=trackAt(x,v,shift);
      const start=Math.max(0,Math.floor(y0-width)),end=Math.min(H,y0+width);
      for(let j=start;j<end;j++){
        const d=Math.abs(j-y0)/width;
        groove[j]+=clamp((.68-d)*5)*(.64+clamp((.49-d)*7)*.36)-.3*clamp(1-Math.abs(d-.72)*7);
      }
    }
    for(let y=0;y<H;y++){
      const i=4*(y*W+x);
      const n=(noise[i]-128)/48,m=(noise[i+1]-128)/48,f=(noise[i+2]-128)/48;
      const grain=random()-.5;
      const rut=groove[Math.min(H-1,Math.max(0,y+Math.floor(n*5)))];
      const edge=clamp((Math.abs(y/H-.5)-.203+m*.055)*6.2);
      const basin=.52*m+.38*f+.16*n+.17*rut-.67*edge+drain[y];
      const damp=clamp((basin-.09)*1.05),wet=clamp((basin-.95)*7);
      const light=1-.19*edge-.074*rut-.23*damp;
      const strata=clamp((f-.46)*1.13),sand=clamp((n+.61)*.73);
      const a=(.88+.244*n+.125*f+grain*.224)*light;
      const drab=clamp((m+f+.28)*1.57)*edge;
      pixels[i]=(145+9*sand-37*drab-14*strata)*a-wet*14;
      pixels[i+1]=(126+7*sand-11*drab-9*strata)*a-wet*9;
      pixels[i+2]=(106+3*sand-53*drab-7*strata)*a-wet*5;
      const relief=127+n*29+f*17+grain*47-rut*32;
      props[i]=relief*(1-wet)+wet*(90+grain*2);
      props[i+1]=(238-77*damp+21*grain)*(1-wet)+wet*32;
      // A small height field links centimetre-size ruts to the ground mesh.
      // Wet samples settle to the shared level rather than following noise.
      if(!(x&15)&&!(y&15))heights[(y>>4)*128+(x>>4)]=
        ((n*.031+m*.022+f*.018-rut*.04)*(1-wet)-wet*.019)*(.81+edge*2);
      props[i+2]=0;props[i+3]=pixels[i+3]=255;
    }
  }
  base.putImageData(albedo,0,0);shade.putImageData(orm,0,0);
  // Churned tracks. Raking shoulders catch light, sunken tread grooves
  // collect water, and offset small scuffs break up the repeated section.
  for(const [v,shift,width] of tracks){
    const line=x=>trackAt(x,v,shift);
    for(let k=-3;k<=3;k++){
      base.beginPath();
      for(let x=0;x<=W;x+=4)base.lineTo(x,line(x)+k*width*.185+rand(-1.8,1.8));
      base.strokeStyle=k===0?'#30241e41':k===3?'#ecd5a646':'#2b211d29';
      base.lineWidth=k===3?4:rand(1.5,4);
      base.stroke();
    }
    for(let x=0;x<W;x+=width>43?22:14){
      const y=line(x),rot=Math.atan2(line(x+4)-line(x-4),8);
      for(const g of [base,shade]){
        g.save();g.translate(x,y);g.rotate(rot);
        g.globalAlpha=rand(.1,.62)*(.85+.32*Math.sin(x*.012+v*43));
        for(const s of [-1,1]){
          g.save();g.scale(1,s);
          g.fillStyle=g===base?'#e0bc8748':'#88751136';
          g.fillRect(5,width*.09,3,width*.44);
          g.fillStyle=g===base?'#2f241c98':'#473c2159';
          g.beginPath();g.moveTo(2,1);g.lineTo(8,1);
          g.lineTo(2,width*.48);g.lineTo(-3,width*.48);
          g.closePath();g.fill();
          g.fillRect(5,width*.34,3,width*.16);
          g.restore();
        }
        g.restore();
      }
    }
  }
  // Gravel rendered with soft, offset embedded shadows and a chipped top.
  for(let k=0;k<40500;k++){
    const x=rand(0,W),y=rand(0,H),s=.65+random()**5*6.7;
    if(props[(Math.floor(y)*W+Math.floor(x))*4+1]<84)continue;
    const a=rand(.38,.97),z=s*a;
    base.fillStyle='#180f0987';base.fillRect(x-.5,y+.7,s+1,z+.5);
    base.fillStyle=random()>.48?'#b4a58eaf':'#504b40b3';
    if(s<2.9)base.fillRect(x,y,s,z);
    else {
      base.beginPath();base.moveTo(x,y+z*.32);base.lineTo(x+s*.41,y);
      base.lineTo(x+s,y+z*.15);base.lineTo(x+s*.76,y+z);base.lineTo(x+.18*s,y+z*.91);base.closePath();base.fill();
    }
    if(s>2.9){
      base.fillStyle='#dec8a980';base.fillRect(x,y,s*.78,.8);
      shade.fillStyle='#e2da00d9';shade.fillRect(x,y,s,z);
    }
  }
  for(let i=0;i<670;i++){
    let x=random()*W,y=random()*H;
    base.beginPath();base.moveTo(x,y);
    const drift=rand(-4,4);
    for(let j=0;j<9;j++) base.lineTo(x+=rand(.2,6.7),y+=rand(-4,4)+drift);
    base.strokeStyle=random()<.8?'#271d1a60':'#e5cf9f70';
    base.lineWidth=rand(.45,2.1);base.stroke();
  }
  const wrap=(g,srgb)=>{
    const map=new T.CanvasTexture(g.canvas);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    if(srgb)map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=8;
    return map;
  };
  const albedoTex=wrap(base,true),reliefTex=wrap(shade,false);
  const surf=shade.getImageData(0,0,W,H).data;
  const normal=new Uint8Array(W*H*4);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=4*(y*W+x);
    const l=i+(x===0?W-1:-1)*4,r=i+(x===W-1?1-W:1)*4;
    const u=i+(y===0?H-1:-1)*W*4,d=i+(y===H-1?1-H:1)*W*4;
    const nx=(surf[l]-surf[r])*.008,ny=(surf[u]-surf[d])*.008;
    const k=127/Math.sqrt(nx*nx+ny*ny+1);
    normal[i]=128+k*nx;normal[i+1]=128+k*ny;normal[i+2]=128+k;normal[i+3]=255;
  }
  const normalMap=new T.DataTexture(normal,W,H);
  normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping;
  normalMap.flipY=true;normalMap.generateMipmaps=true;
  normalMap.magFilter=T.LinearFilter;normalMap.minFilter=T.LinearMipmapLinearFilter;
  normalMap.needsUpdate=true;normalMap.anisotropy=8;
  const road=new T.MeshStandardMaterial({
    vertexColors:true,map:albedoTex,normalMap,normalScale:new T.Vector2(1,-1),
    roughnessMap:reliefTex,roughness:1,metalness:0
  });
  road.userData.heights=heights;
  road.customProgramCacheKey=()=> 'road-mud-v3';
  road.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      '#include <opaque_fragment>\n if(roughnessFactor < .33)gl_FragColor.a=.22;');
  };
  return road;
}
