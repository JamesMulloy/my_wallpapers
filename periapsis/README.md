# Periapsis

A two-monitor web wallpaper. The eclipse lights the left display and the tug holds station on the right. Three escorts pass through the gap. At normal speed the sun slips behind the moon after a minute and returns over the next minute.

## Run across both displays

1. In Driftwall, open **Wallpapers → Add folder**, select the **periapsis** folder and apply it.
2. In **Displays**, choose **Stretch across both**. This gives both displays one animation clock and one camera.
3. Leave **Combined center bezel** at zero for a continuous picture. For equal displays with a visible gap, enter the combined frame width in pixels. For example, if the screens are 530 mm wide at 1920 pixels and the gap is 12 mm, use 43 pixels.

In Wallpaper Engine, choose **Open Wallpaper → Open offline wallpaper (animated)**, select [index.html](index.html) and select the span layout. You can also open that file directly in a browser. All artwork and code are local. The scene recomposes as the window changes shape.

## Tune playback

- **Cycle through totality** gently changes the illumination on both screens. Switch it off to keep the brightest light.
- **Mouse parallax** changes the camera depth. Enable mouse tracking in the wallpaper host to use it. Set parallax and **Flight speed** to zero for a still frame.
- **Asteroid belt** and **Escort flights** independently control the moving foreground and the passing formation. **Ion drive glow** adjusts the freighter engines. **Brightness** affects the whole picture.
- **Dual HD** renders a pair of 1920 × 1080 panels at native resolution. **Economy** caps the drawing buffer at two megapixels. **Dual QHD / 4K** allows up to 8.5 megapixels.

Choose the frame rate in the wallpaper host. The standalone page defaults to 30 FPS. WebGL 2 is required for animation. If the graphics context is unavailable the page displays the [panorama](span.jpg) or [single-screen picture](preview.jpg).

For a direct browser test, try `index.html?bezel=40&speed=60&parallax=0`. See [project.json](project.json) for the full settings list.

The [hull](js/hull.js), [sky](js/sky.js) and [asteroids](js/basalt.js) embed ImageGen illustrations as PNG data URLs.
