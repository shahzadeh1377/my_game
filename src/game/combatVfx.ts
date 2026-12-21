import {
  DefenderId,
  EnemyId,
  FloatingText,
  ParticleEntity,
  ProjectileEntity,
} from './types';

export interface GroundCrackVfx {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface AfterImageVfx {
  id: DefenderId | EnemyId;
  x: number;
  y: number;
  scale: number;
  rot: number;
  life: number;
  maxLife: number;
}

export interface SupportBeamVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ChainArcVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  jagged: boolean;
  life: number;
  maxLife: number;
}

/**
 * Renders ground impact cracks left by boss slams, cinderimp explosions, or heavy hits.
 */
export function renderGroundCracks(
  ctx: CanvasRenderingContext2D,
  cracks: GroundCrackVfx[]
): void {
  for (const c of cracks) {
    const a = Math.max(0, 1 - c.life / c.maxLife) * 0.65;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#ff8c38';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * c.radius, Math.sin(ang) * c.radius * 0.38);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Renders subtle motion after-images behind dashing/leaping characters.
 */
export function renderAfterImages(
  ctx: CanvasRenderingContext2D,
  afterImages: AfterImageVfx[],
  spriteImages: Partial<Record<DefenderId | EnemyId, HTMLImageElement>>
): void {
  for (const ai of afterImages) {
    const img = spriteImages[ai.id];
    if (!img || !img.complete) continue;
    const a = Math.max(0, 1 - ai.life / ai.maxLife) * 0.28;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(ai.x, ai.y + 10);
    ctx.rotate(ai.rot);
    ctx.scale(ai.scale, ai.scale);
    ctx.drawImage(img, -54, -108, 108, 108);
    ctx.restore();
  }
}

/**
 * Renders curved support heal/cleanse/buff beams between botanical allies.
 */
export function renderSupportBeams(
  ctx: CanvasRenderingContext2D,
  beams: SupportBeamVfx[]
): void {
  for (const b of beams) {
    const a = Math.max(0, 1 - b.life / b.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.88;
    ctx.strokeStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 7;
    ctx.lineWidth = 3.8 * a + 0.6;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.quadraticCurveTo((b.x1 + b.x2) / 2, Math.min(b.y1, b.y2) - 28, b.x2, b.y2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Renders jagged Voltfern chain lightning arcs and smooth Sporehex tether arcs.
 */
export function renderChainArcs(
  ctx: CanvasRenderingContext2D,
  arcs: ChainArcVfx[],
  demoTime: number
): void {
  for (const arc of arcs) {
    const a = Math.max(0, 1 - arc.life / arc.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = arc.color;
    ctx.shadowColor = arc.color;
    ctx.shadowBlur = arc.jagged ? 14 : 8;
    ctx.lineWidth = arc.jagged ? 3.4 * a + 0.9 : 2.6 * a + 0.6;
    ctx.beginPath();
    const segs = arc.jagged ? 7 : 4;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const bx = arc.x1 + (arc.x2 - arc.x1) * t;
      const by =
        arc.y1 +
        (arc.y2 - arc.y1) * t +
        (i > 0 && i < segs
          ? arc.jagged
            ? Math.sin(demoTime * 62 + i * 7 + arc.x1) * 13
            : -Math.sin(t * Math.PI) * 18
          : 0);
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();

    // Inner white-hot filament core for electric chains
    if (arc.jagged) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 240, 0.85)';
      ctx.lineWidth = Math.max(0.8, 1.5 * a);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Distinct multi-layer choreography for every projectile weapon class:
 * - thorn: tapered emerald leaf-lance + speed lines
 * - ember: glowing fire orb + warm wake
 * - spore: bioluminescent aqua seed halo
 * - bolt: crackling bio-electric dart with core flash
 * - solar: high-energy prism lance scaling cleanly with focus damage
 */
export function renderProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ProjectileEntity[],
  demoTime: number
): void {
  for (const p of projectiles) {
    // Projectile trail ribbons
    if (p.trail.length >= 2) {
      ctx.save();
      for (let i = 1; i < p.trail.length; i++) {
        const frac = i / p.trail.length;
        ctx.strokeStyle =
          p.kind === 'ember'
            ? `rgba(255, 145, 50, ${frac * 0.68})`
            : p.kind === 'spore'
            ? `rgba(60, 232, 185, ${frac * 0.6})`
            : p.kind === 'bolt'
            ? `rgba(255, 234, 88, ${frac * 0.8})`
            : p.kind === 'solar'
            ? `rgba(255, 236, 145, ${frac * 0.88})`
            : `rgba(176, 245, 92, ${frac * 0.62})`;
        const baseW =
          p.kind === 'ember'
            ? 12
            : p.kind === 'solar'
            ? Math.min(14, 7 + Math.max(0, (p.damage - 38) * 0.12))
            : p.kind === 'bolt'
            ? 7.5
            : 6;
        ctx.lineWidth = baseW * frac;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));

    if (p.kind === 'thorn') {
      // Tapered emerald lance with bright tip glint
      ctx.fillStyle = '#b9fa5c';
      ctx.strokeStyle = '#1f3b10';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-10, -5.5);
      ctx.lineTo(-5.5, 0);
      ctx.lineTo(-10, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ecffbd';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(2, -2);
      ctx.lineTo(2, 2);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'bolt') {
      const flicker = 0.85 + 0.15 * Math.sin(demoTime * 55 + p.uid);
      ctx.fillStyle = '#fff9b3';
      ctx.shadowColor = '#ffd028';
      ctx.shadowBlur = 12;
      ctx.scale(flicker, 1);
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(3, -6.5);
      ctx.lineTo(-3, -1);
      ctx.lineTo(-15, -5);
      ctx.lineTo(-8, 2);
      ctx.lineTo(1, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (p.kind === 'solar') {
      // Scale prism flare with ramps in focus damage (1..5 stacks)
      const intensity = Math.min(1.55, 1 + Math.max(0, (p.damage - 38) * 0.015));
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 * intensity);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.38, '#ffe36e');
      g.addColorStop(0.75, 'rgba(255, 168, 36, 0.45)');
      g.addColorStop(1, 'rgba(255, 140, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26 * intensity, 9.5 * intensity, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(4, 0, 12 * intensity, 3.2 * intensity, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ember') {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
      g.addColorStop(0, '#fffcd0');
      g.addColorStop(0.45, '#ff8e26');
      g.addColorStop(0.8, 'rgba(255, 70, 20, 0.42)');
      g.addColorStop(1, 'rgba(255, 50, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Glowing bioluminescent spore orb
      const pulse = 1 + 0.1 * Math.sin(demoTime * 12 + p.uid);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 16 * pulse);
      g.addColorStop(0, '#e6fff6');
      g.addColorStop(0.45, '#2edaa8');
      g.addColorStop(0.8, 'rgba(22, 180, 145, 0.35)');
      g.addColorStop(1, 'rgba(22, 160, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Renders dots, shockwave rings, spinning leaves, and elongated impact sparks.
 */
export function renderParticles(
  ctx: CanvasRenderingContext2D,
  particles: ParticleEntity[]
): void {
  for (const p of particles) {
    const prog = p.life / p.maxLife;
    const a = Math.max(0, 1 - prog) * p.alpha;
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.1, 3.4 * (1 - prog * 0.45));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 1.4, -p.size * 0.32, p.size * 2.8, p.size * 0.64);
    } else if (p.kind === 'leaf') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx) + prog * 4);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - prog * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Renders crisp dark-outlined floating combat feedback & status callouts.
 */
export function renderFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[]
): void {
  for (const f of texts) {
    const t = f.life / f.maxLife;
    const a = Math.max(0, 1 - t);
    const pop = t < 0.14 ? 0.72 + (t / 0.14) * 0.42 : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(f.x, f.y);
    ctx.scale(pop, pop);
    ctx.font = `700 ${f.size}px DM Sans, Vazirmatn, sans-serif`;
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(10, 20, 14, 0.86)';
    ctx.strokeText(f.text, 0, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, 0, 0);
    ctx.restore();
  }
}
