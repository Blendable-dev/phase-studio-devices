// What every device shares with Studio. A device imports nothing from outside:
// it has no clock, files, network or chance. Its controls arrive as numbers.

/** The version of these agreements. */
export function contract(): i32 {
  return 2;
}

/** Studio never asks for more frames at once. */
export const BLOCK = 512;
/** Left and right take turns. A device replaces its input by its output. */
export const audio = new StaticArray<f32>(BLOCK * 2);
/** The present value of each control, in the order of the device's list. */
export const controls = new StaticArray<f64>(64);
/** Facts about the song, such as the tempo, the bar and the meter. `song.ts` names
 * them. */
export const song = new StaticArray<f64>(16);

export function audioAt(): usize {
  return changetype<usize>(audio);
}
export function controlsAt(): usize {
  return changetype<usize>(controls);
}
export function songAt(): usize {
  return changetype<usize>(song);
}

/** A control as a share of 100, in the precision of the sound. */
export function share(control: i32): f32 {
  return <f32>unchecked(controls[control]) / 100;
}

/** Below this a decaying sound counts as silence, and never slows the
 * processor down. */
export function clean(x: f32): f32 {
  return abs(x) < <f32>1e-20 ? 0 : x;
}

/**
 * Values that move to a new target along a straight line of 20 ms, so that
 * steps which arrive every screen frame join into one movement.
 */
export class Glide {
  /** Write the new targets here, then call settle or aim. */
  target: StaticArray<f32>;
  value: StaticArray<f32>;
  /** Frames that the present move still takes. */
  left: i32 = 0;
  private toward: StaticArray<f32>;
  private step: StaticArray<f32>;
  private travel: i32 = 1;

  constructor(size: i32) {
    this.target = new StaticArray<f32>(size);
    this.value = new StaticArray<f32>(size);
    this.toward = new StaticArray<f32>(size);
    this.step = new StaticArray<f32>(size);
  }

  /** Be at the target at once. */
  settle(rate: f64): void {
    this.travel = max(1, <i32>rate / 50);
    this.left = 0;
    for (let i = 0; i < this.value.length; i++)
      this.value[i] = this.toward[i] = this.target[i];
  }

  /** Go to the target from wherever the values are now. A move that already
   * goes there is left alone. */
  aim(): void {
    let same = true;
    for (let i = 0; i < this.value.length; i++)
      same = same && this.target[i] == this.toward[i];
    if (same) return;
    this.left = this.travel;
    for (let i = 0; i < this.value.length; i++) {
      this.toward[i] = this.target[i];
      this.step[i] = (this.target[i] - this.value[i]) / <f32>this.travel;
    }
  }

  next(): void {
    const left = <f32>--this.left;
    const size = this.value.length;
    // One address counts. The other two rows lie at a fixed way from it.
    let at = changetype<usize>(this.value);
    const toward = changetype<usize>(this.toward) - at,
      step = changetype<usize>(this.step) - at;
    const frames = f32x4.splat(left);
    const end = at + ((<usize>(size & ~3)) << 2);
    for (; at < end; at += 16) {
      v128.store(
        at,
        f32x4.sub(
          v128.load(toward + at),
          f32x4.mul(frames, v128.load(step + at)),
        ),
      );
    }
    for (let i = size & ~3; i < size; i++)
      unchecked((this.value[i] = this.toward[i] - left * this.step[i]));
  }
}
