import {drawBadge} from './badge.js';
import * as T from 'three';
import {createBattle,RELEASE,THROW_TIME} from './battle.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import prop from './grenade.glb';
import {createDisplay} from './display.js';
import {director,pov,side} from './director.js';
import {buildWorld} from './world.js';
import {createModels} from './models.js';
import {effects} from './effects.js';
import {hud} from './hud.js';
import {soundEngine} from './sound.js';
import {infantryCel} from './cels.js';
import {actorFinish} from './surface.js';
import {unpackFoundry} from './foundry.js';

const directMode=/^#[1-8]$/.test(location.hash)||location.hash==='#profile';
if(directMode){
  document.body.classList.remove('onTitle');
  document.getElementById('front').hidden=true;
}else prepareTitle();
function prepareTitle(){
  const badge=document.getElementById('badge');
  if(badge.dataset.painted)return;
  drawBadge(badge);
  badge.dataset.painted='true';
  const sparks=document.getElementById('embers');
  for(let i=0;i<40;i++){
    const el=document.createElement('i');
    el.style.cssText='left:'+Math.random()*98+'%;animation-delay:-'+Math.random()*9+'s;animation-duration:'+(4+Math.random()*6)+'s';
    sparks.append(el);
  }
}
Promise.all([unpackFoundry(),new GLTFLoader().parseAsync(prop.buffer,'')]).then(([,asset])=>start(asset.scene)).catch(error=>{
  document.getElementById('boot').classList.add('failed');
  document.getElementById('boot').textContent='Game error — '+error.message;
  console.error(error);
});
function start(grenade){

const $=id=>document.getElementById(id);
const core=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(NATIVE_ENGINE),c=>c.charCodeAt(0)))).exports;
const canvas=$('game'), display=createDisplay(canvas,core),{scene,camera}=display;
const world=buildWorld(T,scene),rig=director(camera,core),fx=effects(scene,camera,core,world.fires,display.submitVolume,grenade);
const heldGrenade=grenade.clone();
scene.add(heldGrenade);
const makeModel=createModels(T),gun=makeModel('gun'),audio=soundEngine();
const surf=actorFinish();
surf.apply(gun);camera.add(gun);
const view={title:!directMode,mode:1,pixel:true,yaw:0,pitch:-.048,muted:false,paused:false,drag:null,mark:null,selected:new Set(),cursor:{x:0,y:0,inside:false}};
const overlay=hud($('overlay'),rig,view,kind=>display.unitPhoto(makeModel(kind)));
let b=createBattle(core),lastTime=0,style=1,styleFrom=1,styleTime=1,mouse=false,once={},keys=new Set(),pending=false;
const actors=new Map();
const shade=document.createElement('canvas');shade.width=shade.height=64;
const pencil=shade.getContext('2d'),grad=pencil.createRadialGradient(32,32,2,32,32,31);
grad.addColorStop(0,'#000d');grad.addColorStop(.55,'#0008');grad.addColorStop(1,'#0000');pencil.fillStyle=grad;pencil.fillRect(0,0,64,64);
const flat=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const shadeMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),depthWrite:false,transparent:true,opacity:.69});
const ringGeo=new T.RingGeometry(.94,1,52).rotateX(-Math.PI/2);
const ringMat=new T.MeshBasicMaterial({color:new T.Color(.12,2.9,.12),depthWrite:false,transparent:true,opacity:.92});
function removeActor(id,o){
  if(o.cel)scene.remove(o.cel.sprite);
  o.mesh.traverse(p=>{if(p.isInstancedMesh)p.dispose();});
  scene.remove(o.mesh,o.shadow,o.ring);actors.delete(id);
}
function sync(dt){
  const cam=rig.shot,pixel=style>.5,hero=b.hero;
  const age=hero.throwing?.age??0;
  const pull=T.MathUtils.smoothstep(age,0,.135);
  const swing=T.MathUtils.smoothstep(age,.135,RELEASE);
  const settle=1-T.MathUtils.smoothstep(age,RELEASE+.025,THROW_TIME);
  const pose={lift:pull*settle,back:pull*(1-swing),reach:swing*settle};
  surf.arcade.value=style;
  const current=hero.mounted?hero.mountId:hero.id;
  const live=new Set();
  for(const u of b.units){
    if(Math.abs(u.x-rig.station)> (cam.side===1?26:62))continue;
    live.add(u.id);
    if(!actors.has(u.id)){
      const mesh=u.kind==='grenades'?grenade.clone():makeModel(u.kind),shadow=new T.Mesh(flat,shadeMat),ring=new T.Mesh(ringGeo,ringMat);
      const r=u.radius*3.65;
      shadow.scale.set(r,1,r*.75);ring.scale.setScalar(u.radius*1.38+.31);
      const cel=infantryCel(u.kind);
      if(cel)scene.add(cel.sprite);
      if(u.kind==='grenades')mesh.scale.setScalar(4.25);
      else surf.apply(mesh);
      actors.set(u.id,{mesh,shadow,ring,cel,bearing:u.kind==='slug'?.4:Math.PI-.28});scene.add(mesh,shadow,ring);
    }
    const state=actors.get(u.id),{mesh,shadow,ring,cel}=state;
    const visible=!u.mounted&&!(cam.hidePlayer&&current===u.id);
    if(cel){
      cel.sprite.visible=visible&&pixel;
      if(cel.sprite.visible)cel.sync(u,b.time,camera,view.mode,cam.cabinet);
    }
    mesh.visible=visible&&!cel?.sprite.visible;
    mesh.rotation.y=-u.yaw;
    if(mesh.userData.turret){
      const own=u.kind==='slug';
      const escort=own&&u===b.slug&&u.id!==current&&!u.order;
      let heading=own?.39:Math.PI-.28;
      if(escort&&pov(view.mode))heading=.084;
      if(!escort&&u.move>.02)heading=Math.atan2(u.z-mesh.position.z,u.x-mesh.position.x);
      const delta=heading-state.bearing;
      state.bearing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-5.1*dt));
      mesh.rotation.y=-state.bearing;
      mesh.userData.turret.rotation.y=state.bearing-u.yaw;
    }
    mesh.position.copy(u);
    if(!view.pixel&&mesh.userData.turret&&Math.abs(u.x-rig.station)<23)fx.treads(b.time,mesh,u);
    if(u.kind==='heli'){
      mesh.rotation.y+=(pov(view.mode)?.87:.29)+.18*Math.sin(b.time*.78+u.id);
      mesh.rotation.x=.075*Math.sin(b.time*.72+u.id);
    }
    if(u.kind==='crate'||u.kind==='medkit')mesh.position.y+=.12+.085*Math.sin(b.time*5);
    if(u.kind==='grenades'){
      mesh.position.y=.42+.055*Math.sin(b.time*4);
      mesh.rotation.y=b.time*1.9;mesh.rotation.z=-.28;
    }
    shadow.position.set(u.x,.037,u.z);shadow.rotation.y=mesh.rotation.y;shadow.visible=!u.mounted&&u.kind!=='heli';
    ring.position.set(u.x,.062,u.z);
    ring.visible=u.kind==='grenades'||(view.mode===8&&!u.mounted&&view.selected.has(u.id));
    if(visible)mesh.userData.animate?.(b.time,u.move,u.fire,u.pitch,u===hero?pose:null);
  }
  for(const [id,o] of actors)if(!live.has(id))removeActor(id,o);
  gun.visible=cam.weapon>0&&!hero.mounted;
  if(gun.visible){
    gun.position.set(.019,-.088-.59*(1-cam.weapon),-.087);
    gun.userData.animate(b.time,hero.move,hero.fire,0,pose);
  }
  const handModel=gun.visible?gun:actors.get(hero.id)?.mesh;
  const inHand=handModel?.visible&&hero.throwing&&!hero.mounted;
  heldGrenade.visible=!!inHand&&age<RELEASE;
  if(inHand){
    handModel.userData.palm.getWorldPosition(heldGrenade.position);
    heldGrenade.rotation.set(-pose.back*.5,age*6,pose.back*.42);
    heldGrenade.scale.setScalar((gun.visible?1.3:1.65)*T.MathUtils.smoothstep(age,0,.06));
  }
  return inHand ? heldGrenade.position : null;
}
const modes=[
 ['SIDE','Arcade side-scroller'],['TOP','Top-down shooter'],['FPS','Retro first-person'],['FPS','3D first-person'],
 ['TPS','Over-the-shoulder'],['HIGH','High-angle shooter'],['SIDE','2.5D side-scroller'],['RTS','Real-time strategy']
];
$('bar').innerHTML=modes.map(([label,name],i)=>'<button data-mode="'+(i+1)+'" title="'+(i+1)+' · '+name+'" aria-label="'+name+'"><span class="number">'+(i+1)+'</span><span class="label"><small>'+(i<3?'2D':'3D')+'</small>'+label+'</span></button>').join('')+'<button id="style" title="Switch graphics style (Tab)"><kbd>TAB</kbd><span></span></button>';
function bar(){
  for(const el of document.querySelectorAll('[data-mode]')){
    const active=Number(el.dataset.mode)===view.mode;
    el.setAttribute('aria-pressed',active);
    el.querySelector('small').textContent=(active?view.pixel:Number(el.dataset.mode)<4)?'2D':'3D';
  }
  $('style').lastElementChild.textContent=view.pixel?'PIXEL':'3D';
  document.body.classList.toggle('rts',view.mode===8);
  canvas.style.cursor=pov(view.mode)?'default':view.mode===8?'default':'crosshair';
}
function friends(){return b.units.filter(u=>u.team==='friendly'&&!u.mounted);}
function selectAll(){view.selected=new Set(friends().map(u=>u.id));}
function release(){if(document.pointerLockElement)document.exitPointerLock();}
const pad=touchControls();
function touchControls(){
  view.touch=matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0;
  document.body.classList.toggle('touch',view.touch);
  const stick=$('stick'), knob=stick.querySelector('i'), held=new Map();
  const count=$('actions').querySelector('b'), mount=$('actions').querySelector('span');
  const state={x:0,y:0,reset,held,update(hero){
    if(!view.touch)return;
    if(count.textContent!==String(hero.bombs))count.textContent=hero.bombs;
    const label=hero.mounted?'EXIT':'BOARD';
    if(mount.textContent!==label)mount.textContent=label;
  }};
  function steer(e){
    const r=stick.getBoundingClientRect(), radius=r.width*.29;
    const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const d=Math.hypot(x,y), gain=Math.max(0,Math.min(1,(d/radius-.14)/.86))/Math.max(d,1);
    state.x=x*gain;state.y=-y*gain;
    knob.style.transform='translate('+state.x*radius+'px,'+(-state.y*radius)+'px)';
  }
  let look;
  function reset(){
    for(const el of held.values())el.classList.remove('down');
    held.clear();look=null;state.x=state.y=0;knob.style.transform='';
  }
  for(const el of [stick,...$('actions').children]){
    const action=el.dataset.act||'stick';
    el.oncontextmenu=e=>e.preventDefault();
    el.onpointerdown=e=>{
      e.preventDefault();
      if(view.paused||view.mode===8||held.has(action))return;
      audio.unlock();el.setPointerCapture(e.pointerId);
      el.dataset.owner=e.pointerId;held.set(action,el);el.classList.add('down');
      if(el===stick)steer(e);
      else once[action]=true;
    };
    el.onpointermove=e=>{if(el===stick&&held.has(action)&&el.hasPointerCapture(e.pointerId))steer(e)};
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
      if(!held.has(action)||el.dataset.owner!==String(e.pointerId))return;
      held.delete(action);el.classList.remove('down');
      if(el===stick){state.x=state.y=0;knob.style.transform='';}
    };
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!pov(view.mode)||view.paused||look)return;
    look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(look?.id!==e.pointerId)return;
    view.yaw+=(e.clientX-look.x)*.006;
    view.pitch=T.MathUtils.clamp(view.pitch-(e.clientY-look.y)*.005,-1.21,1.15);
    look.x=e.clientX;look.y=e.clientY;
  });
  canvas.addEventListener('lostpointercapture',e=>{if(look?.id===e.pointerId)look=null;});
  return state;
}
function change(mode){
  if(view.paused)return;
  audio.unlock();audio.switchMode();
  const target=mode?mode<4:!view.pixel;
  if(target!==view.pixel){styleFrom=style;styleTime=0;view.pixel=target;}
  if(!mode){bar();return;}
  if(mode!==view.mode){pad.reset();once={};overlay.transition();}
  if(!pov(mode))release();
  if(!pov(view.mode)&&pov(mode)){view.yaw=0;view.pitch=mode===5?-.091:-.049;}
  if(mode===8)selectAll();
  view.mode=mode;
  view.drag=view.mark=null;view.cursor.inside=false;
  rig.switchTo(mode,b);bar();
}
$('bar').onclick=e=>{const el=e.target.closest('button');if(el){change(+el.dataset.mode||0);el.blur();}};
bar();
function clearInputs(){
  pad.reset();keys.clear();mouse=pending=false;once={};view.drag=null;view.cursor.inside=false;
}
let best=0, lastButton=null;
try{best=Number(localStorage.getItem('outpost.best'))||0;}catch{}
function saveScore(){
  if(b.score<=best)return;
  best=b.score;
  try{localStorage.setItem('outpost.best',String(best));}catch{}
}
function openTitle(){
  prepareTitle();
  if(b.status!=='playing')resetBattle();
  clearInputs();release();audio.pause(true);
  view.title=true;view.paused=false;
  $('modal').hidden=true;
  $('controls').inert=$('front').inert=false;
  $('bar').inert=$('pad').inert=true;
  document.body.classList.add('onTitle');
  $('front').hidden=false;$('front').classList.remove('out');
  $('deploy').disabled=false;
  $('deploy').querySelector('span').textContent=b.started?'CONTINUE':'START GAME';
  $('best').textContent=String(best).padStart(7,'0');
  $('deploy').focus({preventScroll:true});
}
function deploy(){
  if(!view.title||view.paused)return;
  clearInputs();view.title=false;
  $('front').inert=true;
  $('bar').inert=$('pad').inert=false;
  document.body.classList.remove('onTitle');
  $('front').classList.add('out');
  setTimeout(()=>{if(!view.title)$('front').hidden=true;},380);
  lastTime=performance.now();
  audio.pause(false);audio.unlock();audio.switchMode();
}
$('deploy').onclick=deploy;
$('home').onclick=openTitle;
$('manual').onclick=()=>setPaused(true,true);
$('settings').onclick=()=>setPaused(true);
window.addEventListener('pagehide',saveScore);
function setPaused(on,help=false){
  clearInputs();view.paused=on;audio.pause(on||view.title);
  $('modal').hidden=!on;
  $('controls').inert=on;
  $('bar').inert=$('pad').inert=on||view.title;
  $('front').inert=on||!view.title;
  if(!on)return;
  release();saveScore();
  const end=b.status!=='playing';
  $('title').textContent=end?(b.status==='won'?'MISSION COMPLETE':'GAME OVER'):(help?'FIELD MANUAL':'PAUSED');
  const row=(a,c)=>'<div><b>'+a+'</b><span>'+c+'</span></div>';
  const tip=view.touch?(view.mode===8?row('Tap or drag','Select troops')+row('Tap ground or enemy','Move or attack'):
    row('Left stick','Move')+row('Hold FIRE','Fire with auto-aim')+row('GRENADE / JUMP','Tap once')+row('BOARD / EXIT','Tap near a friendly tank')+(pov(view.mode)?row('Drag screen','Look around'):'')):side(view.mode)?row('A / D','Move left or right')+row('W / Space','Jump'):
    view.mode===8?row('WASD / Screen edge','Pan camera')+row('Click or drag','Select troops · Shift to add')+row('Right click','Move or attack')+row('Q / X','Select all / Stop')+row('Click minimap','Center camera'):
    row('WASD / Space','Move / Jump')+row(pov(view.mode)?'Click / Esc':'Mouse',pov(view.mode)?'Lock / Release mouse':'Aim at cursor');
  $('info').innerHTML=end?row('SCORE',b.score.toLocaleString('en-US'))+row('POWs rescued',b.rescued+' / 4')+row('Bunkers destroyed',(4-b.fortsRemaining)+' / 4'):
    '<p>Destroy all four bunkers. Rescue POWs for a heavy machine gun (H). Green medkits restore full health. Grenade pickups (G) refill all five grenades.</p>'+
    row(view.touch?'Mode / Style':'1 – 8 / Tab','Switch view / Graphics style')+tip+
    (view.mode===8||view.touch?'':row('Left click / J','Fire / Auto-aim · Unlimited ammo')+row('Right click / K / G','Throw a grenade')+row('E','Board or exit a friendly tank'))+
    (view.touch?'':row('P / M / F','Pause / Mute / Fullscreen'));
  $('resume').textContent=view.title?'BACK':end?'RESTART  ↵':view.touch?'RESUME':'RESUME  ·  P';
  $('home').hidden=view.title;
  $('mix').hidden=end||(view.title&&help);
  $('info').hidden=view.title&&!help;
  if(view.title){
    lastButton=help?$('manual'):$('settings');
    $('title').textContent=help?'CONTROLS':'AUDIO';
  }
  $('box').scrollTop=0;
  $('resume').focus({preventScroll:true});
  for(const slider of document.querySelectorAll('#mix input')){
    const refresh=()=>slider.nextElementSibling.textContent=slider.value+'%';
    slider.value=Math.round(audio.levels[slider.name]*100);
    slider.oninput=()=>{audio.adjust(slider.name,+slider.value/100);refresh();};
    refresh();
  }
}
function resetBattle(){
    b=createBattle(core);view.mode=1;view.yaw=0;view.pitch=-.048;view.pixel=true;
    view.mark=null;view.selected.clear();style=styleTime=1;
    for(const [id,o] of actors)removeActor(id,o);
    rig.reset();fx.reset();overlay.clear();bar();
}
function resume(){
  if(view.title){
    setPaused(false);lastButton?.focus();return;
  }
  if(b.status!=='playing')resetBattle();
  audio.unlock();setPaused(false);lastTime=performance.now();
}
$('resume').onclick=resume;
$('pause').onclick=()=>setPaused(true);
$('how').onclick=()=>setPaused(true,true);
function toggleMute(){
  view.muted=!view.muted;audio.unlock();audio.mute(view.muted);
  $('wave').setAttribute('d',view.muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14');
  $('sound').setAttribute('aria-pressed',!view.muted);
}
$('sound').onclick=toggleMute;
if(!document.fullscreenEnabled)$('fs').hidden=true;
function full(){
  if(!document.fullscreenEnabled)return;
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen().catch(()=>{});
}
$('fs').onclick=full;
window.addEventListener('blur',()=>{clearInputs();if(!view.title&&!view.paused&&b.started)setPaused(true);});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!view.title&&!view.paused)setPaused(true);});
document.addEventListener('pointerlockchange',()=>{
  document.body.classList.toggle('locked',!!document.pointerLockElement);
  if(!document.pointerLockElement)mouse=false;
});
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(view.title&&!view.paused){
    if(e.repeat){e.preventDefault();return;}
    if(k==='F1'||k==='Slash'){e.preventDefault();setPaused(true,true);}
    if(k==='KeyF')full();
    if(k==='KeyM')toggleMute();
    if(k.startsWith('Arrow')){
      e.preventDefault();
      const items=[...document.querySelectorAll('#menu button')];
      const d=k==='ArrowUp'||k==='ArrowLeft'?-1:1;
      items[(items.indexOf(e.target)+d+items.length)%items.length].focus();
    }
    if((k==='Enter'||k==='Space')&&e.target.tagName!=='BUTTON'){e.preventDefault();deploy();}
    return;
  }
  if((k==='Enter'||k==='Space')&&e.repeat){e.preventDefault();return;}
  if(view.paused&&k==='Tab'){
    e.preventDefault();
    const items=[...$('box').querySelectorAll('input,button')].filter(el=>el.getClientRects().length);
    items[(items.indexOf(e.target)+(e.shiftKey?-1:1)+items.length)%items.length].focus();
    return;
  }
  if(view.paused&&e.target.tagName==='BUTTON'&&(k==='Enter'||k==='Space'))return;
  if(view.paused&&e.target.tagName==='INPUT'&&k.startsWith('Arrow'))return;
  if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','F1'].includes(k))e.preventDefault();
  if(e.repeat)return;
  if(view.paused){
    if(k==='Enter'||k==='Escape'||k==='KeyP'||k==='F1')resume();
    return;
  }
  audio.unlock();
  if(/^Digit[1-8]$|^Numpad[1-8]$/.test(k)){change(+k.slice(-1));return;}
  if(k==='Tab'){change(0);return;}
  if(k==='KeyP'||k==='F1'||k==='Slash'){setPaused(true,k!=='KeyP');return;}
  if(k==='KeyM'){toggleMute();return;}
  if(k==='KeyF'){full();return;}
  keys.add(k);
  if(view.mode===8){
    if(k==='KeyQ')selectAll();
    if(k==='KeyX')b.stop(view.selected);
    return;
  }
  if(k==='KeyW'&&side(view.mode)||k==='Space')once.jump=true;
  if(k==='KeyG'||k==='KeyK')once.grenade=true;
  if(k==='KeyE')once.mount=true;
  if(k==='KeyJ')once.fire=true;
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function cursor(e){Object.assign(view.cursor,{x:e.clientX,y:e.clientY,inside:e.target===canvas});}
window.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'&&view.mode!==8)return;
  cursor(e);if(view.paused)return;
  // With another button already held, Pointer Events reports button changes
  // as pointermove. Only act on the changed button, never on ordinary motion.
  if(view.mode!==8&&e.pointerType==='mouse'){
    if(e.button===0&&!(e.buttons&1))mouse=false;
    if(e.target===canvas&&((e.button===2&&e.buttons&2)||(e.button===0&&e.buttons&1)))weaponDown(e.button);
  }
  if(pov(view.mode)&&(document.pointerLockElement===canvas||mouse)){
    view.yaw+=e.movementX*.00225;
    view.pitch=T.MathUtils.clamp(view.pitch-e.movementY*.0021,-1.21,1.15);
  }
  if(view.drag){view.drag.x1=e.clientX;view.drag.y1=e.clientY;}
});
canvas.addEventListener('pointerleave',()=>{view.cursor.inside=false;});
canvas.oncontextmenu=e=>e.preventDefault();
function rtsAction(action){
  if(typeof action==='string'&&action.startsWith('unit:')){
    const id=Number(action.slice(5));
    if(friends().some(u=>u.id===id))view.selected=new Set([id]);
  }
  if(action==='select')selectAll();
  if(action==='stop'){b.stop(view.selected);view.mark=null;}
  if(action==='ally'||action==='slug'){
    const u=b.reinforce(action);if(u)view.selected.add(u.id);
  }
  if(action==='center')rig.pan.set(b.hero.x+5,0,b.hero.z);
  if(typeof action==='number')rig.pan.set(action,0,0);
}
canvas.addEventListener('pointerdown',e=>{
  if(view.paused)return;
  e.preventDefault();audio.unlock();
  if(e.pointerType==='touch'&&view.mode!==8)return;
  cursor(e);
  const x=e.clientX,y=e.clientY;
  if(view.mode===8){
    const action=overlay.hit(x,y);
    if(action!=null&&e.button===0){rtsAction(action);return;}
    if(e.button===0)view.drag={x,y,x1:x,y1:y,add:e.shiftKey};
    if(e.button===2&&view.selected.size)issueOrder(x,y);
    return;
  }
  weaponDown(e.button);
});
function issueOrder(x,y){
      const target=rig.pick(b,'enemy',x,y),ground=rig.point(x,y);
      const tx=target?.x??T.MathUtils.clamp(ground.x,-6,110);
      const tz=target?.z??T.MathUtils.clamp(ground.z,-5,5);
      b.command(view.selected,tx,tz,target?.id);
      view.mark={x:tx,y:.13,z:tz,attack:!!target,t:b.time};
}
function weaponDown(button){
  if(button===2)once.grenade=true;
  if(button===0){
    if(pov(view.mode)&&!document.pointerLockElement)canvas.requestPointerLock()?.catch(()=>{});
    mouse=pending=true;
  }
}
window.addEventListener('pointercancel',()=>{view.drag=null;});
window.addEventListener('pointerup',e=>{
  if(e.button!==0||(e.pointerType==='touch'&&view.mode!==8))return;
  mouse=false;
  const d=view.drag;if(!d)return;
  const {x,y,x1,y1}=d;
  const found=Math.hypot(x-x1,y-y1)<7?[rig.pick(b,'friendly',x,y)].filter(Boolean):
    friends().filter(u=>{
      const q=rig.project(u,u.height*.38);
      return q.visible&&(q.x-x)*(q.x-x1)<=0&&(q.y-y)*(q.y-y1)<=0;
    });
  if(e.pointerType==='touch'&&!found.length&&Math.hypot(x-x1,y-y1)<7&&view.selected.size){
    issueOrder(x,y);view.drag=null;return;
  }
  if(!d.add)view.selected.clear();
  for(const u of found)view.selected.add(u.id);
  view.drag=null;
});
function controls(dt){
  const {mode,cursor:c,yaw,pitch}=view;
  const held=(...s)=>+s.some(k=>keys.has(k));
  const dx=pad.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
  const dy=pad.y+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
  if(mode===8){
    const edge=!view.touch&&c.inside&&!view.drag;
    rig.panCamera(dx+(edge?+(c.x>innerWidth-14)- +(c.x<14):0),
                  dy+(edge?+(c.y<14)- +(c.y>innerHeight-14):0),dt);
    return {mode};
  }
  const auto=pad.held.has('fire')||held('KeyJ')||once.fire;
  const pointing=mouse||pending;
  const aim=(!auto&&(pointing||(once.grenade&&!view.touch&&(pov(mode)||c.inside))||(!side(mode)&&!pov(mode)&&c.inside)))?rig.aim(b,mode,c.x,c.y):null;
  const args={...once,mode,forward:side(mode)?dx:dy,right:side(mode)?0:dx,fire:auto||pointing,aim,yaw,pitch};
  once={};pending=false;return args;
}
function process(){
  for(const e of b.events){
    if(e.type==='popup')overlay.toast(e.text,b.time);
    const first=e.id===b.hero.id&&gun.visible&&rig.shot.weapon>.55;
    const mesh=first?gun:actors.get(e.id)?.mesh;
    const cel=actors.get(e.id)?.cel;
    const muzzle=!first&&cel?.sprite.visible?cel.muzzle.clone():mesh?.userData.muzzle?.getWorldPosition(new T.Vector3());
    const actor=e.id?b.units.find(u=>u.id===e.id):null;
    fx.onEvent(e,muzzle,first,actor);audio.play(e,b.hero);
  }
  b.events.length=0;
}
function render(now){
  const dt=lastTime?Math.min(.0667,Math.max(.001,(now-lastTime)*.001)):1/60;
  lastTime=now;
  if(!view.title&&!view.paused){
    b.step(dt,controls(dt));pad.update(b.hero);
    const cam=rig.update(dt,b,view,fx.shake);
    styleTime=Math.min(1,styleTime+dt/.68);
    style=T.MathUtils.lerp(styleFrom,+view.pixel,.5-.5*Math.cos(Math.PI*styleTime));
    world.update(b.time,camera,cam);
    const palm=sync(dt);process();
    audio.update(b);
    fx.update(b.time,dt,b.shots,cam.focus,view.mode,view.pixel,palm);

    const pilot=b.hero.mounted?b.units.find(u=>u.id===b.hero.mountId):b.hero;
    display.draw(b.time,view.mode,style,pilot.hit*.54,cam);
    overlay.draw(b,pilot);
    if(b.status!=='playing')setPaused(true);
  }
  requestAnimationFrame(render);
}
if(/^#[1-8]$/.test(location.hash)){
  view.mode=Number(location.hash[1]);view.pixel=view.mode<=3;style=+view.pixel;
  view.pitch=view.mode===5?-.091:-.049;
  if(view.mode===8)selectAll();
  rig.switchTo(view.mode,b);bar();
}
if(view.title)openTitle();
render(performance.now());
$('boot').hidden=true;document.body.dataset.ready='true';
// Local, read-only telemetry for reproducible offline Chrome play tests.
window.missionReport=()=>({
  ...display.stats,title:view.title,camera:{...rig.shot,position:camera.position.toArray(),style},time:b.time,mode:view.mode,pixel:view.pixel,paused:view.paused,status:b.status,
  position:[b.hero.x,b.hero.y,b.hero.z],hp:b.hero.hp,ammo:'∞',bulletsFired:b.hero.bulletsFired,bombs:b.hero.bombs,score:b.score,
  mounted:b.hero.mounted,heavy:b.hero.heavy,selected:[...view.selected],resources:b.resources,
  throwAge:b.hero.throwing?.age??null,grenades:b.shots.filter(p=>p.hand).length,
  supply:b.supply,forts:b.fortsRemaining,started:b.started,shots:b.shots.length,muted:view.muted,
  yaw:view.yaw,pitch:view.pitch,pan:rig.pan.toArray(),
  units:b.units.map(u=>({id:u.id,kind:u.kind,team:u.team,hp:u.hp,pos:[u.x,u.y,u.z],screen:rig.project(u,u.kind==='heli'?0:u.height*.48),order:u.order}))
});
}
