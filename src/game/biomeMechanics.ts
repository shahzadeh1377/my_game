import { COLS, LANES, LOGICAL_WIDTH, getCellPos, getLaneScale, getLaneY } from './data';
import type { LocalizedText, StageAmbientType } from './types';

export type BiomePhase = 'idle' | 'warning' | 'active';

export interface BiomeRootNode {
  lane: number;
  col: number;
  x: number;
  y: number;
  owner: 'player' | 'boss' | 'neutral';
  charge: number; // 0..1
}

export interface BiomeState {
  stageId: string;
  ambientType: StageAmbientType;
  phase: BiomePhase;
  timer: number;
  cycleTimer: number;
  cycleDuration: number;
  activeLanes: number[];
  warningProgress: number; // 0..1 during warning
  floodLevel: number; // 0..1 visual water height for sunken
  solarAngle: number; // rotating courtyard sunbeam lane focus
  rootNodes: BiomeRootNode[]; // ashen root network nodes
  activations: number; // analytics counter
  lastPulseTime: number;
}

export interface BiomeMeta {
  id: string;
  title: LocalizedText;
  shortRule: LocalizedText;
  accent: string;
}

export const BIOME_META: Record<string, BiomeMeta> = {
  courtyard: {
    id: 'courtyard',
    title: { fa: 'چرخه نور خورشید', en: 'Solar Energy' },
    shortRule: {
      fa: 'مسیر طلایی: +۲۰٪ سرعت حمله و +۲۵٪ شبنم ندای شبنم.',
      en: 'Sunlit lane: +20% attack speed & +25% Dewbell yield.',
    },
    accent: '#ffe078',
  },
  glasswater: {
    id: 'glasswater',
    title: { fa: 'جریان آب گلخانه', en: 'Water Flow' },
    shortRule: {
      fa: 'موج رطوبت دشمنان را -۱۸٪ کند کرده و خزه‌بان را تقویت می‌کند.',
      en: 'Tidal mist slows enemies (-18%) and empowers Mosskeeper.',
    },
    accent: '#66f0e4',
  },
  emberroot: {
    id: 'emberroot',
    title: { fa: 'فوران حرارتی', en: 'Thermal Hazards' },
    shortRule: {
      fa: 'پس از هشدار سرخ، مسیر آتش می‌گیرد: دشمنان می‌سوزند؛ سپرپوست/بیدپناه گیاه را حفظ می‌کند.',
      en: 'Telegraphed fissure erupts: burns enemies heavily; warded plants stay safe.',
    },
    accent: '#ff8a48',
  },
  moonveil: {
    id: 'moonveil',
    title: { fa: 'مه ماهتابی', en: 'Lunar Mist' },
    shortRule: {
      fa: 'در مه، برد تیرهای معمولی -۱۸٪ است اما سرخس‌رعد و برج‌آفتاب +۲۰٪ قوی‌ترند.',
      en: 'Mist trims standard range (-18%) while Voltfern/Sunspire surge (+20%).',
    },
    accent: '#7cd8ff',
  },
  sunken: {
    id: 'sunken',
    title: { fa: 'مد و جزر معبد', en: 'Flood Mechanics' },
    shortRule: {
      fa: 'سیلاب دوره‌ای دشمنان زره‌دار را -۲۸٪ کند و صاعقه سرخس‌رعد را +۲۵٪ رسانا می‌کند.',
      en: 'Periodic flood slows armored foes (-28%) & boosts Voltfern lightning (+25%).',
    },
    accent: '#4ae6c8',
  },
  ashen: {
    id: 'ashen',
    title: { fa: 'خاکستر و شبکه ریشه', en: 'Ashfall & Root Network' },
    shortRule: {
      fa: 'کاشت نزدیک گره‌های نورانی ریشه، +۱۵٪ سرعت و ترمیم آرام می‌دهد.',
      en: 'Defenders near glowing root nodes gain +15% haste & slow regeneration.',
    },
    accent: '#ffad5e',
  },
};

