/**
 * Procedural Web Audio FX Synthesizer for INGGI 3D Hologram Projector
 * - Hologram Spawn / Materialize Transition SFX (3 selectable styles)
 * - Hologram Despawn / Blank Transition SFX
 * - Speaking Aura / Sparkle FX
 * - Expression & Gesture Reactive SFX
 */

let fxCtx = null;

function getFxAudioContext() {
  if (!fxCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    fxCtx = new AC();
  }
  if (fxCtx.state === 'suspended') {
    fxCtx.resume().catch(() => {});
  }
  return fxCtx;
}

function playTone(ac, { type = 'sine', freqStart = 440, freqEnd = 440, start = 0, duration = 0.25, gain = 0.2 }) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(Math.max(0.001, gain), t0 + Math.min(0.03, duration * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function playNoiseSweep(ac, { start = 0, duration = 0.6, freqStart = 300, freqEnd = 3600, gain = 0.14 }) {
  const sampleRate = ac.sampleRate;
  const len = Math.floor(sampleRate * duration);
  const buf = ac.createBuffer(1, len, sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const src = ac.createBufferSource();
  src.buffer = buf;

  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 3.2;
  const t0 = ac.currentTime + start;
  filter.frequency.setValueAtTime(freqStart, t0);
  filter.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration);

  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + duration * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start(t0);
  src.stop(t0 + duration + 0.02);
}

export function playHologramSpawnSfx(preset = 'hologram', volume = 0.75) {
  const ac = getFxAudioContext();
  if (!ac || volume <= 0.01) return;
  const v = Math.min(1, Math.max(0, volume));

  if (preset === 'sparkle') {
    // Cheerful magical chime arpeggio matching Inggi
    playNoiseSweep(ac, { start: 0, duration: 0.45, freqStart: 800, freqEnd: 4200, gain: 0.10 * v });
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      playTone(ac, { type: 'triangle', freqStart: f, freqEnd: f * 1.01, start: idx * 0.085, duration: 0.38, gain: 0.18 * v });
      playTone(ac, { type: 'sine', freqStart: f * 2, freqEnd: f * 2, start: idx * 0.085 + 0.02, duration: 0.22, gain: 0.07 * v });
    });
    return;
  }

  if (preset === 'cyber') {
    // Deep futuristic portal whoosh + laser lock + crystalline chord
    playTone(ac, { type: 'sawtooth', freqStart: 75, freqEnd: 290, start: 0, duration: 0.65, gain: 0.13 * v });
    playNoiseSweep(ac, { start: 0.05, duration: 0.75, freqStart: 220, freqEnd: 4800, gain: 0.16 * v });
    playTone(ac, { type: 'sine', freqStart: 440, freqEnd: 880, start: 0.35, duration: 0.45, gain: 0.16 * v });
    playTone(ac, { type: 'triangle', freqStart: 659.25, freqEnd: 1318.5, start: 0.50, duration: 0.55, gain: 0.14 * v });
    return;
  }

  // Default: 'hologram' — Sci-Fi Hologram Beam Materialization
  playNoiseSweep(ac, { start: 0, duration: 0.85, freqStart: 350, freqEnd: 5200, gain: 0.15 * v });
  playTone(ac, { type: 'sine', freqStart: 180, freqEnd: 720, start: 0, duration: 0.72, gain: 0.15 * v });
  playTone(ac, { type: 'triangle', freqStart: 360, freqEnd: 1080, start: 0.12, duration: 0.65, gain: 0.10 * v });
  // Materialization lock-in harmonic chord
  [587.33, 880, 1174.66, 1760].forEach((f, i) => {
    playTone(ac, { type: 'sine', freqStart: f, freqEnd: f * 1.005, start: 0.52 + i * 0.045, duration: 0.55, gain: 0.11 * v });
  });
}

export function playHologramDespawnSfx(volume = 0.75) {
  const ac = getFxAudioContext();
  if (!ac || volume <= 0.01) return;
  const v = Math.min(1, Math.max(0, volume));
  playNoiseSweep(ac, { start: 0, duration: 0.55, freqStart: 3800, freqEnd: 260, gain: 0.13 * v });
  playTone(ac, { type: 'sine', freqStart: 920, freqEnd: 160, start: 0, duration: 0.55, gain: 0.16 * v });
  playTone(ac, { type: 'triangle', freqStart: 620, freqEnd: 110, start: 0.08, duration: 0.45, gain: 0.09 * v });
}

