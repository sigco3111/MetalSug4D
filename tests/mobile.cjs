const path=require('path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright-core',{paths:[process.cwd(),path.resolve('../Yeouido')]}));
(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.argv[2]||require('url').pathToFileURL(path.resolve('MetalSug4D.html')).href);
 await p.waitForSelector('[data-ready=true]');
 const s=()=>p.evaluate(()=>missionReport()), wait=async dt=>p.waitForFunction(t=>missionReport().time>t,(await s()).time+dt);
 const screen=name=>p.screenshot({path:'build/'+name+'.jpg'});
 const tap=action=>p.locator('[data-act='+action+']').tap();
 const mountLabel=()=>p.locator('[data-act=mount] span').innerText();
 await screen('mobile-title');
 await p.locator('#deploy').tap();
 await wait(.45);await screen('mobile');
 assert.equal(await mountLabel(),'BOARD');
 await tap('mount');await wait(.12);assert.ok((await s()).mounted);
 assert.equal(await mountLabel(),'EXIT');
 await tap('mount');await wait(.12);assert.ok(!(await s()).mounted);
 await tap('jump');await wait(.12);assert.ok((await s()).position[1]>0);
 await tap('grenade');await wait(.12);assert.equal((await s()).bombs,4);
 const cd=await p.context().newCDPSession(p);
 const center=async(sel,id)=>{const r=await p.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2,id}};
 const event=(type,...touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
 const j=await center('#stick',1),f=await center('[data-act=fire]',2),before=await s();
 await event('touchStart',j);await event('touchStart',j,f);
 await event('touchMove',{...j,x:j.x+43},f);await wait(.65);await screen('moving');
 await event('touchEnd');await wait(.16);
 const after=await s();console.log(before.position,after.position,after.bulletsFired);
 assert.ok(after.position[0]>before.position[0]+2&&after.bulletsFired>1);
 await wait(.32);assert.equal((await s()).bulletsFired,after.bulletsFired);assert.equal((await s()).position[0],after.position[0]);
 await p.locator('[data-mode="4"]').tap();await wait(1.1);
 await event('touchStart',{id:3,x:400,y:160});await event('touchMove',{id:3,x:490,y:155});await event('touchEnd');await wait(.1);assert.ok((await s()).yaw>.2);
 await p.setViewportSize({width:390,height:844});await wait(.32);await screen('portrait');
 await tap('fire');await wait(.2);assert.ok((await s()).bulletsFired>after.bulletsFired);
 await p.setViewportSize({width:844,height:390});
 await p.locator('[data-mode="8"]').tap();await wait(1.2);
 assert.equal(await p.locator('#stick').isVisible(),false);
 await p.touchscreen.tap(503,180);await wait(.05);
 assert.ok((await s()).units.some(u=>u.team==='friendly'&&u.order));
 assert.deepEqual(errors,[]);console.log('PASS mobile');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
