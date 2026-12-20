// All sound is synthesised live: propeller hum that follows throttle and
// tank weight, splash noise while skimming, a falling whoosh on drop,
// fire crackle near the front, chimes for a house saved. No audio files.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    // Looping filtered noise = water spray / fire crackle bed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    src.connect(bp).connect(noiseGain).connect(ctx.destination);
    src.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
    // spray 0..1 skimming, fire 0..1 proximity to the front.
    engine(throttle, heavy, flying, spray, fire) {
      if (!ctx || !engineGain) return;
      const t = ctx.currentTime;
      const target = muted || !flying ? 0 : 0.016 + throttle * 0.03;
      engineGain.gain.setTargetAtTime(target, t, 0.08);
      engineOsc.frequency.setTargetAtTime(50 + throttle * 54 - heavy * 10, t, 0.08);
      noiseGain.gain.setTargetAtTime(muted || !flying ? 0 : spray * 0.05 + fire * 0.035, t, 0.1);
    },
    drop() { tone(720, 0.55, 'sine', 0.1, 180); },
    splashHit() { tone(300, 0.4, 'triangle', 0.12, 90); tone(880, 0.25, 'sine', 0.07, 1320); },
    saved() { tone(659, 0.18, 'sine', 0.11); tone(880, 0.3, 'sine', 0.11); },
    houseLost() { tone(220, 0.6, 'square', 0.1, 70); },
    scrape() { tone(130, 0.25, 'square', 0.14, 55); },
    alarm() { tone(520, 0.16, 'triangle', 0.09); tone(520, 0.16, 'triangle', 0.09); },
    win() { tone(523, 0.2, 'sine', 0.12); tone(659, 0.2, 'sine', 0.12); tone(784, 0.45, 'sine', 0.14); },
    click() { tone(440, 0.06, 'triangle', 0.06); },
  };
}
