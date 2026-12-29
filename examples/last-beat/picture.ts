// Draws the slices as they shrink, and lights up the one that sounds.
// The components around it do the turning.
import { controls } from "./device";
import * as screen from "./screen";
import { slice, SHORTEST } from "./slices";
export { factsAt, movesAt, pictureAt } from "./screen";

export function pointer(action: i32, x: f64, y: f64): void {}

export function paint(seconds: f64): void {
  const place = screen.place();
  const wide: f64 =
    place == screen.WINDOW ? 520 : place == screen.LARGE ? 200 : 120;
  const high: f64 = place == screen.WINDOW ? 200 : screen.HIGH;
  const colour = screen.light() ? 0x3d5a80 : 0x9cc9ff;
  const long = <f64>(1 << (<i32>controls[2]));
  const whole = slice();
  const shorter = 1 - controls[0] / 100;
  const playing = screen.shown() / 100;
  let size = whole;
  let lit = false;
  for (let at = 0.0; at < long - 1e-6;) {
    const end = Math.min(at + size, long);
    const x = 4 + ((wide - 8) * at) / long;
    const width = ((wide - 8) * (end - at)) / long;
    const share = size / whole;
    const height = (high - 16) * (0.25 + 0.75 * share);
    // The first one is the sound itself, the others repeat it.
    const now = !lit && at > 0 && playing > 0 && share <= playing + 1e-3;
    lit = lit || now;
    screen.begin();
    screen.box(
      x,
      high - 8 - height,
      Math.max(1, width - 2),
      height,
      Math.min(3, width / 4),
    );
    screen.fill(colour, now ? 1 : at == 0 ? 0.65 : 0.35);
    at += size;
    size = Math.max(size * shorter, SHORTEST);
  }
}
