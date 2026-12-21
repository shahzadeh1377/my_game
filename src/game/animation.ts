import { AnimClip } from './types';

export type DefenderAnimState =
  | 'idle'
  | 'alert'
  | 'anticipation'
  | 'attack'
  | 'recovery'
  | 'special'
  | 'hit'
  | 'critical'
  | 'death';

export type EnemyAnimState =
  | 'enter'
  | 'walk'
  | 'stop'
  | 'alert'
  | 'telegraph'
  | 'attack'
  | 'hit'
  | 'death';

export interface AttackEnvelope {
  /** -1..0 during wind-up anticipation, 0..+1 during strike extension, settling back to 0 */
  impulse: number;
  /** Subtle squash/stretch multiplier derived from asymmetric timing */
  scaleX: number;
  scaleY: number;
  /** Normalized phase within clip */
  phase: 'anticipation' | 'strike' | 'recovery' | 'none';
}

export const ENEMY_ENTER_DURATION = 0.45;

/**
 * Resolve rich defender animation state from combat flags without altering gameplay timers.
 */
export function resolveDefenderAnimState(
  clip: AnimClip,
  clipTime: number,
  clipDuration: number,
  alert: boolean,
  critical: boolean
): DefenderAnimState {
  if (clip === 'death') return 'death';
  if (clip === 'hit') return 'hit';
  if (clip === 'special') return 'special';
  if (clip === 'attack') {
    const p = Math.max(0, Math.min(1, clipTime / Math.max(0.05, clipDuration)));
    if (p < 0.28) return 'anticipation';
    if (p < 0.56) return 'attack';
    return 'recovery';
  }
  if (critical) return 'critical';
  if (alert) return 'alert';
  return 'idle';
}

/**
 * Resolve rich enemy animation state from spawn age, status flags, and combat clip.
 */
export function resolveEnemyAnimState(
  clip: AnimClip,
  spawnAge: number,
  rooted: boolean,
  telegraphing: boolean,
  bossRoaring: boolean
): EnemyAnimState {
  if (clip === 'death') return 'death';
  if (clip === 'hit') return 'hit';
  if (bossRoaring || telegraphing || clip === 'special') return 'telegraph';
  if (clip === 'attack') return 'attack';
  if (spawnAge < ENEMY_ENTER_DURATION) return 'enter';
  if (rooted) return 'stop';
  return 'walk';
}

/**
 * Asymmetric anticipation -> snap strike -> weighty follow-through envelope.
 * Replaces symmetric sine loops so attacks feel physical and weighted.
 */
export function computeAttackEnvelope(clip: AnimClip, clipTime: number, clipDuration: number): AttackEnvelope {
  if (clip !== 'attack' && clip !== 'special') {
    return { impulse: 0, scaleX: 1, scaleY: 1, phase: 'none' };
  }
  const p = Math.max(0, Math.min(1, clipTime / Math.max(0.05, clipDuration)));
  if (p < 0.28) {
    // Wind-up pull back + compression
    const t = p / 0.28;
    const ease = t * t;
    return {
      impulse: -0.38 * ease,
      scaleX: 1 - 0.05 * ease,
      scaleY: 1 + 0.05 * ease,
      phase: 'anticipation',
    };
  }
  if (p < 0.56) {
    // Crisp strike snap forward
    const t = (p - 0.28) / 0.28;
    const snap = 1 - Math.pow(1 - t, 3);
    return {
      impulse: -0.38 + snap * 1.38,
      scaleX: 0.95 + snap * 0.14,
      scaleY: 1.05 - snap * 0.11,
      phase: 'strike',
    };
  }
  // Elastic settle back to idle stance
  const t = (p - 0.56) / 0.44;
  const settle = Math.pow(1 - t, 2);
  return {
    impulse: settle * Math.cos(t * Math.PI * 0.7),
    scaleX: 1 + settle * 0.09,
    scaleY: 1 - settle * 0.06,
    phase: 'recovery',
  };
}

/**
 * Computes damped hit shudder offset & micro tilt.
 */
export function computeHitReaction(clip: AnimClip, clipTime: number, clipDuration: number, magnitude = 7): number {
  if (clip !== 'hit') return 0;
  const p = Math.max(0, Math.min(1, clipTime / Math.max(0.05, clipDuration)));
  return Math.sin(p * Math.PI * 3.8) * (1 - p) * magnitude;
}

/**
 * Computes smooth entrance alpha (0 -> 1) and lateral stride offset for newly spawned enemies.
 */
export function computeEnterProgress(spawnAge: number): { alpha: number; offsetX: number; scaleMul: number } {
  if (spawnAge >= ENEMY_ENTER_DURATION) {
    return { alpha: 1, offsetX: 0, scaleMul: 1 };
  }
  const t = Math.max(0, spawnAge / ENEMY_ENTER_DURATION);
  const easeOut = 1 - Math.pow(1 - t, 3);
  return {
    alpha: Math.min(1, 0.2 + easeOut * 0.8),
    offsetX: (1 - easeOut) * 32,
    scaleMul: 0.92 + easeOut * 0.08,
  };
}
