// Small, gentle sounds made with WebAudio (nothing to download). Off switch saved on the device.
const MUTE_KEY = 'tile-crossword-muted';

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
    this.tone(520, 0, 0.08, 'triangle', 0.1);
  }
  put() {
    this.tone(440, 0, 0.1, 'triangle', 0.12);
  }
  right() {
    this.tone(660, 0, 0.18);
    this.tone(880, 0.1, 0.3);
  }
  wrong() {
    this.tone(220, 0, 0.25, 'triangle', 0.14);
    this.tone(185, 0.12, 0.3, 'triangle', 0.14);
  }
  computer() {
    this.tone(1040, 0, 0.1, 'square', 0.05);
    this.tone(1320, 0.1, 0.14, 'square', 0.05);
  }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.14, 0.4));
  }
}
