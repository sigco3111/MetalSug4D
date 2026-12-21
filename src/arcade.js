// Seven-row hand-lettered cabinet type. Each row is a five-bit stencil.
const glyphs={
 '%':[25,26,2,4,8,11,19],
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
 Y:[17,17,17,10,4,4,4],Z:[31,1,2,4,8,16,31],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[30,1,1,14,16,16,31],
 3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
 9:[14,17,17,15,1,1,14],'/':[1,1,2,4,8,16,16],'-':[0,0,0,31,0,0,0],
 '!':[4,4,4,4,4,0,4],':':[0,4,4,0,4,4,0],'+':[0,4,4,31,4,4,0],'.':[0,0,0,0,0,4,4]
};
const sets=[
 ['#ffffff','#ffffff','#f1eee8','#e4e0db','#cccede','#bfc2db','#a1a1c0'],
 ['#fff5be','#ffe091','#ffcd62','#ffb139','#ff992f','#f47d20','#e85e1e'],
 ['#fffddd','#fffcbd','#ffed7e','#ffdd68','#ffcf5a','#ffbb3a','#ee9b23']
];
const art=new Map();
function stamp(letter,n){
  const key=letter+n;if(art.has(key))return art.get(key);
  const width=letter==='∞'?11:5;
  const c=document.createElement('canvas');c.width=8+2*width;c.height=21;
  const ctx=c.getContext('2d');
  const rows=letter==='∞'?[0,910,1105,1057,1105,910,0]:glyphs[letter]||[];
  for(let layer=0;layer<3;layer++){
    for(let y=0;y<7;y++)for(let x=0;x<width;x++)if(rows[y]&(1<<(width-1-x))){
      const px=3+2*x,py=2+2*y;
      if(layer===0){ctx.fillStyle='#0c0a12';ctx.fillRect(px-2,py,8,7);}
      else if(layer===1){ctx.fillStyle=n?'#411606':'#171423';ctx.fillRect(px-1,py-1,6,5);}
      else {ctx.fillStyle=sets[n][y];ctx.fillRect(px,py,3,2);}
    }
  }
  art.set(key,c);return c;
}
export function letters(g,text,x,y,size=3,n=0,align='left'){
  const pitch=size*7.26,w=text.length*pitch+(text.includes('∞')?size*6:0);
  if(align==='center')x-=w/2;else if(align==='right')x-=w;
  g.imageSmoothingEnabled=false;
  for(const ch of text){
    if(ch!==' ')g.drawImage(stamp(ch,n),Math.round(x-size*1.5),Math.round(y-size),Math.round(size*(ch==='∞'?15:9)),Math.round(size*10.5));
    x+=pitch+(ch==='∞'?size*6:0);
  }
  return w;
}
// Portrait is rasterized independently of the scene so the eyes and expression
// survive at arcade resolution. The headband matches the in-world model.
export function badge(hurt=false,shooting=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=48;
 const g=canvas.getContext('2d');
 const p=(color,...v)=>{g.fillStyle=color;g.beginPath();for(let j=0;j<v.length;j+=2)g.lineTo(v[j],v[j+1]);g.closePath();g.fill();};
 const ink='#241920',shadow='#91402a',skin='#e99b5d',lit='#ffd397',glint='#fff7d6';
 const bg=g.createLinearGradient(0,0,36,48);bg.addColorStop(0,'#151a21');bg.addColorStop(1,'#678184');
 g.fillStyle=bg;g.fillRect(0,0,48,48);
 p(ink,0,42,10,36,6,29,10,24,13,23,8,10,22,4,39,7,42,16,40,24,44,30,41,31,41,37,36,44,48,48,0,48);
 p(shadow,12,25,33,26,39,41,35,46,20,39,14,41);
 p(skin,11,23,15,21,17,14,39,14,38,24,42,29,38,30,40,35,37,40,31,41,23,36,18,29,15,30);
 p(lit,24,20,38,18,36,22,38,25,32,27,35,32,29,31,23,28);
 p(lit,29,34,38,33,38,36,35,39,31,38);
 p(shadow,12,24,15,22,17,27,14,26,15,29);
 p(shadow,18,18,27,20,34,25,30,30,26,32,21,28);
 p(ink,21,21,33,24,32,27,27,27,24,25);
 p(glint,24,24,31,25,29,26,26,26);
 g.fillStyle=ink;g.fillRect(28,24,2,3);
 p(ink,35,24,39,21,38,25,36,26);
 p(shadow,34,24,36,26,34,29,39,30,35,31,32,30);
 if(shooting||hurt){
   p(ink,26,32,39,32,39,37,33,37,30,35);p(glint,28,32,38,32,38,35,32,35);
 } else p(ink,27,33,38,32,39,34,33,34,29,35);
 p(ink,7,19,1,19,6,12,4,12,12,5,22,5,21,2,30,3,39,1,45,5,47,13,42,20,40,16,19,21,18,25,13,20);
 p('#b2591c',5,17,14,6,23,6,32,4,41,3,45,9,44,14,39,18,18,20,15,23,13,19);
 p('#f4af27',5,15,16,7,29,6,39,3,44,6,42,15,35,13,20,17,18,21,13,17);
 p('#ffe577',10,14,18,7,26,7,20,10,25,10,15,16,15,12);
 p('#ffe993',31,8,39,4,43,7,39,6,37,11);
 p(ink,10,15,38,12,41,16,40,20,25,20,14,22);
 p('#b1a398',11,16,38,13,40,18,25,18,14,21);
 p('#fffff1',12,16,37,13,38,15,16,19);
 p('#8a4415',25,5,32,7,34,13,32,21,30,14,27,12);
 p('#ffdc63',24,5,31,7,32,16,29,11,27,10);
 p(ink,0,42,9,36,7,31,16,30,30,43,38,45,47,41,48,48,0,48);
 p('#a2241c',0,45,11,37,9,32,15,32,27,44,34,48,0,48);
 p('#fc5430',9,34,15,33,24,42,13,37);
 p('#c2723d',6,42,10,40,17,48,12,48);
 if(hurt){g.fillStyle='#ff392771';g.fillRect(0,0,48,48);}
 return canvas;
}
