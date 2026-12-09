# Heaven and Hell

A Wallpaper Engine web wallpaper for two 1080p monitors (3840x1080, Wallpaper Engine's Span layout). Heaven
fills one screen and hell the other, and the border between them burns.

## The border

- A WebGL shader (`js/rift.js`) composites both realms along a turbulent seam. Flame tongues lick into heaven
  and billows of cloud push into hell. Every edge burns white-hot, with holy light on heaven's side and fire,
  char and heat shimmer on hell's.
- Embers that drift across turn into motes of light. Feathers that fall across catch fire and fall as ash.
- Sparks fly off the seam, lightning runs along it, and steam rises where the cloud sea meets the lava.
- Every 25-65 seconds one side surges and pushes the border back.
- With "Border follows the clock" on, heaven gains ground by day and hell by night.

## Files

| File | What it does |
|---|---|
| `js/heaven.js` | Sky, the Light and its rays, distant citadel, noise cloud sea, floating islands, doves, motes |
| `js/hell.js` | Smoke ceiling, shaded basalt ranges, volcano, fortress, lava sea, crags, bats, ash |
| `js/rift.js` | Border shader, surges, crossing particles, sparks, smoke, steam, lightning |
| `js/noise.js` | Value noise plus the per-pixel cloud (`W.cloudStrip`) and rock (`W.rockLayer`) generators |
| `js/scene.js` | Layout (`W.layout`), the side swap and the draw order |
| `js/main.js`, `js/util.js`, `js/post.js`, `js/hud.js` | Template boot, settings, bloom and vignette, clock |

The scene is always drawn with heaven on the left. "Swap sides" mirrors the canvas with CSS.

"Monitor gap compensation" draws the scene that many pixels wider, as if the bezels were part of the picture,
then cuts that strip out of the middle. Lines then continue straight across the two screens. It only applies
when the page is wider than 2.6:1 (side-by-side screens).

## Testing

Serve the parent folder and open `heaven-and-hell/index.html`. Any setting can be passed in the URL, e.g.
`?flip=true&borderpos=40&testhour=0`.
