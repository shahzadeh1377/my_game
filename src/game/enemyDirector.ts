import { ENEMIES, LANES } from './data';
import type { DefenderEntity, EnemyId, WaveEntry } from './types';

export interface ThreatProfile {
  id: EnemyId;
  threat: number;
  role: 'swarm' | 'armored' | 'flying' | 'disruptor' | 'support' | 'fast' | 'boss';
  counterTag: 'aoe' | 'pierce' | 'anti_air' | 'interrupt' | 'slow' | 'burst';
}

export const ENEMY_THREAT_PROFILES: Record<EnemyId, ThreatProfile> = {
  greyling: { id: 'greyling', threat: 3, role: 'swarm', counterTag: 'aoe' },
  mirewing: { id: 'mirewing', threat: 5, role: 'flying', counterTag: 'anti_air' },
  shardback: { id: 'shardback', threat: 8, role: 'armored', counterTag: 'pierce' },
  hushcap: { id: 'hushcap', threat: 9, role: 'disruptor', counterTag: 'interrupt' },
  rootmaw: { id: 'rootmaw', threat: 26, role: 'boss', counterTag: 'burst' },
  blightrunner: { id: 'blightrunner', threat: 5, role: 'fast', counterTag: 'slow' },
  sporehex: { id: 'sporehex', threat: 8, role: 'support', counterTag: 'interrupt' },
  shellmite: { id: 'shellmite', threat: 10, role: 'armored', counterTag: 'pierce' },
  galewisp: { id: 'galewisp', threat: 6, role: 'flying', counterTag: 'anti_air' },
  sootwarden: { id: 'sootwarden', threat: 11, role: 'armored', counterTag: 'pierce' },
  cinderimp: { id: 'cinderimp', threat: 6, role: 'fast', counterTag: 'slow' },
  vesperion: { id: 'vesperion', threat: 32, role: 'boss', counterTag: 'burst' },
  pyrecolossus: { id: 'pyrecolossus', threat: 38, role: 'boss', counterTag: 'burst' },
};

export interface PlayerBoardAnalysis {
  lanePower: number[];
  weakestLane: number;
  strongestLane: number;
  totalDefenders: number;
  pierceCount: number;
  aoeCount: number;
  slowCount: number;
  supportCount: number;
  antiAirCount: number;
  thornlanceShare: number;
  dominantCounterRequest: 'armored' | 'flying' | 'swarm' | 'fast' | 'disruptor' | 'balanced';
}

export function analyzePlayerDefense(defenders: DefenderEntity[]): PlayerBoardAnalysis {
  const lanePower = new Array(LANES).fill(0);
  let pierceCount = 0;
  let aoeCount = 0;
  let slowCount = 0;
  let supportCount = 0;
  let antiAirCount = 0;
  let thornCount = 0;

  for (const d of defenders) {
    if (d.hp <= 0) continue;
    const weight = d.id === 'dewbell' ? 0.3 : d.level * 1.2;
    lanePower[d.lane] += weight;
    if (d.id === 'thornlance') {
      thornCount += 1;
      pierceCount += 1;
    }
    if (d.id === 'sunspire') pierceCount += 1.2;
    if (d.id === 'embercup' || d.id === 'voltfern') aoeCount += 1;
    if (d.id === 'mosskeeper' || d.id === 'snaptrap') slowCount += 1;
    if (d.id === 'mosskeeper' || d.id === 'voltfern' || d.id === 'sunspire') antiAirCount += 1;
    if (d.id === 'bloomweaver' || d.id === 'willowward' || d.id === 'barkshield') supportCount += 1;
  }

  let weakestLane = 0;
  let strongestLane = 0;
  for (let i = 1; i < LANES; i++) {
    if (lanePower[i] < lanePower[weakestLane]) weakestLane = i;
    if (lanePower[i] > lanePower[strongestLane]) strongestLane = i;
  }

  const aliveDefenders = defenders.filter((d) => d.hp > 0);
  const totalDefenders = aliveDefenders.length;
  const nonEcon = Math.max(1, totalDefenders - aliveDefenders.filter((d) => d.id === 'dewbell').length);
  const thornlanceShare = thornCount / nonEcon;

  // Fair tactical response: nudge waves gently toward what player lacks, never hard-counter!
  let dominantCounterRequest: PlayerBoardAnalysis['dominantCounterRequest'] = 'balanced';
  if (totalDefenders >= 4) {
    if (thornlanceShare >= 0.65 && aoeCount === 0) {
      dominantCounterRequest = 'swarm';
    } else if (pierceCount < 1 && totalDefenders >= 5) {
      dominantCounterRequest = 'armored';
    } else if (antiAirCount === 0 && totalDefenders >= 5) {
      dominantCounterRequest = 'flying';
    } else if (slowCount === 0 && totalDefenders >= 5) {
      dominantCounterRequest = 'fast';
    } else if (supportCount >= 2 && pierceCount >= 2 && aoeCount >= 1) {
      dominantCounterRequest = 'disruptor';
    }
  }

  return {
    lanePower,
    weakestLane,
    strongestLane,
    totalDefenders,
    pierceCount,
    aoeCount,
    slowCount,
    supportCount,
    antiAirCount,
    thornlanceShare,
    dominantCounterRequest,
  };
}

