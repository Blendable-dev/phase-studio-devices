// What an effect with a recording shares with Studio besides device.ts. Studio reads
// the recording, so that a program never needs a copy of it.
import { BLOCK } from "./device";
import * as phase from "./phase";

/** The recording: its number, length in frames and rate. It is here from `prepare`
 * on and never changes, because another recording starts a new program. The
 * length is 0 when there is none. */
export const sound = new StaticArray<f64>(4);

export function soundAt(): usize {
  return changetype<usize>(sound);
}

/** The length in frames, 0 without a recording. */
export function length(): i32 {
  return <i32>unchecked(sound[1]);
}
/** How far one frame of the song is in the recording, at its own pitch. */
export function pace(rate: f64): f64 {
  return unchecked(sound[2]) / rate;
}

/** Where to read each frame, counted in frames from the start of the recording. */
export const places = new StaticArray<f64>(BLOCK);
/** What was read, left and right in turns. */
export const heard = new StaticArray<f32>(BLOCK * 2);

/** Read the recording at the first `frames` places, which move by `speed` a frame.
 * Outside the recording is silence. Without one this fails, so ask `length` first. */
export function read(speed: f64, frames: i32): void {
  const from = changetype<usize>(places);
  const to = changetype<usize>(heard);
  const number = <i32>unchecked(sound[0]);
  phase.read(-1, number, 0, length(), speed, from, to, frames);
}

/** Copy the recording from `start` at the rate of the song into `to`, left and right
 * in turns, for `frames` frames. For `prepare`, which has room to read all of it. */
export function copy(rate: f64, start: i32, to: usize, frames: i32): void {
  const speed = pace(rate);
  for (let done = 0; done < frames; done += BLOCK) {
    const n = min(BLOCK, frames - done);
    for (let i = 0; i < n; i++)
      unchecked((places[i] = <f64>(start + done + i) * speed));
    read(speed, n);
    memory.copy(
      to + ((<usize>done) << 3),
      changetype<usize>(heard),
      (<usize>n) << 3,
    );
  }
}
