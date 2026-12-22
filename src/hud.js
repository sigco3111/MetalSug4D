import {MAX_BOMBS} from './battle.js';
import {letters,badge} from './arcade.js';
import {fieldPortrait} from './portrait.js';
import {side,pov} from './director.js';
const gold='#ffc763',white='#fff9e9',lime='#a5f67b';
const pad=(x,len=2)=>String(x).padStart(len,'0');
export function hud(canvas,rig,v,photo){
 const photos=new Map();
 const g=canvas.getContext('2d');
 const outgoing=document.createElement('canvas');
 function transition(){
   outgoing.width=canvas.width;outgoing.height=canvas.height;
   outgoing.getContext('2d').drawImage(canvas,0,0);
 }
 const faces=[badge(),badge(true),badge(false,true)];
 const portraits=[fieldPortrait(),fieldPortrait(true),fieldPortrait(false,true)];
 let s=1,w=0,h=0,notice=null,targets=[];
 const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
 function text(t,x,y,size,color=white,align='left',stroke=3){
   g.font='900 '+size+'px "Korean UI", Impact, Arial, sans-serif';
   g.textAlign=align;g.textBaseline='top';g.lineJoin='round';
   if(stroke){g.lineWidth=stroke;g.strokeStyle='#10100fd9';g.strokeText(t,x,y);}
   g.fillStyle=color;g.fillText(t,x,y);
 }
 function pixel(gc,t,x,y,size,n=0,align='left'){
   if(!/[가-힣]/.test(t))return letters(gc,t,x,y,size,n,align);
   text(t,x,y,size*7.2,[gold,white,lime][n]||gold,align,Math.max(2,size));
 }
 function panel(x,y,a,b,c='#161917df'){
   rect(x-2,y-2,a+4,b+4,'#101112');rect(x,y,a,b,'#aea893');rect(x+2,y+2,a-4,b-4,'#504f47');rect(x+4,y+4,a-8,b-8,c);
 }
 function portrait(x,y,size,u){
   panel(x,y,size,size);g.imageSmoothingEnabled=!v.pixel;
   g.drawImage((v.pixel?faces:portraits)[u.hit>.1?1:u.fire>.1?2:0],x+4,y+4,size-8,size-8);
 }
 function meter(x,y,a,b,ratio,color){
   panel(x,y,a,b,'#282827');
   const grad=g.createLinearGradient(x,y,x,y+b);
   grad.addColorStop(0,'#ffe899');grad.addColorStop(.45,color);grad.addColorStop(1,'#be3217');
   rect(x+4,y+4,(a-8)*Math.max(0,ratio),b-8,grad);
   for(let i=1;i<=8;i++)rect(x+4+(a-8)*i/9,y+5,1.5,b-10,'#20000068');
 }
 function credit(b){
   for(let i=0;i<=b.hero.credits;i++){
     const x=34+27*i,y=h-78;
     g.save();g.translate(x,y);
     for(const [dx,dy,a,c] of [[5,0,10,9],[3,3,14,4],[2,11,16,7],[0,13,4,9],[16,13,4,9],[5,18,4,9],[11,18,4,9]])rect(dx-2,dy-2,a+4,c+4,'#18110e');
     for(const [dx,dy,a,c] of [[5,0,10,9],[3,3,14,4],[2,11,16,7],[0,13,4,9],[16,13,4,9],[5,18,4,9],[11,18,4,9]])rect(dx,dy,a,c,'#ffc153');
     rect(6,1,6,2,'#fff3a1');g.restore();
   }
   pixel(g,'잔기 '+pad(b.hero.credits),33,h-43,2.65);
 }
 function arcade(b,u){
   const a=b.hero;
   pixel(g,'1P 점수 '+pad(b.score,7),32,27,w>1060?3.78:3.04);
   if(w>1060){pixel(g,'작전 1',w/2,27,4.07,1,'center');pixel(g,'강변 전초기지',w/2,67,1.79,0,'center');}
   else if(innerWidth>560)pixel(g,'작전 1',w*.55,29,2.8,1,'center');
   const x=33,y=73;
   if(v.mode!==3||v.touch){
     portrait(x,y,60,u);
     meter(x+66,y,126,20,u.hp/u.maxHp,'#ffa022');
     pixel(g,u===a?'체력':'SV-001',x+68,y+33,2.19,2);
     panel(x+203,y,175,60,'#22201c');
     pixel(g,'무기',x+219,y+8,1.84);pixel(g,'수류탄',x+307,y+8,1.84);
     pixel(g,u===a?(a.heavy?'H ∞':'R ∞'):'SV',x+220,y+29,2.57,1);
     pixel(g,pad(a.bombs),x+316,y+29,2.57,1);
   }else{
     const y0=h-197,x0=36;
     portrait(x0,y0,90,u);
     pixel(g,'체력',x0+101,y0+4,2.65);meter(x0+186,y0,135,26,u.hp/u.maxHp,'#ffaf30');
     panel(x0+102,y0+36,219,54);
     pixel(g,'무기',x0+115,y0+45,1.73);pixel(g,'수류탄',x0+237,y0+45,1.73);
     pixel(g,u===a?(a.heavy?'H ∞':'R ∞'):'SV',x0+115,y0+63,2.5,1);
     pixel(g,pad(a.bombs),x0+249,y0+63,2.5,1);
   }
   if(!v.touch)credit(b);
 }
 function modern(b,u){
   const first=pov(v.mode)&&!v.touch,a=b.hero;
   text('1P 점수  '+pad(b.score,7),34,24,33,'#fffefa','left',5);
   if(first)text('작전 01: 강변 전초기지',35,65,22,white,'left',4);
   else if(w>1050)text('작전 01: 강변 전초기지',w/2,25,30,'#fffefa','center',5);
   const x=35,y=first?h-160:78;
   portrait(x,y,90,u);
   text(u===a?'체력':'장갑',x+101,y,23);
   meter(x+178,y,136,22,u.hp/u.maxHp,'#e74b2a');
   text(u===a?'탄약: '+(a.heavy?'H':'R')+'  [ ∞ ]':'SV-001   '+u.hp+' HP',x+101,y+30,23);
   text('수류탄: '+a.bombs+' / '+MAX_BOMBS,x+101,y+60,23);
   if(!v.touch)text('잔기: '+pad(a.credits),34,h-54,26);
 }
 function project(u,offset=0){
   const p=rig.project(u,offset);return {x:p.x/s,y:p.y/s,visible:p.visible};
 }
 function target(x,y,r,color){
   g.save();g.translate(x,y);
   for(let i=0;i<4;i++){
     g.rotate(Math.PI/2);
     for(let j=0;j<2;j++){
       g.strokeStyle=j?color:'#140e08c6';g.lineWidth=j?2.2:4.3;g.beginPath();
       g.arc(0,0,r,.16,Math.PI/2-.16);g.moveTo(r*.68,0);g.lineTo(r*1.37,0);g.stroke();
     }
   }
   rect(-2,-2,4,4,color);g.restore();
 }
 function markers(b,u){
   const a=b.hero;
   for(const t of b.units){
     const mark=t.team==='neutral';
     if(v.mode===6&&t.x-a.x>31)continue;
     if((pov(v.mode)&&Math.abs(t.x-a.x)>19)||(!mark&&v.mode!==8&&t.hit<=0&&t.kind!=='bunker'))continue;
     const p=project(t,t.kind==='heli'?1.13:t.height+(t.kind==='bunker'?.69:.27));if(!p.visible)continue;
     const x=p.x,y=p.y;
     if(mark){
       const z=y-24+Math.sin(b.time*4)*4;
       if(t.kind==='medkit'){
         g.save();g.translate(x,z);
         g.shadowColor='#42ff96';g.shadowBlur=12;
         for(const [a,c] of [[5,'#08261d'],[2,'#fffef2'],[0,'#00c871']]){
           rect(-6-a,-17-a,12+2*a,34+2*a,c);
           g.shadowBlur=0;
           rect(-17-a,-6-a,34+2*a,12+2*a,c);
         }
         g.restore();
       }else if(t.kind==='grenades'){
         g.shadowColor='#7dfd46';g.shadowBlur=10;
         pixel(g,'G',x-12,z-9,3.2,0,'center');
         g.shadowBlur=0;
         pixel(g,'X'+MAX_BOMBS,x+13,z-2,1.89,2,'center');
       }else if(t.kind==='pow'){
         pixel(g,'포로',x,z-7,1.82,2,'center');
         for(let j=0;j<5;j++)rect(x-7+j,z+12+j*1.8,14-2*j,2,gold);
       }else{
         g.shadowColor='#ffca36';g.shadowBlur=16;pixel(g,'H',x,z-13,4.9,2,'center');g.shadowBlur=0;
       }
     }else if(t.team==='enemy'||v.mode===8){
       const width=t.radius>1?64:35;
       rect(x-width/2-2,y-2,width+4,9,'#130d0b');rect(x-width/2,y,width,5,'#513932');
       rect(x-width/2,y,width*t.hp/t.maxHp,5,t.team==='friendly'?lime:'#f04f35');
     }
   }
   if(v.mode===8)return;
   if(pov(v.mode)){
     target(w/2,h/2,21+u.fire*7,'#ffebad');
     if(!v.touch&&!document.pointerLockElement)text('클릭: 마우스 고정  ·  Esc: 해제',w/2,h-115,16,white,'center');
   }else if(!b.started&&side(v.mode)){
     const p=project(u,u.height+.43);
     pixel(g,'1P',p.x,p.y-25,2.46,1,'center');
     for(let i=0;i<6;i++)rect(p.x-9+i*1.5,p.y+3+i*1.8,18-i*3,2,gold);
   }
   if(side(v.mode)){
     const x=w-61+Math.sin(b.time*6)*3,gy=h*(v.touch?.38:.552);
     if(b.frontline-a.x>10){
       pixel(g,'전진!',x,gy,2.95,2,'center');
       for(let j=0;j<2;j++){
         g.beginPath();g.moveTo(x-24+20*j,gy+33);g.lineTo(x-8+20*j,gy+46);g.lineTo(x-24+20*j,gy+59);
         g.lineWidth=11;g.strokeStyle='#25190c';g.stroke();g.lineWidth=6;g.strokeStyle=gold;g.stroke();
       }
     }
   }
   if(w>1090){
     text('벙커   '+(4-b.fortsRemaining)+' / 4',w-32,Math.max(86,(innerHeight*.027+38)/s),20,gold,'right',4);
     if(v.touch)return;
     if(!b.started)text(side(v.mode)?'A/D 이동  W 점프  좌클릭 사격  우클릭 수류탄  E 탑승':'WASD 이동  좌클릭 사격  우클릭 수류탄',w-32,h-46,14.5,white,'right',4);
     else text('포로  '+pad(b.rescued)+'    /    04',w-32,h-53,21,white,'right');
   }
 }
 function strategy(b){
   const friends=b.units.filter(u=>u.team==='friendly'&&!u.mounted&&u.hp>0);
   const sel=friends.filter(u=>v.selected.has(u.id));
   const main=sel.find(u=>u.kind==='slug')||sel[0];
   const px=v.cursor.x/s,py=v.cursor.y/s;
   const hover=(x,y,a,d)=>v.cursor.inside&&px>=x&&px<=x+a&&py>=y&&py<=y+d;
   const active=v.mark&&b.time-v.mark.t<1.48;
   const box=(ctx,x,y,a,d,cut=5)=>{
     ctx.beginPath();ctx.moveTo(x+cut,y);ctx.lineTo(x+a-cut,y);
     ctx.lineTo(x+a,y+cut);ctx.lineTo(x+a,y+d-cut);ctx.lineTo(x+a-cut,y+d);
     ctx.lineTo(x+cut,y+d);ctx.lineTo(x,y+d-cut);ctx.lineTo(x,y+cut);ctx.closePath();
   };
   const line=(ctx,points,color,width=1)=>{
     ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
     ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
   };
   const gradient=(ctx,x,y,x1,y1,colors)=>{
     const q=ctx.createLinearGradient(x,y,x1,y1);
     colors.forEach((c,i)=>q.addColorStop(i/(colors.length-1),c));
     return q;
   };
   const disc=(ctx,x,y,r,c)=>{
     ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
   };
   const chip=(ctx,x,y,a,d,fill,outline='#8a8979',cut=5)=>{
     for(const [inset,color] of [[0,'#0a0e0d'],[1.5,outline],[3,'#222724'],[4,fill]]){
       box(ctx,x+inset,y+inset,a-2*inset,d-2*inset,Math.max(1,cut-inset*.4));
       ctx.fillStyle=color;ctx.fill();
     }
   };
   const label=(msg,x,y,size,c=white,align='left')=>text(msg,x,y,size,c,align,2.6);
   const bar=(x,y,width,health)=>{
     rect(x-1,y-1,width+2,8,'#0b100c');
     rect(x,y,width,6,'#302b23');
     const band=health>.5?['#c8ff8e','#68c641','#438725']:health>.25?['#fff3a1','#f5ac36','#b4651e']:['#ff9b75','#e8472c','#992214'];
     rect(x,y,width*health,6,gradient(g,x,y,x,y+6,band));
   };
   const thumb=(u,x,y,a)=>{
     if(!photos.has(u.kind)){
       const shot=photo(u.kind);
       const frame=document.createElement('canvas');
       frame.width=shot.width;frame.height=shot.height;
       const p=frame.getContext('2d');
       p.filter=u.kind==='slug'?'brightness(1.65) contrast(1.08)':'brightness(1.18)';
       p.drawImage(shot,0,0);
       photos.set(u.kind,frame);
     }
     g.save();box(g,x,y,a,a,4);g.clip();g.imageSmoothingEnabled=true;
     g.drawImage(photos.get(u.kind),x,y,a,a);g.restore();
   };
   g.save();
   if(active){
     const pt=project(v.mark),color=v.mark.attack?'#ff935e':'#8cff5d';
     for(const u of sel){
       const q=project(u), dx=pt.x-q.x,dy=pt.y-q.y;
       const a=Math.atan2(dy,dx);
       line(g,[[q.x,q.y],[pt.x,pt.y]],'#1224148c',3.6);
       line(g,[[q.x,q.y],[pt.x,pt.y]],color,1.65);
       if(dx*dx+dy*dy>4200){
         g.save();g.translate(pt.x-32*Math.cos(a),pt.y-32*Math.sin(a));g.rotate(a);
         line(g,[[-10,-5],[0,0],[-10,5]],color,3);g.restore();
       }
     }
     target(pt.x,pt.y,18+Math.sin(8*b.time)*3,color);
   }
   if(v.drag){
     const d=v.drag,dx=(d.x1-d.x)/s,dy=(d.y1-d.y)/s;
     rect(d.x/s,d.y/s,dx,dy,'#92f76220');
     g.strokeStyle=lime;g.lineWidth=1.5;g.strokeRect(d.x/s,d.y/s,dx,dy);
   }
   const mapX=13,mapW=Math.min(320,w*.205),mapH=164, mapY=h-mapH-12;
   const mx=x=>mapX+11+(x+6)/116*(mapW-22);
   const slope=t=>mapH*.756-t*76+Math.sin(7*t)*6;
   const my=(x,z)=>mapY+slope((x+6)/116)+z*4;
   const left=mapX+mapW+31,right=w-384, panelY=h-135;
   // Draw the steel casing, wear and printed cartography just once per layout.
   const scale=Math.min(2,Math.max(1,s*devicePixelRatio));
   const stamp=[Math.round(w*scale),Math.round(mapW*10),scale].join('/');
   if(strategy.cache?.stamp!==stamp){
     const sheet=document.createElement('canvas');
     sheet.width=Math.ceil(w*scale);sheet.height=Math.ceil(200*scale);
     const c=sheet.getContext('2d');c.scale(scale,scale);
     let seed=71523;
     const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
     const bevel=(x,y,a,d,cut=11)=>{
       const steel=gradient(c,x,y,x,y+d,['#64685d','#474e49','#343d39','#2b322f','#393e38']);
       chip(c,x,y,a,d,steel,'#858879',cut);
       line(c,[[x+5,y+cut],[x+cut,y+4],[x+a-cut,y+4]],'#b9bcaa9e',1.5);
       c.save();box(c,x+5,y+5,a-10,d-10,cut*.7);c.clip();
       for(let i=0;i<a*d/34;i++){
         const bx=x+random()*a,by=y+random()*d;
         c.fillStyle=random()<.5?'#c6b99029':'#1014104d';
         c.fillRect(bx,by,random()*3+.3,random()*.9+.2);
         if(i%11===0)line(c,[[bx,by],[bx+random()*25,by-.3]],'#cdd4b320',.7);
       }
       c.restore();
     };
     const bolt=(x,y)=>{
       disc(c,x,y+1,4.5,'#1a1e1a');disc(c,x,y-.3,3.5,gradient(c,x,y-3,x,y+3,['#c0b99c','#777969','#333a35']));
       line(c,[[x-1.8,y+1.2],[x+1.8,y-1.2]],'#252b24',1.1);
     };
     bevel(-18,83,w+36,138);
     bevel(-18,7,mapW+51,215);
     bevel(left-5,63,right-left+16,159);
     bevel(right+16,39,w-right+12,180);
     for(const [x,y,a] of [[left,64,right-left+1],[right+18,39,365],[-3,7,mapW+32]]){
       for(let i=0;i<=3;i++)bolt(x+12+(a-24)*i/3,y+8);
       for(const k of [x+8,x+a-8])for(const j of [y+29,187])bolt(k,j);
     }
     for(const x of [left-16,right+11]){
       for(let j=0;j<7;j++){
         c.fillStyle='#121612';c.fillRect(x,104+j*10,10,6);
         c.fillStyle='#67685f';c.fillRect(x,110+j*10,10,1);
       }
     }
     const dark=gradient(c,0,72,0,200,['#101511','#272c26','#161a17']);
     chip(c,left+10,76,right-left-19,118,dark,'#706f61',8);
     chip(c,right+29,52,w-right-42,141,dark,'#848371',8);
     const top=200-mapH-12;
     chip(c,mapX-5,top-5,mapW+10,mapH+10,'#131510','#8a8976',8);
     c.save();c.translate(mapX,top);box(c,0,0,mapW,mapH,4);c.clip();
     c.fillStyle='#605d45';c.fillRect(0,0,mapW,mapH);
     for(let j=0;j<820;j++){
       const tone=['#7d744939','#2b402955','#74673a72','#2b3529a3','#9878502b'][j%5];
       disc(c,random()*mapW,random()*mapH,1+random()*8,tone);
     }
     const road=[],river=[];
     for(let k=0;k<=42;k++){
       const t=k/42,x=11+t*(mapW-22),y=slope(t);
       road.push([x,y]);river.push([x,y-34+5*Math.sin(t*19)]);
     }
     for(const row of [road,river]){
       row.unshift([-5,row[0][1]+4]);row.push([mapW+5,row.at(-1)[1]-4]);
     }
     for(let j=0;j<6;j++){
       const x=20+j*55;
       line(c,[[x-60,0],[x+12,51],[x-2,88],[x+53,164]],'#a18e6892',5);
     }
     line(c,river,'#a79d79',21);line(c,river,'#314743',18);line(c,river,'#405e5f',14);
     line(c,river,'#55746f',5);
     line(c,road,'#574631',19);line(c,road,'#97805b',16);
     line(c,road,'#7b694e',11);
     for(const k of [7,18,33]){
       const [x,y]=river[k];
       const path=[[x-9,y-18],[x+9,y+18]];
       line(c,path,'#2d2e27',10);line(c,path,'#968166',7);
     }
     for(let i=0;i<80;i++){
       const t=random(),x=11+t*(mapW-22),y=slope(t)+(i%2?-1:1)*(13+random()*27);
       if(i%2&&Math.abs(y-slope(t))>23)continue;
       c.save();c.translate(x,y);c.rotate(-.29+random()*.4);
       c.fillStyle='#3d382e';c.fillRect(-3,-2,4+random()*6,3+random()*4);
       c.fillStyle='#7b6d56';c.fillRect(-2,-2,4,2);c.restore();
     }
     for(let i=0;i<2300;i++){
       c.fillStyle=i%2?'#efe7c527':'#0000003c';c.fillRect(random()*mapW,random()*mapH,.7+random(),.8);
     }
     for(let p=0;p<mapW;p+=32)line(c,[[p,0],[p,mapH]],'#eee5ca24',.7);
     for(let p=0;p<mapH;p+=32)line(c,[[0,p],[mapW,p]],'#eee5ca24',.7);
     const fade=c.createRadialGradient(mapW/2,mapH/2,28,mapW/2,mapH/2,mapW*.59);
     fade.addColorStop(0,'#12171100');fade.addColorStop(1,'#10150f97');c.fillStyle=fade;c.fillRect(0,0,mapW,mapH);
     c.restore();
     strategy.cache={sheet,stamp};
   }
   // Mission strip and command console are independent of camera shake.
   rect(0,0,393,115,gradient(g,0,0,393,0,['#0f1313b8','#1419148c','#191d1600']));
   label('점수',22,15,23,gold); label(pad(b.score,7),90,15,23);
   line(g,[[22,46],[289,46]],'#d2b76b80');
   label('작전 01  /  전초기지 공격',22,56,22,gold);
   label('벙커',22,86,16);label((4-b.fortsRemaining)+' / 4',143,84,18,lime);
   for(let j=0;j<4;j++){
     rect(190+j*18,89,14,9,'#0d1210');
     rect(191+j*18,90,12,7,j<4-b.fortsRemaining?'#a4dd65':'#975340');
   }
   g.imageSmoothingEnabled=true;g.drawImage(strategy.cache.sheet,0,h-200,w,200);
   g.save();box(g,mapX,mapY,mapW,mapH,4);g.clip();
   for(const u of b.units){
     if(u.mounted||u.hp<=0)continue;
     const x=mx(u.x),y=my(u.x,u.z),color=u.team==='friendly'?'#80ff56':u.team==='enemy'?'#f65540':gold;
     if(u.kind==='bunker'||u.kind==='tank'||u.kind==='slug'){
       const size=u.kind==='bunker'?9:7;
       rect(x-size*.5-1,y-size*.5-1,size+2,size+2,'#180f09');rect(x-size*.5,y-size*.5,size,size,color);
       if(u.kind==='bunker')rect(x-2,y-1,4,2,'#671e1b');
     }else{
       disc(g,x,y,3.7,'#191914');disc(g,x,y,2.6,color);
     }
     if(u===b.hero){
       g.beginPath();g.arc(x,y,6.5+Math.sin(b.time*4)*1.5,0,Math.PI*2);g.strokeStyle='#fffbd2';g.lineWidth=1.4;g.stroke();
     }
   }
   const corners=[[-17,-6],[13,-6],[17,6],[-13,6],[-17,-6]].map(([dx,dz])=>[mx(rig.pan.x+dx),my(rig.pan.x+dx,rig.pan.z+dz)]);
   line(g,corners,'#fffde3d9',1.35);
   if(hover(mapX,mapY,mapW,mapH))line(g,[[px,mapY],[px,mapY+mapH]],'#fff8dbb0',1);
   g.restore();
   targets.push([mapX,mapY,mapW,mapH,p=>Math.max(-6,Math.min(110,(p-mapX-11)*116/(mapW-22)-6))]);
   const ax=left+18,sy=panelY+18,tx=ax+116;
   if(main){
     chip(g,ax-1,sy-2,103,106,'#151a16','#aaa289',8);
     thumb(main,ax+4,sy+3,93);
     bar(ax+5,sy+93,91,main.hp/main.maxHp);
     label(main.kind==='slug'?'SV-001 / 중전차':main.kind==='hero'?'01 / 분대장':'02 / 보병',tx,sy+2,21,gold);
     label('체력',tx,sy+31,17);
     label(main.hp+' / '+main.maxHp,tx+31,sy+30,18,lime);
     label('선택 '+sel.length,tx+126,sy+32,14);
   }else{
     label('부대 선택',ax+10,sy+7,19,gold);
     label(v.touch?'탭 또는 드래그':'클릭 또는 드래그',ax+10,sy+37,16,white);
   }
   const bx=right-277;
   const card=Math.min(44,(bx-tx-8)/Math.max(1,friends.length));
   for(let i=0;i<friends.length;i++){
     const u=friends[i],x=tx+i*card,y=sy+56,selected=v.selected.has(u.id);
     chip(g,x,y,card-2,card-2,'#22271e',hover(x,y,card,card)?gold:selected?'#a6ba7b':'#58594b',5);
     if(card>13){thumb(u,x+3,y+3,card-8);bar(x+3,y+card-10,card-8,u.hp/u.maxHp);}
     targets.push([x,y,card-2,card-2,'unit:'+u.id]);
   }
   // Wider monitors leave room for live group condition and the active order.
   const infoX=tx+Math.max(268,card*friends.length+26),free=bx-infoX-35;
   if(free>208){
     line(g,[[infoX-20,sy+5],[infoX-20,sy+95]],'#6e7363',1.5);
     const health=friends.reduce((sum,u)=>sum+u.hp,0);
     const total=friends.reduce((sum,u)=>sum+u.maxHp,0);
     const action=sel.some(u=>u.order?.targetId)?'집중 사격':sel.some(u=>u.order)?'이동 중':'대기 중';
     label('분대 상태',infoX,sy+3,18,gold);
     label('포로   '+b.rescued+' / 4',infoX+free,sy+3,18,white,'right');
     bar(infoX,sy+34,free,health/Math.max(1,total));
     label('총 체력   '+health+' / '+total,infoX,sy+53,17,lime);
     label(sel.length?action:'선택 없음',infoX,sy+78,14,'#e3dbc3');
   }
   function icon(id,x,y,scale=1){
     g.save();g.translate(x,y);g.scale(scale,scale);g.lineJoin='round';g.lineCap='round';
     g.shadowColor='#000c';g.shadowOffsetY=1.2;g.shadowBlur=1.5;
     const ink=gradient(g,0,-17,0,17,['#fff2bc','#d5bb81','#a68a52']);
     g.fillStyle=ink;g.strokeStyle=ink;g.lineWidth=3;
     if(id==='stop'){
       g.beginPath();for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;g.lineTo(16*Math.cos(a),16*Math.sin(a));}
       g.closePath();g.stroke();g.fillStyle=ink;g.fillRect(-8,-8,16,16);
     }else if(id==='center'){
       g.beginPath();g.arc(0,0,12,0,Math.PI*2);g.stroke();disc(g,0,0,3,ink);
       for(let j=0;j<4;j++){line(g,[[0,-17],[0,-9]],ink,3);g.rotate(Math.PI/2);}
     }else if(id==='slug'){
       box(g,-19,4,38,12,5);g.fill();
       for(let i=-12;i<=12;i+=8)disc(g,i,10,2.8,'#393c31');
       g.fillStyle=ink;box(g,-15,-4,29,7,2);g.fill();box(g,-9,-13,18,10,3);g.fill();
       line(g,[[4,-9],[21,-9]],ink,3.5);line(g,[[-5,-12],[-7,-19]],ink,1.6);
     }else{
       for(const d of id==='select'?[-11,11,0]:[0]){
         g.save();g.translate(d,d?-2:2);if(d)g.scale(.73,.73);
         disc(g,0,-9,6.3,ink);g.fillStyle=ink;
         g.fillRect(-7.5,-10,15,2.8);box(g,-8,-3,16,13,3);g.fill();
         line(g,[[-5,7],[-6,15]],ink,5);line(g,[[5,7],[6,15]],ink,5);
         if(id==='ally')line(g,[[-12,10],[13,-6]],ink,3.8);
         g.restore();
       }
     }
     g.restore();
   }
   function button(id,x,y,width,height,labelText,key,enabled=true){
     const over=hover(x,y,width,height);
     const surface=gradient(g,x,y,x,y+height,over?['#777456','#494a36','#383829']:['#525950','#353c36','#242b28']);
     chip(g,x,y,width,height,surface,over?'#ffe09b':'#8f8e7d',7);
     line(g,[[x+7,y+5],[x+width-8,y+5]],over?'#ffdf9c':'#93988a',1.4);
     g.save();
     if(!enabled)g.globalAlpha*=.48;
     if(id==='ally'||id==='slug'){
       icon(id,x+30,y+height*.51,1.15);
       label(labelText,x+57,y+11,17);
       label(key+' 자원',x+57,y+34,18,gold);
     }else{
       icon(id,x+width*.5,y+24,.91);
       label(labelText,x+width/2,y+47,14,white,'center');
       if(key)label(key,x+width-9,y+7,12,gold,'right');
     }
     g.restore();
     targets.push([x,y,width,height,id]);
   }
   for(const [i,id,name,key] of [[0,'select','전체 선택','Q'],[1,'stop','정지','X'],[2,'center','중앙 이동','']]){
     button(id,bx+i*85,sy,80,71,name,key);
   }
   label(v.touch?'탭으로 이동 또는 공격':'우클릭으로 이동 또는 공격',bx+123,sy+80,14,'#d8d5ba','center');
   const rx=w-355;
   label('자원',rx+4,h-131,19,gold);label(b.resources.toLocaleString('ko-KR'),rx+97,h-132,21);
   line(g,[[rx+165,h-131],[rx+165,h-108]],'#8c8f7b',1);
   label('병력',rx+181,h-131,19,gold);label(b.supply+' / '+b.maxSupply,rx+247,h-132,21);
   line(g,[[rx+4,h-103],[w-33,h-103]],'#858576',1);
   for(let i=0;i<b.maxSupply;i++)rect(rx+5+i*26,h-96,23,5,i<b.supply?'#beb17d':'#46493f');
   button('ally',rx,h-82,155,65,'보병',100,b.resources>=100&&b.supply<b.maxSupply);
   button('slug',rx+162,h-82,161,65,'전차',300,b.resources>=300&&b.supply+3<=b.maxSupply);
   // Unused metal between controls must not start a selection drag.
   targets.push([0,panelY,w,135,'panel'],[0,mapY-8,mapW+26,mapH+18,'panel'],[right+18,h-160,370,160,'panel']);
   g.restore();
 }
 function draw(b,u){
   const ratio=Math.min(2,devicePixelRatio);
   s=Math.min(innerWidth/(v.mode===8?1440:innerWidth<innerHeight?950:1440),innerHeight/800);
   w=innerWidth/s;h=innerHeight/s;
   if(canvas.width!==Math.round(innerWidth*ratio)||canvas.height!==Math.round(innerHeight*ratio)){
     canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);
   }
   g.setTransform(s*ratio,0,0,s*ratio,0,0);
   g.clearRect(0,0,w,h);targets=[];
   const t=Math.min(1,rig.shot.progress*2.6),opacity=.5-.5*Math.cos(Math.PI*t);
   g.globalAlpha=opacity;
   const fade=g.createLinearGradient(0,0,0,135);fade.addColorStop(0,'#110d0a60');fade.addColorStop(1,'#110d0a00');rect(0,0,w,135,fade);
   markers(b,u);
   if(v.mode===8)strategy(b);else if(v.mode<=3)arcade(b,u);else modern(b,u);
   if(notice&&b.time-notice.at<1.68){
     const dt=b.time-notice.at;
     g.globalAlpha=opacity*Math.min(1,(1.68-dt)*4);
     const heavy=notice.text.startsWith('HEAVY');
     const localized={
       'INSUFFICIENT RESOURCES':'자원 부족','SUPPLY LIMIT':'병력 한도 도달','ARMOR DEPLOYED':'전차 배치',
       'REINFORCEMENTS':'지원군 도착','MOVE CLOSER TO TANK':'전차에 더 가까이 가세요','SV-001 ONLINE':'SV-001 가동',
       'CONTINUE!':'계속!','EJECT!':'긴급 하차!','OUTPOST CLEARED':'전초기지 제압','LIFE 100%':'체력 완전 회복',
       'POW RESCUED  +100 RES':'포로 구출 · 자원 +100','HEAVY MACHINE GUN!':'중기관총 획득!'
     }[notice.text]||notice.text.replace(/^GRENADES /,'수류탄 ');
     g.save();g.translate(w*(v.mode===7&&!v.pixel?.347:.5),h*(side(v.mode)?v.pixel?.49:.55:.71)-12*dt);g.transform(1,-.045,-.13,1,0,0);
     if(heavy&&side(v.mode)&&!v.pixel){
       for(const [i,line] of ['중기관총','획득!'].entries())text(line,0,-64+34*i,35,'#ffcf58','center',6);
     }else if(heavy&&side(v.mode)){
       pixel(g,'중기관총',0,-23,3.35,2,'center');
       pixel(g,'획득!',0,7,3.35,2,'center');
     }else if(v.pixel)pixel(g,localized,0,0,heavy?3.94:3,2,'center');
     else text(localized,0,0,heavy?39:29,'#ffe19a','center',5);
     g.restore();g.globalAlpha=1;
   }
   if(t<1){
     g.globalAlpha=1-opacity;
     g.drawImage(outgoing,0,0,w,h);
   }
   g.globalAlpha=1;
 }
 return {draw,transition,toast(text,at){notice={text,at};},clear(){notice=null;},hit(x,y){
   for(const [left,top,a,b,action] of targets)if(x/s>=left&&x/s<=left+a&&y/s>=top&&y/s<=top+b)return typeof action==='function'?action(x/s):action;
 }};
}
