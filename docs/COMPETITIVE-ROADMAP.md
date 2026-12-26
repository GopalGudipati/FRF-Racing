# FRF Race — competitive racing roadmap

## Goal
Build a polished original arcade racer that players prefer to commercial alternatives such as Asphalt 9 for responsiveness, fairness, freedom, offline access, accessibility and replayability. Graphics and scale parity are development targets, not present claims. Keep the browser/Three.js client and authoritative Node server until profiling demonstrates a concrete reason to change. The equal-performance-car rule remains in force. See [Free Forever](FREE-FOREVER.md).

## Baseline audit (main: 354411e1064a3e7e8ea40205dd323fd2cf21ddd9)

| Area | Source evidence / current state | Gap or validation required |
|---|---|---|
| Racing | game.js, client/trackdefs.js: six circuits, eight modes, five bots, pickups, ramps, cameras, ghost replay | Build race-feel benchmarks, improve AI and feedback; no graphics/handling parity claim |
| Progression | game.js, server/store.js: eight-round career, cup, XP, garage unlocks | Offline progression still incomplete; add clear unlock path and save migrations |
| Visual | Procedural 3D models and environments, adaptive pixel ratio, weather | Original visual identity, better vehicle silhouettes, material/light LOD, measured performance |
| Input | Keyboard, touch, gamepad, rebinding, camera options | Real device latency/accessibility/thermal testing; tilt optional after profiling |
| Multiplayer | Node + WebSocket authority; memory/Redis routes, result verification, rooms, parties | Public race host not confirmed; local-host and LAN reliability, disconnect/fairness drills |
| Offline | Service worker, local history, ghost, career | First-run offline engine still CDN-dependent; explicit practice, cache reliability and portable packaged assets |
| Security | Auth, server validation, rate limits, simulated authority | Static server had overly broad file access; use allowlist, review deployed static root separately |
| Platforms | PWA, Capacitor Android/iOS, Electron and Unity/.NET skeletons | Android APK and native device verification; no paid store enrollment |
| CI | API, parity, load/soak, store/scale, manual/weekly browser | Main CI success at run 51900217687; prior browser run 50818905979 failed registering UI identity on older commit; rerun on current revision |
| Cost/licensing | No ads or payments observed in inspected core gameplay, dependencies have license metadata | Record costs, license texts and asset provenance; optional hosted routes must remain off unless verified zero-spend |

## Ordered implementation phases

All phases use separate focused PRs, with review and tests before merge. Mark a phase complete only after every applicable acceptance gate is demonstrated. Preserve the existing working modes and save data. Never start paid infrastructure.

| Priority / phase | Work | Acceptance gate |
|---|---|---|
| P0.1 Security and offline reliability | Public file allowlist, scoped/versioned offline shell, explicit failure status; review deployment output and secrets | API/static tests pass, malformed URLs do not crash, offline cache update survives failed install, no private paths exposed |
| P0.2 Account-free racing | Direct solo race, adjustable practice AI, true solo time trial, local restart/history | Fresh-profile solo start without auth/matchmaking, five bots (zero for TT), pace ordered, restart remains local; browser smoke passes |
| P0.3 Local engine distribution | Pin the existing engine, bundle verified licensed engine and notices in web/native distributions; remove runtime CDN dependency | Fresh offline packaged app opens, previously installed PWA opens with network disabled; clean build and asset audit |
| P0.4 Release trust | Run all tests, browser smoke required for client PRs, zero-cost guard and asset inventory; add reproducible local verification | No skips claimed as passes; browser errors zero; no paid components/services; no secrets in output |
| P1.1 Driving and camera | Profile fixed-step handling, suspension feel, momentum/drift, feedback, reset, camera shake and haptics | 20 reproducible lap runs per control profile; no nondeterministic physics regressions; player/server handling parity tested |
| P1.2 Rival AI | Curve-aware pacing, overtaking/lane choices, reduced rubberbanding, recovery and distinct personalities | 100 seeded bot races per track, 95% finish within cutoff, no persistent gridlock, increasing difficulty validated |
| P1.3 Visual and audio polish | Original fictional car silhouettes, materials, road markings, lighting, scenery LOD, effects, dynamic weather SFX and original/cleared audio | Before/after captures and frame timings; no unauthorized assets; effects presets remain accessible |
| P1.4 Content | Add original circuits and variants only after three flagship tracks reach quality targets; tutorial and practice challenges | Each new route validated in both sims, checkpoints and custom editor; all content free |
| P1.5 Progression | Offline XP, cosmetics, career goals, save migration/export/import, clear unlock requirements, no artificial grind | Full career without account/network, no payments; deterministic save/load and recoverable older saves |
| P2.1 Competitive quality | Separate equal-performance skill ranking from XP; fair private/LAN races, optional verified-host play, replay/ghost tools | Two real clients complete 20 races, host/network interruptions recover or end honestly; authoritative results and abuse controls |
| P2.2 Device performance | Measure assets/draw calls, resolution scaling, memory, battery/thermal stability, low-end controls | Meet device targets below with repeatable benchmark captures, then optimize only bottlenecks |
| P2.3 Accessibility | Remapping, touch layout, contrast, color-independent HUD, reduced motion, readable menus, independent audio controls | Keyboard-only navigation and touch tests; accessibility settings persist |
| P3.1 Release | Free direct distribution, reproducible signed APK if existing free tools permit, PWA version/rollback, install guide, community QA | Documented build, hash, license inventory, security check, zero-cost sign-off and rollback drill |
| P3.2 Long-term | Original track sharing, richer replay/photo modes, local asynchronous tournaments; optional public services only if sustainably free | No compulsory hosting; explicit moderation/privacy, scalability and cost-gate evidence |

## Measurable competitive gates

Collect a baseline on the current game before promising improvement. Targets are proposed, not measured facts.

| Metric | Target and test |
|---|---|
| Time to first race | From an already-loaded menu, solo countdown starts within 1 second; no account or matchmaking wait |
| Rendering | 30 FPS median on an agreed low-end Android; 60 FPS on agreed mid/high devices and desktop; report p95 frame time, device/quality and thermal state |
| Frame consistency | 10-minute repeated race, p95 frame time <= 33.3 ms at 30 FPS tier or <= 16.7 ms at 60 FPS tier; record worst hitches |
| Input | Measure input-to-visible response under real touch/keyboard/controller; target p95 <= 100 ms at low tier, <= 67 ms at high tier |
| Online | 30 Hz server target maintained across eight local test rooms; report tick p95, RTT and dropped snapshots; real-device LAN validation required |
| Stability | 100 automated races, zero critical crashes; 30-minute soak with bounded heap and logged regressions |
| Content | Six existing circuits and eight modes remain playable; no content purchase or mandatory account for offline modes |
| Player preference | Blind, consented playtest of FRF's own original build; compare handling, readability, onboarding and fun on matched devices, publish sample size and limitations |
| Cost | Zero purchases/fees charged to player or project, no paid runtime service enabled, verified license/provenance and free quota policy |

## Release evidence required
- Existing API, track parity, Vercel, load, soak and PostgreSQL/Redis suites; run memory and shared-storage configurations with their required services.
- Fresh Chromium/Edge browser smoke, offline reload, mobile portrait/landscape, controller, time trial, ghost, career, multiplayer and account recovery **excluding email-related work**.
- Real Android/APK and device benchmark results. No claim of commercial-quality graphics, global multiplayer, app-store publication or superiority without evidence.
- Changelog, PR review, known limitations, rollback instructions and a cost/license review.
