# Reality Fracture

A lunar ocean and a desert under an eclipse meet at the gap between two equal, side-by-side monitors. Four shards reveal a spiral galaxy, a black hole, a moonlit tree and a deep-sea jellyfish. The other splinters catch light from the two horizons.

## Use both monitors

1. In Driftwall, choose **Wallpapers → Add folder** and select **reality-fracture**. Select its card to apply it.
2. In **Displays → Layout**, choose **Stretch across both**. Keep **Follow the mouse** on.
3. Leave **Combined center bezel** at zero to start. To allow for a physical gap, measure the distance between the two lit edges and multiply it by the horizontal resolution of one panel divided by its lit width. For a 12 mm gap and a 530 mm wide 1920-pixel panel, enter 43 pixels.

The scene assumes a 50/50 split. The bezel control takes effect at aspect ratios of 2.5 or wider. The center stays dark and both planets remain on their respective displays.

In Wallpaper Engine, open [index.html](index.html) as an offline animated wallpaper and span it across the displays. You can also open that file directly in a browser. All assets are local. If WebGL 2 is unavailable, the page shows a [panorama](span.jpg) or [single-screen still](preview.jpg).

## Motion and performance

- **Dual HD** draws at native resolution across two 1920 × 1080 screens. **Economy** caps the buffer at 2 million pixels. **Dual QHD or 4K** allows 8.5 million pixels.
- Set the frame rate in the host. Try 30 FPS for low overhead or 60 FPS for smoother mouse tracking. Standalone playback defaults to 30 FPS.
- Set **Animation speed** to zero to stop ambient motion and keep mouse parallax. Set **Mouse parallax** to zero too for a still image. The renderer sleeps once motion settles.
- Adjust **Rift light** independently of overall brightness. **Floating glass splinters** and **Stardust** can be disabled independently.

For a direct browser test, try `index.html?bezel=43&speed=50&parallax=80`. See [project.json](project.json) for the settings.

[textures.js](js/textures.js) embeds three ImageGen textures as WebP data URLs.
