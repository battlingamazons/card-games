// Small, gentle sounds made with WebAudio (nothing to download). Off switch saved on the device.
const MUTE_KEY = 'santa-muted';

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
  /** a little falling whistle as the present drops */
  drop() {
    this.tone(900, 0, 0.5, 'sine', 0.06, 300);
  }
  /** sleigh bells and a chime: a present went down the chimney */
  score() {
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => this.tone(f, i * 0.07, 0.45, 'triangle', 0.13));
    this.tone(262, 0, 0.3, 'sine', 0.12);
  }
  /** a soft thud: it missed the chimney */
  thud() {
    this.tone(150, 0, 0.18, 'sine', 0.2, 60);
  }
  /** a sour little buzz: that house was on the naughty list */
  bad() {
    this.tone(220, 0, 0.3, 'sawtooth', 0.07, 110);
  }
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, i * 0.13, 0.4));
  }
  lose() {
    [392, 349, 330].forEach((f, i) => this.tone(f, i * 0.2, 0.4, 'triangle', 0.1));
  }
}
