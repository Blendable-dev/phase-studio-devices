// What every instrument shares with Studio besides device.ts. Studio reads the
// recordings, so that a program never holds a copy of them.
import { BLOCK } from "./device";
import * as phase from "./phase";
export { note, noteAt, own, ownAt } from "./own";

/** The recording for the newest note: its number, length in frames and rate.
 * The length is 0 when there is none. */
export const sound = new StaticArray<f64>(4);
/** The pitches of the notes that sound, as many as `sounding` returns. */
export const pitches = new StaticArray<f64>(64);

export function soundAt(): usize {
  return changetype<usize>(sound);
}
export function pitchesAt(): usize {
  return changetype<usize>(pitches);
}

/** Where to read each frame, counted in frames from the start of the part. */
export const places = new StaticArray<f64>(BLOCK);
/** What was read, left and right in turns. */
export const heard = new StaticArray<f32>(BLOCK * 2);

/** Read the part from `start` to `end` at the first `frames` places. With a
 * speed below zero they count from the end, and the sound runs backwards. */
export function read(
  voice: i32,
  sound: i32,
  start: i32,
  end: i32,
  speed: f64,
  frames: i32,
): void {
  const from = changetype<usize>(places);
  const to = changetype<usize>(heard);
  phase.read(voice, sound, start, end, speed, from, to, frames);
}
