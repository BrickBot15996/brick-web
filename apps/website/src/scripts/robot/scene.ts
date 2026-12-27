import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, Box3, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, DataTexture, DoubleSide, DirectionalLight, FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Raycaster,
  RepeatWrapping, Scene, SphereGeometry, SpotLight, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Material, type Object3D, type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as rig from './rig';
import { ANGLE_MAX, ANGLE_MIN, FLOOR, GROUND, SHAFTS, WHEELS, WHEEL_R, eyeAt, intakeTilt, wheelRatio } from './rig';
import { createSpin } from './spin';
import { HABITS, another, createFollow, lasts, nextHits, valueAt, wobble, type Habit } from './habits';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Everything is in metres in the CAD frame (see rig.ts). scripts/robot-model.mjs names each mesh "<mover>|<material>".
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const UP = V(0, 1, 0);

// ── Measured on the CAD ──
const TURRET = V(...rig.TURRET), FLYWHEEL = V(...rig.FLYWHEEL), FLYWHEEL_AXIS = V(...rig.FLYWHEEL_AXIS);
const STOPPER = V(0.097, 0.256, 0.038);
const STOPPER_OPEN = 1.08;
const BALL_R = 0.063;
/** Ball centre to flywheel axle while the ball rides the wheel, and the angle it travels before the hood lets go of it. */
const ARC_R = 0.095;
const ARC = (54 * Math.PI) / 180;

// ── Timing in seconds; the shot follows the real robot's sequence ──
const STOPPER_TIME = 0.2, FEED_TIME = 0.2;
/** The most a drive wheel turns in one frame: 0.4 of the way to the next of its 11 rollers. Any faster and they seem to stand still or run backwards. */
const WHEEL_STEP = (0.4 * 2 * Math.PI) / 11;
/** Short enough that a ball leaves the flywheel as fast as it was fed; slower and the next one runs into it. */
const FLIGHTS = [0.6, 0.68, 0.76];
/** Share of that per square root of a metre the narrow layout's lower lob rises. */
const LOB = 1.2;
/** Seconds without a touch before the robot does something by itself, at least and at most, and how long it takes to drop it when it is touched. */
const IDLE_MIN = 5, IDLE_MAX = 10, LET_GO = 0.25;
/** How far the intake's first row of wheels rises, in mm: over each ball that passes below, and once all three are in. */
const LIFT_BALL = 2, LIFT_FULL = 5;
const HIT_TIME = 0.09, FALL_TIME = 0.6, PAUSE = 0.1;
/** Balls roll in at ROLL_SPEED (m/s); once the intake touches them they average GRAB_SPEED until they are in place. */
const ROLL_SPEED = 1.15, GRAB_SPEED = 2.6, ROLL_GAP = 0.27;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** The way in: along the floor, under the intake, between the rollers and straight up towards the flywheel. */
const WAY_IN = new CatmullRomCurve3([V(0, FLOOR + BALL_R, 1.65), V(0, FLOOR + BALL_R, 1.1), V(0, FLOOR + BALL_R, 0.5), V(0, FLOOR + BALL_R, 0.27), V(0, 0.0715, 0.1875),
  V(0, 0.1005, 0.064), V(0, 0.138, -0.002), V(0, 0.1945, -0.021), V(0, 0.234, -0.021), V(0, 0.274, -0.021)], false, 'centripetal');
WAY_IN.arcLengthDivisions = 600;
const IN_LENGTH = WAY_IN.getLength();
/** The flywheel pulls each ball ahead of the next, so the arc counts as shorter than it is. */
const PULL = 2.4;
const EXIT = IN_LENGTH + (ARC_R * ARC) / PULL;
const nearest = (p: Vector3) => { let best = 0, d = Infinity; for (let i = 0; i <= 1200; i++) { const e = WAY_IN.getPointAt(i / 1200).distanceToSquared(p); if (e < d) { d = e; best = i / 1200; } } return best * IN_LENGTH; };
/** Resting places, top ball first (the CAD's own ball positions). */
const RESTS = [V(0, 0.1945, -0.021), V(0, 0.1005, 0.064), V(0, 0.0715, 0.1875)].map(nearest);

/** Where a ball touches the first intake roller. */
const TOUCH_Z = 0.265, TOUCH = nearest(V(0, FLOOR + BALL_R, TOUCH_Z));
const GRAB_TIMES = RESTS.map((s) => (s - TOUCH) / GRAB_SPEED);
const LOAD_TIME = Math.max(...GRAB_TIMES.map((g, i) => i * ROLL_GAP + TOUCH / ROLL_SPEED + g));
/** Distance ball i has come after x seconds: steady on the floor, then snatched in and stopped by the ball above it. */
function loading(i: number, x: number) {
  const s = Math.max(0, x) * ROLL_SPEED;
  return s < TOUCH ? s : grabbed(i, x - TOUCH / ROLL_SPEED, ROLL_SPEED);
}
/** Distance ball i has come x seconds after the intake touched it at `speed`, when it takes T seconds to its place. */
function grabbed(i: number, x: number, speed: number, T = GRAB_TIMES[i]!) {
  const d = RESTS[i]! - TOUCH, u = Math.min(1, x / T);
  return TOUCH + d * u * u * (3 - 2 * u) + speed * T * u * (1 - u) ** 2;
}

