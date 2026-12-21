// Hand-drawn display lettering. Render once at a fixed resolution, independent
// of system fonts and the resolution selected for the 3D scene.
export function drawBadge(canvas){
  const c=canvas.getContext('2d');
  c.scale(3,3);
  c.lineJoin='round';
  const ink='#100e15';
  const glyphs={
    M:'M0 100V0H34L50 41L66 0H100V100H72V47L56 85H44L28 47V100Z',
    E:'M0 0H100V23H36V39H88V60H36V77H100V100H0Z',
    T:'M0 0H100V25H67V100H33V25H0Z',
    A:'M0 100L20 0H80L100 100H67L64 82H36L33 100ZM40 61H60L50 19Z',
    L:'M0 0H37V75H100V100H0Z',
    S:'M0 16L15 0H87L100 14V32H67V22H33V37L87 44L100 57V85L86 100H14L0 86V68H33V78H67V63L13 56L0 43Z',
    U:'M0 0H33V75H67V0H100V83L83 100H17L0 83Z',
    G:'M0 15L15 0H85L100 15V32H68V23H33V77H68V62H51V42H100V86L86 100H15L0 85Z',
    4:'M0 56L43 0H86V56H100V78H86V100H54V78H0ZM28 56H54V22Z',
    D:'M0 0H76L100 21V79L76 100H0ZM34 23V77H59L66 70V30L59 23Z'
  };
  function row(text,x,y,h,widths){
    const path=new Path2D();
    [...text].forEach((letter,i)=>{
      const w=widths[i];
      path.addPath(new Path2D(glyphs[letter]),new DOMMatrix([w/100,0,0,h/100,x,y]));
      x+=w+9;
    });
    return path;
  }
  const metal=row('METAL',35,81,119,[135,91,99,113,87]);
  const sug=row('SUG',35,211,125,[111,110,111]);
  const four=row('4D',404,211,125,[91,92]);
  function gradient(y,h,stops){
    const g=c.createLinearGradient(0,y,0,y+h);
    for(const [t,col] of stops)g.addColorStop(t,col);
    return g;
  }
  const steel=gradient(81,119,[[0,'#ffedbf'],[.12,'#fffdf0'],[.41,'#d7decf'],[.49,'#b3b5a6'],[.5,'#83867f'],[.83,'#e2d6b5'],[1,'#fff0bf']]);
  const gold=gradient(211,125,[[0,'#fff3a2'],[.25,'#ffcb43'],[.49,'#ffa516'],[.5,'#fc8111'],[.85,'#f54a0d'],[1,'#fe7317']]);
  const red=gradient(211,125,[[0,'#ff9c3d'],[.45,'#ff5220'],[.5,'#f3310a'],[.87,'#c51c09'],[1,'#ff4620']]);
  function paint(p,fill,stroke,w=0){
    if(w){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p);}
    if(fill){c.fillStyle=fill;c.fill(p,'evenodd');}
  }
  function star(x,y,r){
    const p=new Path2D();
    for(let i=0;i<10;i++){
      const a=Math.PI*i/5, d=i%2?r*.46:r;
      p.lineTo(x+d*Math.sin(a),y-d*Math.cos(a));
    }
    p.closePath();return p;
  }
  c.translate(319,211);c.rotate(-.068);c.transform(1,0,-.11,1,0,0);c.translate(-319,-211);
  const brass=gradient(8,58,[[0,'#fff6b7'],[.54,'#ffca48'],[1,'#e27d0c']]);
  for(const dir of [-1,1]){
    c.save();c.translate(317,0);c.scale(dir,1);
    for(let i=0;i<3;i++){
      const x=202-i*23,y=28+i*14;
      paint(new Path2D('M82 '+y+'H'+x+'l-13 9H82Z'),brass,ink,5);
    }
    paint(star(56,46,19),brass,ink,6);
    c.restore();
  }
  paint(star(317,38,33),brass,ink,7);
  const rows=[[metal,steel,'#fffbe3','#554a3c'],[sug,gold,'#fff199','#912909'],[four,red,'#ffdc81','#69110c']];
  // Separate the continuous outline from the bevels between individual letters.
  for(const [thickness,color] of [[29,ink],[22,'#e8b363'],[18,ink]]){
    for(const [path] of rows){
      for(let n=14;n>=0;n-=7){
        c.save();c.translate(-n*.46,n);paint(path,ink,color,thickness);c.restore();
      }
    }
  }
  // Knock out tiny gaps in the gold rim between the letter counters.
  paint(new Path2D('M59 112H520V184H541V246H562V330H47V226H192V178H60Z'),ink);
  let seed=9334;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(const [path,fill,shine,rust] of rows){
    c.save();c.translate(-5,11);paint(path,rust,ink,4);c.restore();
    for(let n=10;n>0;n--){
      c.save();c.translate(-n*.46,n);paint(path,rust);c.restore();
    }
    paint(path,fill,ink,6);
    c.save();c.clip(path,'evenodd');
    c.save();c.translate(3,4);paint(path,null,shine,9);c.restore();
    c.save();c.translate(-3,-4);paint(path,null,rust,9);c.restore();
    paint(path,null,shine,2);
    const top=path===metal?81:211;
    // Fine machining marks, scattered pitting and chipped paint.
    for(let i=0;i<6200;i++){
      const x=rand()*608,y=top+rand()*125;
      c.fillStyle=rand()<.63?'#251a12':'#fff8d2';
      c.globalAlpha=rand()*.22;
      c.fillRect(x,y,rand()*9+.4,rand()*.8+.25);
    }
    for(let i=0;i<350;i++){
      const x=rand()*608,y=top+rand()*125;
      c.globalAlpha=rand()*.8;
      for(let j=0;j<6;j++){
        c.fillStyle=j===0?'#fff2a4':ink;
        c.fillRect(x+rand()*6,y+rand()*4,rand()*2.7+.4,rand()*2+.4);
      }
    }
    c.globalAlpha=.65;
    for(let i=0;i<20;i++){
      const x=rand()*608, y=top+rand()*125;
      paint(new Path2D('M'+x+' '+y+'l-2 -2 -17 22Z'),ink);
    }
    c.restore();
  }
}
