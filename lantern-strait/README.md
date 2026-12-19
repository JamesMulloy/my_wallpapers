# Lantern Strait

Select **Lantern Strait** in Driftwall and span both displays. The watchtower and the ship sit on opposite sides of a central basalt pier. The same scene reframes for a single landscape display. [Open the wallpaper directly](index.html) to preview it without changing the desktop.

## Playback

**Local sunrise and sunset** uses the system clock and the latitude and longitude in Driftwall's wallpaper settings. The default coordinates approximate the Boston North Shore. Update them if you move. The calculation runs offline and follows the seasons. The disc rises and sets behind the islands in the same opening. Its daytime arc is compressed to fit the artwork.

- **Sun timing** also offers the original 152-second twilight loop and a fixed golden hour. Motion speed only changes the clock in loop mode.
- **Vertical parallax** scales just the up-and-down part of mouse movement. Set it to zero for horizontal movement only.
- **Bioluminescent tide** controls the glowing currents and drifting lights. **Swifts** and **Waterfalls** have separate switches.
- For a still frame, choose fixed golden hour and set **Motion speed** and **Mouse parallax** to zero. In local mode the light continues to follow the clock. To freeze a specific instant of the original loop, open `index.html?sunmode=loop&time=47&speed=0&parallax=0`.
- **Dual HD** draws two 1920 × 1080 displays at native resolution. **Economy** caps the pixel count near two million. Set the playback frame rate in Driftwall.
- **Combined center bezel** skips the strip of scenery hidden between side-by-side displays. Leave it at zero with no gap.

The standalone page runs at 30 FPS. WebGL 2 is required for animation. The included [single-screen](preview.jpg) and [panoramic](span.jpg) stills serve as the loading and fallback images.

## Artwork

[sun.js](sun.js) uses the [U.S. Naval Observatory's solar coordinates](https://aa.usno.navy.mil/faq/sun_approx) and [NOAA's apparent horizon correction](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The sun's upper rim meets the painted skyline at the calculated crossing time.

All artwork is drawn locally in code. At startup, [strait.js](strait.js) builds the basalt columns, islands, architecture and a skyline for the solar disc. [junk.js](junk.js) draws the silk, rigging, watchkeeper and hull. [flight.js](flight.js) projects the banking flock and drifting lights. [renderer.js](renderer.js) and [shaders.js](shaders.js) render the air and water in two passes. The water samples the current lighting and the same rolling ship as the direct view. There are no external assets or runtime dependencies.
