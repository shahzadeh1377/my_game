# GREEN DEFENSE — Color & Material Guide (v1.0)

> Defines exact color harmony, shadow tints, ground materials, lighting directions, and figure-ground separation rules verified against real rendered screenshots across all 6 worlds.

## 1. Figure-Ground Separation Contract
- **Combat Readability First**: Every defender silhouette sits in crisp, high-chroma botanical greens, sunlit golds, lotus pinks, or bright aqua/cyan; enemies stay grounded in darker bark, obsidian, deep violet/magenta, iron, or high-intensity ember orange.
- **Idle Planting Pads**: Empty soil rings use restrained mossy-stone translucency (`<= 0.30` idle stroke alpha) so they guide placement **without** slicing painted ground textures like white wireframes. Active hover, selected unit, and aura previews boost contrast crisply (`0.85+`).
- **Waterfall & Atmospheric Blending Rule**: Never paint rectangular `fillRect` water veils over organic rock art. Always use tapered translucent streaks + soft radial mist cushions so animated elements melt naturally into painted scenery.

## 2. World-by-World Palette & Shadow Matrix

| World (`ambientType`) | Primary Ground Material | Key Light / Direction | Shadow Tint RGB | Rim / Accent Glow | Complementary Enemy Contrast |
|---|---|---|---|---|---|
| **1. First Light Courtyard** (`pollen`) | Sunlit mossy lawn & flat stepping stones | Warm morning gold, upper-left | `8, 22, 12` (deep moss) | Sun `#ffe299`, Amethyst `#bc88ff` | Dark bark/obsidian + violet crystal spikes pop clearly |
| **2. Glasswater Conservatory** (`mist`) | Cool wet slate & jade mosaic terrace | Moonlit cyan, upper-center-right | `10, 24, 34` (cool slate-teal) | Aqua `#98f5ff`, Pearl `#e8fdff` | Warm amber/orange `Embercup` & fiery enemies contrast cleanly |
| **3. Emberroot Causeway** (`ember`) | Charred basalt & root-cracked soil | Sunset magma glow, central arch | `28, 12, 8` (volcanic umber) | Magma `#ff9a38`, Sunset `#ffd07a` | Cool aqua `Dewbell`/`Mosskeeper`/`Willowward` anchor player eyes |
| **4. The Moonveil Grove** (`lunar`) | Damp forest loam & bioluminescent roots | Pale moon disc, upper-center | `10, 14, 34` (midnight indigo) | Cyan `#76f2ff`, Toadstool Gold `#ffca62` | Warm gold `Sunspire`/`Voltfern` & lotus `Bloomweaver` read instantly |
| **5. The Sunken Verdant Temple** (`aqua`) | Flooded temple flagstones & shallow pools | Overhead jungle skylight shaft | `6, 26, 24` (deep mossy jade) | Teal `#7efce2`, Sun Mist `#d6fff5` | Deep indigo/purple armor & blazing amber bosses pop cleanly |
| **6. The Ashen Bloomlands** (`ash`) | Dark volcanic ash beds & glowing fissures | Rebirth glow + far-right volcano rim | `24, 12, 20` (charcoal-plum) | Rebirth Gold `#ffd166`, Blossom `#f876c3` | Bright emerald defenders & golden solar beams stay unmistakable |

## 3. Material Response Rules
- **Stone & Moss**: Matte low-specularity surfaces tinted toward biome shadows; subtle bevel contact shadows directly beneath planted rings.
- **Water & Caustics**: Semi-transparent layered ribbon streaks + expanding elliptical surface ripples (`0.22–0.32` alpha cap).
- **Armor vs Flesh**: Metallic/crystal armor (`Shardback`, `Shellmite`, `Sootwarden`) yields elongated violet/silver spark flecks and crisp clink audio (`playArmorClink`) on non-piercing hits; piercing crits erupt in warm gold sparks.
- **Soft Auras**: Translucent elemental glow halos around `Dewbell`, `Voltfern`, `Galewisp`, `Vesperion`, and `Willowward` harmonize via additive blending without hard edges.

## 4. UI & HUD Harmony
- Top HUD & defender tray use frosted botanical sage-cream surfaces (`#e8efe3`) framed in soft white hairlines so they echo the daylight greenhouse theme without fighting the painted world below.
- All 10 defender cards fit across a single desktop `1280px` row without clipping.
- Title screen fits title, all 6 world cards, Garden Oaths, action buttons, and tip footer cleanly inside `1280×720` without edge clipping.
