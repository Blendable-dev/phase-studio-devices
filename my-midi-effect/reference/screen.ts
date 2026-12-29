// What a device with a screen of its own shares with Studio besides device.ts.
// `paint` draws a new picture each time, `pointer` hears the mouse. Nothing that
// they make may be thrown away, because a program never gets memory back.
import { controls } from "./device";

const NUMBERS = 8192;
/** How many numbers there are, then the picture itself. */
const picture = new StaticArray<f64>(1 + NUMBERS);
const MOVES = 64;
/** How many there are, then a control and its value of each. */
const moves = new StaticArray<f64>(1 + MOVES * 2);
/** What Studio hears and shows at this moment. See `heard` and the rest. */
const facts = new StaticArray<f64>(4 + 2 * 64 + 2);

export function pictureAt(): usize {
  return changetype<usize>(picture);
}
export function movesAt(): usize {
  return changetype<usize>(moves);
}
export function factsAt(): usize {
  return changetype<usize>(facts);
}

/** The peak that goes in and the one that comes out, where 1 is 0 dBFS. */
export function heard(): f64 {
  return unchecked(facts[0]);
}
export function sounded(): f64 {
  return unchecked(facts[1]);
}
/** The value that the device leaves in `reading`. */
export function shown(): f64 {
  return unchecked(facts[2]);
}
/** Whether the producer turned the device off. */
export function off(): bool {
  return unchecked(facts[3]) != 0;
}
/** The sound that goes in and the one that comes out, in bands from 20 Hz up.
 * Every 21 bands are ten times as high. From -96 dB to 0. */
export const BANDS = 64;
export function bandIn(band: i32): f64 {
  return facts[4 + band];
}
export function bandOut(band: i32): f64 {
  return facts[4 + BANDS + band];
}

/** Where the picture goes, for a device that is built from parts: the window
 * beside the rack, a compact card or an open one. */
export const WINDOW = 0;
export const SMALL = 1;
export const LARGE = 2;
export function place(): i32 {
  return <i32>unchecked(facts[4 + 2 * BANDS]);
}
/** How high a drawing on a card is. The description says how wide. */
export const HIGH = 128;
/** Whether Studio is light at the moment, for a device that is
 * built from parts. A part of Studio on top of a drawing goes along with it. */
export function light(): bool {
  return unchecked(facts[5 + 2 * BANDS]) != 0;
}

/** What a pointer does. */
export const MOVE = 0;
export const PRESS = 1;
export const RELEASE = 2;
export const DOUBLE = 3;

/** Turn a control. Studio keeps it within its range, and one drag is one Undo. */
export function turn(control: i32, value: f64): void {
  const count = <i32>unchecked(moves[0]);
  if (count == MOVES) return;
  unchecked((controls[control] = value));
  unchecked((moves[1 + 2 * count] = control));
  unchecked((moves[2 + 2 * count] = value));
  unchecked((moves[0] = count + 1));
}

function put(x: f64): void {
  const count = <i32>unchecked(picture[0]);
  if (count == NUMBERS) return;
  unchecked((picture[1 + count] = x));
  unchecked((picture[0] = count + 1));
}
/** A part that doesn't fit is left out whole. */
function part(code: f64, numbers: i32): bool {
  if (<i32>unchecked(picture[0]) + numbers >= NUMBERS) return false;
  put(code);
  return true;
}
function put2(x: f64, y: f64): void {
  put(x);
  put(y);
}

// The path that comes next. Coordinates run from 0 to the width and height in
// the description, from the top left. A colour is 0xrrggbb.

/** Forget the path. */
export function begin(): void {
  part(0, 0);
}
export function moveTo(x: f64, y: f64): void {
  if (part(1, 2)) put2(x, y);
}
export function lineTo(x: f64, y: f64): void {
  if (part(2, 2)) put2(x, y);
}
export function curveTo(
  x1: f64,
  y1: f64,
  x2: f64,
  y2: f64,
  x: f64,
  y: f64,
): void {
  if (!part(3, 6)) return;
  put2(x1, y1);
  put2(x2, y2);
  put2(x, y);
}
/** Part of a circle. Angles are in radians, clockwise from the right. */
export function arc(x: f64, y: f64, radius: f64, from: f64, to: f64): void {
  if (!part(4, 5)) return;
  put2(x, y);
  put(radius);
  put2(from, to);
}
export function box(
  x: f64,
  y: f64,
  width: f64,
  height: f64,
  radius: f64 = 0,
): void {
  if (!part(5, 5)) return;
  put2(x, y);
  put2(width, height);
  put(radius);
}
export function close(): void {
  part(6, 0);
}

/** Fill the path with one colour. */
export function fill(colour: i32, alpha: f64 = 1): void {
  if (part(7, 2)) put2(colour, alpha);
}
/** Fill it with a colour that turns into another from one place to the next. */
export function blend(
  x: f64,
  y: f64,
  colour: i32,
  alpha: f64,
  toX: f64,
  toY: f64,
  toColour: i32,
  toAlpha: f64,
): void {
  if (!part(8, 8)) return;
  put2(x, y);
  put2(colour, alpha);
  put2(toX, toY);
  put2(toColour, toAlpha);
}
/** The same from the middle of a circle to its edge. */
export function radiate(
  x: f64,
  y: f64,
  radius: f64,
  colour: i32,
  alpha: f64,
  toColour: i32,
  toAlpha: f64,
): void {
  if (!part(9, 7)) return;
  put2(x, y);
  put(radius);
  put2(colour, alpha);
  put2(toColour, toAlpha);
}
/** Draw along the path. */
export function stroke(colour: i32, width: f64, alpha: f64 = 1): void {
  if (!part(10, 3)) return;
  put2(colour, alpha);
  put(width);
}
/** What follows glows or throws a shadow. 0 ends it. */
export function glow(colour: i32, blur: f64, alpha: f64 = 1): void {
  if (!part(11, 3)) return;
  put2(colour, alpha);
  put(blur);
}

/** Where a text has its x. */
export const LEFT = 0;
export const MIDDLE = 1;
export const RIGHT = 2;
export function text(
  words: string,
  x: f64,
  y: f64,
  size: f64,
  colour: i32,
  align: i32 = LEFT,
): void {
  const length = words.length;
  if (length > 200 || !part(12, 6 + length)) return;
  put2(x, y);
  put2(size, colour);
  put2(align, length);
  for (let i = 0; i < length; i++) put(words.charCodeAt(i));
}
/** The value of a control as Studio writes it, with its unit. */
export function value(
  control: i32,
  x: f64,
  y: f64,
  size: f64,
  colour: i32,
  align: i32 = LEFT,
): void {
  if (!part(13, 6)) return;
  put2(x, y);
  put2(size, colour);
  put2(align, control);
}
