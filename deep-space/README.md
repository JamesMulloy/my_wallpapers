# Starter template

A complete, working web wallpaper: real-clock sky, noise clouds, two parallax hill layers, a reflecting lake,
post effects and the clock overlay. Copy the whole folder, then replace `js/scene.js` with the real scene.

## Files

| File | What it does | Usually change it? |
|---|---|---|
| `index.html` | Canvas, clock overlay markup and CSS, script order | Add new scripts before `scene.js` |
| `project.json` | Title, description, settings shown in Wallpaper Engine | Yes: title, description, scene settings |
| `js/util.js` | `W` namespace: settings defaults `W.S`, color/math helpers, seeded RNG, simulated clock, sun/moon/season/weather model (`W.computeEnv`), canvas-loss markers (`W.persist`), cancellable build steps (`W.step`) | Add defaults for every new setting; remove unused ones |
| `js/noise.js` | Seeded 2D value noise: `n2`, `fbm`, `ridged` | No |
| `js/sky.js` | Sky gradient, sun with halo and rays, rotating stars and Milky Way, moon with real phase, shooting stars. Sets `env.sunX/sunVisible/moonX/moonVisible/moonLight` for later layers | Rarely |
| `js/clouds.js` | Noise-generated cloud sprites, relit when the light changes | Rarely |
| `js/post.js` | Bloom, warm/cool grade, vignette, grain | Remove from `W.SCENE` for a flat/stylized look |
| `js/hud.js` | Clock overlay (time, date, next sunrise/sunset, optional detail line) | Rarely |
| `js/scene.js` | Example scene plus `W.SCENE`, the ordered list of what gets built and drawn | Yes: replace it |
| `js/main.js` | Build/rebuild (debounced, cancellable), Wallpaper Engine hooks, audio, parallax, FPS cap, frame loop | No |

## Module contract

`W.SCENE` is an array drawn back to front each frame. Each entry may have:

- `init(gen)`: create state and canvases. Runs on every rebuild (seed/quality change, resize). May be `async`;
  long work should `await W.step(gen)` between chunks so a newer rebuild can cancel it.
- `prepare(gen, env)`: optional, runs after every `init`. Use it for slow painting that depends on the current
  environment (e.g. terrain for the current season).
- `draw(ctx, cv, env, t, dt)`: draw this layer onto `ctx`. `cv` is the main canvas (needed for reflections),
  `env` is this frame's `W.computeEnv()` (time, sun, moon, sky colors, light/night/golden amounts, weather,
  season, foliage), `t` is seconds since start, `dt` the frame time in seconds.

Use `W.L` for layout (`w`, `h`, and `hz`, the horizon/water line), `W.parX(depthPx)` for mouse parallax, `W.audio`
(`bins[64]`, `level`, `bass`) for music, and call `W.persist(canvas)` after painting any canvas you keep across
frames.

## Testing

Serve the folder and open `index.html?timemode=custom&customhour=18.5&weather=cloudy&season=autumn`. Any key in
`W.S` can be set from the URL.
