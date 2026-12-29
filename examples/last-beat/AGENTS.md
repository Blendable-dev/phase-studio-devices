# A device for Phase Studio

This folder is one device. Studio watches it: when you save `device.json` or a `.ts` file here,
it builds the device again and offers it under Insert device. The producer decides
where it plays.

- `device.json` describes the device: its name, type, controls and help. `type` is `effect`, `instrument` or `midi`.
- `card` in `device.json` arranges Studio's components on the card, a small control surface in the rack. `screen` is the full
  interface that opens beside it, for a device that needs one. Build both from the components in the guide first. Draw
  something yourself only where no component does the job.
- `phrase` in `device.json` is a short melody for an instrument. Producers hear it when they try a preset with the instrument.
- `main.ts` is the program, in AssemblyScript. It may import other `.ts` files in this folder.
- `build.txt` says what became of the last build. Read it after every save, a few seconds
  later. When something is wrong, the last version that worked keeps playing.
- `reference/GUIDE.md` has every rule, with examples. Read it before you change the program.
  The files beside it are what `"./device"` and the like import. Don't copy or change them.

To hear a change, open Devices in Studio, open the menu of the device on its card and choose the update.
Keep the `id` and the ids of controls once a song uses the device.
Keep as file in the same menu makes one file to share. Nothing here is uploaded.

Start with the music. The Skill `soundbin-device` in `.claude/skills` and `.agents/skills` is about
inventing a device together. When Studio's own tools are connected (`readDevice`, `makeDevice`),
use them to look at the song, and these files for the source.
