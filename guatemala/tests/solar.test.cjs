'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const script = name => readFileSync(join(__dirname, '..', 'js', name + '.js'), 'utf8');
const twilight = vm.runInNewContext(script('solar') + '\nsolarTwilight');

test('the fade crosses halfway at sunrise and sunset, including sunset after midnight UTC', () => {
  // Ann Arbor reference times from Driftwall's widget_sources.rs solar test.
  const light = time => twilight(Date.parse(time), 42.279, -83.741);
  assert.equal(light('2026-06-01T05:00:00-04:00'), 1);
  assert.ok(light('2026-06-01T05:59:00-04:00') > .5);
  assert.ok(light('2026-06-01T06:03:00-04:00') < .5);
  assert.equal(light('2026-06-01T12:00:00-04:00'), 0);
  assert.ok(light('2026-06-01T21:03:00-04:00') < .5);
  assert.ok(light('2026-06-01T21:07:00-04:00') > .5);
  assert.equal(light('2026-06-01T22:00:00-04:00'), 1);
});

test('longitude changes local daylight and polar extremes stay finite', () => {
  const utc = Date.parse('2028-02-29T00:00:00Z');
  assert.equal(twilight(utc, 0, 0), 1);
  assert.equal(twilight(utc, 0, 180), 0);
  assert.equal(twilight(utc, 0, -180), 0);
  for (const hour of [0, 6, 12, 18]) {
    assert.equal(twilight(Date.UTC(2026, 5, 21, hour), 90, 0), 0);
    assert.equal(twilight(Date.UTC(2026, 5, 21, hour), -90, 0), 1);
  }
});

test('local light follows wall time when motion is off and catches up after pause', () => {
  let now = Date.parse('2026-03-20T12:00:00Z');
  let frame, timer, dusk;
  const context = vm.createContext({
    window: {}, location: { search: '' }, URLSearchParams, Date: { now: () => now },
    document: { querySelector: () => ({ getContext: () => ({}), addEventListener() {} }), addEventListener() {} },
    innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1, addEventListener() {},
    requestAnimationFrame(fn) { frame = fn; return 1; },
    setTimeout(fn, delay) { assert.equal(delay, 30000); timer = fn; return 1; },
    clearTimeout() { timer = null; },
    makeWindow() {},
    glassRenderer: () => ({ build() {}, draw(t, p, tap, s, light) { dusk = light; } })
  });
  vm.runInContext(script('solar') + '\n' + script('wallpaper'), context);
  const host = context.window.wallpaperPropertyListener;
  const config = require('../project.json').general.properties;
  const defaults = Object.fromEntries(Object.entries(config).map(([key, prop]) => [key, prop.value]));
  assert.deepEqual({ ...context.window.W.S }, defaults);
  assert.equal(defaults.light, 'local');
  host.applyUserProperties({ motion: {value: 0}, latitude: {value: 0}, longitude: {value: 0} });
  frame(100);
  assert.equal(dusk, 0);
  now += 12 * 3600000;
  timer();
  frame(200);
  assert.equal(dusk, 1);
  host.setPaused(true);
  frame(300);
  assert.equal(timer, null);
  now += 12 * 3600000;
  host.setPaused(false);
  frame(400);
  assert.equal(dusk, 0);
  host.applyUserProperties({ longitude: {value: -180} });
  frame(500);
  assert.equal(dusk, 1);
  host.applyUserProperties({ light: {value: 'sun'} });
  frame(600);
  assert.equal(dusk, 0);
  assert.equal(timer, null);
});
