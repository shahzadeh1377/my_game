# Animation timing and gameplay event contracts

## Non-negotiable separation

Animation communicates actions; gameplay code remains the authority for damage, targeting, cooldowns, economy, status effects and death. Art integration must not silently change balance or combat outcomes.

## Event mapping

Map authored animation markers to the events already used by the game. The following names are conceptual labels; inspect the existing source and adapt to its actual event model instead of creating duplicate combat systems:

- `attack_windup`: anticipation begins
- `attack_commit`: body/weapon enters committed attack
- `attack_contact`: visual weapon contact frame
- `projectile_spawn`: projectile leaves its authored socket
- `damage_resolve`: existing game logic applies damage
- `recovery_begin`: return from committed action
- `death_begin`: existing death state begins
- `death_complete`: visual one-shot ends

Never move damage application to an arbitrary animation callback if the game currently uses a different authoritative timing model. Create an adapter that preserves the existing combat contract.

## Per-attack event manifest

Every attack dossier must state:
- animation state and total frames
- fps or fixed frame duration
- anticipation frame range
- commit frame
- contact marker frame
- projectile spawn frame (when applicable)
- damage resolution source and exact linkage
- recovery range
- cancel/interruption rules
- hit-stop or impact accent policy, if the game already supports it

For defenders, verify their existing attack cadence, target acquisition, projectile behavior and cooldown logic remain unchanged. For enemies and bosses, preserve existing movement speeds, attack intervals, telegraphs, phase transitions and collision shapes.

## Timing and playback

- Use deterministic playback driven by the game's simulation clock.
- Do not let a variable render frame rate shift gameplay damage timing.
- One-shot states must complete or transition according to a documented state machine.
- Loop seams must be checked at the first/last frame.
- Paused, hidden-tab, reduced-motion and low-frame-rate behavior must not cause duplicate events.
- An event may fire once per action instance only; prevent duplicate damage/projectile spawns after interruption or state re-entry.

## Audio

Audio cues must align with authored event markers. Confirm the actual sound is present, not merely that an event was queued. Do not add sound effects that change combat feedback or overwhelm existing mix. Report audio verification separately from visual/browser verification.
