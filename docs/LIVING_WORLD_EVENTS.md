# Green Defense — Living World Experience Architecture & Verification

- **Branch**: `feat/living-world-events` (branched from `qa/production-hardening` @ `d56db68`; `feat/production-overhaul` @ `492af46` and `main` @ `c504890` untouched)
- **Date**: 2026-12-21
- **Scope**: Web (Vite + React + TypeScript + Tailwind CSS v4) & offline single-file HTML (`standalone.html`)

---

## 1. Architecture Overview

- **`src/game/worldEvents.ts`** — Data-driven `WORLD_EVENT_REGISTRY` (16 events), `DynamicWorldEventDirector` (PRNG-deterministic scheduling, biome filtering, priority rules, intentional skip rate, pause/speed syncing, strictly idempotent `claimedIds` reward ledger), `CinematicArrival` tracker, `RewardStreamDrop` Bezier stream physics, and `CombatMomentBanner` detector.
- **`src/game/worldEventRenderer.ts`** — Pure Canvas 2D renderer with zero external image bloat (0 KB extra bitmap weight), matching Green Defense's painted art bible and ground shadows. Renders articulated Eagle Courier + swinging crate + leaf-parachute + hinged opening lid, Treasure Snail, Forest Spirit, Magical & Golden Butterflies, Firefly Swarm, Bloom Burst flower, Save the Little Sprout, Mysterious Runed Gift, Magical Wind ribbons, 6 original creative events, Cinematic Arrivals, and curved golden reward droplets.
- **`src/game/engine.ts`** — Hooks pointer hover/click priority interception *before* the planting grid (so interactive props can never accidentally plant defenders), wires cinematic enemy arrival effects (`heavy`, `flying`, `armored`, `magical`, `boss`), connects `magical_wind` into ambient mote drift, wires `phoenixHasteTimer` (+12% attack rate), updates Run Summary analytics (`worldEventsTriggered`, `worldEventsClaimed`, `livingWorldDewBonus`, `combatMomentsCount`), and triggers Combat Moments from real gameplay signals.
- **`src/game/audio.ts`** — Adds procedural Web Audio SFX respecting `maxVoices = 28`: `playWingFlap`, `playEagleCall`, `playCrateOpen`, `playMagicChime`, `playWindGust`, `playOwlHoot`, `playHeavyFootstep`, `playCombatMoment`.
- **`src/game/save.ts` & `src/game/types.ts`** — Persists and strictly sanitizes `gardenCollection` (rescued sprouts & discovered rare emblems) inside `SaveDataV2`, and exposes `combatMoment` & `livingWorld` in `GameSnapshot`.

---

## 2. Event Registry (16 Events — Status Matrix)

| Event ID | Type | Allowed Biomes | Reward | Max/Run | Unit Test | Chromium Verified |
| --- | --- | --- | --- | --- | --- | --- |
| `eagle_courier` | Interactive | All 6 | **+100 Dewlight** | 1 (rare) | `LW-01..08` | `lw_01/02/03` (`350→450`) |
| `magical_butterflies` | Ambient | 5 worlds | — | 4 | `LW-01, LW-09` | `lw_04_wildlife_garden.png` |
| `golden_butterfly` | Interactive | 4 worlds | +30 Dewlight | 2 | `LW-01` | `lw_04_wildlife_garden.png` |
| `forest_spirit` | Interactive | moonveil, courtyard, sunken | +25 Dewlight | 2 | `LW-01` | `lw_04_wildlife_garden.png` |
| `treasure_snail` | Interactive | 4 worlds | +45 Dewlight | 1 | `LW-01, LW-13` | `lw_04_wildlife_garden.png` |
| `firefly_swarm` | Ambient | 4 worlds (Moonveil bias) | — | 4 | `LW-01` | `lw_05_moonveil_originals.png` |
| `bloom_burst` | Interactive | All 6 | +35 Dewlight | 2 | `LW-01, LW-13` | `lw_04_wildlife_garden.png` |
| `save_little_sprout` | Interactive | 4 worlds | +30 Dewlight + Collection | 1 | `LW-01, LW-14` | `lw_04_wildlife_garden.png` |
| `mysterious_gift` | Interactive | All 6 | +50 Dewlight + Relic | 1 | `LW-01` | `lw_04_wildlife_garden.png` |
| `magical_wind` | Ambient | All 6 | — (mote & wind force) | 4 | `LW-11, LW-13` | `lw_04_wildlife_garden.png` |
| `sun_mote_chorus` *(Original)* | Interactive | courtyard, ashen | +25 Dewlight | 1 | `LW-10` | `lw_08_ashen_phoenix.png` |
| `cloudfin_spirit` *(Original)* | Interactive | glasswater, sunken | +30 Dewlight | 2 | `LW-02, LW-10` | `lw_07_glasswater_cloudfin_prism.png` |
| `moss_lantern_fox` *(Original)* | Interactive | moonveil, courtyard | +35 Dewlight | 1 | `LW-10` | `lw_05_moonveil_originals.png` |
| `cinder_phoenix` *(Original)* | Gameplay | emberroot, ashen | +12% haste (4.5s) | 1 | `LW-02, LW-10` | `lw_08_ashen_phoenix.png` |
| `mist_prism` *(Original)* | Interactive | glasswater, courtyard, sunken | +40 Dewlight | 1 | `LW-10` | `lw_07_glasswater_cloudfin_prism.png` |
| `watcher_owl` *(Original)* | Ambient | moonveil, sunken, courtyard | — (tracks cursor) | 2 | `LW-09, LW-10` | `lw_05_moonveil_originals.png` |

