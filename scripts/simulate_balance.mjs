import assert from 'node:assert/strict';

/**
 * Headless Green Defense QA Invariant & Economy Balance Simulation
 * Covers all 6 worlds, 10 guardians, 13 enemies (including 3 multi-phase bosses).
 * Run: node scripts/simulate_balance.mjs
 */

const DEFENDERS = {
  dewbell: { cost: 50, maxHp: 105, produceInterval: 20, produceAmount: 25, dps: 0 },
  thornlance: { cost: 90, maxHp: 125, damage: 46, interval: 1.35, armorPierce: 0.68 },
  embercup: { cost: 120, maxHp: 118, damage: 54, interval: 2.15, armorPierce: 0.15, splashRadius: 108 },
  barkshield: { cost: 95, maxHp: 620, mitigate: 0.24, silenceCut: 0.35, retaliate: 10 },
  mosskeeper: { cost: 100, maxHp: 158, damage: 24, interval: 1.9, armorPierce: 0.25, slowFactor: 0.48 },
  bloomweaver: { cost: 125, maxHp: 152, interval: 4.5, haste: 1.18, heal: 18, barrier: 26 },
  snaptrap: { cost: 110, maxHp: 220, damage: 38, interval: 2.8, armorPierce: 0.35, rootSec: 2.4 },
  voltfern: { cost: 145, maxHp: 135, damage: 44, interval: 1.85, armorPierce: 0.4, chainFalloff: 0.72 },
  sunspire: { cost: 165, maxHp: 150, damage: 64, interval: 2.1, armorPierce: 0.55, maxRamp: 1.6 },
  willowward: { cost: 135, maxHp: 190, interval: 5.2, wardMitigate: 0.18, heal: 28, barrier: 32 },
};

const ENEMIES = {
  greyling: { maxHp: 132, armor: 0.0, speed: 25, reward: 15 },
  mirewing: { maxHp: 118, armor: 0.05, speed: 31, airSpeed: 225, reward: 25 },
  shardback: { maxHp: 215, armor: 0.48, speed: 19, reward: 35 },
  hushcap: { maxHp: 168, armor: 0.1, speed: 21, reward: 30 },
  rootmaw: { maxHp: 560, armor: 0.25, speed: 14.5, reward: 65 },
  blightrunner: { maxHp: 95, armor: 0.0, speed: 48, reward: 20 },
  sporehex: { maxHp: 148, armor: 0.1, speed: 20, reward: 32 },
  shellmite: { maxHp: 240, armor: 0.58, speed: 17, reward: 38 },
  galewisp: { maxHp: 128, armor: 0.05, speed: 30, airSpeed: 165, reward: 30 },
  sootwarden: { maxHp: 265, armor: 0.32, speed: 18, reward: 40, shieldHp: 100 },
  cinderimp: { maxHp: 105, armor: 0.05, speed: 42, reward: 25 },
  vesperion: { maxHp: 780, armor: 0.3, speed: 15, reward: 95 },
  pyrecolossus: { maxHp: 1050, armor: 0.35, speed: 13.5, reward: 130 },
};

const STAGE_ECON = [
  { id: 'courtyard', startingDew: 350, waveRewards: [45, 70, 95, 130], totalHp: 1712 },
  { id: 'glasswater', startingDew: 375, waveRewards: [90, 120, 160, 200], totalHp: 2980 },
  { id: 'emberroot', startingDew: 400, waveRewards: [120, 195, 255, 315], totalHp: 4610 },
  { id: 'moonveil', startingDew: 425, waveRewards: [87, 132, 167, 185, 222], totalHp: 4850 },
  { id: 'sunken', startingDew: 460, waveRewards: [145, 185, 225, 220, 255], totalHp: 5620 },
  { id: 'ashen', startingDew: 500, waveRewards: [142, 203, 273, 240, 355], totalHp: 6950 },
];

