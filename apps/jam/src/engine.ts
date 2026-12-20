// Gridlock: every car can only drive the way it faces. Tap a car to send it off the board.
// A car leaves only if the road ahead of it is clear.

export type Dir = 'U' | 'D' | 'L' | 'R';

export interface Car {
  id: number;
  r: number; // top-left cell
  c: number;
  len: number; // 2 = car, 3 = truck
  dir: Dir;
  color: number;
}

export const vertical = (d: Dir) => d === 'U' || d === 'D';
export const DR: Record<Dir, number> = { U: -1, D: 1, L: 0, R: 0 };
export const DC: Record<Dir, number> = { U: 0, D: 0, L: -1, R: 1 };
const DIRS: Dir[] = ['U', 'D', 'L', 'R'];
export const COLORS = 8;

export function cellsOf(car: Car): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < car.len; i++) out.push(vertical(car.dir) ? [car.r + i, car.c] : [car.r, car.c + i]);
  return out;
}

/** Size of the board for a level. Small and gentle first, then it grows. */
export function sizeFor(level: number): { rows: number; cols: number; cars: number } {
  const table: [number, number, number][] = [
    [5, 5, 4], [5, 6, 5], [5, 6, 6], [6, 6, 7], [6, 7, 8], [6, 7, 9], [6, 8, 10], [7, 8, 12], [7, 8, 13], [7, 9, 15],
  ];
  const t = table[Math.min(level - 1, table.length - 1)];
  const extra = Math.max(0, level - table.length);
  return { cols: t[0] + (level > 6 ? 0 : 0), rows: t[1], cars: Math.min(t[2] + Math.floor(extra / 2), Math.floor(t[0] * t[1] * 0.36)) };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Board {
  rows: number;
  cols: number;
  cars: Car[] = [];

  constructor(rows: number, cols: number, cars: Car[] = []) {
    this.rows = rows;
    this.cols = cols;
    this.cars = cars;
  }

  occupied(skip?: Car): Set<string> {
    const s = new Set<string>();
    for (const car of this.cars) if (car !== skip) for (const [r, c] of cellsOf(car)) s.add(`${r},${c}`);
    return s;
  }

  /** The cells a car must cross to leave the board. */
  pathOf(car: Car): [number, number][] {
    const out: [number, number][] = [];
    const cells = cellsOf(car);
    const head = cells[car.dir === 'D' || car.dir === 'R' ? cells.length - 1 : 0];
    let [r, c] = head;
    for (;;) {
      r += DR[car.dir];
      c += DC[car.dir];
      if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) break;
      out.push([r, c]);
    }
    return out;
  }

  /** The car in the way, or null if the road is clear. */
  blocker(car: Car): Car | null {
    const path = new Set(this.pathOf(car).map(([r, c]) => `${r},${c}`));
    for (const o of this.cars) {
      if (o === car) continue;
      if (cellsOf(o).some(([r, c]) => path.has(`${r},${c}`))) return o;
    }
    return null;
  }

  canLeave(car: Car) {
    return this.blocker(car) === null;
  }

  remove(car: Car) {
    this.cars = this.cars.filter((c) => c !== car);
  }

  /** How many steps until the car is off the board (used for the drive-away animation). */
  exitDistance(car: Car): number {
    return this.pathOf(car).length + car.len;
  }
}

/**
 * Build a level that can always be solved. Cars are placed one at a time and each new car must
 * have a clear road out past everything placed *before* it; so removing them in reverse order
 * always works. New cars like to park in the way of cars already there, which makes the jam.
 */
export function generate(level: number): Board {
  const { rows, cols, cars: want } = sizeFor(level);
  const rand = mulberry32(level * 7919 + 13);
  let best: Board | null = null;
  let bestScore = -1;
  for (let attempt = 0; attempt < 40; attempt++) {
    const b = new Board(rows, cols);
    let id = 0;
    while (b.cars.length < want) {
      // try a handful of spots and take the one that blocks the most cars already placed
      let pick: Car | null = null;
      let pickScore = -1;
      const taken = b.occupied();
      for (let tries = 0; tries < 50; tries++) {
        const dir = DIRS[Math.floor(rand() * 4)];
        const len = rand() < 0.28 && level >= 2 ? 3 : 2;
        const v = vertical(dir);
        const r = Math.floor(rand() * (v ? rows - len + 1 : rows));
        const c = Math.floor(rand() * (v ? cols : cols - len + 1));
        const car: Car = { id, r, c, len, dir, color: Math.floor(rand() * COLORS) };
        if (cellsOf(car).some(([rr, cc]) => taken.has(`${rr},${cc}`))) continue;
        // the road ahead must be clear of the cars already placed (so it can always be freed later)
        if (b.pathOf(car).some(([rr, cc]) => taken.has(`${rr},${cc}`))) continue;
        const mine = new Set(cellsOf(car).map(([rr, cc]) => `${rr},${cc}`));
        const blocks = b.cars.filter((o) => b.pathOf(o).some(([rr, cc]) => mine.has(`${rr},${cc}`))).length;
        const score = blocks + rand() * 0.5;
        if (score > pickScore) {
          pick = car;
          pickScore = score;
        }
      }
      if (!pick) break;
      b.cars.push(pick);
      id++;
    }
    // a good jam has few cars free at the start and a long chain of "this one waits for that one"
    const s = jamScore(b);
    const full = b.cars.length >= want * 0.9;
    const rank = s + (full ? 1000 : 0) + b.cars.length * 0.01;
    if (rank > bestScore) {
      best = b;
      bestScore = rank;
    }
  }
  return best!;
}

/** Higher = more tangled: fewer cars free at the start, longer chains of waiting. */
export function jamScore(b: Board): number {
  const memo = new Map<number, number>();
  const depth = (car: Car): number => {
    if (memo.has(car.id)) return memo.get(car.id)!;
    const path = new Set(b.pathOf(car).map(([r, c]) => `${r},${c}`));
    let d = 0;
    for (const o of b.cars) if (o !== car && cellsOf(o).some(([r, c]) => path.has(`${r},${c}`))) d = Math.max(d, 1 + depth(o));
    memo.set(car.id, d);
    return d;
  };
  const free = b.cars.filter((c) => b.canLeave(c)).length;
  const deepest = Math.max(0, ...b.cars.map(depth));
  return (b.cars.length - free) * 2 + deepest * 3;
}

/** Count how many cars can leave right now (0 means a bad board). */
export function movable(b: Board) {
  return b.cars.filter((c) => b.canLeave(c));
}

/** Suggest a car to tap: one that is free now, preferring the one that frees the most others. */
export function hint(b: Board): Car | null {
  const free = movable(b);
  if (!free.length) return null;
  let best = free[0];
  let bestScore = -1;
  for (const car of free) {
    const trial = new Board(b.rows, b.cols, b.cars.filter((c) => c !== car));
    const score = b.cars.filter((c) => !b.canLeave(c) && trial.canLeave(c)).length;
    if (score > bestScore) {
      best = car;
      bestScore = score;
    }
  }
  return best;
}
