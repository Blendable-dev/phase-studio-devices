// One value that a device shows while it works, such as how far it turns down.

const value = new StaticArray<f64>(1);

/** Say in every call of `process` what the value was, at its farthest from
 * zero in these frames. It never changes the sound. */
export function show(farthest: f64): void {
  unchecked((value[0] = farthest));
}

export function readingAt(): usize {
  return changetype<usize>(value);
}