export function playSpeakStartFx(volume = 0.75) {
  const ac = getFxAudioContext();
  if (!ac || volume <= 0.01) return;
  const v = Math.min(1, Math.max(0, volume)) * 0.65;
  playTone(ac, { type: 'sine', freqStart: 740, freqEnd: 1108.73, start: 0, duration: 0.14, gain: 0.11 * v });
  playTone(ac, { type: 'triangle', freqStart: 1108.73, freqEnd: 1479.98, start: 0.06, duration: 0.16, gain: 0.08 * v });
}

export function playExpressionFx(expression = 'happy', volume = 0.75) {
  const ac = getFxAudioContext();
  if (!ac || volume <= 0.01) return;
  const v = Math.min(1, Math.max(0, volume));

  switch (expression) {
    case 'surprised':
      playTone(ac, { type: 'sine', freqStart: 380, freqEnd: 1180, start: 0, duration: 0.18, gain: 0.18 * v });
      playTone(ac, { type: 'triangle', freqStart: 920, freqEnd: 1480, start: 0.09, duration: 0.16, gain: 0.12 * v });
      break;
    case 'laughing':
    case 'jumping':
      [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
        playTone(ac, { type: 'triangle', freqStart: f, freqEnd: f * 1.04, start: i * 0.065, duration: 0.15, gain: 0.15 * v });
      });
      break;
    case 'wink':
      playTone(ac, { type: 'sine', freqStart: 1046.5, freqEnd: 1567.98, start: 0, duration: 0.16, gain: 0.15 * v });
      playTone(ac, { type: 'sine', freqStart: 1567.98, freqEnd: 2093, start: 0.08, duration: 0.22, gain: 0.11 * v });
      break;
    case 'thinking':
      playTone(ac, { type: 'sine', freqStart: 420, freqEnd: 360, start: 0, duration: 0.28, gain: 0.11 * v });
      playTone(ac, { type: 'sine', freqStart: 540, freqEnd: 510, start: 0.12, duration: 0.28, gain: 0.09 * v });
      break;
    case 'celebrate':
    case 'thumbs_up':
    case 'happy':
    default:
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        playTone(ac, { type: 'sine', freqStart: f, freqEnd: f, start: i * 0.055, duration: 0.24, gain: 0.14 * v });
      });
      break;
  }
}

/**
 * Exciting synthesized battle SFX for Mode Game (punch, kick, snake hiss, corn crunch, hurt, death, victory...).
 * All sounds are generated live with WebAudio (no asset downloads).
 */
