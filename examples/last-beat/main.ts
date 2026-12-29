// Repeats the end of a bar in ever shorter slices. The first slice goes through
// as it comes in and is kept. Then its beginning plays again and again.
//
// Everything follows from the place in the song, so it repeats the same slices
// after Resume and in an export.
import { Glide, audio, controls, share, song } from "./device";
import { show } from "./reading";
import { slice, SHORTEST } from "./slices";
import { BAR, IN_BAR, OVER, TEMPO, UNDER } from "./song";
export { audioAt, contract, controlsAt, songAt } from "./device";
export { readingAt } from "./reading";
export * from "./picture";

const SHRINK = 0,
  LENGTH = 2,
  EVERY = 3,
  MIX = 4;

/** Two sounds go over into each other in this many seconds. */
const FADE = 0.002;
/** The longest slice is a quarter note, at 20 BPM. */
const LONGEST = 3.0;
const LIVE = -1;

let rate: f64 = 48000;
let kept: usize = 0;
/** How many frames fit, and how many of this slice are there. */
let room: i32 = 0,
  filled: i32 = 0;
let fade: i32 = 1;
/** The frame that plays, or LIVE. Then the one that fades out under it. */
let now: i32 = LIVE,
  before: i32 = LIVE,
  left: i32 = 0;
const glide = new Glide(1);

export function delay(): i32 {
  return 0;
}

export function start(at: f64): void {
  rate = at;
  fade = <i32>Math.round(FADE * rate);
  room = <i32>(LONGEST * rate) + 2 * fade + 1;
  // Once, because a program never gets memory back.
  if (kept == 0) kept = heap.alloc(<usize>room * 8);
  filled = left = 0;
  now = before = LIVE;
  glide.target[0] = share(MIX);
  glide.settle(rate);
}

export function change(): void {
  glide.target[0] = share(MIX);
  glide.aim();
}

/** Go on somewhere else. What played until now fades out. */
function jump(to: i32): void {
  before = now;
  now = to;
  left = fade;
}

export function process(frames: i32): void {
  // Studio starts a new block at every bar line, so all of this is one bar.
  const beat = 4 / song[UNDER];
  const bar = song[OVER] * beat;
  const bars = 1 << (<i32>controls[EVERY]);
  const turn = <i64>song[BAR] % bars == bars - 1;
  const long = Math.min(bar, beat * <f64>(1 << (<i32>controls[LENGTH])));
  const perQuarter = (60 * rate) / song[TEMPO];
  // Frames since the slices began. Below 0 they still have to.
  const from = <i32>Math.round((song[IN_BAR] - (bar - long)) * perQuarter);

  const whole = slice() * perQuarter;
  const shorter = 1 - controls[SHRINK] / 100;
  let size = whole,
    begin = 0.0,
    next = <i32>Math.round(whole);
  let longest = 0.0;
  for (let i = 0; i < frames; i++) {
    if (glide.left > 0) glide.next();
    const at = from + i;
    const l = unchecked(audio[2 * i]),
      r = unchecked(audio[2 * i + 1]);
    let to = LIVE;
    if (turn && at >= 0) {
      if (at == 0) filled = 0;
      if (at == filled && filled < room) {
        const end = kept + ((<usize>filled) << 3);
        store<f32>(end, l);
        store<f32>(end, r, 4);
        filled++;
      }
      // Which repeat this is.
      while (at >= next) {
        begin += size;
        size = Math.max(size * shorter, SHORTEST * perQuarter);
        next = <i32>Math.round(begin + size);
      }
      // Nothing to repeat when the song began in the middle of the slice.
      if (begin > 0 && filled >= <i32>whole) {
        to = at - <i32>Math.round(begin);
        longest = Math.max(longest, size / whole);
      }
    } else if (now < 0 && left == 0) {
      // Never repeat this slice in a later bar, after a jump in the song.
      filled = 0;
    }
    // Any other place fades in, also when a control moved it. One fade at a time.
    const along = now < 0 ? LIVE : now + 1;
    if (to == along || left > 0) now = along;
    else jump(to);

    let a = l,
      b = r;
    if (now >= 0) {
      const at = kept + ((<usize>now) << 3);
      a = load<f32>(at);
      b = load<f32>(at, 4);
    }
    if (left > 0) {
      let x = l,
        y = r;
      // A new slice is written behind this place, so the old one is still there.
      if (before >= 0 && ++before < room) {
        const at = kept + ((<usize>before) << 3);
        x = load<f32>(at);
        y = load<f32>(at, 4);
      }
      const part = <f32>left / <f32>(fade + 1);
      a += (x - a) * part;
      b += (y - b) * part;
      left--;
    }
    const mix = unchecked(glide.value[0]);
    unchecked((audio[2 * i] = l + (a - l) * mix));
    unchecked((audio[2 * i + 1] = r + (b - r) * mix));
  }
  show(100 * longest);
}
