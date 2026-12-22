// Synthesized sound only: a puttering kart engine whose pitch follows
// the speedometer, countdown beeps, item chimes and a little fanfare.
// No audio files, no network — WebAudio oscillators and noise.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.12, when = 0, freq = 900) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0);
  }

  startEngine() {
    this.ensure();
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 52 + speedRatio * 165 + (boosting ? 34 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(380 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(speedRatio > 0.01 ? 0.045 + speedRatio * 0.05 : 0.012, t, 0.1);
  }

  stopEngine() {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  beep(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12);
    if (final) this.tone(1320, 0.5, 'sine', 0.10, 0.02);
  }

  pickup() {
    [660, 880, 1174].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, i * 0.07));
  }

  useItem(kind) {
    if (kind === 'chili' || kind === 'starfruit') {
      this.noise(0.55, 0.16, 0, 1400);
      this.tone(320, 0.5, 'sawtooth', 0.07, 0, 980);
    } else if (kind === 'bubble') {
      this.tone(520, 0.35, 'sine', 0.15, 0, 1040);
    } else {
      this.tone(740, 0.18, 'triangle', 0.14, 0, 420);
    }
  }

  bump() {
    this.noise(0.18, 0.2, 0, 240);
    this.tone(110, 0.2, 'square', 0.12, 0, 70);
  }

  spin() {
    this.tone(900, 0.6, 'sine', 0.13, 0, 240);
    this.noise(0.4, 0.08, 0, 700);
  }

  lap(finalLap) {
    [784, 988, 1175].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.15, i * 0.09));
    if (finalLap) this.tone(1568, 0.4, 'triangle', 0.15, 0.3);
  }

  // Corner grades: S sings, A chimes, B just nods.
  cornerGrade(grade, chain) {
    if (grade === 'S') {
      [1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.15, i * 0.06));
      if (chain >= 2) this.tone(2093, 0.26, 'sine', 0.12, 0.18);
    } else if (grade === 'A') {
      [880, 1175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.13, i * 0.06));
    } else {
      this.tone(587, 0.14, 'triangle', 0.09);
    }
  }

  // The citrus surge that a clean-corner chain fires.
  surge() {
    this.noise(0.7, 0.18, 0, 1800);
    this.tone(440, 0.6, 'sawtooth', 0.07, 0, 1320);
    [784, 1047, 1568].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.14, 0.05 + i * 0.07));
  }

  slipstream() {
    this.noise(0.85, 0.20, 0, 2400);
    this.tone(520, 0.7, 'sine', 0.08, 0, 1560);
  }

  overtake() {
    [988, 1319].forEach((f, i) => this.tone(f, 0.15, 'square', 0.07, i * 0.07));
  }

  fanfare(won) {
    const notes = won ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587, 784];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.17, i * 0.16));
    if (won) this.noise(0.8, 0.05, 0.2, 3200);
  }
}
