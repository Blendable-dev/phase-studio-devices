import { audio } from "./device";
import { pitches } from "./instrument";
import { NoteControls } from "./own";
export { audioAt, contract, controlsAt, songAt } from "./device";
export { noteAt, ownAt, pitchesAt, soundAt } from "./instrument";

let rate: f64 = 48000;
let playing: f64 = 0;
let pitch: f64 = 0;
let loud: f64 = 0;
let level: f64 = 0;
let turn: f64 = 0;
let held = false;
// What the note has of its own. Everything else follows the knob.
const heard = new NoteControls();

export function delay(): i32 {
  return 0;
}
export function start(at: f64): void {
  rate = at;
  level = 0;
  held = false;
}
export function change(): void {}
export function noteOn(number: f64, at: f64, velocity: f64, stays: i32): void {
  heard.take();
  playing = number;
  pitch = at;
  loud = (velocity / 127) * 0.3;
  held = true;
}
export function noteOff(number: f64, at: f64): void {
  if (number == playing) held = false;
}
export function choke(): void {
  held = false;
}
export function sounding(): i32 {
  unchecked((pitches[0] = pitch));
  return held || level > 0 ? 1 : 0;
}
export function process(frames: i32): void {
  const goal = held ? loud : 0;
  const up = 0.3 / (0.005 * rate);
  const down = 0.3 / (heard.at(0) * rate);
  const speed = (440 * Math.pow(2, (pitch - 69) / 12)) / rate;
  for (let i = 0; i < frames; i++) {
    level =
      level < goal ? Math.min(goal, level + up) : Math.max(goal, level - down);
    const x = <f32>(Math.sin(2 * Math.PI * turn) * level);
    unchecked((audio[2 * i] = x));
    unchecked((audio[2 * i + 1] = x));
    turn += speed;
    if (turn >= 1) turn -= 1;
  }
}
