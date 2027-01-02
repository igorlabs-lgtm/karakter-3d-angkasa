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
