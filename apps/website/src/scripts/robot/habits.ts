// What the robot does by itself: small moves while nobody touches it, and shots that land elsewhere each time.

/** Values over time as [seconds, value], eased from each to the next. */
type Track = readonly (readonly [number, number])[];
export interface Habit { /** Turret, ° off the viewer. */ glance?: Track; /** Body, °; the turret stays on the viewer. */ sway?: Track; /** Driving, m: sideways (mecanum wheels) and ahead. */ x?: Track; z?: Track; /** Intake pressed down, 0 to 1. */ tap?: Track }
export const HABITS: readonly Habit[] = [
  { glance: [[0, 0], [0.4, 40], [1.3, 40], [1.9, -24], [2.8, -24], [3.2, 0], [4, 0]] }, // the last bit is for the wobble to die down
  { x: [[0, 0], [0.5, 0.045], [1.3, 0.045], [1.8, 0]], z: [[0.65, 0], [1.15, 0.05], [1.95, 0.05], [2.45, 0]] },
  { sway: [[0, 0], [0.7, 16], [1.2, 16], [2.1, -9], [2.5, -9], [3.1, 0]] },
  { tap: [[0, 0], [0.12, 1], [0.3, 1], [0.45, 0], [0.6, 0], [0.72, 1], [1.2, 1], [1.4, 0]] },
];
export const lasts = (h: Habit) => Math.max(...Object.values(h).map((track: Track) => track.at(-1)![0]));

const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function valueAt(track: Track | undefined, t: number) {
  if (!track) return 0;
  const i = track.findIndex(([at]) => at > t); if (i < 0) return track.at(-1)![1]; if (!i) return track[0]![1];
  const [t0, a] = track[i - 1]!, [t1, b] = track[i]!;
  return a + (b - a) * smooth((t - t0) / (t1 - t0));
}

/** The turret is heavy: from just before each stop of its track it swings past and back, up to 2°, for about half a second. */
export function wobble(track: Track | undefined, t: number) {
  let sum = 0;
  track?.forEach(([at, to], i) => {
    const x = 7 * (t - at + 0.1), from = i ? track[i - 1]![1] : to;
    if (x > 0) sum += Math.sign(to - from) * 2.2 * x * Math.exp(1 - x) * Math.sin(3.1 * x);
  });
  return sum;
}

/** The turret follows the mouse up to FOLLOW ° to either side, on a spring loose enough to run about 2° past a full swing. */
const FOLLOW = 15, SPRING = 16, DAMPING = 0.55;
export function createFollow() {
  let at = 0, speed = 0;
  return {
    get at() { return at; },
    /** Close enough to the viewer to shoot. */
    get centred() { return Math.abs(at) < 1.5 && Math.abs(speed) < 40; },
    /** `to` from -1 to 1. Returns whether it moved. */
    step(to: number, dt: number) {
      const goal = FOLLOW * Math.min(1, Math.max(-1, to)); if (at === goal && !speed) return false;
      const n = Math.ceil(dt * 240), h = dt / n;
      for (let i = 0; i < n; i++) { speed += (SPRING * SPRING * (goal - at) - 2 * DAMPING * SPRING * speed) * h; at += speed * h; }
      if (Math.abs(goal - at) < 0.02 && Math.abs(speed) < 0.2) { at = goal; speed = 0; }
      return true;
    },
  };
}

/** Another one of `n` than last time. */
export const another = (last: number, n: number) => (last + 1 + Math.floor(Math.random() * (n - 1))) % n;

/** Where the balls hit the screen (left, middle, right; -1…1), how high, and which of the three spots each ball goes to. */
const SPOTS = [-0.6, 0, 0.6], HEIGHTS = [[0.02, 0.02, 0.02], [-0.2, 0, 0.22], [0.22, 0, -0.2], [0.18, -0.16, 0.18]], ORDERS = [[1, 0, 2], [0, 1, 2], [2, 1, 0], [1, 2, 0]];
let height = 0, order = 0;
/** The spots [across, up] the three balls of the next shot hit. */
export function nextHits() {
  height = another(height, HEIGHTS.length); order = another(order, ORDERS.length);
  const aside = (Math.random() - 0.5) * 0.12;
  return ORDERS[order]!.map((spot) => [SPOTS[spot]! + aside, HEIGHTS[height]![spot]! + (Math.random() - 0.5) * 0.06] as const);
}
