# Lantern Strait

Select **Lantern Strait** in Driftwall and span both displays. The watchtower and the ship sit on opposite sides of a central basalt pier. The same scene reframes for a single landscape display. [Open the wallpaper directly](index.html) to preview it without changing the desktop.

## Playback

The light travels from sunset into blue hour and back over 152 seconds at normal speed. The sun dips behind the islands about 47 seconds after launch. The water, birds, pennants and ship follow independent clocks.

- Turn off **Cycle through twilight** to hold the opening light.
- **Bioluminescent tide** controls the glowing currents and drifting lights. **Swifts** and **Waterfalls** have separate switches.
- For a still frame, set **Motion speed** and **Mouse parallax** to zero. For a specific instant, open `index.html?time=47&speed=0&parallax=0`.
- **Dual HD** draws two 1920 × 1080 displays at native resolution. **Economy** caps the pixel count near two million. Set the playback frame rate in Driftwall.
- **Combined center bezel** skips the strip of scenery hidden between side-by-side displays. Leave it at zero with no gap.

The standalone page runs at 30 FPS. WebGL 2 is required for animation. The included [single-screen](preview.jpg) and [panoramic](span.jpg) stills serve as the loading and fallback images.

## Artwork

All artwork is drawn locally in code. At startup, [strait.js](strait.js) builds the basalt columns, islands, architecture and a skyline for the solar disc. [junk.js](junk.js) draws the silk, rigging, watchkeeper and hull. [flight.js](flight.js) projects the banking flock and drifting lights. [renderer.js](renderer.js) and [shaders.js](shaders.js) render the air and water in two passes. The water samples the current lighting and the same rolling ship as the direct view. There are no external assets or runtime dependencies.