/** The entrance, once: the robot pulls away ENTER_FROM metres back, drives at a steady speed and brakes on its mark, over balls that lie at ROW (z, in the order they go in). */
const ENTER_FROM = 1.3, ENTER_SPEED = 1.1, PULL_AWAY = 0.25, BRAKE_TIME = 0.5, ROW = [-0.07, 0.08, 0.23];
const ENTER_TIME = ENTER_FROM / ENTER_SPEED + (PULL_AWAY + BRAKE_TIME) / 2;
/** Seconds of empty field before the robot shows at the edge of the screen; how far away that edge is depends on the screen. */
const ENTER_WAIT = 0.15;
/** Distance gone while the speed eases from 0 to 1 over T seconds (the integral of `smooth`). */
const eased = (x: number, T: number) => { const u = clamp(x / T); return T * u ** 3 * (1 - u / 2) + Math.max(0, x - T); };
/** How far the robot still has to go after t seconds: braking is pulling away played backwards. */
const behind = (t: number) => {
  const x = Math.min(ENTER_TIME, Math.max(0, t)), left = ENTER_TIME - x;
  return ENTER_SPEED * (left < BRAKE_TIME ? eased(left, BRAKE_TIME) : ENTER_FROM / ENTER_SPEED - eased(x, PULL_AWAY));
};
/** When the intake reaches each ball of the row, how fast the robot is then, and how long the ball takes to its place: the last one's way is so short that it would seem to jump. */
const MEETS = ROW.map((z, i) => {
  let at = 0, end = ENTER_TIME;
  for (let k = 0; k < 30; k++) { const mid = (at + end) / 2; if (behind(mid) > TOUCH_Z - z) at = mid; else end = mid; }
  return { at, speed: (behind(at - 0.001) - behind(at + 0.001)) / 0.002, takes: Math.max(0.13, GRAB_TIMES[i]!) };
});
const ENTRANCE = Math.max(ENTER_TIME, ...MEETS.map((m) => m.at + m.takes));

export interface RobotScene { launch(): void; setAngle(deg: number): void;
  /** Dragging: `by` in degrees since the last call. */
  drag(by: number): void; /** Lets go: the robot spins on and comes to rest where the turret can face the viewer. */ drop(): void;
  /** Page scroll: turns by `by` degrees. */
  scroll(by: number): void; /** The mouse is `x` px from the canvas's left edge, or null when it is gone: the turret follows it a little. */ look(x: number | null): void;
  /** Whether a point of the canvas (px from its top left) is on the robot, give or take: it tests the boxes around the chassis and the turret. */
  hits(x: number, y: number): boolean; dispose(): void; step(dt: number): void; /** Smallest distance between two ball centres, for checks: under 0.12 they would overlap. */ gap(): number }
export interface Options { lite: boolean; still: boolean; angle: number;
  /** Narrow layouts: the gap on the canvas the robot has to fit in, in px from its top. Null where it stands beside the text. */
  slot(): { top: number; bottom: number } | null; onReady(ready: boolean): void;
  /** The model files, already on their way. */ files: Record<'field' | 'ball' | 'robot', Promise<Response>>; /** Goes behind the decals' addresses: browsers keep them for good. */ version: string;
  /** The field with the balls is drawn; the robot follows. */ onField(): void;
  onAngle(deg: number): void }

