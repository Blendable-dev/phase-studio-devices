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
