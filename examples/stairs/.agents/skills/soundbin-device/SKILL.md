---
name: soundbin-device
description: Invent, build and refine an audio effect, instrument or MIDI effect for Phase Studio together with a producer. Use for a new device idea or inside a device folder that Studio made.
---

# Make a device for Phase Studio together

## Find the musical idea

Begin with one question in the producer's own words. If they say the hi-hats feel stiff, ask what they want to feel
between the hits. Ask one thing at a time and don't ask what they already told you. If they have a clear design, go
straight to the choice that is left.

Then offer a few contrasting directions, one of them unexpected. For each, say what they would hear and what the most
interesting knob does. Let them combine or reject. Wait for a choice before you write code, unless they already made one.

Pick the type that the idea needs, also when they named another:

- An effect changes incoming sound.
- An instrument turns notes into sound.
- A MIDI effect changes notes before the instrument plays them.

## Build it

There are two ways, with the same rules and the same checks:

- **In a folder that Studio made.** Read `AGENTS.md` and `reference/GUIDE.md` there. Change `main.ts` and `device.json`,
  then read `build.txt` after a few seconds. The folder already holds a device that works.
- **Through Studio's tools.** Call `readDevice` for the guide and `makeDevice` with the parts. The answer says what is
  wrong. Read [Using Studio's tools](references/studio-mcp.md) first.

Without either, write a short brief: the goal, the type, the controls and a listening test. The producer can choose Create
effect, Create instrument or Create MIDI effect in Studio and continue there.

Use only what the guide describes. A device has no files, network, clock or randomness of its own.

- Start with one audible gesture and as few controls as it needs. Put the main one first.
- Name controls by what the producer hears. Give each a real unit and a range that is useful from end to end.
- Let nothing jump. Glide levels and other controls as the guide shows.
- Write help in English, and in Dutch when you can: what it does, and what to try first.
- `compact` names the three to six controls that matter most.
- Give an instrument a `phrase` that shows what is special about it. A producer hears it before there are any notes.
- The card in the rack is a small control surface. Put there what the producer reaches for while playing.
- A full interface that opens beside the rack is optional, for an idea that needs the room. Everything on it also needs a control.
- Build both from Studio's components, such as knobs, buttons, a surface for two controls and a spectrum. Draw something
  yourself only where no component does the job, and say to the producer why it needs a drawing.

## Listen and change

Say what to listen for in a loop that the producer chooses. Compare with the device bypassed, at a similar level. For an
instrument, try a short note, a held note and a chord. For a MIDI effect, stop in the middle of a phrase.

Change one thing at a time and ask what to keep. When a song already uses the device, keep its `id` and the ids of its
controls. Studio gives each saved change its `version`, so leave that out of `device.json` and out of a `makeDevice` draft.

Say which checks you ran and which sounds the producer confirmed. A build that works says nothing about how it sounds.

Keep project audio, other files and paths private. Never publish or send a device. The producer shares it.