export async function createRobotScene(canvas: HTMLCanvasElement, opts: Options): Promise<RobotScene> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // see draw()
  const maxRatio = Math.min(devicePixelRatio, opts.lite ? 1.5 : 2);
  renderer.setPixelRatio(maxRatio);

  const scene = new Scene();
  scene.background = new Color(0x000000);
  const camera = new PerspectiveCamera(26, 1, 0.05, 12);
  const lights = light(scene, renderer, opts.lite), papers: MeshStandardMaterial[] = [];

  const model = (name: keyof Options['files']) => opts.files[name].then(unpack).then((glb) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, ''));
  const failed = (e: unknown) => { sized.disconnect(); renderer.dispose(); throw e; };
  const sized = new ResizeObserver(() => resize());
  const uneven = stickerNormals();
  const robotFiles = Promise.all([
    model('robot'), new TextureLoader().loadAsync(`/robot/ground.webp?v=${opts.version}`),
    ...['28', '32', '34', '61', '62'].map(async (id) => {
      const t = await new TextureLoader().loadAsync(`/robot/decal-${id}.webp?v=${opts.version}`);
      t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
      // no tone mapping: it turns the brand yellow pale. The grey keeps the brightest side from clipping instead.
      const m = new MeshStandardMaterial({ map: t, color: new Color().setScalar(0.72), toneMapped: false, roughness: 0.68, side: DoubleSide });
      m.normalMap = uneven.clone(); m.normalScale.setScalar(1 / STEEPER);
      m.onBeforeCompile = shutIn; papers.push(m);
      m.envMap = scene.environment; m.envMapIntensity = 0.45; // less light from all around than the rest gets: paper lit evenly from every side looks like a screen
      return [id, m] as const;
    }),
  ]);
  robotFiles.catch(() => {}); // handled where it is awaited, after the field
  const [field, ballModel] = await Promise.all([model('field'), model('ball')]).catch(failed);

  // ── Hang every mesh on the part of the robot it moves with ──
  const pivot = (parent: Object3D, at: Vector3, origin = V(0, 0, 0)) => { const o = new Group(); o.position.copy(at).sub(origin); parent.add(o); return { o, at }; };
  const robot = new Group(); scene.add(robot); // drives along z; everything below is measured from it
  const chassis = pivot(robot, V(0, 0, 0));
  const turret = pivot(robot, TURRET), flywheel = pivot(turret.o, FLYWHEEL, TURRET), stopper = pivot(turret.o, STOPPER, TURRET);
  const intake = pivot(robot, V(0, SHAFTS[1]![0], SHAFTS[1]![1]));
  const shafts = SHAFTS.map(([y, z], i) => (i ? pivot(robot, V(0, y!, z!)) : pivot(intake.o, V(0, y!, z!), intake.at))), wheels = WHEELS.map((at) => ({ ...pivot(robot, V(...at)), ratio: wheelRatio(at), diagonal: Math.sign(at[0] * at[2]) }));
  const materials = materialSet(opts.lite);
  const balls: Group[] = [];
  function mount(model: Object3D, decal?: Map<string, Material>) {
    model.updateMatrixWorld(true);
    const meshes: Mesh[] = [];
    model.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
    for (const m of meshes) {
      // three.js strips some characters from node names; the untouched one is in userData
      const [mover, material] = ((m.userData.name as string | undefined) ?? m.name).split('|') as [string, string];
      const made = materials(material); m.material = made;
      m.castShadow = !material.startsWith('poly');
      if (made.side === FrontSide) made.shadowSide = FrontSide; // the build keeps the faces the light sees

      m.receiveShadow = true;
      if (material.startsWith('carbon')) weaveUv(m, material === 'carbon-tube');
      if (!opts.lite) {
        if (material === 'aluminium' || material === 'printed') weaveUv(m, false, 0.09);
        else if (material === 'silicone' || material === 'rubber' || mover === 'ball' || material.startsWith('plastic-')) speckleUv(m);
      }
      if (mover === 'field') { m.castShadow = false; if (material === 'tile') grainUv(m); continue; }
      if (mover === 'ball') {
        m.position.sub(new Box3().setFromObject(m).getCenter(V(0, 0, 0)));
        // top, middle, bottom, as they sit in the robot
        for (const color of ['ball-purple', 'ball-green', 'ball-purple']) { const g = new Group(), b = m.clone(); b.material = materials(color); g.add(b); robot.add(g); balls.push(g); }
        continue;
      }
      const p = mover === 'chassis' ? chassis : mover === 'turret' ? turret : mover === 'flywheel' ? flywheel : mover === 'stopper' ? stopper : mover === 'intake' ? intake : (mover.startsWith('wheel') ? wheels : shafts)[Number(mover.slice(5))]!;
      m.position.sub(p.at);
      p.o.add(m);
      const id = material.match(/^poly-(\d+)$/)?.[1];
      if (id) p.o.add(sticker(m, id, decal!.get(id)!));
    }
  }
  mount(field.scene); mount(ballModel.scene);
  field.scene.rotation.y = rig.FIELD_TURN;
  lights.add(field.scene); // the camera goes round the robot, so what should stand still for the viewer turns with it

  // ── Camera: seen from the robot's side with the intake on the left; `angle` turns the view towards the intake ──
  const target = V(...rig.TARGET), shake = V(0, 0, 0);
  let heading = 0, driven = opts.angle, entering = !opts.still, width = 0, height = 0, slot = opts.slot();
  const eye = V(0, 0, 0), spin = createSpin(opts.angle, opts.still);
  /** What it is doing by itself: `share` falls from 1 to 0 when a visitor interrupts it, `side` mirrors it towards where there is room to turn. */
  let habit: Habit | null = null, habitAt = 0, share = 1, side = 1, idle = 0, pause = IDLE_MIN, lastHabit = -1;
  const follow = createFollow(); let mouse: number | null = null, poked = false;
  /** What there is room for of it at the turret's limits. */
  const followed = (aim: number) => Math.min(Math.max(0, ANGLE_MAX - aim), Math.max(Math.min(0, ANGLE_MIN - aim), follow.at));
  const doing = (what: keyof Habit) => (habit ? valueAt(habit[what], habitAt) * share : 0);
  const viewed = () => spin.angle + side * doing('sway');
  function place() {
    const { dist, shift } = slot ? rig.fitBetween(width, height, slot.top, slot.bottom) : rig.WIDE, angle = viewed(), away = robot.position;
    eye.set(...eyeAt(angle, dist));
    camera.position.copy(eye); camera.lookAt(target);
    camera.aspect = width / height;
    camera.setViewOffset(width, height, slot ? 0 : -0.17 * width, shift * height, width, height);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // It is the robot that turns, so the lights and reflections keep their place around the viewer.
    lights.rotation.y = scene.environmentRotation.y = rig.lightTurn(angle);
    for (const m of papers) m.envMapRotation.y = lights.rotation.y;
    // on its way in the robot sees the viewer at another angle than from its place
    const seen = (Math.atan2(eye.z - target.z - away.z, eye.x - target.x - away.x) * 180) / Math.PI - angle, aim = spin.turret + angle - spin.angle + side * doing('glance');
    heading = rig.headingAt(habit || away.z ? Math.min(ANGLE_MAX, Math.max(ANGLE_MIN, aim + followed(aim) + seen - 360 * Math.round(seen / 360))) : aim + followed(aim), dist) + (habit ? (side * share * wobble(habit.glance, habitAt) * Math.PI) / 180 : 0);
    turret.o.rotation.y = heading - rig.CAD_HEADING;
  }
  if (entering) robot.position.z = -behind(0);
  function turn() {
    // the robot turns and drives on its own wheels; view angles jump by 360 where they wrap
    const z = entering ? -behind(t) : doing('z'), x = side * doing('x'), angle = viewed(), by = (((angle - driven + 540) % 360) - 180) * (Math.PI / 180); driven = angle;
    const ahead = (z - robot.position.z) / WHEEL_R, aside = (x - robot.position.x) / WHEEL_R; robot.position.set(x, 0, z);
    for (const w of wheels) w.o.rotation.x += Math.max(-WHEEL_STEP, Math.min(WHEEL_STEP, w.ratio * by + ahead - w.diagonal * aside)); // to go sideways, the wheels of one diagonal turn against the other's
    opts.onAngle(Math.round(Math.min(ANGLE_MAX, Math.max(ANGLE_MIN, spin.angle))));
    place();
  }
  const show = () => { turn(); pose(0); draw(); };
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    width = r.width; height = r.height; slot = opts.slot(); renderer.setSize(width, height, false); place(); pose(0); draw();
  }
  let compiled = false;
  /** Shadows are nearly half of the work, so a robot at rest keeps the ones it has: only its flywheel turns, which casts the same shadow all the way round. */
  const draw = (moved = true) => { if (!compiled) return; if (moved) renderer.shadowMap.needsUpdate = true; camera.position.copy(eye).add(shake); renderer.render(scene, camera); };

  // ── Ball positions ──
  const out = V(0, 0, 0);
  /** Point at distance s along the way through the robot. */
  function along(s: number, to: Vector3) {
    if (s <= IN_LENGTH) return to.copy(WAY_IN.getPointAt(clamp(s / IN_LENGTH)));
    const a = Math.min(((s - IN_LENGTH) * PULL) / ARC_R, ARC), d = ARC_R * (1 - Math.cos(a));
    return to.set(Math.sin(heading) * d, 0.274 + ARC_R * Math.sin(a), TURRET.z + Math.cos(heading) * d);
  }
  const screenPoint = (x: number, y: number, to: Vector3) => {
    // half the screen's height tall when it hits, but never wider than its share of a narrow screen
    const size = Math.min(0.5, 0.3 * camera.aspect), dist = BALL_R / (size * Math.tan((camera.fov * Math.PI) / 360));
    to.set(x, y, 0.5).unproject(camera).sub(eye).normalize();
    return to.multiplyScalar(dist / to.dot(camera.getWorldDirection(out))).add(eye);
  };

  /** Height of the lob's top for a ball as far away as `p`: just out of view, or in the tall narrow layout still in sight above the robot. */
  const peak = (p: Vector3) => {
    const depth = p.sub(eye).dot(camera.getWorldDirection(out));
    p.set(0, slot ? 0.8 : 1, 0.5).unproject(camera).sub(eye);
    return eye.y + (p.y * depth) / p.dot(out) + (slot ? -1 : 2) * BALL_R;
  };

  // ── State ──
  let phase: 'load' | 'ready' | 'shoot' = 'load', t = 0, rollers = 0, wanted = false, lift = opts.still ? LIFT_FULL : 0;
  const travelled = [0, 0, 0], from = V(0, 0, 0), aim = V(0, 0, 0), bend = V(0, 0, 0), at = V(0, 0, 0), view = V(0, 0, 0), roll = new Quaternion();
  const feedLength = EXIT - RESTS[2]!;
  /** All three are fed in contact, so they keep their spacing; the last one leaves exactly at FEED_TIME. */
  const feed = (x: number) => feedLength * Math.max(0, x / FEED_TIME) ** 1.25;
  const exitAt = RESTS.map((s) => STOPPER_TIME + FEED_TIME * ((EXIT - s) / feedLength) ** (1 / 1.25));
  const shotTime = Math.max(...exitAt.map((e, i) => e + FLIGHTS[i]!)) + HIT_TIME + FALL_TIME;
  let hits = nextHits();

  function setPhase(p: typeof phase) { phase = p; t = 0; canvas.dataset.phase = p; opts.onReady(p === 'ready'); }

  function pose(dt: number) {
    shake.set(0, 0, 0);
    camera.getWorldDirection(view);
    balls.forEach((ball, i) => {
      ball.visible = true; ball.scale.setScalar(1);
      let s = RESTS[i]!;
      if (phase === 'load' && entering) {
        // the ball lies still until the intake comes over it
        if (t < MEETS[i]!.at) { ball.position.set(0, FLOOR + BALL_R, ROW[i]! - robot.position.z); travelled[i] = TOUCH; return; }
        s = grabbed(i, t - MEETS[i]!.at, MEETS[i]!.speed, MEETS[i]!.takes);
      } else if (phase === 'load') {
        const x = t - i * ROLL_GAP;
        s = loading(i, x);
        ball.visible = x > 0;
        ball.scale.setScalar(clamp(x / 0.15) || 1e-3); // from some angles the start is in view
      } else if (phase === 'shoot') {
        if (t < exitAt[i]!) s += feed(t - STOPPER_TIME);
        else {
          along(EXIT, from); screenPoint(...hits[i]!, aim);
          const top = peak(at.lerpVectors(from, aim, 0.5));
          // the lower lob is a shorter one, as gravity has it; any slower and the balls would bump as they leave
          const f = t - exitAt[i]!, hit = FLIGHTS[i]! * (slot ? Math.min(1, LOB * Math.sqrt(top - from.y)) : 1);
          if (f < hit) {
            // steeper than the hood's real angle: a lob that peaks near the top of the screen and drops back into the camera
            const x = f / hit, len = from.distanceTo(aim) * 0.42, to = Math.atan2(eye.x - TURRET.x, eye.z - TURRET.z);
            bend.set(from.x + Math.sin(to) * len, 2 * top - (from.y + aim.y) / 2, from.z + Math.cos(to) * len);
            ball.position.copy(from).multiplyScalar((1 - x) ** 2).addScaledVector(bend, 2 * x * (1 - x)).addScaledVector(aim, x * x);
            ball.quaternion.premultiply(roll.setFromAxisAngle(at.crossVectors(UP, view), dt * 14));
          } else {
            // flattened against the glass for a moment, then it drops off
            const x = f - hit, squash = x < HIT_TIME ? 1 - 0.28 * Math.sin((x / HIT_TIME) * Math.PI) : 1, fall = Math.max(0, x - HIT_TIME);
            ball.position.copy(aim).addScaledVector(view, 0.35 * fall + BALL_R * (squash - 1) * -0.6).addScaledVector(UP, -2.4 * fall * fall - 0.05 * fall);
            if (squash < 1) { ball.quaternion.setFromUnitVectors(V(0, 0, 1), view); ball.scale.set(1 + (1 - squash) * 0.35, 1 + (1 - squash) * 0.35, squash); }
            else ball.quaternion.premultiply(roll.setFromAxisAngle(at.crossVectors(view, UP), dt * 5));
            // the floor would cut it off before it is out of view: the same picture, only smaller and nearer the camera, stays above it
            const k = Math.min(1, (eye.y - FLOOR) / (eye.y - ball.position.y + 1.2 * BALL_R));
            ball.position.sub(eye).multiplyScalar(k).add(eye); ball.scale.multiplyScalar(k);
            ball.visible = fall < FALL_TIME;
            const j = 0.0015 * Math.exp(-x * 16); shake.x += j * Math.sin(x * 90 + i); shake.y += j * Math.cos(x * 100 + i);
          }
          travelled[i] = EXIT; return;
        }
      }
      along(s, ball.position);
      // rolls without slipping: about +x it moves towards -z
      const d = s - travelled[i]!; travelled[i] = s;
      if (d) ball.quaternion.premultiply(roll.setFromAxisAngle(V(1, 0, 0), -d / BALL_R));
    });
    // each ball pushes the first row of wheels up as it passes below; once all are in the intake lifts clear, and it comes down again to shoot
    const under = phase === 'load' ? Math.max(...balls.map((b) => LIFT_BALL * smooth(1.5 - Math.abs(b.position.z - SHAFTS[0]![1]) / 0.04))) : phase === 'ready' ? LIFT_FULL * (1 - doing('tap')) : 0;
    lift += (under - lift) * (1 - Math.exp(-dt * (phase === 'load' && under > lift ? 140 : 16)));
    intake.o.rotation.x = intakeTilt(lift);
    stopper.o.rotation.y = phase === 'shoot' ? STOPPER_OPEN * (smooth(t / STOPPER_TIME) - smooth((t - STOPPER_TIME - FEED_TIME - 0.15) / 0.25)) : 0;
    // the rollers turn only while they carry balls; the flywheel never stops
    const carrying = phase === 'load' ? true : phase === 'shoot' && t > STOPPER_TIME && t < STOPPER_TIME + FEED_TIME;
    const speed = carrying ? (phase === 'shoot' ? 90 : 55) : 0;
    rollers += (speed - rollers) * (1 - Math.exp(-dt * (phase === 'shoot' ? 40 : 9)));
    shafts.forEach(({ o }, i) => { o.rotation.x += SHAFTS[i]![2]! * (rollers + (i ? 0 : 40 * doing('tap'))) * dt; }); // a tap turns only the first row, clear of the balls
    flywheel.o.quaternion.premultiply(roll.setFromAxisAngle(FLYWHEEL_AXIS, -47 * dt));
  }

  function step(dt: number) {
    if (wanted && spin.facing && follow.centred && !habit) { wanted = false; hits = nextHits(); setPhase('shoot'); } // a shot asked for while the turret looks elsewhere waits for it
    t += dt;
    if (phase === 'load' && t >= (entering ? ENTRANCE : LOAD_TIME)) { entering = false; turn(); setPhase('ready'); }
    if (phase === 'shoot' && t >= shotTime + PAUSE) { travelled.fill(0); setPhase('load'); }
    const spun = spin.step(dt), touched = spun || poked || wanted || phase !== 'ready', own = !!habit; poked = false;
    if (habit) {
      habitAt += dt; if (touched || share < 1) share -= dt / LET_GO;
      if (share <= 0 || habitAt >= lasts(habit)) habit = null;
    } else if ((idle = touched ? 0 : idle + dt) > pause) {
      idle = 0; pause = IDLE_MIN + Math.random() * (IDLE_MAX - IDLE_MIN);
      habit = HABITS[lastHabit = another(lastHabit, HABITS.length)]!; habitAt = 0; share = 1; side = spin.angle > (ANGLE_MIN + ANGLE_MAX) / 2 ? -1 : 1;
    }
    // it looks at the viewer whenever it does anything else; view angles grow towards the left of the screen
    const looked = follow.step(mouse === null || habit || spun || wanted || entering || phase === 'shoot' ? 0 : ((slot ? 0.5 : 0.67) - mouse / width) / 0.4, dt);
    const turned = spun || own || looked || entering;
    if (turned) turn();
    // the intake and the rollers take a moment to settle after the last ball
    pose(dt); draw(turned || phase !== 'ready' || t < 1.5);
  }

  // ── Loop: runs only while the hero is on screen; browsers already pause it in hidden tabs ──
  let raf = 0, last = 0, slow = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const ms = now - last; last = now;
    // a machine that keeps missing 45 fps gets fewer pixels
    if (ms < 200) slow = ms > 22 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && renderer.getPixelRatio() > 1) { slow = 0; renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.5)); resize(); }
    step(Math.min(ms / 1000, 0.05));
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const start = () => { if (!raf && !opts.still) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const seen = new IntersectionObserver(([e]) => (e!.isIntersecting ? start() : stop()));

  const ray = new Raycaster(), box = new Box3();

  setPhase(opts.still ? 'ready' : 'load');
  resize();
  if (entering) {
    // the empty field with the balls on it; it stands still, so getting the robot ready can't make it stutter
    await renderer.compileAsync(scene, camera).catch(failed);
    compiled = true; draw(); sized.observe(canvas); opts.onField();
  }
  const [gltf, shadow, ...decals] = await robotFiles.catch(failed);
  mount(gltf.scene, new Map(decals)); robot.add(contact(shadow));
  if (entering) {
    // starts the clock just before the front of the intake comes into view
    robot.updateMatrixWorld(true);
    box.setFromObject(intake.o).translate(V(0, 0, -robot.position.z));
    const hidden = () => [box.min.x, box.max.x].every((x) => [box.min.y, box.max.y].every((y) => at.set(x, y, box.max.z - behind(t)).project(camera).x > 1));
    while (t < ENTER_TIME && hidden()) t += 0.01;
    t -= ENTER_WAIT; turn(); pose(0);
  }
  await renderer.compileAsync(scene, camera);
  compiled = true; draw();
  sized.observe(canvas); seen.observe(canvas);

  return {
    launch() { wanted = phase === 'ready' && !opts.still; },
    setAngle(deg) { spin.set(deg); show(); },
    drag(by) { spin.drag(by); if (opts.still) show(); },
    drop() { spin.drop(); if (opts.still) show(); },
    scroll: spin.scroll,
    look(x) { poked ||= x !== mouse; mouse = x; },
    hits(x, y) {
      ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      return [chassis.o, intake.o, turret.o].some((o) => ray.ray.intersectsBox(box.setFromObject(o)));
    },
    dispose() { stop(); seen.disconnect(); sized.disconnect(); renderer.dispose(); },
    step(dt) { stop(); step(dt); }, gap() { return Math.min(...[[0, 1], [1, 2], [0, 2]].map(([a, b]) => (balls[a!]!.visible && balls[b!]!.visible ? balls[a!]!.position.distanceTo(balls[b!]!.position) : 1))); },
  };
}

