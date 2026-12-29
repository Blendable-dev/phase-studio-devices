// Facts about the song that Studio keeps in `song` of device.ts, by name, and a chance
// that comes out the same each time the song plays.
import { song } from "./device";

/** Beats a minute. */
export const TEMPO = 0,
  /** Quarter notes since Play. */
  QUARTERS = 1,
  /** Which bar it is, from 0. */
  BAR = 2,
  /** Quarter notes since that bar began. */
  IN_BAR = 3,
  /** The meter, above and below the line. */
  OVER = 4,
  UNDER = 5,
  /** The accents, one bit for each beat of the meter. The first beat is bit 0. */
  ACCENTS = 6,
  /** From 50, which is straight, to 75. */
  SWING = 7,
  /** What `chance` starts from. */
  SEED = 8,
  /** The root of the key, in semitones above C. */
  KEY_ROOT = 9,
  /** The notes of the key, one bit for each from C. 0 is no key. */
  KEY_NOTES = 10,
  /** The notes of the chord, in the same way. 0 is no chord. */
  CHORD_NOTES = 11,
  /** The pitch of the lowest note of the chord. */
  CHORD_LOWEST = 12,
  /** The most likely root of the chord, in semitones above C. */
  CHORD_ROOT = 13;

/** Whether `pitch` is one of these notes, those of the key or of the chord. */
export function among(notes: f64, pitch: f64): bool {
  const note = <i32>Math.round(pitch) % 12;
  return ((<i32>notes) >> (note < 0 ? note + 12 : note)) & 1 ? true : false;
}

/** Whether this beat of the bar, counted from 0, has an accent. */
export function accented(beat: i32): bool {
  return beat >= 0 && beat < 32 && (((<u32>song[ACCENTS]) >> beat) & 1) == 1;
}

/** Quarter notes since Play, on the grid of the bars. `song[QUARTERS]` can be a little beside
 * the notes of a clip after another tempo or an export of loops, and far beside
 * them after a launch between two beats. The bar never is. */
export function onGrid(): f64 {
  const inBar = song[IN_BAR];
  const since = song[QUARTERS] - inBar;
  // Every bar lasts a whole number of sixteenths.
  const near = Math.round(since * 4) / 4;
  return inBar + (Math.abs(since - near) < 1.0 / 64 ? near : Math.round(since));
}

/** A number from 0 up to 1 that looks like chance, but is always the same for the
 * same `step` in the same device. Count steps in whole numbers, such as the
 * sixteenth of a note. For another throw at that step, give another `which`. */
export function chance(step: f64, which: i32 = 0): f64 {
  let x = ((<u64>song[SEED]) << 32) ^ (<u64>(<u32>which));
  x = mix(x) ^ reinterpret<u64>(Math.round(step) + 0.0);
  return <f64>(mix(x) >> 11) / 9007199254740992;
}

/** Splitmix64. */
function mix(x: u64): u64 {
  x += 0x9e3779b97f4a7c15;
  x = (x ^ (x >> 30)) * 0xbf58476d1ce4e5b9;
  x = (x ^ (x >> 27)) * 0x94d049bb133111eb;
  return x ^ (x >> 31);
}
