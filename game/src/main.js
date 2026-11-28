// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The session moves between five screens: title, play, a soft settle, the breathing
// cue, and sleep well. There is no score, no timer and no fail state anywhere in it.
//
// ?seed=N fixes the sky. ?shot=start|mid|late|breathe (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BREATHE, EVENT_DONE, EVENT_LIT, PHASE_BREATHE, PHASE_DONE, PHASE_PLAY, PHASE_TITLE } from './lanternWorld.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_RESTART, createInput } from './lanternInput.js';
import { createRenderer } from './lanternRender.js';
import { createLullaby } from './lullabyAudio.js';
import { stageShot } from './shotStaging.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const lullaby = createLullaby();

function runShot(name) {
  const scene = stageShot(name, world, world.lanternAngle);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.lanternPosition);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = PHASE_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function beginSession() {
    world.reset();
    world.state.phase = PHASE_PLAY;
    screen = PHASE_PLAY;
    lullaby.unlock();
    announce('Playing. Turn the ring and settle each lantern in the moonbeam.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = lullaby.toggleMute();
      announce(muted ? 'Sound hushed.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen === PHASE_DONE) {
      beginSession();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      lullaby.unlock();
      if (screen === PHASE_TITLE) beginSession();
    }
  }

  function stepWorld(direction) {
    const drag = input.takeDragTurn();
    if (drag !== 0) world.state.ringAngle += drag;
    const events = world.step(STEP, direction);
    lullaby.setDim(world.state.dim);
    if (events & EVENT_LIT) {
      lullaby.chime();
      const left = 7 - world.state.litCount;
      announce(left === 0
        ? 'The last lantern settles. The room is dark now.'
        : `${world.state.litCount} lantern${world.state.litCount === 1 ? '' : 's'} settled. ${left} still waiting.`);
    }
    if (events & EVENT_BREATHE) {
      screen = PHASE_BREATHE;
      announce('Breathe in… hold… breathe out…');
    }
    if (events & EVENT_DONE) {
      screen = PHASE_DONE;
      lullaby.breathe(0);
      announce('Sleep well.');
    }
    if (screen === PHASE_BREATHE) {
      lullaby.breathe(renderer.breathAmount(world.state));
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      stepWorld(input.direction());
      accumulator -= STEP;
    }
    renderer.draw(world.state, screen, world.lanternPosition);
  }

  // Leaving the tab pauses the turning rather than letting the ring spin unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Lullock. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