/** The .glb files are gzipped by the build and unpacked here, because hosts don't compress that file type themselves. */
async function unpack(res: Response) {
  if (!res.ok || !res.body) throw new Error(`${res.url}: ${res.status}`);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** One hard key light with shadows, a cool rim from behind, and a dark studio with a few softboxes for the metal to reflect. */
function light(scene: Scene, renderer: WebGLRenderer, lite: boolean) {
  const key = new SpotLight(0xfff1dc, 46, 0, 0.42, 0.75, 2);
  key.position.set(...rig.KEY_LIGHT); key.target.position.set(0, 0.12, 0.05);
  key.castShadow = true; key.shadow.mapSize.setScalar(lite ? 1024 : 4096); key.shadow.camera.near = 1; key.shadow.camera.far = 5;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.0015; key.shadow.radius = 5;
  const rim = new DirectionalLight(0xc9d2ff, 1.1); rim.position.set(-1.6, 0.9, -1.6);
  const lights = new Group(); lights.add(key, key.target, rim); scene.add(lights);

  // What the metal and the clear coats reflect: softboxes that fade towards their edges, and around them a dim sports hall. It is drawn once.
  const studio = new Scene(), glow = glowTexture();
  const panel = (w: number, h: number, power: number, color: number, x: number, y: number, z: number, soft = true) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide, ...(soft && { map: glow, blending: AdditiveBlending, transparent: true, depthWrite: false }) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  };
  // the hall: dark walls, a floor lit in the middle
  studio.add(new Mesh(new SphereGeometry(12, 32, 16), new MeshBasicMaterial({ color: 0x040405, side: BackSide })));
  const floor = new Mesh(new CircleGeometry(7, 48), new MeshBasicMaterial({ color: new Color(0x8a8a92).multiplyScalar(0.2), map: glow, blending: AdditiveBlending, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.1; studio.add(floor);
  // the softboxes
  panel(3.4, 1.5, 11, 0xfff3e0, 3, 4, 3); panel(0.9, 4.6, 6, 0xffffff, 4, 1.2, -3.2); panel(6, 0.8, 3.4, 0xbfcaff, -4, 2.5, -2); panel(1.6, 1.6, 5, 0xffffff, 2.5, 0.8, 4.5); panel(3.8, 1.6, 5, 0xffffff, 5, 1.6, 0.4);
  // rows of lamps under the roof, and the lit top of the field's wall all the way round
  for (const x of [-4.5, -1.5, 1.5, 4.5]) for (let z = -7; z <= 7; z += 2) panel(0.5, 0.2, 4, 0xeaf0ff, x, 5.5, z, false);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; panel(1.65, 0.07, 0.7, 0xc4c8d2, Math.cos(a) * 6, -0.25, Math.sin(a) * 6, false); }
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.012, 0.1, 100, { size: lite ? 256 : 512 }).texture; scene.environmentIntensity = 0.75;
  pmrem.dispose();

  return lights;
}

/** Takes the contact shadows of the model build (scripts/occlusion.mjs) off the light from all around, and a little off the lamps' light. Models without them have none. */
function shutIn(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float _ao; varying float vShut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShut = _ao;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShut;').replace('#include <aomap_fragment>', `
    float open = 1.0 - vShut; open = pow(open, 1.4);
    reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open; reflectedLight.directDiffuse *= mix(1.0, open, 0.35); reflectedLight.directSpecular *= mix(1.0, open, 0.35);
    #ifdef USE_CLEARCOAT
      clearcoatSpecularIndirect *= open;
    #endif
    #ifdef USE_SHEEN
      sheenSpecularIndirect *= open;
    #endif`);
}
/** The robot's contact shadow on the floor; it drives along. */
function contact(map: Texture) {
  const m = new Mesh(new PlaneGeometry(GROUND, GROUND), new MeshBasicMaterial({ color: 0, alphaMap: map, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = FLOOR + 0.0004; m.renderOrder = -1;
  return m;
}

function materialSet(lite: boolean) {
  const weave = weaveTexture();
  const textures = new Map<() => CanvasTexture, CanvasTexture>(), speckle = () => grainTexture(110);
  /** Surface grain, too fine to see on a phone. The colour and roughness make up for the texture's average. */
  const detail = (texture: () => CanvasTexture, color: number, roughness: number, bumpScale: number) => {
    if (lite) return {};
    const t = textures.get(texture) ?? texture(); textures.set(texture, t);
    return { color, roughness, map: t, roughnessMap: t, bumpMap: t, bumpScale };
  };
  const fixed: Record<string, () => Material> = {
    carbon: () => new MeshPhysicalMaterial({ map: weave, bumpMap: weave, bumpScale: 0.25, roughness: 0.46, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.28 }),
    printed: () => new MeshStandardMaterial({ color: 0x141415, roughness: 0.72, ...detail(layerTexture, 0x202022, 0.86, 0.6) }),
    aluminium: () => new MeshStandardMaterial({ color: 0xdfe1e4, metalness: 0.9, roughness: 0.42, ...detail(brushedTexture, 0xeef0f3, 0.5, 0.12) }),
    steel: () => new MeshStandardMaterial({ color: 0xb4b6ba, metalness: 1, roughness: 0.22 }),
    rubber: () => new MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.93, ...detail(speckle, 0x131314, 1, 0.5) }),
    silicone: () => new MeshPhysicalMaterial({ color: 0x9a4fd0, roughness: 0.5, ...detail(speckle, 0xb35cf0, 0.68, 0.35), sheen: 0.5, sheenRoughness: 0.5, sheenColor: new Color(0xd9b3ff) }),
    tile: () => new MeshStandardMaterial({ color: 0x4a4b50, map: grainTexture(), roughness: 0.95, envMapIntensity: 0.35 }),
    rail: () => new MeshStandardMaterial({ color: 0x7d8087, metalness: 0.35, roughness: 0.5, emissive: 0x1c1d21 }), // the glow stands in for the hall's light on the side away from the key light
    seam: () => new MeshStandardMaterial({ color: 0x101012, roughness: 1, envMapIntensity: 0.2 }),
    poly: () => new MeshPhysicalMaterial({ color: 0xe6eef2, roughness: 0.07, transparent: true, opacity: 0.13, depthWrite: false, side: DoubleSide }),
    // the balls come right up to the screen, where specks of colour look like dirt: only their shine is uneven
    'ball-purple': () => new MeshPhysicalMaterial({ color: 0x6a12c4, roughness: 0.38, ...detail(speckle, 0x6a12c4, 0.5, 0.07), map: null, clearcoat: 0.25, clearcoatRoughness: 0.4, side: DoubleSide }),
    'ball-green': () => new MeshPhysicalMaterial({ color: 0x0b9a2a, roughness: 0.38, ...detail(speckle, 0x0b9a2a, 0.5, 0.07), map: null, clearcoat: 0.25, clearcoatRoughness: 0.4, side: DoubleSide }),
  };
  const made = new Map<string, Material>();
  return (name: string) => {
    if (name.startsWith('poly-')) name = 'poly'; else if (name === 'carbon-tube') name = 'carbon';
    let m = made.get(name);
    if (!m) made.set(name, m = fixed[name]?.() ?? new MeshStandardMaterial({ roughness: 0.5, ...detail(speckle, 0, 0.68, 0.25), color: new Color(`#${name.split('-')[1]}`).multiplyScalar(lite ? 1 : 1.4) }));
    m.onBeforeCompile = shutIn;
    return m;
  };
}

/** 2×2 twill, drawn once: the diagonal steps of a real carbon fibre sheet. */
function weaveTexture() {
  const n = 4, px = 32, c = document.createElement('canvas'); c.width = c.height = n * px;
  const g = c.getContext('2d')!;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const warp = (i + j) % n < 2, x = i * px, y = j * px, s = warp ? g.createLinearGradient(x, 0, x + px, 0) : g.createLinearGradient(0, y, 0, y + px);
    const [edge, mid] = warp ? ['#17181a', '#3a3c40'] : ['#0a0a0b', '#1b1c1e'];
    s.addColorStop(0, edge!); s.addColorStop(0.5, mid!); s.addColorStop(1, edge!);
    g.fillStyle = s; g.fillRect(x, y, px, px);
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** A softbox: even in the middle, fading out towards its edges. */
function glowTexture() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!, d = g.createImageData(n, n), side = (i: number) => smooth((0.5 - Math.abs((i + 0.5) / n - 0.5)) / 0.28);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 255 * side(x) * side(y); d.data.set([v, v, v, 255], (y * n + x) * 4); }
  g.putImageData(d, 0, 0);
  return new CanvasTexture(c);
}
/** Brushed metal: long scratches along x, light and dark, that carry on over the texture's edge. */
function brushedTexture() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!; g.fillStyle = '#ececec'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * n, y = Math.random() * n, w = n * (0.15 + Math.random() * 0.6), h = 1 + Math.random() ** 3 * 2;
    g.fillStyle = `rgb(${Math.random() < 0.5 ? '255 255 255' : '140 140 140'} / ${0.03 + Math.random() * 0.07})`;
    for (const dx of [0, -n]) for (const dy of [0, -n]) g.fillRect(x + dx, y + dy, w, h);
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** The layers of a 3D print, about 0.7 mm each: coarser than real ones, which would be too fine to see. */
function layerTexture() {
  const n = 512, step = 4, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!;
  for (let y = 0; y < n; y += step) {
    const v = 205 + Math.random() * 35, s = g.createLinearGradient(0, y, 0, y + step);
    s.addColorStop(0, `rgb(${v - 60} ${v - 60} ${v - 60})`); s.addColorStop(0.5, `rgb(${v} ${v} ${v})`); s.addColorStop(1, `rgb(${v - 60} ${v - 60} ${v - 60})`);
    g.fillStyle = s; g.fillRect(0, y, n, step);
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** The fine speckle of foam tiles, silicone, rubber and moulded plastic. */
function grainTexture(spread = 80) {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!, d = g.createImageData(n, n);
  for (let i = 0; i < d.data.length; i += 4) { const v = 215 + (Math.random() - 0.5) * spread; d.data.set([v, v, v, 255], i); }
  g.putImageData(d, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function grainUv(m: Mesh) {
  const p = m.geometry.attributes.position as BufferAttribute, uv = new Float32Array(p.count * 2), k = 1 / 0.2;
  for (let i = 0; i < p.count; i++) { uv[i * 2] = k * (p.getX(i) * m.scale.x + m.position.x); uv[i * 2 + 1] = k * (p.getZ(i) * m.scale.z + m.position.z); }
  m.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
}
/** Lays the speckle on each triangle from the side it faces most, about 0.25 mm a dot: these parts are too round for one flat direction. */
function speckleUv(m: Mesh) {
  const g = m.geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
  const { position: p, normal: n } = g.attributes as Record<string, BufferAttribute>, uv = new Float32Array(p!.count * 2), k = 1 / 0.06;
  for (let i = 0; i < p!.count; i += 3) {
    const by = [0, 1, 2].map((a) => Math.abs(n!.getComponent(i, a) + n!.getComponent(i + 1, a) + n!.getComponent(i + 2, a)));
    const [a, b] = [0, 1, 2].filter((x) => x !== by.indexOf(Math.max(...by))), size = m.scale.toArray();
    for (let j = i; j < i + 3; j++) uv.set([k * p!.getComponent(j, a!) * size[a!]!, k * p!.getComponent(j, b!) * size[b!]!], j * 2);
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
}
const TUBE_R = 0.007;
/** Lays a texture `size` metres wide flat on each face, the weave at real scale (2.5 mm tows); around a tube (along x) it is wrapped instead. */
function weaveUv(m: Mesh, tube: boolean, size = 0.01) {
  const { position: p, normal: n } = m.geometry.attributes as Record<string, BufferAttribute>, uv = new Float32Array(p!.count * 2), k = 1 / size;
  for (let i = 0; i < p!.count; i++) {
    const x = p!.getX(i) * m.scale.x + m.position.x, y = p!.getY(i) * m.scale.y + m.position.y, z = p!.getZ(i) * m.scale.z + m.position.z;
    const nx = n!.getX(i), ny = n!.getY(i), nz = n!.getZ(i), h = Math.hypot(nx, nz) || 1;
    if (tube) { uv[i * 2] = k * x; uv[i * 2 + 1] = Math.round(k * 2 * Math.PI * TUBE_R) * (Math.atan2(ny, nz) / (2 * Math.PI)); continue; }
    uv[i * 2] = k * (Math.abs(ny) > 0.7 ? x : (x * nz - z * nx) / h); uv[i * 2 + 1] = k * (Math.abs(ny) > 0.7 ? z : y);
  }
  m.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
}

/** A printed sticker: the outer face of a polycarbonate panel, with the artwork fitted to the panel's outline. */
/** The stickers are glued on by hand: a square of STICKER metres of grainy paper with slight waves and a few air bubbles, as a normal map that repeats without a seam.
 *  Slopes are stored STEEPER times too steep, because 8 bits are too coarse for ones this gentle. */
const STICKER = 0.5, STEEPER = 4;
function stickerNormals() {
  const n = 512, d = new Uint8Array(n * n * 4), dx = new Float32Array(n * n), dy = new Float32Array(n * n);
  let seed = 15996; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // [waves across, waves up, steepest slope, phase]
  const waves = [[1, 0, 0.08], [0, 1, 0.06], [1, 2, 0.05], [-3, 1, 0.05], [2, 4, 0.03], [-5, 3, 0.025], [7, 4, 0.015]].map(([a, b, slope]) => { const l = Math.hypot(a!, b!); return [a!, b!, (slope! * a!) / l, (slope! * b!) / l, random() * 2 * Math.PI] as const; });
  for (let i = 0; i < n * n; i++) for (const [a, b, sx, sy, phase] of waves) { const c = Math.cos(((a * (i % n) + b * Math.floor(i / n)) / n) * 2 * Math.PI + phase); dx[i]! += sx * c; dy[i]! += sy * c; }
  // air bubbles, apart from each other so that no two make a shape together
  const bubbles: [number, number][] = [], apart = (a: number, b: number) => Math.min(Math.abs(a - b), n - Math.abs(a - b));
  while (bubbles.length < 30) {
    const x = Math.floor(random() * n), y = Math.floor(random() * n); if (bubbles.some(([a, b]) => Math.hypot(apart(a, x), apart(b, y)) < 50)) continue;
    bubbles.push([x, y]);
    // every third one is a short slot: round about a line instead of a point
    const size = 1.6 + random() * 1.8, slope = 0.15 + random() * 0.09, half = bubbles.length % 3 ? random() : 4 + random() * 5, turn = random() * Math.PI, c = Math.cos(turn), s = Math.sin(turn);
    for (let v = -20; v <= 20; v++) for (let u = -20; u <= 20; u++) {
      const along = Math.max(-half, Math.min(half, u * c + v * s)), a = (u - along * c) / size, b = (v - along * s) / size;
      const i = ((y + v + n) % n) * n + ((x + u + n) % n), f = -slope * 1.65 * Math.exp(-(a * a + b * b) / 2); // 1.65: `slope` is the steepest it gets
      dx[i]! += f * a; dy[i]! += f * b;
    }
  }
  for (let i = 0; i < n * n; i++) { dx[i]! += (random() - 0.5) * 0.05; dy[i]! += (random() - 0.5) * 0.05; } // the paper's grain
  for (let i = 0; i < n * n; i++) { const x = -dx[i]! * STEEPER, y = -dy[i]! * STEEPER, l = Math.hypot(x, y, 1); d.set([x / l, y / l, 1 / l].map((k) => Math.round(127.5 + 127.5 * k)), i * 4); d[i * 4 + 3] = 255; }
  const t = new DataTexture(d, n, n); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function sticker(m: Mesh, id: string, material: Material) {
  const src = m.geometry, p = src.attributes.position as BufferAttribute, n = src.attributes.normal as BufferAttribute, idx = src.index!;
  const outward = id === '28' ? V(0, 0, -1) : id === '32' || id === '62' ? V(-1, 0, 0) : V(1, 0, 0);
  const right = V(0, 0, 0).crossVectors(UP, outward), shade = src.attributes._ao, shut: number[] = [], pos: number[] = [], nor: number[] = [], h: number[] = [], v: number[] = [], a = V(0, 0, 0);
  for (let i = 0; i < idx.count; i++) {
    const k = idx.getX(i - (i % 3)); if (n.getX(k) * outward.x + n.getZ(k) * outward.z < 0.9) continue;
    a.fromBufferAttribute(p, idx.getX(i)).multiply(m.scale).add(m.position);
    h.push(a.dot(right)); v.push(a.y); a.addScaledVector(outward, 0.0002); pos.push(a.x, a.y, a.z); nor.push(outward.x, 0, outward.z); if (shade) shut.push(shade.getX(idx.getX(i)));
  }
  const min = (l: number[]) => l.reduce((x, y) => Math.min(x, y), Infinity), max = (l: number[]) => l.reduce((x, y) => Math.max(x, y), -Infinity);
  const h0 = min(h), v0 = min(v), hw = max(h) - h0, vh = max(v) - v0;
  const g = new BufferGeometry(); if (shut.length) g.setAttribute('_ao', new BufferAttribute(new Float32Array(shut), 1));
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(h.flatMap((x, i) => [(x - h0) / hw, (v[i]! - v0) / vh])), 2));
  const { normalMap } = material as MeshStandardMaterial;
  normalMap!.repeat.set(hw / STICKER, vh / STICKER); normalMap!.offset.set((+id * 0.37) % 1, (+id * 0.61) % 1); // another piece of it for each panel
  const mesh = new Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
