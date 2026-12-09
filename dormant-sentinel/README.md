# Dormant Sentinel

A Wallpaper Engine web wallpaper for two monitors (Wallpaper Engine's Span layout, e.g. 3840x1080 or 5120x1440).
One screen shows a giant stone robot head, half sunk into a misty jungle floor and overgrown with moss, vines and
roots. The other shows the same head as a glowing wireframe blueprint with panels around it. On a single monitor,
the "Show" setting picks the jungle, the blueprint, or both side by side.

## How it works

The head, rocks, roots, stream and karst pillars are one signed-distance scene. It is raymarched offline, once,
by `bake.html`, and saved as images in `baked/` (4.7 MB). The images hold lighting as separate terms (sun, sky,
fog, eye glow), so the wallpaper relights them for the time of day with one small WebGL pass and never raymarches
itself. The same bake produces the blueprint's grid lines and edges, which is why the two screens line up exactly.

There are two framings: `wide` (3440x1440, cropped at the sides to fit screens from about 1.4:1 to 2.39:1) and
`narrow` (1080x1440, cropped at the top and bottom for split views on one monitor or portrait screens).

Startup is about 0.3 s from page load to the first frame. Per frame it costs about 3.3 ms at 3840x1080 and
5.5 ms at 5120x1440, including time-lapse relighting. (Raymarching at startup took 19 s just to compile the
shader in Chrome on Windows, plus up to a second of rendering, which is why it moved offline.)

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
| `js/world.js` | The 3D layout shared by the baker and the wallpaper: head pose, cameras, vines, rocks, pillars |
| `js/head.js` | Loads `baked/`, relights it for the time of day, exports the eye glow, water mask and wireframe |
| `bake.html`, `js/bake.js`, `tools/bake_server.py` | The offline baker (not loaded by the wallpaper) |
| `baked/` | The baked images |
| `js/jungle.js` | Jungle screen: sky, fog, light shafts, eye, water shimmer, plants, particles, wildlife |
| `js/blueprint.js` | Blueprint screen: grid, panels, wireframe, ECG, disc, traces, readout and clock |
| `js/scene.js` | Screen layout (`W.layout`), the shared heartbeat (`W.Pulse`), draw order |
| `js/main.js`, `js/util.js`, `js/post.js`, `js/hud.js`, `js/noise.js` | Template boot, settings, time model, bloom/grade/vignette, overlay clock |

## Testing

Serve the parent folder and open `dormant-sentinel/index.html`. Every setting can be passed in the URL, e.g.
`?layout=split&timemode=custom&customhour=19.5&weather=rain&tint=cyan`.

The "seed" setting only changes the 2D foreground plants and particles; the 3D scene is the baked one.

## Re-baking

Only needed after changing the scene (`js/world.js` or the shaders in `js/bake.js`).

1. `python tools/bake_server.py`
2. Open http://localhost:8794/bake.html in Chrome and wait for "done" (a few minutes; the shader alone takes
   about 20 s to compile). It writes the images into `baked/`.

`js/bake.js` has a test-only `uSkip` uniform that turns parts of the scene off (1 vines, 2 rocks, 4 shadows,
8 ambient occlusion, 16 water reflection) for finding what makes the raymarch slow.

## Installing

1. In Wallpaper Engine, click **Open Wallpaper** -> **Open offline wallpaper (animated)** and select this folder's
   `index.html`.
2. For two monitors, choose the **Span** layout in Wallpaper Engine's display settings so one page covers both
   screens.
3. Keep the `baked/` folder next to `index.html`; the wallpaper shows an error message without it.
4. If only generic settings appear, copy this whole folder into
   `...\steamapps\common\wallpaper_engine\projects\myprojects\` and restart Wallpaper Engine.
