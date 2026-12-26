# FRF Race: free forever

This is a product and release constraint, not a marketing promise.

## Player rights
- Everything ships for zero price: no ads, sponsorship placements, in-app purchases, paid currencies, subscriptions, passes, paid DLC, loot boxes, paid cosmetics, or purchase links.
- Every car body, track, racing mode and customization item is either available immediately or earned through transparent, reasonable gameplay. No fuel timers, payments to skip progression, artificial scarcity or pay-to-win.
- Offline practice, time trials, and eventual offline career progression do not require registration or a server.
- Online is free and optional. Competitive car performance remains equal; cosmetic choices convey no advantage. Declining telemetry or playing offline must not penalize players.
- No email-related development is in scope for this initiative.

## Zero-spend engineering
- Prefer the existing zero-build Three.js client, Node server and JSON/memory local mode; do not purchase a new engine, paid plugin, asset pack, SaaS, database, domain, signing membership, AI service or hosting plan.
- Local development, browser/PWA, direct Android APK releases and self-hosted/LAN races are the defaults. App-store submission, public hosting and commercial deployment stay deferred if they require payment; free downloads may be published only where permitted under confirmed free quotas.
- Free-tier limits are not guarantees. Before any optional public deployment, verify the provider's current account/plan, disable automatic upgrades and billable usage, configure hard spending caps where supported, and document shutdown/fallback at quota. If no hard zero-cost guarantee exists, do not provision it. Never add billing information or accept paid terms for this project without the owner's express change to this policy.
- No new runtime paid dependency or service, and no automatically provisioned infrastructure. CI uses public-repository hosted runners only within free limits. Existing optional hosting templates are not authorization to deploy.
- Runtime libraries must have a compatible license; maintain a third-party notice for releases including direct and transitive dependencies. The current lockfile includes MIT, Apache, BSD, ISC and LGPL-related entries as well as two `SEE LICENSE` entries; review obligations and actual license texts before distribution. Zero price is not proof of licensing permission.

## Asset and content gate
- Build original fictional vehicle designs, original circuits, HUD, icons, text, music and sound, or use assets with explicit permission for this distribution.
- Never extract or recreate recognizable assets, vehicle models, maps, music, branding, animations, textures, logos or UI from another racing game. Competitive benchmarks may inform goals, not copying.
- For each third-party asset, record path, creator, source, exact license/version, acquisition date, attribution and modifications. Unclear provenance blocks the asset from release. Procedural assets should be documented as such.
- Never add a paid or unlicensed asset just to match a visual benchmark.

## Pull-request and release checklist
- [ ] No payment, ads, purchase links, premium entitlements or pay-to-win.
- [ ] No mandatory external service or new paid dependency; local mode still boots.
- [ ] Asset/dependency provenance and required notices reviewed.
- [ ] Test evidence attached; known failures and skipped tests disclosed.
- [ ] No new private data, tracking or unnecessary account requirement.
- [ ] No release tag or deployment unless the free-cost gate is satisfied.
