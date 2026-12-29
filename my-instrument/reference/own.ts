// Values that one note has of its own. Studio puts them here before each `noteOn`. A
// device marks the controls that can differ per note with `perNote` in its description.
import { controls } from "./device";

const CONTROLS = 64;

/** The controls as the newest note hears them, with its own values. */
export const note = new StaticArray<f64>(CONTROLS);
/** 1 for each control for which that note has a value of its own, else 0. */
export const own = new StaticArray<f64>(CONTROLS);

export function noteAt(): usize {
  return changetype<usize>(note);
}
export function ownAt(): usize {
  return changetype<usize>(own);
}

/**
 * The controls as one note hears them for as long as it sounds. What it has of its own
 * stays as it is, and everything else follows the knobs.
 */
export class NoteControls {
  /** Whether it has any value of its own. */
  @inline get any(): bool {
    return this.mine != 0;
  }
  private value: StaticArray<f64> = new StaticArray<f64>(CONTROLS);
  /** A bit for each control that it has. */
  private mine: u64 = 0;

  /** Take over what the newest note has. Call this in `noteOn`. */
  take(): void {
    // A thousand notes can come at once, so this looks at sixteen of them together.
    const from = changetype<usize>(own);
    let some = v128.splat<u64>(0);
    for (let at = from; at < from + (CONTROLS << 3); at += 128) {
      some = v128.or(some, v128.or(v128.load(at), v128.load(at, 16)));
      some = v128.or(some, v128.or(v128.load(at, 32), v128.load(at, 48)));
      some = v128.or(some, v128.or(v128.load(at, 64), v128.load(at, 80)));
      some = v128.or(some, v128.or(v128.load(at, 96), v128.load(at, 112)));
    }
    this.mine = 0;
    if (!v128.any_true(some)) return;
    for (let i = 0; i < CONTROLS; i += 8) {
      const at = from + ((<usize>i) << 3);
      const four = i16x8.narrow_i32x4_s(
        i32x4.shuffle(v128.load(at), v128.load(at, 16), 1, 3, 5, 7),
        i32x4.shuffle(v128.load(at, 32), v128.load(at, 48), 1, 3, 5, 7),
      );
      const bits = i16x8.bitmask(i16x8.ne(four, i16x8.splat(0)));
      this.mine |= (<u64>bits) << i;
    }
    this.keep(note);
  }

  /** The same as another note. */
  copy(other: NoteControls): void {
    this.mine = other.mine;
    if (other.any) this.keep(other.value);
  }

  /** Studio counts every byte that `memory.copy` moves, and this takes a third of the
   * work. */
  private keep(value: StaticArray<f64>): void {
    let to = changetype<usize>(this.value),
      from = changetype<usize>(value);
    for (const end = from + (CONTROLS << 3); from < end; from += 128) {
      v128.store(to, v128.load(from));
      v128.store(to, v128.load(from, 16), 16);
      v128.store(to, v128.load(from, 32), 32);
      v128.store(to, v128.load(from, 48), 48);
      v128.store(to, v128.load(from, 64), 64);
      v128.store(to, v128.load(from, 80), 80);
      v128.store(to, v128.load(from, 96), 96);
      v128.store(to, v128.load(from, 112), 112);
      to += 128;
    }
  }

  /** Whether the note has a value of its own for this control. */
  @inline has(control: i32): bool {
    return ((this.mine >> control) & 1) != 0;
  }

  /** The value of this control for the note, now. */
  @inline at(control: i32): f64 {
    return this.has(control)
      ? unchecked(this.value[control])
      : unchecked(controls[control]);
  }

  /** The same as a share of 100, in the precision of the sound. */
  share(control: i32): f32 {
    return <f32>this.at(control) / 100;
  }
}

