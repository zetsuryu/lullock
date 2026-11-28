// Drawing only: the world's state and the current screen in, pixels out. The 1280x480
// playfield is scaled to fit the window and centred, the margin filled with the night
// colour. A night sky, a pale moon, a ring of seven paper lanterns, a soft moonbeam at the
// top: the light leaves the scene gradually as lanterns settle, and the words are always
// painted after the dark, so they stay readable even at the dimmest hour.

import { BREATH, FIELD, FONT, MOON, PALETTE } from './config.js';
import { BREATH_HOLD, BREATH_IN, BREATH_OUT, PHASE_BREATHE, PHASE_DONE, PHASE_PLAY, PHASE_SETTLE, PHASE_TITLE } from './lanternWorld.js';

const TWO_PI = Math.PI * 2;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** How far into its breath the moon is, 0 to 1: it swells as the player breathes in. */
  function breathAmount(state) {
    const length = state.breathSegment === BREATH_IN
      ? BREATH.inSeconds
      : state.breathSegment === BREATH_HOLD
        ? BREATH.holdSeconds
        : BREATH.outSeconds;
    const progress = Math.max(0, Math.min(1, state.breathSegmentTime / length));
    if (state.breathSegment === BREATH_IN) return progress;
    if (state.breathSegment === BREATH_HOLD) return 1;
    return 1 - progress;
  }

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of state.stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(state.elapsed * star.speed + star.phase);
      context.globalAlpha = 0.75 * twinkle * (1 - state.dim * 0.45);
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, TWO_PI);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const mote of state.motes) {
      const y = ((mote.y - state.elapsed * mote.drift) % FIELD.height + FIELD.height) % FIELD.height;
      const sway = Math.sin(state.elapsed * 0.3 + mote.phase) * 8;
      context.globalAlpha = 0.22 * (1 - state.dim * 0.3);
      context.fillStyle = PALETTE.moonGlow;
      context.beginPath();
      context.arc(mote.x + sway, y, mote.radius, 0, TWO_PI);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawBeam(state) {
    const spread = 0.24;
    const length = 215;
    const apex = { x: MOON.x, y: MOON.y };
    const left = { x: apex.x + Math.cos(-Math.PI / 2 - spread) * length, y: apex.y + Math.sin(-Math.PI / 2 - spread) * length };
    const right = { x: apex.x + Math.cos(-Math.PI / 2 + spread) * length, y: apex.y + Math.sin(-Math.PI / 2 + spread) * length };
    const gradient = context.createLinearGradient(apex.x, apex.y, apex.x, apex.y - length);
    gradient.addColorStop(0, 'rgba(246, 227, 168, 0.20)');
    gradient.addColorStop(1, 'rgba(246, 227, 168, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(apex.x, apex.y);
    context.lineTo(left.x, left.y);
    context.lineTo(right.x, right.y);
    context.closePath();
    context.fill();
  }

  function drawMoon(state, screen) {
    let radius = MOON.radius;
    if (screen === PHASE_BREATHE) radius *= 1 + 0.05 * breathAmount(state);
    const halo = context.createRadialGradient(MOON.x, MOON.y, radius * 0.4, MOON.x, MOON.y, radius * 2.4);
    halo.addColorStop(0, 'rgba(249, 239, 201, 0.30)');
    halo.addColorStop(1, 'rgba(249, 239, 201, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(MOON.x, MOON.y, radius * 2.4, 0, TWO_PI);
    context.fill();
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(MOON.x, MOON.y, radius, 0, TWO_PI);
    context.fill();
    // Two quiet craters, so the moon is a face the room can look at, not a bare disc.
    context.fillStyle = 'rgba(190, 175, 130, 0.35)';
    context.beginPath();
    context.arc(MOON.x - 20, MOON.y - 12, 9, 0, TWO_PI);
    context.arc(MOON.x + 16, MOON.y + 16, 12, 0, TWO_PI);
    context.fill();
  }

  function drawLantern(x, y, lit, glow, angle) {
    if (lit && glow > 0) {
      const halo = context.createRadialGradient(x, y, 6, x, y, 52);
      halo.addColorStop(0, `rgba(255, 207, 138, ${0.55 * glow})`);
      halo.addColorStop(1, 'rgba(255, 207, 138, 0)');
      context.fillStyle = halo;
      context.beginPath();
      context.arc(x, y, 52, 0, TWO_PI);
      context.fill();
    }
    context.save();
    context.translate(x, y);
    context.rotate(angle + Math.PI / 2);
    const body = context.createLinearGradient(-15, 0, 15, 0);
    if (lit) {
      body.addColorStop(0, '#e89a3c');
      body.addColorStop(0.5, PALETTE.lanternLit);
      body.addColorStop(1, '#e89a3c');
    } else {
      body.addColorStop(0, '#54482f');
      body.addColorStop(0.5, PALETTE.lanternDark);
      body.addColorStop(1, '#54482f');
    }
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(0, 0, 16, 21, 0, 0, TWO_PI);
    context.fill();
    context.strokeStyle = lit ? 'rgba(120, 70, 20, 0.55)' : 'rgba(30, 25, 15, 0.55)';
    context.lineWidth = 1;
    for (const offset of [-8, 0, 8]) {
      context.beginPath();
      context.ellipse(offset, 0, 3.5, 20, 0, -Math.PI / 2.4, Math.PI / 2.4);
      context.stroke();
    }
    context.fillStyle = lit ? '#c97e2e' : '#3d3222';
    context.fillRect(-7, -24, 14, 4);
    context.fillRect(-7, 20, 14, 4);
    context.restore();
  }

  function drawRing(state, lanternPosition) {
    context.strokeStyle = PALETTE.ring;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(MOON.x, MOON.y, state.ringRadius, 0, TWO_PI);
    context.stroke();
    for (let index = 0; index < state.lanterns.length; index += 1) {
      const angle = state.ringAngle + (index * TWO_PI) / state.lanterns.length;
      const { x, y } = lanternPosition(index);
      const lantern = state.lanterns[index];
      drawLantern(x, y, lantern.lit, lantern.glow, angle);
    }
  }

  /** Seven small dots under the moon: one filled for each lantern that has settled. */
  function drawDots(state) {
    const gap = 26;
    const startX = MOON.x - ((state.lanterns.length - 1) * gap) / 2;
    for (let index = 0; index < state.lanterns.length; index += 1) {
      const lantern = state.lanterns[index];
      context.fillStyle = lantern.lit ? PALETTE.lanternLit : 'rgba(167, 176, 204, 0.35)';
      context.beginPath();
      context.arc(startX + index * gap, 432, lantern.lit ? 5 : 4, 0, TWO_PI);
      context.fill();
    }
  }

  function drawTitle() {
    context.textBaseline = 'alphabetic';
    text('Lullock', FIELD.width / 2, 84, 62, PALETTE.text, 'center');
    text('a bedtime puzzle that dims you to sleep', FIELD.width / 2, 118, 21, PALETTE.muted, 'center');
    text('Turn the ring. Settle each lantern in the moonbeam. There is no hurry.', FIELD.width / 2, 452, 20, PALETTE.muted, 'center');
  }

  function drawHint() {
    context.textBaseline = 'alphabetic';
    text('← → or drag to turn the ring  ·  M to hush the sound', FIELD.width / 2, 464, 17, PALETTE.faint, 'center');
  }

  function breathWords(state) {
    if (state.breathSegment === BREATH_IN) return 'Breathe in…';
    if (state.breathSegment === BREATH_HOLD) return 'Hold, softly…';
    return 'Breathe out…';
  }

  function drawBreathe(state) {
    context.textBaseline = 'alphabetic';
    text(breathWords(state), FIELD.width / 2, 420, 40, PALETTE.text, 'center');
    const roundWord = state.breathRound === 0 ? 'slow breaths, in and out' : 'one more slow breath';
    text(roundWord, FIELD.width / 2, 452, 19, PALETTE.muted, 'center');
  }

  function drawDone() {
    context.textBaseline = 'alphabetic';
    text('Sleep well.', FIELD.width / 2, 408, 44, PALETTE.text, 'center');
    text('Press R to dream again  ·  M to hush the sound', FIELD.width / 2, 444, 19, PALETTE.muted, 'center');
  }

  /** Paint one frame: the night, then the dark over it, then the light that stays. */
  function draw(state, screen, lanternPosition) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0d1126';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawBeam(state);
    drawMoon(state, screen);
    drawRing(state, lanternPosition);
    // The dimming itself: a night veil over the scene, eased, never jumped.
    if (state.dim > 0.001) {
      context.fillStyle = `rgba(7, 9, 22, ${state.dim * 0.82})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // The moon and the settled lanterns still shine through the dark, softly.
    if (state.dim > 0.001) {
      const halo = context.createRadialGradient(MOON.x, MOON.y, MOON.radius * 0.4, MOON.x, MOON.y, MOON.radius * 2.2);
      halo.addColorStop(0, `rgba(249, 239, 201, ${0.22 * (1 - state.dim * 0.4)})`);
      halo.addColorStop(1, 'rgba(249, 239, 201, 0)');
      context.fillStyle = halo;
      context.beginPath();
      context.arc(MOON.x, MOON.y, MOON.radius * 2.2, 0, TWO_PI);
      context.fill();
    }
    if (screen === PHASE_TITLE) drawTitle();
    else if (screen === PHASE_PLAY || screen === PHASE_SETTLE) {
      drawDots(state);
      drawHint();
    } else if (screen === PHASE_BREATHE) drawBreathe(state);
    else if (screen === PHASE_DONE) drawDone();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, breathAmount };
}
