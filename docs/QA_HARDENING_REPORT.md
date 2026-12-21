# Green Defense — QA Hardening & Production Verification Report

- **Branch**: `qa/production-hardening` (branched from `feat/production-overhaul` @ `492af46`; `main` untouched @ `c504890`)
- **Platform Scope**: Web (Vite + React + TypeScript + Tailwind CSS v4) & offline single-file HTML (`standalone.html`)
- **Date**: 2026-12-20

---

## 1. Executive Summary

| Check | Result | Notes |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | **PASS** | 0 errors |
| Production Build (`vite build`) | **PASS** | `dist/assets/index-DScrqa8N.js` 699.21 kB (gzip 203.31 kB), CSS 51.75 kB (gzip 9.34 kB) |
| Headless QA Suite (`npx tsx scripts/qa_suite.ts`) | **36/36 PASS** | Red baseline prior to fixes was **18/33 PASS, 15 FAIL** |
| Legacy Balance Matrix (`node scripts/simulate_balance.mjs`) | **PASS** | All 10 math invariants & 6-world 10×13 matrix passed |
| Standalone Offline HTML (`npm run build:standalone`) | **PASS** | `5,482,191` bytes (5.23 MB), 29 embedded assets, SHA-256 `db470cab459ca37623e4569b4b629480cdfbbd4db4d123a2b2843203e3540b3b` |
| Playwright Chromium E2E & Visual QA | **PASS** | 0 `console.error`, 0 `pageerror`, 0 failed requests, 0 broken images, 6/6 worlds loaded |

---

## 2. System Verification Matrix (20 Systems)

| # | System | Test IDs / Verification | Status |
| --- | --- | --- | --- |
| 1 | Difficulty Tiers (Sprout/Warden/Ascended) | `DIFF-01`, `BAL-01` | PASS |
| 2 | Deterministic PRNG (Mulberry32) | `PRNG-01`, `PRNG-02`, `ENG-03` | PASS |
| 3 | Courtyard Solar Biome | `BIOME-01`, `BIOME-02`, `qa_02_courtyard.png` | PASS |
| 4 | Glasswater Conservatory Biome | `BIOME-01`, Playwright Stage 1 load | PASS |
| 5 | Emberroot Thermal Fissures | `BIOME-03`, `BIOME-08`, `qa_03_emberroot.png` | PASS |
| 6 | Moonveil Mist Range Penalty | `BIOME-07`, `qa_04_moonveil.png` | PASS |
| 7 | Sunken Temple Flood Cycle | `BIOME-04`, `qa_05_sunken.png` | PASS |
| 8 | Ashen Bloomlands Root Nodes & Ash | `BIOME-05`, `BIOME-06`, `qa_06_ashen_upgrade.png` | PASS |
| 9 | Adaptive Enemy Director | `DIR-01`, `DIR-02`, `DIR-03` | PASS |
| 10 | Tactical AI (Hushcap, Sporehex, Galewisp, Blightrunner) | `AI-01`, `AI-02`, `AI-03`, `AI-04` | PASS |
| 11 | Plant Synergies (7 total + hard caps) | `SYN-01`, `SYN-02`, `SYN-03` | PASS |
| 12 | Upgrade Branches (10 defenders × A/B + Lv.3) | `UPG-01`, `UPG-02`, `UPG-03`, `UPG-04` | PASS |
| 13 | Boss Framework (3 bosses × 3 phases) | `BOSS-01`, `BOSS-02`, `BOSS-03` | PASS |
| 14 | Guardian Sweep Relic & Kamikaze Rewards | `BOSS-02`, `ENG-02` | PASS |
| 15 | Save Migration v1→v2 & Fault Injection | `SAVE-01`, Playwright reload check | PASS |
| 16 | Stage Objectives & Sigil Awards | `OBJ-01`, `src/App.tsx` dedup fix | PASS |
| 17 | Run Analytics & Post-Run Diagnostics | `ANA-01` | PASS |
| 18 | Engine Simulation Loop & Breach Guard | `ENG-01`, `ENG-04` | PASS |
| 19 | Web Audio SFX Cap & Music Stability | `src/game/audio.ts` voice cap (28), `onended` cleanup | HARDENED (code-audited; headless audio muted) |
| 20 | Responsive HUD, Codex, Pause & Visual Polish | Playwright checks + 6 screenshots inspected | PASS |