export function createInitialBiomeState(stageId: string, ambientType: StageAmbientType): BiomeState {
  const rootNodes: BiomeRootNode[] =
    stageId === 'ashen'
      ? [
          { lane: 1, col: 2, ...getCellPos(1, 2), owner: 'neutral', charge: 0.4 },
          { lane: 2, col: 4, ...getCellPos(2, 4), owner: 'neutral', charge: 0.4 },
          { lane: 3, col: 2, ...getCellPos(3, 2), owner: 'neutral', charge: 0.4 },
        ]
      : [];

  return {
    stageId,
    ambientType,
    phase: stageId === 'courtyard' ? 'active' : 'idle',
    timer: stageId === 'courtyard' ? 11 : 0,
    cycleTimer: stageId === 'courtyard' ? 0 : 9,
    cycleDuration: stageId === 'emberroot' ? 16 : stageId === 'sunken' ? 18 : 14,
    activeLanes: stageId === 'courtyard' ? [2] : [],
    warningProgress: 0,
    floodLevel: 0,
    solarAngle: 0,
    rootNodes,
    activations: stageId === 'courtyard' ? 1 : 0,
    lastPulseTime: 0,
  };
}

export interface BiomeTickOutcome {
  eruptedLanes: number[]; // emberroot thermal hazard fires now
  floodStarted: boolean;
  solarShifted: boolean;
  ashPulse: boolean;
}

export function stepBiomeMechanics(
  state: BiomeState,
  dt: number,
  rng: () => number,
  simTime: number
): BiomeTickOutcome {
  const outcome: BiomeTickOutcome = {
    eruptedLanes: [],
    floodStarted: false,
    solarShifted: false,
    ashPulse: false,
  };

  // Courtyard: continuously rotating Solar Energy lane highlight (always strategic!)
  if (state.stageId === 'courtyard') {
    state.solarAngle += dt * 0.4;
    state.timer -= dt;
    if (state.timer <= 0) {
      const current = state.activeLanes[0] ?? 2;
      const next = (current + 1 + Math.floor(rng() * 2)) % LANES;
      state.activeLanes = [next];
      state.timer = 11.5;
      state.phase = 'active';
      state.activations += 1;
      outcome.solarShifted = true;
    }
    return outcome;
  }

  // Ashen Bloomlands: persistent glowing Root Network + periodic Ashfall breeze
  if (state.stageId === 'ashen') {
    state.cycleTimer -= dt;
    if (state.cycleTimer <= 0) {
      if (state.phase === 'idle') {
        state.phase = 'warning';
        state.cycleTimer = 2.2;
        state.timer = 2.2;
        state.warningProgress = 0;
        const lane = Math.floor(rng() * LANES);
        state.activeLanes =
          lane >= LANES - 1 ? [LANES - 2, LANES - 1] : [lane, lane + 1];
      } else if (state.phase === 'warning') {
        state.phase = 'active';
        state.cycleTimer = 7.5;
        state.timer = 7.5;
        state.activations += 1;
        outcome.ashPulse = true;
      } else {
        state.phase = 'idle';
        state.cycleTimer = 11;
        state.timer = 11;
        state.activeLanes = [];
      }
    } else {
      state.timer = state.cycleTimer;
    }
    if (state.phase === 'warning') {
      state.warningProgress = Math.max(0, Math.min(1, 1 - state.cycleTimer / 2.2));
    }
    state.lastPulseTime = simTime;
    return outcome;
  }

  // Sunken Temple: smooth Flood Tide cycle (idle -> warning -> active flood -> recede)
  if (state.stageId === 'sunken') {
    state.cycleTimer -= dt;
    if (state.cycleTimer <= 0) {
      if (state.phase === 'idle') {
        state.phase = 'warning';
        state.cycleTimer = 2.6;
        state.warningProgress = 0;
        state.activeLanes = [0, 1, 2, 3, 4];
      } else if (state.phase === 'warning') {
        state.phase = 'active';
        state.cycleTimer = 8.0;
        state.activations += 1;
        outcome.floodStarted = true;
      } else {
        state.phase = 'idle';
        state.cycleTimer = 12.0;
        state.activeLanes = [];
      }
    }
    if (state.phase === 'warning') {
      state.warningProgress = Math.min(1, 1 - state.cycleTimer / 2.6);
      state.floodLevel = Math.max(state.floodLevel, state.warningProgress * 0.25);
    } else if (state.phase === 'active') {
      state.floodLevel = Math.min(1, state.floodLevel + dt * 1.4);
    } else {
      state.floodLevel = Math.max(0, state.floodLevel - dt * 0.85);
    }
    return outcome;
  }

  // Emberroot: telegraphed 2.6s Thermal Fissure hazard eruption
  if (state.stageId === 'emberroot') {
    state.cycleTimer -= dt;
    if (state.cycleTimer <= 0) {
      if (state.phase === 'idle') {
        state.phase = 'warning';
        state.cycleTimer = 2.6;
        state.warningProgress = 0;
        const laneA = Math.floor(rng() * LANES);
        state.activeLanes = [laneA];
      } else if (state.phase === 'warning') {
        state.phase = 'active';
        state.cycleTimer = 1.6;
        state.activations += 1;
        outcome.eruptedLanes = [...state.activeLanes];
      } else {
        state.phase = 'idle';
        state.cycleTimer = 11.5;
        state.activeLanes = [];
      }
    }
    if (state.phase === 'warning') {
      state.warningProgress = Math.min(1, 1 - state.cycleTimer / 2.6);
    }
    return outcome;
  }

  // Glasswater & Moonveil: rhythmic 2-lane mist / water current windows
  state.cycleTimer -= dt;
  if (state.cycleTimer <= 0) {
    if (state.phase === 'idle') {
      state.phase = 'warning';
      state.cycleTimer = 2.0;
      state.warningProgress = 0;
      const start = Math.floor(rng() * (LANES - 1));
      state.activeLanes = [start, start + 1];
    } else if (state.phase === 'warning') {
      state.phase = 'active';
      state.cycleTimer = 8.5;
      state.activations += 1;
    } else {
      state.phase = 'idle';
      state.cycleTimer = 10.5;
      state.activeLanes = [];
    }
  }
  if (state.phase === 'warning') {
    state.warningProgress = Math.min(1, 1 - state.cycleTimer / 2.0);
  }
  return outcome;
}

