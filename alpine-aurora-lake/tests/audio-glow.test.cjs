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
      makeHDRFBO: () => ({}), isLost: () => false, noiseTex: noop,
      hdrScale: () => 1, drawQuad: noop
    },
    Terrain: scene,
    Life: { ...scene, update: noop },
    Compose: { ...scene, draw: env => { glow = env.auroraGlow[1]; } },
    HUD: { reset: noop, update: noop }
  });
  W.S.fps = fps;
  scripts[1].runInContext(context);
  scripts[2].runInContext(context);
  await new Promise(setImmediate);
  return {
    settings: W.S,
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

async function replay(steps, input, { fps = 60, strength = 100, enabled = true } = {}) {
  const audible = await wallpaper(fps);
  const silent = await wallpaper(fps);
  audible.settings.audiopulse = strength;
  audible.settings.audioreact = enabled;
  for (let i = 0; i < 180; i++) {
    audible.step(1000 / 60);
    silent.step(1000 / 60);
  }
  return Array.from({ length: steps }, (_, i) => {
    const glow = audible.step(1000 / 60, input(i));
    return glow / silent.step(1000 / 60);
  });
}

test('a sustained low note and a gradual swell keep the ambient glow steady', async () => {
  const glow = await replay(240, i => {
    const swell = Math.min(1, i / 90);
    return spectrum(0.01 + 0.16 * swell, 0.015 + 0.20 * swell, 0.10 * swell, 0.35);
  });
  assert.ok(Math.max(...glow) < 1.10, `Sustained sound raised glow to ${Math.max(...glow).toFixed(2)}x`);
  assert.ok(Math.min(...glow) > 0.95, `Steady sound dimmed glow to ${Math.min(...glow).toFixed(2)}x`);
});

test('kicks lift the glow over a steady backing and let it settle between hits', async () => {
  const glow = await replay(180, i => {
    const hit = i >= 60 && i % 30 < 3;
    return spectrum(hit ? 0.22 : 0.06, hit ? 0.09 : 0.045, 0.06);
  });
  for (const beat of [60, 90, 120, 150]) {
    const peak = Math.max(...glow.slice(beat, beat + 6));
    assert.ok(peak > 1.15, `Kick at sample ${beat} reached ${peak.toFixed(2)}x`);
    assert.ok(glow[beat + 20] < 1.04, `Glow lingered at ${glow[beat + 20].toFixed(2)}x after kick ${beat}`);
  }
});

test('one audio packet can lift the glow between renders and cannot retrigger', async () => {
  const glow = await replay(150, i => {
    if (i < 62) return spectrum(0.04, 0.03, 0.03);
    if (i === 62) return spectrum(0.30, 0.10, 0.03);
  }, { fps: 10 });
  assert.equal(glow[62], glow[61], 'fixture must hit between rendered frames');
  assert.ok(Math.max(...glow.slice(63, 70)) > 1.12, 'an isolated kick must survive until the next render');
  assert.ok(glow.slice(88).every(value => Math.abs(value - 1) < 0.01), 'stale audio kept the glow active');
});

test('disabling reaction or setting pulse strength to zero removes the audio glow', async () => {
  const input = i => spectrum(i % 30 < 3 ? 0.6 : 0.04, 0.12, 0.1);
  for (const settings of [{ enabled: false }, { strength: 0 }]) {
    const glow = await replay(100, input, settings);
    assert.ok(glow.every(value => value === 1));
  }
});

test('midrange hits give a lighter accent and the slider scales strong kicks', async () => {
  const hit = (bass, mid) => i => i === 30 ? spectrum(bass, mid, 0.08) : spectrum(0.02, 0.02, 0.08);
  const mid = (await replay(60, hit(0.02, 0.24)))[30];
  const kick = (await replay(60, hit(0.48, 0.24)))[30];
  const boosted = (await replay(60, hit(0.48, 0.24), { strength: 200 }))[30];
  assert.ok(mid > 1.08 && mid < kick, `Midrange hit reached ${mid.toFixed(2)}x, kick reached ${kick.toFixed(2)}x`);
  assert.ok(boosted > kick, `Boosted kick reached ${boosted.toFixed(2)}x, default reached ${kick.toFixed(2)}x`);
});
