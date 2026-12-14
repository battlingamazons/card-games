// Game rules for Clipper Rush. No DOM here, so it can be simulated headlessly.

export const W = 180;
export const H = 320;

export type Service = 'cut' | 'shave' | 'wash';
export type Phase = 'title' | 'card' | 'play' | 'result' | 'shop';
export type GameEvent =
  | 'seat' | 'door' | 'snip' | 'shave' | 'wash' | 'towel' | 'sweep' | 'pay' | 'combo'
  | 'angry' | 'no' | 'win' | 'lose' | 'buy' | 'tap';
export type UpgradeId = 'chair' | 'clippers' | 'shoes' | 'jukebox' | 'towels';

export interface Upgrade { id: UpgradeId; name: string; desc: string; cost: number }
export const UPGRADES: Upgrade[] = [
  { id: 'shoes', name: 'QUICK SHOES', desc: 'WALK FASTER', cost: 80 },
  { id: 'towels', name: 'TOWEL BELT', desc: 'CARRY 2 TOWELS', cost: 90 },
  { id: 'clippers', name: 'TURBO CLIPPERS', desc: 'WORK FASTER', cost: 120 },
  { id: 'jukebox', name: 'JUKEBOX', desc: 'MORE PATIENCE', cost: 140 },
  { id: 'chair', name: 'THIRD CHAIR', desc: 'ONE MORE SEAT', cost: 180 },
];

export interface Pt { x: number; y: number }
export const CHAIRS: Pt[] = [{ x: 34, y: 128 }, { x: 90, y: 128 }, { x: 146, y: 128 }];
export const SINK: Pt = { x: 34, y: 196 };
export const TOWELS: Pt = { x: 146, y: 196 };
export const BENCH: Pt[] = [{ x: 27, y: 270 }, { x: 69, y: 270 }, { x: 111, y: 270 }, { x: 153, y: 270 }];
export const DOOR: Pt = { x: 200, y: 232 };

export const PRICE: Record<Service, number> = { cut: 12, shave: 10, wash: 8 };
const WORK: Record<Service, number> = { cut: 2.2, shave: 2.0, wash: 1.8 };
const SWEEP_TIME = 1.0;
export const DAY_LENGTH = 75;
export const HEARTS = 3;
const MAX_QUEUE = 6;

export interface Look { skin: number; hair: number; shirt: number; style: number; beard: boolean; glasses: boolean }

export interface Customer {
  id: number;
  services: Service[];
  done: number;
  patience: number; // 0..1
  look: Look;
  x: number;
  y: number;
  tx: number;
  ty: number;
  at: 'bench' | 'chair' | 'sink' | 'gone';
  slot: number;
  angry: boolean;
}

export interface Station { kind: 'chair' | 'sink' | 'towels'; i: number }
export interface Float { x: number; y: number; text: string; color: 'money' | 'bad' | 'info'; t: number }
export interface Work { kind: Service | 'sweep' | 'towel'; t: number; dur: number; at: Station }

export interface Save { day: number; bank: number; ups: UpgradeId[] }

export class BarberGame {
  phase: Phase = 'title';
  day = 1;
  bank = 0;
  ups = new Set<UpgradeId>();
  t = 0;
  phaseT = 0;
  clock = 0;
  earned = 0;
  hearts = HEARTS;
  won = false;
  served = 0;
  customers: Customer[] = [];
  mess: boolean[] = [false, false, false];
  barber = { x: 90, y: 172, left: false, walking: false };
  queue: Station[] = [];
  work: Work | null = null;
  towels = 0;
  floats: Float[] = [];
  private streakKind = '';
  private streak = 0;
  private spawnT = 0;
  private nextId = 1;
  private rand: () => number;
  onEvent: (e: GameEvent) => void = () => {};
  onSave: (s: Save) => void = () => {};

  constructor(save?: Partial<Save> | null, rand: () => number = Math.random) {
    this.rand = rand;
    if (save) {
      this.day = Math.max(1, Math.floor(Number(save.day) || 1));
      this.bank = Math.max(0, Math.floor(Number(save.bank) || 0));
      for (const u of save.ups ?? []) this.ups.add(u);
    }
  }