export function isLaneInBiomeEffect(state: BiomeState, lane: number): boolean {
  return state.phase === 'active' && state.activeLanes.includes(lane);
}

export function isNearAshenRootNode(state: BiomeState, lane: number, col: number): BiomeRootNode | null {
  if (state.stageId !== 'ashen' || state.rootNodes.length === 0) return null;
  for (const node of state.rootNodes) {
    if (Math.abs(node.lane - lane) <= 1 && Math.abs(node.col - col) <= 1) {
      return node;
    }
  }
  return null;
}

export function renderBiomeOverlay(
  ctx: CanvasRenderingContext2D,
  state: BiomeState,
  simTime: number
): void {
  // 1. Ashen Bloomlands: render persistent glowing root nodes even when idle
  if (state.stageId === 'ashen') {
    for (const node of state.rootNodes) {
      const s = getLaneScale(node.lane);
      const pulse = 0.72 + Math.sin(simTime * 3.1 + node.lane) * 0.24;
      ctx.save();
      const grad = ctx.createRadialGradient(node.x, node.y, 4 * s, node.x, node.y, 58 * s);
      if (node.owner === 'player') {
        grad.addColorStop(0, `rgba(255, 200, 102, ${0.34 * pulse})`);
        grad.addColorStop(0.6, `rgba(255, 130, 56, ${0.14 * pulse})`);
        grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      } else {
        grad.addColorStop(0, `rgba(210, 145, 255, ${0.24 * pulse})`);
        grad.addColorStop(1, 'rgba(180, 90, 220, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(node.x, node.y, 58 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle =
        node.owner === 'player'
          ? `rgba(255, 214, 118, ${0.65 * pulse})`
          : `rgba(220, 175, 255, ${0.42 * pulse})`;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.ellipse(node.x, node.y, 44 * s, 19 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Sunken Temple: translucent rising water tide band across entire arena
  if (state.stageId === 'sunken' && state.floodLevel > 0.02) {
    ctx.save();
    const alpha = state.floodLevel * (state.phase === 'warning' ? 0.16 : 0.24);
    const waveOffset = Math.sin(simTime * 2.4) * 14;
    const grad = ctx.createLinearGradient(0, 210, 0, 620);
    grad.addColorStop(0, `rgba(74, 230, 200, ${alpha * 0.25})`);
    grad.addColorStop(0.5, `rgba(42, 195, 185, ${alpha * 0.85})`);
    grad.addColorStop(1, `rgba(18, 128, 145, ${alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(150, 215, LOGICAL_WIDTH - 240, 395);

    ctx.strokeStyle = `rgba(165, 255, 240, ${state.floodLevel * 0.36})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const y = 250 + i * 88;
      ctx.beginPath();
      ctx.moveTo(190, y + waveOffset * (i % 2 === 0 ? 0.5 : -0.5));
      ctx.bezierCurveTo(460, y - 16, 780, y + 16, 1140, y - waveOffset * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (state.phase === 'idle' || state.activeLanes.length === 0) return;

  // 3. Per-lane biome visual bands (warning telegraph vs active effect)
  for (const lane of state.activeLanes) {
    const y = getLaneY(lane);
    const s = getLaneScale(lane);
    const h = (state.phase === 'warning' ? 50 : 58) * s;
    const pulse = 0.7 + Math.sin(simTime * (state.phase === 'warning' ? 12 : 4.2)) * 0.28;

    ctx.save();
    let rgb = '255, 224, 120';
    if (state.stageId === 'glasswater') rgb = '102, 240, 228';
    else if (state.stageId === 'emberroot') rgb = state.phase === 'warning' ? '255, 82, 48' : '255, 152, 52';
    else if (state.stageId === 'moonveil') rgb = '128, 198, 255';
    else if (state.stageId === 'sunken') rgb = '74, 230, 200';
    else if (state.stageId === 'ashen') rgb = '255, 156, 92';

    const grad = ctx.createLinearGradient(195, y, 1185, y);
    const baseAlpha =
      state.phase === 'warning'
        ? 0.08 + state.warningProgress * 0.2
        : state.stageId === 'courtyard'
        ? 0.14
        : 0.18;
    grad.addColorStop(0, `rgba(${rgb}, 0)`);
    grad.addColorStop(0.14, `rgba(${rgb}, ${baseAlpha * pulse})`);
    grad.addColorStop(0.86, `rgba(${rgb}, ${baseAlpha * pulse})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(195, y - h * 0.56, 990, h, 24);
    ctx.fill();

    // Clear telegraph border for hazardous Emberroot fissures or incoming Flood/Mist
    if (state.phase === 'warning') {
      ctx.strokeStyle = `rgba(${rgb}, ${0.42 + state.warningProgress * 0.45})`;
      ctx.lineWidth = 2.2 * s;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -simTime * 48;
      ctx.beginPath();
      ctx.roundRect(215, y - h * 0.5, 950, h * 0.88, 20);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Courtyard golden diagonal sunbeams
    if (state.stageId === 'courtyard' && state.phase === 'active') {
      const sunGrad = ctx.createLinearGradient(340, 120, 760, y + 32);
      sunGrad.addColorStop(0, 'rgba(255, 244, 170, 0.18)');
      sunGrad.addColorStop(1, 'rgba(255, 224, 110, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.moveTo(260, 110);
      ctx.lineTo(540, 110);
      ctx.lineTo(960, y + 24);
      ctx.lineTo(520, y + 24);
      ctx.closePath();
      ctx.fill();
    }

    // Flowing directional chevrons for Glasswater Water Flow
    if (state.stageId === 'glasswater' && state.phase === 'active') {
      ctx.strokeStyle = `rgba(175, 255, 248, ${0.42 * pulse})`;
      ctx.lineWidth = 2;
      const shift = (simTime * 90) % 120;
      for (let x = 250 + shift; x < 1130; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 10);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x - 10, y + 10);
        ctx.stroke();
      }
    }

    // Ground fissure magma glow marks for Emberroot
    if (state.stageId === 'emberroot') {
      for (let c = 1; c < COLS; c += 2) {
        const pos = getCellPos(lane, c);
        ctx.strokeStyle = `rgba(255, ${state.phase === 'warning' ? 110 : 210}, 70, ${0.55 * pulse})`;
        ctx.lineWidth = state.phase === 'warning' ? 2.1 : 3.2;
        ctx.beginPath();
        ctx.moveTo(pos.x - 18, pos.y + 4);
        ctx.lineTo(pos.x - 4, pos.y - 4);
        ctx.lineTo(pos.x + 12, pos.y + 6);
        ctx.lineTo(pos.x + 24, pos.y - 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
