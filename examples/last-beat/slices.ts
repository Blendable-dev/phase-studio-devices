// What the sound and the picture both have to know.
import { controls } from "./device";

const SLICE = 1;
/** No repeat is shorter than this many quarter notes. */
export const SHORTEST = 1.0 / 32;

/** The first slice in quarter notes. */
export function slice(): f64 {
  return 1 / <f64>(1 << (<i32>controls[SLICE]));
}
