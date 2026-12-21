// Coordinates are in metres. +X follows the road, +Y is up and +Z is camera-right
// when facing the forward objective. The camera never owns any combat state.
export const MAX_BOMBS = 5;
export const RELEASE = .24, THROW_TIME = .42;
export function createBattle(physics = null) {
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const advance = physics?.advance ?? ((p, v, dt, lo, hi) => clamp(p + v * dt, lo, hi));
  const ballistic = physics?.ballistic ?? ((p, v, g, dt) => p + (v - g * dt * .5) * dt);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const friendly = 'friendly', enemy = 'enemy', neutral = 'neutral';
  const stats = {
    // team, life, collision radius, height, move speed, score, resource reward
    hero:      [friendly, 100, .39, 2, 4.75, 0, 0],
    ally:      [friendly,  85, .38, 2, 4.55, 0, 0],
    slug:      [friendly, 450, 1.2, 2.37, 4.35, 0, 0],
    pow:       [neutral,    1, .36, 1.78, 0, 0, 0],
    crate:     [neutral,    1, .42,  .88, 0, 0, 0],
    medkit:    [neutral,    1, .42,  .88, 0, 0, 0],
    grenades:  [neutral,    1, .38,  .76, 0, 0, 0],
    rifle:     [enemy,     36, .39, 2, 1.4, 200, 15],
    grenadier: [enemy,     48, .39, 2, 1.3, 350, 20],
    tank:      [enemy,    250, 1.3, 2,  .8, 1500, 65],
    heli:      [enemy,    170, 1.4, 1.68, 0, 1200, 50],
    bunker:    [enemy,    425, 1.6, 2.48, 0, 2500, 100]
  };
  const muzzles = {
    slug: [2.45, 1.77, 0], tank: [2.65, 1.5, 0],
    heli: [1.57, -.4, 0], bunker: [2.15, 1.19, 0]
  };
  const rifleMuzzle = [1.227, 1.31, .137];
  const b = {
    units: [], shots: [], events: [], time: 0, started: false, status: 'playing',
    score: 0, resources: 350, supply: 0, maxSupply: 12, costs: { ally: 100, slug: 300 },
    rescued: 0, distance: 0, remaining: 0, fortsRemaining: 0, frontline: 14,
    objective: 'DESTROY REBEL FORTIFICATIONS',
    step, command, stop, reinforce
  };
  let nextId = 1, seed = 433, ambientIn = .18, idleFireIn = .34, lastMode = 1;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const byId = id => b.units.find(u => u.id === id && u.hp > 0);
  const supply = u => u.kind === 'slug' ? 3 : 1;
  const emit = (type, p, data) => b.events.push({ type, x: p.x, y: p.y, z: p.z, ...data });
  const popup = (where, text) => emit('popup', where, { text });
  const center = u => ({ x: u.x, y: u.y + (u.kind === 'heli' ? 0 : u.height * .58), z: u.z });
  const isSide = mode => mode === 1 || mode === 7;
  const isPOV = mode => mode >= 3 && mode <= 5;

  function spawn(kind, x, z, y = 0) {
    const [team, hp, radius, height, speed] = stats[kind];
    const u = {
      id: nextId++, kind, team, x, y, z, homeX: x, homeY: y, homeZ: z,
      hp, maxHp: hp, radius, height, speed, yaw: team === enemy ? Math.PI : kind==='pow' ? -2.86 : 0,
      pitch: 0, vy: 0, move: 0, fire: 0, hit: 0, invulnerable: 0,
      cooldown: (kind === 'grenades' || kind === 'medkit') ? 0 : .55 + random() * 1.1, burst: 0, order: null
    };
    b.units.push(u);
    if (team === enemy) b.remaining++;
    if (team === friendly) b.supply += supply(u);
    if (kind === 'bunker') b.fortsRemaining++;
    return u;
  }

  const hero = b.hero = Object.assign(spawn('hero', 0, 0), {
    bulletsFired: 0, bombs: MAX_BOMBS, heavy: false, credits: 2,
    mounted: false, mountId: null, cooldown: 0,
    grenadeCooldown: 0, throwing: null, direction: 1
  });
  b.slug = spawn('slug', -3.7, -2);
  spawn('ally', -1.8, 2.5);
  // Each emplacement has a different approach. Every survivor drops a supply box.
  for (const row of [
    ['pow', 2.9, 1.95], ['rifle', 7.6, -.23], ['grenadier', 9.6, 2.5],
    ['rifle', 11.3, -3.4], ['heli', 8.7, -3.8, 4.74], ['bunker', 14, 2.92],
    ['tank', 20, -.94], ['rifle', 23, -2.7], ['rifle', 26, .8],
    ['pow', 28, 1.7], ['grenadier', 33, 2.9], ['rifle', 34, -2.5],
    ['tank', 37, -1.8], ['rifle', 40, 2.9], ['bunker', 43, 2.3],
    ['rifle', 47, -3.1], ['grenadier', 49, .6], ['heli', 51, -2.5, 5.6],
    ['pow', 54, -2.3], ['rifle', 59, 2.2], ['tank', 62, -2.5],
    ['rifle', 64, 2.7], ['grenadier', 67, -1.8], ['rifle', 70, 2.7],
    ['bunker', 73, -2.4], ['heli', 77, 2.4, 6.4], ['rifle', 80, -2.6],
    ['pow', 83, .6], ['tank', 87, 3.1], ['rifle', 89, -2.6],
    ['grenadier', 92, 1.3], ['rifle', 95, -3.2], ['heli', 98, -.5, 5.3],
    ['tank', 100, -2.5], ['rifle', 101, 2.6], ['bunker', 105, 1.8]
  ]) spawn(...row);

  function orderUnits(ids) {
    const set = new Set();
    for (const id of ids) {
      const u = byId(id === hero.id && hero.mounted ? hero.mountId : id);
      if (u?.team === friendly) set.add(u);
    }
    return [...set];
  }

  function command(ids, x, z, targetId) {
    const group = orderUnits(ids);
    if (!group.length || b.status !== 'playing') return;
    const target = byId(targetId);
    const attack = target?.team === enemy;
    if (!attack && (!Number.isFinite(x) || !Number.isFinite(z))) return;
    b.started = true;
    for (const [index, u] of group.entries()) {
      const rank = Math.floor(index / 3), count = Math.min(3, group.length - rank * 3);
      u.order = {
        x: clamp((attack ? target.x : x) - rank * 2.65, -6, 110),
        z: clamp((attack ? target.z : z) + (index % 3 - (count - 1) / 2) * 2.5, -5, 5),
        targetId: attack ? target.id : null
      };
    }
  }

  function stop(ids) {
    for (const u of orderUnits(ids)) u.order = null;
  }

  function reinforce(type) {
    if (b.status !== 'playing' || !['ally', 'slug'].includes(type)) return null;
    if (b.resources < b.costs[type] || b.supply + supply({ kind: type }) > b.maxSupply) {
      popup(hero, b.resources < b.costs[type] ? 'INSUFFICIENT RESOURCES' : 'SUPPLY LIMIT');
      return null;
    }
    b.resources -= b.costs[type];
    b.started = true;
    const u = spawn(type, Math.max(-6, hero.x - 4.8), b.supply % 2 ? 3.8 : -3.8);
    if (type === 'slug' && b.slug.hp <= 0) b.slug = u;
    popup(u, type === 'slug' ? 'ARMOR DEPLOYED' : 'REINFORCEMENTS');
    return u;
  }

  function nearest(u, team, range, priority = false) {
    let best, min = Infinity;
    for (const t of b.units) {
      if (t.team !== team || t.hp <= 0 || t.mounted) continue;
      const d = distance(u, t);
      if (d > range + t.radius) continue;
      const cost = d + (priority && (t.x - u.x) * hero.direction < -.4 ? 4 : 0);
      if (cost < min) { best = t; min = cost; }
    }
    return best;
  }

  function face(u, p) {
    const dx = p.x - u.x, dz = p.z - u.z;
    if (Math.abs(dx) + Math.abs(dz) > .001) u.yaw = Math.atan2(dz, dx);
    u.pitch = Math.atan2(p.y - center(u).y, Math.hypot(dx, dz));
  }

  function move(u, dx, dz, dt, speed = u.speed) {
    const len = Math.max(1, Math.hypot(dx, dz));
    const vx = speed * dx / len, vz = speed * dz / len;
    const limit = u.team === friendly && b.fortsRemaining ? b.frontline - 2.3 - u.radius : 110;
    u.x = advance(u.x, vx, dt, -6, limit);
    u.z = advance(u.z, vz, dt, -5, 5);
    u.move = Math.min(1, Math.hypot(u.x >= limit && vx > 0 ? 0 : vx, vz) / u.speed);
    if (u.move > .03) { u.yaw = Math.atan2(dz, dx); u.pitch = 0; }
  }

  function goTo(u, goal, dt) {
    const d = distance(u, goal);
    if (d < .09) return true;
    const scale = 1 / Math.max(u.speed * dt, d);
    move(u, (goal.x - u.x) * scale, (goal.z - u.z) * scale, dt);
    return false;
  }

  function dismount(tank) {
    hero.mounted = false;
    hero.mountId = null;
    hero.invulnerable = 1;
    hero.y = hero.vy = 0;
    hero.z = clamp(tank.z + (tank.z > 0 ? -2 : 2), -5, 5);
    hero.x = tank.x;
    emit('mount', hero, { mounted: false });
  }

  function toggleMount() {
    if (hero.throwing && hero.throwing.age < RELEASE) return;
    if (hero.mounted) { dismount(byId(hero.mountId)); return; }
    let tank;
    for (const u of b.units) {
      if (u.kind === 'slug' && u.hp > 0 && (!tank || distance(u, hero) < distance(tank, hero))) tank = u;
    }
    const reach=isPOV(lastMode)&&tank===b.slug?5.78:4.5;
    if (!tank || distance(tank, hero) > reach) { popup(hero, 'MOVE CLOSER TO TANK'); return; }
    hero.mounted = true;
    hero.mountId = tank.id;
    hero.order = tank.order = null;
    hero.vy = hero.y = tank.cooldown = 0;
    emit('mount', tank, { mounted: true });
    popup(tank, 'SV-001 ONLINE');
  }

  function damage(t, amount) {
    if (!t || t.hp <= 0 || t.invulnerable > 0) return;
    t.hp = Math.max(0, t.hp - amount);
    t.hit = 1;
    emit('hit', center(t), { id: t.id, damage: amount });
    if (t === hero) t.invulnerable = .22;
    if (t.hp > 0) return;
    if (t === hero && hero.credits > 0) {
      hero.credits--;
      hero.hp = hero.maxHp;
      hero.invulnerable = 3;
      popup(hero, 'CONTINUE!');
      return;
    }
    emit('explosion', center(t), { size: t.radius > 1 ? 2.8 : .72 });
    if (t === hero) { b.status = 'lost'; emit('lost', hero); return; }
    if (t.team === friendly) {
      b.supply -= supply(t);
      if (t.id === hero.mountId) { dismount(t); popup(hero, 'EJECT!'); }
      return;
    }
    b.remaining--;
    b.score += stats[t.kind][5];
    b.resources += stats[t.kind][6];
    if (t.kind === 'bunker') {
      b.fortsRemaining--;
      b.frontline = b.units.find(u => u.kind === 'bunker' && u.hp > 0)?.x ?? 110;
      if (!b.fortsRemaining) {
        b.status = 'won';
        emit('won', hero);
        b.score += hero.credits * 1000 + b.rescued * 500;
      } else popup(t, 'OUTPOST CLEARED');
    }
  }

  function blast(p) {
    emit('explosion', p, { size: p.size });
    for (const u of b.units) {
      if (u.hp <= 0 || u.team === neutral || u.team === p.team || u.mounted) continue;
      const d = Math.max(0, Math.hypot(distance(u, p), center(u).y - p.y) - u.radius);
      if (d < p.size) damage(u, Math.ceil(p.damage * (1 - .72 * d / p.size)));
    }
  }

  function muzzle(u, aim, kind) {
    const [reach, height, lateral] = muzzles[u.kind] ?? rifleMuzzle;
    const pitch = !muzzles[u.kind] ? clamp(u.pitch, -.64, 1.02) : 0;
    const len = Math.min(distance(u, aim) * .88, reach * Math.cos(pitch));
    const p = {
      x: u.x + len * Math.cos(u.yaw) - lateral * Math.sin(u.yaw),
      z: u.z + len * Math.sin(u.yaw) + lateral * Math.cos(u.yaw),
      y: u.y + height + reach * Math.sin(pitch)
    };
    u.fire = 1;
    emit('fire', p, { id: u.id, team: u.team, kind });
    return p;
  }

  // Hitscan for friendly small arms. Enemy bullets and all explosives travel
  // through the same world so jumping or moving between lanes can dodge them.
  function shoot(u, aim, target, kind, amount) {
    face(u, aim);
    const p = muzzle(u, aim, kind);
    emit('tracer', p, { id: u.id, tx: aim.x, ty: aim.y, tz: aim.z, team: u.team, kind });
    if (target) {
      const armored = target.kind === 'tank' || target.kind === 'bunker';
      damage(target, armored ? Math.ceil(amount * .48) : amount);
      emit('spark', aim, { size: .38 });
    }
  }

  function launch(u, aim, kind, damage, size, speed, weapon = kind) {
    face(u, aim);
    const grenade = kind === 'grenade', gravity = grenade ? 18 : 0;
    const hand = grenade && u === hero;
    const p = hand ? {
      x:u.x+.65*Math.cos(u.yaw)+.24*Math.sin(u.yaw),
      y:u.y+1.8,
      z:u.z+.65*Math.sin(u.yaw)-.24*Math.cos(u.yaw)
    } : muzzle(u, aim, weapon);
    if (hand) emit('fire',p,{id:u.id,team:u.team,kind});
    const dist = Math.hypot(distance(p, aim), aim.y - p.y);
    const duration = grenade ? clamp(dist / speed, .65, 1.65) : Math.max(.025, dist / speed);
    const shot = {
      ...p, id: nextId++, kind, team: u.team, damage, size, gravity, hand, flight:0,
      vx: (aim.x - p.x) / duration, vz: (aim.z - p.z) / duration,
      vy: (aim.y - p.y) / duration + gravity * duration * .5,
      life: duration + (kind === 'bullet' ? .25 : 0)
    };
    b.shots.push(shot);
  }

  function flyShots(dt) {
    for (let i = b.shots.length - 1; i >= 0; i--) {
      const p = b.shots[i];
      const step = Math.min(p.life, dt);
      p.flight+=step;
      p.x = advance(p.x, p.vx, step, -60, 160);
      p.z = advance(p.z, p.vz, step, -60, 60);
      p.y = ballistic(p.y, p.vy, p.gravity, step);
      p.vy -= p.gravity * step;
      p.life -= dt;
      const hit = p.kind !== 'grenade' && b.units.find(t => {
        if (t.team === neutral || t.team === p.team || t.hp <= 0 || t.mounted) return false;
        const bottom = t.y - (t.kind === 'heli' ? t.height / 2 : 0);
        return p.y > bottom && p.y < bottom + t.height && distance(p, t) < t.radius + .08;
      });
      if (hit || p.life <= 0 || p.y < 0) {
        p.y = Math.max(p.y, .08);
        if (p.kind === 'bullet') {
          if (hit) damage(hit, p.damage);
          emit('spark', p, { size: .3 });
        } else blast(p);
        b.shots.splice(i, 1);
      }
    }
  }

  // Use the caller's ray hit where present. Flat modes tolerate a small cursor
  // offset, while first-person misses stay misses outside the target silhouette.
  function acquire(u, input) {
    const { mode, aim } = input;
    const range = u.kind === 'slug' ? 23 : isSide(mode) ? 14 : 19;
    if (!aim) return nearest(u, enemy, range, true);
    const selected = byId(aim.id);
    if (selected?.team === enemy && distance(u, selected) <= range + selected.radius) return selected;
    let best, min = Infinity;
    const eye = center(u);
    const ax = aim.x - eye.x, ay = aim.y - eye.y, az = aim.z - eye.z;
    const length = Math.max(.01, Math.hypot(ax, ay, az));
    for (const t of b.units) {
      if (t.team !== enemy || t.hp <= 0 || distance(u, t) > range + t.radius) continue;
      const q = center(t);
      let cost;
      if (isPOV(mode)) {
        const dot = ((q.x - eye.x) * ax + (q.y - eye.y) * ay + (q.z - eye.z) * az) / length;
        if (dot < 0) continue;
        const lateral = Math.hypot(q.x - eye.x - dot * ax / length, q.z - eye.z - dot * az / length);
        const vertical = Math.abs(q.y - eye.y - dot * ay / length);
        if (lateral > t.radius + .15 || vertical > t.height * .56) continue;
        cost = dot;
      } else {
        cost = isSide(mode) ? Math.hypot(q.x - aim.x, (q.y - aim.y) * .78) : distance(q, aim);
        if (cost > t.radius + (mode === 6 ? 2.15 : 1.18)) continue;
      }
      if (cost < min) { best = t; min = cost; }
    }
    return best;
  }

  function aimAt(u, input, target, throwing) {
    if (target) return center(target);
    const p = center(u), length = throwing ? 9 : u.kind === 'slug' ? 23 : 19;
    if (input.aim) {
      const aim = input.aim;
      const t = Math.min(1, length / Math.max(.01, distance(p, aim)));
      return { x: p.x + (aim.x - p.x) * t, y: clamp(p.y + (aim.y - p.y) * t, .15, 16), z: p.z + (aim.z - p.z) * t };
    }
    const yaw = isPOV(input.mode) ? input.yaw ?? 0 : hero.direction < 0 ? Math.PI : 0;
    return { x: p.x + length * Math.cos(yaw), y: p.y, z: p.z + length * Math.sin(yaw) };
  }

  function fireWeapon(u, input, target) {
    if (u.cooldown > 0) return;
    const aim = aimAt(u, input, target, false);
    if (u.kind === 'slug') {
      launch(u, aim, 'shell', 112, 3.6, 25, 'cannon');
      u.cooldown = .73;
      return;
    }
    shoot(u, aim, target, hero.heavy ? 'heavy' : 'rifle', 18);
    hero.cooldown = hero.heavy ? .076 : .19;
    hero.bulletsFired++;
  }

  function playUnit(u, input, dt) {
    const { mode, forward = 0, right = 0, yaw = 0, pitch = 0 } = input;
    if (isSide(mode) && forward) hero.direction = Math.sign(forward);
    if (isPOV(mode)) {
      move(u, forward * Math.cos(yaw) - right * Math.sin(yaw), forward * Math.sin(yaw) + right * Math.cos(yaw), dt);
      u.yaw = yaw; u.pitch = pitch;
    } else move(u, forward, isSide(mode) ? 0 : right, dt);
    if (input.jump && u === hero && hero.y <= 0) {
      hero.vy = 8.6;
      emit('jump', hero);
    }
    if (input.fire || input.grenade) {
      const target = acquire(u, input);
      if (target) face(u, center(target));
      else if (input.aim) face(u, input.aim);
      if (input.fire) fireWeapon(u, input, target);
      if (input.grenade && hero.bombs > 0 && hero.grenadeCooldown <= 0) {
        const goal=aimAt(u,input,target,true);
        if (u===hero) hero.throwing={age:0,goal};
        else launch(u,goal,'grenade',145,4.25,11);
        hero.bombs--;
        hero.grenadeCooldown = THROW_TIME;
      }
    } else if (input.aim && !isPOV(mode)) face(u, input.aim);
  }

  // A free escort uses a forward left screen when looking down the road.
  // Drive to the new slot over time, never teleport or cancel an RTS order.
  // Free escorts ease into their slots. Only distant stragglers match the
  // leader's pace, so a long run cannot leave the squad behind.
  function followSlot(u,x,z,dt){
    const dx=x-u.x,dz=z-u.z,d=Math.hypot(dx,dz);
    if(d<.075)return;
    const armor=u.kind==='slug';
    const cruise=armor?3.65:u.speed;
    const gap=clamp((distance(u,hero)-(armor?5.6:4))/2,0,1);
    const pace=cruise+(hero.speed-cruise)*gap;
    const speed=Math.min(pace,d*(armor?3.6:8));
    move(u,dx/d,dz/d,dt,speed);
  }
  function escort(u,dt,mode){
    const lead=isPOV(mode),vertical=mode===2||mode===6;
    const x=clamp(hero.x+(lead?(mode===5?3.34:5.36):vertical?-.52:-3.7),-6,110);
    const z=clamp(hero.z+(lead?-3.61:vertical?-2.98:-2),-4.6,4.6);
    const angle=u.yaw;
    followSlot(u,x,z,dt);
    u.yaw=angle+((lead?.28:0)-angle)*Math.min(1,dt*9);
  }
  function squadAI(u, dt, mode) {
    const tank = u.kind === 'slug', range = tank ? 17 : 14;
    const ordered = byId(u.order?.targetId);
    if (u.order?.targetId && !ordered) u.order = null;
    if (ordered) {
      if (distance(u, ordered) > range - 1) goTo(u, ordered, dt);
    } else if (u.order) {
      if (goTo(u, u.order, dt)) u.order = null;
    } else if (mode !== 8 && u !== hero) {
      const slot = u.id % 2 ? 2.5 : -3.5;
      const goal = { x: Math.max(-6, hero.x - (tank ? 3.7 : 1.8)), z: clamp(hero.z + slot, -4.5, 4.5) };
      if (u===b.slug) escort(u,dt,mode);
      else followSlot(u,goal.x,goal.z,dt);
    }
    const target = ordered && distance(u, ordered) <= range ? ordered : nearest(u, enemy, range);
    if (!target) return;
    face(u, center(target));
    if (u.cooldown > 0) return;
    if (u === hero || u.id === hero.mountId) {
      fireWeapon(u, { mode }, target);
    } else if (tank) {
      launch(u, center(target), 'shell', 67, 2.8, 21, 'cannon');
      u.cooldown = 2.35;
    } else {
      shoot(u, center(target), target, 'rifle', 12);
      u.cooldown = .58;
    }
  }

  function hostileAI(u, dt) {
    const { kind } = u, heavy = kind === 'tank' || kind === 'bunker' || kind === 'heli';
    const range = heavy ? 17.5 : 13;
    const victim = nearest(u, friendly, range + 1);
    if (!victim) return;
    const d = distance(u, victim);
    if (!heavy && d > 6.5) {
      const goalZ = clamp(u.homeZ + Math.sin(b.time * 1.6 + u.id), -4.7, 4.7);
      move(u, Math.sign(victim.x - u.x), goalZ - u.z, dt);
    } else if (kind === 'tank' && d > 10) move(u, Math.sign(victim.x - u.x), 0, dt);
    const aim = center(victim);
    face(u, aim);
    if (u.cooldown > 0 || d > range) return;
    const drift = kind === 'bunker' ? 1.7 : 1.25;
    aim.z += (random() - .5) * drift;
    aim.x += (random() - .5) * drift;
    if (kind === 'heli') {
      launch(u, aim, 'missile', 17, 2.75, 9);
      u.cooldown = ++u.burst % 2 ? .36 : 4.3;
    } else if (kind === 'tank') {
      launch(u, aim, 'shell', 23, 3.1, 13, 'cannon');
      u.cooldown = 3.45;
    } else if (kind === 'grenadier') {
      aim.y = .15;
      launch(u, aim, 'grenade', 17, 3.6, 8.5);
      u.cooldown = 3.7;
    } else {
      launch(u, aim, 'bullet', kind === 'bunker' ? 5 : 6, 0, 15, 'rifle');
      u.cooldown = kind === 'bunker' ? (++u.burst % 4 ? .17 : 2.05) : 1.5 + random() * .65;
    }
  }

  // Keep drops within the current playable stretch, even at a closed gate.
  spawn('grenades', 6.8, 0);
  spawn('medkit', 10.2, 0);
  const drops = [
    {kind:'grenades', interval:7, spacing:14, offsets:[6.8,3.5,-4,-7]},
    {kind:'medkit', interval:10, spacing:20, offsets:[9,5,-5,-9,3,-3,-12,-15]}
  ].map(d => ({...d, timer:d.interval, nextX:d.spacing}));

  function resupply(player, dt) {
    for (const drop of drops) {
      drop.timer -= dt;
      if (drop.timer > 0 && b.distance < drop.nextX) continue;
      const packs = b.units.filter(u => u.team === neutral && u.hp > 0);
      const limit = b.frontline - 2.3 - player.radius;
      const choices = drop.offsets.map(dx => clamp(player.x + dx, -6, limit));
      const x = choices.find(x => Math.abs(x - player.x) >= 3 &&
        packs.every(p => Math.abs(p.x - x) > 2));
      if (x == null) {
        drop.timer = 1;
        drop.nextX = b.distance + 3;
        continue;
      }
      const same = packs.filter(p => p.kind === drop.kind);
      if (same.length >= 3) same[0].hp = 0;
      spawn(drop.kind, x, player.z);
      drop.timer = drop.interval;
      drop.nextX = b.distance + drop.spacing;
    }
  }

  function collect(player, mode) {
    for (const u of b.units) {
      if (u.team !== neutral || u.hp <= 0) continue;
      const d = isSide(mode) ? Math.abs(u.x - player.x) : distance(player, u);
      const reach = player !== hero ? 2.4 : isSide(mode) ? 1.25 : u.kind === 'pow' ? 2.18 : 1.45;
      if (u.kind === 'grenades') {
        const inside = d <= reach && player.y <= 1.45;
        // Standing on an unused pack at full capacity must not refund a throw.
        const entered = inside && !u.inside;
        u.inside = inside;
        if (entered && hero.bombs < MAX_BOMBS) {
          hero.bombs = MAX_BOMBS;
          u.hp = 0;
          emit('pickup', u);
          popup(u, 'GRENADES ' + MAX_BOMBS + '/' + MAX_BOMBS);
        }
        continue;
      }
      if (d > reach || player.y > 1.45) continue;
      if (u.kind === 'medkit') {
        if (hero.hp >= hero.maxHp) continue;
        hero.hp = hero.maxHp;
        emit('pickup', u);
        popup(u, 'LIFE 100%');
      } else if (u.kind === 'pow') {
        b.rescued++; b.score += 1000; b.resources += 100;
        emit('rescue', u);
        popup(u, 'POW RESCUED  +100 RES');
        const box = spawn('crate', u.x + 1.55, (u.z + player.z)*.5);
        box.availableAt = b.time + .32;
      } else {
        if (b.time < u.availableAt) continue;
        hero.hp = Math.min(hero.maxHp, hero.hp + 24);
        hero.heavy = true;
        b.score += 500;
        emit('pickup', u);
        popup(u, 'HEAVY MACHINE GUN!');
      }
      u.hp = 0;
    }
  }

  function idleExchange(dt) {
    idleFireIn -= dt;
    if (idleFireIn > 0) return;
    const shooter = b.units[random() < .5 ? 1 : 4];
    const aim = shooter === b.slug ? { x: 11, y: 1.4, z: -3.4 } : { x: -4, y: 1, z: 2 };
    const cannon = shooter === b.slug;
    shoot(shooter, aim, null, cannon ? 'cannon' : 'rifle', 0);
    emit('spark', aim, { size: cannon ? .75 : .24 });
    idleFireIn = .55 + random() * .55;
  }

  function tick(dt, input) {
    const mode = input.mode ?? lastMode;
    b.time += dt;
    ambientIn -= dt;
    if (ambientIn <= 0) {
      emit('explosion', { x: hero.x + 1, y: 2, z: -15 }, { size: 2.8 });
      ambientIn = b.started ? 9 + random() * 6 : 6;
    }
    for (const u of b.units) {
      u.fire = Math.max(0, u.fire - dt * 8);
      u.hit = Math.max(0, u.hit - dt * 6);
      u.move = 0;
      if (u.kind === 'heli') {
        u.y = u.homeY + .52 * Math.sin(b.time * 1.5 + u.id);
        u.x = u.homeX + 1.22 * Math.sin(b.time * .6 + u.id);
        u.z = u.homeZ + 1.1 * Math.sin(b.time * .86);
      }
    }
    if (mode !== 8 && (input.forward || input.right || input.fire || input.grenade || input.jump || input.mount))
      b.started = true;
    lastMode = mode;
    if (!b.started) {
      if(mode!==8)escort(b.slug,dt,mode);
      idleExchange(dt); return;
    }
    for (const u of b.units) {
      u.cooldown = Math.max(0, u.cooldown - dt);
      u.invulnerable = Math.max(0, u.invulnerable - dt);
    }
    hero.grenadeCooldown = Math.max(0, hero.grenadeCooldown - dt);
    if (input.mount && mode !== 8) toggleMount();
    const player = hero.mounted ? byId(hero.mountId) : hero;
    const direct = mode !== 8 && (input.forward || input.right || input.fire || input.jump || input.grenade);
    if (direct) player.order = null;
    if (mode !== 8 && !player.order) playUnit(player, input, dt);
    else squadAI(player, dt, mode);
    if (hero.mounted) {
      hero.x = player.x; hero.z = player.z; hero.yaw = player.yaw; hero.pitch = player.pitch;
    } else if (hero.vy || hero.y) {
      hero.y = Math.max(0, ballistic(hero.y, hero.vy, 19, dt));
      hero.vy = hero.y > 0 ? hero.vy - 19 * dt : 0;
    }
    // Keep the click target fixed through the wind-up, even across a camera
    // change. Crossing the release time emits exactly one live projectile.
    const action=hero.throwing;
    if (action) {
      const before=action.age;
      action.age+=dt;
      if (before<RELEASE) {
        face(hero,action.goal);
        if (action.age>=RELEASE) launch(hero,action.goal,'grenade',145,4.25,11);
      }
      if (action.age>=THROW_TIME) hero.throwing=null;
    }
    b.distance = Math.max(b.distance, hero.x);
    resupply(player, dt);
    collect(player, mode);
    for (const u of b.units) {
      if (u.hp <= 0 || u === player || u === hero || u.team === neutral) continue;
      if (u.team === friendly) squadAI(u, dt, mode);
      else hostileAI(u, dt);
    }
    flyShots(dt);
    for (let i = b.units.length - 1; i >= 0; i--)
      if (b.units[i].hp <= 0 && b.units[i] !== hero) b.units.splice(i, 1);
  }

  function step(dt, input = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    // Bound travel between collision tests. One-shot input is consumed once,
    // independently of display rate and any camera interpolation.
    const n = Math.ceil(dt * 60);
    let controls = input.mode == null ? { ...input, mode: lastMode } : input;
    for (let i = 0; i < n && b.status === 'playing'; i++) {
      tick(dt / n, controls);
      if (!i && n > 1) controls = { ...controls, jump: false, mount: false, grenade: false };
    }
  }
  return b;
}