function effectiveDamage(raw, armor, pierce, guard = false) {
  const effArmor = armor * (1 - pierce);
  const guardMult = guard && pierce < 0.5 ? 0.8 : 1;
  return raw * (1 - effArmor) * guardMult;
}

// 1. Exact QA math invariants (original + expansion)
const thornVsShardback = effectiveDamage(
  DEFENDERS.thornlance.damage,
  ENEMIES.shardback.armor,
  DEFENDERS.thornlance.armorPierce
);
assert(
  Math.abs(thornVsShardback - 38.9344) < 1e-4,
  `Expected Thornlance vs Shardback = 38.9344, got ${thornVsShardback}`
);

const barkSilence = 4.0 * (1 - DEFENDERS.barkshield.silenceCut);
assert(Math.abs(barkSilence - 2.6) < 1e-4, `Expected Barkshield silence = 2.6s, got ${barkSilence}`);

const emberVsSlowedSteam = effectiveDamage(
  DEFENDERS.embercup.damage * 1.35,
  ENEMIES.greyling.armor,
  DEFENDERS.embercup.armorPierce
);
assert(
  Math.abs(emberVsSlowedSteam - 72.9) < 1e-4,
  `Expected Embercup Steam Burst = 72.9, got ${emberVsSlowedSteam}`
);

const formationReduction = effectiveDamage(54, 0, 0.15, true);
assert(Math.abs(formationReduction - 43.2) < 1e-4, `Expected Formation Guard reduction = 43.2`);

const rootmawPhase3Dmg = effectiveDamage(DEFENDERS.thornlance.damage, 0.12, DEFENDERS.thornlance.armorPierce);
assert(rootmawPhase3Dmg > effectiveDamage(DEFENDERS.thornlance.damage, 0.25, DEFENDERS.thornlance.armorPierce));

const voltChainTotal =
  DEFENDERS.voltfern.damage *
  (1 + DEFENDERS.voltfern.chainFalloff + DEFENDERS.voltfern.chainFalloff ** 2);
assert(Math.abs(voltChainTotal - 98.4896) < 1e-3, `Expected Voltfern 3-target chain = 98.49, got ${voltChainTotal}`);

const sunspireMaxVsPyreP1 = effectiveDamage(
  DEFENDERS.sunspire.damage * DEFENDERS.sunspire.maxRamp,
  ENEMIES.pyrecolossus.armor,
  DEFENDERS.sunspire.armorPierce
);
assert(sunspireMaxVsPyreP1 > 80, `Expected Sunspire max-stack vs Pyrecolossus > 80, got ${sunspireMaxVsPyreP1}`);

const sunspireMaxVsVesperionP3 = effectiveDamage(
  DEFENDERS.sunspire.damage * DEFENDERS.sunspire.maxRamp,
  0.1,
  DEFENDERS.sunspire.armorPierce
);
assert(sunspireMaxVsVesperionP3 > 95, `Expected Sunspire max-stack vs Vesperion P3 > 95`);

const willowWardDmg = 50 * (1 - DEFENDERS.willowward.wardMitigate);
assert(Math.abs(willowWardDmg - 41) < 1e-4, `Expected Willowward mitigated hit = 41`);

const snaptrapVsShellmite = effectiveDamage(
  DEFENDERS.snaptrap.damage,
  ENEMIES.shellmite.armor,
  DEFENDERS.snaptrap.armorPierce
);
assert(snaptrapVsShellmite > 20, `Expected Snaptrap vs Shellmite > 20`);

