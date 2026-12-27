// What the robot does by itself: small moves while nobody touches it, and shots that differ from one to the next.

/** Values over time as [seconds, value], eased from each to the next. */
type Track = readonly (readonly [number, number])[];
export interface Habit { /** Turret, ° off the viewer. */ glance?: Track; /** Body, °; the turret stays on the viewer. */ sway?: Track; /** Driving, m: sideways (mecanum wheels) and ahead. */ x?: Track; z?: Track; /** Intake pressed down, 0 to 1. */ tap?: Track }
export const HABITS: readonly Habit[] = [
  { glance: [[0, 0], [0.4, 40], [1.3, 40], [1.9, -34], [2.7, -34], [3.1, 0]] },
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

/** Another one of `n` than last time. */
export const another = (last: number, n: number) => (last + 1 + Math.floor(Math.random() * (n - 1))) % n;

/** Where the balls hit the screen (left, middle, right; -1…1), how high, and which of the three spots each ball goes to. */
const SPOTS = [-0.6, 0, 0.6], HEIGHTS = [[0.02, 0.02, 0.02], [-0.2, 0, 0.22], [0.22, 0, -0.2], [0.18, -0.16, 0.18]], ORDERS = [[1, 0, 2], [0, 1, 2], [2, 1, 0], [1, 2, 0]];
/** The balls let go at a time, by the last one of each go: all at once, one by one, two and one, one and two. */
const RHYTHMS = [[2], [0, 1, 2], [1, 2], [0, 2]];
/** Seconds between two goes, their speed (m/s), and how far each carries on once its last ball is out. */
const BREATHER = 0.2, GO_SPEED = 1.5, OVERRUN = 0.02;

/** @param ways how far each ball has to go until it is out, @param burst how long all three together take */
export function createShots(ways: readonly number[], burst: number) {
  let height = 0, order = 0, rhythm = -1;
  return function next() {
    height = another(height, HEIGHTS.length); order = another(order, ORDERS.length); rhythm = another(rhythm, RHYTHMS.length);
    let end = 0, way = 0;
    const goes = RHYTHMS[rhythm]!.map((ball, i, all) => {
      const from = way, to = ways[ball]! + (all.length > 1 ? OVERRUN : 0), at = end + (i && BREATHER), takes = all.length > 1 ? (to - from) / GO_SPEED : burst;
      way = to; end = at + takes;
      return (x: number) => (to - from) * (all.length > 1 ? smooth((x - at) / takes) : Math.min(1, Math.max(0, (x - at) / takes)) ** 1.25);
    });
    /** Distance fed after x seconds: the balls stay in contact, so it is the same for all. */
    const feed = (x: number) => goes.reduce((s, go) => s + go(x), 0);
    const leaves = ways.map((w) => { let a = 0, b = end; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (feed(m) < w) a = m; else b = m; } return b; });
    const aside = (Math.random() - 0.5) * 0.12;
    return { feed, end, leaves, hits: ORDERS[order]!.map((spot) => [SPOTS[spot]! + aside, HEIGHTS[height]![spot]! + (Math.random() - 0.5) * 0.06] as const) };
  };
}
