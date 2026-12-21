// Leaf clumps are built from twig silhouettes, then distributed over
// angled cards around the real branches. No single camera-facing billboard.
export function riverside(T,face){
  let seed=165201;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const g=document.createElement('canvas');
  g.width=g.height=384;
  const c=g.getContext('2d');
  c.lineCap='round';
  function branch(x,y,len,direction,level){
    const d=direction+(rand()-.5)*.32;
    const u=x+len*Math.sin(d),v=y-len*Math.cos(d);
    c.strokeStyle='#5d513b';c.lineWidth=level*1.82+.47;
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    if(level>0){
      const parts=level===4?5:3;
      for(let i=0;i<parts;i++)branch(u,v,len*(.56+rand()*.32),d+(i/(parts-1)-.5)*1.84,level-1);
    }
    if(level<=1)for(let i=0;i<19;i++){
      const a=rand()*6.28,r=rand()**.54*23;
      const lum=Math.floor(90+rand()*112+Math.cos(a)*16);
      c.fillStyle='rgb('+lum+','+(lum+10)+','+Math.floor(lum*.81)+')';
      c.beginPath();c.ellipse(u+Math.sin(a)*r,v-Math.cos(a)*r,2+rand()*4,1.2+rand()*1.7,a,0,6.29);c.fill();
    }
  }
  for(const d of [-.62,0,.67])branch(192,336,93,d,4);
  const map=new T.CanvasTexture(g);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const leaves=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.31,alphaToCoverage:true});
  return (x,y,z,size)=>{
    const hue=[0xb9b567,0x979543,0x8a874a,0x757d3e,0x878953][Math.floor(rand()*5)];
    for(let j=0;j<8;j++){
      const rad=size*(.55+rand()*.35),a=2.4*j,theta=a+rand()*1.6;
      const u=x+.53*rad*Math.cos(a),v=z+.58*rad*Math.sin(a);
      const lift=y+size*rand()*.63-rad*.43;
      const dx=rad*Math.cos(theta),dz=rad*Math.sin(theta);
      const k=rad*(rand()*.94-.47);
      face([u-dx,lift,v-dz],[u+dx,lift,v+dz],[u+dx+k,lift+1.79*rad,v+dz-k],
           [u-dx+k,lift+1.79*rad,v-dz-k],hue,.64+rand()*.79,leaves,[0,0,1,0,1,1,0,1]);
    }
  };
}