console.log('PASS: All 10 combat/QA math invariants verified.');
console.log(`  - Thornlance vs Shardback: ${thornVsShardback.toFixed(4)} (expected 38.9344)`);
console.log(`  - Barkshield Silence: ${barkSilence.toFixed(1)}s (expected 2.6s)`);
console.log(`  - Embercup Steam Burst (+35%): ${emberVsSlowedSteam.toFixed(1)}`);
console.log(`  - Formation Guard vs Embercup: ${formationReduction.toFixed(1)} (-20% non-pierce)`);
console.log(`  - Thornlance vs Rootmaw P3 cracked armor: ${rootmawPhase3Dmg.toFixed(2)}`);
console.log(`  - Voltfern 3-target chain raw total: ${voltChainTotal.toFixed(2)}`);
console.log(`  - Sunspire max-ramp vs Pyrecolossus P1: ${sunspireMaxVsPyreP1.toFixed(2)}`);
console.log(`  - Sunspire max-ramp vs Vesperion P3: ${sunspireMaxVsVesperionP3.toFixed(2)}`);
console.log(`  - Willowward ward (-18% of 50): ${willowWardDmg.toFixed(1)}`);
console.log(`  - Snaptrap vs Shellmite (58% armor): ${snaptrapVsShellmite.toFixed(2)}`);

// 2. Multi-strategy Economy & DPS Viability Simulation across all 6 worlds
const strategies = [
  { name: 'Classic Balanced', dewbells: 1, thorn: 2, ember: 1, bark: 1, moss: 1, bloom: 0, snap: 0, volt: 0, sun: 0, willow: 0 },
  { name: 'Steam Combo Control', dewbells: 1, thorn: 1, ember: 2, bark: 1, moss: 2, bloom: 1, snap: 0, volt: 0, sun: 0, willow: 0 },
  { name: 'Storm & Snare Guard', dewbells: 2, thorn: 1, ember: 1, bark: 0, moss: 1, bloom: 0, snap: 2, volt: 2, sun: 0, willow: 1 },
  { name: 'Boss Slayer Solar', dewbells: 2, thorn: 1, ember: 1, bark: 1, moss: 1, bloom: 1, snap: 1, volt: 1, sun: 2, willow: 1 },
];

for (const st of STAGE_ECON) {
  const durationSec = st.waveRewards.length >= 5 ? 195 : 155;
  console.log(`\nStage: ${st.id} (Start Dew: ${st.startingDew}, Total Enemy HP: ${st.totalHp})`);
  for (const strat of strategies) {
    const dewIncome =
      st.startingDew +
      st.waveRewards.reduce((a, b) => a + b, 0) +
      strat.dewbells * Math.floor(durationSec / 20) * 25;
    const totalCost =
      strat.dewbells * DEFENDERS.dewbell.cost +
      strat.thorn * DEFENDERS.thornlance.cost +
      strat.ember * DEFENDERS.embercup.cost +
      strat.bark * DEFENDERS.barkshield.cost +
      strat.moss * DEFENDERS.mosskeeper.cost +
      strat.bloom * DEFENDERS.bloomweaver.cost +
      strat.snap * DEFENDERS.snaptrap.cost +
      strat.volt * DEFENDERS.voltfern.cost +
      strat.sun * DEFENDERS.sunspire.cost +
      strat.willow * DEFENDERS.willowward.cost;

    const haste = strat.bloom > 0 ? 1.18 : 1;
    const estDps =
      (strat.thorn * (46 / 1.35) +
        strat.ember * (54 / 2.15) * (strat.moss > 0 ? 1.35 : 1) * 1.25 +
        strat.moss * (24 / 1.9) +
        strat.snap * (38 / 2.8) +
        strat.volt * (voltChainTotal / 1.85) * 0.72 +
        strat.sun * (64 * 1.32 / 2.1)) *
      haste;
    const dmgBudget = estDps * (st.waveRewards.length >= 5 ? 105 : 88);
    const econOk = dewIncome >= totalCost;
    const dpsOk = dmgBudget >= st.totalHp;
    console.log(
      `  - ${strat.name.padEnd(22)} | Dew: ${dewIncome}/${totalCost} (${econOk ? 'OK' : 'TIGHT'}) | DPS Est: ${estDps.toFixed(1)} | Budget: ${Math.round(dmgBudget)}/${st.totalHp} (${dpsOk ? 'WIN' : 'HARD'})`
    );
  }
}

