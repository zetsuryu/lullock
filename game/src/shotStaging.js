// The screenshot scenes behind ?shot=start|mid|late|breathe. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot that turns the ring toward the
// nearest lantern still waiting for the moonbeam, so the frame is what a real session looks
// like at that hour and the same seed always gives the same frame. The dimming is given
// time to ease to its level before the frame is taken, so no shot catches it mid-jump.

import { BREATH, STEP } from './config.js';
import { EVENT_BREATHE, EVENT_DONE, PHASE_BREATHE, PHASE_DONE, PHASE_PLAY, PHASE_TITLE } from './lanternWorld.js';

const TWO_PI = Math.PI * 2;
const BEAM_ANGLE = -Math.PI / 2;
/** Seconds of stillness after the staged play, for the dim to settle. */
const SETTLE_SECONDS = 6;
/** Seconds into the first slow breath the breathing shot is taken. */
const BREATHE_SECONDS = 2.5;

/** The shortest signed angle from `from` to `to`, in (-PI, PI]. */
function angleGap(from, to) {
  let gap = (to - from) % TWO_PI;
  if (gap > Math.PI) gap -= TWO_PI;
  if (gap <= -Math.PI) gap += TWO_PI;
  return gap;
}

/** Turn toward the unlit lantern nearest the beam: -1, 0 or 1. */
function autopilot(state, lanternAngle) {
  let bestGap = Infinity;
  let bestDirection = 0;
  for (let index = 0; index < state.lanterns.length; index += 1) {
    if (state.lanterns[index].lit) continue;
    const gap = angleGap(lanternAngle(index), BEAM_ANGLE);
    if (Math.abs(gap) < Math.abs(bestGap)) {
      bestGap = gap;
      bestDirection = gap > 0.02 ? 1 : gap < -0.02 ? -1 : 0;
    }
  }
  return bestDirection;
}

function playUntilLit(world, lanternAngle, wanted) {
  const limit = 240 / STEP;
  for (let index = 0; index < limit; index += 1) {
    if (world.state.litCount >= wanted) return;
    if (world.state.phase !== PHASE_PLAY) return;
    world.step(STEP, autopilot(world.state, lanternAngle));
  }
}

function rest(world, seconds) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    world.step(STEP, 0);
    if (world.state.phase === PHASE_DONE) return;
  }
}

/**
 * Set `world` to the named scene (start, mid, late or breathe; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world, lanternAngle) {
  world.reset();
  if (name !== 'mid' && name !== 'late' && name !== 'breathe') {
    for (let index = 0; index < 5 / STEP; index += 1) world.step(STEP, 0);
    return { screen: PHASE_TITLE };
  }
  world.state.phase = PHASE_PLAY;
  const wanted = name === 'mid' ? 3 : name === 'late' ? 6 : 7;
  playUntilLit(world, lanternAngle, wanted);
  if (name === 'breathe') {
    rest(world, BREATH.settleSeconds + BREATHE_SECONDS);
    return { screen: world.state.phase === PHASE_DONE ? PHASE_DONE : PHASE_BREATHE };
  }
  rest(world, SETTLE_SECONDS);
  return { screen: PHASE_PLAY };
}