/** Close the gap of `count` places in a list, of which `left` places stay. */
export function close(
  list: StaticArray<f64>,
  at: i32,
  count: i32,
  left: i32,
): void {
  const gap = changetype<usize>(list) + ((<usize>at) << 3);
  const bytes = (<usize>(left - at)) << 3;
  memory.copy(gap, gap + ((<usize>count) << 3), bytes);
}
/** The same for what the notes have. Those of the gap go behind the others, for later. */
export function closeNotes(
  list: StaticArray<NoteControls>,
  at: i32,
  count: i32,
  left: i32,
): void {
  const size = sizeof<usize>();
  const start = changetype<usize>(list);
  const gap = start + <usize>at * size;
  const bytes = <usize>count * size;
  memory.copy(changetype<usize>(spare), gap, bytes);
  memory.copy(gap, gap + bytes, <usize>(left - at) * size);
  memory.copy(start + <usize>left * size, changetype<usize>(spare), bytes);
}
const spare = new StaticArray<usize>(CONTROLS);

/** Only the knobs. */
export const knobs = new NoteControls();

/** How long a voice takes to get to the values of another note, in seconds. */
const MOVES: f64 = 0.02;

/**
 * What glides when a knob turns, for one voice. A note keeps its own values, and a voice
 * that goes on with another note moves to those of that one.
 */
export class Apart {
  /** Without this it only has to follow the knobs. */
  on: bool = false;
  /** The note's own values. Write them before `aim`. */
  target: StaticArray<f32>;
  /** Which of them it has. */
  mine: StaticArray<bool>;
  /** How far each place lay from its goal when that changed, and what is left of it. */
  private before: StaticArray<f64>;
  private left: StaticArray<f64>;
  private was: StaticArray<f64>;
  private moves: bool = false;

  constructor(private size: i32) {
    this.target = new StaticArray<f32>(size);
    this.mine = new StaticArray<bool>(size);
    this.before = new StaticArray<f64>(size);
    this.left = new StaticArray<f64>(size);
    this.was = new StaticArray<f64>(size);
  }

  /** The value at this place, when the knob that all notes share has got to `shared`. */
  @inline at(place: i32, shared: f64): f64 {
    if (!this.on) return shared;
    const goal = unchecked(this.mine[place])
      ? <f64>unchecked(this.target[place])
      : shared;
    return goal + unchecked(this.left[place]) * unchecked(this.before[place]);
  }

  /** Remember where it is, before the targets change. */
  leave(shared: StaticArray<f32>): void {
    for (let i = 0; i < this.size; i++)
      unchecked((this.was[i] = this.at(i, unchecked(shared[i]))));
  }

  /** Go to the new targets from there, or be there at once. A place with the same goal
   * as before goes on as it was, whatever else changes. */
  aim(shared: StaticArray<f32>, own: bool, settle: bool): void {
    if (settle || !this.on)
      for (let i = 0; i < this.size; i++) unchecked((this.left[i] = 0));
    if (settle) this.moves = false;
    else {
      this.on = true;
      for (let i = 0; i < this.size; i++) {
        const from = unchecked(this.was[i]);
        if (this.at(i, unchecked(shared[i])) == from) continue;
        unchecked((this.left[i] = 0));
        unchecked((this.before[i] = from - this.at(i, unchecked(shared[i]))));
        unchecked((this.left[i] = 1));
        this.moves = true;
      }
    }
    this.on = own || this.moves;
  }

  /** So many frames have passed. */
  pass(frames: i32, rate: f64, own: bool): void {
    if (!this.moves) return;
    this.moves = false;
    const by = <f64>frames / (MOVES * rate);
    for (let i = 0; i < this.size; i++) {
      const left = Math.max(0, unchecked(this.left[i]) - by);
      unchecked((this.left[i] = left));
      if (left > 0) this.moves = true;
    }
    this.on = own || this.moves;
  }

  copy(other: Apart): void {
    this.on = other.on;
    this.moves = other.moves;
    for (let i = 0; i < this.size; i++) {
      unchecked((this.target[i] = other.target[i]));
      unchecked((this.mine[i] = other.mine[i]));
      unchecked((this.before[i] = other.before[i]));
      unchecked((this.left[i] = other.left[i]));
    }
  }
}
