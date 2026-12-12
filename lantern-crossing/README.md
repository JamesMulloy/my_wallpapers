# Lantern Crossing

A web wallpaper for a side-by-side pair of displays. The moon gate and the temple each occupy one screen. A traveler follows the bridge between them.

## Set up the panorama

- In Driftwall, use **Wallpapers → Add folder** and select this directory. Apply the wallpaper, then choose **Displays → Stretch across both**. Keep the wallpaper's **View** on **Automatic**.
- In Wallpaper Engine, choose **Open Wallpaper → Open offline wallpaper (animated)**, open `index.html`, and use the span layout.
- For a standalone preview, open `index.html` in a browser and stretch the window across the displays. There are no external assets, build steps or network requests.

A spanned desktop uses one animation clock. On two equally sized screens you can set **Combined center bezel** to the total number of physical pixels hidden by the frames. Zero keeps the painting continuous. To estimate the setting, multiply the combined frame width by one display's horizontal resolution and divide by its visible width. Use the same units for both widths.

On a single 16:9 screen the automatic view shows the moon gate. Select **Temple** to see the other shore or **Slow tour** for a gradual pan between them. To preview these in a browser, append `?layout=right` or `?layout=tour` to the URL.

## Mouse parallax

Move the pointer across the desktop to look around. Both screens share one camera. Near leaves and lanterns travel farther than the distant cranes. **Mouse parallax** defaults to 65%. Set it to zero to lock the camera. In Driftwall, check **Displays → Mouse, clicks, music and widgets for this wallpaper → Follow the mouse** if the scene stays still.

## Playback

Five overlapping illustrations form a 4344 × 1448 panorama with room to pan beyond the screen edges. WebGL 2 draws the moving elements in one batch, or two with bezel compensation. Without WebGL 2 the painting remains visible. **Power saver** caps the animation layer at 1.35 megapixels, **Balanced** at 4.2 and **Fine** at 8.5. These limits leave the background untouched.

Choose the frame rate in the host. **Motion speed** changes the pace independently. Zero freezes the animation while keeping mouse movement available. Pausing playback in the host stops both. The standalone browser preview defaults to 30 FPS.
