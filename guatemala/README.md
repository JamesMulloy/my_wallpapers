# Guatemala · Entre cielo y selva

This animated stained-glass window brings Lake Atitlán and Tikal together in a single composition. A resplendent quetzal’s long green feathers follow the lake’s reflections. Two white Monja Blanca orchids grow below the temple. The places share a symbolic scene, with no timed changes of location.

## Viewing the wallpaper

- **Driftwall** — Select the Guatemala folder under Wallpapers. For a pair of landscape displays, use **Stretch across both**. If Guatemala is already running, choose **Reload wallpapers** in the Driftwall tray menu after updating its files.
- **Wallpaper Engine** — Open the local web wallpaper through `index.html`.
- **Browser** — Open `index.html` directly. Press **Space** to pause or resume.

As the light shifts from gold to blue, look for tiny lights along the far shore. Move the pointer to bring out the texture of the glass. Click to send a wave of light through adjacent panes. In a wallpaper host, these effects use the host’s mouse and click forwarding.

## Controls

**Light behind the glass** defaults to **Local sunrise and sunset**. The glass brightens from civil dawn through sunrise and turns blue again around sunset. The transition is halfway complete at sunrise and sunset. The wallpaper recalculates the light from the current time whenever it resumes.

The **Latitude** and **Longitude** defaults come from the city saved in Driftwall when this wallpaper was set up. They remain fixed until you change them here. Use negative values south of the equator or west of Greenwich. The calculation works offline using [US Naval Observatory solar coordinates](https://aa.usno.navy.mil/faq/sun_approx) and [rise and twilight definitions](https://aa.usno.navy.mil/faq/RST_defs). No GPS or location service is required.

**Fast day and night cycle** repeats in about 165 seconds at normal speed. **Sunlight** and **Twilight** hold a fixed light while the reflections continue to move.

**Motion speed** controls reflections and the fast cycle. At zero, local light still updates every 30 seconds. For a completely still image, select a fixed light and set motion to zero. **Glass texture** adjusts the ripples and irregularities in individual panes. **Pointer light and click ripples** toggles interaction. **Brightness** adjusts the finished image.

WebGL 2 provides the glass texture, moving reflections, shoreline lights and pointer effects. With WebGL unavailable, Canvas 2D displays the same composition with simpler lighting and the same sunrise and sunset timing.

The wallpaper draws the stained glass in code. The preview is a capture of the live scene.
