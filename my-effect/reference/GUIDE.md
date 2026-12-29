# Devices

Our own effects, the Chord and Arpeggiator MIDI effects, the Sampler, the Granular and the Synth. `src/` holds the source and a description of each, `built/` the
device files that the engine includes. Commit both. After a change run
`pnpm run devices` in `studio/app`. The quality gate fails when they differ.

The source is [AssemblyScript](https://www.assemblyscript.org), which reads like
TypeScript. `src/device.ts` holds what every device shares, `src/instrument.ts` what instruments add and `src/notes.ts` what MIDI effects add. A device brings its own
maths, so it gives the same samples on every computer.
ADR 0125 explains why.

## What a device file holds

One WebAssembly file with the program and three named parts in JSON.
ADR 0127 explains the choice.

| Part           | Contents                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------- |
| `phase.device` | The description, as in `src/filter.json`.                                                |
| `phase.help`   | A text per language, here from `studio/device-help/`.                                    |
| `phase.source` | The source by file name. Present exactly when `remix` is true. Otherwise it is left out. |

`controls` come in the order in which the program reads them, the main one first. Each has:

| Field                  | Meaning                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `id`                   | Its fixed name in projects. `trim` is taken by Studio's output gain.                                   |
| `label`, `description` | What the producer and the assistant read.                                                              |
| `min`, `max`           | The range in the unit of the control, up to a million either side of zero. `min` is 0 when left out.   |
| `scale`                | `log` divides the knob by ratio, for frequencies and times. `min` is then above 0. Otherwise `linear`. |
| `whole`                | True for a control without values in between. `min` and `max` are then whole too.                      |
| `unit`                 | Such as `%`, `Hz`, `dB`, `ms` or `s`. Studio writes 1000 Hz as 1 kHz and 1000 ms as 1 s.               |
| `choices`              | Names for the values 0, 1 and so on, instead of a range. A project saves the name.                     |
| `initial`              | The starting value.                                                                                    |
| `perNote`              | True when a note can have a value of its own. See [A value per note](#a-value-per-note).               |

`tail` is `decay` when the device still sounds after its input has stopped, otherwise `none`.
`repeat` is the longest silence between two repeats of such a tail, from 0 to 256 sixteenths. Without it
Studio takes 64. An export ends after a longer silence. A sound that never stops, such as noise, makes it 60 seconds longer,
so let that fade when the input stays silent.
A project names the `version` of a device. Studio only plays the version it has, so a
higher number makes older projects lose that device. One of our own effects can get another control
without that, last in the list and named under `ADDED` in `production/format.rs`. Its `initial` has to
sound exactly as before, because older projects take it (ADR 0148).

An effect that listens to another track or pad, such as a compressor that ducks, says in `side` what it does
with that sound. See [Side input](#side-input).

An effect can show one value while it works, such as how far a compressor turns down. It says which in `reading`,
with a `label`, a `description`, a `unit`, a `min` and a `max`. See [A value on the card](#a-value-on-the-card).

A MIDI effect whose notes can go on after their keys, such as one with a Hold control, says `"holds": true`. See [MIDI effects](#midi-effects).

An instrument can bring a short `phrase`, which a producer hears while choosing a track preset with it, before there are any notes
(ADR 0265). Show what makes the sound special, for example short notes and then one that rings:

```json
"phrase": {
  "beats": 8,
  "octave": 3,
  "notes": [
    { "at": 0, "length": 0.5, "degree": 0 },
    { "at": 1.5, "length": 0.5, "degree": 4, "velocity": 80 },
    { "at": 4, "length": 4, "degree": 7 }
  ]
}
```

It starts again after `beats`, from 1 to 32. `at` and `length` count in beats, which are quarter notes. `degree` counts steps of the
scale that the project is in, from its root. In a scale of seven notes, 7 is an octave higher and -1 the step below the root. `octave` says where
the root is, and octave 4 has the A of 440 Hz. `velocity` is 100 when left out. At most 16 notes sound at once. A scene can be shorter than the phrase, so begin
with what counts most. Without a phrase Studio plays one of its own.

`compact` lists the ids of the controls that a compact card shows, in that order. Three to six are easy to read, and without
the list Studio takes the first six. The producer can choose others.

`card` arranges Studio's components on the card, and `screen` opens a full interface beside the rack. See [The card and the full interface](#the-card-and-the-full-interface).

## A device from somebody else

Studio opens an effect, an instrument or a MIDI effect from a file that ends in `.phasedevice` in the Devices folder
(ADR 0135). It is the same file as in `built/` with
another ending, at most 4 MiB. Give it an `id` of its own, for example `mia.level`, and a higher
`version` for each change that you share. Studio counts that itself for a device from `makeDevice` or a
folder below, where a `version` in the description is refused. The project carries the file, so a song keeps
the device that was added. A newer version takes over the settings by the `id` of each control
(ADR 0142), so never rename one. Name the blend of dry and wet `mix`. It then starts at 100 on a return.

## Making one in a folder

**Create effect**, **Create instrument** and **Create MIDI effect** in Studio make a folder in the Devices folder with one of
the examples below, this guide and the shared files (ADR 0168). Studio builds it after each
save and writes the outcome to `build.txt`. `device.json` is the description without the source, and holds the help in `help`.
The program is `main.ts`, which can import other `.ts` files beside it.

The starters are in `starters/`. Their text is the same as the examples, and a test keeps it so.

## Three finished devices

`examples/` in Studio's source holds one finished device of each type, in the form of such a folder. `built/` has the same three as
`.phasedevice` files. They show how the parts of this guide work together. Copy a folder and change its `id` to start from one.

- **Last beat** is an effect. It repeats the end of a bar in slices that get shorter. It follows the place in the song, joins its
  slices without a click and has a card of Studio's parts, a drawing and a full interface.
- **Glass** is an instrument with 16 voices. It takes a voice for a new note when all are busy and lets notes fade after their end.
  Its card starts with a surface for two controls.
- **Stairs** is a MIDI effect. It plays the held notes one by one, on the grid of the song and with its swing. Its card uses only
  Studio's lists, buttons and knobs.

## Making one with an assistant

An assistant reads this guide through `readDevice` and sends the parts to `makeDevice`
(ADR 0136). One source file imports the others and exports the
program. A small one looks like this, with the controls `amount` and `mix`:

```ts
import { audio, controls, Glide, share } from "./device";
export { audioAt, contract, controlsAt, songAt } from "./device";

const glide = new Glide(2);

function aim(): void {
  glide.target[0] = 1 + <f32>controls[0] * <f32>0.1;
  glide.target[1] = share(1);
}
export function delay(): i32 {
  return 0;
}
export function start(rate: f64): void {
  aim();
  glide.settle(rate);
}
export function change(): void {
  aim();
  glide.aim();
}
export function process(frames: i32): void {
  for (let i = 0; i < frames * 2; i++) {
    if (i % 2 == 0 && glide.left > 0) glide.next();
    const drive = unchecked(glide.value[0]);
    const mix = unchecked(glide.value[1]);
    const dry = unchecked(audio[i]);
    const x = dry * drive;
    unchecked((audio[i] = dry + (x / (<f32>1 + abs(x)) - dry) * mix));
  }
}
```

Sound is `f32`, so write a constant beside it as `<f32>0.1`. `Glide` moves a control to its new value, so that a turned knob
doesn't click. A real one also runs a curve like this one through `src/oversample.ts`. AssemblyScript has no garbage collector here: make every array
once, outside `process`.

### An instrument

An instrument gives the parts the `type` `instrument` and comes into a song through `setInstrument`, on a melodic
track or on a pad of a drum kit. A hit on a pad plays pitch 60 and holds it for a sixteenth, unless the hit has a length of its own.
This small one plays one soft sine at a time, with the control `release` in seconds:

```ts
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
```

A real one keeps a fixed number of voices, so that chords sound, and starts a new note without a jump in the one before.
Every note has a number of its own, and ends with the `noteOff` that has the same one. Two notes can have the same pitch at the same time, so never go by that.
Every note has to end after its `noteOff`, within half a minute, and name its pitch in `pitches` while it sounds.
Between two notes `start` can come again, when a control changed in silence.

An instrument that plays a recording says `"recording": true` in its description. Its card then has a button to choose a sound
and takes a dropped file, on a pad, in a layer and on a melodic track. On a track the recording can be absent, so be silent when
its length is 0. A note keeps the recording that it started with, also when the producer chooses another one. Keep the three
values of `soundAt` with each note in `noteOn`, and read the audio with `phase.read`, described below. `src/granular.ts` shows it at work.

### An effect with a recording

An effect that uses a recording, such as a room or the noise of a tape, says `"recording": true` too. Its card then has the same
button and takes a dropped file, wherever the effect stands. `src/recording.ts` has what it needs. This one lays the recording
under the sound, with the control `amount` in percent:

```ts
import { audio, controls, song } from "./device";
import { heard, length, pace, places, read } from "./recording";
export { audioAt, contract, controlsAt, songAt } from "./device";
export { soundAt } from "./recording";

let rate: f64 = 48000;

export function delay(): i32 {
  return 0;
}
export function prepare(rate: f64): void {}
export function start(hertz: f64): void {
  rate = hertz;
}
export function change(): void {}
export function process(frames: i32): void {
  if (length() == 0) return;
  const level = <f32>(controls[0] / 100);
  const speed = pace(rate);
  const loop = <f64>length();
  const from = Math.round((song[1] * 60 * rate) / song[0]);
  for (let i = 0; i < frames; i++) {
    const at = (from + i) * speed;
    places[i] = at - Math.floor(at / loop) * loop;
  }
  read(speed, frames);
  for (let i = 0; i < frames * 2; i++) audio[i] += heard[i] * level;
}
```

- `prepare(rate)` comes once, before the first `start`, and the recording is there from then on. Prepare in it what takes more work
  than `start` has, such as the spectra of a room. Make large arrays there too, because clearing them counts as work. `copy` reads any part of the recording at the rate of the song.
- The recording never changes while the program runs. When the producer chooses another one, Studio starts the device
  anew and joins the two.
- Without a recording `length()` is 0. Let the sound through then, or do what makes sense without it.
- `pace(rate)` is how far one frame of the song goes in the recording. Multiply it to play faster and higher.
- The delay may not depend on the recording. Neither may what the device does depend on when it was put in the song.
- `trials/room.ts` puts the sound in a recorded room of at most half a second.

ADR 0266 explains the choices.

### A MIDI effect

A MIDI effect has the `type` `midi`. It gets the notes of a track and gives other notes to the instrument. `addInsert` puts it before the
instrument of a melodic track. This one adds the octave above, with the control `octave` in percent for how hard:

```ts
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
```

Give every note that you play a number of your own, any number that no other of your notes has, and end it by that number. Here each key makes two, so
they get twice its number and the one after. End what you started, and not what the controls say now: a knob can turn while a note is held. `src/chord.ts` keeps
the notes of each held key for that. `another()` in `src/notes.ts` gives a new number when the keys don't lead to one. To play later than the key, count frames in `process` and call `play` with the frame in that block.

### A value per note

The producer can draw a value of a control for each note, in the lane below the piano roll and the drum grid. A note with a value of its own keeps
it while it sounds, also when the knob or a macro turns. Any other note follows the knob, also while it sounds. Say `"perNote": true` with each
control of an instrument or a MIDI effect for which that makes sense. An effect gets no notes, so it can't have one. Leave it out for what
belongs to the whole device, such as the number of voices.

Such a device exports `ownAt` beside `noteAt`. Both come from `src/own.ts`, and `instrument.ts` and `notes.ts` pass them on. Right before each `noteOn`, `note[i]` has control `i` as this note hears
it and `own[i]` is 1 when that is a value of its own, else 0. A MIDI effect that only decides something when a note starts reads `note`, like the one above.

For what goes on during a note, give each voice a `NoteControls`, as the instrument above does. Call `take()` in `noteOn` and
`at(i)` wherever you would read `controls[i]`. When one voice goes on with another note, move to its values without a jump. `Apart` in the
same file does that in 20 ms, and `src/synth.ts` shows it.

A note that a MIDI effect plays brings the values of the note that it came from to every device behind it. In `noteOn` and `noteOff` that is the note of that call. When you play later,
in `process`, first call `comesFrom(number)` from `src/notes.ts` with the number of that note, as `src/arpeggiator.ts` does. Without it the new note follows the knobs.
ADR 0264 explains the choices.

## What a program offers

A program imports nothing, except that an instrument or an effect may read recordings and a MIDI effect plays notes and says where they come from. It exports its `memory` and these functions:

| Function          | Meaning                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------- |
| `contract()`      | The version of these agreements, now 2.                                                 |
| `delay()`         | How many frames later the sound comes out than it went in, from 0 to 16,384. See below. |
| `audioAt()`       | Where the sound lies: 512 frames of 32-bit left and right in turns.                     |
| `controlsAt()`    | Where Studio puts up to 64 control values, 64-bit.                                      |
| `songAt()`        | Where Studio puts 16 facts about the song, 64-bit. [See below](#the-song).              |
| `start(rate)`     | Begin from silence with every control in its place. Can come again.                     |
| `change()`        | Controls or tempo changed while sounding. Move there without a click.                   |
| `process(frames)` | Replace the sound in the buffer, 1 to 512 frames.                                       |

Studio writes the controls and the song before `start` and `change`, and the song
again before every `process`. The result
may not depend on how the sound is cut into blocks.

Studio itself takes care of the output gain, on and off, the meters and parallel chains.

### A recording

An effect with `"recording": true` also exports these. An instrument has [`soundAt` too](#instruments), but no `prepare`.

| Function        | Meaning                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------- |
| `soundAt()`     | Where Studio puts the recording, 4 values, 64-bit: its number, length in frames and rate, then 0. Length 0 is none. |
| `prepare(rate)` | Prepare what the device needs of its recording. Comes once, before the first `start`.                               |

It may import `phase.read`, [as an instrument does](#instruments). Pass -1 as the voice.

### Side input

A device with a text in `side` also exports `sideAt()`, where Studio puts the sound of another strip in the
form of `audioAt()`. Import `side` from `src/side.ts` and export its `sideAt`. A device without the text may not export it.

The producer chooses the track or pad, on the card of the device. Studio takes that sound after its effects and before
its fader, mute and solo, so a silent kick still ducks the bass. It arrives on the same frame as the input of
the device, whatever takes time on either way. Without a choice the device finds its own input there. When the chosen strip
has been removed, it finds silence. The device may only read it. An instrument has no side input.
ADR 0147 explains the choices.

### A value on the card

A device with a `reading` also exports `readingAt()`, the place of one `f64`. Import `show` from `src/reading.ts`, export its
`readingAt` and call `show(value)` in every `process`. A device without the description may not export it.

```json
"reading": { "label": "Gain reduction", "description": "How far it turns down.", "unit": "dB", "min": -30, "max": 0 }
```

Zero is a device at rest and has to lie in the range. Give the value that was farthest from zero in the frames of
this call. The card shows the farthest one since it last looked, together with the sound that is heard. The value is only
for the eye. It isn't saved, and an instrument has none.
ADR 0158 explains the choices.

### Delay

`delay()` counts only what the device needs to do its work, such as looking ahead or
a filter that treats every pitch alike. An echo is music and doesn't count. Studio
makes everything beside the device wait equally long. The program delays its own dry sound by the same number, so with
dry/wet at 0 its output is its input, exactly that many frames later.

Studio asks for it after `start(rate)`, so it can be another number at each project rate. A device that looks 5 ms ahead returns
`<i32>Math.round(0.005 * rate)`. Neither a control nor the tempo may change it. It can be at most 16,384 frames, which is 341 ms at 48 kHz and 42 ms at 384 kHz.
A song refuses a device or a row of them that takes longer at its project rate.

### Overtones

A device that bends the sound makes overtones, and those above half the project rate come
back as false tones. `src/oversample.ts` runs a part of a device at twice the rate and
removes them on the way back. The Saturator and the Filter use it. Its `clean` keeps sound
near zero out of the filters, which would make the processor many times slower.

### Instruments

A file of `type` `instrument` gets no sound but notes. Its program also exports:

| Function                                | Meaning                                                                                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `noteAt()`                              | Where Studio puts the control values as the next note hears them, with the note's own. 64 values, 64-bit.                                                                                                    |
| `ownAt()`                               | Where Studio puts a 1 for each of those that the note has of its own, else 0. Needed with `perNote`.                                                                                                         |
| `soundAt()`                             | Where Studio puts the recording for the next note, 4 values, 64-bit: its number, length in frames and rate, then 0. The length is 0 without one.                                                             |
| `noteOn(number, pitch, velocity, held)` | Start a note. No other note of this instrument ever has the same number. A pad always plays its recording at 60. Velocity runs from 1 to 127. A held note waits for its `noteOff`, any other ends by itself. |
| `noteOff(number, pitch)`                | Let go of the held note with this number. It comes once, and never after `choke` or `start`.                                                                                                                 |
| `choke()`                               | Fade out everything within a few milliseconds.                                                                                                                                                               |
| `sounding()`                            | How many notes sounded at the end of the last block.                                                                                                                                                         |
| `ringing()`                             | Leave it out if nothing rings on after the notes. 1 while it still sounds without a note, such as an echo inside it, also in the silence between two repeats. Otherwise 0.                                   |
| `pitchesAt()`                           | Where the program puts the pitches of those notes, 64 values, 64-bit.                                                                                                                                        |

Notes come between two calls of `process`, exactly on their frame. An instrument has to state a delay of 0 (issue 405).

Studio stops an instrument when both `sounding()` and `ringing()` give 0, so without `ringing()` an echo inside it is cut off. A
performance goes on in the export until then, for at most 60 seconds. Everything has to fall silent within half a minute after the
last note, and what rings within a second after `choke()`. ADR 0206 explains the choices.

An instrument may import one function, `phase.read(voice, sound, start, end, speed, places, heard, frames)`.
Studio then reads a part of a recording at the places that the program lists, 64-bit and counted from `start`,
and writes left and right to `heard`. Places outside the part are silent. `speed` says how
fast the places move, so that Studio can keep out false tones. Below zero, the places count
from the end and the sound runs backwards. Studio shows the places of
voices 0 and 1 in the waveform. A program can use the number of a recording for as long as it
reads it in every block. `src/phase.ts` names this function.

### The song

- `song[0]` is the tempo in BPM.
- `song[1]` is the number of beats since Play at the first frame of the block. It is 0
  before the first block, and below 0 while a device ahead in the rack still
  takes its time. After Resume and in an export it says the same
  as during playback, so anything that moves by itself has to follow it.
  Work it out for each block and never count along. It may start anywhere, also when a device
  joins a song that plays. In `noteOn` and `noteOff` it is the place of that note.
  Don't read it in `start`, `change` or `choke`. For a key or pad that the producer plays, it counts from that press.
  Round it to whole frames with `Math.round(song[1] * 60 * rate / song[0])` before you compare it with a beat.
- `song[2]` is the bar, counted from 0 at Play, and `song[3]` the quarter notes since that bar began. Round it like `song[1]`.
- `song[4]` and `song[5]` are the meter, above and below the line, so 7 and 8 in 7/8. A beat of the meter
  takes `4 / song[5]` quarter notes.
- `song[6]` has the accents of the bar, one bit for each beat of the meter, as the click plays them. The first beat is always one.
- `song[7]` is the swing, from 50 to 75. At 50 all sixteenths are equally long. Above it, every second one starts later, at that
  percentage of the two together.
- `song[8]` belongs to the device itself, a whole number below 2^32 that `chance` uses. It stays the same in the song and in every export.
  A copy of the device has another one.
- `song[9]` is the root of the key, in semitones above C, and `song[10]` has its notes, one bit for each from C. When `song[10]` is 0
  the producer chose no key.
- `song[11]` has the notes of the chord in the same way, `song[12]` the pitch of its lowest note and `song[13]` its most likely root. The root
  is a guess, because C6 and Am7 have the same notes. When `song[11]` is 0 there is no chord. The producer chooses the track that has the
  chords. One stays until the next begins, also through a rest. `among(song[11], pitch)` in `src/song.ts` says whether a pitch belongs to it.
- The rest are 0 and reserved.

The bar and the meter are those of the Session, also when a clip counts its own. A track and its pads get the swing of the clip that plays
there. A return and Master get that of the project. Everything belongs to the sound or the note that the device
gets, so behind a device that takes time it arrives later too. Studio starts a new block where one of
these facts changes, so within a block only the places in `song[1]` and `song[3]` move on.
Read `song[1]` to `song[7]` and `song[9]` to `song[13]` where you handle sound or notes. In `start`, `change` and `choke` they can still be empty
or those of the last block. `song[8]` is always there.

A clip can lie up to a frame beside `song[1]`, for instance after a change of tempo, and never beside `song[3]`. When a device has to start
exactly with the notes of a clip, let it follow `onGrid()` in `src/song.ts`. That is `song[1]`, put right by the bar.

`src/song.ts` has names for them, `accented(beat)` and `chance(step)`. A device has no other source of chance.
This one leaves out about a third of the sixteenths, and always the same ones:

```ts
import { chance } from "./song";
const step = Math.floor(song[1] * 4 + 1e-6);
const plays = chance(step) >= 0.33;
```

ADR 0205 explains the choices.

### MIDI effects

A file of `type` `midi` hears no sound, so it has no `audioAt`. Its program also exports:

| Function                          | Meaning                                                                                                   |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `noteOn(number, pitch, velocity)` | A note starts. No other note that this device gets ever has the same number. Velocity runs from 1 to 127. |
| `noteOff(number, pitch)`          | The note with this number ends.                                                                           |
| `choke()`                         | Forget every note, held or still to come. Studio has already ended what sounds.                           |
| `noteAt()` and `ownAt()`          | The same as for an instrument. Leave them out when no control is `perNote`.                               |

It plays with the function `phase.note(frame, number, pitch, velocity)`, which it imports. Velocity 0 ends the note with that number.
`play` and `stop` in `src/notes.ts` call it. Notes come between two calls of `process`, exactly on their
frame, and what is played there has frame 0. Within a block the frames may not go back. Each call takes 100 instructions. A device may have
4,096 notes sounding and start as many on one frame. Playing a number that still sounds ends that note first, and an
end without a note does nothing. The device behind it gets other numbers, which Studio gives.
A pitch outside 0 to 127 is left out, and so is one below the lowest key of a track with pads. End every note
within half a minute after the last `noteOff`, unless the description says `"holds": true`. Studio ends held notes at Stop, when another clip
or none plays, and at the end of an export. It then calls `choke()`, after which nothing may start until the next `noteOn`. A clip that comes round doesn't end them. When a
Hold control is turned off, end what no key holds in the next `process`. What is played in `start`, `change` or `choke` counts for nothing. State a delay of 0. It has no side input and no `reading`.
ADR 0163 explains the choices, and ADR 0203 the numbers.

## The card and the full interface

A device has two faces. Think of a plugin: the **card** in the rack is a small control surface with what the producer
reaches for while playing. The **screen** is the full interface, which opens beside the rack when the idea needs more room.

**Build both from Studio's components.** They follow the theme and the colour of the track, and they bring what is easy to forget:
typing a value, fine moves with Shift, the keyboard, macros, Undo, help and the cursor of an assistant. Draw something
yourself where no component does the job, such as the shape of an echo or a picture that moves with the sound. You may
draw everything, but begin with the components and leave them only for a reason that the producer will notice.

Without `card` Studio arranges the controls by itself, which is fine for a device with a few of them. Otherwise list the parts:

```json
"card": {
  "large": [
    { "type": "group", "label": "Tone" },
    { "type": "surface", "controls": ["tone", "amount"], "width": 200 },
    { "type": "knob", "controls": ["amount"] },
    { "type": "buttons", "controls": ["shape"] }
  ],
  "small": [{ "type": "surface", "controls": ["tone", "amount"], "width": 120 }]
}
```

`large` is the open card and `small` the compact one. Leave one out and Studio fills it in. The parts are:

| `type`     | What it shows                                                      | `controls`                            |
| ---------- | ------------------------------------------------------------------ | ------------------------------------- |
| `knob`     | A knob with its value                                              | One without choices                   |
| `list`     | The choices in a menu                                              | One with choices                      |
| `buttons`  | The choices beside each other                                      | One with 2 to 6 choices               |
| `switch`   | A button that is on or off                                         | One with two choices, or whole 0 to 1 |
| `surface`  | Two controls in one drag, the first sideways and the second upward | Two without choices                   |
| `spectrum` | The sound that goes in and comes out, for an effect                | None                                  |
| `value`    | The [value](#a-value-on-the-card) that the device shows            | None                                  |
| `group`    | A `label` for the parts after it                                   | None                                  |
| `drawing`  | What your program [draws](#draw-something-yourself), once per face | Those that it takes the place of      |

- A card has three rows and as many columns as it needs. `surface`, `spectrum` and `drawing` fill all three rows and take a
  `width`, 200 when left out, from 60 to 900 on an open card and to 300 on a compact one.
- An open card always reaches every control. What no part names comes after your parts. Name in `controls` of a
  `drawing` what it turns, so that Studio doesn't show it twice.
- The producer can choose other compact controls, or Studio's own layout in the menu of the card.

A screen says how large it is, from 240 by 120 to 1600 by 1000. Every part then has its place in those units, from the top left:

```json
"screen": {
  "width": 480,
  "height": 240,
  "parts": [
    { "type": "drawing", "x": 0, "y": 0, "width": 480, "height": 180 },
    { "type": "knob", "controls": ["amount"], "x": 20, "y": 190 },
    { "type": "buttons", "controls": ["shape"], "x": 130, "y": 190 }
  ]
}
```

A later part lies on top. A knob, list, buttons, switch, value or group needs 100 by 40. The others say their `width` and `height`, and are
at least 60 by 40. Studio scales the whole. Everything on a screen has to be a control too, because the screen can stay closed.
Without `parts` the screen is one drawing. ADR 0258 explains the choices.

## Draw something yourself

A program with a `drawing` on its card or screen, or a screen without `parts`, also exports:

| Function                | Meaning                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `paint(seconds)`        | Draw everything anew. `seconds` runs from when the drawing opened.                             |
| `pointer(action, x, y)` | `MOVE`, `PRESS`, `RELEASE` or `DOUBLE`, before the next `paint`. A drag can leave the drawing. |
| `pictureAt()`           | Where the picture is, 64-bit: how many numbers, then up to 8,192 of them.                      |
| `movesAt()`             | Where the turned controls are: how many, then a control and a value of each, up to 64.         |
| `factsAt()`             | Where Studio puts what the device hears and shows.                                             |

Import what you need from `src/screen.ts` and export the last three from it. It has a path (`begin`, `moveTo`,
`lineTo`, `curveTo`, `arc`, `box`, `close`), ways to colour it (`fill`, `blend`, `radiate`, `stroke`, `glow`),
`text`, `value` for a control as Studio writes it, `turn` for a control, and `heard`, `sounded`, `shown`, `off`, `bandIn`
and `bandOut` for what happens. A drawing among parts runs from 0 to its own width and height, which is `HIGH` (128) on a card. There
`place()` says where it is, `WINDOW`, `SMALL` or `LARGE`, and `light()` whether Studio is light, so that it fits what is around it. This one turns the first control by dragging up and down.
It is `face.ts`, and the main file passes it on with `export * from "./face"`:

```ts
import { controls } from "./device";
import * as screen from "./screen";
export { pictureAt, movesAt, factsAt } from "./screen";

let held = false;

export function pointer(action: i32, x: f64, y: f64): void {
  if (action == screen.PRESS) held = true;
  if (action == screen.RELEASE) held = false;
  if (held) screen.turn(0, 200 * (1 - (y - 40) / 160));
}

export function paint(seconds: f64): void {
  const top = 200 - 160 * (controls[0] / 200);
  screen.box(0, 0, 480, 240);
  screen.blend(0, 0, 0x1b1530, 1, 0, 240, 0x3a1c4a, 1);
  screen.begin();
  screen.box(200, top, 80, 200 - top, 6);
  screen.glow(0xff7ac6, 12 + 40 * Math.min(1, screen.sounded()));
  screen.fill(0xff7ac6);
  screen.glow(0, 0);
  screen.value(0, 240, 226, 16, 0xffffff, screen.MIDDLE);
}
```

The program runs a second time for the screen, apart from the sound. Nothing that the screen changes in it is
heard, except through `turn`. One `paint` and all calls of `pointer` before it get 10,000,000 instructions together. Memory is never given back, so
never make a string, array or object in `paint`. A picture has to be drawn in time too: every fill, line and text costs as much as the
parts of its path, one that glows 1,000 more, and all of them together at most 20,000. Text can hold any letter and sign that can be seen, but none that controls
something or turns the text around. Studio stops a
screen that breaks a rule and offers to open it again. The sound goes on.
A drawing on a card that breaks gives its controls back.
ADR 0164 explains the choices.

## Limits

- 5,000 instructions a frame, or 16,000 for an instrument, which runs once for all its voices. And 40 times the project rate for `start` or `change`, counted as at least 48 kHz.
  What a block leaves over stays for the next one, up to that same 40 times the rate. That is where a move of many
  controls, a chord on one frame and the work before the first frame of a short block find room. `noteOn`, `noteOff`, `choke`, `sounding` and `ringing` get nothing of their own and take
  from what is left. Every copied byte counts as one. Counting
  instructions instead of time stops a program at the same place on every computer. A device that always takes a
  little more than its share is refused, although what it saved would carry it for a while.
- Slow instructions count for more: 2 for `floor`, `ceil`, `trunc`, `nearest`, a call, and a division of `i32`. 3 for `min` and `max` of SIMD
  lanes, and a division or `sqrt` of `f32`. 4 for a division or `sqrt` of `f64`, and 5 for two of those at once or a division of
  `i64`. So divide once, keep the result and multiply.
- `makeDevice` gives `corePercent`: the part of one processor core that the device takes on this computer, an instrument with
  16 notes. Stay below 10 where you can, because a song has many devices. Over 50 Studio warns the producer while it plays, but never stops
  the sound for it. Two things take far more time than their count says. Reads all over a large memory are slow, so
  read frames that lie beside each other. And numbers near 1e-310 are slow, or 1e-40 for `f32`, which every fading tail gets to. Turn
  what is below 1e-20 into 0, as `reverb.ts` does.
- 128 KiB of code, in at most 2,000 functions, with 16 KiB and 1,000 variables in one, because a large one takes long to translate. Our largest
  device has 23 KiB.
- Help in at most 16 languages, 4 KiB each.
- Reading a recording has its own 16,000 a frame, and only during `process`. A read takes half the
  width of the kernel for each frame, plus 16. That is 48 at the original pitch or below, and more in
  step with the speed above it. An effect may read 4,000 a frame in `process`, and save up to 512 frames of that for later. In `prepare` it has 400 for each frame
  of the recording, and 200 million instructions plus 1,000 for each of those frames. A recording for an effect lasts at most 30 seconds.
- 64 MB in one memory, or 16 MB and 32 seconds of stereo sound at the project rate if that is more. So two bars of 4/4 at 20 BPM fit at
  every rate. Clearing a ring that long takes more work than `start` has. Count how much you have written instead, and treat the rest as silence, as
  `trials/two-bars.ts` does. `trials/sixteen-voices.ts` shows how much a synth can do. And one table of 10,000 entries. A device from somebody else gets no more
  than it takes when it starts at the project rate, 20 BPM and its starting values. Claim all of it in
  `start`, whatever the controls say.
- Every sample has to be a number between -1,000,000 and 1,000,000, which is 120 dB above full scale. Only a device that
  itself heard more than 1,000 in the last 30 seconds may go beyond. Studio then keeps its sound within the limit.

A program that breaks one of these is silent until Play or an edit starts it again. Studio names
it meanwhile and stops any export (ADR 0134).

The sign of a number that is "not a number" can differ between processors. Never
read its bits.
