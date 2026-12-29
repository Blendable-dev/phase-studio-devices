// Runs part of a device at twice the project rate. What a device adds above the
// top of hearing then has room to be removed, instead of folding back as a
// false tone. The filters are symmetric, so every pitch comes equally late.

/** Zeroth order modified Bessel function. */
function bessel(x: f64): f64 {
  let sum = 1.0,
    term = 1.0;
  for (let k = 1; k < 40; k++) {
    term *= (x / (2 * k)) * (x / (2 * k));
    sum += term;
  }
  return sum;
}

/** Left and right in the first two lanes. */
export function pair(audio: StaticArray<f32>, frame: i32): v128 {
  return v128.load64_zero(changetype<usize>(audio) + ((<usize>frame) << 3));
}
export function keep(audio: StaticArray<f32>, frame: i32, x: v128): void {
  v128.store64_lane(changetype<usize>(audio) + ((<usize>frame) << 3), x, 0);
}

/**
 * Counts sound below -340 dBFS as silence. The filters weigh every frame many
 * times, and a processor calculates very slowly with numbers near zero.
 */
export function clean(x: v128): v128 {
  return v128.and(x, f32x4.ge(f32x4.abs(x), f32x4.splat(1e-17)));
}

/** The last frames that went by, newest first and without a seam. */
class Past {
  private frames: StaticArray<f32>;
  private at: i32 = 0;

  constructor(private size: i32) {
    this.frames = new StaticArray<f32>(size * 4);
  }

  clear(): void {
    this.frames.fill(0);
    this.at = 0;
  }

  @inline push(x: v128): void {
    const at = this.at == 0 ? this.size - 1 : this.at - 1;
    this.at = at;
    keep(this.frames, at, x);
    keep(this.frames, at + this.size, x);
  }

  @inline ago(frames: i32): v128 {
    return pair(this.frames, this.at + frames);
  }

  @inline from(): usize {
    return changetype<usize>(this.frames) + ((<usize>this.at) << 3);
  }
}

/** A fixed wait. */
export class Wait {
  private past: Past;

  constructor(private frames: i32) {
    this.past = new Past(frames + 1);
  }

  clear(): void {
    this.past.clear();
  }

  @inline next(x: v128): v128 {
    this.past.push(x);
    return this.past.ago(this.frames);
  }
}

/** The sum of `quads` times two frames, each with its own weight. */
function weigh(past: Past, weights: StaticArray<f32>, quads: i32): v128 {
  const x = past.from();
  const w = changetype<usize>(weights);
  const end = (<usize>quads) << 4;
  // Two sums at once, so that neither has to wait for the other.
  let sum = f32x4.splat(0);
  let other = sum;
  let at: usize = 0;
  for (; at + 16 < end; at += 32) {
    sum = f32x4.add(sum, f32x4.mul(v128.load(x + at), v128.load(w + at)));
    other = f32x4.add(
      other,
      f32x4.mul(v128.load(x + at, 16), v128.load(w + at, 16)),
    );
  }
  if (at < end)
    sum = f32x4.add(sum, f32x4.mul(v128.load(x + at), v128.load(w + at)));
  sum = f32x4.add(sum, other);
  return f32x4.add(sum, i64x2.shuffle(sum, sum, 1, 1));
}

/** Kaiser's window. `beta` sets how much is left of what has to go. */
function window(from: f64, edge: f64, beta: f64): f64 {
  const inside = from / edge;
  return bessel(beta * Math.sqrt(max(0, 1 - inside * inside)));
}

/** The weights add up to 1, for left and right alike. */
function level(h: StaticArray<f64>, weights: StaticArray<f32>): void {
  let sum = 0.0;
  for (let i = 0; i < h.length; i++) sum += h[i];
  for (let i = 0; i < h.length; i++)
    weights[2 * i] = weights[2 * i + 1] = <f32>(h[i] / sum);
}

/**
 * One doubling of the rate and the way back. There and back together take
 * `2 * reach - 1` frames of the lower rate.
 *
 * Half of such a filter is zero, and one of its two phases only waits. The
 * other weighs `2 * reach` frames. 80 dB is left of what has to go.
 */
export class Double {
  private weights: StaticArray<f32>;
  private input: Past;
  private even: Past;
  private odd: Past;
  /** The second of the two frames that `up` makes. */
  second: v128 = f32x4.splat(0);

  constructor(private reach: i32) {
    const taps = 2 * reach;
    this.input = new Past(taps);
    this.even = new Past(taps);
    this.odd = new Past(taps);
    this.weights = new StaticArray<f32>(taps * 2);
    const h = new StaticArray<f64>(taps);
    for (let i = 0; i < taps; i++) {
      const from = <f64>(2 * i - taps + 1);
      // The sinc of half the rate, which is 1 or -1 here before the division.
      const sign: f64 = ((i - reach) & 1) == 0 ? 1 : -1;
      h[i] = (sign * window(from, taps, 7.857)) / from;
    }
    level(h, this.weights);
  }

  clear(): void {
    this.input.clear();
    this.even.clear();
    this.odd.clear();
  }

  /** Two frames for one. The result is the first, `second` the other. */
  @inline up(x: v128): v128 {
    this.input.push(x);
    this.second = this.input.ago(this.reach - 1);
    return weigh(this.input, this.weights, this.reach);
  }

  /** One frame for two. */
  @inline down(first: v128, second: v128): v128 {
    this.even.push(first);
    this.odd.push(second);
    return f32x4.mul(
      f32x4.add(
        weigh(this.even, this.weights, this.reach),
        this.odd.ago(this.reach),
      ),
      f32x4.splat(0.5),
    );
  }
}

/** The first doubling. It keeps everything up to 20 kHz at 44.1 kHz. */
export const REACH = 27;

/**
 * A stricter way back from the first doubling, for a device that makes new
 * overtones. `Double` lets some of what lies just above half the project rate
 * fold back to just below it. This starts earlier, at 19 kHz in a project at
 * 44.1 kHz, and leaves 65 dB.
 */
export class Halve {
  private weights: StaticArray<f32>;
  private past: Past;

  /** Takes `reach` frames of the higher rate, an odd number. */
  constructor(private reach: i32) {
    // One more than the filter has, to fill the last quad.
    const taps = 2 * reach + 2;
    this.past = new Past(taps);
    this.weights = new StaticArray<f32>(taps * 2);
    const h = new StaticArray<f64>(taps);
    const turn = 2 * Math.PI * 0.2327;
    for (let i = 0; i < taps - 1; i++) {
      const from = <f64>(i - reach);
      const sinc = i == reach ? turn : Math.sin(turn * from) / from;
      h[i] = sinc * window(from, reach + 1, 6.2);
    }
    level(h, this.weights);
  }

  clear(): void {
    this.past.clear();
  }

  @inline next(first: v128, second: v128): v128 {
    this.past.push(first);
    const out = weigh(this.past, this.weights, this.reach + 1);
    this.past.push(second);
    return out;
  }
}
