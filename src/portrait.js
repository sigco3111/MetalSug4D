// High-resolution portrait for the field HUD. The arcade cabinet has its own
// independent bitmap portrait in arcade.js.
export function fieldPortrait(hurt=false,fire=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const g=canvas.getContext('2d');g.scale(2,2);g.lineJoin='round';g.lineCap='round';
 const ink='#201714';
 function grad(x,y,u,v,...c){
    const k=g.createLinearGradient(x,y,u,v);
    c.forEach((p,i)=>k.addColorStop(i/(c.length-1),p));return k;
 }
 function fill(color,path,edge=0,stroke=ink){
   const p=new Path2D(path);g.fillStyle=color;g.fill(p);
   if(edge){g.strokeStyle=stroke;g.lineWidth=edge;g.stroke(p);}
 }
 function line(color,w,path){
    g.lineWidth=w;g.strokeStyle=color;g.stroke(new Path2D(path));
 }
 const red=grad(12,105,31,128,'#ec7845','#992c1a','#511b14');
 const skin=grad(33,68,103,54,'#8e422b','#cc7447','#fbc986','#ffdda8');
 const hair=grad(52,0,64,43,'#fff0a1','#e8aa2e','#96501d','#402214');
 g.fillStyle=grad(7,2,115,121,'#0d1a23','#375060','#738487');g.fillRect(0,0,128,128);
 fill('#512015','M-3 112 L11 96 L8 76 Q14 68 36 70 L95 89 Q96 107 131 117 L131 132 H-3Z',2);
 fill(grad(26,65,74,117,'#522218','#ae5533','#f1a062'),'M37 55 Q41 83 34 91 L61 126 L99 131 L81 101 L74 66 Z',2);
 fill('#762e1b','M42 70 L82 92 L87 118 L78 112 L74 102 L69 100 L62 90 L55 89 Z');
 fill(red,'M0 111 L14 104 L8 77 Q26 69 38 75 Q43 85 72 114 L87 129 L3 131Z',2);
 line('#ffb57f',1.65,'M11 80 Q27 75 36 78 Q46 90 69 113');
 fill(grad(10,101,31,115,'#714129','#d09451','#7b4724'),'M6 110 L20 102 L42 130 H20Z',2);
 line('#f5c184',1,'M12 109 L27 128');
 fill(skin,'M36 26 Q53 9 98 23 L105 40 L100 57 L103 63 L101 74 L96 85 L95 94 L89 101 L79 102 L64 95 L51 87 L42 73 L33 66 L30 53 Z',2.3);
 fill('#8a3e27','M42 46 L57 46 L68 51 L63 62 L52 61 L62 70 L59 78 L70 96 L46 81 L41 69 Z');
 fill('#bb6037','M59 62 L73 65 L78 75 L67 70 L66 81 L60 78 L65 75 L57 68 Z');
 fill('#aa5531','M87 53 L91 65 L97 72 L96 74 L82 74 L86 70 L85 64Z');
 fill('#f5bf84','M86 60 L89 65 L94 71 L88 72 L85 70 Z');
 fill('#f7c27d','M71 70 L78 75 L74 79 L68 78 L65 75Z');
 line('#411c17',1.38,'M89 60 L96 71 Q96 74 90 73 L87 75 M80 73 L84 73 M85 78 L91 77');
 fill('#6a2c19','M58 48 L68 50 L81 54 L81 58 L74 63 L59 58Z');
 fill('#7d3620','M91 54 L102 48 L99 59 L95 61 L90 59 Z');
 fill('#fff6d9','M62 55 Q68 53 78 58 L71 60Z',1);
 fill('#fff6d9','M91 57 L99 54 L96 59 L92 59Z',1);
 for(const x of [73,95]){
   g.fillStyle='#293735';g.beginPath();g.ellipse(x,57,2,2.75,0,0,7);g.fill();g.fillStyle='#fff';g.fillRect(x,56,1,1);
 }
 line(ink,2.65,'M56 48 Q64 48 79 55 M90 54 L101 48');
 line('#913e21',1,'M63 62 L74 64 M78 61 L81 58 M92 62 L96 61');
 fill('#752e20','M70 82 Q83 86 93 81 L88 87 L80 88Z');
 if(fire){fill('#fff5dc','M71 81 Q87 78 94 80 L92 85 L78 85Z',1.7);line('#af8458',.8,'M74 83 L92 83');}
 else line('#321913',1.9,'M71 81 Q83 80 88 81 L94 80');
 line('#ffd8a5',1.45,'M77 89 L87 89 M76 64 L80 63');
 fill('#edab70','M43 55 C31 40 24 52 31 66 Q37 77 46 70 L43 64Z',1.6);
 line('#7c3620',2.8,'M34 58 Q37 50 41 61 Q35 59 40 67');
 fill(hair,'M32 55 L18 64 L23 44 L13 48 Q24 23 31 15 L25 17 Q46 1 66 8 L62 1 Q70 0 80 7 Q94 -4 108 5 Q128 13 115 39 L105 28 L98 24 L49 43 L44 56 L40 51 L36 49Z',2.2);
 fill('#9b561f','M21 41 L34 25 L37 34 L31 49 L22 58 L28 42Z');
 fill(grad(27,26,105,42,'#645b54','#cfc5ae','#fffae9','#c5beb0'),'M27 39 Q43 24 100 26 L106 43 Q69 36 40 48 L31 48 Z',1.7);
 line('#fffef0',1.65,'M42 36 Q66 29 91 32');
 line('#6f574b',1,'M36 42 L47 38 L61 38 M81 37 L98 37');
 fill(hair,'M54 6 C86 -7 93 20 83 28 L79 43 Q79 19 65 17 L44 28 L27 34 Q42 10 54 6Z',1.2);
 fill('#f1ba48','M89 10 C99 -1 119 3 117 23 Q110 16 101 19 L87 28 Z',1);
 line('#fff1a8',2.3,'M38 24 Q58 3 72 10 M44 23 Q63 8 75 16 M94 11 Q103 5 112 12');
 line('#ad671a',1.5,'M47 22 Q78 -1 80 25 M91 18 Q105 9 113 17 M58 19 L47 26');
 if(hurt){g.fillStyle='#ff331051';g.fillRect(0,0,128,128);}
 return canvas;
}
