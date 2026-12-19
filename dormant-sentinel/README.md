# Dormant Sentinel

A Wallpaper Engine web wallpaper for two monitors (Wallpaper Engine's Span layout, e.g. 3840x1080 or 5120x1440).
One screen shows a weathered steel robot head, half submerged in a jungle pool and overgrown with moss and vines.
The other shows the same head as a technical drawing with live instruments. On a single monitor,
the "Show" setting picks the jungle, the blueprint, or both side by side.

## How it works

The wallpaper draws its own artwork with Canvas 2D at startup. The PNG previews are for browsing the collection.

- **Shared geometry.** The head uses vector paths (`js/head.js`) laid out in a 1920x1080 composition
  and scaled to fit each screen. The jungle view shades the surfaces and adds weathering. The blueprint
  traces the same parts in outline, so the eye and armor line up across both screens.
- **Procedural scenery.** The valley (`js/valley.js`) and the growth on the head (`js/growth.js`) have fixed
  compositions. The seed setting varies the foreground plants and particles.
- **Compositing.** Each screen paints its static layers once into cached canvases when it is built, then
  composites them every frame under the animated parts (light, fog, eye glow, particles, panels). A post pass
  (`js/post.js`) adds bloom, a vignette and paper grain to each screen separately.

A build runs when the page loads, the window size changes, the seed or quality changes, or the set of screens
changes. Swapping the two screens only moves them and does not rebuild.

## What moves

- The eye glows with a heartbeat. The ECG on the blueprint draws the same beats, and every minute or two the
  machine stirs: the eye flares and the heart rate jumps. Music raises the rate, and bass hits add beats.
- The eye follows the cursor on both screens (needs Wallpaper Engine's mouse input).
- The jungle follows the real clock: daylight shafts and dust motes, golden hour, blue hour, moonlit nights with
  fireflies. Weather changes daily (clear, mist, rain) or can be fixed.
- Birds cross the bright gap in the canopy. On Halloween nights, bats circle instead.
- Blueprint: a scan sweep across the wireframe, a rotating disc schematic with an audio spectrum, signals running
  along the root traces, callouts, a dormancy counter, and a crosshair on the cursor.

## Files

| File | What it does |
|---|---|
| `js/head.js` | Shared armor paths, eye positions, part masks and blueprint geometry |
| `js/material.js` | Surface relief, lighting, pitting, rust streaks and worn paint |
| `js/valley.js` | The procedural valley behind the head |
| `js/growth.js` | Procedural moss, vines and roots growing over the head |
| `js/jungle.js` | Jungle screen: sky, fog, light shafts, eye, plants, particles, wildlife |
| `js/blueprint.js` | Blueprint screen: grid, panels, wireframe, ECG, disc, traces, readout and clock |
| `js/scene.js` | Screen layout (`W.layout`), the shared heartbeat (`W.Pulse`), draw order |
| `js/main.js`, `js/util.js`, `js/post.js`, `js/hud.js`, `js/noise.js` | Template boot, settings, time model, bloom/grade/vignette, overlay clock |

## Previewing and testing

Open `index.html` in Chrome, either directly from disk or from any static server. Every setting can be passed
in the URL, e.g. `?layout=split&timemode=custom&customhour=19.5&weather=rain&tint=cyan`. To preview a two-monitor
span, size the window (or the browser's device emulation) to the combined resolution, e.g. 3840x1080.

Things worth checking after a change:

- `layout=jungle`, `layout=blueprint` and `layout=split` (and `swap=true`) at a spanned and a single-screen size.
- `timemode=fast` to run through a day, and each `weather` value.
- Several `seed` values to check how the foreground frames the head.

## Installing

1. In Wallpaper Engine, click **Open Wallpaper** -> **Open offline wallpaper (animated)** and select this folder's
   `index.html`.
2. For two monitors, choose the **Span** layout in Wallpaper Engine's display settings so one page covers both
   screens.
3. If only generic settings appear, copy this whole folder into
   `...\steamapps\common\wallpaper_engine\projects\myprojects\` and restart Wallpaper Engine.
