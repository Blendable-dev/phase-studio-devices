import { play, stop } from "./notes";
import { note } from "./own";
export { contract, controlsAt, songAt } from "./device";
export { noteAt, ownAt } from "./notes";

export function delay(): i32 {
  return 0;
}
export function start(rate: f64): void {}
export function change(): void {}
export function noteOn(number: f64, pitch: f64, velocity: f64): void {
  // Each note gets a number of its own, by which it ends.
  play(0, number * 2, pitch, velocity);
  const above = max(1, (velocity * unchecked(note[0])) / 100);
  play(0, number * 2 + 1, pitch + 12, above);
}
export function noteOff(number: f64, pitch: f64): void {
  stop(0, number * 2);
  stop(0, number * 2 + 1);
}
export function choke(): void {}
export function process(frames: i32): void {}
