// What every MIDI effect shares with Studio besides device.ts. It gets notes
// and gives notes. Studio ends all of them at Stop and at every launch.
import * as phase from "./phase";
export { noteAt, ownAt } from "./own";

let last: f64 = 0;
/** A number for a new note, which no other note of this device has. */
export function another(): f64 {
  return ++last;
}

/** Start a note under a number of your own. In `process`, `frame` counts from the
 * start of the block. In `noteOn` and `noteOff` it is 0. Later frames come after
 * earlier ones. */
export function play(frame: i32, number: f64, pitch: f64, velocity: f64): void {
  phase.note(frame, number, pitch, velocity);
}

/** Say from which note the next ones come, by the number that `noteOn` got. They take
 * the values along that it has of its own for later devices. In `noteOn` that is the
 * new note already. In `process` nothing is known until you say it. */
export function comesFrom(number: f64): void {
  phase.origin(number);
}

/** End the note with this number. Nothing happens when it has ended already. */
export function stop(frame: i32, number: f64): void {
  phase.note(frame, number, 0, 0);
}
