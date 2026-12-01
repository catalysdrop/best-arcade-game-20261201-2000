// Pure WebAudio synthesis — no audio files. Every sound is built from
// oscillators and filtered noise. All functions are safe to call when audio
// is unavailable (they return silently). Math.random is used here only to
// fill noise buffers; it never appears anywhere else in game/.
let ctx = null;
let muted = false;

function audioCtx() {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(value) {
  muted = !!value;
}

export function isMuted() {
  return muted;
}

function tone({ type = 'sine', from = 440, to = null, dur = 0.1, vol = 0.1, when = 0 }) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is best-effort; never break the game.
  }
}

function noise({ dur = 0.3, vol = 0.15, cutoff = 900, when = 0 }) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch {
    // Audio is best-effort; never break the game.
  }
}

export function sfxLaser() {
  tone({ type: 'square', from: 880, to: 220, dur: 0.09, vol: 0.07 });
}

export function sfxEnemyLaser() {
  tone({ type: 'sawtooth', from: 300, to: 140, dur: 0.14, vol: 0.05 });
}

export function sfxExplosion(big = false) {
  if (big) {
    noise({ dur: 0.6, vol: 0.22, cutoff: 600 });
    tone({ type: 'triangle', from: 120, to: 30, dur: 0.6, vol: 0.18 });
  } else {
    noise({ dur: 0.35, vol: 0.15, cutoff: 900 });
    tone({ type: 'triangle', from: 160, to: 40, dur: 0.35, vol: 0.14 });
  }
}

export function sfxHit() {
  noise({ dur: 0.2, vol: 0.18, cutoff: 1400 });
  tone({ type: 'sawtooth', from: 200, to: 50, dur: 0.2, vol: 0.12 });
}

export function sfxPowerup() {
  tone({ type: 'sine', from: 523, dur: 0.09, vol: 0.12 });
  tone({ type: 'sine', from: 659, dur: 0.09, vol: 0.12, when: 0.09 });
  tone({ type: 'sine', from: 784, dur: 0.14, vol: 0.12, when: 0.18 });
}

export function sfxWaveClear() {
  tone({ type: 'triangle', from: 440, dur: 0.1, vol: 0.12 });
  tone({ type: 'triangle', from: 554, dur: 0.1, vol: 0.12, when: 0.1 });
  tone({ type: 'triangle', from: 659, dur: 0.16, vol: 0.12, when: 0.2 });
}

export function sfxBossWarn() {
  tone({ type: 'sawtooth', from: 110, to: 220, dur: 0.25, vol: 0.14 });
  tone({ type: 'sawtooth', from: 110, to: 220, dur: 0.25, vol: 0.14, when: 0.28 });
}

export function sfxGameOver() {
  tone({ type: 'triangle', from: 330, to: 110, dur: 0.22, vol: 0.14 });
  tone({ type: 'triangle', from: 220, to: 82, dur: 0.22, vol: 0.14, when: 0.22 });
  tone({ type: 'triangle', from: 165, to: 55, dur: 0.34, vol: 0.14, when: 0.44 });
}

export function sfxClick() {
  tone({ type: 'sine', from: 700, to: 620, dur: 0.05, vol: 0.09 });
}
