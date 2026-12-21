import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBattle } from '../src/battle.js';

const wasm = new WebAssembly.Instance(
  new WebAssembly.Module(readFileSync(new URL('../build/core.wasm', import.meta.url)))
).exports;

for (const core of [null, wasm]) {
  const fresh = () => createBattle(core);
  for (const fps of [30, 60, 144]) {
    const squad = fresh();
    const ally = squad.units.find(u => u.kind === 'ally');
    const march = frames => {
      for (let i=0; i<frames; i++) squad.step(1/fps,{mode:1, forward:1, fire:true});
    };
    march(fps/2);
    const x=ally.x, tankX=squad.slug.x;
    march(fps/2);
    assert.ok(ally.x-x > 2.2 && squad.slug.x-tankX < 1.95);
    march(fps);
    squad.step(.4,{mode:1});
    assert.equal(ally.move,0);
    assert.ok(squad.slug.move>0);
    squad.step(1,{mode:1});
    assert.equal(squad.slug.move,0);
    assert.ok(Math.abs(squad.hero.x-squad.slug.x-3.7)<.08);
  }
  const b = fresh();
  for (let mode = 1; mode <= 8; mode++) b.step(.4, { mode });
  assert.equal(b.started, false);
  assert.equal(b.hero.hp, 100);
  assert.equal(b.hero.x, 0);
  assert.ok(b.events.some(e => e.type === 'explosion' && e.z < -10));

  b.step(.5, { mode: 1, forward: 1 });
  assert.equal(b.rescued, 1);
  assert.ok(b.units.some(u => u.kind === 'crate'));
  b.step(.36, { mode: 7, forward: 1 });
  assert.equal(b.hero.heavy, true);
  assert.ok(b.events.some(e => e.text === 'HEAVY MACHINE GUN!'));
  assert.equal(b.hero.bombs, 5);
  const score = b.score;
  b.step(.01, { mode: 1, jump: true, grenade: true, fire: true });
  assert.ok(b.hero.throwing);
  assert.equal(b.shots.some(p=>p.hand),false);
  const x = b.hero.x, y = b.hero.y, roster = b.units;
  for (let mode = 2; mode <= 8; mode++) b.step(1 / 120, { mode });
  assert.equal(b.units, roster);
  assert.equal(b.hero.x, x);
  assert.ok(b.hero.y > y);
  b.step(.19,{mode:1});
  assert.equal(b.shots.filter(p=>p.hand).length,1);
  const projectile=b.shots.find(p=>p.hand), bombX=projectile.x;
  assert.equal(b.hero.bombs, 4);
  assert.ok(b.score >= score);
  assert.equal(b.hero.bulletsFired, 1);
  b.step(.05, { mode: 4 });
  assert.ok(b.shots.includes(projectile) && projectile.x > bombX);
  b.step(1.5, { mode: 5 });
  assert.equal(b.hero.bulletsFired, 1);
  assert.equal(b.hero.y, 0);
  assert.ok(!b.shots.includes(projectile));

  const c = fresh();
  c.step(.2, { mode: 1, mount: true, fire: true });
  assert.equal(c.hero.mounted, true);
  assert.equal(c.hero.mountId, c.slug.id);
  assert.equal(c.hero.bulletsFired, 0);
  assert.ok(c.shots.some(s => s.team === 'friendly' && s.kind === 'shell'));
  c.step(.2, { mode: 4, forward: 1, yaw: Math.PI / 2 });
  assert.equal(c.hero.x, c.slug.x);
  assert.equal(c.hero.z, c.slug.z);
  assert.ok(c.hero.z > -1.5);
  c.step(.2, { mode: 7, mount: true });
  assert.equal(c.hero.mounted, false);

  for (let mode=1; mode<=7; mode++) {
    const g=fresh();
    const packs=()=>g.units.filter(u=>u.kind==='grenades');
    for (let i=0;i<6;i++) {
      g.step(.5,{mode,grenade:true});
      assert.equal(g.hero.bombs,Math.max(0,4-i));
    }
    assert.equal(g.events.filter(e=>e.type==='fire'&&e.id===g.hero.id&&e.kind==='grenade').length,5);
    g.step(1.3,{mode,forward:1});
    assert.equal(g.hero.bombs,5);
    assert.equal(packs().length,0);
    g.step(.5,{mode,grenade:true});
    g.step(2.3,{mode,fire:true});
    assert.equal(g.hero.bombs,4);
    assert.equal(packs().length,1);
    const dx=packs()[0].x-g.hero.x;
    g.step(Math.abs(dx)/g.hero.speed,{mode,forward:Math.sign(dx)});
    assert.equal(g.hero.bombs,5);
    assert.equal(packs().length,0);
  }
  const medic = fresh();
  medic.step(1.6,{mode:1,forward:1});
  assert.ok(medic.hero.hp<100);
  medic.step(.3,{mode:1,forward:1});
  assert.equal(medic.hero.hp,100);
  assert.ok(!medic.units.some(u=>u.kind==='medkit'));
  medic.step(8.3,{mode:1});
  assert.ok(medic.units.some(u=>u.kind==='medkit'));
  const full = fresh();
  full.step(1.42,{mode:1,forward:1});
  full.step(.5,{mode:1,grenade:true});
  assert.equal(full.hero.bombs,4);
  full.step(.5,{mode:1,forward:-1});
  full.step(.5,{mode:1,forward:1});
  assert.equal(full.hero.bombs,5);
  full.step(10,{mode:1,fire:true});
  assert.ok(full.hero.bulletsFired>=120 && full.hero.heavy);
  const rifle = fresh();
  rifle.step(10,{mode:1,fire:true});
  assert.ok(rifle.hero.bulletsFired>=50 && !rifle.hero.heavy);
  const tactical = fresh();
  const ids = new Set([tactical.hero.id, tactical.slug.id]);
  const bunker = tactical.units.find(u => u.kind === 'bunker');
  tactical.command(ids, bunker.x, bunker.z, bunker.id);
  tactical.step(.25, { mode: 8 });
  assert.equal(tactical.hero.order.targetId, bunker.id);
  assert.equal(tactical.slug.order.targetId, bunker.id);
  assert.ok(bunker.hp < bunker.maxHp);
  tactical.stop(ids);
  assert.equal(tactical.hero.order, null);
  assert.equal(tactical.slug.order, null);
  tactical.command(ids, 10, 2);
  tactical.step(.5, { mode: 8 });
  assert.ok(tactical.hero.x > 0 && tactical.slug.x > -3.7);
  tactical.resources = tactical.costs.slug;
  assert.ok(tactical.reinforce('slug'));
  assert.equal(tactical.supply, 8);
  assert.equal(tactical.reinforce('ally'), null);
  tactical.resources = 5000;
  assert.ok(tactical.reinforce('slug'));
  assert.equal(tactical.reinforce('slug'), null);
  assert.equal(tactical.supply, 11);

  const aim = fresh();
  const foe = aim.units.find(u => u.kind === 'rifle');
  aim.step(.1, { mode: 4, fire: true, aim: { x: 0, y: 8, z: 30 } });
  assert.equal(foe.hp, foe.maxHp);
  aim.step(.15, { mode: 4, fire: true, aim: { ...foe, y: 1.3 } });
  assert.ok(foe.hp < foe.maxHp);

  for (const scenario of ['run', 'fight', 'tank', 'cycle', 'rts']) {
    const game = fresh();
    const observed = new Set();
    if (scenario === 'rts') game.command([1, 2, 3], 108, 0);
    for (let i = 0; i < 60 * 90 && game.status === 'playing'; i++) {
      const mode = scenario === 'cycle' ? 1 + Math.floor(i / 60) % 8 : scenario === 'rts' ? 8 : 1;
      game.step(1 / 60, {
        mode, forward: mode === 8 ? 0 : 1, fire: scenario !== 'run' && mode !== 8,
        mount: scenario === 'tank' && i === 0
      });
      for (const e of game.events) {
        assert.ok([e.x, e.y, e.z].every(Number.isFinite));
        if (e.type === 'fire') observed.add(e.kind);
      }
      game.events.length = 0;
      assert.ok(game.hero.bombs >= 0 && game.hero.bombs <= 5);
      assert.ok(game.hero.x <= game.frontline);
    }
    assert.equal(game.status, scenario === 'run' ? 'lost' : 'won', scenario);
    if (game.status === 'won') assert.equal(game.fortsRemaining, 0);
    if (scenario === 'fight') {
      assert.equal(game.rescued, 4);
      for (const weapon of ['rifle', 'heavy', 'missile', 'grenade', 'cannon']) assert.ok(observed.has(weapon));
    }
    console.log(core ? 'WASM' : 'JS', scenario, game.status, game.time.toFixed(2), game.score);
  }
}
