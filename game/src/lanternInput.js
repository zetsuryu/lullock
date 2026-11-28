// Keyboard and pointer input. Held keys give a turning direction; one-shot presses (begin,
// dream again, hush the sound) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. Dragging the ring with
// the mouse or a finger turns it directly: sideways movement around the moon becomes angle.

import { MOON } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let actions = 0;
  /** The angle the pointer last dragged to, or null while nothing is held. */
  let dragAngle = null;
  /** Angle the ring should turn by, from the drag since the last take, in radians. */
  let dragTurn = 0;

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 480 / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    return Math.atan2(y - MOON.y, x - MOON.x);
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragAngle = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    dragAngle = pointerAngle(event);
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (dragAngle === null) return;
    const angle = pointerAngle(event);
    let gap = angle - dragAngle;
    if (gap > Math.PI) gap -= Math.PI * 2;
    if (gap <= -Math.PI) gap += Math.PI * 2;
    dragTurn += gap;
    dragAngle = angle;
  });
  const endDrag = () => {
    dragAngle = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** Radians the ring was dragged since the last call; the caller folds it into the angle. */
    takeDragTurn() {
      const taken = dragTurn;
      dragTurn = 0;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
