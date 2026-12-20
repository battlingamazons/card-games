// Small, gentle sounds made with WebAudio (nothing to download). Off switch saved on the device.
const MUTE_KEY = 'gridlock-muted';

export class Sound {
  muted = false;
  private ac: AudioContext | null = null;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      /* ignore */
    }
  }

  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ac = new AC();
    }
    if (this.ac?.state === 'suspended') void this.ac.resume();
  }

  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.16) {
    if (!this.ac || this.muted) return;
    const t0 = this.ac.currentTime + start;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  tap() {
    this.tone(520, 0, 0.06, 'triangle', 0.1);
  }
  /** a short engine rev as the car drives off */
  vroom() {
    if (!this.ac || this.muted) return;
    const t0 = this.ac.currentTime;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t0);
    o.frequency.exponentialRampToValueAtTime(320, t0 + 0.4);
    g.gain.setValueAtTime(0.0, t0);
    g.gain.linearRampToValueAtTime(0.07, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
    o.connect(g).connect(this.ac.destination);
    o.start(t0);
    o.stop(t0 + 0.5);
  }
  /** the car is blocked: a short honk */
  honk() {
    this.tone(330, 0, 0.22, 'square', 0.07);
    this.tone(415, 0, 0.22, 'square', 0.07);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.14, 0.4));
  }
}
