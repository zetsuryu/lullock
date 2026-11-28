// The puzzle's rules and state, with no drawing and no browser in it: one ring of seven
// dream lanterns turning slowly around the moon. A lantern settles and lights when the
// player turns it into the moonbeam at the top; each lit lantern dims the scene a little
// and quiets the sound a little. When the seventh settles, the session closes on a short
// breathing cue. There is no score, no timer and no fail state: step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound.

import { BREATH, DIM, MOON, RING, STARS, MOTES } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_SETTLE = 'settle';
export const PHASE_BREATHE = 'breathe';
export const PHASE_DONE = 'done';

export const EVENT_LIT = 1;
export const EVENT_BREATHE = 2;
export const EVENT_DONE = 4;

export const BREATH_IN = 'in';
export const BREATH_HOLD = 'hold';
export const BREATH_OUT = 'out';

/** The moonbeam points straight up from the moon, at this angle on the ring. */
const BEAM_ANGLE = -Math.PI / 2;
const TWO_PI = Math.PI * 2;

/** The shortest signed angle from `from` to `to`, in (-PI, PI]. */
function angleGap(from, to) {
  let gap = (to - from) % TWO_PI;
  if (gap > Math.PI) gap -= TWO_PI;
  if (gap <= -Math.PI) gap += TWO_PI;
  return gap;
}

export function createWorld(random) {
  const stars = [];
  for (let index = 0; index < STARS; index += 1) {
    stars.push({
      x: random() * 1280,
      y: random() * 480,
      radius: 0.7 + random() * 1.5,
      phase: random() * TWO_PI,
      speed: 0.4 + random() * 0.9,
    });
  }
  const motes = [];
  for (let index = 0; index < MOTES; index += 1) {
    motes.push({
      x: random() * 1280,
      y: random() * 480,
      radius: 1.2 + random() * 2.2,
      drift: 3 + random() * 7,
      phase: random() * TWO_PI,
    });
  }
  const lanterns = [];
  for (let index = 0; index < RING.lanterns; index += 1) {
    lanterns.push({ lit: false, glow: 0 });
  }
  const state = {
    stars,
    motes,
    lanterns,
    ringAngle: 0,
    ringSpeed: 0,
    ringRadius: RING.radius,
    litCount: 0,
    dim: 0,
    phase: PHASE_TITLE,
    elapsed: 0,
    settleTimer: 0,
    breathTimer: 0,
    breathRound: 0,
    breathSegment: BREATH_IN,
    breathSegmentTime: 0,
  };

  function reset() {
    for (const lantern of lanterns) {
      lantern.lit = false;
      lantern.glow = 0;
    }
    // The ring starts half a step off the beam, so no lantern hides behind the title.
    state.ringAngle = Math.PI / RING.lanterns;
    state.ringSpeed = 0;
    state.ringRadius = RING.radius;
    state.litCount = 0;
    state.dim = 0;
    state.phase = PHASE_TITLE;
    state.elapsed = 0;
    state.settleTimer = 0;
    state.breathTimer = 0;
    state.breathRound = 0;
    state.breathSegment = BREATH_IN;
    state.breathSegmentTime = 0;
  }

  /** Where lantern `index` sits on the ring right now, as an angle around the moon. */
  function lanternAngle(index) {
    return state.ringAngle + (index * TWO_PI) / RING.lanterns;
  }

  /** Where lantern `index` sits on the ring right now, in playfield pixels. */
  function lanternPosition(index) {
    const angle = lanternAngle(index);
    return {
      x: MOON.x + Math.cos(angle) * state.ringRadius,
      y: MOON.y + Math.sin(angle) * state.ringRadius,
    };
  }

  function dimTarget() {
    return Math.min(DIM.max, state.litCount * DIM.perLantern);
  }

  function breathSegmentLength(segment) {
    if (segment === BREATH_IN) return BREATH.inSeconds;
    if (segment === BREATH_HOLD) return BREATH.holdSeconds;
    return BREATH.outSeconds;
  }

  function nextSegment(segment) {
    if (segment === BREATH_IN) return BREATH_HOLD;
    if (segment === BREATH_HOLD) return BREATH_OUT;
    return BREATH_IN;
  }

  /**
   * One fixed step. `turn` is -1, 0 or 1 (turn the ring left, let it rest, turn it right).
   * On the title screen the ring drifts on its own; everywhere else the player turns it.
   */
  function step(dt, turn) {
    let events = 0;
    state.elapsed += dt;

    // The light always eases toward where the lit lanterns put it: smooth, never a jump.
    const target = dimTarget();
    state.dim += (target - state.dim) * Math.min(1, DIM.ease * dt);

    // The ring draws inward once the last lantern has settled, and opens again on a new session.
    const radiusTarget = state.phase === PHASE_SETTLE || state.phase === PHASE_BREATHE || state.phase === PHASE_DONE
      ? RING.restRadius
      : RING.radius;
    state.ringRadius += (radiusTarget - state.ringRadius) * Math.min(1, 0.5 * dt);

    // A lit lantern's glow warms up slowly after it settles.
    for (const lantern of lanterns) {
      if (lantern.lit && lantern.glow < 1) lantern.glow = Math.min(1, lantern.glow + dt * 0.5);
    }

    if (state.phase === PHASE_TITLE) {
      state.ringAngle += RING.titleDrift * dt;
      return events;
    }

    if (state.phase === PHASE_PLAY) {
      const wanted = turn * RING.maxSpeed;
      const push = Math.max(-RING.accel * dt, Math.min(RING.accel * dt, wanted - state.ringSpeed));
      state.ringSpeed += push;
      state.ringAngle += state.ringSpeed * dt;

      for (let index = 0; index < lanterns.length; index += 1) {
        const lantern = lanterns[index];
        if (lantern.lit) continue;
        if (Math.abs(angleGap(lanternAngle(index), BEAM_ANGLE)) <= RING.beamHalfWidth) {
          lantern.lit = true;
          state.litCount += 1;
          events |= EVENT_LIT;
          if (state.litCount === RING.lanterns) {
            state.phase = PHASE_SETTLE;
            state.settleTimer = BREATH.settleSeconds;
          }
          break;
        }
      }
      return events;
    }

    if (state.phase === PHASE_SETTLE) {
      state.ringSpeed *= Math.max(0, 1 - dt * 1.5);
      state.ringAngle += state.ringSpeed * dt;
      state.settleTimer -= dt;
      if (state.settleTimer <= 0) {
        state.phase = PHASE_BREATHE;
        state.breathTimer = 0;
        state.breathRound = 0;
        state.breathSegment = BREATH_IN;
        state.breathSegmentTime = 0;
        events |= EVENT_BREATHE;
      }
      return events;
    }

    if (state.phase === PHASE_BREATHE) {
      state.breathTimer += dt;
      state.breathSegmentTime += dt;
      if (state.breathSegmentTime >= breathSegmentLength(state.breathSegment)) {
        state.breathSegmentTime -= breathSegmentLength(state.breathSegment);
        state.breathSegment = nextSegment(state.breathSegment);
        if (state.breathSegment === BREATH_IN) {
          state.breathRound += 1;
          if (state.breathRound >= BREATH.rounds) {
            state.phase = PHASE_DONE;
            events |= EVENT_DONE;
          }
        }
      }
      return events;
    }

    // PHASE_DONE: the room stays dark and still until the player dreams again.
    return events;
  }

  reset();
  return { state, reset, step, lanternAngle, lanternPosition, MOON };
}
