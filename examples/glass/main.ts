// A small synth. In each voice one sine bends the phase of another, which gives
// overtones that fade together with the note.
import { BLOCK, Glide, audio, controls } from "./device";
import { note, pitches } from "./instrument";
export { audioAt, contract, controlsAt, songAt } from "./device";
export { noteAt, pitchesAt, soundAt } from "./instrument";

const BRIGHT = 0,
  SHAPE = 1,
  ATTACK = 2,
  DECAY = 3,
  SUSTAIN = 4,
  RELEASE = 5;
const VOICES = 16;
/** A fade ends at -60 dB, and a voice is free below -80. */
const FADED = 6.907755,
  SILENT = 0.0001;
/** The hardest note, so that a chord has room. */
const LOUD = 0.25;

let rate: f64 = 48000;
let count: f64 = 0;
const glide = new Glide(1);
/** How bright each frame of this block is. */
const brightness = new StaticArray<f64>(BLOCK);
/** What is left after one frame of the way to another loudness. */
let nearer: f64 = 0;

/** What is left of a level after one frame, when it fades in `seconds`. */
function fading(seconds: f64): f64 {
  return Math.exp(-FADED / (seconds * rate));
}

class Voice {
  number: f64 = -1;
  /** When it started, to find the oldest. */
  since: f64 = 0;
  pitch: f64 = 0;
  loud: f64 = 0;
  hard: f64 = 0;
  /** How far the phase bends at full level. Below 0 it has yet to begin. */
  deep: f64 = -1;
  level: f64 = 0;
  rising: bool = false;
  held: bool = false;
  turn: f64 = 0;
  bend: f64 = 0;
  speed: f64 = 0;
  ratio: f64 = 1;
  /** The most overtones that stay below half the rate. */
  most: f64 = 0;
  up: f64 = 0;
  decay: f64 = 0;
  sustain: f64 = 0;
  release: f64 = 0;

  begin(number: f64, pitch: f64, velocity: f64, held: bool): void {
    this.number = number;
    this.since = ++count;
    this.pitch = pitch;
    this.hard = velocity / 127;
    // `note` has the controls of this very note, with the values that the
    // producer gave it alone.
    const shape = <i32>note[SHAPE];
    this.ratio = shape == 0 ? 1 : shape == 1 ? 2 : 3.5;
    const hz = 440 * Math.pow(2, (pitch - 69) / 12);
    this.speed = hz / rate;
    this.most = Math.max(0, (0.5 / this.speed - 1) / this.ratio - 1);
    this.up = 1 / (note[ATTACK] * rate);
    this.decay = fading(note[DECAY]);
    this.sustain = note[SUSTAIN] / 100;
    this.release = fading(note[RELEASE]);
    // A voice that still sounds goes on from its level and its place in the
    // wave, so that it doesn't click.
    if (this.level == 0) {
      this.turn = this.bend = 0;
      this.loud = this.hard * LOUD;
      this.deep = -1;
    }
    this.rising = true;
    this.held = held;
  }

  free(): bool {
    return !this.rising && this.level == 0;
  }

  add(frames: i32): void {
    const loud = this.hard * LOUD;
    const bright = 0.4 + 0.6 * this.hard;
    for (let i = 0; i < frames; i++) {
      if (this.rising) {
        this.level += this.up;
        if (this.level >= 1) {
          this.level = 1;
          this.rising = false;
        }
      } else if (this.held) {
        this.level = this.sustain + (this.level - this.sustain) * this.decay;
      } else {
        this.level *= this.release;
      }
      if (!this.rising && this.level < SILENT) {
        this.level = 0;
        return;
      }
      this.loud = loud + (this.loud - loud) * nearer;
      const deep = Math.min(this.most, unchecked(brightness[i]) * bright);
      // Another note in this voice may be much softer or higher.
      if (this.deep < 0) this.deep = deep;
      else this.deep = deep + (this.deep - deep) * nearer;
      const bend = Math.sin(2 * Math.PI * this.bend) * this.deep * this.level;
      const x = <f32>(
        (Math.sin(2 * Math.PI * this.turn + bend) * this.level * this.loud)
      );
      unchecked((audio[2 * i] += x));
      unchecked((audio[2 * i + 1] += x));
      this.turn += this.speed;
      this.turn -= Math.floor(this.turn);
      this.bend += this.speed * this.ratio;
      this.bend -= Math.floor(this.bend);
    }
  }
}

const voices = new StaticArray<Voice>(VOICES);
for (let i = 0; i < VOICES; i++) voices[i] = new Voice();

function aim(): void {
  glide.target[0] = <f32>(controls[BRIGHT] * 0.05);
}
export function delay(): i32 {
  return 0;
}
export function start(at: f64): void {
  rate = at;
  count = 0;
  nearer = fading(0.01);
  for (let i = 0; i < VOICES; i++) {
    voices[i].level = voices[i].loud = 0;
    voices[i].rising = voices[i].held = false;
  }
  aim();
  glide.settle(rate);
}
export function change(): void {
  aim();
  glide.aim();
}

export function noteOn(
  number: f64,
  pitch: f64,
  velocity: f64,
  held: i32,
): void {
  // A free voice, or else the oldest, first among those that were let go.
  let best = voices[0];
  let least = Infinity;
  for (let i = 0; i < VOICES; i++) {
    const voice = voices[i];
    const cost = voice.free() ? 0 : voice.since + (voice.held ? 1e12 : 0);
    if (cost < least) {
      least = cost;
      best = voice;
    }
  }
  best.begin(number, pitch, velocity, held != 0);
}

export function noteOff(number: f64, pitch: f64): void {
  for (let i = 0; i < VOICES; i++) {
    if (voices[i].number == number) {
      // Also in the middle of the attack.
      voices[i].held = voices[i].rising = false;
    }
  }
}

/** Everything fades out within 5 ms. */
export function choke(): void {
  for (let i = 0; i < VOICES; i++) {
    const voice = voices[i];
    voice.held = voice.rising = false;
    voice.release = fading(0.005);
  }
}

export function sounding(): i32 {
  let found = 0;
  for (let i = 0; i < VOICES; i++) {
    if (!voices[i].free()) pitches[found++] = voices[i].pitch;
  }
  return found;
}

export function process(frames: i32): void {
  memory.fill(changetype<usize>(audio), 0, <usize>frames * 8);
  for (let i = 0; i < frames; i++) {
    if (glide.left > 0) glide.next();
    unchecked((brightness[i] = glide.value[0]));
  }
  for (let i = 0; i < VOICES; i++) {
    if (!voices[i].free()) voices[i].add(frames);
  }
}