---

## 3. Bug Register & Root-Cause Fixes

| Bug ID | Severity | File(s) | Root Cause & Fix | Regression Test |
| --- | --- | --- | --- | --- |
| BUG-01 | Critical | `src/game/engine.ts` | Boss burst damage used `else if`, skipping P2 escort summons/armor; relic sweeps and Cinderimp kamikaze kills skipped Dewlight rewards & death SFX. Switched to sequential phase transitions, wired `armorValue`/`attackIntervalMult`/`biomeHazardLaneShift`/`escortIds`, and routed relic/kamikaze kills through reward paths. | `BOSS-01`, `BOSS-02`, `BOSS-03`, `ENG-02` |
| BUG-02 | High | `src/game/engine.ts` | `finalizeRunSummary()` summed only live defenders, erasing damage/kills from sold or destroyed plants. Added `historicalPlantStats` map updated on plant/hit/kill (including Barkshield reflect kills). | `ANA-01` |
| BUG-03 | High | `src/game/engine.ts` | Barkshield, Bloomweaver, and Willowward A/B upgrade branches were not wired into simulation math. Wired branch HP/barrier/interval/heal/ward durations and raised petal barrier cap to 95. | `UPG-03` |
| BUG-04 | High | `src/App.tsx` | `setObjectivesCallback` could re-award Sigils on repeated calls. Tracked newly completed objective IDs and granted difficulty clear bonus once per stage+tier key. | Code-audited |
| BUG-05 | Medium | `src/game/engine.ts` | Per-frame `ctx.filter = 'blur(12px)'` backdrop rendering was a major frame-time hotspot. Replaced with cached offscreen canvas `getBlurredBg()` cleared in `destroy()`. | Playwright perf run |
| BUG-06 | High | `src/game/biomeMechanics.ts`, `src/game/engine.ts` | Ashen `activeLanes` emitted duplicate `[4,4]` and HUD countdown froze (`timer` vs `cycleTimer`); Moonveil mist did not trim non-luminous targeting range. Fixed lane pair clamp, synced timers, and applied `-18%` range cap (`780px` vs `1200px`). | `BIOME-05`, `BIOME-06`, `BIOME-07` |
| BUG-07 | Medium | `src/game/engine.ts` | Galewisp jumped randomly into higher-threat lanes when `selectGalewispAvoidanceLane` returned `null`; Barkshield floating label hardcoded `'-24%'`. Kept Galewisp in lane on `null` and computed exact `-22%`/`-32%` label. | `AI-03` |
| BUG-08 | High | `src/game/engine.ts`, `src/App.tsx` | Same-frame rapid double-click on Lv.1 branch button could buy Lv.3; `generateEndlessWave` / auto-lane / stage event lane used `Math.random()`. Added `expectedLevel` guard and replaced with `this.rng()`. | `UPG-04`, `ENG-03` |
| BUG-09 | Medium | `src/game/enemyDirector.ts` | Dead Dewbells (`hp <= 0`) skewed `thornlanceShare`; unaffordable pool pick broke early; returned `bonusBudget` ignored cap. Excluded dead plants, filtered affordable candidates, and returned capped budget. | `DIR-02`, `DIR-03` |
| BUG-10 | Medium | `src/game/upgrades.ts` | Lv.3 Mastery (`1.28`) amplified negative branch tradeoffs (`dmgMult < 1`, `intervalMult > 1`). Clamped mastery scaling so penalties never worsen from Lv.2 to Lv.3. | `UPG-02` |
| BUG-11 | High | `src/game/save.ts` | `Infinity`/`NaN`/negative numbers, arrays, invalid `completedObjectives`, and unknown future versions could leak through `loadSaveData()`. Added `safeNonNegInt`, `sanitizeCompletedObjectives`, and strict schema checks. | `SAVE-01` |
| BUG-12 | Medium | `src/game/objectives.ts` | `clear_under_time` started pre-completed before actual victory. Defaulted to `false` until evaluated post-clear; added optional `maxHearts` param. | `OBJ-01` |
| BUG-13 | Medium | `src/game/audio.ts`, `src/App.tsx` | Unbounded SFX oscillators & music timer churn; `Space` paused game while Codex/Settings modal was open. Added `maxVoices = 28`, `osc.onended` disconnect, clamped attack ramp, and modal guard on `Space`. | Playwright Codex+`Space` check |
| BUG-14 | High | `src/game/engine.ts` | Two enemies crossing breach on 1 heart processed both leaks after `GAME_OVER`. Added `break;` after defeat and `if (this.phase !== 'PLAYING') return;` guard in `update()`; capped `supportBeams <= 32`, `projectiles <= 240`, `dewDrops <= 28`. | `ENG-01`, `ENG-04` |
| BUG-15 | Low (Visual) | `src/App.tsx` | Card cooldown timer text sat inside the shrinking `bottom-0` overlay curtain, overlapping Dewlight cost (`50`/`90`) in Emberroot, Moonveil, Sunken, and Ashen screenshots. Separated fill curtain from centered pill badge. | `qa_06_ashen_upgrade.png` |

