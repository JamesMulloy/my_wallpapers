# Rupert’s Fuse

A continuous loop of glass spans two side-by-side HD displays. Light splits along the edges as the loop twists. About 12 seconds in, two fractures start on the right, pass the center on separate strands and meet on the left. A warm wave seals the glass before the 24-second cycle repeats.

## Use it

Open `index.html` to preview the live wallpaper offline. In Driftwall, select the `ruperts-fuse` folder and use one span across both monitors for 3840 × 1080. The page draws both halves in one WebGL 2 canvas so they share a clock. A single 16:9 display gets a more compact loop.

The two JPEGs provide still images if WebGL 2 is unavailable. The animation runs from `glass.js` and `main.js` without a video or network connection.

## Settings

| Control | Default | Effect |
| --- | --- | --- |
| Speed | 100% | A full cycle takes 24 seconds. Use 50% for 48 seconds or 0% to hold the current frame. |
| Brightness | 100% | Adjusts the glass and its reflections together. |
| Color intensity | 100% | Lower it for softer colors or use 0% for silver glass. |
| Fracture and heal | On | Turn it off to keep the slow twists and moving highlights without the crack fronts. |
| Resolution | Dual HD | Caps the drawing buffer at 4.2 megapixels. Economy caps it at 2 MP and 4K at 8.5 MP. |

For a quieter desktop, try 60% speed, 80% brightness and the fracture disabled. The wallpaper respects pause and frame-rate controls from the host.
