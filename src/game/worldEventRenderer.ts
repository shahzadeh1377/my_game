import type {
  CinematicArrival,
  DynamicWorldEventDirector,
  RewardStreamDrop,
  WorldEventInstance,
} from './worldEvents';
import { WORLD_EVENT_REGISTRY } from './worldEvents';

/**
 * Pure Canvas 2D renderer for Living World events, articulated wildlife,
 * the signature Eagle Courier, cinematic arrivals, and curved reward streams.
 * Matches Green Defense's painted sunlit/bioluminescent palette and ground shadow grounding.
 */
export function renderWorldEventsLayer(
  ctx: CanvasRenderingContext2D,
  director: DynamicWorldEventDirector,
  simTime: number,
  layer: 'back' | 'front'
): void {
  if (layer === 'back') {
    for (const a of director.cinematicArrivals) {
      drawCinematicArrival(ctx, a);
    }
    for (const evt of director.activeEvents) {
      if (evt.eventId === 'magical_wind') drawMagicalWind(ctx, evt, simTime);
      else if (evt.eventId === 'firefly_swarm') drawFireflySwarm(ctx, evt, simTime);
      else if (evt.eventId === 'mist_prism') drawMistPrism(ctx, evt, simTime);
      else if (evt.eventId === 'watcher_owl') drawWatcherOwl(ctx, evt, simTime);
      else if (evt.eventId === 'moss_lantern_fox') drawLanternFox(ctx, evt, simTime);
      else if (evt.eventId === 'cloudfin_spirit') drawCloudfinSpirit(ctx, evt, simTime);
      else if (evt.eventId === 'cinder_phoenix') drawCinderPhoenix(ctx, evt, simTime);
      else if (evt.eventId === 'eagle_courier') drawEagleGroundShadow(ctx, evt);
    }
    return;
  }

  // Front layer: interactive ground props, critters, eagle body/crate, reward streams
  for (const evt of director.activeEvents) {
    if (evt.eventId === 'bloom_burst') drawBloomBurst(ctx, evt, simTime);
    else if (evt.eventId === 'save_little_sprout') drawLittleSprout(ctx, evt, simTime);
    else if (evt.eventId === 'mysterious_gift') drawMysteriousGift(ctx, evt, simTime);
    else if (evt.eventId === 'treasure_snail') drawTreasureSnail(ctx, evt, simTime);
    else if (evt.eventId === 'forest_spirit') drawForestSpirit(ctx, evt, simTime);
    else if (evt.eventId === 'magical_butterflies' || evt.eventId === 'golden_butterfly') {
      drawButterflies(ctx, evt, simTime);
    } else if (evt.eventId === 'sun_mote_chorus') drawSunMoteChorus(ctx, evt, simTime);
    else if (evt.eventId === 'eagle_courier') drawEagleAndCrate(ctx, evt, simTime);
  }

  for (const d of director.rewardDrops) {
    if (d.delay <= 0) drawRewardDrop(ctx, d, simTime);
  }
}

function drawHoverBeacon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  hovered: boolean,
  simTime: number,
  color = '#ffe066',
  label?: string
): void {
  const pulse = 0.55 + Math.sin(simTime * 5.2) * 0.25;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, radius + pulse * 5, (radius + pulse * 5) * 0.65, 0, 0, Math.PI * 2);
  ctx.strokeStyle = hovered ? color : `${color}99`;
  ctx.lineWidth = hovered ? 2.6 : 1.6;
  ctx.setLineDash(hovered ? [] : [5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (hovered) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, radius + 14);
    g.addColorStop(0, `${color}48`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius + 14, 0, Math.PI * 2);
    ctx.fill();
  }

  if (label) {
    ctx.direction = 'ltr';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = Math.max(46, label.length * 6.8 + 12);
    ctx.fillStyle = hovered ? 'rgba(20, 38, 28, 0.92)' : 'rgba(20, 38, 28, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - radius - 22, w, 18, 9);
    ctx.fill();
    ctx.strokeStyle = hovered ? color : `${color}90`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff9df';
    ctx.fillText(label, x, y - radius - 9);
  }
  ctx.restore();
}

