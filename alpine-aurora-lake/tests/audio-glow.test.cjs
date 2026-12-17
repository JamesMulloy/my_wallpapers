const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const scripts = ['util.js', 'sky_aurora.js', 'main.js'].map(name => new vm.Script(
  fs.readFileSync(path.join(__dirname, '../js', name), 'utf8'), { filename: name }
));

async function wallpaper(fps = 60) {
  let now = 0;
  let frame;
  let audioListener;
  let glow = 0;
  const noop = () => {};
  const canvas = { addEventListener: noop };
  const scene = { stage: noop, commit: noop, draw: noop };
  const context = vm.createContext({
    console,
    document: { getElementById: id => id === 'c' ? canvas : null },
    location: { search: '' },
    URLSearchParams,
    innerWidth: 1920,
    innerHeight: 1080,
    addEventListener: noop,
    performance: { now: () => now },
    requestAnimationFrame: fn => { frame = fn; },
    wallpaperRegisterAudioListener: fn => { audioListener = fn; }
  });
  context.window = context;
  scripts[0].runInContext(context);
  const { W } = context;
  Object.assign(W, {
    computeEnv: () => ({
      night: 1, cloudiness: 0, sunColor: [0, 0, 0], sky: { mid: [0, 0, 0] }
    }),
    step: noop,
    GL: {
      init: noop, maxTexSize: () => 4096, ctx: () => ({}), program: noop,
      makeHDRFBO: (w, h) => ({ w, h }), isLost: () => false, noiseTex: noop,
      hdrScale: () => 1, drawQuad: noop
    },
    Terrain: { ...scene, margins: { terrain: 0 }, textures: () => ({ alb: { w: 1, h: 1 }, terrainVScale: 1 }) },
    Life: { ...scene, update: noop },
    Compose: { ...scene, draw: env => { glow = env.auroraGlow[1]; } }
  });
  W.S.fps = fps;
  scripts[1].runInContext(context);
  scripts[2].runInContext(context);
  await new Promise(setImmediate);
  return {
    settings: W.S,
    pulse: () => W.SkyAurora.debugState().pulse,
    step(ms, spectrum) {
      now += ms;
      if (spectrum) audioListener(spectrum);
      frame(now);
      return glow;
    }
  };
}

function spectrum(bass = 0, mid = 0, high = 0, tone = 0) {
  const bins = new Float32Array(128);
  for (const offset of [0, 64]) {
    bins.fill(bass, offset + 1, offset + 10);
    bins.fill(mid, offset + 14, offset + 36);
    bins.fill(high, offset + 36, offset + 56);
    bins[offset + 2] += tone;
  }
  return bins;
}

async function replay(steps, input, { fps = 60, strength = 100, enabled = true, packetEvery = 1 } = {}) {
  const audible = await wallpaper(fps);
  const silent = await wallpaper(fps);
  audible.settings.audiopulse = strength;
  audible.settings.audioreact = enabled;
  for (let i = 0; i < 180; i++) {
    audible.step(1000 / 60);
    silent.step(1000 / 60);
  }
  return Array.from({ length: steps }, (_, i) => {
    const glow = audible.step(1000 / 60, i % packetEvery === 0 ? input(i) : undefined);
    return { glow: glow / silent.step(1000 / 60), pulse: audible.pulse() };
  });
}

test('a sustained low note and a gradual swell keep the ambient glow steady', async () => {
  const samples = await replay(240, i => {
    const swell = Math.min(1, i / 90);
    return spectrum(0.01 + 0.16 * swell, 0.015 + 0.20 * swell, 0.10 * swell, 0.35);
  });
  const glow = samples.map(sample => sample.glow);
  assert.ok(Math.max(...glow) < 1.10, `Sustained sound raised glow to ${Math.max(...glow).toFixed(2)}x`);
  assert.ok(Math.min(...glow) > 0.95, `Steady sound dimmed glow to ${Math.min(...glow).toFixed(2)}x`);
});

test('kicks lift the glow over a steady backing and let it settle between hits', async () => {
  const samples = await replay(180, i => {
    const hit = i >= 60 && i % 30 < 3;
    return spectrum(hit ? 0.22 : 0.06, hit ? 0.09 : 0.045, 0.06);
  });
  for (const beat of [60, 90, 120, 150]) {
    const window = samples.slice(beat, beat + 6);
    const peak = Math.max(...window.map(sample => sample.pulse));
    assert.ok(peak > 0.37, `Kick at sample ${beat} reached pulse ${peak.toFixed(2)}`);
    const glow = Math.max(...window.map(sample => sample.glow));
    assert.ok(glow > 1.04 && glow < 1.09, `Diffuse glow reached ${glow.toFixed(2)}x`);
    assert.ok(samples[beat + 20].pulse < 0.05, `Pulse lingered after kick ${beat}`);
  }
});