  get chairCount() { return this.ups.has('chair') ? 3 : 2; }
  get goal() { return Math.min(320, 110 + (this.day - 1) * 35); }
  get towelMax() { return this.ups.has('towels') ? 2 : 1; }
  get closed() { return this.clock >= DAY_LENGTH; }
  /** Services on the menu today. */
  get menu(): Service[] { return this.day === 1 ? ['cut'] : this.day === 2 ? ['cut', 'shave'] : ['cut', 'shave', 'wash']; }

  private save() { this.onSave({ day: this.day, bank: this.bank, ups: [...this.ups] }); }

  private setPhase(p: Phase) { this.phase = p; this.phaseT = 0; }

  /** Advance from a full-screen card. */
  next() {
    if (this.phaseT < 0.5) return;
    this.onEvent('tap');
    if (this.phase === 'title') this.setPhase('card');
    else if (this.phase === 'card') this.startDay();
    else if (this.phase === 'result') this.setPhase(this.won ? 'shop' : 'card');
    else if (this.phase === 'shop') this.setPhase('card');
  }

  buy(id: UpgradeId) {
    const u = UPGRADES.find((v) => v.id === id)!;
    if (this.phase !== 'shop' || this.ups.has(id)) return;
    if (this.bank < u.cost) { this.onEvent('no'); return; }
    this.bank -= u.cost;
    this.ups.add(id);
    this.save();
    this.onEvent('buy');
  }

  reset() {
    this.day = 1;
    this.bank = 0;
    this.ups.clear();
    this.save();
    this.setPhase('card');
  }

  startDay() {
    this.clock = 0;
    this.earned = 0;
    this.served = 0;
    this.hearts = HEARTS;
    this.customers = [];
    this.mess = [false, false, false];
    this.barber = { x: 90, y: 172, left: false, walking: false };
    this.queue = [];
    this.work = null;
    this.towels = 0;
    this.floats = [];
    this.streak = 0;
    this.streakKind = '';
    this.spawnT = 0.8;
    this.setPhase('play');
  }

  private float(x: number, y: number, text: string, color: Float['color']) {
    this.floats.push({ x, y, text, color, t: 0 });
  }

  private pick(n: number) { return Math.floor(this.rand() * n); }

  private spawn() {
    const used = new Set(this.customers.filter((c) => c.at === 'bench').map((c) => c.slot));
    const slot = BENCH.findIndex((_, i) => !used.has(i));
    if (slot < 0) return false;
    const menu = this.menu;
    const maxN = this.day < 3 ? 1 : this.day < 5 ? 2 : 3;
    const n = 1 + this.pick(maxN);
    const services: Service[] = [];
    // Introduce the newest service often on the day it arrives.
    if ((this.day === 2 || this.day === 3) && this.rand() < 0.5) services.push(menu[menu.length - 1]);
    while (services.length < n) {
      const s = menu[this.pick(menu.length)];
      if (!services.includes(s)) services.push(s);
    }
    // A wash always comes first and a shave last.
    const order: Service[] = ['wash', 'cut', 'shave'];
    services.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    this.customers.push({
      id: this.nextId++,
      services,
      done: 0,
      patience: 1,
      look: {
        skin: this.pick(4), hair: this.pick(6), shirt: this.pick(7), style: this.pick(3),
        beard: services.includes('shave'), glasses: this.rand() < 0.2,
      },
      x: DOOR.x, y: BENCH[slot].y, tx: BENCH[slot].x, ty: BENCH[slot].y,
      at: 'bench', slot, angry: false,
    });
    this.onEvent('door');
    return true;
  }

  freeChair() {
    for (let i = 0; i < this.chairCount; i++) {
      if (!this.mess[i] && !this.customers.some((c) => c.at === 'chair' && c.slot === i)) return i;
    }
    return -1;
  }

