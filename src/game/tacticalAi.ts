import { LANES } from './data';
import type { DefenderEntity, EnemyEntity } from './types';

/**
 * Tactical Hushcap targeting: prefers the highest-value active support/carry
 * plant in range (un-silenced) so disruption matters strategically.
 */
export function selectHushcapPriorityTarget(
  hushcap: EnemyEntity,
  defenders: DefenderEntity[]
): DefenderEntity | null {
  let best: DefenderEntity | null = null;
  let bestScore = -1;

  for (const d of defenders) {
    if (d.hp <= 0 || d.silenceTimer > 0.25) continue;
    const sameLane = d.lane === hushcap.lane;
    const adjLane = Math.abs(d.lane - hushcap.lane) === 1;
    if (!sameLane && !adjLane) continue;
    const dx = hushcap.x - d.x;
    if (dx < 20 || dx > 420) continue;

    let priority = 10;
    if (d.id === 'sunspire' || d.id === 'voltfern') priority = 28;
    else if (d.id === 'bloomweaver' || d.id === 'willowward') priority = 25;
    else if (d.id === 'embercup' || d.id === 'thornlance') priority = 20;
    else if (d.id === 'mosskeeper') priority = 18;
    else if (d.id === 'dewbell') priority = 14;
    if (sameLane) priority += 8;
    if (d.level >= 2) priority += 6 * (d.level - 1);
    priority -= dx * 0.012;

    if (priority > bestScore) {
      bestScore = priority;
      best = d;
    }
  }

  return best;
}

/**
 * Tactical Sporehex support AI: prioritizes injured bosses or armored frontline
 * allies inside range before random minor damage.
 */
export function selectSporehexHealTarget(
  healer: EnemyEntity,
  enemies: EnemyEntity[]
): EnemyEntity | null {
  let best: EnemyEntity | null = null;
  let bestUrgency = 0;

  for (const ally of enemies) {
    if (ally.uid === healer.uid || ally.hp <= 0 || ally.hp >= ally.maxHp * 0.94) continue;
    if (Math.abs(ally.lane - healer.lane) > 1) continue;
    if (Math.abs(ally.x - healer.x) > 250) continue;

    const missingRatio = 1 - ally.hp / ally.maxHp;
    const valueWeight = ally.isBoss
      ? 2.2
      : ally.id === 'shardback' || ally.id === 'sootwarden' || ally.id === 'shellmite'
      ? 1.5
      : 1.0;
    const urgency = missingRatio * valueWeight;
    if (urgency > bestUrgency) {
      bestUrgency = urgency;
      best = ally;
    }
  }
  return best;
}

/**
 * Tactical Galewisp evasion shift: shifts toward a lane with lighter direct
 * anti-air pressure when damaged below 80%, keeping players adjusting lanes.
 */
export function selectGalewispAvoidanceLane(
  wisp: EnemyEntity,
  defenders: DefenderEntity[]
): number | null {
  const candidates = [wisp.lane - 1, wisp.lane + 1].filter((l) => l >= 0 && l < LANES);
  if (candidates.length === 0) return null;

  const laneAntiAirThreat = (lane: number) =>
    defenders.reduce((sum, d) => {
      if (d.hp <= 0 || d.lane !== lane) return sum;
      if (d.id === 'mosskeeper' || d.id === 'voltfern' || d.id === 'sunspire') return sum + 2.2;
      if (d.id === 'thornlance') return sum + 1.1;
      return sum + 0.2;
    }, 0);

  const curThreat = laneAntiAirThreat(wisp.lane);
  let bestLane: number | null = null;
  let lowest = curThreat;
  for (const c of candidates) {
    const t = laneAntiAirThreat(c);
    if (t < lowest - 0.5) {
      lowest = t;
      bestLane = c;
    }
  }
  return bestLane;
}

/**
 * Tactical Blightrunner dash gate: triggers an opportune burst sprint when
 * entering the mid-field away from slow snares or when approaching a weak lane.
 */
export function shouldBlightrunnerDash(
  runner: EnemyEntity,
  defendersInLane: DefenderEntity[]
): boolean {
  if (runner.dashUsed || runner.hp <= 0 || runner.rootTimer > 0) return false;
  if (runner.x > 910 || runner.x < 420) return false;
  const hasTank = defendersInLane.some((d) => d.id === 'barkshield' && d.x < runner.x);
  return !hasTank || runner.hp < runner.maxHp * 0.65;
}
