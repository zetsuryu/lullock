// Every tuning number and colour in one place. The playfield is a fixed 1280x480 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The whole palette is low-contrast indigo and amber: soft at full light, still readable
// when the session has dimmed almost to sleep.

export const FIELD = { width: 1280, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The moon hangs in the middle of the field; the lantern ring turns around it. */
export const MOON = { x: 640, y: 218, radius: 62 };

/** Seven paper lanterns ride this ring, one per dream. */
export const RING = {
  radius: 152,
  /** The ring draws gently inward as the breathing cue closes the session. */
  restRadius: 126,
  lanterns: 7,
  /** Half-width of the moonbeam, in radians: a lantern inside it settles and lights. */
  beamHalfWidth: 0.11,
  /** The ring never turns faster than this, in radians a second: a slow, sleepy pace. */
  maxSpeed: 0.55,
  /** How quickly the ring answers the player's turning, in radians per second squared. */
  accel: 1.4,
  /** The ring's own drift on the title screen, in radians a second. */
  titleDrift: 0.05,
};

/** How dark the scene gets when every lantern is lit: 0 is full light, 1 is night. */
export const DIM = {
  perLantern: 0.11,
  max: 0.78,
  /** How fast the light eases toward its target, per second: slow, never a jump. */
  ease: 0.55,
};

/** The closing breathing cue: two slow rounds, in seconds each. */
export const BREATH = {
  inSeconds: 4,
  holdSeconds: 4,
  outSeconds: 6,
  rounds: 2,
  /** The soft pause between the last lantern and the first breath, in seconds. */
  settleSeconds: 1.6,
};

export const STARS = 90;
export const MOTES = 26;

export const PALETTE = {
  skyTop: '#232c52',
  skyBottom: '#141a33',
  star: '#cdd6ee',
  moon: '#f6eac6',
  moonGlow: '#f9efc9',
  beam: '#f6e3a8',
  ring: '#3a4470',
  lanternDark: '#6b5a44',
  lanternLit: '#ffb85c',
  lanternGlow: '#ffcf8a',
  text: '#e6eaf6',
  muted: '#a7b0cc',
  faint: '#7c86a6',
  panel: '#1b2242',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
