# Saturn | Polar Passage

A WebGL 2 panorama for two side-by-side displays. The left screen looks across the ice of Enceladus toward Titan and the Milky Way. Saturn and the entire main ring system sit on the right, with the polar storm clear of the bezel. A single screen gets its own composition.

## Play it

- **Driftwall** — In Wallpapers, choose **Add folder** and select this folder. Apply the wallpaper, then choose **Stretch across both** under Displays.
- **Wallpaper Engine** — Choose **Open Wallpaper → Open offline wallpaper (animated)**, select [index.html](index.html), and span both monitors.
- **Browser** — Open [index.html](index.html) directly. To see the whole panorama, size the window to about 32:9. No build step or network connection is required.

Set **Combined center bezel** to the width of the space between the two active panels, in physical pixels. On equal monitors, multiply the gap in millimeters by the horizontal resolution of one panel and divide by that panel's active width in millimeters. The default is zero. The compensation applies only to wide views of at least 2.5:1.

## Playback and controls

The default Dual HD mode renders 3840 × 1080 at native resolution. Choose Dual QHD or 4K for up to 8.5 megapixels, or Economy for a 2 megapixel cap. The wallpaper follows the host frame limit and defaults to 30 fps when opened directly. Set motion speed and mouse parallax to zero to hold a still frame. Use **Saturn size** for a wider or tighter view. **Show moons** includes the foreground horizon. The smaller moons, ring fragments, starlight, ring brightness and exposure can be adjusted separately.

For a browser test, try `index.html?bezel=48&speed=60&parallax=0`. See [project.json](project.json) for ranges and defaults. The page displays the [panorama](span.jpg) or the [single-screen view](preview.jpg) if WebGL 2 is unavailable.

## Photographic sources

- [Jewel of the Solar System, PIA17474](https://www.nasa.gov/image-article/jewel-of-solar-system/) — NASA/JPL-Caltech/Space Science Institute. This Cassini mosaic provides Saturn's visible disk, cloud patterns, rings and shadow. The shader adjusts exposure separately for the planet and icy rings.
- [In Full View: Saturn's Streaming Hexagon, PIA17652](https://science.nasa.gov/resource/in-full-view-saturns-streaming-hexagon-black-and-white/) — NASA/JPL-Caltech/SSI/Hampton University. A polar map supplies moving detail for the jet and central cyclone.
- [Zooming In on Enceladus, PIA06254](https://science.nasa.gov/resource/zooming-in-on-enceladus-mosaic/) — NASA/JPL/Space Science Institute. The foreground uses a reduced, desaturated and reprojected version of this mosaic.
- [Color Map of Rhea, PIA18438](https://science.nasa.gov/resource/color-map-of-rhea-2014/) — NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute. The map supplies texture detail for the smaller icy moons and ring fragments.
- [The Milky Way panorama, eso0932a](https://www.eso.org/public/images/eso0932a/) — ESO/S. Brunier. The background uses a cropped, rotated and exposure-adjusted section with added point sources.

## What moves

The camera drifts above Enceladus, with optional mouse parallax. The hurricane turns faster than the six-sided jet. Small fragments follow elliptical paths in the projected ring plane and the larger ice meshes tumble. Motion uses elapsed time and pauses with the host.

This is an artistic composite of separate observations. The sky and planet use different exposures. Apparent distances, moon placements, ice sizes and movement are chosen for visibility. The default scene depicts Enceladus, Titan, Rhea, Dione, Tethys, Iapetus, Mimas and twelve much smaller moons. The twelve are distant points. [NASA lists 293 confirmed moons as of August 2026](https://science.nasa.gov/saturn/moons/).

All texture data is bundled locally. No remote images are fetched at playback.
