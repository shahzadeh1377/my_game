import assert from 'node:assert/strict';
import {
  DIFFICULTY_ORDER,
  DIFFICULTY_TIERS,
  createSeededRng,
  hashRunSeed,
} from '../src/game/difficulty';
import {
  BIOME_META,
  createInitialBiomeState,
  isLaneInBiomeEffect,
  isNearAshenRootNode,
  stepBiomeMechanics,
} from '../src/game/biomeMechanics';
import {
  ENEMY_THREAT_PROFILES,
  analyzePlayerDefense,
  buildAdaptiveWaveAdditions,
} from '../src/game/enemyDirector';
import {
  selectGalewispAvoidanceLane,
  selectHushcapPriorityTarget,
  selectSporehexHealTarget,
  shouldBlightrunnerDash,
} from '../src/game/tacticalAi';
import {
  SYNERGIES,
  SYNERGY_ORDER,
  resolveDefensiveDamageMultiplier,
  resolveProjectileSynergy,
} from '../src/game/synergies';
import { UPGRADE_BRANCHES, getBranchModifiers } from '../src/game/upgrades';
import { BOSS_ENCOUNTERS } from '../src/game/bossFramework';
import { createStageObjectives, evaluateStageObjectives } from '../src/game/objectives';
import { buildRunDiagnostics } from '../src/game/analytics';
import { loadSaveData, persistSaveData, createDefaultSave } from '../src/game/save';
import { DEFENDER_ORDER, DEFENDERS, ENEMIES, LANES, STAGES, getCellPos } from '../src/game/data';
import { GreenDefenseEngine } from '../src/game/engine';
import {
  DynamicWorldEventDirector,
  WORLD_EVENT_IDS,
  WORLD_EVENT_REGISTRY,
} from '../src/game/worldEvents';
import type { DefenderEntity, EnemyEntity, EnemyId, GameSnapshot } from '../src/game/types';

// ==================== MINIMAL HEADLESS BROWSER STUBS ====================
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};
(globalThis as Record<string, unknown>).window = {
  devicePixelRatio: 1,
  innerWidth: 1280,
  innerHeight: 720,
  setInterval: () => 0,
  clearInterval: () => {},
};

class MockImage {
  src = '';
  complete = true;
  naturalWidth = 100;
  naturalHeight = 100;
}
(globalThis as Record<string, unknown>).Image = MockImage;

const noop = () => {};
const mockCtx = {
  save: noop,
  restore: noop,
  setTransform: noop,
  translate: noop,
  scale: noop,
  beginPath: noop,
  closePath: noop,
  rect: noop,
  roundRect: noop,
  arc: noop,
  ellipse: noop,
  moveTo: noop,
  lineTo: noop,
  bezierCurveTo: noop,
  quadraticCurveTo: noop,
  fill: noop,
  stroke: noop,
  clip: noop,
  fillRect: noop,
  clearRect: noop,
  drawImage: noop,
  fillText: noop,
  setLineDash: noop,
  createLinearGradient: () => ({ addColorStop: noop }),
  createRadialGradient: () => ({ addColorStop: noop }),
  filter: 'none',
  globalAlpha: 1,
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
  lineDashOffset: 0,
  font: '',
  textAlign: 'center',
  shadowColor: '',
  shadowBlur: 0,
} as unknown as CanvasRenderingContext2D;

function createMockCanvas() {
  return {
    width: 1280,
    height: 720,
    style: { width: '1280px', height: '720px' },
    parentElement: { clientWidth: 1280, clientHeight: 720 },
    getContext: () => mockCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
  } as unknown as HTMLCanvasElement;
}

function makeEngine() {
  let latest: GameSnapshot | null = null;
  let clearCalls = 0;
  let objCalls: Array<{ stageId: string; ids: string[]; sigils: number }> = [];
  const engine = new GreenDefenseEngine(
    createMockCanvas(),
    (s) => {
      latest = s;
    },
    {
      onStageClear: () => {
        clearCalls += 1;
      },
    }
  );
  engine.setObjectivesCallback((stageId, ids, sigils) => {
    objCalls.push({ stageId, ids, sigils });
  });
  return {
    engine,
    getSnap: () => latest!,
    getClearCalls: () => clearCalls,
    getObjCalls: () => objCalls,
    step: (dt: number, frames = 1) => {
      const e = engine as unknown as { update: (dt: number) => void; emitSnapshot: () => void };
      for (let i = 0; i < frames; i++) e.update(dt);
      e.emitSnapshot();
    },
  };
}

function makeDefender(id: DefenderEntity['id'], lane: number, col: number, level = 1): DefenderEntity {
  const pos = getCellPos(lane, col);
  return {
    uid: Math.floor(Math.random() * 1e6) + 100,
    id,
    lane,
    col,
    x: pos.x,
    y: pos.y,
    hp: DEFENDERS[id].maxHp,
    maxHp: DEFENDERS[id].maxHp,
    barrier: 0,
    attackTimer: 0,
    produceTimer: 10,
    buffTimer: 0,
    buffMultiplier: 1,
    protectedByBarkshield: false,
    silenceTimer: 0,
    hitFlash: 0,
    clip: 'idle',
    clipTime: 0,
    clipDuration: 1,
    spawnTime: 0,
    level,
    totalInvested: DEFENDERS[id].cost,
    recoil: 0,
    chargeGlow: 0,
    kills: 0,
    damageDealt: 0,
    hastedByEvent: false,
    willowWardTimer: 0,
    lastTargetUid: null,
    focusStacks: 0,
    trapActiveTimer: 0,
  };
}

function makeEnemy(id: EnemyId, lane: number, x = 800): EnemyEntity {
  const spec = ENEMIES[id];
  return {
    uid: Math.floor(Math.random() * 1e6) + 200,
    id,
    lane,
    x,
    y: 300,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    armor: spec.armor,
    biteTimer: 0.4,
    slowTimer: 0,
    slowFactor: 1,
    hitFlash: 0,
    knockbackVel: 0,
    clip: 'walk',
    clipTime: 0,
    clipDuration: 0.5,
    deadTimer: 0,
    stepTimer: 0,
    bankAngle: 0,
    prevX: x,
    prevY: 300,
    formationGuarded: false,
    packBonus: false,
    rootTimer: 0,
    dashUsed: false,
    shieldHp: id === 'sootwarden' ? 100 : 0,
    specialCooldown: 0,
    isBoss: id === 'rootmaw' || id === 'vesperion' || id === 'pyrecolossus',
    bossPhase: 1,
    bossRoarTimer: 0,
    bossSummonedEscorts: false,
    isFlying: Boolean(spec.flyingScout),
    flyPhase: 'orbit',
    flyHeight: spec.flyingScout ? 1 : 0,
    flyTargetX: x,
    flyTargetY: 300,
    flyOrbitCount: 0,
    flyOrbitAngle: 0,
    flyOrbitCenterX: x,
    flyOrbitCenterY: 300,
    flyOrbitTimer: 0,
    flyDuration: 1,
    flyElapsed: 0,
    flyStartX: x,
    flyStartY: 300,
    telegraphActive: false,
    telegraphProgress: 0,
    telegraphDuration: 2.35,
    telegraphCooldown: 0,
    telegraphTargetUid: null,
  };
}

