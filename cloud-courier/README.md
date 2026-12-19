# Cloud Courier

Open **Cloud Courier** in Driftwall and select both displays for a continuous sky. The sun lands on the left and the mail balloon on the right. The scene also fits one screen. All assets are local.

- **Distant balloons** switches between a convoy and a solo flight.
- **Flight speed** controls the wind, buoyancy, flame and stars. Set it and **Mouse parallax** to zero to hold a still frame.
- **Combined center bezel** skips the hidden strip of sky between two displays. Leave it at zero for a continuous image.
- **Brightness** dims the whole scene. Set the frame rate in Driftwall.

Open [index.html](index.html) directly to preview the animation. For a repeatable still, use `index.html?time=10&speed=0&parallax=0`. [preview.jpg](preview.jpg) and [span.jpg](span.jpg) are captures from the renderer.

## Artwork

[balloon.js](balloon.js) calculates the panel pattern, seams and two lighting states over a ribbed envelope. It draws the rigging and cabin, animates the pennant and cycles the burner. [sky.js](sky.js) generates the sky and composites five cloud banks at different speeds. No image-generation assets are used.

[weather.cpp](art/weather.cpp) renders each bank offline by integrating density and sunlight through a periodic 3D noise field. The supplied WebP files are ready to play. To regenerate them, run the following in this folder with GCC and FFmpeg on PATH. The intermediate files go in a temporary directory.

```powershell
$destination = (Get-Location).Path
$work = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
g++ -std=c++17 -O3 -march=native -ffast-math -fopenmp art/weather.cpp -o "$work/weather.exe"
Push-Location $work
try {
    .\weather.exe
    $heights = 240,360,520,660,820
    foreach ($i in 0..4) {
        ffmpeg -f rawvideo -pixel_format rgba -video_size "4096x$($heights[$i])" -i "bank$i.rgba" -frames:v 1 -lossless 1 "$destination/bank$i.webp"
    }
} finally {
    Pop-Location
}
```
