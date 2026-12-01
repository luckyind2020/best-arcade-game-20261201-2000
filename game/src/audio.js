// All sound is synthesised with WebAudio — no audio files, no network. A
// tiny scheduler keeps a bass pulse running under the action, and one-shot
// effects (laser, blast, pickup, wave fanfare) are built from oscillators and
// filtered noise. Everything is muted until the first user gesture, as
// browsers require, and M toggles sound at any time.
export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
    // A minor-key bass line that walks under the game; 8 steps at 132 bpm.
    this.bassNotes = [55, 0, 55, 65.41, 55, 0, 49, 58.27];
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.42;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  laser() { this.tone(880, 0.09, 'square', 0.10, 220); }
  enemyShot() { this.tone(320, 0.12, 'sawtooth', 0.06, 140); }
  explosion(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
    this.tone(big ? 120 : 160, big ? 0.4 : 0.22, 'sine', 0.35, 40);
  }
  hit() { this.noise(0.08, 0.18, 2400); }
  pickup() {
    this.tone(523, 0.09, 'sine', 0.22);
    setTimeout(() => this.tone(784, 0.12, 'sine', 0.22), 70);
    setTimeout(() => this.tone(1046, 0.16, 'sine', 0.2), 140);
  }
  waveClear() {
    [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.22), i * 90));
  }
  gameOver() {
    [330, 262, 196, 131].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.22), i * 160));
  }
  dash() { this.noise(0.14, 0.12, 3200); }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const note = this.bassNotes[this.step % this.bassNotes.length];
      this.step++;
      if (note > 0) this.tone(note, 0.22, 'triangle', 0.16);
      if (this.step % 8 === 0) this.tone(220, 0.5, 'sine', 0.05);
    }, 227);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
