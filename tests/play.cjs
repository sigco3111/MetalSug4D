// Offline, input-driven Chrome QA. missionReport() is read only.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const { chromium } = require(require.resolve('playwright-core', { paths: [root, path.resolve(root, '../Yeouido')] }));
const file = path.join(root, 'MetalSug4D.html');
const out = path.join(root, 'build', 'play');
const viewport = { width: 1152, height: 648 };
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']
  });
  const context = await browser.newContext({ viewport, offline: true });
  const page = await context.newPage();
  const errors = [], warnings = [], steps = [];
  const report = {
    target: path.basename(file), sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
    browser: browser.version(), viewport, errors, warnings, steps
  };
  const url = pathToFileURL(file).href;
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
    if (m.type() === 'warning') warnings.push(m.text());
  });
  page.on('request', r => { if (r.url() !== url) errors.push('Unexpected dependency ' + r.url()); });
  page.on('requestfailed', r => errors.push('Failed request ' + r.url()));
  const state = () => page.evaluate(() => window.missionReport());
  const screenshot = name => page.screenshot({ path: path.join(out, name + '.jpg'), quality: 89 });
  const until = (predicate, arg, timeout = 16000) => page.waitForFunction(predicate, arg, { timeout });
  const press = key => page.keyboard.press(key);
  async function frame(sec = .08) {
    const t = (await state()).time;
    await until(end => missionReport().time >= end, t + sec);
  }
  async function mark(name) {
    const { units, ...s } = await state();
    steps.push({ name, ...s });
    console.log(name, 'mode', s.mode, 'time', s.time.toFixed(2), 'position', s.position.map(x => x.toFixed(1)),
      'ammo', s.ammo, 'score', s.score, 'fps', s.fps);
    assert.equal(errors.length, 0, errors.join('\n'));
    return s;
  }
  async function open() {
    if (page.url() === url) await page.reload();
    else await page.goto(url);
    await page.waitForSelector('[data-ready=true]', { timeout: 30000 });
    await page.locator('#deploy').click();
    await frame(.42);
    const s = await state();
    assert.deepEqual([s.mode, s.pixel, s.started, s.status, s.forts, s.score], [1, true, false, 'playing', 4, 0]);
    assert.deepEqual(s.position, [0, 0, 0]);
  }
  try {
    await open();
    await mark('opening');
    await screenshot('opening');
    for (const route of ['keyboard', 'mouse']) {
      for (const i of route === 'keyboard' ? [2,3,4,5,6,7,8,1] : [8,7,6,5,4,3,2,1]) {
        if (route === 'keyboard') await press('Digit' + i);
        else await page.locator('[data-mode="' + i + '"]').click();
        await frame(.12);
        const s = await state();
        assert.deepEqual([s.mode, s.pixel, s.started, s.hp, s.ammo, s.forts], [i, i <= 3, false, 100, "∞", 4]);
        assert.equal(await page.locator('[data-mode="' + i + '"]').getAttribute('aria-pressed'), 'true');
      }
      await mark('all eight switches by ' + route);
    }
    await press('Tab');
    assert.deepEqual([(await state()).mode, (await state()).pixel], [1, false]);
    await page.locator('#style').click();
    assert.equal((await state()).pixel, true);
    await press('KeyM');
    assert.equal((await state()).muted, true);
    await page.locator('#sound').click();
    assert.equal((await state()).muted, false);
    await press('KeyP');
    const frozen = await state();
    assert.ok(frozen.paused);
    await page.waitForTimeout(250);
    assert.equal((await state()).time, frozen.time);
    await page.locator('#resume').click();
    await frame();
    assert.equal((await state()).paused, false);
    await press('F1');
    assert.equal(await page.locator('#title').textContent(), 'FIELD MANUAL');
    await press('Escape');
    await frame();
    await mark('Tab, mute, pause and help');
    await press('KeyE');
    await until(() => missionReport().mounted);
    const armored = await state();
    await press('KeyJ');
    await frame();
    await press('Digit7');
    await frame(.14);
    const switched = await mark('mounted cannon and camera change');
    assert.ok(switched.mounted);
    assert.deepEqual(switched.position, armored.position);
    assert.equal(switched.ammo, armored.ammo);
    await press('KeyE');
    await until(() => !missionReport().mounted);
    await press('Space');
    await until(() => missionReport().position[1] > .3);
    await press('KeyK');
    await until(() => missionReport().bombs === 4);
    await mark('jump and grenade');
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyJ');
    await until(() => missionReport().heavy);
    await page.keyboard.up('KeyD');
    await until(n => missionReport().bulletsFired > n, (await state()).bulletsFired);
    await page.keyboard.up('KeyJ');
    const field = await mark('POW, H supply and sustained autoaim');
    assert.ok(field.score >= 1500 && field.position[0] > 2 && field.position[1] === 0);
    await screenshot('field');
    await press('Digit4');
    await frame(.4);
    assert.equal(field.ammo, '∞');
    await page.mouse.click(550, 370);
    await until(n => missionReport().bulletsFired > n, field.bulletsFired);
    report.pointerLock = await page.evaluate(() => document.pointerLockElement === document.querySelector('#game'));
    const yawBefore = (await state()).yaw;
    await page.mouse.move(635, 365, { steps: 3 });
    await frame();
    if (report.pointerLock) assert.notEqual((await state()).yaw, yawBefore);
    await mark('unlimited fire and FPS aim, pointer lock ' + report.pointerLock);
    await press('Digit1');
    await until(() => !document.pointerLockElement);
    await open();
    await press('Digit8');
    await frame(.6);
    const tactical = await state();
    const group = tactical.units.filter(u => u.team === 'friendly');
    assert.equal(group.length, 3);
    const player = group.find(u => u.kind === 'hero').screen;
    await page.mouse.click(player.x, player.y);
    assert.deepEqual((await state()).selected, [1]);
    const xs = group.map(u => u.screen.x), ys = group.map(u => u.screen.y);
    await page.mouse.move(Math.min(...xs) - 12, Math.min(...ys) - 18);
    await page.mouse.down();
    await page.mouse.move(Math.max(...xs) + 12, Math.max(...ys) + 18, { steps: 5 });
    await page.mouse.up();
    assert.deepEqual((await state()).selected.sort(), [1, 2, 3]);
    const target = tactical.units.find(u => u.kind === 'bunker').screen;
    await page.mouse.click(target.x, target.y, { button: 'right' });
    await until(() => missionReport().units.find(u => u.kind === 'hero').order?.targetId != null);
    await mark('RTS click, drag and focus fire');
    await screenshot('rts');
    await press('KeyX');
    assert.ok((await state()).units.filter(u => u.team === 'friendly').every(u => !u.order));
    await page.mouse.click(viewport.width * .51, viewport.height * .57, { button: 'right' });
    await until(() => missionReport().position[0] > .35);
    await press('KeyX');
    const before = await state();
    const scale = Math.min(viewport.width / 1440, viewport.height / 800);
    await page.mouse.click(viewport.width - 290 * scale, viewport.height - 46 * scale);
    const after = await state();
    assert.equal(after.supply, before.supply + 1);
    assert.ok(after.units.filter(u => u.kind === 'ally').length === 2);
    await page.keyboard.down('KeyD');
    await until(x => missionReport().pan[0] > x + .4, after.pan[0]);
    await page.keyboard.up('KeyD');
    const edge = (await state()).pan;
    await page.mouse.move(3, 250);
    await until(x => missionReport().pan[0] < x - .4, edge[0]);
    await page.mouse.move(540, 300);
    await page.mouse.click(165 * scale, viewport.height - 60 * scale);
    assert.ok((await state()).pan[0] > 30);
    await mark('RTS move, stop, reinforcement, keyboard/edge pan and minimap');
    await open();
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyJ');
    await until(() => missionReport().forts < 4, null, 75000);
    await mark('first bunker cleared');
    await until(() => missionReport().position[0] >= 50, null, 120000);
    await screenshot('canal');
    await until(() => missionReport().status !== 'playing', null, 240000);
    await page.keyboard.up('KeyJ');
    await page.keyboard.up('KeyD');
    const result = await mark('complete mission');
    assert.equal(result.status, 'won');
    assert.ok(result.paused && result.score > 25000 && result.forts === 0);
    assert.equal(await page.locator('#title').textContent(), 'MISSION COMPLETE');
    await screenshot('complete');
    await press('Enter');
    await until(() => missionReport().status === 'playing' && !missionReport().paused);
    await frame();
    const restarted = await mark('same-tab restart');
    assert.deepEqual([restarted.mode, restarted.started, restarted.score, restarted.forts, restarted.ammo,
      restarted.bombs, restarted.heavy, restarted.hp], [1, false, 0, 4, '∞', 5, false, 100]);
    assert.deepEqual(restarted.position, [0, 0, 0]);
    await screenshot('restart');
    await page.setViewportSize({ width: 1024, height: 600 });
    await frame(.2);
    await screenshot('laptop');
    for (const size of [{ width:390, height:844 }, { width:844, height:390 }]) {
      await page.setViewportSize(size);
      await frame(.3);
      await screenshot('narrow-' + size.width);
    }
    assert.equal(errors.length, 0, errors.join('\n'));
    console.log('PASS', report.browser, 'warnings', warnings.length);
  } catch (error) {
    report.failure = String(error.stack || error);
    await screenshot('failure').catch(() => {});
    report.failureState = await state().catch(() => null);
    console.error(report.failure, errors);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
