import type { AnimClip, DefenderId, EnemyId } from './types';
import {
  computeAttackEnvelope,
  computeEnterProgress,
  computeHitReaction,
  resolveDefenderAnimState,
  resolveEnemyAnimState,
} from './animation';

export interface RigPose {
  tx: number;
  ty: number;
  rot: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
}

const DEFENDER_BASE_SCALE: Record<DefenderId, number> = {
  dewbell: 0.76,
  thornlance: 0.92,
  embercup: 0.9,
  barkshield: 1.0,
  mosskeeper: 0.94,
  bloomweaver: 0.92,
  snaptrap: 0.96,
  voltfern: 0.98,
  sunspire: 1.04,
  willowward: 1.0,
};

function drawDirectionalGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  lift = 0,
  alpha = 0.34,
  shadowRgb = '8, 22, 12'
): void {
  const scale = Math.max(0.45, 1 - lift * 0.006);
  ctx.save();
  // Soft directional cast shadow tinted to the active biome
  ctx.fillStyle = `rgba(${shadowRgb}, ${alpha * 0.52 * scale})`;
  ctx.beginPath();
  ctx.ellipse(x + 14 + lift * 0.12, y + 6, rx * 1.15 * scale, ry * 0.72 * scale, -0.08, 0, Math.PI * 2);
  ctx.fill();
  // Tight ambient occlusion contact shadow directly beneath feet
  ctx.fillStyle = `rgba(${shadowRgb}, ${Math.min(0.62, alpha * 1.18) * scale})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, rx * scale, ry * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHitFlashGlow(
  ctx: CanvasRenderingContext2D,
  size: number,
  hitFlash: number,
  centerY = -size * 0.48
): void {
  if (hitFlash <= 0.02) return;
  const a = Math.min(0.75, hitFlash * 0.72);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = size * 0.48;
  const grad = ctx.createRadialGradient(0, centerY, r * 0.08, 0, centerY, r);
  grad.addColorStop(0, `rgba(255, 250, 224, ${a})`);
  grad.addColorStop(0.55, `rgba(255, 228, 165, ${a * 0.35})`);
  grad.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, centerY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws an articulated bipedal/quadruped sprite with TRUE independent alternating left/right
 * leg strides (elliptical ground-contact arcs) + upper torso breathing/lean + weapon lunge.
 * Completely eliminates artificial "Jell-O strip wobble".
 */
function drawSteppedBody(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number,
  stridePhase: number,
  strideAmpX: number,
  strideAmpY: number,
  legSplitY: number, // fraction from top where legs start (e.g. 0.66)
  torsoBobY: number,
  torsoRot: number,
  facingRight: boolean,
  hitFlash: number
): void {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const legSrcY = sh * legSplitY;
  const legSrcH = sh - legSrcY;
  const legDstY = -size + size * legSplitY;
  const legDstH = size - size * legSplitY;

  // Left & Right leg halves stepping 180° out of phase
  const leftAng = stridePhase;
  const rightAng = stridePhase + Math.PI;
  const lx = Math.cos(leftAng) * strideAmpX;
  const ly = -Math.max(0, Math.sin(leftAng)) * strideAmpY;
  const rx = Math.cos(rightAng) * strideAmpX;
  const ry = -Math.max(0, Math.sin(rightAng)) * strideAmpY;

  const dir = facingRight ? 1 : -1;

  // Individual grounded foot contact shadows
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 10, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-size * 0.16 + lx, 2, Math.max(8, 13 + ly * 0.6), 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(size * 0.16 + rx, 2, Math.max(8, 13 + ry * 0.6), 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rear leg half (slightly darkened for 3D depth separation)
  const rearIsLeft = Math.sin(leftAng) < Math.sin(rightAng);
  const drawLegHalf = (isLeft: boolean, ox: number, oy: number, rotLeg: number, isBack: boolean) => {
    ctx.save();
    const sx = isLeft ? 0 : sw * 0.5;
    const dx = isLeft ? -size * 0.5 : 0;
    const pivotX = dx + size * 0.25;
    const pivotY = legDstY;
    ctx.translate(pivotX + ox, pivotY + oy * 0.55);
    ctx.rotate(rotLeg * dir);
    ctx.translate(-pivotX, -pivotY);
    if (isBack) ctx.filter = 'brightness(0.84)';
    ctx.drawImage(img, sx, legSrcY, sw * 0.5, legSrcH, dx, legDstY - 1, size * 0.5, legDstH + 1);
    ctx.restore();
  };

  if (rearIsLeft) {
    drawLegHalf(true, lx, ly, Math.cos(leftAng) * 0.14, true);
    drawLegHalf(false, rx, ry, Math.cos(rightAng) * 0.14, false);
  } else {
    drawLegHalf(false, rx, ry, Math.cos(rightAng) * 0.14, true);
    drawLegHalf(true, lx, ly, Math.cos(leftAng) * 0.14, false);
  }

  // Upper torso / head / arms anchored firmly to hip pivot with subtle bounce & forward lean
  ctx.save();
  ctx.translate(0, legDstY + torsoBobY);
  ctx.rotate(torsoRot * dir);
  ctx.drawImage(img, 0, 0, sw, legSrcY + 2, -size * 0.5, -size * legSplitY, size, size * legSplitY + 2);
  ctx.restore();

  if (hitFlash > 0.02) {
    drawHitFlashGlow(ctx, size, hitFlash);
  }
}

/**
 * Custom per-guardian articulated renderer (all 6 plants have distinct physical motion).
 */
export function drawArticulatedDefender(
  ctx: CanvasRenderingContext2D,
  id: DefenderId,
  img: HTMLImageElement,
  x: number,
  y: number,
  depthScale: number,
  clip: AnimClip,
  clipTime: number,
  clipDuration: number,
  simTime: number,
  uid: number,
  silenced: boolean,
  level: number,
  recoil: number,
  chargeGlow: number,
  hitFlash: number,
  alert = false,
  critical = false,
  shadowRgb = '8, 22, 12'
): void {
  if (!img.complete || img.naturalWidth === 0) return;

  const animState = resolveDefenderAnimState(clip, clipTime, clipDuration, alert, critical);
  const env = computeAttackEnvelope(clip, clipTime, clipDuration);
  const p = Math.min(1, clipTime / Math.max(0.05, clipDuration));
  const atkCurve = Math.max(0, env.impulse);
  const phase = simTime * (animState === 'alert' ? 4.2 : 3.1) + uid * 1.47;
  const lvScale = 1 + (level - 1) * 0.075;
  const scale = DEFENDER_BASE_SCALE[id] * lvScale * depthScale;
  const size = 104;

  // Ground shadow tinted to active biome
  drawDirectionalGroundShadow(ctx, x, y, 28 * scale, 10 * scale, id === 'mosskeeper' ? 14 : 0, 0.36, shadowRgb);

  const hitShake = computeHitReaction(clip, clipTime, clipDuration, 7);
  const criticalShake = animState === 'critical' ? Math.sin(simTime * 11 + uid) * 1.2 : 0;

  ctx.save();
  ctx.translate(x + hitShake + criticalShake, y + 6);
  ctx.scale(scale * env.scaleX, scale * env.scaleY);

  // Subtle alert forward-ready lean vs critical low-HP wilt droop
  if (animState === 'alert') {
    ctx.rotate(0.032 + Math.sin(phase) * 0.014);
  } else if (animState === 'critical') {
    ctx.rotate(-0.075 + Math.sin(simTime * 4.5 + uid) * 0.025);
    ctx.scale(1.03, 0.94);
  }

  if (silenced) {
    ctx.filter = 'saturate(0.45) brightness(0.82)';
    ctx.scale(1.04, 0.93);
  }

  const sw = img.naturalWidth;
  const sh = img.naturalHeight;

  if (id === 'dewbell') {
    // Back orbiting cyan droplets (3D depth sorted)
    for (let i = 0; i < 3; i++) {
      const a = simTime * 2.2 + i * ((Math.PI * 2) / 3) + uid;
      if (Math.sin(a) < 0) {
        const dx = Math.cos(a) * 32;
        const dy = -66 + Math.sin(a) * 8 + Math.sin(simTime * 3 + i) * 3;
        ctx.fillStyle = 'rgba(72, 230, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(dx, dy, 3.8 + chargeGlow * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const bounce = Math.sin(phase * 1.25);
    const hop = clip === 'special' ? -Math.sin(p * Math.PI) * 18 : 0;
    const sqY = clip === 'special' ? 1 + Math.sin(p * Math.PI) * 0.16 : 1 + bounce * 0.04;
    const sqX = 1 / Math.sqrt(sqY);
    ctx.save();
    ctx.translate(0, hop);
    ctx.scale(sqX, sqY);
    ctx.rotate(Math.sin(phase * 0.7) * 0.04);
    ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();

    // Front glowing orbiting cyan droplets
    for (let i = 0; i < 3; i++) {
      const a = simTime * 2.2 + i * ((Math.PI * 2) / 3) + uid;
      if (Math.sin(a) >= 0) {
        const dx = Math.cos(a) * 34;
        const dy = -62 + Math.sin(a) * 9 + Math.sin(simTime * 3 + i) * 3;
        ctx.fillStyle = '#7bf5ff';
        ctx.shadowColor = '#2fd8f5';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(dx, dy, 4.6 + chargeGlow * 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  } else if (id === 'thornlance') {
    // Grounded legs stay planted while front spear arm thrusts explosively forward!
    const thrust = clip === 'attack' ? (p < 0.28 ? -Math.sin((p / 0.28) * Math.PI * 0.5) * 8 : Math.sin(((p - 0.28) / 0.72) * Math.PI) * 20) : 0;
    const breath = Math.sin(phase) * 2.2;
    // Legs anchored (bottom 35%)
    ctx.drawImage(img, 0, sh * 0.64, sw, sh * 0.36, -size / 2, -size * 0.36, size, size * 0.36);
    // Upper body leans dynamically into the thrust
    ctx.save();
    ctx.translate(-recoil * 4, -size * 0.36 + breath);
    ctx.rotate(thrust * 0.0055);
    // Back torso
    ctx.drawImage(img, 0, 0, sw * 0.62, sh * 0.66, -size / 2, -size * 0.64, size * 0.62, size * 0.66);
    // Independent front spear-arm slice sliding forward cleanly
    ctx.save();
    ctx.translate(thrust, 0);
    ctx.drawImage(img, sw * 0.6, 0, sw * 0.4, sh * 0.66, size * 0.1, -size * 0.64, size * 0.4, size * 0.66);
    if (thrust > 6) {
      // Piercing emerald thrust glint trail
      ctx.strokeStyle = 'rgba(195, 255, 115, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, -30);
      ctx.lineTo(54 + thrust * 0.6, -30);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  } else if (id === 'embercup') {
    // Flickering volumetric flame aura rising behind crown
    const swell = clip === 'attack' ? Math.sin(p * Math.PI) * 0.18 : Math.sin(phase * 1.9) * 0.035;
    ctx.save();
    for (let f = 0; f < 5; f++) {
      const fx = (f - 2) * 14 + Math.sin(simTime * 9 + f * 2) * 4;
      const fh = 18 + Math.sin(simTime * 11 + f * 1.7) * 9 + atkCurve * 16;
      const grad = ctx.createRadialGradient(fx, -62, 2, fx, -62 - fh * 0.4, fh);
      grad.addColorStop(0, 'rgba(255, 240, 140, 0.65)');
      grad.addColorStop(0.55, 'rgba(255, 118, 28, 0.35)');
      grad.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, -62 - fh * 0.3, fh * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(-recoil * 9, 0);
    ctx.scale(1 + swell, 1 + swell * 0.85);
    ctx.drawImage(img, -size / 2, -size, size, size);
    // Glowing chest ember core pulse
    const core = 0.25 + 0.2 * Math.sin(simTime * 6.5) + atkCurve * 0.4;
    const cg = ctx.createRadialGradient(2, -38, 2, 2, -38, 20);
    cg.addColorStop(0, `rgba(255, 246, 175, ${core})`);
    cg.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(2, -38, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (id === 'barkshield') {
    // Independent Shield Arm braces forward powerfully when hit!
    const breath = Math.sin(phase * 0.7) * 2.2;
    const brace = clip === 'hit' ? 7 : Math.sin(phase * 0.5) * 2.5;
    // Left grounded oak body & legs
    ctx.drawImage(img, 0, 0, sw * 0.66, sh, -size / 2, -size + breath * 0.5, size * 0.66, size - breath * 0.5);
    // Right heavy spiral shield region shifts forward independently
    ctx.save();
    ctx.translate(brace, breath * 0.6);
    ctx.drawImage(img, sw * 0.64, 0, sw * 0.36, sh, size * 0.14, -size, size * 0.36, size);
    // Golden carved spiral energy shimmer on shield face
    if (clip === 'hit' || Math.sin(simTime * 2.4) > 0.6) {
      ctx.strokeStyle = `rgba(255, 222, 112, ${clip === 'hit' ? 0.85 : 0.32})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(size * 0.32, -size * 0.46, 16, 22, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'mosskeeper') {
    // True 3D orbiting bioluminescent spores (back layer)
    const hover = Math.sin(phase * 0.9) * -6.5 - (clip === 'attack' ? atkCurve * 12 : 0);
    for (let i = 0; i < 6; i++) {
      const a = simTime * 1.9 + i * (Math.PI / 3) + uid;
      if (Math.sin(a) < 0) {
        ctx.fillStyle = 'rgba(105, 255, 195, 0.52)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 38, hover - 46 + Math.sin(a) * 12 + Math.cos(simTime * 2.5 + i) * 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Swaying ethereal moss spirit
    ctx.save();
    ctx.translate(0, hover);
    ctx.rotate(Math.sin(phase * 0.5) * 0.055);
    // Bottom flowing tail lags slightly behind upper torso
    const tailSway = Math.sin(phase * 1.1 - 0.8) * 5;
    ctx.drawImage(img, 0, 0, sw, sh * 0.62, -size / 2, -size, size, size * 0.62 + 1);
    ctx.save();
    ctx.transform(1, 0, tailSway * 0.015, 1, 0, 0);
    ctx.drawImage(img, 0, sh * 0.6, sw, sh * 0.4, -size / 2 + tailSway * 0.4, -size * 0.4, size, size * 0.4);
    ctx.restore();
    ctx.restore();

    // Front glowing spores
    for (let i = 0; i < 6; i++) {
      const a = simTime * 1.9 + i * (Math.PI / 3) + uid;
      if (Math.sin(a) >= 0) {
        ctx.fillStyle = '#8effd2';
        ctx.shadowColor = '#28e0a4';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 40, hover - 44 + Math.sin(a) * 13 + Math.cos(simTime * 2.5 + i) * 6, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  } else if (id === 'snaptrap') {
    // Grounded roots hold firm while snapping jaws lunge forward explosively!
    const snapP = clip === 'attack' ? p : 0;
    const lunge = clip === 'attack'
      ? (snapP < 0.28 ? -Math.sin((snapP / 0.28) * Math.PI * 0.5) * 9 : Math.sin(((snapP - 0.28) / 0.72) * Math.PI) * 20)
      : Math.sin(phase * 1.1) * 1.8;
    const jawScaleX = clip === 'attack' ? 1 + atkCurve * 0.16 : 1 + Math.sin(phase * 0.8) * 0.03;
    const jawScaleY = clip === 'attack' ? 1 - atkCurve * 0.12 : 1;
    // Planted base roots (bottom 32%)
    ctx.drawImage(img, 0, sh * 0.68, sw, sh * 0.32, -size / 2, -size * 0.32, size, size * 0.32);
    // Upper jaw lunges & snaps
    ctx.save();
    ctx.translate(lunge, -size * 0.32);
    ctx.rotate(lunge * 0.008);
    ctx.scale(jawScaleX, jawScaleY);
    ctx.drawImage(img, 0, 0, sw, sh * 0.7, -size / 2, -size * 0.68, size, size * 0.7);
    if (clip === 'attack' && snapP > 0.25 && snapP < 0.75) {
      // Golden snap flash glint across teeth
      ctx.strokeStyle = 'rgba(255, 245, 150, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(20, -28, 22, -0.7, 0.7);
      ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'voltfern') {
    // Swaying coiled fern fronds + crackling bio-electric golden crown arcs
    const sway = Math.sin(phase * 0.9) * 3.5;
    const pulse = clip === 'attack' ? 1 + atkCurve * 0.12 : 1 + Math.sin(phase * 1.8) * 0.025;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.drawImage(img, 0, sh * 0.62, sw, sh * 0.38, -size / 2, -size * 0.38, size, size * 0.38);
    ctx.save();
    ctx.translate(sway * 0.4, -size * 0.38);
    ctx.rotate(sway * 0.012);
    ctx.drawImage(img, 0, 0, sw, sh * 0.64, -size / 2, -size * 0.62, size, size * 0.64);
    ctx.restore();
    // Crackling lightning halo arcs around fern crown
    ctx.save();
    ctx.strokeStyle = clip === 'attack' ? 'rgba(255, 246, 130, 0.95)' : 'rgba(255, 215, 78, 0.58)';
    ctx.lineWidth = clip === 'attack' ? 2.6 : 1.7;
    for (let k = 0; k < 3; k++) {
      const a0 = simTime * 4.5 + k * 2.1 + uid;
      ctx.beginPath();
      const rx = Math.cos(a0) * 28;
      const ry = -62 + Math.sin(a0) * 14;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.sin(simTime * 30 + k) * 9, ry - 9);
      ctx.lineTo(rx + Math.cos(simTime * 27 + k) * 13, ry - 18);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  } else if (id === 'sunspire') {
    // Tall regal solar lotus spire with rotating radiant prism orb overhead
    const breath = Math.sin(phase * 0.7) * 2;
    const flare = clip === 'attack' ? atkCurve : 0.25 + 0.2 * Math.sin(simTime * 3.8 + uid);
    // Radiant back aura behind crown
    const sg = ctx.createRadialGradient(0, -76, 4, 0, -76, 36 + flare * 20);
    sg.addColorStop(0, `rgba(255, 248, 175, ${0.42 + flare * 0.35})`);
    sg.addColorStop(0.55, `rgba(255, 178, 48, ${0.22 + flare * 0.25})`);
    sg.addColorStop(1, 'rgba(255, 140, 20, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, -76, 44 + flare * 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(-recoil * 5, breath * 0.4);
    ctx.rotate(Math.sin(phase * 0.4) * 0.025);
    ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();

    // Rotating golden sun prism rays above crown
    ctx.save();
    ctx.translate(0, -88 + breath);
    ctx.rotate(simTime * (clip === 'attack' ? 5.2 : 1.5));
    ctx.strokeStyle = `rgba(255, 232, 118, ${0.55 + flare * 0.45})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 7, Math.sin(ang) * 7);
      ctx.lineTo(Math.cos(ang) * (13 + flare * 6), Math.sin(ang) * (13 + flare * 6));
      ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'willowward') {
    // Graceful weeping willow curtain sway + orbiting emerald cleansing wisps
    const sway = Math.sin(phase * 0.65) * 4.5;
    const pulseS = clip === 'special' ? 1 + atkCurve * 0.14 : 1 + Math.sin(phase * 0.9) * 0.02;
    // Back emerald wisps
    for (let i = 0; i < 4; i++) {
      const a = simTime * 1.5 + i * (Math.PI / 2) + uid;
      if (Math.sin(a) < 0) {
        ctx.fillStyle = 'rgba(110, 255, 212, 0.55)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 38, -48 + Math.sin(a) * 12 + Math.sin(simTime * 2.5 + i) * 5, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.save();
    ctx.scale(pulseS, pulseS);
    ctx.drawImage(img, 0, 0, sw, sh * 0.45, -size / 2, -size, size, size * 0.45 + 2);
    ctx.save();
    ctx.transform(1, 0, sway * 0.012, 1, 0, 0);
    ctx.drawImage(img, 0, sh * 0.44, sw, sh * 0.56, -size / 2 + sway * 0.35, -size * 0.56, size, size * 0.56);
    ctx.restore();
    ctx.restore();
    // Front emerald wisps
    for (let i = 0; i < 4; i++) {
      const a = simTime * 1.5 + i * (Math.PI / 2) + uid;
      if (Math.sin(a) >= 0) {
        ctx.fillStyle = '#92ffe0';
        ctx.shadowColor = '#28e0aa';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 40, -45 + Math.sin(a) * 12 + Math.sin(simTime * 2.5 + i) * 5, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  } else {
    // Bloomweaver: floating levitation + orbiting pink lotus petals + glowing golden orb
    const hover = Math.sin(phase * 0.85) * -5 - (clip === 'special' ? atkCurve * 12 : 0);
    const pulseS = clip === 'special' ? 1 + atkCurve * 0.14 : 1 + Math.sin(phase) * 0.025;
    ctx.save();
    ctx.translate(0, hover);
    ctx.scale(pulseS, pulseS);
    ctx.rotate(Math.sin(phase * 0.45) * 0.032);
    ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();

    // Orbiting cherry-pink lotus petals in 3D
    for (let i = 0; i < 5; i++) {
      const a = simTime * 1.6 + i * ((Math.PI * 2) / 5) + uid;
      const px = Math.cos(a) * 36;
      const py = hover - 42 + Math.sin(a) * 12 + Math.sin(simTime * 2 + i) * 5;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + Math.sin(simTime * 3 + i));
      ctx.fillStyle = Math.sin(a) >= 0 ? '#ffa6d4' : 'rgba(244, 130, 190, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (animState === 'critical') {
    // Low-HP warning amber/coral base shimmer so wounded guardians read naturally on the field
    const cp = 0.16 + 0.14 * Math.sin(simTime * 7 + uid);
    const cg = ctx.createRadialGradient(0, -34, 4, 0, -34, 42);
    cg.addColorStop(0, `rgba(255, 118, 92, ${cp})`);
    cg.addColorStop(1, 'rgba(255, 65, 50, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, -34, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hitFlash > 0.02) {
    drawHitFlashGlow(ctx, size, hitFlash);
  }

  ctx.restore();
}

/**
 * Custom per-enemy articulated renderer:
 * - Greyling: true alternating 2-leg ground walk stride
 * - Mirewing: true independent rapid insect wing-flaps + banking + dangling legs
 * - Shardback: heavy 4-leg alternating stomp + cascading crystal prism glints
 * - Hushcap: pulsing jellyfish bell cap + 5 independent phase-lagged trailing tentacles
 * - Rootmaw: colossal alternating earth-stomp legs + swinging magma hammer arm + roaring jaw glow
 */
export function drawArticulatedEnemy(
  ctx: CanvasRenderingContext2D,
  id: EnemyId,
  img: HTMLImageElement,
  x: number,
  y: number,
  depthScale: number,
  clip: AnimClip,
  clipTime: number,
  clipDuration: number,
  simTime: number,
  uid: number,
  baseScale: number,
  isFlying: boolean,
  flyHeight: number,
  slowed: boolean,
  bankAngle: number,
  hitFlash: number,
  bossPhase: 1 | 2 | 3 = 1,
  formationGuarded = false,
  packBonus = false,
  bossRoaring = false,
  spawnAge = 1,
  rooted = false,
  telegraphing = false,
  moveSpeedMult = 1,
  shadowRgb = '8, 22, 12'
): void {
  if (!img.complete || img.naturalWidth === 0) return;

  const animState = resolveEnemyAnimState(clip, spawnAge, rooted, telegraphing, bossRoaring);
  const enter = computeEnterProgress(spawnAge);
  const isPlantingFeet = clip === 'attack' || animState === 'stop';
  const speedMod =
    isPlantingFeet
      ? 0.08
      : Math.max(0.25, moveSpeedMult) * (slowed ? 0.48 : 1) * (packBonus ? 1.18 : 1) * (bossPhase >= 2 ? 1.18 : 1);
  const lift = isFlying ? 52 * flyHeight : 0;
  const totalScale = baseScale * 0.92 * depthScale * (bossPhase === 3 ? 1.06 : 1) * enter.scaleMul;
  const size = 108;
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;

  // Dynamic 3D ground shadow tinted to active biome
  drawDirectionalGroundShadow(
    ctx,
    x + enter.offsetX,
    y,
    (isFlying ? 21 : 29) * totalScale,
    (isFlying ? 8 : 10) * totalScale,
    lift,
    (isFlying ? 0.25 : 0.38) * enter.alpha,
    shadowRgb
  );

  // Formation guard amethyst shimmer when protected behind Shardback / Sootwarden
  if (formationGuarded) {
    ctx.save();
    ctx.strokeStyle = 'rgba(202, 145, 255, 0.72)';
    ctx.lineWidth = 2.2 * depthScale;
    ctx.beginPath();
    ctx.arc(x + enter.offsetX - 10 * depthScale, y - 34 * depthScale, 32 * depthScale, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (enter.alpha < 0.99) {
    ctx.globalAlpha = enter.alpha;
  }
  ctx.translate(x + enter.offsetX, y + 6 - lift);
  ctx.scale(totalScale, totalScale);

  // Death collapse animation
  if (clip === 'death') {
    const dp = Math.min(1, clipTime / Math.max(0.12, clipDuration));
    const ease = dp * dp;
    ctx.globalAlpha = Math.max(0, 1 - Math.pow(dp, 1.35));
    ctx.translate(ease * 18, ease * (id === 'hushcap' ? -20 : 22));
    ctx.rotate(ease * (id === 'hushcap' ? -0.5 : 1.05));
    ctx.scale(1 + ease * 0.16, Math.max(0.18, 1 - ease * 0.68));
    ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();
    return;
  }

  const attackP = clip === 'attack' ? Math.min(1, clipTime / Math.max(0.08, clipDuration)) : 0;
  const massFactor =
    id === 'rootmaw' || id === 'vesperion' || id === 'pyrecolossus'
      ? 0.35
      : id === 'shardback' || id === 'shellmite' || id === 'sootwarden'
      ? 0.58
      : 1.0;
  const hitRecoil = computeHitReaction(clip, clipTime, clipDuration, 9.5 * massFactor);
  const hitTilt = clip === 'hit' ? Math.sin(Math.min(1, clipTime / Math.max(0.06, clipDuration)) * Math.PI) * 0.095 * massFactor : 0;
  const rootShudder = animState === 'stop' ? Math.sin(simTime * 22 + uid) * 1.6 : 0;
  ctx.translate(hitRecoil + rootShudder, 0);
  if (hitTilt > 0.002) ctx.rotate(hitTilt);
  if (animState === 'telegraph') {
    ctx.scale(0.97 + Math.sin(simTime * 16) * 0.03, 1.03 - Math.sin(simTime * 16) * 0.03);
  }

  if (id === 'greyling') {
    const stride = isPlantingFeet ? uid * 1.9 : simTime * 6.4 * speedMod + uid * 1.9;
    const attackSwing = clip === 'attack' ? (attackP < 0.35 ? -attackP * 0.5 : Math.sin(((attackP - 0.35) / 0.65) * Math.PI) * 0.32) : 0;
    const torsoBob = isPlantingFeet ? 0 : -Math.abs(Math.sin(stride)) * (packBonus ? 6.8 : 5.2);
    const torsoRot = (packBonus ? -0.14 : -0.06) + (isPlantingFeet ? 0 : Math.sin(stride) * 0.055) - attackSwing;
    if (clip === 'attack') ctx.translate(-Math.sin(attackP * Math.PI) * 14, 0);
    drawSteppedBody(ctx, img, size, stride, isPlantingFeet ? 0 : packBonus ? 10 : 8.5, isPlantingFeet ? 0 : 11.5, 0.62, torsoBob, torsoRot, false, hitFlash);
  } else if (id === 'shardback') {
    const stride = isPlantingFeet ? uid * 1.3 : simTime * 4.5 * speedMod + uid * 1.3;
    const attackRam = clip === 'attack' ? -Math.sin(attackP * Math.PI) * 14 : 0;
    ctx.translate(attackRam, 0);
    const bob = isPlantingFeet ? 0 : -Math.abs(Math.sin(stride)) * 3.8;
    drawSteppedBody(ctx, img, size, stride, isPlantingFeet ? 0 : 6.2, isPlantingFeet ? 0 : 8.5, 0.68, bob, isPlantingFeet ? -0.04 : Math.sin(stride) * 0.032, false, hitFlash);

    // Cascading purple amethyst crystal glint shimmer across the spikes
    const glintX = -24 + ((simTime * 38 + uid * 19) % 52);
    const glintA = 0.5 + 0.5 * Math.sin(simTime * 5 + uid);
    ctx.save();
    ctx.fillStyle = `rgba(242, 214, 255, ${0.55 * glintA})`;
    ctx.beginPath();
    ctx.moveTo(glintX, -76);
    ctx.lineTo(glintX + 3, -69);
    ctx.lineTo(glintX + 10, -66);
    ctx.lineTo(glintX + 3, -63);
    ctx.lineTo(glintX, -56);
    ctx.lineTo(glintX - 3, -63);
    ctx.lineTo(glintX - 10, -66);
    ctx.lineTo(glintX - 3, -69);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (id === 'rootmaw') {
    // COLOSSAL 3-PHASE SIEGE GIANT: Alternating heavy stomping legs + overhead swinging magma fist + phase aura!
    const stride = simTime * 3.1 * speedMod + uid * 1.7;
    const stompLift = -Math.max(0, Math.sin(stride)) * 7;
    const swing =
      clip === 'attack'
        ? attackP < 0.42
          ? Math.sin((attackP / 0.42) * Math.PI * 0.5) * -0.45 // raise high!
          : Math.sin(((attackP - 0.42) / 0.58) * Math.PI) * 0.55 // slam down!
        : bossRoaring
        ? -0.36 + Math.sin(simTime * 28) * 0.08
        : Math.sin(stride) * 0.06;

    // Phase 2/3 fiery aura ring beneath boss
    if (bossPhase >= 2 || bossRoaring) {
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(simTime * (bossPhase === 3 ? 11 : 6));
      ctx.strokeStyle =
        bossPhase === 3
          ? `rgba(255, 224, 110, ${0.45 + pulse * 0.45})`
          : `rgba(255, 128, 42, ${0.4 + pulse * 0.35})`;
      ctx.lineWidth = bossRoaring ? 4.2 : 3;
      ctx.beginPath();
      ctx.ellipse(0, -2, bossRoaring ? 52 : 42, bossRoaring ? 19 : 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Step 1: Independent massive legs (firmly planted during overhead hammer slam)
    drawSteppedBody(ctx, img, size, stride, isPlantingFeet ? 0 : 8.8, isPlantingFeet ? 0 : 12.5, 0.63, isPlantingFeet ? 0 : stompLift, isPlantingFeet ? -0.03 : Math.sin(stride) * 0.055, false, 0);

    // Step 2: Independent magma-cracked swinging hammer arm
    ctx.save();
    ctx.translate(-8, -46 + stompLift);
    ctx.rotate(swing);
    ctx.drawImage(img, 0, sh * 0.25, sw * 0.36, sh * 0.5, -size * 0.42, -size * 0.16, size * 0.36, size * 0.5);
    ctx.restore();

    // Step 3: Pulsing molten magma chest core & roaring jaw glow (intensifies dramatically in Phase 2 & 3!)
    const coreScale = bossPhase === 3 ? 42 : bossPhase === 2 ? 34 : 28;
    const magmaPulse =
      (bossPhase === 3 ? 0.52 : bossPhase === 2 ? 0.38 : 0.26) +
      0.22 * Math.sin(simTime * (bossPhase === 3 ? 9 : 5.2) + uid) +
      (clip === 'attack' || bossRoaring ? 0.36 : 0);
    const mg = ctx.createRadialGradient(-4, -46 + stompLift, 2, -4, -46 + stompLift, coreScale);
    mg.addColorStop(0, bossPhase === 3 ? `rgba(255, 250, 185, ${Math.min(1, magmaPulse)})` : `rgba(255, 224, 120, ${Math.min(1, magmaPulse)})`);
    mg.addColorStop(0.5, `rgba(255, 108, 22, ${Math.min(0.85, magmaPulse * 0.6)})`);
    mg.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(-4, -46 + stompLift, coreScale, 0, Math.PI * 2);
    ctx.fill();

    if (hitFlash > 0.02) {
      drawHitFlashGlow(ctx, size, hitFlash, -size * 0.46 + stompLift);
    }
  } else if (id === 'mirewing') {
    // TRUE ARTICULATED INSECT/MOSQUITO:
    // Rapid independent translucent wing-beat flaps pivoted at thorax shoulder + buzzing bob + banking + curling abdomen!
    const wingBeat = Math.sin(simTime * (isFlying ? 44 : 18) * speedMod + uid);
    const hoverBob = isFlying ? Math.sin(simTime * 7.5 + uid) * 6 : -Math.abs(Math.sin(simTime * 8 + uid)) * 3;
    const attackDive = clip === 'attack' ? -Math.sin(attackP * Math.PI) * 14 : 0;

    ctx.save();
    ctx.translate(attackDive, hoverBob);
    ctx.rotate(isFlying ? Math.max(-0.34, Math.min(0.34, bankAngle)) + Math.sin(simTime * 5) * 0.04 : 0);

    // Rapid blurred translucent wing-arc smear behind thorax
    if (isFlying) {
      ctx.save();
      ctx.translate(6, -54);
      ctx.fillStyle = 'rgba(220, 255, 240, 0.24)';
      ctx.beginPath();
      ctx.ellipse(16, -12, 34, 22, -0.35 + wingBeat * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Articulated upper wing slice flapping sharply around thorax pivot
    ctx.save();
    ctx.translate(8, -54);
    ctx.rotate(wingBeat * (isFlying ? 0.48 : 0.16) - 0.18);
    ctx.scale(1, isFlying ? 0.68 + Math.abs(wingBeat) * 0.42 : 0.95);
    ctx.drawImage(img, sw * 0.18, 0, sw * 0.72, sh * 0.48, -size * 0.34, -size * 0.46, size * 0.72, size * 0.48);
    ctx.restore();

    // Main wasp body, stinger abdomen, head, and dangling legs
    ctx.save();
    ctx.translate(0, Math.sin(simTime * 9 + uid) * 1.6);
    ctx.drawImage(img, 0, sh * 0.34, sw, sh * 0.66, -size / 2, -size * 0.66, size, size * 0.66);
    ctx.restore();

    // Sharp glowing amber eye glint
    ctx.fillStyle = 'rgba(255, 196, 65, 0.75)';
    ctx.beginPath();
    ctx.arc(-20, -40, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (hitFlash > 0.02) {
      drawHitFlashGlow(ctx, size, hitFlash, -size * 0.44 + hoverBob);
    }
  } else if (id === 'hushcap') {
    // TRUE JELLYFISH: Pulsing umbrella bell cap driving buoyancy + 5 independent undulating violet tentacles!
    const bellCycle = simTime * 3.8 * speedMod + uid;
    const bellExpand = Math.sin(bellCycle);
    const rise = -10 - Math.max(0, bellExpand) * 9 - (clip === 'special' ? Math.sin(simTime * 20) * 3 : 0);
    const splitY = 0.44;

    ctx.save();
    ctx.translate(0, rise);

    // 5 independent vertical undulating tentacle strands lagging smoothly behind the bell
    const strips = 5;
    const srcW = sw / strips;
    const dstW = size / strips;
    for (let i = 0; i < strips; i++) {
      const swayX = Math.sin(bellCycle - 1.2 + i * 0.75) * (6 + Math.abs(i - 2) * 1.8);
      const swayStretch = 1 + Math.cos(bellCycle - 0.9 + i * 0.5) * 0.07;
      ctx.save();
      ctx.translate(-size / 2 + (i + 0.5) * dstW + swayX * 0.45, -size * (1 - splitY));
      ctx.rotate(swayX * 0.018);
      ctx.scale(1, swayStretch);
      ctx.drawImage(img, i * srcW, sh * splitY, srcW + 1, sh * (1 - splitY), -dstW / 2, 0, dstW + 1, size * (1 - splitY));
      ctx.restore();
    }

    // Umbrella bell cap expands horizontally & squashes vertically on propulsion stroke
    ctx.save();
    ctx.translate(0, -size * (1 - splitY));
    ctx.scale(1 - bellExpand * 0.095, 1 + bellExpand * 0.095);
    ctx.drawImage(img, 0, 0, sw, sh * splitY + 3, -size / 2, -size * splitY, size, size * splitY + 3);
    // Warm glowing orange gill aura under the mushroom cap
    const gill = 0.25 + 0.2 * Math.max(0, bellExpand) + (clip === 'special' ? 0.35 : 0);
    const gg = ctx.createRadialGradient(0, -6, 4, 0, 4, 34);
    gg.addColorStop(0, `rgba(255, 198, 92, ${gill})`);
    gg.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    if (hitFlash > 0.02) {
      drawHitFlashGlow(ctx, size, hitFlash, -size * 0.48 + rise);
    }
  } else if (id === 'blightrunner') {
    // Rapid low crouching sprint stride with dust bounce
    const stride = simTime * 9.8 * speedMod + uid * 1.5;
    const bob = -Math.abs(Math.sin(stride)) * 8;
    const lunge = clip === 'attack' ? -Math.sin(attackP * Math.PI) * 16 : 0;
    ctx.translate(lunge, 0);
    drawSteppedBody(ctx, img, size, stride, 12.5, 13.5, 0.6, bob, -0.18 + Math.sin(stride) * 0.06, false, hitFlash);
  } else if (id === 'sporehex') {
    // Hovering hooded shaman + pulsing glowing violet healing orb atop staff
    const hover = -6 + Math.sin(simTime * 2.8 + uid) * 5.5;
    const pulse = 0.4 + 0.35 * Math.sin(simTime * 5 + uid) + (clip === 'special' ? 0.35 : 0);
    ctx.save();
    ctx.translate(0, hover);
    ctx.rotate(Math.sin(simTime * 1.6 + uid) * 0.035);
    ctx.drawImage(img, -size / 2, -size, size, size);
    const og = ctx.createRadialGradient(-24, -74, 2, -24, -74, 22);
    og.addColorStop(0, `rgba(242, 185, 255, ${Math.min(1, pulse)})`);
    og.addColorStop(0.5, `rgba(178, 86, 255, ${pulse * 0.6})`);
    og.addColorStop(1, 'rgba(140, 40, 220, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(-24, -74, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (hitFlash > 0.02) drawHitFlashGlow(ctx, size, hitFlash, -size * 0.48 + hover);
  } else if (id === 'shellmite') {
    // Chunky armored scuttle gait + turquoise crystal sheen
    const stride = isPlantingFeet ? uid * 1.1 : simTime * 5.2 * speedMod + uid * 1.1;
    const bob = isPlantingFeet ? 0 : -Math.abs(Math.sin(stride)) * 3.5;
    const ram = clip === 'attack' ? -Math.sin(attackP * Math.PI) * 14 : 0;
    ctx.translate(ram, 0);
    drawSteppedBody(ctx, img, size, stride, isPlantingFeet ? 0 : 6.8, isPlantingFeet ? 0 : 9.5, 0.68, bob, isPlantingFeet ? -0.035 : Math.sin(stride) * 0.03, false, hitFlash);
    const glint = 0.4 + 0.5 * Math.sin(simTime * 4.5 + uid);
    ctx.fillStyle = `rgba(135, 255, 240, ${glint * 0.7})`;
    ctx.beginPath();
    ctx.arc(-6 + ((simTime * 28 + uid * 13) % 34), -58, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'galewisp') {
    // Drifting figure-8 ribbon flutter + cyan wind trail glow
    const hoverX = Math.sin(simTime * 4.2 + uid) * 5;
    const hoverY = Math.sin(simTime * 8.4 + uid) * 6;
    const flap = Math.sin(simTime * 28 + uid);
    ctx.save();
    ctx.translate(hoverX, hoverY);
    ctx.rotate(Math.max(-0.3, Math.min(0.3, bankAngle)) + Math.sin(simTime * 4) * 0.05);
    // Soft wind halo
    const wg = ctx.createRadialGradient(0, -48, 4, 0, -48, 40);
    wg.addColorStop(0, 'rgba(155, 252, 255, 0.34)');
    wg.addColorStop(1, 'rgba(90, 225, 255, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(0, -48, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(1 + flap * 0.06, 1 - flap * 0.05);
    ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();
    if (hitFlash > 0.02) drawHitFlashGlow(ctx, size, hitFlash, -size * 0.45 + hoverY);
  } else if (id === 'sootwarden') {
    // Heavy iron march + forward dark-ash glowing energy wall shield
    const stride = isPlantingFeet ? uid * 1.4 : simTime * 4.0 * speedMod + uid * 1.4;
    const bob = isPlantingFeet ? 0 : -Math.abs(Math.sin(stride)) * 4;
    const bash = clip === 'attack' ? -Math.sin(attackP * Math.PI) * 14 : 0;
    ctx.translate(bash, 0);
    drawSteppedBody(ctx, img, size, stride, isPlantingFeet ? 0 : 6.2, isPlantingFeet ? 0 : 8.8, 0.65, bob, isPlantingFeet ? -0.04 : Math.sin(stride) * 0.035, false, hitFlash);
    // Subtle glowing amber ember core behind shield
    ctx.fillStyle = 'rgba(255, 165, 68, 0.36)';
    ctx.beginPath();
    ctx.arc(-20, -44 + bob, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'cinderimp') {
    // Frantic bouncy imp sprint + blazing molten flame flicker (flipped to face left toward defenders)
    const stride = simTime * 10.5 * speedMod + uid * 2.3;
    const hop = -Math.abs(Math.sin(stride)) * 11;
    ctx.save();
    ctx.scale(-1, 1);
    const fg = ctx.createRadialGradient(0, -42 + hop, 4, 0, -42 + hop, 36);
    fg.addColorStop(0, 'rgba(255, 240, 140, 0.55)');
    fg.addColorStop(0.55, 'rgba(255, 108, 22, 0.32)');
    fg.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -42 + hop, 36, 0, Math.PI * 2);
    ctx.fill();
    drawSteppedBody(ctx, img, size, stride, 10.5, 12, 0.64, hop, -0.15 + Math.sin(stride) * 0.09, false, hitFlash);
    ctx.restore();
  } else if (id === 'vesperion') {
    // BOSS 2: Majestic spectral lunar moth-stag with wide flapping wings & orbiting moons
    const wing = Math.sin(simTime * (bossPhase >= 2 ? 7.5 : 4.8) + uid);
    const hover = -14 + Math.sin(simTime * 2.3 + uid) * 9 - (bossRoaring ? 10 : 0);
    // Phase aura ring beneath
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(simTime * (bossPhase === 3 ? 10 : 5));
    ctx.strokeStyle =
      bossPhase === 3
        ? `rgba(215, 255, 255, ${0.5 + pulse * 0.45})`
        : bossPhase === 2
        ? `rgba(110, 232, 255, ${0.42 + pulse * 0.38})`
        : `rgba(145, 210, 255, ${0.28 + pulse * 0.25})`;
    ctx.lineWidth = bossRoaring ? 4.5 : 3;
    ctx.beginPath();
    ctx.ellipse(0, -2, bossRoaring ? 56 : 44, bossRoaring ? 20 : 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(0, hover);
    // Orbiting silver crescent motes (back)
    for (let i = 0; i < 3; i++) {
      const a = simTime * 1.9 + i * ((Math.PI * 2) / 3);
      if (Math.sin(a) < 0) {
        ctx.fillStyle = 'rgba(180, 245, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 48, -52 + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.scale(1 + wing * 0.055, 1 - wing * 0.035);
    ctx.drawImage(img, -size / 2, -size, size, size);
    // Lunar chest glow
    const lg = ctx.createRadialGradient(0, -48, 3, 0, -48, bossPhase === 3 ? 40 : 28);
    lg.addColorStop(0, bossPhase === 3 ? 'rgba(235, 255, 255, 0.85)' : 'rgba(130, 236, 255, 0.55)');
    lg.addColorStop(1, 'rgba(60, 180, 255, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, -48, bossPhase === 3 ? 40 : 28, 0, Math.PI * 2);
    ctx.fill();
    // Orbiting silver crescent motes (front)
    for (let i = 0; i < 3; i++) {
      const a = simTime * 1.9 + i * ((Math.PI * 2) / 3);
      if (Math.sin(a) >= 0) {
        ctx.fillStyle = '#e6fcff';
        ctx.shadowColor = '#7cf5ff';
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 50, -48 + Math.sin(a) * 15, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
    if (hitFlash > 0.02) drawHitFlashGlow(ctx, size, hitFlash, -size * 0.48 + hover);
  } else if (id === 'pyrecolossus') {
    // BOSS 3: Colossal obsidian-and-blossom final titan with blazing magma core & roaring slams
    const stride = simTime * 2.8 * speedMod + uid * 1.8;
    const stompLift = -Math.max(0, Math.sin(stride)) * 8;
    const swing =
      clip === 'attack'
        ? attackP < 0.4
          ? Math.sin((attackP / 0.4) * Math.PI * 0.5) * -0.48
          : Math.sin(((attackP - 0.4) / 0.6) * Math.PI) * 0.58
        : bossRoaring
        ? -0.38 + Math.sin(simTime * 26) * 0.09
        : Math.sin(stride) * 0.055;

    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(simTime * (bossPhase === 3 ? 12 : 6));
    ctx.strokeStyle =
      bossPhase === 3
        ? `rgba(255, 232, 120, ${0.6 + pulse * 0.4})`
        : bossPhase === 2
        ? `rgba(255, 130, 48, ${0.48 + pulse * 0.35})`
        : `rgba(255, 185, 85, ${0.3 + pulse * 0.2})`;
    ctx.lineWidth = bossRoaring ? 4.8 : 3.2;
    ctx.beginPath();
    ctx.ellipse(0, -2, bossRoaring ? 60 : 48, bossRoaring ? 22 : 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawSteppedBody(ctx, img, size, stride, isPlantingFeet ? 0 : 9.2, isPlantingFeet ? 0 : 13, 0.62, isPlantingFeet ? 0 : stompLift, isPlantingFeet ? -0.03 : Math.sin(stride) * 0.05, false, 0);

    // Independent obsidian-flame hammer arm
    ctx.save();
    ctx.translate(-8, -48 + stompLift);
    ctx.rotate(swing);
    ctx.drawImage(img, 0, sh * 0.22, sw * 0.36, sh * 0.52, -size * 0.44, -size * 0.16, size * 0.36, size * 0.52);
    ctx.restore();

    // Intense blazing magma core + golden blossom aura
    const coreR = bossPhase === 3 ? 48 : bossPhase === 2 ? 38 : 30;
    const coreA = (bossPhase === 3 ? 0.62 : bossPhase === 2 ? 0.44 : 0.3) + 0.24 * Math.sin(simTime * 8 + uid) + (bossRoaring ? 0.3 : 0);
    const pg = ctx.createRadialGradient(-2, -52 + stompLift, 2, -2, -52 + stompLift, coreR);
    pg.addColorStop(0, `rgba(255, 250, 195, ${Math.min(1, coreA)})`);
    pg.addColorStop(0.5, `rgba(255, 128, 32, ${Math.min(0.85, coreA * 0.65)})`);
    pg.addColorStop(1, 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(-2, -52 + stompLift, coreR, 0, Math.PI * 2);
    ctx.fill();

    if (hitFlash > 0.02) drawHitFlashGlow(ctx, size, hitFlash, -size * 0.46 + stompLift);
  }

  ctx.restore();
}