---

## 4. Playwright Chromium Verification & Performance Metrics

- **Browser Environment**: `HeadlessChrome/155.0.8059.12` (Linux x86_64)
- **WebGL Renderer**: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` — **software rendering only** (no hardware GPU available in container)
- **Runtime Errors**: `consoleErrors: []`, `pageErrors: []`, `failedRequests: []`
- **Assets**: `6/6` stage card images loaded cleanly (`brokenImgs: 0`)
- **Frame-Time Sampling** (3s active Courtyard combat, software SwiftShader):
  - Frames: `108`
  - Avg FPS: **`35.6 FPS`** (software SwiftShader; not representative of hardware GPU FPS)
  - `p50`: **`33.3 ms`**, `p95`: **`50.0 ms`**, `p99`: **`50.0 ms`**, `max`: **`50.0 ms`**
  - Long Tasks (`buffered: true` from page load): `10` (includes initial 5.23 MB base64 decode & blurred backdrop cache warm-up)
- **JS Heap Across 3 Pause→Restart Cycles**: **`19.55 MB` → `19.55 MB` → `19.55 MB`** (delta: `0.00 MB`)
- **Adversarial UI Flows**:
  - Open Codex (`دانشنامه`) + press `Space`: pause aria-label stayed `"توقف"` (did NOT pause behind modal)
  - Pause modal opens, closes on `Space`, survives 6× rapid `Space` toggles cleanly
  - Speed cycle: `×1` → `×2` → `×1`
  - Reload persistence: `localStorage.green_defense_save_v2.difficulty = "ascended"` persisted cleanly across `page.reload()`
- **Visual Screenshots Captured & Inspected**:
  - `docs/screenshots/qa_01_title.png`
  - `docs/screenshots/qa_02_courtyard.png`
  - `docs/screenshots/qa_03_emberroot.png`
  - `docs/screenshots/qa_04_moonveil.png`
  - `docs/screenshots/qa_05_sunken.png`
  - `docs/screenshots/qa_06_ashen_upgrade.png` (re-captured after BUG-15 fix)

---

## 5. Honest Limitations & Notes

1. **Software Rendering Only**: Container Chromium uses SwiftShader CPU Vulkan; measured `35.6 FPS` reflects software rendering, not real desktop/laptop GPU performance.
2. **Audio Listening**: Voice cap and Web Audio node cleanup were code-audited and build-verified; automated headless Chromium cannot subjectively audition mix balance or clipping.
3. **Full Manual Campaign Playthrough**: All 6 worlds were loaded and exercised in Playwright, and bosses/synergies/objectives were verified in `scripts/qa_suite.ts` against the real TypeScript engine modules, but a full human real-time playthrough of all 6 stages end-to-end was not recorded.
4. **Legacy `scripts/simulate_balance.mjs`**: Uses hardcoded balance tables rather than importing `src/game/data.ts`. Primary source of truth is `scripts/qa_suite.ts`.
5. **Bundle Chunk Size Warning**: Vite reports `dist/assets/index-DScrqa8N.js` exceeds 500 kB (`699.21 kB` raw / `203.31 kB` gzip) because game data, sprites manifest, and bilingual UI strings bundle into one chunk. Acceptable for single-file `standalone.html`.
