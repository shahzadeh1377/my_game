# GREEN DEFENSE — Internal Art Bible (v1.0)

> Living studio reference governing visual consistency across all 6 worlds, 10 botanical defenders, 13 enemies/bosses, UI chrome, animations, and combat VFX.

## 1. Visual Direction & Silhouette Standard
- **Style**: Hand-painted fantasy botanical diorama — rich painterly gradients, subtle ink-darkened rim outlines (`#101a14`–`#1d2430`), soft translucent magical auras, zero flat vector plastic shapes.
- **Silhouette Contrast Rule**:
  - **Defenders (Left → Right facing)** occupy clean botanical greens, sunlit golds, lotus pinks, aqua dew, and bioluminescent emerald/amber accents. Every defender must read cleanly within 0.2s against all 6 stage floors.
  - **Enemies (Right → Left facing)** occupy desaturated bark/ash, obsidian iron, deep violet/magenta crystal, icy spectral cyan, and blazing ember tones so threat polarity is instantaneous.
  - **Bosses (`Rootmaw`, `Vesperion`, `Pyrecolossus`)** carry `scale >= 1.25`, persistent ground phase rings, orbiting secondary VFX, and distinct 3-phase chroma escalation.

## 2. World Palettes & Lighting Direction
Primary key light comes from **upper-left to upper-center-right** depending on each world's painted focal landmark; grounded contact shadows always project softly slightly lower-right `(x + 4, y + 4)` and compress/fade with altitude (`flyHeight`).

| World | Ambient Key | Core Palette | Painted Landmarks Animated |
|---|---|---|---|
| **1. Sunlit Courtyard (`courtyard`)** | Warm dappled sun + violet crystal mist | Emerald `#2c7b4f`, Sun Gold `#ffe299`, Amethyst `#a56cff` | Left & lower-left waterfalls, swaying warm lanterns, crystal canopy shimmer |
| **2. Glasswater Terrace (`glasswater`)** | Cool moonlit cyan glass | Aqua `#62f0ff`, Jade `#1e6e6e`, Pearl `#e8fdff` | Three glass-dome waterfalls, moon halo drift, twin lotus pond ripples |
| **3. Emberroot Vault (`emberroot`)** | Molten volcanic sunset | Amber `#ff9a38`, Magma `#ff4d1a`, Obsidian `#2b1d1c` | Left/right lava cascades, pulsing amber crystal beds, central arch sunset haze |
| **4. Moonveil Grove (`moonveil`)** | Nocturnal bioluminescence | Moon Cyan `#76f2ff`, Indigo `#1d2856`, Toadstool Gold `#ffca62` | 5 cyan mushroom clusters, 2 golden toadstool patches, spiral moon arch wisps |
| **5. Sunken Sanctum (`sunken`)** | Filtered jungle skylight + flooded stone | Teal `#38e8cb`, Ancient Moss `#2a5c4a`, Turquoise `#7efce2` | 3 painted arch waterfalls, central flooded caustic pool, overhead skylight rays |
| **6. Ashen Bloom (`ashen`)** | Rebirth warmth over dark caldera | Rebirth Gold `#ffd166`, Blossom Magenta `#e66bb2`, Ember `#ff6a26` | Far-right volcano plume, distant lava rivers, top & bottom rebirth flower ridges |

## 3. Texture & Sprite QA Standard
- **Format**: Transparent-background RGBA PNGs, crisp painterly edges, zero baked checkerboard/white pockets.
- **Scale & Baseline**: Logical canvas `1280 × 720`. Perspective lane scaling interpolates smoothly across 5 lanes (`lane 0` back → `lane 4` front) with Y-sorting (`flying` units offset cleanly above ground silhouettes).
- **Soft Auras**: Translucent elemental glow halos (e.g., `dewbell`, `voltfern`, `vesperion`, `galewisp`, `willowward`) are intentional and blended directly over dark backgrounds—never stripped with hard alpha thresholds.
- **Hit Feedback Rule**: **Never use `source-atop` fillRect overlays** on sprites (which leak bounding boxes on transparent layers). Always use additive radial glow (`drawHitFlashGlow`) with subtle recoil shake.

## 4. Animation Timing & State Machine Standard
Every unit follows a structured life-cycle (`src/game/animation.ts`):
- **Defenders**: `idle` (seeded organic sway), `alert` (threat within lane range — leans forward with subtle ready glow), `anticipation` (wind-up compression `0–28%`), `attack` (strike extension `28–55%`), `recovery` (weighty recoil settle `55–100%`), `special` (cast/support flourish), `hit`, `critical` (HP < 35% droop + warning ember pulse), `death` (gentle wilt fade).
- **Enemies**: `enter` (smooth stride/fade-in from archway over `0.45s`), `walk` (per-archetype gait: bipedal stride, quadruped scuttle, jellyfish bell propulsion, insect wing-flap, ribbon hover), `stop` (engaging blocker / rooted), `alert` (target lock), `telegraph` (cast/roar warning ring), `attack` (lunge/slam), `hit`, `death` (disintegration particles matching enemy material).
- **Curves**: Prefer asymmetric ease-out/anticipation envelopes over symmetric `Math.sin` loops so attacks communicate weight and follow-through.

## 5. Combat VFX Grammar (`src/game/combatVfx.ts`)
Each attack family owns a unique visual signature from muzzle to impact:
- **`thorn`**: Emerald leaf-lance + tapered speed streaks → crisp gold armor-pierce sparks.
- **`ember`**: Volumetric molten orb + ember/smoke wake → fiery burst (or **cyan Steam Burst** shockwave ring on slowed enemies).
- **`spore`**: Bioluminescent aqua seed orb + halo ring → translucent mycelium grounding dome.
- **`bolt`**: Crackling golden-white bio-electric dart → jagged multi-segment cross-lane chain lightning arcs + target zap ring.
- **`solar`**: High-velocity white-gold prism lance scaling visually in thickness, core glow, and halo with `focusStacks` (`1 → 5`).
- **Status Readability**: Ground rings remain strictly semantic — Gold (Barkshield ward), Pink (Bloomweaver buff), Mint (Willowward cleanse), Lime (Snaptrap root), Aqua (Slow), Violet (Silence telegraph), Amber (Sootwarden shield wall).
- **Hit Impact Restraint**: Keep hitstop brief, screen shake scaled & toggleable (`screenShake` / `reducedMotion`), and floating numbers crisp with dark ink stroke so dense waves stay readable.
