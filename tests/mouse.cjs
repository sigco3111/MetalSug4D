const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(require.resolve('playwright-core',{paths:[process.cwd(),path.resolve('../Yeouido')]}));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1152,height:648}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 p.on('requestfailed',r=>errors.push(r.url()));
 await p.goto(require('node:url').pathToFileURL(path.resolve('MetalSug4D.html')).href+'#1');
 await p.waitForSelector('[data-ready=true]');
 const state=()=>p.evaluate(()=>missionReport());
 const wait=async dt=>p.waitForFunction(t=>missionReport().time>=t,(await state()).time+dt,{timeout:5000});
 const right={button:'right'};
 await p.mouse.move(800,315);
 await p.mouse.down(right);await wait(.6);await p.mouse.move(804,310);await p.mouse.up(right);
 assert.equal((await state()).bombs,4);assert.equal((await state()).bulletsFired,0);
 for(const mode of [1,4]){
   await p.keyboard.press('Digit'+mode);await wait(1.2);
   const before=await state();
   await p.mouse.down();await wait(.25);
   await p.mouse.down(right);await wait(.12);await p.mouse.up(right);
   await wait(.29);await p.mouse.up();await wait(.15);
   const after=await state();
   console.log(mode,before.bombs,after.bombs,before.bulletsFired,after.bulletsFired);
   assert.equal(after.bombs,before.bombs-1);assert.ok(after.bulletsFired>before.bulletsFired);
   await wait(.32);assert.equal((await state()).bulletsFired,after.bulletsFired);
 }
 await p.keyboard.press('Digit8');await wait(1.2);
 const prev=await state();
 await p.mouse.click(660,350,right);await wait(.1);
 const end=await state();assert.equal(end.bombs,prev.bombs);
 assert.ok(end.units.some(u=>u.team==='friendly'&&u.order));
 assert.deepEqual(errors,[]);console.log('PASS held RMB, simultaneous LMB/RMB, RTS command');

 await p.reload();await p.waitForSelector('[data-ready=true]');
 const capture=name=>p.screenshot({path:'build/resupply/'+name+'.jpg',quality:92});
 const packs=s=>s.units.filter(u=>u.kind==='grenades');
 const opening=await state();
 assert.equal(opening.bombs,5);assert.equal(packs(opening).length,1);
 await capture('start');
 for(let i=1;i<=6;i++){
   await p.mouse.click(815,335,right);
   await wait(.48);
   const s=await state();
   assert.equal(s.bombs,Math.max(0,5-i));
   if(i===6)assert.equal(s.throwAge,null);
 }
 await capture('empty');
 await p.keyboard.down('KeyD');
 await p.waitForFunction(()=>missionReport().heavy);
 assert.equal((await state()).bombs,0);
 await p.waitForFunction(()=>missionReport().bombs===5);
 await p.keyboard.up('KeyD');
 assert.equal(packs(await state()).length,0);
 await capture('refilled');
 await p.mouse.click(815,335,right);await wait(.5);
 assert.equal((await state()).bombs,4);
 await p.mouse.down();
 await p.waitForFunction(()=>missionReport().units.some(u=>u.kind==='grenades'));
 const next=await state();
 assert.notEqual(packs(next)[0].id,packs(opening)[0].id);
 await capture('new-pack');
 const key=packs(next)[0].pos[0]>next.position[0]?'KeyD':'KeyA';
 await p.keyboard.down(key);
 await p.waitForFunction(()=>missionReport().bombs===5,null,{timeout:6000});
 await p.keyboard.up(key);
 await p.waitForFunction(()=>missionReport().bulletsFired>105,null,{timeout:30000});
 await p.mouse.up();
 const final=await state();
 assert.equal(final.ammo,'∞');assert.equal(final.heavy,true);
 assert.equal(final.bombs,5);
 assert.deepEqual(errors,[]);console.log('PASS 5 throws, blocked sixth, 2 pickups, respawn and sustained LMB',final.bulletsFired);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