  private place(c: Customer, at: 'chair' | 'sink', slot: number) {
    const p = at === 'sink' ? SINK : CHAIRS[slot];
    c.at = at;
    c.slot = slot;
    c.tx = p.x;
    c.ty = p.y;
    this.onEvent('seat');
  }

  /** Move a customer to wherever their next service happens. False if there is no room. */
  private route(c: Customer) {
    if (c.services[c.done] === 'wash') {
      if (this.customers.some((o) => o.at === 'sink')) return false;
      this.place(c, 'sink', 0);
    } else {
      const i = this.freeChair();
      if (i < 0) return false;
      this.place(c, 'chair', i);
    }
    return true;
  }

  tapBench(slot: number) {
    if (this.phase !== 'play') return;
    const c = this.customers.find((o) => o.at === 'bench' && o.slot === slot);
    if (!c) return;
    if (!this.route(c)) {
      const wash = c.services[c.done] === 'wash';
      this.float(BENCH[slot].x, BENCH[slot].y - 36, wash ? 'SINK BUSY' : this.mess.slice(0, this.chairCount).some(Boolean) ? 'SWEEP FIRST' : 'NO CHAIR', 'bad');
      this.onEvent('no');
    }
  }

  tapStation(kind: Station['kind'], i = 0) {
    if (this.phase !== 'play') return;
    if (kind === 'chair' && i >= this.chairCount) return;
    const same = (s: Station) => s.kind === kind && s.i === i;
    const last = this.queue[this.queue.length - 1];
    // Ignore double taps.
    if (last && same(last)) return;
    if (this.queue.length >= MAX_QUEUE) return;
    this.queue.push({ kind, i });
    this.onEvent('tap');
  }

  private standPoint(s: Station): Pt {
    if (s.kind === 'chair') return { x: CHAIRS[s.i].x + 17, y: CHAIRS[s.i].y + 14 };
    if (s.kind === 'sink') return { x: SINK.x + 22, y: SINK.y + 10 };
    return { x: TOWELS.x - 22, y: TOWELS.y + 10 };
  }

  private fail(x: number, y: number, text: string) {
    this.float(x, y, text, 'bad');
    this.onEvent('no');
  }

  /** The barber has arrived: start whatever this station needs. */
  private arrive(s: Station) {
    if (s.kind === 'towels') {
      if (this.towels < this.towelMax) this.work = { kind: 'towel', t: 0, dur: 0.35, at: s };
      return;
    }
    const c = this.customers.find((o) => o.at === s.kind && (s.kind === 'sink' || o.slot === s.i));
    const p = s.kind === 'sink' ? SINK : CHAIRS[s.i];
    if (!c) {
      if (s.kind === 'chair' && this.mess[s.i]) this.work = { kind: 'sweep', t: 0, dur: SWEEP_TIME, at: s };
      return;
    }
    if (c.done >= c.services.length) {
      this.pay(c);
      return;
    }
    const need = c.services[c.done];
    // Customer is in the wrong spot for their next service: move them over.
    if ((need === 'wash') !== (s.kind === 'sink')) {
      const wasChair = c.at === 'chair' ? c.slot : -1;
      if (!this.route(c)) this.fail(p.x, p.y - 44, need === 'wash' ? 'SINK BUSY' : 'NO CHAIR');
      else if (wasChair >= 0 && c.done > 0 && c.services.slice(0, c.done).includes('cut')) this.mess[wasChair] = true;
      return;
    }
    if (need === 'shave' && this.towels < 1) {
      this.fail(p.x, p.y - 44, 'GET A TOWEL!');
      return;
    }
    if (need === 'shave') this.towels--;
    const speed = this.ups.has('clippers') ? 0.7 : 1;
    this.work = { kind: need, t: 0, dur: WORK[need] * speed, at: s };
    this.onEvent(need === 'cut' ? 'snip' : need);
  }

