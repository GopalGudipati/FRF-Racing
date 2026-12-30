# 🏁 FRF Race

**Same car. Same track. Skill decides everything.**

A fast, free 3D arcade racer that runs in your browser and on mobile — no ads, no pay-to-win, and every player has **identical driving performance** (cosmetic bodies and colours do not change physics). Race solo against five bots, chase your own ghost in Time Trial, or register a free account and race real friends online.

**▶ Play now:** https://frf-race.vercel.app · **Version:** 3.0.0

<p align="center">
  <img src="docs/img/menu.png" width="32%" alt="FRF Race main menu">
  <img src="docs/img/race.png" width="32%" alt="Online race with HUD and minimap">
  <img src="docs/img/timetrial.png" width="32%" alt="Time Trial with lap timer">
</p>

## Contents

- [Play now](#-play-now-no-install)
- [Mobile app](#-mobile-app-android--ios)
- [How to play](#-how-to-play)
- [Tracks & modes](#-tracks--modes)
- [Playing with friends (multiplayer)](#-playing-with-friends-multiplayer)
- [Run it on your own machine](#-run-it-on-your-own-machine)
- [Project structure](#-project-structure)
- [API overview](#-api-overview)
- [Development & testing](#-development--testing)
- [Deployment](#-deployment)
- [FAQ / troubleshooting](#-faq--troubleshooting)
- [Project status](#-project-status)
- [Documentation](#-documentation)

---

## ▶ Play now (no install)

Open **[https://frf-race.vercel.app](https://frf-race.vercel.app)** in any modern browser — phone, tablet, PC or laptop. No account needed for offline play.

You can also **install it like an app**: in your browser menu choose *Install app* / *Add to Home Screen* (it's a PWA and works offline against bots after its first successful online installation and shell cache).

The pinned Three.js engine is included in the game distribution (MIT; see [third-party notices](client/vendor/THREE-LICENSE.txt)). There is no runtime CDN request for rendering. An already-installed browser PWA still needs its initial online cache; packaged builds can load the engine directly.

## 📱 Mobile app (Android & iOS)

The mobile apps are a native shell (Capacitor) around the same game — identical gameplay, touch controls, and accounts.

- **Android:** build/install the APK yourself in 2 minutes — see [Build the Android app](#-build-the-android-app) below. (Not on Google Play yet — store enrolment is pending; see [docs/STORE-SUBMISSION.md](docs/STORE-SUBMISSION.md).)
- **iOS:** use the web link above with "Add to Home Screen" for now. The native iOS project (`ios/`) is complete and ready to archive from a Mac + Xcode — steps in [docs/STORE-SUBMISSION.md](docs/STORE-SUBMISSION.md).

## 🎮 How to play

1. Pick your **driver name** and **car colour**, a **track** and a **mode**.
2. Press **SOLO RACE ▸** to race immediately with no account or matchmaking, or **FIND RACE ▸** for online play. Solo results are stored on the device. Choose Rookie, Standard or Expert practice AI; online competition is unchanged. Time Trial has no AI opponents.
3. Follow the checkpoints, hit the pads, and don't get too friendly with the barriers.

**Cinematic animation:** FRF's procedural drift smoke, twin boost trails, smoothly animated brake lights, speed-reactive camera, streaked rain and countdown effects are render-only. Settings → Race Motion → Reduced motion removes the extra screen motion and particles; the default respects the system preference. Lower graphics tiers emit fewer particles.

**Controls**

| Action | Keyboard | Touch (mobile) | Gamepad |
|---|---|---|---|
| Drive | `W A S D` / arrow keys | On-screen buttons (steer pads, gas, brake) | Left stick + RT/A |
| Drift | `SPACE` | **DRIFT** button | RB |
| Camera | `C` | Settings → Camera | Y |
| Camera zoom | Mouse wheel / `-` / `+` | Settings slider | — |
| Reset to checkpoint (+2 s) | `R` | — (pause menu → restart) | X |
| Pause | `P` / `Esc` | ⏸ button (top-centre) | Start |
| Mute | `M` | Settings volumes | Back |
| Quick chat | `1`–`8` | 💬 button | — |
| Photo mode | Pause → 📸 Photo Mode | Pause → 📸 Photo Mode | — |

- **Cameras (5+1):** Chase, Far, Low, Hood, Top — plus an in-car **Driver** view with dashboard. Switch anytime with `C` or Settings.
- **Pickups:** ⚡ Boost (3 s speed) · 🛡️ Shield (6 s — negates run-off slowdown & obstacle hits) · 🎯 Grip (6 s handling). Pads respawn after 8 s.
- **Stuck or spun out?** Press `R` to reset to your last checkpoint (+2 s penalty).
- **Portrait phones:** the game is fully playable in portrait (a slim hint bar suggests landscape for the wide view) — nothing blocks your play.

## 🏎️ Tracks & modes

**6 circuits** — 🌴 Coast Circuit · 🏜️ Canyon GP · 🌲 Forest Ring · ⚓ Harbor GP · ❄️ Glacier GP (ice grip!) · 🏙️ City GP. Every track is also playable in the built-in **Track Builder** 🛠️ — tap/click the ground to lay out up to 24 points, save it, race it solo or share it with a code.

**8 modes**

| Mode | How it works |
|---|---|
| 🏁 Circuit | Timed laps (1/2/3/5) — first across the line wins |
| ⚡ Sprint | One flat-out lap |
| 🤸 Stunt Show | Jumps & drifts bank score |
| 🚧 Survival | Dodge the cone obstacles — shields smash through |
| 🎯 Elimination | Lowest racer eliminated every 20 s; last standing wins |
| 🔥 Drift King | 90 s heat — chained drifts multiply your score |
| 🚓 Pursuit | One hunter tags every runner within 90 s — or the runners escape |
| 🏅 Time Trial | Solo against your best time & ghost (local-only, works offline) |

**Solo field rule:** solo = you + 5 bots (6 cars). **Online field rule:** only connected humans (2–8 cars, never bots) — if 3 friends connect, it's a 3-car race.

**Progression:** races earn XP → ranks (Bronze → Legend), achievements, a daily challenge, and garage unlocks (2nd car body at Lv 3, decals, colours). Your stats, best times and history live on your account.

## 👥 Playing with friends (multiplayer)

Online racing requires a **free registered account** (email + password) — guests keep full offline play. Both players must be registered.

**Private room with a code (easiest):**
1. Scroll to **PRIVATE ROOM CODE** in the menu, choose track/mode, press **CREATE CODE**.
2. Send the code to your friends.
3. Everyone enters the same code → **JOIN WITH CODE** → press **FIND RACE ▸**.

**Party:** 👥 Party → *Create party* → share the party code → friends join → the leader queues everyone into one race.

**Also available:** 👥 watch live races (**👀 Watch races** — spectate with a director camera), 🏁 **Clubs** (create/join with a TAG, club leaderboards), 🏆 track leaderboards with period filters (24 h / 7 d / 30 d), and a preset quick-chat.

> **Current status note:** the public website's API (accounts, codes, chat, leaderboards) is live. Public real-time racing is not available until a persistent WebSocket race host is deployed and configured. The client does not rely on an ephemeral tunnel URL; until a stable host is configured, races fall back to bots. The Fly.io template is in [fly.toml](fly.toml). Running the server yourself (next section) gives you real friend-vs-friend racing today.

## 🛠️ Run it on your own machine

**You need:** [Node.js](https://nodejs.org) 20+ (that's all for local play).

```powershell
git clone https://github.com/GopalGudipati/FRF-Racing.git
cd FRF-Racing
npm install
npm start            # game + API on http://localhost:3000
```

Open http://localhost:3000 in two browser windows/profiles, register accounts, use the same private-room code — and you're racing. (No Docker or database needed locally: it defaults to a JSON file store + in-memory matchmaking.)

**Optional production-style stack (Docker):**

```bash
docker compose up --build        # game + API + PostgreSQL + Redis on :3000
cp .env.example .env             # set DOMAIN / ACME_EMAIL / POSTGRES_PASSWORD first
```

**Key environment variables** (see [.env.example](.env.example) for the full list):

| Variable | What it does |
|---|---|
| `PORT` | Server port (default 3000) |
| `DATABASE_URL` | PostgreSQL for accounts/results (unset = JSON file) |
| `REDIS_URL` | Redis for shared matchmaking/rooms (unset = in-memory) |
| `AUTH_SECRET` | Signs expiring JWT tokens — **set the same value on every instance in production** |
| `TOKEN_TTL_SEC` | Token lifetime (default 3600) |
| `RACE_REGION` / `REGION_HOSTS` | Regional race-host routing for multi-region deployments |

## 📱 Build the Android app

Prerequisites: Node.js, JDK 21, Android SDK (API 35+). From the repo root:

```powershell
npm run mobile:android:debug     # → android/app/build/outputs/apk/debug/app-debug.apk
```

Copy the APK to your phone (USB/email/chat) and tap to install (allow *Install unknown apps* once). Debug builds are for personal testing.

**Release (Google Play AAB):** create an upload keystore once, then:

```powershell
keytool -genkeypair -v -keystore frf-upload.keystore -alias frf-upload -keyalg RSA -keysize 2048 -validity 10000
npm run mobile:android:release   # → android/app/build/outputs/bundle/release/app-release.aab
```

Set `FRF_KEYSTORE_PATH`, `FRF_KEYSTORE_PASSWORD`, `FRF_KEY_ALIAS`, `FRF_KEY_PASSWORD` (env or the gitignored `android/keystore.properties`) — **never commit keys or passwords**. Full checklists for both stores: [docs/STORE-SUBMISSION.md](docs/STORE-SUBMISSION.md).

## 🗂️ Project structure

| Path | What it is |
|---|---|
| `index.html`, `style.css`, `game.js` | The game (zero-build ES modules + three.js): physics, AI bots, HUD, menus, touch controls, online client |
| `client/trackdefs.js` | Track layouts/palettes shared by client (mirrored in `server/track.js`) |
| `server/` | Node API + authoritative WebSocket race server (30 ticks/s) + stores (JSON/PostgreSQL/Redis) + matchmaking queue |
| `api/` | The same API as a single Vercel serverless function (`api/index.js`) |
| `android/`, `ios/` | Capacitor native projects (store-ready) |
| `promo-video/` | 45 s vertical promo video (Remotion) — render with `cd promo-video && npm install && npx remotion render PromoVideo final_promo.mp4` |
| `scripts/` | `stage-www.ps1` (build `www/` for mobile), `mobile-build.ps1`, `backup.ps1` |
| `electron/`, `backend/dotnet/`, `unity/` | Desktop shell, .NET API skeleton, Unity port scripts (see their READMEs) |
| `automation/` | Roadmap + dev-loop tooling (`automation/roadmap.json`) |
| `docs/`, `DEPLOY.md`, `CHANGELOG.md` | Architecture, deployment, store submission, test report, changelog |

## 🔌 API overview

Base URL: your server origin (local `http://localhost:3000`, public `https://frf-race.vercel.app`). Everything except auth/health/version/status/metrics needs `Authorization: Bearer <token>`; multiplayer endpoints additionally require a registered account.

```
POST   /api/v1/auth/guest | /auth/register | /auth/login | /auth/refresh
POST   /api/v1/matchmaking/tickets            GET  /api/v1/matchmaking/tickets/{id}
GET    /api/v1/lobbies/{id}
POST   /api/v1/races/{id}/results
GET    /api/v1/players/{id}/profile | /race-history | /public
PATCH  /api/v1/players/{id}/profile           DELETE /api/v1/players/{id}   (account deletion)
GET    /api/v1/players/search?q=
GET    /api/v1/leaderboard?trackId=&since=24h|7d|30d
POST   /api/v1/clubs · GET /api/v1/clubs?tag= · /{id}/join|leave · /{id}/leaderboard
POST   /api/v1/feedback
GET    /api/v1/health · /version · /status · /metrics (?format=prometheus)
WS     /race   (join with raceId + token; 30 Hz authoritative snapshots)
```

Results are server-verified (the race server's placements win; client claims are sanity-bounded) — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full flow.

## 🧪 Development & testing

```powershell
npm start                  # run the game + API locally
npm run lint               # ESLint (0 errors required)
npm test                   # full API/WS suite (server/test.js)
npm run test:all           # everything: API, Vercel handlers, store/scale/load/soak, track parity
npm run test:browser       # headless-Edge browser smoke test
npm run test:soak          # 10-race churn + HTTP load soak
npm run mobile:android:debug
```

**Workflow:** every change lands via a `feat/<name>` branch cut from up-to-date `main` → verify (lint/tests/smoke as relevant) → push branch → merge to `main` → push `main` → delete branch. Sync (`git pull --ff-only`) before starting; nothing is force-pushed. The roadmap lives in `automation/roadmap.json` (`npm run automation -- status`).

## 🚀 Deployment

- **Web (fastest):** import the repo in Vercel — zero config needed (one serverless function serves all `/api/*`). For persistent data at scale, attach **Redis** (Vercel Storage) and set `AUTH_SECRET`; see [DEPLOY.md](DEPLOY.md) Option C.
- **Self-hosted:** `docker compose up --build` (Caddy HTTPS + PostgreSQL + Redis) — see [DEPLOY.md](DEPLOY.md).
- **Race host:** regional WebSocket servers via [fly.toml](fly.toml) + the runbook in [DEPLOY.md](DEPLOY.md); clients pin to their ticket's host automatically.
- **Mobile:** see [📱 above](#-mobile-app-android--ios) and [docs/STORE-SUBMISSION.md](docs/STORE-SUBMISSION.md).

## ❓ FAQ / troubleshooting

**"Online racing needs a free account" — why?** Anti-griefing: guests get offline practice vs bots and Time Trial; live multiplayer requires a registered email account (one-time, in the menu). Pressing FIND RACE as a guest prompts registration; pressing it again starts offline practice instead.

**My friends and I used a code but raced bots.** The public site currently has no deployed realtime race host (see the status note under [Playing with friends](#-playing-with-friends-multiplayer)). Run the server locally (or deploy the Fly host) and everyone joins that server for real head-to-head racing.

**Do my account/results persist on the public site?** Local/Docker runs persist via JSON/PostgreSQL+Redis. On the public Vercel deployment, persistence requires Redis to be attached (see [DEPLOY.md](DEPLOY.md)) — until then, serverless instances are memory-only and data can reset on redeploy. Your on-device best times/ghost always persist locally.

**The game is black/blank on `file://`.** Browsers block module imports from local files — serve it over HTTP (`npm start`).

**I see a portrait hint bar.** Purely informational — portrait play is fully supported; rotate to landscape for the wide view.

**Something's broken / unbalanced.** Use the in-menu 💬 **Feedback** panel (bug/feature/balance) — it lands in the same store as everything else.

## 📊 Project status

91 of 94 roadmap items are done. Open items, honestly:

- **Persistence + race host for the public site** — Redis attach (dashboard) + Fly.io host (`flyctl auth login`); templates/runbooks ready
- **Store launch** — enrolment fees, upload keystore, privacy-policy URL (needs launch domain/emails), Mac build for iOS
- **Hardware-BACK + on-device visual check** — one 1-minute pass on a real phone (details in [docs/MOBILE-TEST-REPORT.md](docs/MOBILE-TEST-REPORT.md))
- **Unity scene** — scripts + guide ready in `unity/`; needs a Unity editor install

## 📚 Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — component map, race flow, store/deployment matrix
- [DEPLOY.md](DEPLOY.md) — every deployment option (Docker, Vercel, Fly, bare metal)
- [docs/STORE-SUBMISSION.md](docs/STORE-SUBMISSION.md) — Play Store + App Store checklists, data-safety/privacy answers, reviewer notes
- [docs/STORE-LISTING.md](docs/STORE-LISTING.md) — store copy, keywords, rating guidance (+ assets in `store-assets/`)
- [docs/PRIVACY-POLICY.md](docs/PRIVACY-POLICY.md) · [privacy.html](privacy.html) · [terms.html](terms.html) — policy texts (fill in domain/contacts before launch)
- [docs/MOBILE-TEST-REPORT.md](docs/MOBILE-TEST-REPORT.md) — on-device test results and known limitations
- [docs/CROSS-PLATFORM.md](docs/CROSS-PLATFORM.md) · [docs/AUDIT-V3.md](docs/AUDIT-V3.md) · [CHANGELOG.md](CHANGELOG.md)
- `promo-video/` — the 45 s vertical promo (Remotion source + `storyboard.json`)

---

🏁 **Same car. Same track. Skill decides everything.** [Play free →](https://frf-race.vercel.app)

### Cinematic renderer: original assets, zero downloads

The WebGL client uses original procedural sport/muscle car body shells, curved
glass, clearcoat metallic paint, rotating forged wheel faces, body-following
livery, a weather-aware sky/reflection panorama, textured asphalt, curbs and
reflective roadside markers. Rain changes road material roughness; these are
environment reflections, not screen-space reflections. Filmic tone mapping
and player-centered shadows improve contrast without modifying track geometry,
vehicle collision extents, progression, or server simulation. No external
models, paid dependencies, or copyrighted racing-game assets are introduced.
The low/balanced/high settings preserve the existing adaptive resolution and
particle budgets. Actual mobile GPU frame rate and comparative visual quality
must still be verified on real devices; these changes are not a claim of
commercial-game parity.

Run `node --test test/race-visuals.mjs` for geometry, deterministic assets,
weather material, and wheel-face regression coverage. The existing browser
smoke also checks the live renderer and wet/dry weather transitions.

### World and presentation pass

The landscape pass builds distinct original environments for Coast (shoreline
and palms), Canyon (stratified relief), Forest (layered pines), Glacier (snowy
ridge terrain), Harbor (containers and cranes) and City (ordered high-rise
districts). A padded continuous spline corridor keeps all raised terrain away
from the playable surface; custom tracks remain flat. The road's visual
ribbon has transverse wear colors and fine bump detail. Sport and muscle body
meshes are refined without changing their original dimensions, and have
painted roof panels, rear grilles, diffuser fins and soft brake glow.
The closer default chase composition and live desktop menu reveal more of the
actual car. On-screen gauges still report the real game speed.

The browser PR workflow captures actual menu, race and live-drift JPEG frames
in the short-lived `frf-visual-review` artifact; review those frames and
measure mobile FPS before declaring commercial-game visual parity. These are
gameplay frames, not concept images. The optional capture is limited to PR
smokes on the existing GitHub runner, with one-day retention; no paid service
or billing change is required. Original geometry/textures work offline.

### Original Blender GLB models

The game now ships nine original, beveled Blender models: sport and muscle
cars, sedan and hatchback rivals, a fictional pursuit police car, two Art Deco
hotel variants, a palm and a streetlight. They use metallic/roughness PBR
materials, glass, rubber and emissive light slots. Each vehicle has four
separate wheel pivots; local +X is the axle and +Z is forward, with Y up
and the base sitting on the road at Y=0. Police lights animate in pursuit.
Repeated buildings, palms and lamps are instanced. Existing car selection,
custom paint, steering, race physics and road placement remain independent
of the meshes. Models are served locally and cached for offline play.

Regenerate the committed binary assets with free Blender 4.3.2:

```sh
blender --background --factory-startup --python tools/blender/build_models.py -- --out client/models
node --test test/model-assets.mjs
```

No downloaded models, paid plugins, external services or new runtime
dependencies are needed. The source is `tools/blender/build_models.py`.
The GLB loader intentionally supports the generated untextured PBR subset;
adding texture/normal-map support is a separate phase. Optional painted
livery mesh nodes are selected by the game; a generic GLB viewer may show
them together. The existing procedural geometry remains an emergency
fallback if assets fail to load; the browser smoke requires all nine GLBs.
Mobile FPS, actual gameplay frames and lighting quality must still be
reviewed before claiming commercial-game visual parity.

### Physically based material calibration

Every solid racing surface uses a lit PBR material. Blender exports its paint
with a clearcoat layer (base roughness 0.18, coat roughness 0.075), bare alloy
and streetlight metal with metalness 1, dark smooth non-metallic glass,
rough non-metallic tire rubber, and matte masonry. The renderer preserves
the GLB values and uses calibrated `SURFACE_PROFILES` for track furniture,
terrain, water and fallback vehicles. Each surface family has its own
roughness; repeated objects of the same substance share their material.
The painted portions of metal structures remain dielectric rather than
pretending to be exposed metal. Rain changes asphalt roughness, not its
metalness. Additive beams, particle effects, UI labels and ghost/feedback
effects remain rendering effects rather than physical surfaces.

Run `node --test test/model-assets.mjs test/race-visuals.mjs` to verify the
exported PBR values, coat extension, distinct surface families, and material
isolation after recoloring. Normal maps and more detailed environment lighting
are separate upgrades.

### Dense streamed street and performance comparison

Coast and city have deterministic curbside palms, lamps, parked sedans and
hatchbacks, and compact Art Deco hotel fronts with individually modeled
window panes. Harbor has palms, lamps and parked cars; natural glacier,
canyon and forest biomes retain their existing vegetation. Objects are
placed outside the race barrier and do not change gameplay collision.
Palm scale, rotation and lean vary independently. A six-batch street on
coast/city uses the original Blender meshes merged into one indexed
geometry per model kind with small PBR palette maps (including mapped
clearcoat). Hotel walls and window panes each get a separate batch.
A single InstancedMesh draws each batch in the color pass, not each prop;
other existing scenery, cars, shadows and transparency also contribute
to the renderer's full-frame draw count.

Logical placements stay fixed on the closed race circuit. A camera-space
pool removes slots only behind a padded camera plane or past the fog
distance, then overwrites released slots with newly relevant placements.
It supports reversals, laps and orbit views without allocating new
instance buffers. The same scenery is not duplicated on every lap.

In the offline main menu, open Settings and select **Benchmark Street**.
It measures the actual renderer on the current device, switching between
the previous 100-lamp street and the new street at the same fixed camera
pose and quality. Each variant warms up for 850 ms and samples frames for
at least 2.2 seconds. Results show measured FPS and average draw calls
from `renderer.info.render.calls`; the FPS counter also shows live calls.
The browser PR workflow records the actual comparison in
`street-performance.json` alongside gameplay screenshots. Do not
interpret the six street batches as the draw-call count of the entire
scene, or infer FPS from the number of instances. Real FPS depends on
GPU, render resolution, quality, weather and other scene content.

Regression: `node --test test/street-stream.mjs` verifies deterministic
density, clearance, palette PBR, shared buffers and front/rear recycling.

### Procedural normal maps and non-repeating surface detail

Road and sidewalk materials now use original, deterministic height fields
generated in JavaScript, then convert the height gradients into
tangent-space normal textures with wrapped central differences. Asphalt
uses a 512×512 map with aggregate, warped sparse cracks and resurfacing
patches; concrete sidewalk and masonry use 256×256 maps with shallower
pitting and stucco texture. The warm circuits also have paved sidewalk
ribbons outside the existing barrier, with no physics changes.

Every generated color/normal map uses mipmaps, trilinear sampling and the
actual device limit from `renderer.capabilities.getMaxAnisotropy()`
(defaulting to 1 if unsupported). Normal data is linear, not sRGB.
The procedural shader projects world-space coordinates (including the
instance transform), blends two rotated, differently scaled texture
samples using smooth hashed noise, and adds nonperiodic macro color
variation. This reduces visible repeating motifs and keeps the lap seam
continuous; it is not a mathematical guarantee of invisible repetition
under every possible camera/lighting condition.

Both existing GLB architecture and streamed hotel wall batches receive
masonry normals. The merged hotel palette stays intact, with a per-vertex
mask making stone rougher than trim and leaving the emissive fixtures
unchanged. Glass/window batches are not normal-mapped. The same six
street instance batches remain; no extra wall draw calls, downloaded
textures or new dependencies. Maps are created locally from deterministic
height fields and owned by each track material for safe disposal.

Run `node --test test/procedural-surfaces.mjs` for deterministic fields,
wrapped gradient encoding, color space, anisotropy, shader hooks and
wall/window/instancing coverage. The browser smoke also asserts the
live material configuration and checks renderer errors. Actual visual
quality and performance still require review on target GPU hardware.

### Local CC0 HDRI skies and calibrated ACES lighting

The renderer now selects a local 2K Radiance HDR panorama by the current
weather and track mood: clear skies, cloud cover, golden hour, starry night,
and a studio environment for future indoor tracks. Download the free CC0
files from Poly Haven using the exact asset links/filenames in
[`client/hdri/README.md`](client/hdri/README.md). Copy them directly into
`client/hdri/` and reload. Files are deliberately not downloaded by the
game and are not included in this change; the procedural sky remains a
working fallback for missing, invalid or unsupported HDR images.

The bounded RGBE decoder handles modern Radiance scanline RLE and flat
RGBE, converts to linear half-float, calibrates the 85th-percentile
sky luminance for the selected mood, and limits isolated extreme pixels
without clipping normal sky values to SDR. The original equirectangular
HDR is the outdoor background; a GPU-generated PMREM is assigned to
the scene environment for diffuse lighting and roughness-aware reflections.
Existing shadow-casting directional light and hemisphere fill are reduced
when HDR lighting is available to avoid double-lighting, and clear/dusk/night
directional lights follow the bright region of the panorama. Fog blends
toward the captured horizon. ACES filmic tone mapping stays enabled with
weather/track exposure presets (1.00–1.15). Real photographic exposure and
shadow balance still require review once the files are installed.

Every current race track is outdoors. A future track containing
`indoor: true` selects the studio environment for lighting and reflections
only with a neutral opaque background (no outdoor sky). Asynchronous
weather changes cancel stale HDR requests; only the active HDR and its
PMREM are retained. Optional HDRIs are cached after use but never block
offline installation. Existing racing physics and wet-road material
behavior are unchanged. No external runtime CDN or paid dependencies.

Run `node --test test/hdri-environment.mjs test/offline-shell.mjs` to check
RGBE decoding, exposure calibration, weather and indoor policy, resource
cleanup and optional offline caching.

### Player-focused soft shadows

Outdoor directional shadows follow the sky: the procedural sun/moon is low on
the horizon, and an installed directional HDR panorama supplies its measured
bright-source direction when above the horizon. Cloudy skies use a broad,
diffuse direction instead. The shadow camera follows the player (spectated car
when available), with a small look-ahead and light-space texel snapping to
reduce crawling and shimmer. The bounded directional blocker search widens
the shadow filter with blocker/receiver separation, and fades at the map edge.

| Quality | Directional atlas | Streamed shadow casters | Indoor lamp budget |
| --- | ---: | --- | ---: |
| High | 2048 | Palms, lamps, car bodies, hotel shells | 2 |
| Balanced | 1024 | Palms, lamps, hotel shells | 1 |
| Low | 512 | Existing core casters | 1 |

Hardware texture limits further cap the atlas. Tuned depth/normal biases limit
self-shadow acne. A single transparent instanced ground-contact layer adds
soft grounding under nearby vehicles, palms, lamps and hotels; airborne cars
fade out their contact decal. It is not screen-space ambient occlusion.
Indoor support selects existing influential non-vehicle spot/point lamps
rather than adding a sun indoors; there are no authored indoor tracks yet.
No new downloads, dependencies, paid services or external assets are required
for this shadow feature. Visual quality and frame-rate should be verified on
real desktop/mobile GPUs after the earlier local HDR files are installed.

### Selective cinematic bloom and light spill

Choose **Clear**, **Dusk**, **Rain** or **Night** from the existing Weather
selector. Lamps, hotel windows and active headlights ramp up with darkness;
tail/brake lights, police roof lamps, energy pickups and nitro particles
have emissive output. Police lights use a slow six-second sinusoidal cycle
(or steady light in reduced-motion mode), not abrupt flashes.

The WebGL2 renderer renders a full-resolution linear HDR beauty image and a
separate lower-resolution emission mask with opaque scene occlusion. A
1.25 linear peak-channel threshold, soft knee, separable blur and capped
additive composite feed ACES once; non-emitting sky, paint and roads never
enter the halo pass. Smoke is excluded from the nitro emission pass. The
mask is half, 38% or quarter resolution by graphics quality. Devices without
renderable half-float targets retain the ordinary renderer and emissive
materials. Photo mode uses the same composite; draw-call counters count all
passes. A fixed three-light pool (two balanced, one low) softly transitions
between nearby streetlamp fixtures; the player headlight also illuminates the
road. Weather selection changes the environment image immediately, while
emissive and direct-light brightness ease toward their targets. No new assets,
dependencies, advertising or purchases.


### Screen space reflections and rain puddles

The quality settings can enable screen space reflections. A linear half-float
color/depth frame is ray marched for hits that exist in the current image,
then composited using viewing angle and surface roughness. Increasing roughness
widens a small cross blur and lowers Fresnel weight. The frame contains rain
wetness on the road (procedural puddle patches are shaded with a puddle mask)
and sea water on coast and harbor routes. Low, balanced and high quality use
14, 20 and 28 depth steps at 32%, 48% and 65% render scale. The game uses
screen space reflection only: objects outside the view and off-screen geometry
cannot appear in the reflection. WebGL1 uses the ordinary PBR fallback.


### Visible volumetric beams

A depth-aware fullscreen fog pass adds soft, world-fog-colored beams along the
player headlight at dusk/night and a slow lighthouse sweep over coast/harbor.
Scene depth samples attenuate the beam behind foreground geometry. A small
quality-scaled dust point pool drifts along active beam paths. The beam toggle
is in Settings; four, six or eight ray steps and eight, sixteen or twenty-eight
dust motes per beam are used at low, balanced and high settings. The existing
headlight spotlight provides actual illumination on the road; volumetrics add
the visible in-air scattering and a soft bright hit contribution.
