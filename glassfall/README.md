# Glassfall

A rolling sheet of molten glass turns brittle. Blue and ruby reflections slip out of alignment at the cracks. Designed for two side-by-side HD displays.

## Playback

In Driftwall, select the `glassfall` folder and span both side-by-side 1920 × 1080 displays. The two halves share one animation clock. You can also open `index.html` directly in a WebGL 2 browser. A narrower window shows the complete panorama with black bars.

The wallpaper draws the glass in real time and works offline. `span.jpg` is the full-size fallback if WebGL 2 is unavailable. `motion-preview.mp4` is a ten-second sample. You can remove that clip without affecting playback.

## Settings

The default is 3840 × 1080 at up to 30 fps. The host can set a lower limit. The renderer stops when the wallpaper is paused or the page is hidden.

- Use **Balanced** (2880 × 810) or **Economy** (1920 × 540) to reduce GPU work.
- Choose a frame limit of 15, 24, 30 or 60 fps. Speed is independent of frame rate.
- Set speed from 0 to 160%. Zero holds the current frame.
- Adjust brightness from 30 to 125% and color intensity from 0 to 130%.

To try these settings in a browser, append `?quality=balanced&framerate=24&speed=80&light=90&chroma=110` to the page address. The resolution values are `low`, `balanced` and `full`. Append `?t=4` for the still used in the preview.