---

## 3. Verified Metrics & Bug Caught During Implementation

- **Bug Caught by `LW-04` & Fixed Immediately**: In `updateEagleCourier()`, transitioning `eagleState` from `'approaching'` to `'dropping'` within `85px` of `dropX` caused the drop condition (guarded only by `'approaching'`) to be skipped. Fixed by allowing both `'approaching'` and `'dropping'` states to release the crate once.
- **Visual Defects Caught by Screenshot Inspection & Fixed**:
  1. RTL bidi reversal under `<html dir="rtl">` caused `+100` / `+100 DEWLIGHT` on canvas to display as `100+` / `DEWLIGHT 100+`. Fixed with `ctx.direction = 'ltr'` in `drawHoverBeacon()` and `renderFloatingTexts()`.
  2. Sculpted layered Cinder-Phoenix wings, crest, and twin ember tail plumes (`lw_08_ashen_phoenix.png`).
  3. Added mossy branch perch, pale chest plumage, and moonlit rim contour to Watcher Owl (`lw_05_moonveil_originals.png`).
- **QA Suite (`npx tsx scripts/qa_suite.ts`)**: **`50/50 PASSED, 0 FAILED`** (original 36 tests + 14 new `LW-01..LW-14` tests)
- **TypeScript (`tsc --noEmit`) & Production Build (`vite build`)**: **PASS** (0 errors)
- **Legacy Balance Matrix (`node scripts/simulate_balance.mjs`)**: **PASS**
- **Standalone Offline HTML**: **`5,533,369` bytes (5.28 MB)**, 29 embedded assets, SHA-256: `ce81ebc3d22f22f13415f1e1a683d25c71fa9b5f90c7fdfc56c3cc8b11461015`
- **Playwright Chromium E2E** *(Software rendering — `SwiftShader Device (Subzero)`)*:
  - `consoleErrors`: `0`, `pageErrors`: `0`, `failedRequests`: `0`
  - **Eagle Courier E2E**: `landed: true`, **`DEWLIGHT350` → `DEWLIGHT450` (`+100` exact)**, `claimedCount: 1`
  - **Frame-Time Sampling** (8 simultaneous Living World events active): `103` frames over 3s, **`33.9 FPS`** (`p50: 33.3 ms`, `p95: 50.0 ms`, `p99/max: 50.1 ms`, `longTasks: 5`)
  - **JS Heap across 3 Pause→Restart cycles with active Eagle + Firefly Swarm**: **`29.75 MB` → `29.75 MB` → `29.75 MB`** (`0.00 MB` delta)

---

## 4. Honest Limitations

1. **Software Rendering Only**: Container Chromium runs SwiftShader CPU Vulkan; measured `33.9 FPS` under 8 simultaneous Living World events is software rendering, not hardware GPU FPS.
2. **Audio Listening**: All new Living World SFX methods are voice-capped, triggered at exact lifecycle hooks, and verified error-free in code/Chromium, but subjective human listening was not performed in the headless Linux container.
3. **Static Screenshots vs Video**: 8 keyframe screenshots (`docs/screenshots/lw_01..lw_08.png`) were captured and visually inspected after fixes; continuous video recording was not generated.
4. **Full Balance Impact**: The Eagle Courier `+100 Dewlight` reward is strictly capped at `maxPerRun: 1` with ~52% eligibility gate and calm-only spawning so early/late economy stays exciting without breaking campaign balance; full multi-hundred human playthrough statistics were not collected.
