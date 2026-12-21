import type { AudioSettings, StageAmbientType } from './types';

type StageTheme = StageAmbientType;
export type MusicIntensityState =
  | 'calm'
  | 'wave'
  | 'intense'
  | 'boss_approach'
  | 'boss_p1'
  | 'boss_p2'
  | 'boss_p3'
  | 'critical';

/**
 * Pure procedural Web Audio API sound & adaptive multi-state music engine.
 * License: Original synthesis generated at runtime (zero external audio files, 100% offline-safe).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStepMs = 0;
  private noteIndex = 0;
  private stageTheme: StageTheme = 'pollen';
  private bossMode = false;
  private musicState: MusicIntensityState = 'calm';
  private activeVoices = 0;
  private readonly maxVoices = 28;

  private settings: AudioSettings = {
    soundEnabled: true,
    musicEnabled: true,
    sfxEnabled: true,
    masterVolume: 0.85,
    musicVolume: 0.65,
    sfxVolume: 0.9,
    reducedMotion: false,
    screenShake: true,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.soundEnabled ? this.settings.masterVolume : 0;
    const music = this.settings.musicEnabled ? this.settings.musicVolume : 0;
    const sfx = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.musicGain.gain.setTargetAtTime(music, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(sfx, now, 0.02);
  }

  public unlock(): void {
    this.ensureContext();
    if (this.settings.soundEnabled && this.settings.musicEnabled) {
      this.startMusicLoop();
    }
  }

  public setSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.syncGains();
    if (this.settings.soundEnabled && this.settings.musicEnabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  public setMusicTheme(theme: StageTheme, bossMode = false): void {
    const nextState: MusicIntensityState = bossMode
      ? this.musicState.startsWith('boss_')
        ? this.musicState
        : 'boss_p1'
      : this.musicState.startsWith('boss_')
      ? 'wave'
      : this.musicState;
    const changed =
      this.stageTheme !== theme || this.bossMode !== bossMode || this.musicState !== nextState;
    this.stageTheme = theme;
    this.bossMode = bossMode;
    this.musicState = nextState;
    if (changed && this.musicTimer !== null) {
      this.stopMusicLoop();
      if (this.settings.soundEnabled && this.settings.musicEnabled) {
        this.startMusicLoop();
      }
    }
  }

  public setMusicState(state: MusicIntensityState): void {
    if (this.musicState === state) return;
    const prevBoss = this.bossMode;
    const prevMs = this.musicStepMs;
    this.musicState = state;
    this.bossMode = state.startsWith('boss_');
    if (this.musicTimer !== null && (prevBoss !== this.bossMode || prevMs !== this.computeStepMs())) {
      this.stopMusicLoop();
      if (this.settings.soundEnabled && this.settings.musicEnabled) {
        this.startMusicLoop();
      }
    }
  }

  private computeStepMs(): number {
    const base: Record<StageTheme, number> = {
      pollen: 660,
      mist: 620,
      ember: 560,
      lunar: 720,
      aqua: 600,
      ash: 540,
    };
    const tempoFactor =
      this.musicState === 'boss_p3'
        ? 0.58
        : this.musicState === 'boss_p2'
        ? 0.65
        : this.musicState === 'boss_p1' || this.musicState === 'critical'
        ? 0.72
        : this.musicState === 'intense' || this.musicState === 'boss_approach'
        ? 0.8
        : this.musicState === 'wave'
        ? 0.9
        : 1.08;
    return Math.max(260, Math.round(base[this.stageTheme] * tempoFactor));
  }

  private canSfx(): boolean {
    return this.settings.soundEnabled && this.settings.sfxEnabled && this.settings.sfxVolume > 0.01;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number,
    delay = 0,
    bus: 'sfx' | 'music' = 'sfx'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const target = bus === 'music' ? this.musicGain : this.sfxGain;
    if (!target) return;
    if (bus === 'sfx' && this.activeVoices >= this.maxVoices) return;

    const t = ctx.currentTime + delay;
    const safeDur = Math.max(0.03, duration);
    const attack = Math.min(0.014, safeDur * 0.4);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + safeDur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, gainPeak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
    osc.connect(gain);
    gain.connect(target);
    if (bus === 'sfx') this.activeVoices += 1;
    osc.onended = () => {
      if (bus === 'sfx') this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    };
    osc.start(t);
    osc.stop(t + safeDur + 0.04);
  }

  public playSelect(): void {
    if (!this.canSfx()) return;
    this.tone(540, 0.06, 'sine', 0.045, 680);
  }

  public playPlant(): void {
    if (!this.canSfx()) return;
    this.tone(220, 0.13, 'triangle', 0.095, 360);
    this.tone(440, 0.15, 'sine', 0.06, 587.33, 0.035);
    this.tone(659.25, 0.18, 'sine', 0.04, 880, 0.07);
  }

  public playRemove(): void {
    if (!this.canSfx()) return;
    this.tone(380, 0.12, 'triangle', 0.07, 195);
    this.tone(260, 0.15, 'sine', 0.04, 150, 0.05);
  }

  public playDewSpawn(): void {
    if (!this.canSfx()) return;
    this.tone(680, 0.18, 'sine', 0.055, 920);
    this.tone(1020, 0.22, 'sine', 0.025, 1180, 0.05);
  }

  public playDewCollect(): void {
    if (!this.canSfx()) return;
    this.tone(523.25, 0.11, 'sine', 0.09, 659.25);
    this.tone(783.99, 0.16, 'sine', 0.08, 1046.5, 0.055);
    this.tone(1318.5, 0.22, 'sine', 0.045, 1567.98, 0.11);
  }

  public playWaveStart(isFinal = false): void {
    if (!this.canSfx()) return;
    if (isFinal) {
      this.tone(196, 0.48, 'sawtooth', 0.05, 220);
      this.tone(293.66, 0.52, 'triangle', 0.06, 329.63, 0.14);
      this.tone(392, 0.65, 'triangle', 0.065, 440, 0.28);
    } else {
      this.tone(261.63, 0.3, 'triangle', 0.055, 329.63);
      this.tone(392, 0.42, 'sine', 0.045, 523.25, 0.12);
    }
  }

  private jitter(spread = 0.05): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  public playShoot(kind: 'thorn' | 'ember' | 'spore' | 'bolt' | 'solar'): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.055);
    if (kind === 'thorn') {
      this.tone(560 * j, 0.075, 'triangle', 0.044, 210 * j);
    } else if (kind === 'ember') {
      this.tone(260 * j, 0.14, 'sawtooth', 0.04, 115 * j);
      this.tone(420 * j, 0.09, 'triangle', 0.025, 180 * j, 0.02);
    } else if (kind === 'bolt') {
      this.tone(880 * j, 0.09, 'square', 0.032, 310 * j);
      this.tone(1320 * j, 0.07, 'sawtooth', 0.02, 520 * j, 0.025);
    } else if (kind === 'solar') {
      this.tone(520 * j, 0.22, 'sine', 0.055, 1180 * j);
      this.tone(1040 * j, 0.18, 'triangle', 0.032, 660 * j, 0.04);
    } else {
      this.tone(360 * j, 0.15, 'sine', 0.048, 600 * j);
    }
  }

  public playSnap(): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.05);
    this.tone(190 * j, 0.08, 'sawtooth', 0.075, 55 * j);
    this.tone(420 * j, 0.06, 'triangle', 0.045, 140 * j, 0.02);
  }

  public playChainBolt(): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.07);
    this.tone(940 * j, 0.11, 'square', 0.034, 420 * j);
    this.tone(1280 * j, 0.08, 'triangle', 0.028, 640 * j, 0.04);
  }

  public playCleanse(): void {
    if (!this.canSfx()) return;
    this.tone(493.88, 0.26, 'sine', 0.042, 739.99);
    this.tone(659.25, 0.3, 'sine', 0.035, 987.77, 0.06);
  }

  public playEnemyHeal(): void {
    if (!this.canSfx()) return;
    this.tone(310, 0.2, 'sine', 0.03, 465);
  }

  public playHit(splash = false, pierce = false): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.06);
    if (splash) {
      this.tone(155 * j, 0.24, 'sawtooth', 0.068, 52 * j);
      this.tone(300 * j, 0.15, 'triangle', 0.045, 95 * j, 0.02);
    } else if (pierce) {
      this.tone(820 * j, 0.07, 'triangle', 0.042, 420 * j);
      this.tone(220 * j, 0.06, 'sine', 0.03, 120 * j);
    } else {
      this.tone(195 * j, 0.06, 'triangle', 0.032, 92 * j);
    }
  }

  public playArmorClink(): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.08);
    this.tone(1180 * j, 0.065, 'triangle', 0.032, 860 * j);
    this.tone(1760 * j, 0.045, 'sine', 0.018, 1240 * j, 0.01);
  }

  public playShieldBreak(): void {
    if (!this.canSfx()) return;
    this.tone(680, 0.16, 'sawtooth', 0.055, 220);
    this.tone(1040, 0.2, 'triangle', 0.048, 380, 0.03);
    this.tone(1520, 0.14, 'sine', 0.032, 540, 0.06);
  }

  public playBarkReflect(): void {
    if (!this.canSfx()) return;
    this.tone(145, 0.11, 'triangle', 0.055, 78);
    this.tone(320, 0.08, 'sine', 0.025, 180, 0.02);
  }

  public playSupport(): void {
    if (!this.canSfx()) return;
    this.tone(587.33, 0.24, 'sine', 0.042, 783.99);
    this.tone(880, 0.28, 'sine', 0.032, 1046.5, 0.07);
    this.tone(1174.66, 0.3, 'sine', 0.024, 1318.5, 0.13);
  }

  public playInterrupt(): void {
    if (!this.canSfx()) return;
    this.tone(760, 0.11, 'square', 0.04, 1020);
    this.tone(520, 0.16, 'triangle', 0.055, 320, 0.05);
  }

  public playForceLand(): void {
    if (!this.canSfx()) return;
    this.tone(660, 0.26, 'sine', 0.06, 155);
    this.tone(190, 0.18, 'triangle', 0.045, 90, 0.18);
  }

  public playEnemyDeath(): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.08);
    this.tone(220 * j, 0.17, 'triangle', 0.055, 82 * j);
    this.tone(330 * j, 0.12, 'sine', 0.025, 165 * j, 0.03);
  }

  public playHeartLost(): void {
    if (!this.canSfx()) return;
    this.tone(290, 0.24, 'sawtooth', 0.085, 125);
    this.tone(205, 0.32, 'sawtooth', 0.07, 90, 0.12);
  }

  public playVictory(): void {
    if (!this.canSfx()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this.tone(n, 0.4, 'triangle', 0.08, n * 1.006, i * 0.095));
  }

  public playDefeat(): void {
    if (!this.canSfx()) return;
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => this.tone(n, 0.4, 'triangle', 0.075, n * 0.96, i * 0.14));
  }

  public playUpgrade(): void {
    if (!this.canSfx()) return;
    this.tone(440, 0.12, 'triangle', 0.075, 554.37);
    this.tone(659.25, 0.16, 'sine', 0.07, 880, 0.06);
    this.tone(1108.73, 0.24, 'sine', 0.05, 1318.5, 0.12);
  }

  public playRelicSweep(): void {
    if (!this.canSfx()) return;
    this.tone(220, 0.45, 'sawtooth', 0.065, 660);
    this.tone(440, 0.52, 'triangle', 0.06, 990, 0.06);
    this.tone(150, 0.4, 'sine', 0.075, 65, 0.08);
  }

  public playSteamBurst(): void {
    if (!this.canSfx()) return;
    this.tone(320, 0.28, 'triangle', 0.06, 880);
    this.tone(140, 0.26, 'sawtooth', 0.055, 55);
  }

  public playStomp(): void {
    if (!this.canSfx()) return;
    this.tone(95, 0.16, 'sine', 0.06, 38);
  }

  public playBossRoar(): void {
    if (!this.canSfx()) return;
    this.tone(130, 0.65, 'sawtooth', 0.075, 62);
    this.tone(195, 0.55, 'triangle', 0.055, 88, 0.05);
    this.tone(72, 0.72, 'sine', 0.08, 42, 0.08);
  }

  public playStageEvent(): void {
    if (!this.canSfx()) return;
    this.tone(440, 0.3, 'sine', 0.04, 660);
    this.tone(554.37, 0.34, 'sine', 0.03, 880, 0.08);
  }

  public playAchievement(): void {
    if (!this.canSfx()) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => this.tone(n, 0.28, 'sine', 0.065, n * 1.01, i * 0.08));
  }

  public playSynergy(): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.04);
    this.tone(523.25 * j, 0.16, 'triangle', 0.052, 783.99 * j);
    this.tone(1046.5 * j, 0.22, 'sine', 0.036, 1318.5 * j, 0.05);
  }

  public playBiomeWarning(): void {
    if (!this.canSfx()) return;
    this.tone(190, 0.24, 'triangle', 0.045, 255);
    this.tone(145, 0.28, 'sine', 0.036, 110, 0.14);
  }

  public playWingFlap(): void {
    if (!this.canSfx()) return;
    this.tone(110, 0.18, 'triangle', 0.028, 68);
    this.tone(92, 0.16, 'sine', 0.02, 58, 0.19);
  }

  public playEagleCall(): void {
    if (!this.canSfx()) return;
    this.tone(1480, 0.34, 'triangle', 0.038, 1120);
    this.tone(1240, 0.28, 'sine', 0.028, 860, 0.22);
  }

  public playCrateOpen(): void {
    if (!this.canSfx()) return;
    this.tone(240, 0.08, 'triangle', 0.06, 360);
    this.tone(523.25, 0.22, 'sine', 0.065, 659.25, 0.06);
    this.tone(783.99, 0.28, 'sine', 0.055, 1046.5, 0.12);
    this.tone(1318.5, 0.34, 'triangle', 0.045, 1567.98, 0.18);
  }

  public playMagicChime(): void {
    if (!this.canSfx()) return;
    const j = this.jitter(0.04);
    this.tone(783.99 * j, 0.22, 'sine', 0.045, 1046.5 * j);
    this.tone(1174.66 * j, 0.26, 'sine', 0.035, 1567.98 * j, 0.06);
  }

  public playWindGust(): void {
    if (!this.canSfx()) return;
    this.tone(175, 0.65, 'sine', 0.018, 290);
    this.tone(245, 0.55, 'triangle', 0.012, 160, 0.18);
  }

  public playOwlHoot(): void {
    if (!this.canSfx()) return;
    this.tone(330, 0.24, 'sine', 0.028, 305);
    this.tone(294, 0.34, 'sine', 0.024, 268, 0.32);
  }

  public playHeavyFootstep(): void {
    if (!this.canSfx()) return;
    this.tone(82, 0.22, 'sine', 0.055, 34);
  }

  public playCombatMoment(): void {
    if (!this.canSfx()) return;
    this.tone(523.25, 0.16, 'triangle', 0.05, 659.25);
    this.tone(783.99, 0.24, 'sine', 0.048, 1046.5, 0.07);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    const scales: Record<StageTheme, { melody: number[]; bass: number[]; interval: number; wave: OscillatorType }> = {
      pollen: {
        melody: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
        bass: [130.81, 130.81, 146.83, 164.81],
        interval: 660,
        wave: 'sine',
      },
      mist: {
        melody: [293.66, 329.63, 349.23, 440.0, 493.88, 587.33, 659.25, 698.46],
        bass: [146.83, 130.81, 110.0, 123.47],
        interval: 620,
        wave: 'triangle',
      },
      ember: {
        melody: [220.0, 233.08, 293.66, 329.63, 349.23, 440.0, 466.16, 523.25],
        bass: [110.0, 110.0, 87.31, 98.0],
        interval: 560,
        wave: 'triangle',
      },
      lunar: {
        melody: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25],
        bass: [123.47, 110.0, 98.0, 110.0],
        interval: 720,
        wave: 'sine',
      },
      aqua: {
        melody: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25, 622.25, 698.46],
        bass: [130.81, 116.54, 103.83, 116.54],
        interval: 600,
        wave: 'triangle',
      },
      ash: {
        melody: [196.0, 207.65, 246.94, 293.66, 311.13, 392.0, 415.3, 493.88],
        bass: [98.0, 98.0, 82.41, 87.31],
        interval: 540,
        wave: 'sawtooth',
      },
    };
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 5, 7, 6, 4, 3, 2];
    const theme = scales[this.stageTheme];
    const stepMs = this.computeStepMs();
    this.musicStepMs = stepMs;

    this.musicTimer = window.setInterval(() => {
      if (!this.settings.soundEnabled || !this.settings.musicEnabled) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const idx = pattern[this.noteIndex % pattern.length];
      const pitchShift =
        this.musicState === 'boss_p3'
          ? 0.84
          : this.musicState === 'boss_p2'
          ? 0.87
          : this.musicState === 'boss_p1'
          ? 0.89
          : this.musicState === 'critical'
          ? 0.94
          : 1.0;
      const freq = theme.melody[idx] * pitchShift;
      const melVol =
        this.musicState === 'calm'
          ? 0.015
          : this.musicState === 'wave'
          ? 0.019
          : this.musicState.startsWith('boss_')
          ? 0.025
          : 0.022;
      this.tone(
        freq,
        this.bossMode ? 0.36 : 0.86,
        this.musicState === 'critical' || this.musicState === 'boss_p3' ? 'triangle' : theme.wave,
        melVol,
        undefined,
        0,
        'music'
      );

      // Ambient warm pad bass on phrases
      if (this.noteIndex % (this.bossMode ? 2 : 4) === 0) {
        const bf =
          theme.bass[Math.floor(this.noteIndex / 4) % theme.bass.length] *
          (this.bossMode ? 0.75 : 1);
        this.tone(
          bf,
          this.bossMode ? 0.62 : 1.75,
          this.bossMode ? 'sawtooth' : 'triangle',
          this.bossMode ? 0.018 : 0.014,
          undefined,
          0,
          'music'
        );
      }

      // Percussive pulse layer ramps smoothly during waves, intense moments, and boss phases
      const needsPulse =
        this.musicState === 'intense' ||
        this.musicState === 'boss_approach' ||
        this.musicState === 'critical' ||
        this.musicState.startsWith('boss_');
      if (needsPulse && this.noteIndex % (this.musicState === 'boss_p3' ? 1 : 2) === 0) {
        const kickVol = this.musicState === 'boss_p3' ? 0.026 : 0.019;
        this.tone(86, 0.09, 'sine', kickVol, 38, 0, 'music');
      }

      this.noteIndex += 1;
    }, stepMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public dispose(): void {
    this.stopMusicLoop();
    this.activeVoices = 0;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
    }
  }
}