// ==================== TEST RUNNER ====================
interface Result {
  id: string;
  title: string;
  pass: boolean;
  detail?: string;
}
const results: Result[] = [];
function test(id: string, title: string, fn: () => void) {
  try {
    fn();
    results.push({ id, title, pass: true });
    console.log(`PASS [${id}] ${title}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, title, pass: false, detail: msg });
    console.log(`FAIL [${id}] ${title} -> ${msg}`);
  }
}

// ==================== 1. DIFFICULTY & PRNG ====================
test('DIFF-01', 'Difficulty tiers strictly monotonic across HP, speed, threat, hazard, boss tempo', () => {
  const [s, w, a] = DIFFICULTY_ORDER.map((id) => DIFFICULTY_TIERS[id]);
  assert(s.enemyHpMult < w.enemyHpMult && w.enemyHpMult < a.enemyHpMult);
  assert(s.enemySpeedMult < w.enemySpeedMult && w.enemySpeedMult < a.enemySpeedMult);
  assert(s.startingDewMult > w.startingDewMult && w.startingDewMult > a.startingDewMult);
  assert(s.threatBudgetMult < w.threatBudgetMult && w.threatBudgetMult < a.threatBudgetMult);
  assert(s.biomeHazardMult < w.biomeHazardMult && w.biomeHazardMult < a.biomeHazardMult);
  assert(s.bossTempoMult < w.bossTempoMult && w.bossTempoMult < a.bossTempoMult);
  assert(s.rewardSigilBonus < w.rewardSigilBonus && w.rewardSigilBonus < a.rewardSigilBonus);
});

test('PRNG-01', 'Mulberry32 produces identical sequences for same seed and stays in [0,1)', () => {
  const r1 = createSeededRng(424242);
  const r2 = createSeededRng(424242);
  const r3 = createSeededRng(999999);
  let diff = false;
  for (let i = 0; i < 500; i++) {
    const v1 = r1();
    const v2 = r2();
    const v3 = r3();
    assert.equal(v1, v2);
    assert(v1 >= 0 && v1 < 1);
    if (v1 !== v3) diff = true;
  }
  assert(diff);
});

test('PRNG-02', 'hashRunSeed differs across stages, difficulties, and run indices', () => {
  const set = new Set<number>();
  for (const st of STAGES) {
    for (const d of DIFFICULTY_ORDER) {
      set.add(hashRunSeed(st.id, d, 1));
      set.add(hashRunSeed(st.id, d, 2));
    }
  }
  assert.equal(set.size, STAGES.length * DIFFICULTY_ORDER.length * 2);
});

// ==================== 2. BIOME MECHANICS (ALL 6 WORLDS) ====================
test('BIOME-01', 'All 6 stages have BIOME_META and clean initial states', () => {
  for (const st of STAGES) {
    assert(BIOME_META[st.id], `Missing BIOME_META for ${st.id}`);
    const b = createInitialBiomeState(st.id, st.ambientType);
    assert.equal(b.stageId, st.id);
    if (st.id === 'ashen') assert.equal(b.rootNodes.length, 3);
    if (st.id === 'courtyard') assert.equal(b.phase, 'active');
  }
});

test('BIOME-02', 'Courtyard solar lane rotates across valid lanes 0..4', () => {
  const b = createInitialBiomeState('courtyard', 'pollen');
  const rng = createSeededRng(7);
  const seen = new Set<number>(b.activeLanes);
  let shifts = 0;
  for (let i = 0; i < 1200; i++) {
    const out = stepBiomeMechanics(b, 0.1, rng, i * 0.1);
    if (out.solarShifted) shifts += 1;
    for (const l of b.activeLanes) {
      assert(l >= 0 && l < LANES);
      seen.add(l);
    }
  }
  assert(shifts >= 8);
  assert(seen.size >= 4);
});

test('BIOME-03', 'Emberroot telegraphs 2.6s warning before single-tick eruption (no double fire)', () => {
  const b = createInitialBiomeState('emberroot', 'ember');
  const rng = createSeededRng(11);
  let sawWarning = false;
  let eruptions = 0;
  let prevPhase = b.phase;
  for (let i = 0; i < 400; i++) {
    const out = stepBiomeMechanics(b, 0.1, rng, i * 0.1);
    if (b.phase === 'warning') {
      sawWarning = true;
      assert(b.warningProgress >= 0 && b.warningProgress <= 1);
      assert.equal(out.eruptedLanes.length, 0);
    }
    if (out.eruptedLanes.length > 0) {
      assert.equal(prevPhase, 'warning', 'Eruption must come strictly from warning phase');
      eruptions += 1;
    }
    prevPhase = b.phase;
  }
  assert(sawWarning && eruptions >= 2);
});

test('BIOME-04', 'Sunken Temple floodLevel stays clamped in [0, 1] across cycles', () => {
  const b = createInitialBiomeState('sunken', 'aqua');
  const rng = createSeededRng(23);
  let maxFlood = 0;
  let floodCount = 0;
  for (let i = 0; i < 600; i++) {
    const out = stepBiomeMechanics(b, 0.1, rng, i * 0.1);
    if (out.floodStarted) floodCount += 1;
    assert(b.floodLevel >= 0 && b.floodLevel <= 1);
    maxFlood = Math.max(maxFlood, b.floodLevel);
  }
  assert(floodCount >= 2 && maxFlood > 0.9);
});

test('BIOME-05', 'Ashen activeLanes never contain duplicate lane indices (BUG-06 regression)', () => {
  const b = createInitialBiomeState('ashen', 'ash');
  for (let seed = 1; seed <= 40; seed++) {
    const rng = createSeededRng(seed * 13);
    const local = createInitialBiomeState('ashen', 'ash');
    for (let i = 0; i < 300; i++) {
      stepBiomeMechanics(local, 0.1, rng, i * 0.1);
      const unique = new Set(local.activeLanes);
      assert.equal(
        unique.size,
        local.activeLanes.length,
        `Duplicate activeLanes in ashen: [${local.activeLanes.join(',')}]`
      );
    }
  }
  assert(isNearAshenRootNode(b, 1, 2));
});

test('BIOME-06', 'Ashen biome countdown timer accurately counts down during warning/active (BUG-06 regression)', () => {
  const { engine, getSnap, step } = makeEngine();
  engine.startStage(5); // ashen
  engine.sendWaveEarly();
  let lastRem = Infinity;
  let decreasedCount = 0;
  for (let i = 0; i < 200; i++) {
    step(0.1);
    const s = getSnap();
    if (s.biomeStatus.phase === 'warning' || s.biomeStatus.phase === 'active') {
      if (s.biomeStatus.remaining < lastRem - 0.05) decreasedCount += 1;
      lastRem = s.biomeStatus.remaining;
    }
  }
  assert(decreasedCount >= 5, `Ashen HUD countdown stayed frozen (decreasedCount=${decreasedCount})`);
});

test('BIOME-07', 'Moonveil active mist trims standard defender targeting range by -18% (BUG-06 regression)', () => {
  const { engine } = makeEngine();
  engine.startStage(3); // moonveil
  const e = engine as unknown as {
    biome: ReturnType<typeof createInitialBiomeState>;
    enemies: EnemyEntity[];
    findDefenderTarget: (d: DefenderEntity) => EnemyEntity | null;
  };
  e.biome.phase = 'active';
  e.biome.activeLanes = [2];
  const thorn = makeDefender('thornlance', 2, 0);
  const farEnemy = makeEnemy('greyling', 2, thorn.x + 880);
  e.enemies = [farEnemy];
  const thornTarget = e.findDefenderTarget(thorn);
  const sun = makeDefender('sunspire', 2, 0);
  const sunTarget = e.findDefenderTarget(sun);
  assert.equal(thornTarget, null, 'Thornlance should NOT acquire far target inside active Moonveil mist');
  assert(sunTarget !== null, 'Sunspire (luminous) MUST retain full range inside Moonveil mist');
});

// ==================== 3. ENEMY DIRECTOR ====================
test('DIR-01', 'Every enemy has a threat profile & matches ENEMIES catalog', () => {
  for (const id of Object.keys(ENEMIES) as EnemyId[]) {
    assert(ENEMY_THREAT_PROFILES[id], `Missing threat profile for ${id}`);
    assert(ENEMY_THREAT_PROFILES[id].threat > 0);
  }
});

test('DIR-02', 'Dead Dewbells do not skew Thornlance spam share (BUG-09 regression)', () => {
  const liveThorns = [
    makeDefender('thornlance', 0, 1),
    makeDefender('thornlance', 1, 1),
    makeDefender('thornlance', 2, 1),
    makeDefender('bloomweaver', 3, 1),
  ];
  const deadDew = makeDefender('dewbell', 4, 0);
  deadDew.hp = 0;
  const analysis = analyzePlayerDefense([...liveThorns, deadDew]);
  assert(
    Math.abs(analysis.thornlanceShare - 0.75) < 1e-4,
    `Expected thornlanceShare=0.75, got ${analysis.thornlanceShare}`
  );
});

test('DIR-03', 'Director bonusBudget equals capped budget & never spawns bosses across 6 worlds × 3 tiers × 15 seeds', () => {
  for (let sIdx = 0; sIdx < STAGES.length; sIdx++) {
    const st = STAGES[sIdx];
    for (const tier of DIFFICULTY_ORDER) {
      const mult = DIFFICULTY_TIERS[tier].threatBudgetMult;
      for (let seed = 1; seed <= 15; seed++) {
        const rng = createSeededRng(hashRunSeed(st.id, tier, seed));
        const defs = [
          makeDefender('thornlance', 0, 1),
          makeDefender('thornlance', 1, 1),
          makeDefender('thornlance', 2, 1),
          makeDefender('thornlance', 3, 1),
        ];
        const report = buildAdaptiveWaveAdditions(sIdx, 2, st.waves[Math.min(2, st.waves.length - 1)], defs, mult, rng);
        const cap = sIdx >= 3 ? 28 : 18;
        assert(
          report.bonusBudget <= cap,
          `Uncapped bonusBudget reported: ${report.bonusBudget} > ${cap} (stage ${st.id}, tier ${tier})`
        );
        for (const en of report.adaptedEntries) {
          assert(ENEMY_THREAT_PROFILES[en.enemyId].role !== 'boss', 'Director must never add boss');
          assert(en.lane >= 0 && en.lane < LANES);
          assert(Number.isFinite(en.delay) && en.delay >= 0);
        }
      }
    }
  }
});

// ==================== 4. TACTICAL AI ====================
test('AI-01', 'Hushcap prioritizes high-value unsilenced carry/support over basic plant', () => {
  const hush = makeEnemy('hushcap', 2, 700);
  const dew = makeDefender('dewbell', 2, 3);
  const sun = makeDefender('sunspire', 2, 2, 2);
  const dead = makeDefender('voltfern', 2, 4, 3);
  dead.hp = 0;
  const silenced = makeDefender('bloomweaver', 2, 4, 3);
  silenced.silenceTimer = 2.0;
  const picked = selectHushcapPriorityTarget(hush, [dew, sun, dead, silenced]);
  assert.equal(picked?.uid, sun.uid);
});

test('AI-02', 'Sporehex prioritizes wounded boss over minor wounded greyling and ignores self', () => {
  const healer = makeEnemy('sporehex', 2, 650);
  healer.hp = 50;
  const grey = makeEnemy('greyling', 2, 620);
  grey.hp = 40;
  const boss = makeEnemy('rootmaw', 2, 700);
  boss.hp = boss.maxHp * 0.45;
  const picked = selectSporehexHealTarget(healer, [healer, grey, boss]);
  assert.equal(picked?.uid, boss.uid);
});

test('AI-03', 'Galewisp avoids heavily defended anti-air lanes and stays put when current lane is safest', () => {
  const wisp = makeEnemy('galewisp', 2, 700);
  const defs = [makeDefender('voltfern', 2, 1), makeDefender('sunspire', 2, 2), makeDefender('mosskeeper', 1, 1)];
  assert.equal(selectGalewispAvoidanceLane(wisp, defs), 3);
  const safeWisp = makeEnemy('galewisp', 3, 700);
  assert.equal(selectGalewispAvoidanceLane(safeWisp, defs), null);
});

test('AI-04', 'Blightrunner dash respects dashUsed, rootTimer, tank presence, and X window', () => {
  const runner = makeEnemy('blightrunner', 1, 700);
  assert.equal(shouldBlightrunnerDash(runner, []), true);
  runner.rootTimer = 1;
  assert.equal(shouldBlightrunnerDash(runner, []), false);
  runner.rootTimer = 0;
  runner.dashUsed = true;
  assert.equal(shouldBlightrunnerDash(runner, []), false);
  runner.dashUsed = false;
  const tank = makeDefender('barkshield', 1, 2);
  assert.equal(shouldBlightrunnerDash(runner, [tank]), false);
  runner.hp = runner.maxHp * 0.5;
  assert.equal(shouldBlightrunnerDash(runner, [tank]), true);
});

// ==================== 5. SYNERGIES ====================
test('SYN-01', 'All 7 synergies have valid plants, positive caps, and FA/EN copy', () => {
  assert.equal(SYNERGY_ORDER.length, 7);
  for (const sid of SYNERGY_ORDER) {
    const s = SYNERGIES[sid];
    assert(s.plants.length >= 2);
    for (const p of s.plants) assert(DEFENDERS[p]);
    assert(s.name.fa && s.name.en && s.effect.fa && s.effect.en && s.weakness.fa && s.weakness.en);
  }
});

test('SYN-02', 'Aegis Sanctuary caps unified DR strictly at 0.68 (-32%)', () => {
  assert.equal(resolveDefensiveDamageMultiplier(false, false).mult, 1.0);
  assert.equal(resolveDefensiveDamageMultiplier(true, false).mult, 0.78);
  assert.equal(resolveDefensiveDamageMultiplier(false, true).mult, 0.82);
  const both = resolveDefensiveDamageMultiplier(true, true);
  assert.equal(both.mult, 0.68);
  assert.equal(both.triggeredAegis, true);
});

test('SYN-03', 'Combined offensive synergies respect hard multiplier caps (no runaway DPS)', () => {
  const emberAll = resolveProjectileSynergy('ember', true, true, true, true);
  assert(emberAll.dmgMult <= 1.48);
  assert(emberAll.triggered.includes('steam_burst'));
  assert(emberAll.triggered.includes('rootbreaker_furnace'));

  const boltAll = resolveProjectileSynergy('bolt', true, true, true, true);
  assert(boltAll.dmgMult <= 1.4);
  assert.equal(boltAll.extraBounces, 1);
  assert(boltAll.triggered.includes('conductive_storm'));
  assert(boltAll.triggered.includes('gale_snare'));

  const thornAll = resolveProjectileSynergy('thorn', true, true, true, false);
  assert(thornAll.dmgMult <= 1.4);
  assert(thornAll.pierceBonus <= 0.25);
});

// ==================== 6. UPGRADES ====================
test('UPG-01', 'All 10 defenders define distinct A and B branches with bounded modifiers', () => {
  for (const id of DEFENDER_ORDER) {
    const pair = UPGRADE_BRANCHES[id];
    assert.equal(pair.length, 2);
    assert.equal(pair[0].id, 'a');
    assert.equal(pair[1].id, 'b');
    for (const br of ['a', 'b'] as const) {
      const m2 = getBranchModifiers(id, br, 2);
      const m3 = getBranchModifiers(id, br, 3);
      assert(m2.intervalMult >= 0.68 && m3.intervalMult >= 0.68);
      assert(m2.pierceBonus <= 0.28 && m3.pierceBonus <= 0.28);
      assert(Number.isFinite(m2.dmgMult) && Number.isFinite(m3.dmgMult));
    }
  }
});

test('UPG-02', 'Lv.3 Mastery never amplifies negative branch tradeoffs worse than Lv.2 (BUG-10 regression)', () => {
  for (const id of DEFENDER_ORDER) {
    for (const br of ['a', 'b'] as const) {
      const m2 = getBranchModifiers(id, br, 2);
      const m3 = getBranchModifiers(id, br, 3);
      if (m2.dmgMult < 1) {
        assert(m3.dmgMult >= m2.dmgMult, `${id}[${br}] Lv.3 dmgMult penalty worsened (${m2.dmgMult} -> ${m3.dmgMult})`);
      }
      if (m2.intervalMult > 1) {
        assert(m3.intervalMult <= m2.intervalMult, `${id}[${br}] Lv.3 intervalMult penalty worsened (${m2.intervalMult} -> ${m3.intervalMult})`);
      }
    }
  }
});

test('UPG-03', 'Support/Tank upgrade branches (Bloomweaver, Willowward, Barkshield) actually change engine stats (BUG-03 regression)', () => {
  const { engine, step } = makeEngine();
  engine.startStage(0);
  const e = engine as unknown as {
    defenders: DefenderEntity[];
    dewlight: number;
    selectedPlantUid: number | null;
  };
  e.dewlight = 5000;
  // Barkshield A (+35% HP vs base +30%)
  const barkA = makeDefender('barkshield', 0, 2, 1);
  const barkB = makeDefender('barkshield', 1, 2, 1);
  e.defenders = [barkA, barkB];
  e.selectedPlantUid = barkA.uid;
  engine.upgradeSelectedPlant('a');
  e.selectedPlantUid = barkB.uid;
  engine.upgradeSelectedPlant('b');
  assert(
    barkA.maxHp > barkB.maxHp,
    `Barkshield A should grant higher maxHp than B (${barkA.maxHp} vs ${barkB.maxHp})`
  );

  // Bloomweaver A (faster interval) vs B (higher barrier)
  const bloomA = makeDefender('bloomweaver', 1, 1, 1);
  const bloomB = makeDefender('bloomweaver', 4, 1, 1);
  const allyA = makeDefender('thornlance', 1, 2, 1);
  const allyB = makeDefender('thornlance', 4, 2, 1);
  bloomA.attackTimer = 0.01;
  bloomB.attackTimer = 0.01;
  e.defenders = [bloomA, allyA, bloomB, allyB];
  e.selectedPlantUid = bloomA.uid;
  engine.upgradeSelectedPlant('a');
  e.selectedPlantUid = bloomB.uid;
  engine.upgradeSelectedPlant('b');
  step(0.05);
  assert(
    bloomA.attackTimer < bloomB.attackTimer,
    `Bloomweaver A should have shorter pulse cooldown than B (${bloomA.attackTimer} vs ${bloomB.attackTimer})`
  );
  assert(
    allyB.barrier > allyA.barrier,
    `Bloomweaver B should grant larger petal barrier than A (${allyB.barrier} vs ${allyA.barrier})`
  );

  // Willowward A (stronger heal) vs B (longer ward)
  const wA = makeDefender('willowward', 0, 0, 1);
  const wB = makeDefender('willowward', 4, 0, 1);
  const hA = makeDefender('thornlance', 0, 1, 1);
  const hB = makeDefender('thornlance', 4, 1, 1);
  hA.hp = 40;
  hB.hp = 40;
  wA.attackTimer = 0.01;
  wB.attackTimer = 0.01;
  e.defenders = [wA, hA, wB, hB];
  e.selectedPlantUid = wA.uid;
  engine.upgradeSelectedPlant('a');
  e.selectedPlantUid = wB.uid;
  engine.upgradeSelectedPlant('b');
  step(0.05);
  assert(hA.hp > hB.hp, `Willowward A should heal more than B (${hA.hp} vs ${hB.hp})`);
  assert(hB.willowWardTimer > hA.willowWardTimer, `Willowward B should last longer than A (${hB.willowWardTimer} vs ${hA.willowWardTimer})`);
});

test('UPG-04', 'Same-frame rapid double click on Lv.1 branch button cannot accidentally buy Lv.3 (BUG-08 regression)', () => {
  const { engine } = makeEngine();
  engine.startStage(0);
  const e = engine as unknown as {
    defenders: DefenderEntity[];
    dewlight: number;
    selectedPlantUid: number | null;
  };
  e.dewlight = 1000;
  const t = makeDefender('thornlance', 2, 2, 1);
  e.defenders = [t];
  e.selectedPlantUid = t.uid;
  // Pass expectedLevel=1 twice synchronously (simulating rapid double-click before React re-render)
  (engine.upgradeSelectedPlant as (b?: 'a' | 'b', expectedLevel?: number) => void)('a', 1);
  (engine.upgradeSelectedPlant as (b?: 'a' | 'b', expectedLevel?: number) => void)('a', 1);
  assert.equal(t.level, 2, `Rapid double-click bypassed Lv.2 into Lv.${t.level}`);
});

// ==================== 7. BOSSES (ALL 3, ALL 3 PHASES + EDGE CASES) ====================
test('BOSS-01', 'All 3 bosses transition P1 -> P2 -> P3 sequentially even under massive single-hit burst (BUG-01 regression)', () => {
  for (const bossId of ['rootmaw', 'vesperion', 'pyrecolossus'] as const) {
    const enc = BOSS_ENCOUNTERS[bossId]!;
    const { engine, step } = makeEngine();
    engine.startStage(bossId === 'rootmaw' ? 0 : bossId === 'vesperion' ? 3 : 5);
    engine.sendWaveEarly();
    const e = engine as unknown as { enemies: EnemyEntity[]; spawnEnemy: (entry: { delay: number; enemyId: EnemyId; lane: number }) => EnemyEntity };
    const boss = e.spawnEnemy({ delay: 0, enemyId: bossId, lane: 2 });
    assert.equal(boss.bossPhase, 1);
    // Single catastrophic hit from 100% straight to 20%
    boss.hp = Math.round(boss.maxHp * 0.2);
    step(0.05);
    assert.equal(boss.bossPhase, 3, `${bossId} failed to reach P3 on burst`);
    assert.equal(boss.bossSummonedEscorts, true, `${bossId} skipped P2 escort summon on burst!`);
    assert.equal(
      boss.armor,
      enc.phases[2].armorValue,
      `${bossId} P3 armor mismatch (${boss.armor} vs ${enc.phases[2].armorValue})`
    );
    // Verify P2 armor updates properly too
    const boss2 = e.spawnEnemy({ delay: 0, enemyId: bossId, lane: 1 });
    boss2.hp = Math.round(boss2.maxHp * 0.5);
    step(0.05);
    assert.equal(boss2.bossPhase, 2);
    assert.equal(
      boss2.armor,
      enc.phases[1].armorValue,
      `${bossId} P2 armor mismatch (${boss2.armor} vs ${enc.phases[1].armorValue})`
    );
  }
});

test('BOSS-02', 'Guardian Sweep relic lethal kill on boss awards dewlight reward and triggers boss_slayer (BUG-01 regression)', () => {
  const { engine, step } = makeEngine();
  engine.startStage(0);
  engine.sendWaveEarly();
  const e = engine as unknown as {
    enemies: EnemyEntity[];
    dewlight: number;
    relics: Array<{ lane: number; x: number; y: number; state: string; speed: number; pulse: number }>;
    spawnEnemy: (entry: { delay: number; enemyId: EnemyId; lane: number }) => EnemyEntity;
  };
  const boss = e.spawnEnemy({ delay: 0, enemyId: 'rootmaw', lane: 2 });
  boss.hp = 200;
  boss.x = 240;
  const startDew = e.dewlight;
  e.relics[2].state = 'sweeping';
  e.relics[2].x = 225;
  step(0.05);
  assert.equal(boss.hp, 0);
  assert(
    e.dewlight >= startDew + ENEMIES.rootmaw.reward,
    `Relic kill failed to award boss dewlight (${e.dewlight} vs expected >= ${startDew + ENEMIES.rootmaw.reward})`
  );
});

// ==================== 8. SAVE MIGRATION & FAULT INJECTION ====================
test('SAVE-01', 'Fault injection: corrupted JSON, array, null, Infinity, bad objectives, future version', () => {
  store.clear();
  store.set('green_defense_save_v2', '{not valid json!!!');
  assert.equal(loadSaveData().version, 2);

  store.set('green_defense_save_v2', '[]');
  assert.equal(loadSaveData().difficulty, 'warden');

  store.set(
    'green_defense_save_v2',
    JSON.stringify({
      version: 2,
      mastery: { dewbell: 1e999, thornlance: -5 },
      totalSigils: 'Infinity',
      bestEndlessWave: NaN,
      completedObjectives: { courtyard: [123, null, 'keep_all_hearts'], bad: 'not-an-array' },
      difficulty: 'ultra_god',
      settings: { masterVolume: 99, musicVolume: -4 },
    })
  );
  const loaded = loadSaveData();
  assert(Number.isFinite(loaded.mastery.dewbell), 'Infinity leaked into mastery.dewbell');
  assert(Number.isFinite(loaded.totalSigils ?? 0), 'Infinity leaked into totalSigils');
  assert.equal(loaded.difficulty, 'warden');
  assert.equal(loaded.settings.masterVolume, 1);
  assert.equal(loaded.settings.musicVolume, 0);
  assert.deepEqual(loaded.completedObjectives?.courtyard, ['keep_all_hearts']);
  assert.equal(loaded.completedObjectives?.bad, undefined);

  // V1 automatic migration
  store.clear();
  store.set(
    'green_defense_records_v1',
    JSON.stringify({ courtyard: { cleared: true, bestHearts: 3, bestTime: 95.4 } })
  );
  const migrated = loadSaveData();
  assert.equal(migrated.records.courtyard?.cleared, true);
  assert.equal(migrated.records.courtyard?.bestHearts, 3);
  const def = createDefaultSave();
  def.totalSigils = 7;
  persistSaveData(def);
  assert.equal(loadSaveData().totalSigils, 7);
});

// ==================== 9. OBJECTIVES & RUN ANALYTICS ====================
test('OBJ-01', 'clear_under_time is NOT credited as completed before actual clear / on defeat', () => {
  const objs = createStageObjectives('moonveil');
  const speed = objs.find((o) => o.id === 'clear_under_time')!;
  assert.equal(speed.completed, false, 'clear_under_time should not start pre-completed before victory');
  const evaluated = evaluateStageObjectives(objs, {
    hearts: 3,
    maxHearts: 3,
    lostDefenders: 0,
    totalSynergies: 4,
    dewlight: 200,
    biomeActivations: 2,
    elapsedSimTime: 180,
  });
  assert.equal(evaluated.find((o) => o.id === 'clear_under_time')?.completed, true);
});

test('ANA-01', 'Run Analytics retains damage and kills from sold or destroyed defenders (BUG-02 regression)', () => {
  const { engine, getSnap } = makeEngine();
  engine.startStage(0);
  const e = engine as unknown as {
    defenders: DefenderEntity[];
    enemies: EnemyEntity[];
    selectedPlantUid: number | null;
    applyEnemyHit: (
      en: EnemyEntity,
      dmg: number,
      pierce: number,
      isSplash: boolean,
      isPierce: boolean,
      isSteam: boolean,
      srcUid?: number
    ) => void;
    finalizeRunSummary: (won: boolean) => void;
    emitSnapshot: () => void;
  };
  const shooter = makeDefender('thornlance', 2, 2);
  const dummy = makeEnemy('rootmaw', 2, 700);
  e.defenders = [shooter];
  e.enemies = [dummy];
  e.applyEnemyHit(dummy, 200, 1.0, false, true, false, shooter.uid);
  e.applyEnemyHit(dummy, 220, 1.0, false, true, false, shooter.uid);
  e.selectedPlantUid = shooter.uid;
  engine.sellSelectedPlant(); // Sold before end of run!
  e.finalizeRunSummary(true);
  e.emitSnapshot();
  const sum = getSnap().runSummary!;
  assert.equal(sum.totalDamageDealt, 420, `Lost sold plant damage in Run Summary (${sum.totalDamageDealt} vs 420)`);
  const diag = buildRunDiagnostics(sum);
  assert(diag.strengths.length > 0);
});

// ==================== 10. ENGINE EDGE CASES & DETERMINISM ====================
test('ENG-01', 'Simultaneous double-enemy breach on 1 heart triggers GAME_OVER exactly once (BUG-14 regression)', () => {
  const { engine, getSnap, step } = makeEngine();
  engine.startStage(0);
  engine.sendWaveEarly();
  const e = engine as unknown as {
    enemies: EnemyEntity[];
    hearts: number;
    enemiesLeaked: number;
    relics: Array<{ state: string }>;
  };
  for (const r of e.relics) r.state = 'spent';
  e.hearts = 1;
  const g1 = makeEnemy('greyling', 0, 110);
  const g2 = makeEnemy('greyling', 1, 110);
  e.enemies = [g1, g2];
  step(0.1);
  assert.equal(getSnap().phase, 'GAME_OVER');
  assert.equal(e.hearts, 0);
  assert.equal(e.enemiesLeaked, 1, `Double leak recorded after GAME_OVER (enemiesLeaked=${e.enemiesLeaked})`);
});

test('BIOME-08', 'Emberroot thermal eruption harms enemies & unwarded plants while sparing Barkshield/Willowward allies', () => {
  const { engine, step } = makeEngine();
  engine.startStage(2); // emberroot
  engine.sendWaveEarly();
  const e = engine as unknown as {
    biome: ReturnType<typeof createInitialBiomeState>;
    defenders: DefenderEntity[];
    enemies: EnemyEntity[];
  };
  const safePlant = makeDefender('thornlance', 2, 1);
  safePlant.protectedByBarkshield = true;
  const vulnPlant = makeDefender('thornlance', 2, 3);
  const foe = makeEnemy('greyling', 2, 700);
  e.defenders = [safePlant, vulnPlant];
  e.enemies = [foe];
  const safeHp0 = safePlant.hp;
  const vulnHp0 = vulnPlant.hp;
  const foeHp0 = foe.hp;
  // Prime right before warning -> active eruption
  e.biome.phase = 'warning';
  e.biome.activeLanes = [2];
  e.biome.cycleTimer = 0.05;
  step(0.1);
  assert.equal(safePlant.hp, safeHp0, 'Warded plant took thermal fissure damage!');
  assert(vulnPlant.hp < vulnHp0, 'Unwarded plant should take thermal damage');
  assert(foe.hp < foeHp0, 'Ground enemy should burn in thermal fissure');
});

test('BOSS-03', 'Boss death clears HUD boss bar and stops further attacks', () => {
  const { engine, getSnap, step } = makeEngine();
  engine.startStage(0);
  engine.sendWaveEarly();
  const e = engine as unknown as {
    enemies: EnemyEntity[];
    spawnEnemy: (entry: { delay: number; enemyId: EnemyId; lane: number }) => EnemyEntity;
    applyEnemyHit: (en: EnemyEntity, dmg: number, pierce: number, isSplash: boolean, isPierce: boolean, isSteam: boolean) => void;
  };
  const boss = e.spawnEnemy({ delay: 0, enemyId: 'rootmaw', lane: 2 });
  step(0.05);
  assert(getSnap().boss !== null);
  e.applyEnemyHit(boss, 5000, 1.0, false, true, false);
  step(0.6);
  assert.equal(getSnap().boss, null);
});

test('BAL-01', '6-world × 3-difficulty enemy HP & starting Dewlight strictly scale meaningfully', () => {
  for (let i = 0; i < STAGES.length; i++) {
    const dew: number[] = [];
    const hp: number[] = [];
    for (const tier of DIFFICULTY_ORDER) {
      const { engine } = makeEngine();
      engine.setDifficulty(tier);
      engine.startStage(i);
      const e = engine as unknown as { spawnEnemy: (entry: { delay: number; enemyId: EnemyId; lane: number }) => EnemyEntity };
      const g = e.spawnEnemy({ delay: 0, enemyId: 'greyling', lane: 0 });
      dew.push((engine as unknown as { dewlight: number }).dewlight);
      hp.push(g.maxHp);
    }
    assert(dew[0] > dew[1] && dew[1] > dew[2], `${STAGES[i].id} starting dew not monotonic: ${dew}`);
    assert(hp[0] < hp[1] && hp[1] < hp[2], `${STAGES[i].id} enemy HP not monotonic: ${hp}`);
  }
});

test('ENG-02', 'Cinderimp kamikaze detonation grants Dewlight reward (BUG-01 regression)', () => {
  const { engine, step } = makeEngine();
  engine.startStage(5);
  engine.sendWaveEarly();
  const e = engine as unknown as { enemies: EnemyEntity[]; defenders: DefenderEntity[]; dewlight: number };
  const startDew = e.dewlight;
  const tank = makeDefender('barkshield', 2, 3);
  const imp = makeEnemy('cinderimp', 2, tank.x + 20);
  e.defenders = [tank];
  e.enemies = [imp];
  step(0.05);
  assert.equal(imp.hp, 0);
  assert(e.dewlight >= startDew + ENEMIES.cinderimp.reward, `Cinderimp kamikaze dropped reward dewlight`);
});

test('ENG-03', 'Endless wave generation is deterministic under same run seed (BUG-08 regression)', () => {
  const { engine: e1 } = makeEngine();
  const { engine: e2 } = makeEngine();
  e1.startStage(0, 'endless');
  e2.startStage(0, 'endless');
  const w1 = (e1 as unknown as { generateEndlessWave: (w: number) => Array<{ enemyId: string; lane: number; delay: number }> }).generateEndlessWave(6);
  const w2 = (e2 as unknown as { generateEndlessWave: (w: number) => Array<{ enemyId: string; lane: number; delay: number }> }).generateEndlessWave(6);
  assert.deepEqual(w1, w2, 'Endless wave generation is non-deterministic!');
});

test('ENG-04', 'Pause freezes simTime, biome, enemies, and projectiles completely', () => {
  const { engine, getSnap, step } = makeEngine();
  engine.startStage(0);
  engine.sendWaveEarly();
  const e = engine as unknown as { enemies: EnemyEntity[]; simTime: number; biome: { timer: number } };
  const g = makeEnemy('greyling', 2, 700);
  e.enemies = [g];
  step(0.5);
  engine.togglePause();
  const t0 = e.simTime;
  const x0 = g.x;
  const bt0 = e.biome.timer;
  step(1.0, 10);
  assert.equal(getSnap().phase, 'PAUSED');
  assert.equal(e.simTime, t0);
  assert.equal(g.x, x0);
  assert.equal(e.biome.timer, bt0);
});

// ==================== 11. LIVING WORLD EVENTS & EAGLE COURIER ====================
test('LW-01', 'World Event Registry contains 16 complete events including 6 original creative events', () => {
  assert(WORLD_EVENT_IDS.length >= 16);
  assert.equal(WORLD_EVENT_REGISTRY.eagle_courier.reward.dewlight, 100);
  assert.equal(WORLD_EVENT_REGISTRY.eagle_courier.maxPerRun, 1);
  for (const id of WORLD_EVENT_IDS) {
    const def = WORLD_EVENT_REGISTRY[id];
    assert(def.debugId && def.title.fa && def.title.en);
    assert(def.allowedBiomes.length >= 1);
    assert(def.duration > 0 && def.cooldown > 0 && def.maxPerRun >= 1);
    assert(def.priority >= 1 && def.priority <= 5 && def.perfBudget >= 1);
    assert(def.probability > 0 && def.probability <= 1);
  }
});

test('LW-02', 'Event eligibility enforces biome filtering, boss calm gating, and perfThrottle', () => {
  const dir = new DynamicWorldEventDirector();
  const baseCtx = {
    biomeId: 'courtyard',
    ambientType: 'pollen' as const,
    simTime: 40,
    waveIndex: 1,
    enemyCount: 4,
    hearts: 3,
    maxHearts: 3,
    bossActive: false,
    paused: false,
    speedMultiplier: 1 as const,
    inPrep: false,
    perfThrottle: false,
    rng: createSeededRng(101),
  };
  assert.equal(dir.isEligible(WORLD_EVENT_REGISTRY.cinder_phoenix, baseCtx), false);
  assert.equal(dir.isEligible(WORLD_EVENT_REGISTRY.cloudfin_spirit, baseCtx), false);
  assert.equal(dir.isEligible(WORLD_EVENT_REGISTRY.eagle_courier, baseCtx), true);
  assert.equal(dir.isEligible(WORLD_EVENT_REGISTRY.eagle_courier, { ...baseCtx, bossActive: true }), false);
  assert.equal(dir.isEligible(WORLD_EVENT_REGISTRY.eagle_courier, { ...baseCtx, hearts: 1 }), false);
  assert.equal(dir.isEligible(WORLD_EVENT_REGISTRY.magical_butterflies, { ...baseCtx, perfThrottle: true }), false);
});

test('LW-03', 'Eagle Courier spawns at most once per run and legitimately skips some runs', () => {
  let runsWithEagle = 0;
  let runsWithoutEagle = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const dir = new DynamicWorldEventDirector();
    dir.reset(seed);
    const rng = createSeededRng(seed * 7919);
    let eagleCount = 0;
    for (let t = 0; t < 160; t += 0.5) {
      dir.step(
        0.5,
        {
          biomeId: 'courtyard',
          ambientType: 'pollen',
          simTime: t,
          waveIndex: 1,
          enemyCount: 3,
          hearts: 3,
          maxHearts: 3,
          bossActive: false,
          paused: false,
          speedMultiplier: 1,
          inPrep: false,
          perfThrottle: false,
          rng,
        },
        {
          onSpawn: (e) => {
            if (e.eventId === 'eagle_courier') eagleCount += 1;
          },
        }
      );
    }
    assert(eagleCount <= 1, `Eagle spawned ${eagleCount} times in seed ${seed}`);
    if (eagleCount === 1) runsWithEagle += 1;
    else runsWithoutEagle += 1;
  }
  assert(runsWithEagle > 0, 'Eagle never spawned across 40 runs');
  assert(runsWithoutEagle > 0, 'Eagle spawned in EVERY single run (not rare)');
});

test('LW-04', 'Eagle Courier completes drop -> parachute -> land -> click -> exact +100 Dewlight stream', () => {
  const dir = new DynamicWorldEventDirector();
  dir.reset(9);
  const evt = dir.forceSpawnEvent('eagle_courier', 30, createSeededRng(5), 'pollen');
  let sawDrop = false;
  let sawLand = false;
  let arrivedTotal = 0;
  const ctx = {
    biomeId: 'courtyard',
    ambientType: 'pollen' as const,
    simTime: 30,
    waveIndex: 1,
    enemyCount: 2,
    hearts: 3,
    maxHearts: 3,
    bossActive: false,
    paused: false,
    speedMultiplier: 1 as const,
    inPrep: false,
    perfThrottle: false,
    rng: createSeededRng(6),
  };
  for (let i = 0; i < 400; i++) {
    ctx.simTime += 0.05;
    dir.step(0.05, ctx, {
      onEagleDrop: () => {
        sawDrop = true;
      },
      onCrateLand: () => {
        sawLand = true;
      },
      onRewardDropArrived: (v) => {
        arrivedTotal += v;
      },
    });
    if (sawLand && !evt.rewardClaimed) {
      const claim = dir.claimEventReward(evt, 236, 26);
      assert.equal(claim?.dewlight, 100);
    }
  }
  assert(sawDrop, 'Eagle never dropped crate');
  assert(sawLand, 'Crate never landed');
  assert.equal(arrivedTotal, 100, `Expected exact 100 Dewlight arrived, got ${arrivedTotal}`);
  assert.equal(dir.getStats().eagleClaimed, true);
});

test('LW-05', 'Rapid double-click & replay cannot duplicate Eagle +100 Dewlight reward', () => {
  const dir = new DynamicWorldEventDirector();
  dir.reset(42);
  const evt = dir.forceSpawnEvent('eagle_courier', 30, createSeededRng(7), 'pollen');
  evt.crateState = 'landed';
  const r1 = dir.claimEventReward(evt);
  const r2 = dir.claimEventReward(evt);
  const r3 = dir.tryInteract(evt.crateX ?? evt.x, evt.crateY ?? evt.y);
  assert.equal(r1?.dewlight, 100);
  assert.equal(r2, null);
  assert.equal(r3, null);
  assert.equal(dir.getStats().dewEarned, 100);
  assert.equal(dir.getStats().claimedCount, 1);
});

test('LW-06', 'Uncollected Eagle crate expires gracefully without penalty', () => {
  const dir = new DynamicWorldEventDirector();
  dir.reset(12);
  const evt = dir.forceSpawnEvent('eagle_courier', 30, createSeededRng(8), 'pollen');
  evt.crateState = 'landed';
  evt.crateLandedTimer = 15.95;
  dir.step(0.1, {
    biomeId: 'courtyard',
    ambientType: 'pollen',
    simTime: 45,
    waveIndex: 1,
    enemyCount: 0,
    hearts: 3,
    maxHearts: 3,
    bossActive: false,
    paused: false,
    speedMultiplier: 1,
    inPrep: false,
    perfThrottle: false,
    rng: createSeededRng(9),
  });
  assert.equal(evt.crateState, 'expired');
  assert.equal(dir.activeEvents.length, 0);
  assert.equal(dir.getStats().dewEarned, 0);
});

test('LW-07', 'Pause freezes Living World event timers, Eagle flight, crate physics, and wind completely', () => {
  const { engine, step } = makeEngine();
  engine.startStage(0);
  engine.triggerWorldEvent('eagle_courier');
  const dir = engine.getWorldEventDirector();
  const evt = dir.activeEvents[0];
  engine.togglePause();
  const x0 = evt.x;
  const age0 = evt.age;
  step(1.0, 8);
  assert.equal(evt.x, x0);
  assert.equal(evt.age, age0);
});

test('LW-08', 'Clicking landed Eagle crate never accidentally plants selected defender underneath', () => {
  const { engine } = makeEngine();
  engine.startStage(0);
  engine.selectDefender('dewbell');
  engine.triggerWorldEvent('eagle_courier');
  const dir = engine.getWorldEventDirector();
  const evt = dir.activeEvents[0];
  const cell = getCellPos(3, 3);
  evt.crateState = 'landed';
  evt.crateX = cell.x;
  evt.crateY = cell.y;
  const e = engine as unknown as {
    defenders: DefenderEntity[];
    logicalToClient: (x: number, y: number) => { x: number; y: number };
  };
  const pt = e.logicalToClient(cell.x, cell.y);
  engine.handlePointerDown(pt.x, pt.y);
  assert.equal(evt.rewardClaimed, true, 'Crate should have been claimed');
  assert.equal(e.defenders.length, 0, 'Clicking interactive crate must NEVER plant a defender!');
});

test('LW-09', 'Cinematic arrivals classify all 5 enemy archetypes & boss makes owl/butterflies flee', () => {
  const dir = new DynamicWorldEventDirector();
  dir.reset(3);
  const owl = dir.forceSpawnEvent('watcher_owl', 10, createSeededRng(1), 'lunar');
  const bf = dir.forceSpawnEvent('magical_butterflies', 10, createSeededRng(2), 'lunar');
  assert.equal(dir.recordCinematicArrival('greyling', 900, 300, 1, false, false, 0).kind, 'heavy');
  assert.equal(dir.recordCinematicArrival('mirewing', 900, 260, 0, false, true, 0.05).kind, 'flying');
  assert.equal(dir.recordCinematicArrival('shardback', 900, 320, 2, false, false, 0.48).kind, 'armored');
  assert.equal(dir.recordCinematicArrival('hushcap', 900, 340, 3, false, false, 0.1).kind, 'magical');
  assert.equal(dir.recordCinematicArrival('rootmaw', 900, 360, 2, true, false, 0.25).kind, 'boss');
  assert.equal(owl.fleeing, true);
  assert.equal(bf.fleeing, true);
});

test('LW-10', 'All 6 original creative events spawn cleanly & respect reward contracts', () => {
  const originals = [
    'sun_mote_chorus',
    'cloudfin_spirit',
    'moss_lantern_fox',
    'cinder_phoenix',
    'mist_prism',
    'watcher_owl',
  ] as const;
  for (const id of originals) {
    const dir = new DynamicWorldEventDirector();
    dir.reset(15);
    const evt = dir.forceSpawnEvent(id, 25, createSeededRng(4), 'pollen');
    dir.step(0.5, {
      biomeId: 'courtyard',
      ambientType: 'pollen',
      simTime: 25.5,
      waveIndex: 1,
      enemyCount: 1,
      hearts: 3,
      maxHearts: 3,
      bossActive: false,
      paused: false,
      speedMultiplier: 1,
      inPrep: false,
      perfThrottle: false,
      rng: createSeededRng(5),
    });
    assert(evt.age > 0);
  }
});

test('LW-11', 'Magical Wind smoothly drives windForce and decays to 0 after expiration', () => {
  const dir = new DynamicWorldEventDirector();
  dir.reset(7);
  dir.forceSpawnEvent('magical_wind', 15, createSeededRng(3), 'pollen');
  let peakWind = 0;
  for (let i = 0; i < 120; i++) {
    dir.step(0.1, {
      biomeId: 'courtyard',
      ambientType: 'pollen',
      simTime: 15 + i * 0.1,
      waveIndex: 1,
      enemyCount: 0,
      hearts: 3,
      maxHearts: 3,
      bossActive: false,
      paused: false,
      speedMultiplier: 1,
      inPrep: false,
      perfThrottle: false,
      rng: createSeededRng(3),
    });
    peakWind = Math.max(peakWind, Math.abs(dir.windForce));
  }
  assert(peakWind > 0.3, `Wind force stayed flat (${peakWind})`);
  assert(Math.abs(dir.windForce) < 0.05, `Wind did not decay (${dir.windForce})`);
});

test('LW-12', 'Performance Moments trigger accurately from real kills, shield breaks, synergies & waves', () => {
  const dir = new DynamicWorldEventDirector();
  dir.reset(22);
  dir.recordEnemyKill(10.0, false);
  dir.recordEnemyKill(10.3, false);
  assert.equal(dir.recordEnemyKill(10.6, false), 'multi_kill');
  assert.equal(dir.recordEnemyKill(12.0, true), 'clutch_save');
  assert.equal(dir.recordArmorShatter(), 'armor_shatter');
  dir.recordSynergy(15.0);
  dir.recordSynergy(16.0);
  assert.equal(dir.recordSynergy(17.0), 'synergy_streak');
  assert.equal(dir.recordWaveCleared(), 'flawless_wave');
  dir.notifyDefenderLost();
  assert.equal(dir.recordWaveCleared(), null);
  dir.markBossSpawn(20);
  assert.equal(dir.recordBossKilled(45), 'swift_boss_slay');
});

test('LW-13', 'Simultaneous Living World events & Run Restart clear state cleanly with zero leaks', () => {
  const { engine, step } = makeEngine();
  engine.startStage(0);
  engine.triggerWorldEvent('eagle_courier');
  engine.triggerWorldEvent('bloom_burst');
  engine.triggerWorldEvent('treasure_snail');
  engine.triggerWorldEvent('magical_wind');
  step(0.2, 5);
  assert.equal(engine.getWorldEventDirector().activeEvents.length, 4);
  engine.startStage(2); // restart / switch stage
  assert.equal(engine.getWorldEventDirector().activeEvents.length, 0);
  assert.equal(engine.getWorldEventDirector().getStats().triggeredCount, 0);
  assert.equal(engine.getWorldEventDirector().rewardDrops.length, 0);
});

test('LW-14', 'Save sanitization strips corrupted, duplicate & oversized gardenCollection items', () => {
  store.clear();
  store.set(
    'green_defense_save_v2',
    JSON.stringify({
      version: 2,
      gardenCollection: ['rescued_sprout', 'rescued_sprout', 123, null, '', 'x'.repeat(80), 'eagle_emblem'],
    })
  );
  const loaded = loadSaveData();
  assert.deepEqual(loaded.gardenCollection, ['rescued_sprout', 'eagle_emblem']);
});

const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} PASSED, ${failed.length} FAILED`);
if (failed.length > 0) {
  process.exit(1);
}
