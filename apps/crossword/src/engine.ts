import { COLS, ROWS, entryCells, generate, mulberry32, type Entry } from './gen.ts';

export const RACK = 5;
export const PTS_LETTER = 10;
export const PTS_WORD = 25;
export const PTS_PUZZLE = 100;
const SAVE_KEY = 'tile-crossword-save-v1';

export type Fill = 'given' | 'player' | 'computer';

export interface CheckResult {
  right: string[]; // cell keys that were correct
  wrong: string[]; // cell keys that were not
  points: number;
  words: number; // words completed by this check
  done: boolean; // puzzle finished
}

export const key = (r: number, c: number) => `${r},${c}`;
export const unkey = (k: string): [number, number] => {
  const [r, c] = k.split(',').map(Number);
  return [r, c];
};

interface Saved {
  seed: number;
  entries: Entry[];
  puzzleNo: number;
  score: number;
  fill: Record<string, Fill>;
  rack: (string | null)[];
}

export class Game {
  seed = 0;
  puzzleNo = 1;
  score = 0;
  entries: Entry[] = [];
  /** solution letter by cell */
  sol = new Map<string, string>();
  /** clue tile -> entries it holds */
  clueAt = new Map<string, Entry[]>();
  /** letter cell -> entries running through it */
  wordsAt = new Map<string, Entry[]>();
  fill = new Map<string, Fill>();
  /** tiles sitting on the board, not checked yet: cell -> rack slot */
  pending = new Map<string, number>();
  rack: (string | null)[] = Array(RACK).fill(null);
  complete = false;
  message = '';

  constructor() {
    if (!this.load()) this.newPuzzle(Math.floor(Math.random() * 1e9));
  }

  // ---------- setup ----------

  newPuzzle(seed: number, keepScore = true) {
    this.seed = seed;
    if (!keepScore) {
      this.score = 0;
      this.puzzleNo = 1;
    }
    this.entries = generate(seed);
    this.index();
    this.fill.clear();
    this.pending.clear();
    this.complete = false;
    this.giveLetters();
    this.rack = Array(RACK).fill(null);
    this.refillRack();
    this.message = 'Tap a letter, then tap a square.';
    this.save();
  }

  nextPuzzle() {
    this.puzzleNo++;
    this.newPuzzle(Math.floor(Math.random() * 1e9));
  }

  private index() {
    this.sol.clear();
    this.clueAt.clear();
    this.wordsAt.clear();
    for (const e of this.entries) {
      const ck = key(e.cr, e.cc);
      this.clueAt.set(ck, [...(this.clueAt.get(ck) ?? []), e]);
      entryCells(e).forEach(([r, c], i) => {
        const k = key(r, c);
        this.sol.set(k, e.word[i]);
        this.wordsAt.set(k, [...(this.wordsAt.get(k) ?? []), e]);
      });
    }
  }

  /** Start the board with about a quarter of the letters showing, never finishing a whole word. */
  private giveLetters() {
    const rand = mulberry32(this.seed ^ 0x9e3779b9);
    const cells = [...this.sol.keys()].sort(() => rand() - 0.5);
    // crossings first: they help with two words at once
    cells.sort((a, b) => (this.wordsAt.get(b)!.length - this.wordsAt.get(a)!.length) * 0.5 + (rand() - 0.5));
    const want = Math.round(this.sol.size * 0.25);
    let n = 0;
    for (const k of cells) {
      if (n >= want) break;
      this.fill.set(k, 'given');
      const full = this.wordsAt.get(k)!.some((e) => this.entryDone(e));
      if (full) this.fill.delete(k);
      else n++;
    }
  }

  // ---------- queries ----------

  entryDone(e: Entry) {
    return entryCells(e).every(([r, c]) => this.fill.has(key(r, c)));
  }

  isFilled(k: string) {
    return this.fill.has(k);
  }

  /** letters still needed on the board, minus the ones already in the rack or on the board waiting */
  private spare(): Map<string, number> {
    const need = new Map<string, number>();
    for (const [k, ch] of this.sol) if (!this.fill.has(k)) need.set(ch, (need.get(ch) ?? 0) + 1);
    for (const ch of this.rack) if (ch) need.set(ch, (need.get(ch) ?? 0) - 1);
    // (a tile placed on the board still owns its rack slot, so it is counted above)
    return need;
  }

