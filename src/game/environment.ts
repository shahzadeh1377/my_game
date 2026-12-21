import {
  ActiveStageEvent,
  AmbientMote,
  StageDef,
} from './types';

export interface EnvRenderContext {
  stage: StageDef;
  demoTime: number;
  parallaxX: number;
  parallaxY: number;
  stageEvent: ActiveStageEvent | null;
  ambientMotes: AmbientMote[];
  logicalWidth: number;
  logicalHeight: number;
  getLaneY: (lane: number) => number;
}

/**
 * Multi-layer landmark-aligned living world FX for all 6 realms.
 * Every waterfall, lantern, lotus pond, crystal bed, volcano plume, mushroom cluster,
 * and caustic pool matches the exact coordinates of its painted stage backdrop.
 */
export function renderEnvironmentLife(
  ctx: CanvasRenderingContext2D,
  env: EnvRenderContext
): void {
  const { stage, demoTime: t, parallaxX: px, stageEvent, logicalWidth, getLaneY } = env;
  ctx.save();

  // Horizon aerial-perspective mist separating distant arches from combat courtyard
  const haze = ctx.createLinearGradient(0, 165, 0, 305);
  haze.addColorStop(
    0,
    stage.ambientType === 'ember' || stage.ambientType === 'ash'
      ? 'rgba(255, 165, 85, 0.14)'
      : stage.ambientType === 'lunar'
      ? 'rgba(130, 225, 255, 0.15)'
      : stage.ambientType === 'aqua'
      ? 'rgba(110, 255, 232, 0.15)'
      : stage.ambientType === 'mist'
      ? 'rgba(165, 248, 255, 0.14)'
      : 'rgba(218, 252, 230, 0.15)'
  );
  haze.addColorStop(1, 'rgba(210, 250, 232, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 165, logicalWidth, 140);

  const shiftX = px * 6;

  switch (stage.ambientType) {
    case 'pollen':
      renderCourtyardLandmarks(ctx, t, shiftX);
      break;
    case 'mist':
      renderGlasswaterLandmarks(ctx, t, shiftX);
      break;
    case 'ember':
      renderEmberrootLandmarks(ctx, t, shiftX);
      break;
    case 'lunar':
      renderMoonveilLandmarks(ctx, t, shiftX);
      break;
    case 'aqua':
      renderSunkenLandmarks(ctx, t, shiftX);
      break;
    case 'ash':
      renderAshenLandmarks(ctx, t, shiftX);
      break;
  }

  // Live tactical stage event highlight ribbon across the affected lane
  if (stageEvent) {
    const ly = getLaneY(stageEvent.lane);
    const pulse = 0.14 + 0.06 * Math.sin(t * 5);
    const evGrad = ctx.createLinearGradient(195, ly - 38, 1210, ly + 28);
    if (stageEvent.kind === 'sunbeam' || stageEvent.kind === 'phoenix_bloom') {
      evGrad.addColorStop(0, `rgba(255, 240, 145, ${pulse * 1.4})`);
      evGrad.addColorStop(0.55, `rgba(255, 210, 95, ${pulse})`);
      evGrad.addColorStop(1, 'rgba(255, 190, 70, 0)');
    } else if (
      stageEvent.kind === 'mist_veil' ||
      stageEvent.kind === 'lunar_veil' ||
      stageEvent.kind === 'tidal_surge'
    ) {
      evGrad.addColorStop(0, `rgba(120, 245, 255, ${pulse * 1.15})`);
      evGrad.addColorStop(0.55, `rgba(95, 232, 245, ${pulse * 1.25})`);
      evGrad.addColorStop(1, 'rgba(95, 232, 245, 0)');
    } else {
      evGrad.addColorStop(0, `rgba(255, 130, 48, ${pulse * 1.25})`);
      evGrad.addColorStop(0.55, `rgba(255, 92, 28, ${pulse})`);
      evGrad.addColorStop(1, 'rgba(255, 92, 28, 0)');
    }
    ctx.fillStyle = evGrad;
    ctx.fillRect(190, ly - 38, 1020, 62);
  }

  ctx.restore();
}

function drawWaterfallColumn(
  ctx: CanvasRenderingContext2D,
  t: number,
  x: number,
  yTop: number,
  width: number,
  height: number,
  rgb: string,
  streaks: number,
  speed: number
): void {
  // Soft elliptical veil glow (no hard rectangular box edges!)
  const cx = x + width * 0.5;
  const cy = yTop + height * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, Math.max(0.5, height / Math.max(1, width)));
  const veil = ctx.createRadialGradient(0, 0, width * 0.08, 0, 0, width * 0.62);
  veil.addColorStop(0, `rgba(${rgb}, 0.22)`);
  veil.addColorStop(0.6, `rgba(${rgb}, 0.1)`);
  veil.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = veil;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tapered feathered vertical water streaks
  for (let i = 0; i < streaks; i++) {
    const prog = (t * speed + i / streaks + Math.sin(i * 1.7) * 0.15) % 1;
    const edgeFade = Math.sin(prog * Math.PI);
    const sy = yTop + prog * Math.max(12, height - 28);
    const sx = x + ((i + 0.5) / streaks) * width + Math.sin(t * 3 + i) * 2.2;
    const len = 18 + (i % 3) * 10;
    const sGrad = ctx.createLinearGradient(sx, sy, sx, sy + len);
    const alpha = (0.16 + 0.22 * edgeFade) * (0.75 + 0.25 * Math.sin(t * 5 + i * 1.3));
    sGrad.addColorStop(0, `rgba(${rgb}, 0)`);
    sGrad.addColorStop(0.45, `rgba(${rgb}, ${alpha.toFixed(3)})`);
    sGrad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.strokeStyle = sGrad;
    ctx.lineWidth = 2.6 + (i % 2) * 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.sin(t * 2.2 + i) * 1.6, sy + Math.min(len, yTop + height - sy));
    ctx.stroke();
  }

  // Splash mist cushion at bottom
  const mistR = width * 0.88 + Math.sin(t * 3.1 + x) * 6;
  const mist = ctx.createRadialGradient(cx, yTop + height, 3, cx, yTop + height, mistR);
  mist.addColorStop(0, `rgba(${rgb}, 0.32)`);
  mist.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.ellipse(cx, yTop + height, mistR, mistR * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPulsingGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  innerRgba: string,
  outerRgba: string
): void {
  const g = ctx.createRadialGradient(x, y, 2, x, y, radius);
  g.addColorStop(0, innerRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function renderCourtyardLandmarks(ctx: CanvasRenderingContext2D, t: number, shiftX: number): void {
  // Real painted left waterfall (175..245, y=155..320) & lower-left mini fall (55..145, y=585..710)
  drawWaterfallColumn(ctx, t, 178 - shiftX, 155, 62, 165, '220, 252, 255', 6, 0.72);
  drawWaterfallColumn(ctx, t, 60 - shiftX * 0.5, 588, 78, 120, '210, 250, 255', 5, 0.65);

  // Warm hanging lantern breathing halos
  const lanterns: Array<[number, number, number]> = [
    [90, 210, 44],
    [170, 145, 36],
    [285, 110, 32],
    [1045, 190, 26],
  ];
  for (let i = 0; i < lanterns.length; i++) {
    const [lx, ly, lr] = lanterns[i];
    const sway = Math.sin(t * 1.9 + i * 1.7) * 3;
    const pulse = 0.22 + 0.1 * Math.sin(t * 3.8 + i * 2.1);
    drawPulsingGlow(
      ctx,
      lx + sway - shiftX * 0.7,
      ly,
      lr,
      `rgba(255, 226, 130, ${pulse})`,
      'rgba(255, 176, 65, 0)'
    );
  }

  // Central violet crystal tree canopy shimmer
  const cp = 0.12 + 0.06 * Math.sin(t * 2.4);
  drawPulsingGlow(
    ctx,
    735 - shiftX * 0.4,
    185,
    125,
    `rgba(195, 135, 255, ${cp})`,
    'rgba(155, 92, 255, 0)'
  );

  // Foreground amethyst crystal glints along bottom border
  for (let i = 0; i < 4; i++) {
    const cx = 180 + i * 290 + Math.sin(t * 0.9 + i) * 10;
    const alpha = 0.18 + 0.16 * Math.max(0, Math.sin(t * 2.6 + i * 1.8));
    drawPulsingGlow(ctx, cx, 682, 34, `rgba(210, 150, 255, ${alpha})`, 'rgba(150, 90, 240, 0)');
  }
}

function renderGlasswaterLandmarks(ctx: CanvasRenderingContext2D, t: number, shiftX: number): void {
  // All 3 painted glass-dome waterfalls
  drawWaterfallColumn(ctx, t, 118 - shiftX, 152, 42, 140, '182, 250, 255', 4, 0.78);
  drawWaterfallColumn(ctx, t, 372 - shiftX * 0.8, 178, 60, 168, '195, 252, 255', 5, 0.72);
  drawWaterfallColumn(ctx, t, 848 - shiftX * 0.8, 156, 58, 204, '195, 252, 255', 6, 0.76);

  // Moon orb upper-center-right soft diffusion
  drawPulsingGlow(
    ctx,
    715 - shiftX * 0.3,
    70,
    92,
    `rgba(205, 248, 255, ${0.18 + 0.05 * Math.sin(t * 1.3)})`,
    'rgba(120, 215, 255, 0)'
  );

  // Aqua lotus ponds bottom-left & bottom-right expanding water ripples
  const ponds: Array<[number, number]> = [
    [295, 652],
    [945, 658],
  ];
  for (let p = 0; p < ponds.length; p++) {
    const [bx, by] = ponds[p];
    for (let i = 0; i < 3; i++) {
      const cyc = (t * 0.42 + i / 3 + p * 0.2) % 1;
      const rx = 28 + cyc * 95;
      ctx.strokeStyle = `rgba(145, 252, 255, ${(1 - cyc) * 0.28})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(bx + (i - 1) * 32, by + (i % 2) * 14, rx, rx * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Subtle floor caustic shimmer bands
  for (let i = 0; i < 4; i++) {
    const cx = 360 + i * 195 + Math.sin(t * 0.9 + i * 1.9) * 32;
    const cy = 345 + (i % 2) * 135;
    const a = 0.09 + 0.05 * Math.sin(t * 2.2 + i);
    drawPulsingGlow(ctx, cx, cy, 80, `rgba(145, 250, 255, ${a})`, 'rgba(120, 230, 255, 0)');
  }
}

function renderEmberrootLandmarks(ctx: CanvasRenderingContext2D, t: number, shiftX: number): void {
  // Left & right molten lava cascades
  drawWaterfallColumn(ctx, t, 145 - shiftX, 355, 130, 120, '255, 145, 42', 6, 0.34);
  drawWaterfallColumn(ctx, t, 1045 - shiftX * 0.7, 368, 145, 115, '255, 132, 34', 6, 0.31);

  // Glowing amber crystal beds
  const crystals: Array<[number, number, number]> = [
    [115, 585, 78],
    [1005, 625, 84],
    [68, 430, 62],
    [1045, 365, 60],
  ];
  for (let i = 0; i < crystals.length; i++) {
    const [cx, cy, r] = crystals[i];
    const pulse = 0.19 + 0.1 * Math.sin(t * 2.6 + i * 1.9);
    drawPulsingGlow(
      ctx,
      cx - shiftX * 0.5,
      cy,
      r,
      `rgba(255, 178, 66, ${pulse})`,
      'rgba(255, 88, 22, 0)'
    );
  }

  // Central sunset arch warm bloom
  drawPulsingGlow(
    ctx,
    680 - shiftX * 0.3,
    195,
    190,
    `rgba(255, 198, 115, ${0.14 + 0.04 * Math.sin(t * 1.1)})`,
    'rgba(255, 110, 42, 0)'
  );
}

function renderMoonveilLandmarks(ctx: CanvasRenderingContext2D, t: number, shiftX: number): void {
  // Moon disc halo
  drawPulsingGlow(
    ctx,
    775 - shiftX * 0.25,
    60,
    115,
    `rgba(182, 238, 255, ${0.22 + 0.06 * Math.sin(t * 1.2)})`,
    'rgba(95, 185, 255, 0)'
  );

  // Misty glowing spiral moon arch center-back
  const archA = 0.15 + 0.07 * Math.sin(t * 1.9);
  drawPulsingGlow(
    ctx,
    815 - shiftX * 0.45,
    248,
    118,
    `rgba(135, 244, 255, ${archA})`,
    'rgba(75, 165, 255, 0)'
  );

  // All 5 painted bioluminescent cyan mushroom clusters
  const cyanFungi: Array<[number, number, number]> = [
    [135, 585, 68],
    [1040, 560, 74],
    [130, 315, 50],
    [295, 110, 52],
    [1140, 290, 58],
  ];
  for (let i = 0; i < cyanFungi.length; i++) {
    const [fx, fy, fr] = cyanFungi[i];
    const pulse = 0.18 + 0.1 * Math.sin(t * 2.5 + i * 1.4);
    drawPulsingGlow(
      ctx,
      fx - shiftX * 0.5,
      fy,
      fr,
      `rgba(110, 246, 255, ${pulse})`,
      'rgba(48, 165, 255, 0)'
    );
  }

  // Two warm golden miniature toadstool patches for complementary contrast
  const goldFungi: Array<[number, number]> = [
    [210, 445],
    [935, 440],
  ];
  for (let i = 0; i < goldFungi.length; i++) {
    const [gx, gy] = goldFungi[i];
    drawPulsingGlow(
      ctx,
      gx - shiftX * 0.45,
      gy,
      46,
      `rgba(255, 212, 108, ${0.18 + 0.08 * Math.sin(t * 3 + i)})`,
      'rgba(255, 148, 42, 0)'
    );
  }

  // Low swirling nocturnal mist banks
  for (let i = 0; i < 4; i++) {
    const mx = 220 + i * 285 + Math.sin(t * 0.55 + i * 1.6) * 42;
    const my = 570 + (i % 2) * 32;
    const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 110);
    mg.addColorStop(0, `rgba(112, 232, 255, ${0.1 + 0.05 * Math.sin(t * 1.8 + i)})`);
    mg.addColorStop(1, 'rgba(60, 145, 255, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(mx, my, 145, 38, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderSunkenLandmarks(ctx: CanvasRenderingContext2D, t: number, shiftX: number): void {
  // All 3 real painted waterfalls behind the sunken stone arches (680, 815, 955)
  drawWaterfallColumn(ctx, t, 666 - shiftX * 0.6, 200, 32, 145, '168, 255, 240', 4, 0.84);
  drawWaterfallColumn(ctx, t, 796 - shiftX * 0.6, 185, 38, 155, '178, 255, 244', 5, 0.78);
  drawWaterfallColumn(ctx, t, 940 - shiftX * 0.6, 210, 30, 120, '168, 255, 240', 4, 0.88);

  // Guardian stone statue left mossy spirit glint
  drawPulsingGlow(
    ctx,
    215 - shiftX * 0.5,
    255,
    52,
    `rgba(128, 255, 224, ${0.16 + 0.07 * Math.sin(t * 2.1)})`,
    'rgba(48, 195, 165, 0)'
  );

  // Central flooded courtyard caustic ripples (420..880, y=375..490)
  for (let i = 0; i < 4; i++) {
    const cyc = (t * 0.38 + i * 0.27) % 1;
    const rx = 32 + cyc * 90;
    const cx = 485 + i * 112 + Math.sin(t * 0.6 + i) * 18;
    const cy = 420 + (i % 2) * 34;
    ctx.strokeStyle = `rgba(145, 255, 232, ${(1 - cyc) * 0.26})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle caustic shimmer wash
  drawPulsingGlow(
    ctx,
    655,
    435,
    210,
    `rgba(95, 248, 225, ${0.07 + 0.03 * Math.sin(t * 2.4)})`,
    'rgba(55, 210, 185, 0)'
  );
}

function renderAshenLandmarks(ctx: CanvasRenderingContext2D, t: number, shiftX: number): void {
  // Far-right volcano peak molten rim & rising ember glow
  const vp = 0.24 + 0.1 * Math.sin(t * 2.2);
  drawPulsingGlow(
    ctx,
    1135 - shiftX * 0.35,
    128,
    125,
    `rgba(255, 152, 52, ${vp})`,
    'rgba(255, 68, 18, 0)'
  );

  // Distant center-back lava rivers (590..720, y=215..265)
  drawPulsingGlow(
    ctx,
    655 - shiftX * 0.4,
    240,
    105,
    `rgba(255, 130, 42, ${0.18 + 0.07 * Math.sin(t * 3)})`,
    'rgba(255, 60, 15, 0)'
  );

  // Ember-veined giant roots flanking top arches
  drawPulsingGlow(ctx, 360 - shiftX * 0.5, 200, 66, 'rgba(255, 128, 45, 0.16)', 'rgba(255, 65, 20, 0)');
  drawPulsingGlow(ctx, 880 - shiftX * 0.5, 190, 66, 'rgba(255, 128, 45, 0.16)', 'rgba(255, 65, 20, 0)');

  // Glowing yellow & magenta rebirth flower pollen rising from top & bottom ridges
  for (let i = 0; i < 6; i++) {
    const bx = 250 + i * 160 + Math.sin(t * 0.7 + i * 1.3) * 20;
    const isMagenta = i % 2 === 1;
    const color = isMagenta ? '248, 118, 195' : '255, 214, 98';
    const topP = 0.14 + 0.07 * Math.sin(t * 2.5 + i);
    drawPulsingGlow(ctx, bx, 305, 58, `rgba(${color}, ${topP})`, `rgba(${color}, 0)`);

    const botX = 115 + i * 195 + Math.cos(t * 0.6 + i) * 18;
    const botP = 0.16 + 0.08 * Math.sin(t * 2.2 + i * 1.7);
    drawPulsingGlow(ctx, botX, 575, 72, `rgba(${color}, ${botP})`, `rgba(${color}, 0)`);
  }
}

/**
 * Overhead volumetric god-rays, moonlit halo, or warm caldera rim glow.
 */
export function renderAtmosphereOverlay(
  ctx: CanvasRenderingContext2D,
  env: EnvRenderContext
): void {
  const { stage, demoTime: t, logicalWidth, logicalHeight } = env;
  const grad = ctx.createLinearGradient(0, 0, 0, logicalHeight);
  grad.addColorStop(0, 'rgba(10, 24, 18, 0.22)');
  grad.addColorStop(0.28, 'rgba(10, 24, 18, 0.03)');
  grad.addColorStop(1, 'rgba(8, 18, 14, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  const drift = Math.sin(t * 0.35) * 38;
  ctx.save();
  if (stage.ambientType === 'aqua') {
    // Overhead jungle skylight shafts (exact opening 640..860)
    const beam = ctx.createLinearGradient(680 + drift * 0.5, 0, 740 + drift * 0.5, 590);
    beam.addColorStop(0, 'rgba(170, 255, 240, 0.2)');
    beam.addColorStop(0.6, 'rgba(120, 245, 224, 0.05)');
    beam.addColorStop(1, 'rgba(120, 245, 224, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(615 + drift * 0.4, 0);
    ctx.lineTo(865 + drift * 0.4, 0);
    ctx.lineTo(990 + drift * 0.7, 610);
    ctx.lineTo(475 + drift * 0.7, 610);
    ctx.closePath();
    ctx.fill();
  } else if (stage.ambientType === 'pollen') {
    const beam = ctx.createLinearGradient(340 + drift, 0, 760 + drift, 620);
    beam.addColorStop(0, 'rgba(255, 248, 195, 0.16)');
    beam.addColorStop(0.6, 'rgba(255, 248, 195, 0.04)');
    beam.addColorStop(1, 'rgba(255, 248, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(260 + drift, 0);
    ctx.lineTo(560 + drift, 0);
    ctx.lineTo(960 + drift, 650);
    ctx.lineTo(520 + drift, 650);
    ctx.closePath();
    ctx.fill();
  } else if (stage.ambientType === 'mist' || stage.ambientType === 'lunar') {
    const glow = ctx.createRadialGradient(
      (stage.ambientType === 'lunar' ? 760 : 695) + drift * 0.6,
      145,
      40,
      680,
      340,
      580
    );
    glow.addColorStop(
      0,
      stage.ambientType === 'lunar' ? 'rgba(120, 228, 255, 0.16)' : 'rgba(162, 246, 255, 0.14)'
    );
    glow.addColorStop(1, 'rgba(155, 245, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);
  } else {
    const pulse = 0.09 + 0.045 * Math.sin(t * 1.4);
    const glow = ctx.createRadialGradient(
      stage.ambientType === 'ash' ? 1110 : 1040,
      stage.ambientType === 'ash' ? 185 : 260,
      40,
      960,
      360,
      560
    );
    glow.addColorStop(
      0,
      stage.ambientType === 'ash'
        ? `rgba(255, 200, 92, ${pulse * 1.2})`
        : `rgba(255, 165, 65, ${pulse})`
    );
    glow.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);
  }
  ctx.restore();
}

/**
 * Floating ambient dust / pollen / spore / ash motes matched to stage palette.
 */
export function renderAmbientMotes(
  ctx: CanvasRenderingContext2D,
  env: EnvRenderContext
): void {
  const { stage, demoTime: t, ambientMotes } = env;
  const color = stage.ambientColor;
  for (const m of ambientMotes) {
    const twinkle = 0.5 + 0.5 * Math.sin(t * 2.4 + m.phase);
    ctx.save();
    ctx.globalAlpha = m.alpha * (0.45 + 0.55 * twinkle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Opposite-parallax foreground vignette & soft out-of-focus bokeh petals/spores.
 */
export function renderForegroundDepthLayer(
  ctx: CanvasRenderingContext2D,
  env: EnvRenderContext
): void {
  const { stage, demoTime: t, parallaxX, parallaxY, logicalWidth, logicalHeight } = env;
  const px = parallaxX * 16;
  const py = parallaxY * 8;
  ctx.save();

  const vig = ctx.createRadialGradient(
    logicalWidth / 2,
    logicalHeight / 2,
    logicalWidth * 0.36,
    logicalWidth / 2,
    logicalHeight / 2,
    logicalWidth * 0.68
  );
  vig.addColorStop(0, 'rgba(8, 18, 14, 0)');
  vig.addColorStop(1, 'rgba(8, 16, 12, 0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  const bokehColor =
    stage.ambientType === 'ember'
      ? 'rgba(255, 190, 92, 0.32)'
      : stage.ambientType === 'ash'
      ? 'rgba(255, 206, 118, 0.3)'
      : stage.ambientType === 'mist' ||
        stage.ambientType === 'aqua' ||
        stage.ambientType === 'lunar'
      ? 'rgba(155, 250, 255, 0.28)'
      : 'rgba(240, 255, 195, 0.3)';

  // Subtle opposite-parallax foliage fronds gently framing extreme bottom corners (zero lane overlap)
  const leafColor =
    stage.ambientType === 'ember' || stage.ambientType === 'ash'
      ? 'rgba(28, 12, 10, 0.38)'
      : stage.ambientType === 'lunar'
      ? 'rgba(8, 16, 36, 0.4)'
      : 'rgba(8, 22, 16, 0.36)';
  ctx.fillStyle = leafColor;
  for (const side of [-1, 1]) {
    const sway = Math.sin(t * 1.15 + (side === 1 ? 1.4 : 0)) * 0.06;
    ctx.save();
    ctx.translate(side === -1 ? -14 + px * 0.35 : logicalWidth + 14 + px * 0.35, logicalHeight + 10);
    ctx.rotate(side * (-0.38 + sway));
    ctx.beginPath();
    ctx.ellipse(side * 46, -24, 62, 18, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 5; i++) {
    const fx = ((t * (14 + i * 3.5) + i * 310) % (logicalWidth + 120)) - 60 + px * 0.65;
    const fy = 595 + Math.sin(t * 1.35 + i * 2.1) * 32 + (i % 2) * 48 + py * 0.55;
    ctx.fillStyle = i === 4 && stage.ambientType === 'ash' ? 'rgba(248, 128, 198, 0.28)' : bokehColor;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 6.5 + i * 0.8, 3.6, Math.sin(t + i), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