  private finishWork(w: Work) {
    if (w.kind === 'towel') {
      this.towels = Math.min(this.towelMax, this.towels + 1);
      this.onEvent('towel');
      return;
    }
    if (w.kind === 'sweep') {
      this.mess[w.at.i] = false;
      this.onEvent('sweep');
      return;
    }
    const c = this.customers.find((o) => o.at === w.at.kind && (w.at.kind === 'sink' || o.slot === w.at.i));
    if (!c) return;
    c.done++;
    if (w.kind === 'shave') c.look.beard = false;
    c.patience = Math.min(1, c.patience + 0.2);
    this.streak = this.streakKind === w.kind ? this.streak + 1 : 0;
    this.streakKind = w.kind;
    if (this.streak > 0) {
      const bonus = Math.min(3, this.streak) * 2;
      this.earned += bonus;
      this.float(c.tx, c.ty - 48, `COMBO +$${bonus}`, 'info');
      this.onEvent('combo');
    }
  }

  private leave(c: Customer, angry: boolean) {
    if (c.at === 'chair' && c.services.slice(0, c.done).includes('cut')) this.mess[c.slot] = true;
    c.at = 'gone';
    c.angry = angry;
    c.tx = DOOR.x;
    c.ty = DOOR.y;
  }

  private pay(c: Customer) {
    const amount = c.services.reduce((n, s) => n + PRICE[s], 0) + Math.round(8 * c.patience);
    this.earned += amount;
    this.served++;
    this.float(c.tx, c.ty - 36, `+$${amount}`, 'money');
    this.onEvent('pay');
    this.leave(c, false);
  }

  private endDay() {
    this.won = this.hearts > 0 && this.earned >= this.goal;
    if (this.won) {
      this.bank += this.earned;
      this.day++;
      this.save();
    }
    this.setPhase('result');
    this.onEvent(this.won ? 'win' : 'lose');
  }

  update(dt: number) {
    dt = Math.min(0.05, Math.max(0, dt));
    this.t += dt;
    this.phaseT += dt;
    if (this.phase !== 'play') return;
    this.clock += dt;

    this.spawnT -= dt;
    if (!this.closed && this.spawnT <= 0) {
      const gap = Math.max(4, 8.5 - this.day * 0.6);
      this.spawnT = this.spawn() ? gap * (0.8 + this.rand() * 0.4) : 1;
    }

    const patienceTime = Math.max(22, 40 - this.day * 2) * (this.ups.has('jukebox') ? 1.3 : 1);
    for (const c of this.customers) {
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const d = Math.hypot(dx, dy);
      const step = 150 * dt;
      if (d <= step) { c.x = c.tx; c.y = c.ty; } else { c.x += (dx / d) * step; c.y += (dy / d) * step; }
      if (c.at === 'gone') continue;
      const w = this.work;
      const busy = w && w.at.kind === c.at && (c.at === 'sink' || w.at.i === c.slot);
      if (busy) continue;
      c.patience -= (dt / patienceTime) * (c.at === 'bench' ? 1 : 0.6);
      if (c.patience <= 0) {
        c.patience = 0;
        this.hearts--;
        this.float(Math.min(150, c.x), c.y - 36, 'HMPH!', 'bad');
        this.onEvent('angry');
        this.leave(c, true);
      }
    }
    this.customers = this.customers.filter((c) => c.at !== 'gone' || c.x !== c.tx || c.y !== c.ty);

    const b = this.barber;
    b.walking = false;
    if (this.work) {
      this.work.t += dt;
      if (this.work.t >= this.work.dur) {
        const w = this.work;
        this.work = null;
        this.finishWork(w);
      }
    } else if (this.queue.length) {
      const p = this.standPoint(this.queue[0]);
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      const step = (this.ups.has('shoes') ? 170 : 120) * dt;
      if (Math.abs(dx) > 1) b.left = dx < 0;
      if (d <= step) {
        b.x = p.x;
        b.y = p.y;
        const s = this.queue.shift()!;
        if (s.kind !== 'towels') b.left = true;
        else b.left = false;
        this.arrive(s);
      } else {
        b.x += (dx / d) * step;
        b.y += (dy / d) * step;
        b.walking = true;
      }
    }

    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < 1.2);

    if (this.hearts <= 0 || (this.closed && this.customers.length === 0)) this.endDay();
  }
}
