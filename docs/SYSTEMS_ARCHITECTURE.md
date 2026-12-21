# Green Defense — Advanced Gameplay Systems Architecture

## Verified Baseline & Branch
- Development Branch: `feat/production-overhaul` (branched from untouched `main` at `c504890`).
- Prior Verified Commit: `f6d56bd` (visual polish, feathered waterfalls, biome-tinted shadows, soft mossy rings, full 10-card tray).
- Active Content Inventory: **6 Worlds**, **10 Defenders**, **13 Enemies** (including **3 Multi-Phase Bosses**), **6 Achievements**, **3 Garden Oaths**, **SaveDataV2** (safely extended with backwards compatibility).

## Modular System Map (`src/game/`)
| Module | Responsibility | Connected Hooks |
|---|---|---|
| `biomeMechanics.ts` | Persistent 6-world interactive rules, telegraphed warnings, root nodes, flood cycle & canvas overlays | `engine.ts` `update()`, `updateDefenders()`, `updateEnemies()`, `render()`, `App.tsx` status bar |
| `enemyDirector.ts` | Deterministic seeded Threat Budget scoring & live board analyzer (lane density, pierce/AoE/slow/anti-air deficits, Thornlance spam) | `engine.ts` `scheduleWave()` |
| `tacticalAi.ts` | Priority targeting & evasion helpers (`Hushcap`, `Sporehex`, `Galewisp`, `Blightrunner`) | `engine.ts` `updateHushcapTelegraph()`, `updateEnemies()` |
| `synergies.ts` | 7 capped, non-exploitable botanical combos with metadata & resolution math | `engine.ts` `updateProjectiles()`, `damageDefender()`, `App.tsx` Codex tab & toast |
| `upgrades.ts` | 2-branch specialization at Lv.2 (`A` vs `B`) + Lv.3 mastery scaling for all 10 defenders | `engine.ts` `upgradeSelectedPlant()`, `updateDefenders()`, `updateProjectiles()`, `App.tsx` plant popup |
| `bossFramework.ts` | 3-phase encounter specs (`Rootmaw`, `Vesperion`, `Pyrecolossus`) with intros, behavioral shifts, escorts & counterplay hints | `engine.ts` `spawnEnemy()`, `emitSnapshot()`, `App.tsx` boss HUD bar |
| `objectives.ts` | 2 optional tactical objectives per world tracked live & rewarded with Sigils | `engine.ts` `startStage()`, `update()`, `finalizeRunSummary()`, `save.ts` |
| `difficulty.ts` | `Sprout`, `Warden`, `Apex` tiers + Mulberry32 deterministic PRNG | `engine.ts` `setDifficulty()`, `startStage()`, `spawnEnemy()`, `App.tsx` title selector |
| `analytics.ts` | End-of-run real telemetry & Persian/English strengths/weaknesses diagnostics | `engine.ts` `finalizeRunSummary()`, `App.tsx` Run Summary modal |
| `audio.ts` | Multi-state procedural Dynamic Music (`calm`, `wave`, `intense`, `boss_approach`, `boss_p1/p2/p3`, `critical`) + synergy/warning SFX | `engine.ts` `update()`, `scheduleWave()`, `recordSynergy()` |

## 6-World Biome Mechanics
1. **First Light Courtyard — Solar Energy**: Rotating sunlit lane boosts firing cadence (`+20%`) and Dewbell yield (`+25%`) + faster cycle.
2. **Glasswater Conservatory — Water Flow**: Alternating 2-lane tidal mist slows ground enemies (`-18%` speed) and extends Mosskeeper mycelium beds (`+1.4s`).
3. **Emberroot Causeway — Thermal Hazards**: 2.6s red dashed fissure warning before magma erupts (`52` dmg, `50%` pierce to enemies; `16` dmg to unwarded defenders — Barkshield/Willowward keep allies completely safe!).
4. **The Moonveil Grove — Lunar Mist**: Shifting 2-lane veil surges `Voltfern`/`Sunspire` (`+20%` haste/solar bonus) while trimming standard non-luminous cadence (`-6%`).
5. **The Sunken Verdant Temple — Flood Mechanics**: Smooth rising tide (`idle → warning → active → recede`) slows armored enemies (`-28%` speed) and boosts `Voltfern` chain lightning (`+25%` conductivity).
6. **The Ashen Bloomlands — Ashfall & Root Network**: 3 persistent glowing root nodes across `(1,2)`, `(2,4)`, `(3,2)`. Defending near them grants ownership (`+15%` haste & `2.2 HP/s` regen).

## 7 Botanical Synergies (Capped)
| Synergy | Plants | Trigger | Cap / Effect | Weakness |
|---|---|---|---|---|
| Steam Burst | Mosskeeper + Embercup | Ember hits slowed foe | `1.35×` AoE dmg | Slow-immune targets |
| Conductive Storm | Mosskeeper + Voltfern | Bolt hits slowed/flooded foe | `+1` bounce, `1.22×` dmg | Isolated single targets |
| Rootbreaker Furnace | Snaptrap + Embercup/Sunspire | Fire/solar hits rooted foe | `1.26×` dmg, `+20%` pierce | Flying/root-immune bosses |
| Prism Canopy | Bloomweaver + Sunspire | Adjacent focusing Sunspire | Faster stack ramp (`+60%` cap) | Resets on target switch |
| Aegis Sanctuary | Barkshield + Willowward | Both cover same ally | Unified `-32%` DR floor | Zero direct DPS |
| Thorn Barrage | Thornlance + Snaptrap | Thorn hits rooted foe | `1.18×` dmg, `+12%` pierce | Straight lane only |
| Gale Snare | Mosskeeper + Thornlance/Voltfern | Grounded flyer exposed | `1.18×` dmg for `3.2s` | Only vs aerial scouts |

## 3 Boss Encounters (3 Behavioral Phases)
- **Rootmaw** (`courtyard`): P1 Root Bastion (`25%` armor) → P2 Root Fury (`+20%` speed, spawns 2 Greylings) → P3 Cracked Core (`12%` armor, faster slams).
- **Vesperion** (`moonveil`): P1 Lunar Sentinel (`30%` armor) → P2 Dusk Swarm (calls Sporehex + Galewisp) → P3 Veil Shattered (`10%` armor, exposed to light).
- **Pyrecolossus** (`ashen`): P1 Obsidian Shell (`35%` armor) → P2 Cinder Stampede (calls 2 Cinderimps) → P3 Molten Core Exposed (`14%` armor, rapid slams).

## Save & Backwards Compatibility
- `SaveDataV2` extended with optional `difficulty`, `totalSigils`, and `completedObjectives`. Existing `v1` and `v2` records migrate seamlessly with zero data loss.
