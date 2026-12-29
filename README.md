# Devices for Phase Studio

Start here to make your own effect, instrument or MIDI effect for Phase Studio. You can write it by hand or together with an AI
assistant. Everything runs on your own computer, and nothing is uploaded.

## Start a device

1. Choose a folder: [my-effect](my-effect), [my-instrument](my-instrument) or [my-midi-effect](my-midi-effect).
2. Copy it into Studio's Devices folder. Studio builds it and offers it where you add a device.
3. Change `id`, `name` and `maker` in `device.json` before you use it in a song. The `id` stays the same from then on.
4. Change `main.ts` and save. Studio builds it again, and `build.txt` says what became of it. The last version that worked keeps
   playing until you choose the update on the card.

**Create effect**, **Create instrument** and **Create MIDI effect** in Studio make the same folders with your own name filled in.

## Work with an assistant

Open the folder of your device in your assistant and paste the text of [PROMPT.md](PROMPT.md). Every folder has instructions for assistants
in `AGENTS.md` and a Skill for inventing a device together. Begin with a sound that you would like to hear.

## Learn from finished devices

| Device                          | Type        | What it shows                                                                    |
| ------------------------------- | ----------- | -------------------------------------------------------------------------------- |
| [Last beat](examples/last-beat) | Effect      | Follows the song, joins sounds without a click, and has a drawing and an overlay |
| [Glass](examples/glass)         | Instrument  | Plays 16 voices, brings its own melody and has a surface for two controls        |
| [Stairs](examples/stairs)       | MIDI effect | Turns held notes into steps on the grid, with the swing of the song              |

To change one, copy its folder and give it an `id` and a name of its own. Name the device that you started from in its help.

## The guide

`reference/GUIDE.md` in every folder has all the rules, with examples. Build the card of your device from Studio's components first: knobs,
buttons, lists, surfaces and displays. A device can also open a full interface, with the same components and drawings of its own.

## Share it

Choose Keep as file in the menu of the device. That makes one `.phasedevice` file, which another producer can put in their Devices folder.
`remix` in `device.json` says whether the source goes along.

## Licence

Everything here is under [MIT No Attribution](LICENSE). You may use, change, share and sell what you make from it, without naming us.