  private draw(): string | null {
    const spare = this.spare();
    const bag: string[] = [];
    for (const [ch, n] of spare) for (let i = 0; i < n; i++) bag.push(ch);
    if (!bag.length) return null;
    return bag[Math.floor(Math.random() * bag.length)];
  }

  refillRack() {
    for (let i = 0; i < RACK; i++) if (!this.rack[i]) this.rack[i] = this.draw();
  }

  /** After the computer fills squares, swap out any tile whose letter is no longer needed. */
  private repairRack() {
    for (let i = 0; i < RACK; i++) {
      const ch = this.rack[i];
      if (!ch) continue;
      const need = [...this.sol].filter(([k, c]) => c === ch && !this.fill.has(k)).length;
      const have = this.rack.filter((x, j) => x === ch && j <= i).length;
      if (have > need) {
        this.rack[i] = null;
        this.rack[i] = this.draw();
      }
    }
    this.refillRack();
  }

  // ---------- moves ----------

  place(slot: number, k: string): boolean {
    if (!this.rack[slot] || this.fill.has(k) || this.pending.has(k) || !this.sol.has(k)) return false;
    for (const [pk, s] of this.pending) if (s === slot) this.pending.delete(pk);
    this.pending.set(k, slot);
    this.save();
    return true;
  }

  pickUp(k: string) {
    this.pending.delete(k);
    this.save();
  }

  slotPlaced(slot: number) {
    for (const s of this.pending.values()) if (s === slot) return true;
    return false;
  }

  shuffleRack() {
    if (this.pending.size) return;
    this.rack.sort(() => Math.random() - 0.5);
    this.save();
  }

  /** Check the letters on the board. Right ones stay and score; wrong ones go back to the rack. */
  check(): CheckResult {
    const right: string[] = [];
    const wrong: string[] = [];
    const touched = new Set<number>();
    for (const [k, slot] of this.pending) {
      if (this.rack[slot] === this.sol.get(k)) right.push(k);
      else wrong.push(k);
    }
    for (const k of right) {
      const slot = this.pending.get(k)!;
      this.fill.set(k, 'player');
      this.rack[slot] = null;
      for (const e of this.wordsAt.get(k)!) touched.add(e.id);
    }
    this.pending.clear();
    let words = 0;
    for (const id of touched) if (this.entryDone(this.entries[id])) words++;
    let points = right.length * PTS_LETTER + words * PTS_WORD;
    this.complete = [...this.sol.keys()].every((k) => this.fill.has(k));
    if (this.complete) points += PTS_PUZZLE;
    this.score += points;
    this.refillRack();
    this.save();
    return { right, wrong, points, words, done: this.complete };
  }

  /** The computer helps: it fills a couple of squares, always leaving the player some to do. */
  computerMove(): string[] {
    const open = [...this.sol.keys()].filter((k) => !this.fill.has(k));
    const n = Math.min(2, open.length - 4);
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const pool = open.filter((k) => !this.fill.has(k));
      const k = pool[Math.floor(Math.random() * pool.length)];
      this.fill.set(k, 'computer');
      out.push(k);
    }
    if (out.length) this.repairRack();
    this.save();
    return out;
  }

  // ---------- saving ----------

  save() {
    try {
      const s: Saved = { seed: this.seed, entries: this.entries, puzzleNo: this.puzzleNo, score: this.score, fill: Object.fromEntries(this.fill), rack: this.rack };
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }

  private load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw) as Saved;
      this.seed = s.seed;
      this.puzzleNo = s.puzzleNo;
      this.score = s.score;
      this.entries = s.entries;
      this.index();
      this.fill = new Map(Object.entries(s.fill));
      this.rack = s.rack;
      this.complete = [...this.sol.keys()].every((k) => this.fill.has(k));
      this.message = 'Welcome back!';
      return this.entries.length > 0;
    } catch {
      return false;
    }
  }

  get grid() {
    return { cols: COLS, rows: ROWS };
  }
}