// ==================== 1. SIGNATURE EAGLE COURIER ====================
function drawEagleGroundShadow(ctx: CanvasRenderingContext2D, evt: WorldEventInstance): void {
  const landY = evt.crateLandY ?? 550;
  const dir = evt.targetX > evt.startX ? 1 : -1;
  // Distant shadow glides smoothly across the meadow well below eagle
  if (evt.x > -140 && evt.x < 1420) {
    const wingBeat = Math.sin(evt.eagleWingPhase ?? 0);
    const span = 56 + wingBeat * 10;
    ctx.save();
    ctx.translate(evt.x + 18, Math.min(628, landY - 8));
    ctx.scale(dir, 0.32);
    ctx.fillStyle = 'rgba(10, 22, 18, 0.24)';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(6, -span * 0.5, -18, -span);
    ctx.quadraticCurveTo(-8, -span * 0.35, -28, -14);
    ctx.lineTo(-42, 0);
    ctx.lineTo(-28, 14);
    ctx.quadraticCurveTo(-8, span * 0.35, -18, span);
    ctx.quadraticCurveTo(6, span * 0.5, 22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Soft landing shadow beneath falling / parachuting crate
  if (evt.crateState === 'falling' || evt.crateState === 'parachute') {
    const cx = evt.crateX ?? evt.x;
    const cy = evt.crateY ?? evt.y;
    const hRatio = Math.max(0.18, 1 - Math.max(0, landY - cy) / 420);
    ctx.save();
    ctx.fillStyle = `rgba(12, 24, 18, ${0.15 + hRatio * 0.26})`;
    ctx.beginPath();
    ctx.ellipse(cx, landY + 12, 12 + hRatio * 22, 5 + hRatio * 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEagleAndCrate(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const dir = evt.targetX > evt.startX ? 1 : -1;
  const wingBeat = Math.sin(evt.eagleWingPhase ?? 0);
  const secondary = Math.sin((evt.eagleWingPhase ?? 0) - 0.65);

  // 1. Render crate first if detached or carried behind talons
  const cx = evt.crateX ?? evt.x;
  const cy = evt.crateY ?? evt.y + 38;
  if (evt.crateState === 'carried') {
    // Braided tether rope linking eagle talons to wooden crate
    ctx.save();
    ctx.strokeStyle = '#d4b37a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(evt.x - dir * 4, evt.y + 10);
    ctx.quadraticCurveTo(evt.x - dir * 2, evt.y + 26, cx, cy - 12);
    ctx.stroke();
    ctx.restore();
  }

  if (evt.crateState && evt.crateState !== 'expired') {
    drawCourierCrate(ctx, evt, cx, cy, simTime);
  }

  // 2. Render articulated majestic Eagle
  if (evt.x > -200 && evt.x < 1480) {
    ctx.save();
    ctx.translate(evt.x, evt.y);
    ctx.rotate(evt.eagleBank ?? 0);
    ctx.scale(dir, 1);

    // Back wing (darker atmospheric depth)
    drawEagleWing(ctx, -4, -6, wingBeat * 0.92, secondary * 0.85, -1, evt.eagleState === 'dropping');

    // Fanned banded tail feathers
    ctx.save();
    ctx.translate(-32, 3);
    ctx.rotate(-0.08 + Math.sin(evt.phase * 2.2) * 0.06);
    for (let f = -2; f <= 2; f++) {
      ctx.save();
      ctx.rotate(f * 0.14);
      ctx.fillStyle = Math.abs(f) === 2 ? '#e8dcc0' : '#f4eedd';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -4);
      ctx.quadraticCurveTo(-28, 0, -22, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4e3522';
      ctx.fillRect(-10, -2, 8, 4);
      ctx.restore();
    }
    ctx.restore();

    // Sculpted muscular torso
    const bodyGrad = ctx.createLinearGradient(-22, -12, 26, 14);
    bodyGrad.addColorStop(0, '#4f331d');
    bodyGrad.addColorStop(0.55, '#6d4728');
    bodyGrad.addColorStop(1, '#3b2414');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 12.5, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Golden-lit breast highlight
    ctx.fillStyle = 'rgba(255, 224, 150, 0.24)';
    ctx.beginPath();
    ctx.ellipse(10, 4, 16, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Talons curled beneath body (carrying rope if crateState === carried)
    ctx.strokeStyle = '#e5a93c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2, 9);
    ctx.lineTo(-4, 16);
    ctx.moveTo(-4, 16);
    ctx.lineTo(-8, 19);
    ctx.moveTo(-4, 16);
    ctx.lineTo(0, 19);
    ctx.stroke();

    // Stabilized snow-white head & golden hooked beak
    ctx.save();
    ctx.translate(23, -5);
    ctx.rotate(-(evt.eagleBank ?? 0) * 0.65); // head stabilization!
    ctx.fillStyle = '#f5f0e1';
    ctx.beginPath();
    ctx.ellipse(4, 0, 12.5, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Neck feather scallops
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-6, 1);
    ctx.lineTo(-10, 6);
    ctx.lineTo(-4, 8);
    ctx.closePath();
    ctx.fill();
    // Hooked golden beak
    ctx.fillStyle = '#f2b830';
    ctx.beginPath();
    ctx.moveTo(14, -3);
    ctx.quadraticCurveTo(25, -2, 23, 5);
    ctx.lineTo(18, 2.5);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();
    // Bright amber eye
    ctx.fillStyle = '#1f160c';
    ctx.beginPath();
    ctx.arc(9.5, -2.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(10.1, -3.1, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Front hero wing (rich covert & fanning primary tips)
    drawEagleWing(ctx, 2, -3, wingBeat, secondary, 1, evt.eagleState === 'dropping');

    ctx.restore();
  }
}

function drawEagleWing(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  beat: number,
  secondary: number,
  layer: 1 | -1,
  folding: boolean
): void {
  const lift = folding ? 0.52 : 1.0;
  const tipY = (-36 * beat - 14) * lift + (layer === -1 ? -6 : 0);
  const tipX = -26 - secondary * 10 - (folding ? 14 : 0);
  ctx.save();
  ctx.translate(ox, oy);
  const grad = ctx.createLinearGradient(0, 0, tipX, tipY);
  if (layer === 1) {
    grad.addColorStop(0, '#7c512c');
    grad.addColorStop(0.55, '#59381d');
    grad.addColorStop(1, '#2f1d10');
  } else {
    grad.addColorStop(0, '#4f331c');
    grad.addColorStop(1, '#26170c');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(10, -2);
  ctx.quadraticCurveTo(4, tipY * 0.6, tipX, tipY);
  // Secondary feather trailing edge
  ctx.lineTo(tipX + 6, tipY + 12 * Math.sign(tipY || -1));
  ctx.quadraticCurveTo(-8, tipY * 0.35 + 14, -22, 6);
  ctx.closePath();
  ctx.fill();

  // Wingtip fanned primary feathers
  if (layer === 1) {
    ctx.strokeStyle = '#331e0e';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const fx = tipX + i * 3.5;
      const fy = tipY + i * 2.5 * (tipY < 0 ? 1 : -0.3);
      ctx.beginPath();
      ctx.moveTo(fx + 8, fy * 0.8 + 4);
      ctx.lineTo(fx - 7 - i * 1.4, fy - (beat > 0 ? 4 : -3));
      ctx.stroke();
    }
    // Golden top rim highlight
    ctx.strokeStyle = 'rgba(255, 226, 152, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.quadraticCurveTo(2, tipY * 0.58, tipX + 4, tipY + 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCourierCrate(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  cx: number,
  cy: number,
  simTime: number
): void {
  const openAmt = evt.crateOpenAnim ?? 0;

  // Silk leaf-parachute canopy while descending
  if (evt.crateState === 'parachute') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((evt.crateAngle ?? 0) * 0.7);
    ctx.strokeStyle = '#e8d7aa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-28, -42);
    ctx.moveTo(12, -10);
    ctx.lineTo(28, -42);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -45);
    ctx.stroke();
    const canopy = ctx.createRadialGradient(0, -56, 6, 0, -42, 34);
    canopy.addColorStop(0, '#a6f0a8');
    canopy.addColorStop(0.65, '#4da866');
    canopy.addColorStop(1, '#266138');
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.arc(0, -42, 30, Math.PI, 0, false);
    ctx.quadraticCurveTo(15, -36, 0, -42);
    ctx.quadraticCurveTo(-15, -36, -30, -42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Interactive beacon once parachuting or landed
  if ((evt.crateState === 'landed' || evt.crateState === 'parachute') && !evt.rewardClaimed) {
    drawHoverBeacon(
      ctx,
      cx,
      cy + 4,
      34,
      evt.hovered,
      simTime,
      '#ffe066',
      evt.hovered ? '+100' : '+100'
    );
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(evt.crateAngle ?? 0);

  // Soft golden aura when opening or landed
  if (evt.crateState === 'opening' || evt.crateState === 'opened' || evt.hovered) {
    const aura = ctx.createRadialGradient(0, -4, 4, 0, -4, 48 + openAmt * 28);
    aura.addColorStop(0, `rgba(255, 232, 115, ${0.55 + openAmt * 0.35})`);
    aura.addColorStop(1, 'rgba(255, 210, 80, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -4, 48 + openAmt * 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wooden box base
  ctx.fillStyle = '#7d4c24';
  ctx.beginPath();
  ctx.roundRect(-18, -10, 36, 26, 4);
  ctx.fill();
  ctx.strokeStyle = '#3d220d';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Horizontal wood plank lines
  ctx.strokeStyle = 'rgba(42, 22, 8, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-17, -1);
  ctx.lineTo(17, -1);
  ctx.moveTo(-17, 8);
  ctx.lineTo(17, 8);
  ctx.stroke();

  // Brass corner straps
  ctx.fillStyle = '#e8b946';
  ctx.fillRect(-16, -10, 5, 26);
  ctx.fillRect(11, -10, 5, 26);
  ctx.fillStyle = '#fff0a8';
  ctx.fillRect(-4, -5, 8, 9);

  // Hinged lid opening upward with golden light rays spilling out!
  if (openAmt > 0.05) {
    ctx.save();
    for (let r = -2; r <= 2; r++) {
      ctx.fillStyle = `rgba(255, 236, 130, ${0.5 * (1 - openAmt * 0.35)})`;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(r * 16 - 7, -46 - openAmt * 22);
      ctx.lineTo(r * 16 + 7, -46 - openAmt * 22);
      ctx.lineTo(4, -10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(-18, -10);
  ctx.rotate(-openAmt * 1.45);
  ctx.fillStyle = '#965d2c';
  ctx.beginPath();
  ctx.roundRect(-2, -9, 40, 10, 3);
  ctx.fill();
  ctx.strokeStyle = '#3d220d';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#f2c754';
  ctx.fillRect(2, -9, 5, 10);
  ctx.fillRect(29, -9, 5, 10);
  ctx.restore();

  ctx.restore();
}

// ==================== 2. TREASURE SNAIL ====================
function drawTreasureSnail(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const dir = evt.vx >= 0 ? 1 : -1;
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y - 6, 36, evt.hovered, simTime, '#92f5b4', '+45');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);

  // Shimmering dew trail behind snail
  const trailGrad = ctx.createLinearGradient(-dir * 85, 10, 0, 10);
  trailGrad.addColorStop(0, 'rgba(130, 240, 200, 0)');
  trailGrad.addColorStop(1, 'rgba(160, 250, 220, 0.35)');
  ctx.strokeStyle = trailGrad;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-dir * 85, 10);
  ctx.lineTo(-dir * 8, 10);
  ctx.stroke();

  ctx.scale(dir, 1);
  // Contact shadow
  ctx.fillStyle = 'rgba(10, 24, 18, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Undulating soft foot
  const wave = Math.sin(evt.phase * 5.2) * 2.2;
  ctx.fillStyle = '#c8e0b0';
  ctx.beginPath();
  ctx.moveTo(-22, 10);
  ctx.quadraticCurveTo(-8, 13 + wave, 6, 10);
  ctx.quadraticCurveTo(20, 8 - wave * 0.5, 24, 4);
  ctx.quadraticCurveTo(22, -4, 12, -2);
  ctx.lineTo(-16, 2);
  ctx.closePath();
  ctx.fill();

  // Swaying / retracting eyestalks
  const retract = evt.hovered ? 0.62 : 1.0;
  ctx.strokeStyle = '#b4d198';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(19, -2);
  ctx.quadraticCurveTo(23, -12 * retract, 26 + Math.sin(evt.phase * 3.1) * 2, -16 * retract);
  ctx.moveTo(15, -2);
  ctx.quadraticCurveTo(18, -11 * retract, 19 + Math.cos(evt.phase * 2.8) * 2, -14 * retract);
  ctx.stroke();
  ctx.fillStyle = '#182b1e';
  ctx.beginPath();
  ctx.arc(26 + Math.sin(evt.phase * 3.1) * 2, -16 * retract, 2, 0, Math.PI * 2);
  ctx.arc(19 + Math.cos(evt.phase * 2.8) * 2, -14 * retract, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Glossy spiral shell
  const sg = ctx.createRadialGradient(-8, -10, 4, -4, -6, 20);
  sg.addColorStop(0, '#c89b5e');
  sg.addColorStop(0.65, '#7c552d');
  sg.addColorStop(1, '#3b2814');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(-5, -6, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e6c580';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-5, -6, 10, 0.2, Math.PI * 1.85);
  ctx.stroke();

  // Tiny glowing wooden treasure chest perched on shell!
  ctx.save();
  ctx.translate(-5, -24 + Math.sin(evt.phase * 3.2) * 1.4);
  ctx.rotate(Math.sin(evt.phase * 2.2) * 0.08);
  ctx.fillStyle = '#8b5122';
  ctx.beginPath();
  ctx.roundRect(-9, -6, 18, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd966';
  ctx.fillRect(-9, -1, 18, 2.5);
  ctx.fillRect(-2.5, -3, 5, 5);
  ctx.restore();

  ctx.restore();
}

// ==================== 3. FOREST SPIRIT ====================
function drawForestSpirit(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y, 32, evt.hovered, simTime, '#7dffcb', '+25');
  }
  const bob = Math.sin(evt.phase * 3.6) * 4;
  ctx.save();
  ctx.translate(evt.x, evt.y + bob);

  // Emerald halo
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
  g.addColorStop(0, 'rgba(130, 255, 200, 0.6)');
  g.addColorStop(1, 'rgba(80, 220, 160, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();

  // Orbital spore companions
  for (let i = 0; i < 3; i++) {
    const a = evt.phase * 2.6 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#e8ffbe';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 24, Math.sin(a) * 14, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft translucent body
  ctx.fillStyle = '#9ef5cb';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(18, -6, 12, 16);
  ctx.quadraticCurveTo(0, 24, -12, 16);
  ctx.quadraticCurveTo(-18, -6, 0, -18);
  ctx.closePath();
  ctx.fill();

  // Tiny leaf hat
  ctx.fillStyle = '#2d8a55';
  ctx.beginPath();
  ctx.ellipse(-5, -17, 9, 4, -0.45, 0, Math.PI * 2);
  ctx.ellipse(5, -17, 8, 3.6, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Blinking gentle eyes
  const blink = Math.sin(simTime * 1.9) > 0.96;
  ctx.fillStyle = '#0f2b1e';
  if (blink) {
    ctx.fillRect(-7, -3, 5, 1.6);
    ctx.fillRect(2, -3, 5, 1.6);
  } else {
    ctx.beginPath();
    ctx.arc(-4.5, -2, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ==================== 4. MAGICAL & GOLDEN BUTTERFLIES ====================
function drawButterflies(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const list = evt.butterflies ?? [];
  if (evt.eventId === 'golden_butterfly' && !evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y, 28, evt.hovered, simTime, '#ffe066', '+30');
  }
  for (const b of list) {
    const bx = evt.x + b.offsetX + Math.sin(b.phase * 1.9) * 28;
    const by = evt.y + b.offsetY + Math.cos(b.phase * 2.5) * 22;
    const flap = Math.abs(Math.cos(simTime * b.wingFreq + b.phase));
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(b.scale, b.scale);

    if (b.isGolden) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      g.addColorStop(0, 'rgba(255, 230, 100, 0.72)');
      g.addColorStop(1, 'rgba(255, 210, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = b.hue;
    ctx.globalAlpha = 0.88;
    // Left & right foreshortened wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * (0.28 + flap * 0.72), 1);
      ctx.beginPath();
      ctx.ellipse(9, -5, 10, 7, -0.35, 0, Math.PI * 2);
      ctx.ellipse(7, 5, 7, 5.5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#2b2418';
    ctx.fillRect(-1, -7, 2, 14);
    ctx.restore();
  }
}

// ==================== 5. FIREFLY SWARM ====================
function drawFireflySwarm(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const alphaEnv = Math.min(1, evt.age / 1.5, Math.max(0, (evt.maxAge - evt.age) / 2.2));
  const list = evt.fireflies ?? [];
  ctx.save();
  for (const f of list) {
    const fx = f.baseX + Math.cos(simTime * f.speed + f.phase) * f.orbitR;
    const fy = f.baseY + Math.sin(simTime * f.speed * 1.2 + f.phase) * (f.orbitR * 0.55);
    const glow = (0.35 + Math.sin(simTime * f.pulseFreq + f.phase) * 0.45) * alphaEnv;
    if (glow <= 0.05) continue;
    const r = f.size * 4.2;
    const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, r);
    g.addColorStop(0, `rgba(215, 255, 140, ${glow})`);
    g.addColorStop(0.45, `rgba(105, 245, 200, ${glow * 0.45})`);
    g.addColorStop(1, 'rgba(105, 245, 200, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ==================== 6. BLOOM BURST FLOWER ====================
function drawBloomBurst(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const open = evt.bloomOpen ?? 0;
  if (!evt.rewardClaimed && open > 0.25) {
    drawHoverBeacon(ctx, evt.x, evt.y - 24, 34, evt.hovered, simTime, '#ffdc7d', '+35');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);
  // Stem bending softly
  ctx.strokeStyle = '#338c4e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(Math.sin(evt.phase * 1.8) * 8, -8, 0, -24);
  ctx.stroke();

  ctx.translate(0, -24);
  // Petals blooming radially
  const petalCount = 8;
  for (let i = 0; i < petalCount; i++) {
    const a = (i * Math.PI * 2) / petalCount + evt.phase * 0.14;
    ctx.save();
    ctx.rotate(a);
    const len = 8 + open * 20;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, '#ffd478');
    g.addColorStop(1, i % 2 === 0 ? '#ff91c6' : '#ffeaa0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(len * 0.55, 0, len * 0.55, 4 + open * 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Radiant core
  const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 12 + open * 10);
  cg.addColorStop(0, '#fff9cc');
  cg.addColorStop(1, 'rgba(255, 220, 90, 0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, 12 + open * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ==================== 7. SAVE THE LITTLE SPROUT ====================
function drawLittleSprout(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const grow = evt.sproutGrowth ?? 0;
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y - 12, 34, evt.hovered, simTime, '#8bffaa', '+30');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);

  // Mossy soil mound
  ctx.fillStyle = '#3f2e1f';
  ctx.beginPath();
  ctx.ellipse(0, 8, 28, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trapped dark leaves parting outward as sprout is rescued
  const spread = grow * 22;
  ctx.fillStyle = '#243a2b';
  ctx.beginPath();
  ctx.ellipse(-10 - spread, 0, 14, 6, -0.35 - grow * 0.5, 0, Math.PI * 2);
  ctx.ellipse(10 + spread, 0, 14, 6, 0.35 + grow * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Luminous roots & growing stem
  const stemH = 14 + grow * 32;
  ctx.strokeStyle = '#92ff9f';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.quadraticCurveTo(Math.sin(simTime * 3) * 4, 6 - stemH * 0.5, 0, 6 - stemH);
  ctx.stroke();

  // Twin glowing heart-leaves opening at apex
  const leafS = 0.55 + grow * 0.75;
  ctx.save();
  ctx.translate(0, 6 - stemH);
  ctx.scale(leafS, leafS);
  ctx.fillStyle = '#7dff9e';
  ctx.beginPath();
  ctx.ellipse(-10, -4, 11, 5.5, -0.45, 0, Math.PI * 2);
  ctx.ellipse(10, -4, 11, 5.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

// ==================== 8. MYSTERIOUS RUNED GIFT CHEST ====================
function drawMysteriousGift(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y - 6, 36, evt.hovered, simTime, '#8bf6d2', '+50');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);
  ctx.fillStyle = 'rgba(10, 22, 18, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4e3c2c';
  ctx.beginPath();
  ctx.roundRect(-20, -14, 40, 28, 5);
  ctx.fill();
  ctx.strokeStyle = '#78ffd6';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Glowing carved rune
  ctx.fillStyle = '#99ffe0';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 8);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ==================== 9. MAGICAL WIND ====================
function drawMagicalWind(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const dir = evt.windDir ?? 1;
  const env = Math.sin(Math.min(1, evt.age / evt.maxAge) * Math.PI);
  if (env <= 0.04) return;
  ctx.save();
  ctx.strokeStyle = `rgba(225, 255, 240, ${0.26 * env})`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const base = ((evt.age * 360 * dir + i * 210) % 1600 + 1600) % 1600 - 160;
    const y = 175 + i * 54 + Math.sin(simTime * 2.5 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(base, y);
    ctx.quadraticCurveTo(base + dir * 70, y - 16, base + dir * 150, y);
    ctx.stroke();
  }
  ctx.restore();
}

// ==================== 10. ORIGINAL CREATIVE EVENTS ====================
function drawSunMoteChorus(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y, 32, evt.hovered, simTime, '#ffe780', '+25');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);
  for (let i = 0; i < 6; i++) {
    const a = simTime * 2.4 + (i * Math.PI * 2) / 6;
    const r = 18 + Math.sin(simTime * 3 + i) * 8;
    ctx.fillStyle = 'rgba(255, 232, 125, 0.85)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
  cg.addColorStop(0, '#fffce0');
  cg.addColorStop(1, 'rgba(255, 210, 80, 0.15)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCloudfinSpirit(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const dir = evt.vx >= 0 ? 1 : -1;
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y, 36, evt.hovered, simTime, '#80f5ff', '+30');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);
  ctx.scale(dir, 1);
  // Translucent multi-segment undulating sky-koi
  ctx.fillStyle = 'rgba(130, 240, 255, 0.52)';
  for (let s = 0; s < 5; s++) {
    const sx = -s * 12;
    const sy = Math.sin(evt.phase * 4.2 - s * 0.7) * (3 + s * 1.6);
    const r = 13 - s * 2.1;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.3, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Flowing veil tail
  ctx.strokeStyle = 'rgba(190, 255, 255, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-48, Math.sin(evt.phase * 4.2 - 2.8) * 10);
  ctx.quadraticCurveTo(-68, Math.sin(evt.phase * 4.2 - 3.6) * 20, -82, Math.sin(evt.phase * 4.2 - 4.2) * 14);
  ctx.stroke();
  // Eye
  ctx.fillStyle = '#0c3542';
  ctx.beginPath();
  ctx.arc(8, -3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLanternFox(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const dir = evt.vx >= 0 ? 1 : -1;
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y - 4, 34, evt.hovered, simTime, '#ffb966', '+35');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);
  ctx.scale(dir, 1);
  // Animated trot legs
  const legSwing = Math.sin(evt.phase * 10) * 6;
  ctx.strokeStyle = '#99481f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(-8 + legSwing, 16);
  ctx.moveTo(8, 4);
  ctx.lineTo(8 - legSwing, 16);
  ctx.stroke();
  // Fox body
  ctx.fillStyle = '#d96b2b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Glowing tail + hanging lantern
  ctx.strokeStyle = '#e88b45';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.quadraticCurveTo(-28, -14, -22, -24);
  ctx.stroke();
  const lg = ctx.createRadialGradient(-22, -16, 1, -22, -16, 14);
  lg.addColorStop(0, '#fff299');
  lg.addColorStop(1, 'rgba(255, 190, 70, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(-22, -16, 14, 0, Math.PI * 2);
  ctx.fill();
  // Head & perked ears
  ctx.fillStyle = '#e37733';
  ctx.beginPath();
  ctx.arc(15, -6, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(11, -13);
  ctx.lineTo(14, -23);
  ctx.lineTo(18, -13);
  ctx.fill();
  ctx.fillStyle = '#1e130c';
  ctx.beginPath();
  ctx.arc(19, -7, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCinderPhoenix(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const flap = Math.sin(simTime * 7.8);
  const sec = Math.sin(simTime * 7.8 - 0.7);
  ctx.save();
  ctx.translate(evt.x, evt.y);

  // Fiery radiance halo
  const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
  g.addColorStop(0, 'rgba(255, 232, 125, 0.78)');
  g.addColorStop(0.45, 'rgba(255, 118, 42, 0.34)');
  g.addColorStop(1, 'rgba(255, 70, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();

  // Flowing twin ember tail plumes
  for (const offset of [-1, 1]) {
    ctx.strokeStyle = offset === -1 ? '#ff6a1a' : '#ffba3b';
    ctx.lineWidth = offset === -1 ? 4.5 : 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, offset * 2);
    ctx.bezierCurveTo(
      -44,
      offset * 12 + Math.sin(simTime * 6 + offset) * 14,
      -70,
      -offset * 10 + Math.cos(simTime * 5) * 16,
      -96,
      offset * 8 + Math.sin(simTime * 4) * 12
    );
    ctx.stroke();
  }

  // Far wing (rich crimson-orange swept silhouette)
  ctx.fillStyle = '#d94d1a';
  ctx.beginPath();
  ctx.moveTo(10, -4);
  ctx.quadraticCurveTo(-4, -44 * (0.4 + flap * 0.5), -38, -32 * (0.5 + sec * 0.45));
  ctx.quadraticCurveTo(-20, -10, -18, 4);
  ctx.closePath();
  ctx.fill();

  // Sculpted golden phoenix torso
  const bodyGrad = ctx.createLinearGradient(-24, -8, 28, 10);
  bodyGrad.addColorStop(0, '#ff7b24');
  bodyGrad.addColorStop(0.6, '#ffcf54');
  bodyGrad.addColorStop(1, '#fff2b0');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(2, 0, 26, 9, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Near feathered hero wing with individual glowing primary tips
  const wy = -26 * flap - 18;
  const wx = -32 - sec * 12;
  const wg = ctx.createLinearGradient(8, -2, wx, wy);
  wg.addColorStop(0, '#fff099');
  wg.addColorStop(0.45, '#ff9f2e');
  wg.addColorStop(1, '#d9381e');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(14, -2);
  ctx.quadraticCurveTo(4, wy * 0.75, wx, wy);
  ctx.lineTo(wx - 10, wy + 8);
  ctx.quadraticCurveTo(-18, wy * 0.25 + 10, -22, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffdf66';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(wx + i * 5, wy + 6 + i * 2);
    ctx.lineTo(wx - 12 - i * 2, wy + i * 3);
    ctx.stroke();
  }

  // Swept head crest & golden beak
  ctx.fillStyle = '#ffe87c';
  ctx.beginPath();
  ctx.ellipse(26, -6, 10, 6.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff8c24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(22, -10);
  ctx.quadraticCurveTo(10, -22, 0, -18);
  ctx.stroke();
  ctx.fillStyle = '#ff6b1a';
  ctx.beginPath();
  ctx.moveTo(34, -8);
  ctx.lineTo(44, -4);
  ctx.lineTo(34, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fffce6';
  ctx.beginPath();
  ctx.arc(28, -7, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMistPrism(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  if (!evt.rewardClaimed) {
    drawHoverBeacon(ctx, evt.x, evt.y, 38, evt.hovered, simTime, '#b8f2ff', '+40');
  }
  ctx.save();
  ctx.translate(evt.x, evt.y);
  const cols = ['#ff8fa3', '#ffd166', '#83f5b0', '#70e4ff', '#c792ff'];
  cols.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 40, 42 + i * 5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  });
  ctx.restore();
}

function drawWatcherOwl(
  ctx: CanvasRenderingContext2D,
  evt: WorldEventInstance,
  simTime: number
): void {
  const flying = evt.age < 2.2 || evt.age > evt.maxAge - 2.4 || evt.fleeing;
  ctx.save();
  ctx.translate(evt.x, evt.y);
  // Subtle wing flap when airborne
  if (flying) {
    const f = Math.sin(simTime * 11) * 18;
    ctx.fillStyle = '#5c4b3c';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-22, -16 + f, -38, f);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(22, -16 + f, 38, f);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle mossy branch perch when resting
  if (!flying) {
    ctx.strokeStyle = '#382a1e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, 20);
    ctx.quadraticCurveTo(0, 24, 30, 19);
    ctx.stroke();
    ctx.fillStyle = '#62a86e';
    ctx.beginPath();
    ctx.ellipse(-20, 19, 6, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body with pale mottled belly rim for crisp moonlit contrast
  ctx.fillStyle = '#6e5846';
  ctx.beginPath();
  ctx.ellipse(0, 4, 14, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8b8a2';
  ctx.beginPath();
  ctx.ellipse(0, 7, 8.5, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 235, 255, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 4, 14, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Head turning smoothly toward cursor!
  ctx.save();
  ctx.translate(0, -12);
  ctx.rotate((evt.lookAngle ?? 0) * 0.45);
  ctx.fillStyle = '#8b7058';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  // Horn tufts
  ctx.fillStyle = '#4e3c2e';
  ctx.beginPath();
  ctx.moveTo(-7, -7);
  ctx.lineTo(-11, -15);
  ctx.lineTo(-2, -9);
  ctx.moveTo(7, -7);
  ctx.lineTo(11, -15);
  ctx.lineTo(2, -9);
  ctx.fill();
  // Amber blinking eyes
  const blink = Math.sin(simTime * 1.4) > 0.96;
  ctx.fillStyle = blink ? '#3b2e22' : '#ffcf48';
  ctx.beginPath();
  ctx.arc(-4, -1, 2.7, 0, Math.PI * 2);
  ctx.arc(4, -1, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ==================== 11. CINEMATIC ARRIVALS & REWARD STREAMS ====================
function drawCinematicArrival(ctx: CanvasRenderingContext2D, a: CinematicArrival): void {
  const t = Math.min(1, a.age / Math.max(0.1, a.duration));
  const fade = 1 - t;
  ctx.save();
  ctx.translate(a.x, a.y);

  if (a.kind === 'boss') {
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = fade * 0.72;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 36 + t * 145, 16 + t * 56, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (a.kind === 'heavy' || a.kind === 'armored') {
    ctx.fillStyle = a.color;
    ctx.globalAlpha = fade * 0.4;
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * (16 + t * 26);
      ctx.beginPath();
      ctx.arc(dx, -t * 18, 6 + t * 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (a.kind === 'magical') {
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = fade * 0.65;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -14, 18 + t * 44, 0, Math.PI * 2);
    ctx.stroke();
  } else if (a.kind === 'flying') {
    ctx.fillStyle = 'rgba(10, 22, 24, 0.25)';
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.ellipse(0, 12, 28 + t * 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRewardDrop(
  ctx: CanvasRenderingContext2D,
  d: RewardStreamDrop,
  _simTime: number
): void {
  ctx.save();
  const g = ctx.createRadialGradient(d.x, d.y, 1, d.x, d.y, 12);
  g.addColorStop(0, '#fffce0');
  g.addColorStop(0.5, d.color);
  g.addColorStop(1, 'rgba(255, 220, 90, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function getWorldEventLabel(id: WorldEventInstance['eventId'], lang: 'fa' | 'en'): string {
  return WORLD_EVENT_REGISTRY[id].title[lang];
}
