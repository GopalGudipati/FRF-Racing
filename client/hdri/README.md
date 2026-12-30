# FRF Racing — local CC0 HDRIs

These optional files are downloaded from [Poly Haven](https://polyhaven.com/)
([CC0 asset license](https://polyhaven.com/license)). All assets below are
free; no account, payment or runtime network request to Poly Haven is needed.
For each asset, select **2K**, then **HDR** (Radiance .hdr, not EXR or JPG),
download and place it in this directory. If your downloaded name differs,
rename to the exact local filename shown.

| Mood | Asset | Local filename |
|---|---|---|
| Clear/day | [Kloppenheim 05 (Pure Sky)](https://polyhaven.com/a/kloppenheim_05_puresky) | `kloppenheim_05_puresky_2k.hdr` |
| Cloudy/rain | [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) | `overcast_soil_puresky_2k.hdr` |
| Golden hour/dusk | [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky) | `kloppenheim_06_puresky_2k.hdr` |
| Starry night | [Kloppenheim 02 (Pure Sky)](https://polyhaven.com/a/kloppenheim_02_puresky) | `kloppenheim_02_puresky_2k.hdr` |
| Indoor/studio (future indoor levels) | [Studio Small 03](https://polyhaven.com/a/studio_small_03) | `studio_small_03_2k.hdr` |

Creators: Greg Zaal (Kloppenheim and Studio Small 03), Jarod Guest
(pure sky edits), Sergej Majboroda (Overcast Soil original).
The source assets are CC0; this repository does not include the downloaded
binary panoramas. After adding them, restart/reload the game. Only the
selected weather/track asset is fetched from the local game server. They can
also be committed to your deployment (CC0 permits redistribution).
Optional files are cached after successful use, not required to install PWA.

If no file is installed or the data cannot be decoded, the game displays
the existing procedural panorama with PBR environment lighting. Outdoor
levels use the HDRI in the background and the filtered PMREM for diffuse
ambient lighting and glossy reflections. Future tracks with `indoor: true`
use the studio for light/reflection only, with an opaque neutral background.
No existing FRF track is indoors. Use 2K for normal gameplay; 4K Radiance
panoramas up to 32 MB are also accepted if renamed to the configured filename.
