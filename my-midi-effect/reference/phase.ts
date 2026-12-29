// What Studio does for a device: `read` for an instrument and `note` for a MIDI
// effect. The compiler names an import after its
// file and function, here `phase` and `read`, `note` or `origin`.

/**
 * Read a part of a recording at any place between its frames. Outside the part
 * is silence. `speed` is how fast the places move, so that a sound played
 * faster gets no false tones. Below zero the places count from the end and the
 * sound runs backwards. Studio shows the places of voices 0 and 1 in the
 * waveform. Use -1 for one that it should not show.
 */
export declare function read(
  voice: i32,
  sound: i32,
  start: i32,
  end: i32,
  speed: f64,
  places: usize,
  heard: usize,
  frames: i32,
): void;

/**
 * Play or end a note of a MIDI effect. `notes.ts` has the friendlier `play` and
 * `stop` for this.
 */
export declare function note(
  frame: i32,
  number: f64,
  pitch: f64,
  velocity: f64,
): void;

/**
 * Say from which note the next ones of a MIDI effect come. They get the values that it
 * has of its own for the devices after this one. `notes.ts` calls this `comesFrom`.
 */
export declare function origin(number: f64): void;
