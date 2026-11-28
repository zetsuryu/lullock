// The sound of the session, made only from the Web Audio API: no audio files, no network.
// A low two-note hum under everything, a soft chime each time a lantern settles, and a slow
// swell that breathes with the closing cue. The hum's loudness follows the dimming: the
// quieter the room gets, the quieter the sound gets, always by easing, never by a cut.
// Audio starts only after the player's first gesture, as browsers require.

export function createLullaby() {
  let context = null;
  let humGain = null;
  let humOscillators = [];
  let breathGain = null;
  let muted = false;
  /** 0 is full sound, 1 is the room fully dimmed: the hum fades with the light. */
  let dim = 0;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
    } catch {
      return false;
    }
    const master = context.createGain();
    master.gain.value = 1;
    master.connect(context.destination);

    // The hum: two low sines a fifth apart, through a low-pass so nothing is sharp.
    humGain = context.createGain();
    humGain.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    humGain.connect(filter);
    filter.connect(master);
    for (const frequency of [98, 147]) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      oscillator.connect(humGain);
      oscillator.start();
      humOscillators.push(oscillator);
    }

    // The breathing swell: one very low sine whose loudness the loop raises and lowers.
    breathGain = context.createGain();
    breathGain.gain.value = 0;
    const breathOscillator = context.createOscillator();
    breathOscillator.type = 'sine';
    breathOscillator.frequency.value = 65.4;
    breathOscillator.connect(breathGain);
    breathGain.connect(master);
    breathOscillator.start();
    return true;
  }

  /** How loud the hum is at this dim level, before the mute switch. */
  function humLevel() {
    return 0.05 * (1 - dim * 0.85);
  }

  /** Ease the hum toward the level the dimming asks for. */
  function updateHum() {
    if (context === null || humGain === null) return;
    const level = muted ? 0 : humLevel();
    humGain.gain.setTargetAtTime(level, context.currentTime, 0.8);
  }

  return {
    /** Call from the player's first gesture: builds the audio graph and starts the hum. */
    unlock() {
      if (!ensure()) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
      updateHum();
    },
    /** The world's dim level, 0 to 1: the hum follows it down, gently. */
    setDim(next) {
      dim = Math.max(0, Math.min(1, next));
      updateHum();
    },
    /** A soft two-note chime for a lantern settling into the moonbeam. */
    chime() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      for (const [frequency, delay] of [[659.25, 0], [493.88, 0.18]]) {
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, now + delay);
        gain.gain.linearRampToValueAtTime(0.055, now + delay + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 2.4);
        const oscillator = context.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now + delay);
        oscillator.stop(now + delay + 2.5);
      }
    },
    /** The breathing swell: `amount` 0 to 1 follows the breath in and out. */
    breathe(amount) {
      if (context === null || breathGain === null) return;
      const level = muted ? 0 : 0.035 * Math.max(0, Math.min(1, amount));
      breathGain.gain.setTargetAtTime(level, context.currentTime, 0.4);
    },
    /** Silence everything (and bring it back): the M key, or a tired player's choice. */
    toggleMute() {
      muted = !muted;
      if (muted && breathGain !== null) breathGain.gain.setTargetAtTime(0, context.currentTime, 0.1);
      updateHum();
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
