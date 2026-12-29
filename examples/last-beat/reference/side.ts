// The sound of another track or pad, for an effect that ducks or follows.
import { BLOCK } from "./device";

/** Left and right take turns, on the same frames as `audio`. Without another
 * sound Studio puts the input of the device here too. Read only. */
export const side = new StaticArray<f32>(BLOCK * 2);

export function sideAt(): usize {
  return changetype<usize>(side);
}
