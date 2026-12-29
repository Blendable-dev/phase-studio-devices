// Plays held notes one after the other. The place in the song says which step it
// is, so the same bar always sounds the same, also after Resume.
import { controls, song } from "./device";
import { another, play, stop } from "./notes";
import { SWING, TEMPO, onGrid } from "./song";
export { contract, controlsAt, songAt } from "./device";

const RATE = 0,
  WAY = 1,
  OCTAVES = 2,
  LENGTH = 3;
/** More keys than this at once don't join. */
const KEYS = 32;
const NONE = -1.0;

/** The held keys from low to high. */
const numbers = new StaticArray<f64>(KEYS),
  held = new StaticArray<f64>(KEYS),
  hard = new StaticArray<f64>(KEYS);
let count: i32 = 0;
let rate: f64 = 48000;
/** The note that sounds, and the frames that it still has. */
let playing: f64 = NONE;
let left: i32 = 0;

export function delay(): i32 {
  return 0;
}
export function start(at: f64): void {
  rate = at;
  count = 0;
  playing = NONE;
}
export function change(): void {}

export function noteOn(number: f64, pitch: f64, velocity: f64): void {
  if (count == KEYS) return;
  let at = count++;
  for (; at > 0 && held[at - 1] > pitch; at--) {
    numbers[at] = numbers[at - 1];
    held[at] = held[at - 1];
    hard[at] = hard[at - 1];
  }
  numbers[at] = number;
  held[at] = pitch;
  hard[at] = velocity;
}

export function noteOff(number: f64, pitch: f64): void {
  let to = 0;
  for (let i = 0; i < count; i++) {
    if (numbers[i] == number) continue;
    numbers[to] = numbers[i];
    held[to] = held[i];
    hard[to++] = hard[i];
  }
  count = to;
}

/** Studio has ended what sounds. */
export function choke(): void {
  count = 0;
  playing = NONE;
}

/** Where a place on a straight grid lies with the swing of the song. */
function swung(quarters: f64): f64 {
  const eighth = Math.floor(quarters * 2 + 1e-9);
  const within = quarters * 2 - eighth;
  const half = song[SWING] / 100;
  const at =
    within < 0.5 ? 2 * within * half : half + (2 * within - 1) * (1 - half);
  return (eighth + at) / 2;
}

/** A whole number from 0 up to `size`, also for a step before the first beat. */
function around(step: i64, size: i32): i32 {
  const at = <i32>(step % size);
  return at < 0 ? at + size : at;
}

function next(frame: i32, step: i64, frames: f64): void {
  const all = count * <i32>controls[OCTAVES];
  const way = <i32>controls[WAY];
  // Up and down plays the ends once.
  const turn = way == 2 ? max(1, 2 * all - 2) : all;
  let at = around(step, turn);
  if (way == 1) at = all - 1 - at;
  else if (at >= all) at = turn - at;
  const key = at % count;
  playing = another();
  left = max(1, <i32>Math.round((frames * controls[LENGTH]) / 100));
  let pitch = held[key] + 12 * (at / count);
  // The highest note there is.
  while (pitch > 127) pitch -= 12;
  play(frame, playing, pitch, hard[key]);
}

export function process(frames: i32): void {
  const perQuarter = (60 * rate) / song[TEMPO];
  const size = 1 / <f64>(1 << (<i32>controls[RATE]));
  const quarters = onGrid();
  const from = Math.round(quarters * perQuarter);
  // Swing moves a step by less than two of them.
  let step = <i64>Math.floor(quarters / size) - 2;
  let at = frameOf(step, size, perQuarter) - from;
  while (at < 0) at = frameOf(++step, size, perQuarter) - from;

  let now = 0;
  while (true) {
    const to = min(frames, <i32>at);
    // One that ends right after this block ends at the first frame of the next.
    if (playing != NONE && now + left <= to && now + left < frames) {
      now += left;
      stop(now, playing);
      playing = NONE;
      continue;
    }
    if (playing != NONE) left -= to - now;
    now = to;
    if (now == frames) return;
    const after = frameOf(step + 1, size, perQuarter) - from;
    if (count > 0) {
      if (playing != NONE) stop(now, playing);
      next(now, step, after - at);
    }
    step++;
    at = after;
  }
}

function frameOf(step: i64, size: f64, perQuarter: f64): f64 {
  return Math.round(swung(<f64>step * size) * perQuarter);
}