export interface DirectorWaveReport {
  baseThreat: number;
  bonusBudget: number;
  adaptedEntries: WaveEntry[];
  strategyTag: PlayerBoardAnalysis['dominantCounterRequest'];
}

/**
 * Generates fair, threat-budgeted adaptive reinforcement enemies added smoothly
 * on top of a stage wave while respecting world unlock progression and deterministic RNG.
 */
export function buildAdaptiveWaveAdditions(
  stageIndex: number,
  waveIndex: number,
  baseWave: WaveEntry[],
  defenders: DefenderEntity[],
  threatBudgetMult: number,
  rng: () => number
): DirectorWaveReport {
  const analysis = analyzePlayerDefense(defenders);
  const baseThreat = baseWave.reduce(
    (sum, entry) => sum + (ENEMY_THREAT_PROFILES[entry.enemyId]?.threat ?? 4),
    0
  );

  // Never dump unfair reinforcements on Wave 0 of early worlds or when player has barely planted
  const eligible = stageIndex >= 1 || waveIndex >= 1;
  const rawBonus = eligible
    ? Math.max(0, Math.round((baseThreat * 0.22 + waveIndex * 4) * (threatBudgetMult - 0.65)))
    : 0;
  const cap = stageIndex >= 3 ? 28 : 18;
  const cappedBudget = Math.min(cap, rawBonus);
  let remainingBudget = cappedBudget;

  // World-appropriate candidate pool (no bosses added by random budget!)
  const candidatesByRole: Record<PlayerBoardAnalysis['dominantCounterRequest'], EnemyId[]> = {
    swarm: stageIndex >= 3 ? ['blightrunner', 'greyling', 'cinderimp'] : ['greyling', 'greyling'],
    armored: stageIndex >= 4 ? ['shellmite', 'sootwarden', 'shardback'] : ['shardback'],
    flying: stageIndex >= 3 ? ['galewisp', 'mirewing'] : ['mirewing'],
    fast: stageIndex >= 5 ? ['cinderimp', 'blightrunner'] : stageIndex >= 3 ? ['blightrunner'] : ['greyling'],
    disruptor: stageIndex >= 3 ? ['sporehex', 'hushcap'] : ['hushcap'],
    balanced: stageIndex >= 4 ? ['shellmite', 'blightrunner', 'sporehex'] : ['greyling', 'mirewing', 'shardback'],
  };

  const maxDelay = baseWave.reduce((m, e) => Math.max(m, e.delay), 8);
  const pool = candidatesByRole[analysis.dominantCounterRequest];
  const adaptedEntries: WaveEntry[] = [];
  let cursorDelay = Math.max(5.5, maxDelay * 0.48);

  let guard = 0;
  while (remainingBudget >= 3 && guard < 4) {
    guard += 1;
    const affordable = pool.filter((id) => (ENEMY_THREAT_PROFILES[id]?.threat ?? 6) <= remainingBudget + 1);
    if (affordable.length === 0) break;
    const picked = affordable[Math.floor(rng() * affordable.length)];
    const cost = ENEMY_THREAT_PROFILES[picked]?.threat ?? 6;
    // Choose a fair lane mix: ~55% pressure weaker flank, ~45% random open lane
    const lane = rng() < 0.55 ? analysis.weakestLane : Math.floor(rng() * LANES);
    adaptedEntries.push({
      delay: Number((cursorDelay + rng() * 3.5).toFixed(2)),
      enemyId: picked,
      lane,
    });
    remainingBudget -= cost;
    cursorDelay += 2.6 + rng() * 2.2;
  }

  // Keep wave threats sorted chronologically
  adaptedEntries.sort((a, b) => a.delay - b.delay);

  // Sanity guard: every picked enemy must exist in ENEMIES catalog
  const validEntries = adaptedEntries.filter((e) => Boolean(ENEMIES[e.enemyId]));

  return {
    baseThreat,
    bonusBudget: cappedBudget,
    adaptedEntries: validEntries,
    strategyTag: analysis.dominantCounterRequest,
  };
}