// 3. Full Offensive Plant x Enemy Matrix (effective DPS, TTK, cost efficiency per 100 Dewlight)
console.log('\n=== OFFENSIVE PLANT x ENEMY MATRIX (Effective DPS / TTK in sec) ===');
const offensiveIds = ['thornlance', 'embercup', 'mosskeeper', 'snaptrap', 'voltfern', 'sunspire'];
const enemyIds = Object.keys(ENEMIES);
console.log('Plant (Cost)'.padEnd(18) + ' | ' + enemyIds.slice(0, 7).map((id) => id.slice(0, 8).padEnd(9)).join(' | '));
for (const pid of offensiveIds) {
  const p = DEFENDERS[pid];
  const cols = enemyIds.slice(0, 7).map((eid) => {
    const e = ENEMIES[eid];
    const effDmg = effectiveDamage(p.damage * (pid === 'sunspire' ? 1.3 : 1), e.armor, p.armorPierce);
    const dps = effDmg / p.interval;
    const ttk = (e.maxHp + (e.shieldHp || 0)) / dps;
    return `${dps.toFixed(0)}/${ttk.toFixed(1)}s`.padEnd(9);
  });
  console.log(`${pid} (${p.cost})`.padEnd(18) + ' | ' + cols.join(' | '));
}

console.log('\n' + 'Plant (Cost)'.padEnd(18) + ' | ' + enemyIds.slice(7).map((id) => id.slice(0, 8).padEnd(9)).join(' | '));
for (const pid of offensiveIds) {
  const p = DEFENDERS[pid];
  const cols = enemyIds.slice(7).map((eid) => {
    const e = ENEMIES[eid];
    const effDmg = effectiveDamage(p.damage * (pid === 'sunspire' ? 1.3 : 1), e.armor, p.armorPierce);
    const dps = effDmg / p.interval;
    const ttk = (e.maxHp + (e.shieldHp || 0)) / dps;
    return `${dps.toFixed(0)}/${ttk.toFixed(1)}s`.padEnd(9);
  });
  console.log(`${pid} (${p.cost})`.padEnd(18) + ' | ' + cols.join(' | '));
}

// 4. Cost Efficiency & Enemy Threat Profiles
console.log('\n=== COST EFFICIENCY (Single-Target Raw DPS per 100 Dewlight) ===');
for (const pid of offensiveIds) {
  const p = DEFENDERS[pid];
  const rawDps = p.damage / p.interval;
  const effPer100 = (rawDps / p.cost) * 100;
  console.log(
    `  - ${pid.padEnd(12)} | Cost: ${String(p.cost).padEnd(4)} | RawDPS: ${rawDps.toFixed(1).padEnd(5)} | DPS/100Dew: ${effPer100.toFixed(1).padEnd(5)} | Pierce: ${Math.round(p.armorPierce * 100)}%`
  );
}

console.log('\n=== ENEMY THREAT PROFILES (Effective HP vs 0% Pierce, Walk Time across 1030px lane) ===');
for (const eid of enemyIds) {
  const e = ENEMIES[eid];
  const ehp = (e.maxHp + (e.shieldHp || 0)) / (1 - e.armor);
  const walkSec = 1030 / e.speed;
  const threat = Math.round((ehp / walkSec) * 10) / 10;
  console.log(
    `  - ${eid.padEnd(13)} | HP: ${String(e.maxHp).padEnd(4)} | Shd: ${String(e.shieldHp || 0).padEnd(3)} | Armor: ${String(Math.round(e.armor * 100) + '%').padEnd(4)} | EHP: ${String(Math.round(ehp)).padEnd(4)} | Walk: ${walkSec.toFixed(1).padEnd(4)}s | Threat: ${threat}`
  );
}

console.log('\nPASS: All 6-world expansion balance simulation & 10x13 matrix completed.');

