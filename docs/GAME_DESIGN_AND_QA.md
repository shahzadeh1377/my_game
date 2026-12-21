# Green Defense — Technical Architecture, Game Design & QA Report

## 1. Master Expansion Overview (Web + Offline Standalone HTML)
- **6 Playable Botanical Worlds**:
  1. `First Light Courtyard` (`pollen`, 4 waves, Difficulty 1)
  2. `Glasswater Conservatory` (`mist`, 4 waves, Difficulty 2, Boss: `Rootmaw`)
  3. `Emberroot Causeway` (`ember`, 4 waves, Difficulty 3, Boss: `Rootmaw`)
  4. `The Moonveil Grove` (`lunar`, 5 waves, Difficulty 3, Boss: `Vesperion`)
  5. `The Sunken Verdant Temple` (`aqua`, 5 waves, Difficulty 4, Boss: `Rootmaw` + new vanguard mix)
  6. `The Ashen Bloomlands` (`ash`, 5 waves, Difficulty 5, Final Boss: `Pyrecolossus`)
- **10 Botanical Guardians** (all preserved + 4 new):
  - Original 6: `Dewbell`, `Thornlance`, `Embercup`, `Barkshield`, `Mosskeeper`, `Bloomweaver`
  - New 4: `Snaptrap` (root-snare trap), `Voltfern` (3-target cross-lane chain lightning), `Sunspire` (ramping armor-piercing solar beam up to `+60%`), `Willowward` (cleanses Silence, `-18%` ward, heal/barrier)
- **13 Enemies & 3 Multi-Phase Bosses**:
  - Original 5: `Greyling`, `Mirewing`, `Shardback`, `Hushcap`, `Rootmaw` (Boss 1)
  - New 8: `Blightrunner` (mid-field dash), `Sporehex` (aoe enemy healer), `Shellmite` (58% armor + shatter burst), `Galewisp` (lane-shifting flyer), `Sootwarden` (100 HP ash wall shield + Formation Guard), `Cinderimp` (volatile kamikaze sprinter), `Vesperion` (Boss 2, 780 HP lunar moth-stag), `Pyrecolossus` (Boss 3, 1050 HP obsidian-blossom titan)

## 2. Core Technical Upgrades
- **Dedicated World Atmosphere & Living FX**: Animated twin waterfalls, water ripples, bioluminescent lunar fog & wisps, rebirth golden blossom veins, drifting foreground bokeh depth layer, and 6 distinct stage events (`sunbeam`, `mist_veil`, `volcanic_tremor`, `lunar_veil`, `tidal_surge`, `phoenix_bloom`).
- **Articulated Animation & Combat VFX**: Custom per-character rigs in `src/game/rig.ts` for all 10 guardians and 13 enemies, additive radial hit-flash glow (`drawHitFlashGlow`, zero `source-atop` rectangles), jagged chain-lightning arcs & spore heal tethers (`ChainArc`), solar focus lances, crackling bolt darts, root-snare rings, and themed 3-phase boss health bar.
- **Procedural Audio Engine**: Pure Web Audio API synthesis with 6 stage-specific musical scales (`pollen`, `mist`, `ember`, `lunar`, `aqua`, `ash`), live boss tension groove, and dedicated SFX for Snaptrap snap, Voltfern chain bolt, Willowward cleanse, and Sporehex heal.
- **Save v2 & Mastery**: Automatic `localStorage` persistence tracks stage stars/best times, Endless Survival wave records, achievements, accessibility settings, Garden Oaths challenges, and mastery counters for all 10 guardians.

## 3. Preserved QA Combat Invariants
- `Dewbell`: cost `50`, VIT `105`, `+25` manual Dewlight every `20s`, never hasted by Bloomweaver.
- `Thornlance` vs `Shardback`: `46 * (1 - 0.48 * 0.32) = 38.9344` exact.
- `Barkshield`: `-24%` neighbor damage, Silence `4.0s → 2.6s`, retaliates `10` (+5/Lv) melee damage.
- `Embercup + Mosskeeper`: Steam Burst `+35%` AoE damage vs slowed targets.
- `Mirewing`: `225 px/s` air / `31 px/s` ground; both `Mirewing` and `Galewisp` forced down by Mosskeeper spores.

## 4. Verification & Offline Build
- TypeScript check: `npm run lint` (`tsc --noEmit`)
- Headless balance & QA invariants: `node scripts/simulate_balance.mjs`
- Standalone offline HTML bundle: `npm run build:standalone` (outputs `standalone.html` and `public/green-defense-standalone.html` with all 29 images embedded as base64 data URIs).