test('one audio packet can lift the glow between renders and cannot retrigger', async () => {
  const samples = await replay(150, i => {
    if (i < 62) return spectrum(0.04, 0.03, 0.03);
    if (i === 62) return spectrum(0.30, 0.10, 0.03);
  }, { fps: 10 });
  const glow = samples.map(sample => sample.glow);
  assert.equal(glow[62], glow[61], 'fixture must hit between rendered frames');
  assert.ok(Math.max(...samples.slice(63, 70).map(sample => sample.pulse)) > 0.20,
    'an isolated kick must survive until the next render');
  assert.ok(glow.slice(88).every(value => Math.abs(value - 1) < 0.01), 'stale audio kept the glow active');
});

test('disabling reaction or setting pulse strength to zero removes the audio glow', async () => {
  const input = i => spectrum(i % 30 < 3 ? 0.6 : 0.04, 0.12, 0.1);
  for (const settings of [{ enabled: false }, { strength: 0 }]) {
    const samples = await replay(100, input, settings);
    assert.ok(samples.every(sample => sample.glow === 1 && sample.pulse === 0));
  }
});

test('midrange hits give a lighter accent and the slider scales strong kicks', async () => {
  const hit = (bass, mid) => i => i === 30 ? spectrum(bass, mid, 0.08) : spectrum(0.02, 0.02, 0.08);
  const peak = async (bass, strength) => Math.max(...(await replay(60, hit(bass, 0.24), { strength }))
    .slice(30, 36).map(sample => sample.pulse));
  const mid = await peak(0.02, 100);
  const kick = await peak(0.48, 100);
  const boosted = await peak(0.48, 200);
  assert.ok(mid > 0.13 && mid < 0.60 * kick, `Midrange hit reached ${mid.toFixed(2)}, kick reached ${kick.toFixed(2)}`);
  assert.ok(boosted > kick, `Boosted kick reached ${boosted.toFixed(2)}, default reached ${kick.toFixed(2)}`);
});

test('a quieter playback level preserves accents at Driftwall audio cadence', async () => {
  const track = gain => i => {
    const kick = i >= 40 && i % 20 < 4 ? 0.14 : 0;
    return spectrum(gain * (0.04 + kick), gain * 0.045, gain * 0.06);
  };
  const peak = async gain => Math.max(...(await replay(120, track(gain), { packetEvery: 2 }))
    .slice(40, 50).map(sample => sample.pulse));
  const quiet = await peak(0.25);
  const normal = await peak(1);
  assert.ok(normal > 0.27);
  assert.ok(quiet > 0.65 * normal, `Quiet kick reached ${quiet.toFixed(2)}, normal reached ${normal.toFixed(2)}`);
});

test('starting or resuming a sustained section does not create a phantom beat', async () => {
  const samples = await replay(120, i => {
    if (i < 20 || i >= 60) return spectrum(0.18, 0.12, 0.06);
  }, { packetEvery: 2 });
  assert.ok(samples.every(sample => sample.pulse === 0));
});

test('a soft pad fading in from silence stays below a percussion accent', async () => {
  const samples = await replay(120, i => {
    const swell = Math.min(1, Math.max(0, (i - 39) / 3));
    return spectrum(0.04 * swell, 0.035 * swell, 0.02 * swell);
  }, { packetEvery: 2 });
  const peak = Math.max(...samples.map(sample => sample.pulse));
  assert.ok(peak < 0.20, `Soft pad reached pulse ${peak.toFixed(2)}`);
});

test('a strong audio packet swells over several frames without a sudden jump', async () => {
  const samples = await replay(100, i => i === 40
    ? spectrum(0.48, 0.24, 0.10)
    : spectrum(0.04, 0.03, 0.03), { packetEvery: 2 });
  const accent = samples.slice(39, 58).map(sample => sample.pulse);
  const peak = Math.max(...accent);
  const largestStep = Math.max(...accent.slice(1).map((pulse, i) => Math.abs(pulse - accent[i])));
  assert.ok(peak > 0.40, `Expected a visible accent, reached ${peak.toFixed(2)}`);
  assert.ok(largestStep < 0.20, `Pulse jumped by ${largestStep.toFixed(2)} in one frame`);
  assert.ok(accent[2] < 0.35 * peak, 'the first 17 ms should remain gentle');
  assert.ok(accent[17] < 0.12 * peak, 'the glow should settle before the next fast beat');
});
