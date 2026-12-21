// All material is synthesized locally on the first user gesture. Short reusable
// buffers keep overlapping weapons inexpensive and let pauses freeze each voice.
import {score,instruments,subdivision} from './score.js';
import {ordnance,motorBank} from './motors.js';
export function soundEngine() {
  let duck,motors,danger=0;
  const channels={}, levels={music:.92,effects:.795,vehicle:.723};
  try{
    const saved=JSON.parse(localStorage.getItem('outpost.audio'));
    for(const key in levels)if(saved?.[key]>=0&&saved[key]<=1)levels[key]=+saved[key];
  }catch{}
  function adjust(key,value){
    if(!(key in levels))return;
    levels[key]=Math.min(1,Math.max(0,value));
    if(ctx)channels[key].gain.setTargetAtTime(levels[key]**2,ctx.currentTime,.015);
    try{localStorage.setItem('outpost.audio',JSON.stringify(levels));}catch{}
  }
  let ctx, bus, muted = false, paused = false, finished = false, nextBeat = 0, beat = 0, lastTime = 0;
  let seed = 15839;
  const samples = {}, last = {}, voices = new Set();
  const tau = 2 * Math.PI, sin = Math.sin, exp = Math.exp;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const pitch = steps => 2 ** (steps / 12);
  const noise = () => rand() * 2 - 1;
  const available = () => ctx && !muted && !paused;

  function sample(name, seconds, wave, loop=false) {
    const rate = ctx.sampleRate;
    const buffer = samples[name] = ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    let low = 0, mid = 0, lastNoise = 0, peak = .01;
    for (let i = 0; i < data.length; i++) {
      const n = noise(), t = i / rate;
      low += (n - low) * (1 - exp(-830 / rate));
      mid += (n - mid) * (1 - exp(-5600 / rate));
      const value = wave(t, low * 8, (mid - low) * 3, n - lastNoise);
      data[i] = Math.tanh(value) * Math.min(1, i / (loop?9:32), (data.length - i) / (loop?9:220));
      peak = Math.max(peak, Math.abs(data[i]));
      lastNoise = n;
    }
    for (let i = 0; i < data.length; i++) data[i] /= peak;
  }

  function synthesize() {
    instruments(sample);
    ordnance(sample);
    // Pressure transient, falling fundamental and two short wall reflections.
    sample('boom', 1.36, (t, lo, mid, hi) =>
      (hi + 1.3 * mid) * exp(-36 * t) +
      (sin(tau * (38 * t + 3.8 * (1 - exp(-27 * t)))) * .76 + lo) * exp(-5.7 * t) +
      (lo * .55 + mid * .16) * exp(-3.8 * t) * (.64 + .24 * sin(47 * t) + .17 * sin(23 * t)));
    sample('mechanism', .23, (t, lo, mid, hi) =>
      (hi + mid * .65) * (exp(-96 * t) + .8 * exp(-95 * Math.abs(t - .063))) +
      (.5 * sin(t * 6724) + .26 * sin(t * 10731) + lo) * exp(-31 * t));
    sample('case', .14, (t, lo, mid, hi) =>
      (.43 * sin(16135 * t) + .63 * sin(21873 * t) + .21 * sin(10603 * t)) * exp(-34 * t) + hi * exp(-212 * t));
    sample('jet', .84, (t, lo, mid) =>
      (lo * .54 + mid * .59 + .1 * sin(tau * (490 * t - 156 * t * t))) * (1 - exp(-80 * t)) * exp(-4.4 * t));
    sample('kick', .32, t => sin(tau * (47 * t + 2.1 * (1 - exp(-49 * t)))) * exp(-15 * t));
    sample('snare', .2, (t, lo, mid, hi) =>
      (.46 * sin(tau * 187 * t) + lo * .19) * exp(-30 * t) + (.55 * hi + mid * .8) * exp(-24 * t));
    sample('hat', .087, (t, lo, mid, hi) => hi * exp(-68 * t));
    sample('bass', .34, t => {
      const p = tau * 82.407 * t;
      return (sin(p) + .28 * sin(p * 2) + .2 * sin(p * 3) + .09 * sin(p * 5)) * (1 - exp(-220 * t)) * exp(-11 * t);
    });
    sample('brass', .46, t => {
      const p = tau * 329.63 * t + .027 * sin(34 * t);
      const edge = sin(p * 2) * .35 + sin(p * 3.006) * .26 + sin(p * 5) * .15 + sin(p * 6) * .12;
      return (sin(p) + edge * exp(-2.4 * t)) * (1 - exp(-92 * t)) * exp(-8 * t);
    });
    sample('bleep', .21, t => {
      const p = tau * 660 * t;
      return (sin(p) + sin(p * 3) * .22 + sin(p * 5) * .1) * exp(-20 * t);
    });
  }

  function voice(name, volume, rate = 1, pan = 0, delay = 0, duration=0) {
    if (!available() || volume < .002 || voices.size >= (duration?70:88)) return;
    const route=duration?duck:channels.effects,when=ctx.currentTime+Math.max(0,delay);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = samples[name]; source.playbackRate.value = rate;
    gain.gain.setValueAtTime(volume,when);
    if(duration){
      gain.gain.setValueAtTime(volume,when+Math.max(0,duration-.033));
      gain.gain.linearRampToValueAtTime(0,when+duration);
    }
    source.connect(gain);
    if (Math.abs(pan) > .025) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      gain.connect(stereo).connect(route);
    } else gain.connect(route);
    source.onended = () => { voices.delete(source); source.disconnect(); gain.disconnect(); };
    voices.add(source);
    source.start(when);
    if(duration)source.stop(when+duration+.01);
  }

  function unlock() {
    if (!ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      ctx = new Audio({ latencyHint: 'interactive' });
      bus = ctx.createGain();
      for(const key in levels){
        const group=channels[key]=ctx.createGain();
        group.gain.value=levels[key]**2;
        group.connect(bus);
      }
      duck=ctx.createGain();duck.connect(channels.music);
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 9;
      limiter.ratio.value = 8;
      limiter.attack.value = .002;
      limiter.release.value = .15;
      const trim = ctx.createGain();
      trim.gain.value = .44;
      bus.gain.value = muted ? 0 : 1;
      bus.connect(limiter).connect(trim).connect(ctx.destination);
      synthesize();
      motors=motorBank(ctx,samples,channels.vehicle);
      nextBeat = ctx.currentTime;
    }
    if (ctx.state === 'suspended' && !paused) ctx.resume().catch(() => {});
  }

  function mute(value) {
    muted = !!value;
    if (!ctx) return;
    bus.gain.value = muted ? 0 : 1;
    if (muted) for (const node of voices) node.stop();
    nextBeat = ctx.currentTime;
  }

  function pause(value) {
    paused = !!value;
    // The results screen pauses simulation immediately. Let its closing cue
    // finish, then discard any tail when a fresh game is requested.
    if (finished) {
      if (paused) return;
      for (const node of voices) node.stop();
      finished = false;
    }
    if (ctx) (paused ? ctx.suspend() : ctx.resume()).catch(() => {});
  }

  function motif(notes, level = .115, spacing = .067, sound = 'bleep') {
    notes.forEach((n, i) => voice(sound, level, pitch(n), 0, i * spacing));
  }

  function play(e, hero) {
    if (!available() || finished) return;
    const dx = e.x - hero.x, dz = e.z - hero.z;
    const self = e.id === hero.id || (hero.mounted && e.id === hero.mountId);
    if(e.type==='fire'||e.type==='explosion'||e.type==='hit')danger=ctx.currentTime+2.6;
    if((e.type==='explosion'&&e.size>1.4)||e.kind==='cannon'){
      const now=ctx.currentTime;
      duck.gain.cancelAndHoldAtTime(now);
      duck.gain.linearRampToValueAtTime(.785,now+.019);
      duck.gain.setTargetAtTime(1,now+.11,.183);
    }
    const level = self ? 1 : 1 / (1 + .082 * Math.hypot(dx, dz));
    const pan = self ? 0 : Math.max(-.77, Math.min(.77, dx * .045 + dz * .075));
    const rate = .94 + rand() * .13;
    const sound = (name, volume, tune = 1, delay = 0) => voice(name, volume * level, tune * rate, pan, delay);
    const limited = (key, seconds) => {
      if (ctx.currentTime - (last[key] ?? -10) < seconds) return true;
      last[key] = ctx.currentTime;
      return false;
    };
    switch (e.type) {
      case 'fire':
        if (!self && limited(e.kind, .045)) return;
        if (e.kind === 'cannon') {
          sound('mortar', .545);sound('mechanism',.231,.6,.126);sound('tail',.18,1.19,.036);
        } else if (e.kind === 'missile') {
          sound('jet', .39); sound('mechanism', .17, .63);
        } else if (e.kind === 'grenade') sound('jet', .14, 2.1);
        else {
          const heavy = e.kind === 'heavy';
          sound((heavy?'hmg':'report')+Math.floor(rand()*3),self?(heavy?.306:.377):.24);
          if (self){
            sound('mechanism',heavy?.095:.112,heavy?1.32:.9,.036);
            voice('case',heavy?.044:.059,.91+rand()*.24,.36+rand()*.32,.112+rand()*.19);
          }
        }
        break;
      case 'explosion':
        if (limited('blast', .048)) return;
        sound('boom', Math.min(.66, .14 + e.size * .18), 1.52 - Math.min(.78, e.size * .21));
        if (e.size > 1.5){
          sound('tail',.33,.9+rand()*.24,.056);
          sound('rubble',.231,1.19,.047);
          voice('rubble',level*.124,.76,-pan,.152);
        }
        break;
      case 'spark':
        if (!limited('spark', .12)) sound('case', .062, .63 + rand() * .55);
        break;
      case 'hit':
        if (self && !limited('hurt', .18)) { sound('kick', .25, 1.42); motif([-9, -13], .074, .045); }
        break;
      case 'jump': sound('jet', .082, 2.75); break;

      case 'mount': sound('mechanism', .31, .51); sound('kick', .17, 1.1, .13); break;
      case 'rescue': motif([-5, 0, 4], .12); break;
      case 'pickup': motif([-12, -5, 0, 3, 7], .15, .057); sound('mechanism', .18, 1.2); break;
      case 'won': finished = true; motors(null);motif([0, 3, 7, 12, 10, 12], .22, .12, 'brass'); break;
      case 'lost': finished = true; motors(null);motif([0, -5, -9, -12], .17, .22, 'brass'); break;
    }
  }

  function update(b) {
    if(!available()||finished)return;
    const now=ctx.currentTime;
    motors(b);
    if(b.time<lastTime){beat=0;nextBeat=now;danger=0;}
    lastTime=b.time;
    if(nextBeat<now-.035)nextBeat=now;
    while(nextBeat<now+.225){
      const active=b.started;
      score(beat,active,active&&danger>now,(tone,gain,key,pan,len,lag)=>{
        voice(tone,gain*(active?1:.77),pitch(key),pan,nextBeat-now+lag,len);
      });
      beat++;nextBeat+=subdivision;
    }
  }
  return { unlock, mute, pause, play, update, levels,adjust,switchMode: () => motif([-7, 0], .07, .039) };
}
