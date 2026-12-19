// audio.js — procedural WebAudio: radial-engine drone tied to throttle, wind
// rush with airspeed, seed-spray hiss, ring chimes, rain patter and thunder.
// No audio files; everything is oscillators and filtered noise, made here.

export class RainmakerAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth'; this.oscA.frequency.value = 58;
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square'; this.oscB.frequency.value = 29;
    const gB = ctx.createGain(); gB.gain.value = 0.5;
    this.oscA.connect(this.engineFilter);
    this.oscB.connect(gB).connect(this.engineFilter);
    this.oscA.start(); this.oscB.start();

    // Shared noise buffer for wind, spray and rain.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const noiseLoop = (type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      return { filter, gain };
    };
    this.wind = noiseLoop('bandpass', 700, 0.6);
    this.spray = noiseLoop('highpass', 2400, 0.7);
    this.rain = noiseLoop('lowpass', 1500, 0.4);
  }

  update(plane, raining) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 46 + plane.throttle * 74 + plane.speed * 0.14;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(plane.crashed ? 0 : 0.05 + plane.throttle * 0.085, t, 0.1);
    this.wind.gain.gain.setTargetAtTime(Math.min(0.16, plane.speed * 0.0016), t, 0.15);
    this.wind.filter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.15);
    this.spray.gain.gain.setTargetAtTime(plane.spray > 0 || plane.skim ? 0.11 : 0, t, 0.06);
    this.rain.gain.gain.setTargetAtTime(raining ? 0.07 : 0, t, 0.4);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  ringChime() { this.tone(880, 0.35); this.tone(1318, 0.45, 'sine', 0.14, 0.09); this.tone(1760, 0.5, 'sine', 0.1, 0.18); }
  seededChime() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.15, i * 0.11)); }
  missionFanfare() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.65, 'triangle', 0.17, i * 0.14)); }
  stallBuzzer() { this.tone(196, 0.16, 'square', 0.05); }
  thud() { this.tone(64, 0.5, 'sine', 0.3); }

  thunder() {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(70, this.ctx.currentTime + 1.6);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1.8);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(); src.stop(this.ctx.currentTime + 1.9);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
