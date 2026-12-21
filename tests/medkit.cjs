const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(require.resolve('playwright-core',{paths:[process.cwd(),path.resolve('../Yeouido')]}));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1152,height:648}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(require('node:url').pathToFileURL(path.resolve('MetalSug4D.html')).href+'#1');
 await p.waitForSelector('[data-ready=true]');
 const capture=name=>p.screenshot({path:'build/medkit/'+name+'.jpg',quality:90});
 const state=()=>p.evaluate(()=>missionReport());
 const kit=s=>s.units.find(u=>u.kind==='medkit');
 const first=kit(await state());
 await p.keyboard.down('KeyD');
 await p.waitForFunction(()=>missionReport().position[0]>7.1);
 await p.keyboard.up('KeyD');
 await p.waitForFunction(()=>missionReport().hp<100);
 await capture('before');
 const before=await state();
 assert.ok(kit(before));
 await p.keyboard.down('KeyD');
 await p.waitForFunction(()=>!missionReport().units.some(u=>u.kind==='medkit'));
 await p.keyboard.up('KeyD');
 const after=await state();
 console.log(before.hp,after.hp);
 assert.equal(after.hp,100);
 await capture('after');
 await p.waitForFunction(()=>missionReport().units.some(u=>u.kind==='medkit'));
 assert.notEqual(kit(await state()).id,first.id);
 assert.deepEqual(errors,[]);console.log('PASS medkit respawn');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
