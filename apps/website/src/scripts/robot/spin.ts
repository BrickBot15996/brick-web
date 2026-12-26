// How the robot turns under the visitor's hand, and what its turret does meanwhile. Angles are view angles in degrees (rig.ts).
// The turret can't face ANGLE_MAX to ANGLE_MIN + 360 (the gap). The robot spins through it; the turret goes back the long way round.
import { ANGLE_MAX, ANGLE_MIN } from './rig.ts';

/** How closely the robot follows the hand, how fast a spin dies down (both 1/s) and its top speed (°/s). */
const FOLLOW = 30, FRICTION = 2.5, TOP_SPEED = 600;
/** How quickly the robot catches up with the page scroll (1/s). */
const EASE = 10;
/** The turret swings at up to SWING °/s, slowing in proportion to the way left (AIM, 1/s). Its motor answers a little late (GRIP, 1/s), so it runs past and wobbles. */
const SWING = 950, AIM = 30, GRIP = 26;
/** How far past its end that may carry it, and how far outside the gap the robot comes to rest (°). */
const SLACK = 15, CLEAR = 3;
const GAP_END = ANGLE_MIN + 360, GAP_MID = (ANGLE_MAX + GAP_END) / 2;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const reach = (x: number) => clamp(x, ANGLE_MIN, ANGLE_MAX);
/** The same angle between ANGLE_MIN and GAP_END. */
const wrap = (x: number) => x - 360 * Math.floor((x - ANGLE_MIN) / 360);
/** One exact step of a critically damped spring at `x` (relative to its goal) moving at `v`: smooth whatever it starts with. */
function spring(x: number, v: number, w: number, dt: number): [number, number] {
  const b = v + w * x, e = Math.exp(-w * dt), y = x + b * dt;
  return [y * e, (b - w * y) * e];
}
/** Where a spin ends if left alone, moved to the nearer side of the gap when that is inside it. */
function landing(angle: number, speed: number) {
  const rest = angle + speed / FRICTION, at = wrap(rest);
  return at <= ANGLE_MAX ? rest : rest + (at < GAP_MID ? ANGLE_MAX - CLEAR : GAP_END + CLEAR) - at;
}

export function createSpin(start: number, still: boolean) {
  let angle = start, speed = 0, goal = start, pace = FOLLOW, held = false, moving = false, scrolled = 0;
  /** The view angle the turret is aimed at is `target + lag`; `lag` is what is left of a swing. */
  let side = ANGLE_MAX, target = start, lag = 0, lagSpeed = 0;
  function moveTo(x: number) {
    const turns = wrap(x) - x;
    angle = x + turns; goal += turns;
    // in the gap the turret waits at the end where the robot will come out; in the hand that is the nearer one
    if (!held) side = goal > angle ? ANGLE_MIN : ANGLE_MAX;
    else if (Math.abs(angle - GAP_MID) > 8) side = angle > GAP_MID ? ANGLE_MIN : ANGLE_MAX;
    const next = angle > ANGLE_MAX ? side : angle;
    if (Math.abs(next - target) > 90) lag += target - next; // from one end to the other: swing there
    target = next;
  }
  function set(deg: number) { angle = goal = target = reach(deg); speed = scrolled = lag = lagSpeed = 0; moving = false; }
  return {
    get angle() { return angle; },
    get speed() { return speed; },
    /** The view angle the turret is aimed at. */
    get turret() { return clamp(target + lag, ANGLE_MIN - SLACK, ANGLE_MAX + SLACK); },
    /** Whether the turret points at the viewer and has stopped swinging. */
    get facing() { return Math.abs(target + lag - angle) < 4 && Math.abs(lagSpeed) < 60; },
    set,
    drag(by: number) {
      if (!held) { held = true; goal = angle; pace = FOLLOW; }
      goal += by;
      if (still) { moveTo(goal); lag = 0; }
    },
    drop() {
      held = false;
      if (still) { set(wrap(landing(angle, 0))); return; }
      goal = landing(angle, speed); moving = true;
      // the pace that turns the current speed into exactly the way left, within reason
      const exact = speed / (goal - angle);
      pace = exact > 0 ? clamp(exact, FRICTION, 8) : 5;
    },
    /** Page scroll: turns by `by` degrees, eased, once a spin is clear of the gap; it stops at the turret's limits. */
    scroll(by: number) { scrolled += by; },
    /** Returns whether anything moved. */
    step(dt: number) {
      const was = angle, busy = held || moving || !!scrolled || !!lag || !!lagSpeed;
      // a spin that has no more of the gap to cross hands over to the scroll, which starts at the spin's speed
      if (moving && scrolled && angle <= ANGLE_MAX && goal >= ANGLE_MIN && goal <= ANGLE_MAX) { scrolled += speed / EASE; speed = 0; moving = false; }
      if (held || moving) {
        const [x, v] = spring(angle - goal, speed, pace, dt), most = TOP_SPEED * dt;
        speed = clamp(v, -TOP_SPEED, TOP_SPEED);
        moveTo(was + clamp(goal + x - was, -most, most));
        if (held) scrolled = 0;
        else if (Math.abs(goal - angle) < 0.05 && Math.abs(speed) < 1) { speed = 0; moving = false; }
      } else if (scrolled) {
        const by = Math.abs(scrolled) < 0.05 ? scrolled : scrolled * (1 - Math.exp(-dt * EASE));
        scrolled -= by; moveTo(reach(angle + by));
      }
      if (lag || lagSpeed) {
        const n = Math.ceil(dt * 480), h = dt / n;
        for (let i = 0; i < n; i++) { lagSpeed += (clamp(-AIM * lag, -SWING, SWING) - lagSpeed) * GRIP * h; lag += lagSpeed * h; }
        if (Math.abs(lag) < 0.05 && Math.abs(lagSpeed) < 1) lag = lagSpeed = 0;
      }
      return busy;
    },
  };
}
