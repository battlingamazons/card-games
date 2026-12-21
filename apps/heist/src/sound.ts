// Small, gentle sounds made with WebAudio (nothing to download). Off switch saved on the device.
const MUTE_KEY = 'heist-muted';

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

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.14, slideTo?: number) {
    if (!this.ac || this.muted) return;
    const t0 = this.ac.currentTime + start;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  tap() {
    this.tone(520, 0, 0.06, 'triangle', 0.1);
  }
  /** a quiet footstep */
  step() {
    this.tone(200, 0, 0.07, 'triangle', 0.09, 150);
  }
  /** waiting in place */
  wait() {
    this.tone(330, 0, 0.05, 'sine', 0.05);
  }
  /** a diamond picked up */
  gem() {
    [1175, 1568, 2349].forEach((f, i) => this.tone(f, i * 0.07, 0.3, 'triangle', 0.12));
  }
  /** bumped into a wall */
  bump() {
    this.tone(120, 0, 0.1, 'sine', 0.12, 70);
  }
  /** spotted! */
  caught() {
    [880, 660, 880, 660].forEach((f, i) => this.tone(f, i * 0.14, 0.14, 'square', 0.06));
  }
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, i * 0.12, 0.35, 'triangle', 0.12));
  }
}
