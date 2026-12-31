let audioCtx = null;
let soundEnabled = true;

function haptic(pattern = 20) {
  if (!soundEnabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported devices
  }
}

function getCtx() {
  if (!soundEnabled) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx?.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(val) {
  soundEnabled = Boolean(val);
}

export function isSoundEnabled() {
  return soundEnabled;
}

function tone(freq, duration = 0.12, type = 'triangle', gainVal = 0.11, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function noiseBurst(duration = 0.25, gainVal = 0.06, bandpassHz = 900, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(bandpassHz, now);
  filter.Q.setValueAtTime(1.1, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export function playWhistleSfx() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(2750, now);
  osc.frequency.setValueAtTime(2880, now + 0.05);
  osc.frequency.setValueAtTime(2740, now + 0.1);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.22);
}

export function playCatchSfx() {
  haptic(12);
  tone(320, 0.06, 'sine', 0.08, 0);
  noiseBurst(0.05, 0.05, 1400, 0);
}

export function playDropClangSfx() {
  haptic([18, 25]);
  tone(165, 0.12, 'sawtooth', 0.08, 0);
  tone(130, 0.14, 'triangle', 0.07, 0.09);
}

export function playInterceptSfx() {
  haptic([35, 25, 55]);
  tone(440, 0.09, 'triangle', 0.11, 0);
  tone(587.33, 0.14, 'triangle', 0.12, 0.07);
  noiseBurst(0.38, 0.07, 1100, 0.05);
}

export function playHitContactSfx() {
  haptic(22);
  noiseBurst(0.08, 0.09, 1800, 0);
  tone(210, 0.08, 'triangle', 0.09, 0);
}

export function playPackRip() {
  haptic([35, 35, 75]);
  tone(220, 0.1, 'sawtooth', 0.1, 0);
  tone(330, 0.12, 'triangle', 0.12, 0.07);
  tone(494, 0.16, 'triangle', 0.14, 0.14);
  tone(659, 0.25, 'sine', 0.16, 0.22);
}

export function playCardReveal(tier) {
  if (tier === 'legend') {
    haptic([40, 30, 40, 30, 90]);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.32, 'triangle', 0.16, i * 0.08));
  } else if (tier === 'allstar' || tier === 'gold') {
    haptic([30, 40]);
    tone(587.33, 0.14, 'triangle', 0.13, 0);
    tone(880, 0.22, 'sine', 0.14, 0.08);
  } else {
    haptic(18);
    tone(440, 0.09, 'sine', 0.09, 0);
  }
}

export function playBigImpactSfx() {
  haptic([55, 30, 95]);
  tone(146.83, 0.28, 'sawtooth', 0.15, 0);
  tone(293.66, 0.28, 'sawtooth', 0.13, 0.05);
  tone(587.33, 0.35, 'triangle', 0.15, 0.12);
  noiseBurst(0.45, 0.06, 950, 0.1);
}

export function playScoreSfx(forPlayer = true) {
  if (forPlayer) {
    haptic([35, 30, 65]);
    tone(523.25, 0.12, 'triangle', 0.13, 0);
    tone(659.25, 0.12, 'triangle', 0.13, 0.09);
    tone(783.99, 0.28, 'triangle', 0.15, 0.18);
    noiseBurst(0.55, 0.075, 1050, 0.05);
  } else {
    haptic(25);
    tone(246.94, 0.18, 'sawtooth', 0.09, 0);
    tone(196.0, 0.22, 'sawtooth', 0.09, 0.1);
  }
}

export function playCoinSfx() {
  haptic(15);
  tone(987.77, 0.08, 'sine', 0.11, 0);
  tone(1318.5, 0.16, 'sine', 0.12, 0.07);
}
