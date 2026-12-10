# Alpine Aurora Lake audio sync

Driftwall supplies 64 magnitude bands per channel roughly every 33 ms. Its analyzer uses a 2048-sample Hann-windowed FFT, with logarithmic band boundaries, peak pooling, clipping and a decaying peak hold. The wallpaper detects rapid rises in the pooled bass and mid bands. These measurements contain less timing and pitch detail than the audio samples used in most onset-detector papers. [Driftwall audio analyzer](../wallpaper_app/src-tauri/src/audio.rs)

## Easing the glow

Khronos defines smoothstep as cubic Hermite interpolation. Its slope tends to zero at both ends, which lets the glow ease into and out of an accent. The wallpaper uses a 70 ms rise and a 170 ms fall. Close hits follow the brightest active envelope, so they can blend without stacking brightness. In a synthetic full mix passed through Driftwall’s Rust analyzer, the largest change per 60 Hz frame fell from 0.364 to 0.182 on the normalized pulse scale. Average kick peaks arrived about 37 ms later. These are signal measurements from the replay. [Khronos smoothstep](https://github.com/KhronosGroup/OpenGL-Refpages/blob/main/gl4/smoothstep.xml)

## Other algorithms

**Spectral flux** measures positive changes across frequency bands. SuperFlux compares each band to a maximum over nearby frequencies in past frames and reports fewer false onsets on vibrato-heavy audio. A small test with Driftwall’s packets used this neighboring-band comparison. It reduced the strongest bassline false peak, but that peak still exceeded several quiet kick scores. The published detection results use a different audio front end and measure agreement with annotated onsets. [Böck and Widmer, SuperFlux](https://www.cp.jku.at/research/papers/Boeck_Widmer_DAFx_2013.pdf)

**Real-time pulse tracking** can produce smooth periodic controls with a separate confidence signal. Predominant Local Pulse is a candidate for an effect that follows a steady musical meter. For Alpine Aurora Lake, pulse prediction could brighten the sky during a gap in the percussion. The existing accent detector and eased glow fit the current design. [Meier, Schwär and Müller, Real-Time Pulse Tracking](https://dafx.de/paper-archive/2024/papers/DAFx24_paper_23.pdf)
