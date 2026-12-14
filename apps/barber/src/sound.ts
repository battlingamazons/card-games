import type { GameEvent } from './game/engine';

const MUTE_KEY = 'barber-muted';
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Original swing-style loop, 32 steps. MIDI notes, null is a rest.
const n = null;
const LEAD: (number | null)[] = [
  72, n, 76, 79, n, 76, 81, n, 79, n, 76, n, 72, 74, 76, n,
  74, n, 77, 81, n, 77, 83, n, 79, 77, 74, n, 71, n, 67, n,
];
const BASS: (number | null)[] = [
  48, n, 55, n, 52, n, 55, n, 45, n, 52, n, 48, n, 52, n,
  50, n, 57, n, 53, n, 57, n, 43, n, 50, n, 47, n, 50, n,
];

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private playing = false;
  private step = 0;
  private nextT = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      /* ignore */
    }
    window.setInterval(() => this.pump(), 60);
  }

  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  music(on: boolean) {
    if (on === this.playing) return;
    this.playing = on;
    this.step = 0;
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.05;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, delay = 0) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(c.currentTime + delay);
  }

  play(e: GameEvent) {
    if (this.muted || !this.ctx) return;
    switch (e) {
      case 'tap': return this.tone('square', 900, 900, 0.03, 0.03);
      case 'seat': return this.tone('square', 300, 450, 0.07, 0.05);
      case 'door': this.tone('sine', 1319, 1319, 0.25, 0.06); return this.tone('sine', 1047, 1047, 0.35, 0.06, 0.14);
      case 'snip': for (let i = 0; i < 6; i++) this.noise(0.04, 0.35, 5200, i * 0.2); return;
      case 'shave': for (let i = 0; i < 4; i++) this.noise(0.22, 0.18, 2400, i * 0.38); return;
      case 'wash': for (let i = 0; i < 10; i++) this.tone('sine', 500 + Math.random() * 700, 1500, 0.07, 0.04, i * 0.14); return;
      case 'towel': return this.noise(0.18, 0.3, 700);
      case 'sweep': this.noise(0.2, 0.25, 1500); return this.noise(0.2, 0.25, 1100, 0.2);
      case 'pay': this.tone('square', 1568, 1568, 0.06, 0.05); return this.tone('square', 2093, 2093, 0.18, 0.05, 0.07);
      case 'combo': [784, 988, 1175].forEach((f, i) => this.tone('square', f, f, 0.07, 0.04, i * 0.06)); return;
      case 'angry': return this.tone('sawtooth', 220, 90, 0.3, 0.09);
      case 'no': return this.tone('square', 180, 150, 0.12, 0.06);
      case 'buy': [523, 784, 1047, 1568].forEach((f, i) => this.tone('square', f, f, 0.1, 0.05, i * 0.07)); return;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone('square', f, f, 0.14, 0.06, i * 0.1)); return;
      case 'lose': [392, 370, 349, 262].forEach((f, i) => this.tone('sawtooth', f, f * 0.95, 0.28, 0.07, i * 0.24)); return;
    }
  }

  private pump() {
    const c = this.ctx;
    if (!c) return;
    if (!this.playing || this.muted || c.state !== 'running') {
      this.nextT = Math.max(this.nextT, c.currentTime);
      return;
    }
    const beat = 60 / 132;
    while (this.nextT < c.currentTime + 0.25) {
      const i = this.step % LEAD.length;
      const swing = beat * (i % 2 ? 0.38 : 0.62);
      const l = LEAD[i];
      const b = BASS[i];
      const d = this.nextT - c.currentTime;
      if (l !== null) this.tone('square', mtof(l), mtof(l), swing * 0.9, 0.018, d);
      if (b !== null) this.tone('triangle', mtof(b), mtof(b), beat * 0.8, 0.07, d);
      if (i % 4 === 2) this.noise(0.04, 0.08, 7000, d);
      this.nextT += swing;
      this.step++;
    }
  }
}