export function playGameSfx(name = 'punch', volume = 0.8) {
  const ac = getFxAudioContext();
  if (!ac) return;
  const v = Math.max(0, Math.min(1.5, volume));
  const tone = (o) => playTone(ac, { ...o, gain: (o.gain ?? 0.2) * v });
  const noise = (o) => playNoiseSweep(ac, { ...o, gain: (o.gain ?? 0.14) * v });
  switch (name) {
    case 'punch':
      noise({ duration: 0.09, freqStart: 2400, freqEnd: 500, gain: 0.34 });
      tone({ type: 'sine', freqStart: 170, freqEnd: 55, duration: 0.16, gain: 0.42 });
      tone({ type: 'square', freqStart: 90, freqEnd: 60, duration: 0.05, gain: 0.08 });
      break;
    case 'kick':
      noise({ duration: 0.14, freqStart: 1600, freqEnd: 260, gain: 0.4 });
      tone({ type: 'sine', freqStart: 120, freqEnd: 38, duration: 0.26, gain: 0.55 });
      noise({ start: 0.02, duration: 0.2, freqStart: 5200, freqEnd: 1800, gain: 0.12 });
      break;
    case 'whoosh':
      noise({ duration: 0.22, freqStart: 600, freqEnd: 3200, gain: 0.16 });
      break;
    case 'hiss':
      noise({ duration: 1.1, freqStart: 5200, freqEnd: 7800, gain: 0.22 });
      noise({ start: 0.15, duration: 0.8, freqStart: 7000, freqEnd: 4200, gain: 0.16 });
      tone({ type: 'sawtooth', freqStart: 90, freqEnd: 70, duration: 0.9, gain: 0.05 });
      break;
    case 'snake_hit':
      noise({ duration: 0.12, freqStart: 3000, freqEnd: 700, gain: 0.3 });
      tone({ type: 'triangle', freqStart: 880, freqEnd: 420, start: 0.03, duration: 0.18, gain: 0.14 });
      tone({ type: 'sine', freqStart: 140, freqEnd: 60, duration: 0.15, gain: 0.35 });
      break;
    case 'snake_die':
      tone({ type: 'sawtooth', freqStart: 520, freqEnd: 60, duration: 0.9, gain: 0.16 });
      noise({ duration: 0.7, freqStart: 6000, freqEnd: 900, gain: 0.16 });
      tone({ type: 'sine', freqStart: 90, freqEnd: 40, start: 0.1, duration: 0.5, gain: 0.35 });
      [660, 880, 1320].forEach((f, i) => tone({ type: 'triangle', freqStart: f, freqEnd: f, start: 0.55 + i * 0.08, duration: 0.18, gain: 0.1 }));
      break;
    case 'corn':
      noise({ duration: 0.08, freqStart: 3600, freqEnd: 1400, gain: 0.22 });
      noise({ start: 0.06, duration: 0.07, freqStart: 3000, freqEnd: 1200, gain: 0.18 });
      tone({ type: 'triangle', freqStart: 988, freqEnd: 988, start: 0.02, duration: 0.12, gain: 0.14 });
      tone({ type: 'triangle', freqStart: 1480, freqEnd: 1480, start: 0.1, duration: 0.2, gain: 0.12 });
      break;
    case 'hurt':
      tone({ type: 'square', freqStart: 520, freqEnd: 140, duration: 0.28, gain: 0.12 });
      noise({ duration: 0.15, freqStart: 1800, freqEnd: 400, gain: 0.22 });
      tone({ type: 'sine', freqStart: 110, freqEnd: 50, duration: 0.2, gain: 0.3 });
      break;
    case 'death':
      [392, 330, 262, 196].forEach((f, i) => tone({ type: 'triangle', freqStart: f, freqEnd: f * 0.94, start: i * 0.32, duration: 0.42, gain: 0.18 }));
      tone({ type: 'sine', freqStart: 80, freqEnd: 32, start: 1.0, duration: 1.2, gain: 0.4 });
      noise({ start: 0.9, duration: 1.0, freqStart: 800, freqEnd: 120, gain: 0.12 });
      break;
    case 'battle':
      [0, 0.18, 0.36].forEach((s) => tone({ type: 'sine', freqStart: 95, freqEnd: 42, start: s, duration: 0.2, gain: 0.5 }));
      tone({ type: 'sawtooth', freqStart: 233, freqEnd: 220, start: 0.5, duration: 0.9, gain: 0.08 });
      tone({ type: 'sawtooth', freqStart: 330, freqEnd: 311, start: 0.5, duration: 0.9, gain: 0.07 });
      noise({ start: 0.5, duration: 0.6, freqStart: 200, freqEnd: 2600, gain: 0.1 });
      break;
    case 'victory':
      [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', freqStart: f, freqEnd: f, start: i * 0.12, duration: 0.22, gain: 0.16 }));
      tone({ type: 'triangle', freqStart: 1047, freqEnd: 1047, start: 0.5, duration: 0.6, gain: 0.16 });
      tone({ type: 'sine', freqStart: 523, freqEnd: 523, start: 0.5, duration: 0.6, gain: 0.12 });
      break;
    case 'respawn':
      noise({ duration: 0.6, freqStart: 300, freqEnd: 4200, gain: 0.12 });
      [440, 660, 880].forEach((f, i) => tone({ type: 'sine', freqStart: f, freqEnd: f, start: 0.1 + i * 0.1, duration: 0.2, gain: 0.12 }));
      break;
    default:
      tone({ type: 'sine', freqStart: 660, freqEnd: 660, duration: 0.12, gain: 0.12 });
  }
}
