import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { buildCity } from "./city";
import { buildBeam, buildPost, buildSteam } from "./fx";
import type { Drawn, Region } from "./cards";
import type { SceneInfo, View } from "../types";

/* The room: loads public/room (built by scripts/room), paints the baked atlases on, keeps the live
   surfaces (calendar, projector screen, posters, labels) drawn, moves the camera between views and
   tells the page what the pointer is over. No React in here; RoomApp talks to it. */

const BASE = "/room/";
const ATLAS: Record<string, string> = { shell: "atlas_shell", desk: "atlas_desk", props: "atlas_props", books: "atlas_books", plant: "atlas_plant" };

/** the tube's curve: shared by its shader and the click test */
const CRT_K = 0.07, CRT_S = 0.915;
function crtWarp(uv: THREE.Vector2) {
  const cx = uv.x * 2 - 1, cy = uv.y * 2 - 1, k = (1 + CRT_K * (cx * cx + cy * cy)) * CRT_S;
  return new THREE.Vector2(cx * k * 0.5 + 0.5, cy * k * 0.5 + 0.5);
}
const FIGURES = ["figure_pirate", "figure_saiyan", "figure_gon", "figure_killua", "figure_gojo", "figure_yuji",
  "figure_edward", "figure_alphonse", "figure_mob", "figure_reigen"];

export type Hit =
  | { kind: "action"; action: string; label: string }
  | { kind: "card"; id: string }
  | { kind: "view"; view: View; label: string }
  | { kind: "toy"; name: string; label: string };

export interface Settings {
  quality: "auto" | "full" | "smooth";
  glow: boolean;
  grain: boolean;
  motion: boolean;
  fps: boolean;
}
export const DEFAULT_SETTINGS: Settings = { quality: "auto", glow: true, grain: true, motion: true, fps: false };

export interface EngineEvents {
  progress(p: number): void;
  key(code: string): void;
  fps(fps: number): void;
  ready(): void;
  hover(hit: Hit | null, x: number, y: number): void;
  click(hit: Hit): void;
  installed(id: string): void;
  /** Lightning struck outside: the sound follows a moment later. */
  thunder(big: boolean): void;
  /** A firework burst over the city `delay` seconds from now; the bang is the page's to play. */
  burst(delay: number): void;
  /** Something hidden was found ("wish": the ball, seven times). */
  secret(name: string): void;
}

type Pose = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };

/** how far the visitor can turn from the desk: enough for the projector and the shelves, never the back wall */
const YAW = 1.2;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class RoomEngine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  info!: SceneInfo;
  private ev: Partial<EngineEvents>;
  private raf = 0;
  private clock = new THREE.Clock();
  private city?: ReturnType<typeof buildCity>;
  private pickables: THREE.Object3D[] = [];
  private nodes = new Map<string, THREE.Object3D>();
  private live = new Map<string, THREE.MeshBasicMaterial>();
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2(9, 9);
  private sway = new THREE.Vector2();
  private pose!: Pose;
  private from!: Pose;
  private to!: Pose;
  private tween = 1;
  /** overall brightness, eased toward a target per view */
  private gain = 1;
  private gainTarget = 1;
  private tweenDur = 1.4;
  private cardHome = new Map<string, THREE.Matrix4>();
  private installedId: string | null = null;
  private anims: { t: number; dur: number; step(k: number): void; done?(): void }[] = [];
  private toys = new Map<string, number>();     // toy name -> time it was clicked
  private reduced = false;
  private dpr = 1;
  private slowFrames = 0;
  private hovered: Hit | null = null;
  private disposed = false;
  private canvas: HTMLCanvasElement;
  private post?: ReturnType<typeof buildPost>;
  private beam?: ReturnType<typeof buildBeam>;
  /** steam off the chai, and where the mug's rim is in its pivot's own space */
  private steam?: { fx: ReturnType<typeof buildSteam>; rim: THREE.Vector3 };
  /** hover glow per clickable thing: its own copies of its materials, and how lit up it is */
  private glow = new Map<THREE.Object3D, { mats: THREE.Material[]; k: number }>();
  private gloss: (THREE.MeshPhysicalMaterial)[] = [];
  private hoverRoot: THREE.Object3D | null = null;
  private moving = new Set<THREE.Object3D>();
  /** looking around from the home spot: radians off the home direction, and how fast it's turning */
  private look = { yaw: 0, pitch: 0 };
  private dragging: { x: number; y: number; moved: boolean } | null = null;
  private settings: Settings = { ...DEFAULT_SETTINGS };
  private clockStopped: number | null = null;   // the time the battery came out
  private keyBase = new Map<string, number>();
  private pressed = new Set<string>();
  private frames = 0; private fpsT = 0;
  /** every part that turns or swings hangs from a pivot of its own: compressed nodes carry an unpacking
   *  scale and offset, so rotating the node itself would swing it about the wrong point */
  private pivots = new Map<string, THREE.Group>();
  /** the desk lamp: 0 on, 1 off, crossfading two bakes of the room */
  private lampOff = { value: 0 };
  private lampTarget = 0;
  private lampReady = false;
  /** how the room is lit, put back together from the two bakes (see loadLampOff): the desk lamp's
   *  own light, everything else, and how far past white the bulb is. Eased in once both bakes are here. */
  private light = { key: { value: 1 }, fill: { value: 1 }, bulb: { value: 0 } };
  lighting = { key: 1.35, fill: 0.76, bulb: 2.4 };
  private relightAt = -1;
  private glints = { lamp: new THREE.PointLight(0xffd2a0, 0, 0, 2), window: new THREE.PointLight(0x9db8ff, 0, 0, 2) };
  glint = { lamp: 3.5, window: 1.6 };
  private envFresh = true;
  private curtainK = 0; private curtainTarget = 0;
  /** a poster lifted off the wall to look at */
  private card?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private dim?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private cardK = 0; private cardOn = false;
  private regions = new Map<string, { regions: Region[]; w: number; h: number; flipY: boolean }>();
  /** the old monitor's tube: time and power for its shader (curve, scanlines, warm-up) */
  private crt = { time: { value: 0 }, power: { value: 0 }, tint: { value: new THREE.Vector3(1, 0.75, 0.4) } };
  private crtOn = 0;
  /** lightning over the city: when the last strike was and how bright, and when the next is due */
  private flash = { at: -99, amp: 1 };
  private nextStrike = 0;
  /** snow: how far the rain has turned (eased), and where it is heading */
  private snowK = 0; private snowTarget = 0;
  /** fireworks: a show runs until `until`, a shell going up every so often */
  private fw = { until: -1, next: 0, rate: 1 };
  private ballClicks = 0;

  /** Makes its own canvas inside `host`: two engines must never share a WebGL context
   *  (React mounts twice in development, and the first one may still be loading). */
  constructor(host: HTMLElement, events: Partial<EngineEvents>) {
    this.ev = events;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "room-canvas";
    this.canvas.setAttribute("aria-hidden", "true");
    host.prepend(this.canvas);
    const canvas = this.canvas;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.dpr = Math.min(devicePixelRatio, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.02, 200);
    this.scene.background = new THREE.Color("#05060a");
  }

  /** Replace or add event handlers after construction (the page's click handler changes with state). */
  setEvents(ev: Partial<EngineEvents>) { Object.assign(this.ev, ev); }

  // ------------------------------------------------------------------ loading
  async load() {
    this.info = await (await fetch(BASE + "scene.json")).json();
    const tl = new THREE.TextureLoader();
    let done = 0;
    const total = Object.keys(ATLAS).length + 2;   // the model, each atlas, the live surfaces
    const tick = () => this.ev.progress?.(++done / total);
    const tex = (url: string, srgb = true) =>
      tl.loadAsync(url).then((t) => {
        t.flipY = false;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        return t;
      });

    const gltfP = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASE + "room.glb").then((g) => (tick(), g));
    const atlasP = Promise.all(Object.entries(ATLAS).map(async ([k, f]) => [k, await tex(`${BASE}${f}.webp`).then((t) => (tick(), t))] as const));
    const [gltf, atlases] = await Promise.all([gltfP, atlasP]);
    if (this.disposed) return;
    const atlasMat = Object.fromEntries(atlases.map(([k, t]) => [k, new THREE.MeshBasicMaterial({ map: t })]));

    const liveLoads: Promise<void>[] = [];
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) { if (o.name) this.nodes.set(o.name, o); return; }
      this.nodes.set(o.name, o);
      const mname: string = (o.material as THREE.Material).name || "";
      if (mname.startsWith("atlas_")) {
        o.material = atlasMat[mname.slice(6)];
      } else if (mname.startsWith("live_")) {
        const name = mname.slice(5);
        const m = new THREE.MeshBasicMaterial({ color: 0xffffff, lightMapIntensity: 1.25 });
        o.material = m; this.live.set(name, m);
        if (name.endsWith("_screen") && name !== "screen") {   // the phone and the monitor give off their own light
          if (name === "crt_screen") this.crtShader(m); else this.screenGlow(m, 0.45);
          return;
        }
        if (name === "screen") m.lightMapIntensity = 1.15;   // projected white: bright, but the paper must not burn out
        liveLoads.push((async () => {
          const shade = await tex(`${BASE}shade_${name}.webp`);
          shade.channel = 0;
          m.lightMap = shade;
          const img = this.info.live[name]?.image;
          if (img) m.map = await tex(`${BASE}${name.startsWith("poster") ? "posters" : "labels"}/${img}`);
          m.needsUpdate = true;
        })());
      }
    });
    await Promise.all(liveLoads); tick();
    if (this.disposed) return;
    this.scene.add(gltf.scene);

    // the city outside and rain on the glass
    const [ex, ey, ez] = this.info.home.pos;
    this.city = buildCity(this.info.window, { x: ex, y: ey, z: ez });
    this.scene.add(this.city.group);

    // the projector's beam, from the lens to the screen
    const scr = this.info.live.screen;
    this.beam = buildBeam(new THREE.Vector3(...this.info.lens), new THREE.Vector3(...scr.pos),
      new THREE.Vector3(...scr.normal).normalize(), scr.size[0], scr.size[1]);
    this.scene.add(this.beam.group);
    this.post = buildPost(this.renderer, this.scene, this.camera);
    this.scene.add(this.camera);


    // glossy things keep their baked look and gain real reflections (Felix's trick: lightmap + env map)
    this.glossify();

    // pickables: the things that do something
    const pick = (name: string, hit: Hit) => {
      const n = this.nodes.get(name);
      if (!n) return;
      const mats: THREE.MeshBasicMaterial[] = [];
      n.traverse((c) => {
        c.userData.hit = hit; c.userData.root = n;
        if (c instanceof THREE.Mesh && (c.material instanceof THREE.MeshBasicMaterial || c.material instanceof THREE.MeshPhysicalMaterial)) {
          // atlas materials are shared: copy one so only this thing lights up. Live and glossy ones are already its own.
          const own = [...this.live.values()].includes(c.material as THREE.MeshBasicMaterial) || c.material instanceof THREE.MeshPhysicalMaterial;
          if (!own && !c.material.name.startsWith("own:")) { c.material = c.material.clone(); c.material.name = "own:" + c.material.name; }
          mats.push(c.material);
        }
      });
      this.glow.set(n, { mats, k: 0 });
      this.pickables.push(n);
    };
    for (const id of this.info.cards) {
      const n = this.nodes.get(`gpu_${id}`);
      if (!n) continue;
      this.cardHome.set(id, n.matrix.clone());
      pick(`gpu_${id}`, { kind: "card", id });
    }
    pick("screen", { kind: "view", view: { kind: "projector" }, label: "Projector" });
    pick("screen_stand", { kind: "view", view: { kind: "projector" }, label: "Projector" });
    pick("badge", { kind: "view", view: { kind: "about" }, label: "About me" });
    pick("notebook", { kind: "action", action: "href:/writing", label: "Writing" });
    pick("phone", { kind: "view", view: { kind: "contact" }, label: "Contact" });
    pick("crt", { kind: "view", view: { kind: "terminal" }, label: "" });
    pick("crt_screen", { kind: "view", view: { kind: "terminal" }, label: "" });
    pick("polaroid_photo", { kind: "view", view: { kind: "about" }, label: "" });
    pick("calendar", { kind: "view", view: { kind: "year" }, label: "This year" });
    pick("resume", { kind: "view", view: { kind: "resume" }, label: "Résumé" });
    pick("tray", { kind: "view", view: { kind: "resume" }, label: "Résumé" });
    pick("mug", { kind: "toy", name: "mug", label: "Chai" });
    pick("clock", { kind: "toy", name: "clock", label: "" });
    pick("clock_face", { kind: "toy", name: "clock", label: "" });
    pick("clock_battery", { kind: "toy", name: "clock", label: "" });
    for (let i = 0; this.nodes.has(`book_${i}`); i++) pick(`book_${i}`, { kind: "view", view: { kind: "books", book: i }, label: `book:${i}` });
    for (const [name, n] of this.nodes) if (name.startsWith("key_")) this.keyBase.set(name.slice(4), n.position.y);
    pick("plant", { kind: "toy", name: "plant", label: "" });
    pick("bench_fan", { kind: "toy", name: "fan", label: "" });
    pick("bench", { kind: "toy", name: "fan", label: "" });
    pick("keyboard", { kind: "toy", name: "keyboard", label: "" });
    pick("lamp", { kind: "toy", name: "lamp", label: "" });
    for (let i = 0; i < 6; i++) {
      pick(`poster_${i}`, { kind: "toy", name: `poster_${i}`, label: "" });
      pick(`poster_frame_${i}`, { kind: "toy", name: `poster_${i}`, label: "" });
    }
    pick("curtain_l", { kind: "toy", name: "curtains", label: "" });
    pick("curtain_r", { kind: "toy", name: "curtains", label: "" });
    for (const f of FIGURES) pick(f, { kind: "toy", name: f, label: "" });
    pick("dragonball", { kind: "toy", name: "dragonball", label: "" });
    this.makePivots();
    this.makeSteam();


    // the loader showed this framing out of focus: start a step back from it and push in
    this.resize();
    const hp = this.homePose();
    this.pose = { pos: hp.pos.clone().add(new THREE.Vector3(0, 0.04, 0.38)), look: hp.look.clone(), fov: hp.fov + 3 };
    this.from = this.clonePose(this.pose); this.to = this.clonePose(this.pose);
    this.applyPose(this.pose);
    this.go({ kind: "home" }, false, 2.6);
    this.listen();
    this.resize();
    this.ev.ready?.();
    this.raf = requestAnimationFrame(this.frame);
    setTimeout(() => !this.disposed && this.captureEnv(), 1500);
    this.loadLampOff(Object.fromEntries(atlases));
  }

  // ------------------------------------------------------------------ live surfaces
  /** Draw on a live surface (calendar, screen): the page hands over a canvas. */
  setSurface(name: string, canvas: HTMLCanvasElement) {
    const m = this.live.get(name);
    if (!m) return;
    if (m.map instanceof THREE.CanvasTexture && m.map.image === canvas) { m.map.needsUpdate = true; return; }
    const t = new THREE.CanvasTexture(canvas);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    m.map?.dispose(); m.map = t; m.needsUpdate = true;
  }

  // ------------------------------------------------------------------ views
  private clonePose(p: Pose): Pose { return { pos: p.pos.clone(), look: p.look.clone(), fov: p.fov }; }

  /** Camera pose that looks at `center` from direction `n` (unit, object -> camera), far enough to
   *  fit a w x h area, with the object nudged clear of the panel: left of it on wide screens, above
   *  the bottom sheet on narrow ones. */
  private frame3(center: THREE.Vector3, n: THREE.Vector3, w: number, h: number, fov = 40): Pose {
    const aspect = this.camera.aspect;
    const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    // the thing fills ~84% of the height, or ~92% of the width on a narrow screen
    const dist = Math.max(h / 2 / t / 0.84, w / 2 / (t * aspect) / 0.92);
    return { pos: center.clone().addScaledVector(n, dist), look: center.clone(), fov };
  }

  private faceOn(name: string, fill = 1.1, lean = 0.32): Pose {
    const s = this.info.live[name];
    const n = new THREE.Vector3(...s.normal).normalize();
    if (n.y > 0.9) n.add(new THREE.Vector3(0, 0, lean)).normalize();   // lying on the desk: lean back a little, as a head does
    return this.frame3(new THREE.Vector3(...s.pos), n, s.size[0] * fill, s.size[1] * fill);
  }

  /** Looking down at something on the desk from above and in front. */
  private desk(name: string, size: number, tilt = 0.55): Pose {
    const n = this.nodes.get(name)!;
    const c = new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(0, 1, tilt).normalize();
    return this.frame3(c, dir, size, size * 0.75);
  }

  /** The desk from the chair. A phone held upright sees too little of it: step back and centre on the desk. */
  private homePose(): Pose {
    const h = this.info.home;
    const pos = new THREE.Vector3(...h.pos), look = new THREE.Vector3(...h.look);
    const portrait = THREE.MathUtils.clamp((1.1 - this.camera.aspect) / 0.6, 0, 1);
    pos.add(new THREE.Vector3(-0.22, 0.1, 0.75).multiplyScalar(portrait));
    look.add(new THREE.Vector3(-0.3, 0.06, 0).multiplyScalar(portrait));
    return { pos, look, fov: h.fov + 14 * portrait };
  }

  poseFor(v: View): Pose {
    switch (v.kind) {
      case "home": case "poster": return this.homePose();
      case "projector": return this.faceOn("screen", 1.08);
      case "year": return this.faceOn("calendar", 1.05);
      case "about": case "work": case "writing": case "online": case "terminal": return this.faceOn("crt_screen", 1.45);
      case "contact": return this.faceOn("phone_screen", 1.25);
      // the lamp's head hangs over the tray: lean further back so it stays out of the way of the page
      case "resume": return this.faceOn("resume_page", 1.08, 0.7);
      case "books": {
        // the books and the figurines standing beside them, all along the shelf
        const sp = Object.entries(this.info.live).filter(([k]) => k.startsWith("spine_")).map(([, v]) => v);
        const pts = sp.map((v) => new THREE.Vector3(...v.pos));
        for (const f of FIGURES) { const n = this.nodes.get(f); if (n) pts.push(n.getWorldPosition(new THREE.Vector3())); }
        const box = new THREE.Box3().setFromPoints(pts);
        const c = box.getCenter(new THREE.Vector3()); c.y = pts[0].y;
        const w = box.max.z - box.min.z + 0.14;
        return this.frame3(c, new THREE.Vector3(...sp[0].normal).normalize(), w * 1.1, 0.3);
      }
    }
  }

  go(v: View, instant = false, dur?: number) {
    this.look.yaw = 0; this.look.pitch = 0;
    this.from = this.clonePose(this.pose);
    this.to = this.poseFor(v);
    this.gainTarget = v.kind === "books" ? 1.7 : 1;   // the shelf is the far, dim corner of the room
    const d = this.from.pos.distanceTo(this.to.pos);
    this.tweenDur = this.reduced || instant ? 0.001 : dur ?? THREE.MathUtils.clamp(0.9 + d * 0.35, 1.0, 2.2);
    this.tween = 0;
  }

  // ------------------------------------------------------------------ cards
  /** Moves a card from the rack into the bench slot (and the one there back to the rack). A project
   *  with no card in the rack leaves the bench as it is. */
  install(id: string, instant = false) {
    if (id === this.installedId || !this.nodes.has(`gpu_${id}`)) return;
    const prev = this.installedId;
    this.installedId = id;
    const slot = new THREE.Matrix4().makeTranslation(...(this.info.slot as [number, number, number]));
    const parentInv = (n: THREE.Object3D) => new THREE.Matrix4().copy(n.parent!.matrixWorld).invert();
    const move = (n: THREE.Object3D, toLocal: THREE.Matrix4, delay: number, then?: () => void) => {
      const a = { p: n.position.clone(), q: n.quaternion.clone() };
      const b = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
      toLocal.decompose(b.p, b.q, b.s);
      const lift = 0.16;
      const dur = instant || this.reduced ? 0.001 : 1.1;
      this.moving.add(n);
      this.anims.push({
        t: -delay, dur,
        step: (k) => {
          const e = ease(k);
          n.position.lerpVectors(a.p, b.p, e);
          n.position.y += Math.sin(Math.PI * Math.min(1, k * 1.15)) * lift;
          n.quaternion.slerpQuaternions(a.q, b.q, ease(Math.min(1, k * 1.3)));
        },
        done: () => { this.moving.delete(n); then?.(); },
      });
    };
    if (prev) {
      const n = this.nodes.get(`gpu_${prev}`)!;
      move(n, this.cardHome.get(prev)!.clone(), 0);
    }
    const n = this.nodes.get(`gpu_${id}`)!;
    n.updateWorldMatrix(true, false);
    move(n, parentInv(n).multiply(slot), prev ? 0.45 : 0, () => {
      this.toys.set("fan", this.clock.elapsedTime);
      this.ev.installed?.(id);
    });
  }

  // ------------------------------------------------------------------ input
  private onMove = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (e.pointerType === "mouse") this.sway.set(this.pointer.x, this.pointer.y);
    const hit = this.pick();
    if (hit !== this.hovered || hit) this.ev.hover?.(hit, e.clientX, e.clientY);
    this.hoverRoot = this.lastRoot;
    this.hovered = hit;
    this.canvas.style.cursor = hit ? "pointer" : "";
  };
  private onLeave = () => { this.pointer.set(9, 9); this.hovered = null; this.hoverRoot = null; this.ev.hover?.(null, 0, 0); this.canvas.style.cursor = ""; };
  private down = { x: 0, y: 0 };
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY };
    this.dragging = { x: e.clientX, y: e.clientY, moved: false };
  };
  private onDrag = (e: PointerEvent) => {
    if (!this.dragging || !this.atHome()) return;
    const dx = e.clientX - this.dragging.x, dy = e.clientY - this.dragging.y;
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8) this.dragging.moved = true;
    this.look.yaw = THREE.MathUtils.clamp(this.look.yaw + dx * 0.0045, -YAW, YAW); this.look.pitch = THREE.MathUtils.clamp(this.look.pitch + dy * 0.003, -0.6, 0.5);
    this.dragging.x = e.clientX; this.dragging.y = e.clientY;
  };
  private onDragEnd = () => { this.dragging = null; };
  private onKey = (e: KeyboardEvent, down: boolean) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (!this.keyBase.has(e.code)) return;
    if (down) { if (!this.pressed.has(e.code)) this.ev.key?.(e.code); this.pressed.add(e.code); }
    else this.pressed.delete(e.code);
  };
  private onKeyDown = (e: KeyboardEvent) => this.onKey(e, true);
  private onKeyUp = (e: KeyboardEvent) => this.onKey(e, false);
  private onBlur = () => this.pressed.clear();
  private atHome() { return this.tween >= 1 && this.isHome(); }
  private onUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8) return;
    this.onMove(e);
    const hit = this.pick();
    if (this.cardOn) { this.ev.click?.({ kind: "view", view: { kind: "home" }, label: "" }); return; }
    if (this.clockStopped !== null && this.lastRoot?.name === "clock_battery") { this.toys.set("clock", this.clock.elapsedTime); this.clickClock(); return; }
    if (!hit) return;
    if (hit.kind === "toy") this.toys.set(hit.name, this.clock.elapsedTime);
    if (hit.kind === "toy" && hit.name === "clock") return this.clickClock(), this.ev.click?.(hit);
    if (hit.kind === "toy" && hit.name === "lamp") this.toggleLamp();
    if (hit.kind === "toy" && hit.name === "curtains") this.toggleCurtains();
    if (hit.kind === "toy" && hit.name === "dragonball" && ++this.ballClicks % 7 === 0) this.wish();
    if (hit.kind === "toy" && hit.name === "keyboard") { for (let i = 0; i < 6; i++) setTimeout(() => this.tapRandomKey(), i * 90); }
    this.ev.click?.(hit);
  };

  private lastRoot: THREE.Object3D | null = null;
  /** Which region of a drawn surface (card or projector screen) a hit landed on. */
  private regionAt(name: string, uv?: THREE.Vector2): Hit | null {
    const r = this.regions.get(name);
    if (!r || !uv) return null;
    if (name === "crt_screen") uv = crtWarp(uv);
    const x = uv.x * r.w, y = (r.flipY ? 1 - uv.y : uv.y) * r.h;
    const hit = r.regions.find((g) => x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h);
    return hit ? { kind: "action", action: hit.action, label: hit.label } : null;
  }

  private pick(): Hit | null {
    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects(this.pickables, true);
    // links drawn on live surfaces work once you're looking at them
    const on = hits[0]?.object.name;
    if (on && this.regions.has(on) && !this.atHome()) {
      const r = this.regionAt(on, hits[0].uv);
      if (r) { this.lastRoot = null; return r; }
    }
    this.lastRoot = (hits[0]?.object.userData.root as THREE.Object3D) ?? null;
    return (hits[0]?.object.userData.hit as Hit) ?? null;
  }

  private listen() {
    this.canvas.addEventListener("pointermove", this.onMove);
    this.canvas.addEventListener("pointerleave", this.onLeave);
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.canvas.addEventListener("pointerup", this.onUp);
    addEventListener("pointermove", this.onDrag);
    addEventListener("pointerup", this.onDragEnd);
    addEventListener("keydown", this.onKeyDown);
    addEventListener("keyup", this.onKeyUp);
    addEventListener("blur", this.onBlur);
    addEventListener("resize", this.resize);
  }

  resize = () => {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.post?.setSize(w, h, this.dpr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  // ------------------------------------------------------------------ frame
  private applyPose(p: Pose) {
    // between wide and portrait (a tablet, a narrow window) the home view widens a little so the desk fits
    const narrow = THREE.MathUtils.clamp((1.5 - this.camera.aspect) / 0.4, 0, 1);
    this.camera.fov = p.fov + narrow * 8 * (this.tween >= 1 && this.isHome() ? 1 : 0);
    this.camera.position.copy(p.pos);
    const down = new THREE.Vector3().subVectors(p.look, p.pos).normalize().y < -0.97;
    this.camera.up.set(0, down ? 0 : 1, down ? -1 : 0);
    this.camera.lookAt(p.look);
    this.camera.updateProjectionMatrix();
  }
  private isHome() { return this.to.pos.distanceTo(this.homePose().pos) < 0.01; }

  private frame = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;

    // camera: tween between views, then a little sway toward the pointer
    if (this.tween < 1) {
      this.tween = Math.min(1, this.tween + dt / this.tweenDur);
      // the look turns first, as a head does, then the body follows, rising a little on the way
      const kl = ease(Math.min(1, this.tween * 1.6));
      const k = ease(Math.max(0, (this.tween - 0.12) / 0.88));
      this.pose.pos.lerpVectors(this.from.pos, this.to.pos, k);
      this.pose.pos.y += Math.sin(Math.PI * k) * Math.min(0.08, this.from.pos.distanceTo(this.to.pos) * 0.05);
      this.pose.look.lerpVectors(this.from.look, this.to.look, kl);
      this.pose.fov = THREE.MathUtils.lerp(this.from.fov, this.to.fov, k);
    }
    // looking around from the home spot: drag, or rest the pointer near an edge and the view turns
    if (this.atHome() && !this.cardOn) {
      if (!this.dragging && !this.hovered && Math.abs(this.pointer.x) <= 1) {
        const edge = (v: number, from = 0.62) => Math.sign(v) * Math.pow(Math.max(0, (Math.abs(v) - from) / (1 - from)), 2);
        this.look.yaw = THREE.MathUtils.clamp(this.look.yaw - edge(this.pointer.x) * dt * 1.5, -YAW, YAW);
        this.look.pitch = THREE.MathUtils.clamp(this.look.pitch + edge(this.pointer.y, 0.7) * dt * 0.8, -0.6, 0.5);
      }
      const hp = this.homePose();
      const base = hp.look.clone().sub(hp.pos);
      const len = base.length();
      const dir = base.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.look.yaw);
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      dir.applyAxisAngle(right, this.look.pitch);
      this.pose.look.copy(this.pose.pos).addScaledVector(dir, len);
    }
    const p = this.clonePose(this.pose);
    if (this.settings.motion && !this.reduced) {
      const amt = this.isHome() ? 0.06 : 0.012;
      p.pos.x += this.sway.x * amt; p.pos.y += this.sway.y * amt * 0.6;
      p.pos.y += Math.sin(t * 0.4) * 0.003;
    }
    this.applyPose(p);

    // card moves
    for (const a of this.anims) {
      a.t += dt;
      if (a.t >= 0) a.step(Math.min(1, a.t / a.dur));
    }
    for (const a of this.anims.filter((a) => a.t >= a.dur)) a.done?.();
    this.anims = this.anims.filter((a) => a.t < a.dur);

    // toys
    const since = (name: string) => t - (this.toys.get(name) ?? -99);
    const P = (n: string) => this.pivots.get(n);
    const fan = P("bench_fan");
    if (fan) fan.rotation.z += dt * (this.installedId ? 7 + 30 * Math.exp(-since("fan") * 0.6) : 2);
    for (const s of ["projector_spool_takeup", "projector_spool_feed"]) { const n = P(s); if (n) n.rotation.x -= dt * 1.4; }
    const mug = P("mug");
    if (mug) {
      const k = since("mug");
      const lift = k < 2.2 ? Math.sin(Math.min(1, k / 2.2) * Math.PI) : 0;
      mug.userData.y0 ??= mug.position.y;
      mug.position.y = mug.userData.y0 + lift * 0.09;
      mug.rotation.z = lift * 0.45;
      if (this.steam) {
        mug.updateWorldMatrix(true, false);
        this.steam.fx.tick(t, this.camera, mug.localToWorld(this.steam.rim.clone()));
        this.steam.fx.setOn(k < 2.2 ? 1 - Math.min(1, k * 3) : Math.min(1, (k - 2.2) / 4));   // a sip, then it rises again
      }
    }
    const plant = P("plant");
    if (plant) {
      const k = since("plant");
      plant.rotation.z = Math.sin(t * 0.9) * 0.006 + (k < 3 ? Math.sin(k * 14) * Math.exp(-k * 1.6) * 0.05 : 0);
    }
    for (const f of FIGURES) {
      const n = P(f); if (!n) continue;
      const k = since(f); n.userData.y0 ??= n.position.y;
      const up = k >= 0 && k < 0.8;   // a wave sets each one's turn a little ahead of now
      n.position.y = n.userData.y0 + (up ? Math.sin((k / 0.8) * Math.PI) * 0.05 : 0); n.rotation.y = up ? (k / 0.8) * Math.PI * 2 : 0;
    }
    const ball = P("dragonball");
    if (ball) { const k = since("dragonball"); ball.rotation.y += dt * (0.15 + (k >= 0 && k < 3 ? 9 * Math.exp(-k * 1.5) : 0)); }
    // curtains: gathered open, drawn shut on a click
    this.curtainK += (this.curtainTarget - this.curtainK) * Math.min(1, dt * 2.2);
    for (const c of ["curtain_l", "curtain_r"]) {
      const n = P(c); if (n) n.scale.x = 1 + (n.userData.closed - 1) * ease(this.curtainK);
    }
    // the lamp: on almost at once with a flicker of the filament, off quickly
    if (this.lampReady) {
      const k = since("lamp");
      const flicker = this.lampTarget === 0 && k < 0.35 ? (Math.sin(k * 90) > 0.2 ? 0.5 : 0) * (1 - k / 0.35) : 0;
      this.lampOff.value += (this.lampTarget - this.lampOff.value) * Math.min(1, dt * (this.lampTarget ? 14 : 9));
      this.lampOff.value = THREE.MathUtils.clamp(this.lampOff.value + flicker, 0, 1);
      if (Math.abs(this.lampOff.value - this.lampTarget) < 0.002 && this.toys.has("lamp") && k > 0.6 && !this.envFresh) { this.captureEnv(); this.envFresh = true; }
      if (k < 0.6) this.envFresh = false;
      // the second bake arrives during the push-in: ease the room into its own light, then let the
      // reflections see it
      const r = this.reduced ? 1 : ease(THREE.MathUtils.clamp((t - this.relightAt) / 1.2, 0, 1));
      const L = this.lighting;
      this.light.key.value = 1 + (L.key - 1) * r; this.light.fill.value = 1 + (L.fill - 1) * r; this.light.bulb.value = L.bulb * r;
      this.glints.lamp.intensity = this.glint.lamp * r * (1 - this.lampOff.value);
      this.glints.window.intensity = this.glint.window * r;
      if (r === 1 && this.relightAt >= 0) { this.relightAt = -1e9; this.captureEnv(); }
    }
    this.tickPoster(dt);

    // hover: the thing under the pointer brightens; a card in the rack slides up a little
    for (const [root, g] of this.glow) {
      const target = root === this.hoverRoot ? 1 : 0;
      g.k += (target - g.k) * Math.min(1, dt * 10);
      const lift = (m: THREE.Material, v: number) => {
        if (m instanceof THREE.MeshPhysicalMaterial) m.emissiveIntensity = v; else (m as THREE.MeshBasicMaterial).color.setScalar(v);
      };
      if (g.k < 0.002 && target === 0) { if (g.k !== 0) { g.k = 0; for (const m of g.mats) lift(m, 1); } continue; }
      for (const m of g.mats) lift(m, 1 + 0.16 * g.k);
      const id = root.name.startsWith("gpu_") ? root.name.slice(4) : null;
      if (id && id !== this.installedId && !this.moving.has(root)) {
        const home = this.cardHome.get(id)!;
        root.position.setFromMatrixPosition(home).y += 0.024 * g.k;
      }
    }

    this.tickClock();
    // the tube warms up when you sit at it and stays on
    this.crt.time.value = t;
    this.crt.power.value += (this.crtOn - this.crt.power.value) * Math.min(1, dt * (this.crtOn ? 1.6 : 4));
    for (const [code, y0] of this.keyBase) {
      const n = this.nodes.get(`key_${code}`)!;
      const target = y0 - (this.pressed.has(code) ? 0.0035 : 0);
      n.position.y += (target - n.position.y) * Math.min(1, dt * 30);
    }

    // lightning, now and then: two quick pulses behind the skyline, and a little of it reaches the room
    if (!this.reduced && t > this.nextStrike) {
      if (this.nextStrike) this.strike();
      this.nextStrike = t + (this.nextStrike ? 45 + Math.random() * 70 : 20 + Math.random() * 30);
    }
    const fk = t - this.flash.at;
    const flash = fk < 1.4 ? this.flash.amp * Math.max(Math.exp(-fk * 10), fk > 0.2 ? 0.7 * Math.exp(-(fk - 0.2) * 6) : 0) : 0;
    this.city?.tick(t, flash);
    this.snowK += (this.snowTarget - this.snowK) * Math.min(1, dt * 0.6);   // rain turns to snow over a few seconds
    this.city?.setSnow(this.snowK);
    const glow = this.tickFireworks(t);
    this.beam?.tick(t, this.renderer.getPixelRatio() * this.canvas.clientHeight * 0.0016);
    this.gain += (this.gainTarget - this.gain) * (this.reduced ? 1 : Math.min(1, dt * 2.5));
    this.glints.window.intensity *= 1 + flash * 3 + glow * 20;   // lightning and fireworks flare in the glossy things too
    this.post?.setGain(this.gain * (1 + flash * 0.07 + glow));
    if (this.post) this.post.render(t); else this.renderer.render(this.scene, this.camera);
    this.frames++;
    if (t - this.fpsT > 0.5) { if (this.settings.fps) this.ev.fps?.(Math.round(this.frames / (t - this.fpsT))); this.frames = 0; this.fpsT = t; }
    if (this.settings.quality === "auto") this.adapt(dt);
  };

  /** Draws fewer pixels when frames drag, like Felix's Auto setting. */
  private adapt(dt: number) {
    if (dt > 1 / 40) this.slowFrames++; else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames < 45) return;
    this.slowFrames = 0;
    if (this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.5); this.renderer.setPixelRatio(this.dpr); this.resize(); }
    else if (this.post?.bloom.enabled) this.post.bloom.enabled = false;        // glow goes before resolution does
    else if (this.dpr > 0.75) { this.dpr = 0.75; this.renderer.setPixelRatio(this.dpr); this.resize(); }
  }

  /** Development: one frame at a given size, as a JPEG data URL. */
  capture(w: number, h: number) {
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight;
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.post?.setSize(w, h, 1);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.post) this.post.render(this.clock.elapsedTime); else this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL("image/jpeg", 0.88);
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(cw, ch, false); this.resize();
    return url;
  }

  // ------------------------------------------------------------------ pivots
  /** Hangs a node from a pivot at `at` (world space), oriented `q`. The node keeps its place. */
  private pivot(name: string, at: THREE.Vector3, q = new THREE.Quaternion()) {
    const n = this.nodes.get(name);
    if (!n?.parent) return;
    const g = new THREE.Group(); g.name = `pivot:${name}`;
    g.position.copy(at); g.quaternion.copy(q);
    n.parent.add(g); g.updateMatrixWorld(true);
    g.attach(n);
    g.userData.q0 = g.quaternion.clone();
    this.pivots.set(name, g);
    return g;
  }
  private makePivots() {
    const box = (n: string) => new THREE.Box3().setFromObject(this.nodes.get(n)!);
    const centre = (n: string) => box(n).getCenter(new THREE.Vector3());
    const bottom = (n: string) => { const b = box(n); return new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2); };
    for (const n of ["bench_fan", "projector_spool_takeup", "projector_spool_feed", "dragonball"]) if (this.nodes.has(n)) this.pivot(n, centre(n));
    for (const n of ["mug", "plant", ...FIGURES]) if (this.nodes.has(n)) this.pivot(n, bottom(n));
    // clock hands turn about the face's centre, on its normal (pivot's local y)
    const face = this.info.live.clock_face;
    if (face) {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...face.normal).normalize());
      for (const h of ["hour", "minute", "second"]) if (this.nodes.has(`clock_${h}`)) this.pivot(`clock_${h}`, new THREE.Vector3(...face.pos), q);
    }
    // curtains gather towards their outer edge; closed, they reach the middle of the window
    const w = this.info.window, mid = (w.x0 + w.x1) / 2;
    for (const [n, outerMin] of [["curtain_l", true], ["curtain_r", false]] as const) {
      if (!this.nodes.has(n)) continue;
      const b = box(n), outer = outerMin ? b.min.x : b.max.x;
      const g = this.pivot(n, new THREE.Vector3(outer, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2));
      if (g) g.userData.closed = Math.abs(mid - outer) / (b.max.x - b.min.x);
    }
  }

  /** The chai is hot: find the rim (the ring of the mug's highest vertices; its handle is lower) and
   *  hang the steam over the middle of it. */
  private makeSteam() {
    const mug = this.nodes.get("mug"), pivot = this.pivots.get("mug");
    if (!mug || !pivot) return;
    mug.updateWorldMatrix(true, true);
    const pts: THREE.Vector3[] = [];
    mug.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld));
    });
    if (!pts.length) return;
    const top = Math.max(...pts.map((p) => p.y));
    const ring = pts.filter((p) => p.y > top - 0.004);
    const c = ring.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(ring.length);
    const r = Math.max(0.02, Math.max(...ring.map((p) => Math.hypot(p.x - c.x, p.z - c.z))));
    const fx = buildSteam(r);
    this.scene.add(fx.mesh);
    pivot.updateWorldMatrix(true, false);
    this.steam = { fx, rim: pivot.worldToLocal(c.clone()) };
  }

  // ------------------------------------------------------------------ the lamp
  /** Loads the lamp-off bake and teaches every baked material to crossfade to it. */
  private async loadLampOff(atlasTex: Record<string, THREE.Texture>) {
    const tl = new THREE.TextureLoader();
    const load = (u: string) => tl.loadAsync(u).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.renderer.capabilities.getMaxAnisotropy(); return t; }).catch(() => null);
    const off = new Map<THREE.Texture, THREE.Texture>();
    await Promise.all([
      ...Object.entries(atlasTex).map(async ([k, t]) => { const o = await load(`${BASE}atlas_${k}_off.webp`); if (o) off.set(t, o); }),
      ...[...this.live.entries()].map(async ([name, m]) => {
        if (!m.lightMap) return;
        const o = await load(`${BASE}shade_${name}_off.webp`); if (o) { o.channel = 0; off.set(m.lightMap, o); }
      }),
    ]);
    if (this.disposed || !off.size) return;
    const lamp = this.lampOff, { key, fill, bulb } = this.light;
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const src = m.map ?? m.emissiveMap ?? m.lightMap;
        const mapOff = (m.map && off.get(m.map)) || (m.emissiveMap && off.get(m.emissiveMap)) || (m.lightMap && off.get(m.lightMap));
        if (!src || !mapOff || m.userData.lampMix) continue;
        m.userData.lampMix = true;
        const which = m.lightMap && off.get(m.lightMap) ? "light" : m.emissiveMap ? "emissive" : "map";
        m.onBeforeCompile = (sh: THREE.WebGLProgramParametersWithUniforms) => {
          Object.assign(sh.uniforms, { mapOff: { value: mapOff }, lampOff: lamp, uKey: key, uFill: fill, uBulb: bulb });
          // The two bakes take the room apart: lamp off is everything but the desk lamp, and lamp on
          // minus lamp off is the lamp's own light. Put back together with the lamp a little stronger
          // and the rest a little dimmer, the desk is a pool of light in a dark room.
          sh.fragmentShader = /* glsl */ `uniform sampler2D mapOff;
            uniform float lampOff, uKey, uFill, uBulb;
            vec4 relight( vec4 on, vec4 off ) {
              vec3 rest = off.rgb * uFill;
              return vec4( rest + max( on.rgb - off.rgb, 0.0 ) * uKey * ( 1.0 - lampOff ), on.a );
            }
            ` + sh.fragmentShader;
          // three expands its #include chunks after this hook, so the chunks are replaced whole
          if (which === "map") sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
            #ifdef USE_MAP
              diffuseColor *= relight( texture2D( map, vMapUv ), texture2D( mapOff, vMapUv ) );
            #endif`);
          if (which === "emissive") sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `
            #ifdef USE_EMISSIVEMAP
              vec4 emOn = texture2D( emissiveMap, vEmissiveMapUv );
              vec3 em = relight( emOn, texture2D( mapOff, vEmissiveMapUv ) ).rgb;
              ${m.userData.bulb
                // the lamp itself: the off bake still has the window's fill light up inside the shade, so what
                // was blown out with the lamp on (the bulb, the shade's inside) goes dark with it. Lit, it is
                // brighter than white, so it glows.
                ? `float hot = smoothstep( 0.8, 1.0, dot( emOn.rgb, vec3( 0.3333 ) ) );
                   em *= 1.0 - 0.82 * hot * lampOff;
                   em *= 1.0 + uBulb * hot * hot * ( 1.0 - lampOff );`
                : ""}
              totalEmissiveRadiance *= em;
            #endif`);
          if (which === "light") sh.fragmentShader = sh.fragmentShader.replace("texture2D( lightMap, vLightMapUv )", "relight( texture2D( lightMap, vLightMapUv ), texture2D( mapOff, vLightMapUv ) )");
        };
        m.customProgramCacheKey = () => `lamp-${which}${m.userData.bulb ? "-bulb" : ""}`;
        m.needsUpdate = true;
      }
    });
    this.lampReady = true;
    this.relightAt = this.clock.elapsedTime;
  }

  // ------------------------------------------------------------------ a poster, lifted off the wall
  showPoster(i: number) {
    const art = this.live.get(`poster_${i}`);
    if (!art?.map) return;
    const img = art.map.image as { width: number; height: number };
    if (!this.card) {
      this.card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false }));
      this.card.renderOrder = 11; this.camera.add(this.card);
      this.dim = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      this.dim.position.z = -0.62; this.dim.renderOrder = 10; this.camera.add(this.dim);
    }
    // a copy of the poster's own picture, the right way up (its texture is set up for glTF's UVs)
    const t = art.map.clone(); t.flipY = true; t.needsUpdate = true;
    this.card.material.map?.dispose(); this.card.material.map = t; this.card.material.needsUpdate = true;
    this.card.userData.aspect = img.height / img.width;
    const n = this.nodes.get(`poster_${i}`)!;
    this.camera.updateMatrixWorld();
    if (!this.cardOn) { this.card.userData.from = this.camera.worldToLocal(n.getWorldPosition(new THREE.Vector3())); this.cardK = this.reduced ? 1 : 0; }
    this.cardOn = true;
  }
  hidePoster() { this.cardOn = false; }
  private tickPoster(dt: number) {
    const c = this.card, d = this.dim;
    if (!c || !d) return;
    this.cardK += ((this.cardOn ? 1 : 0) - this.cardK) * Math.min(1, dt * (this.cardOn ? 4.5 : 8));
    c.visible = d.visible = this.cardK > 0.01;
    if (!c.visible) return;
    const dist = 0.6, vh = 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), vw = vh * this.camera.aspect;
    const a = c.userData.aspect ?? 1.3, s = Math.min((vh * 0.8) / a, vw * 0.88);
    const k = ease(Math.min(1, this.cardK));
    c.position.lerpVectors(c.userData.from ?? new THREE.Vector3(), new THREE.Vector3(0, -vh * 0.02, -dist), k);
    c.scale.set(s * (0.3 + 0.7 * k), s * a * (0.3 + 0.7 * k), 1);
    c.rotation.set(0, (1 - k) * 0.6, (1 - k) * 0.1);
    c.material.opacity = Math.min(1, k * 2); d.material.opacity = 0.55 * k;
  }

  // ------------------------------------------------------------------ reflections
  private glossify() {
    const spec: [RegExp, { rough: number; metal?: number; tint?: string; amt: number; coat?: number; spec?: number }][] = [
      [/^mug$/, { rough: 0.12, amt: 1.0, coat: 1 }],
      [/^phone$/, { rough: 0.08, amt: 1.0, coat: 1 }],
      [/^crt$/, { rough: 0.4, amt: 0.35, coat: 0.5 }],
      [/^lamp$/, { rough: 0.28, amt: 0.7, coat: 0.6 }],
      [/^desk$/, { rough: 0.42, amt: 0.35, coat: 0.3, spec: 0.4 }],   // a broad sheen across the whole top reads as haze
      [/^window_frame$/, { rough: 0.35, amt: 0.4 }],
      [/^gpu_/, { rough: 0.38, amt: 0.5, coat: 0.4 }],
      [/^poster_frame_/, { rough: 0.25, amt: 0.4 }],
    ];
    for (const [name, root] of this.nodes) {
      const sp = spec.find(([re]) => re.test(name))?.[1];
      if (!sp) continue;
      root.traverse((c) => {
        if (!(c instanceof THREE.Mesh) || !(c.material instanceof THREE.MeshBasicMaterial) || !c.material.map) return;
        if ([...this.live.values()].includes(c.material)) return;
        // the export leaves normals out (the baked look never needed them); reflections do
        if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals();
        const m = new THREE.MeshPhysicalMaterial({
          color: sp.metal ? new THREE.Color(sp.tint ?? "#888") : new THREE.Color(0, 0, 0),
          emissive: 0xffffff, emissiveMap: c.material.map, roughness: sp.rough, metalness: sp.metal ?? 0,
          clearcoat: sp.coat ?? 0, clearcoatRoughness: 0.15, envMapIntensity: sp.amt, specularIntensity: sp.spec ?? 1,
        });
        m.name = `gloss:${name}`;
        if (name === "lamp") m.userData.bulb = true;   // its blown-out bulb and shade dim with the lamp (see loadLampOff)
        c.material = m; this.gloss.push(m);
      });
    }
    // The bake has the lamp's light but not its glint: two real lights that only the glossy things
    // above answer (everything else is baked and unlit), so the mug, the phone, the tube's case and
    // the desk catch a warm highlight from the bulb and a cold one from the window, and both move as
    // the head does.
    const [bx, by, bz] = this.info.bulb, w0 = this.info.window;
    this.glints.lamp.position.set(bx, by - 0.03, bz);
    this.glints.window.position.set((w0.x0 + w0.x1) / 2, (w0.z0 + w0.z1) / 2, -w0.back - 0.3);
    this.scene.add(this.glints.lamp, this.glints.window);
    // glass: only its reflection shows (added on top), over the window and every poster
    const glass = (amt: number) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: 0x000000, roughness: 0.06, metalness: 0, envMapIntensity: amt,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      // the glints are for things on the desk: on a pane, the bulb so close would be a flat blob
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_end>",
          "#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3( 0.0 ); reflectedLight.directDiffuse = vec3( 0.0 );");
      };
      m.customProgramCacheKey = () => "glass-unlit";
      return m;
    };
    const w = this.info.window;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0), glass(0.9));
    pane.position.set((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2, -w.back - 0.05);
    pane.renderOrder = 3; this.scene.add(pane); this.gloss.push(pane.material);
    for (const [name, n] of this.nodes) {
      if (!/^poster_\d$/.test(name) || !(n instanceof THREE.Mesh)) continue;
      if (!n.geometry.attributes.normal) n.geometry.computeVertexNormals();
      const g = new THREE.Mesh(n.geometry, glass(0.7));
      n.updateWorldMatrix(true, false);
      g.matrixAutoUpdate = false; g.matrix.copy(n.matrixWorld);
      const nrm = new THREE.Vector3(...this.info.live[name].normal).multiplyScalar(0.003);
      g.matrix.premultiply(new THREE.Matrix4().makeTranslation(nrm.x, nrm.y, nrm.z));
      g.renderOrder = 3; this.scene.add(g); this.gloss.push(g.material);
    }
  }

  /** The room, seen from the middle, as the thing every glossy surface reflects. Taken once the
   *  window's photo is in. */
  private captureEnv() {
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.05, 60, rt);
    cam.position.set(0.1, 1.25, -0.7);
    this.scene.add(cam);
    const hide = this.gloss.length ? [this.beam?.group] : [];
    for (const h of hide) if (h) h.visible = false;
    cam.update(this.renderer, this.scene);
    for (const h of hide) if (h) h.visible = true;
    this.scene.remove(cam);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const env = pm.fromCubemap(rt.texture).texture;
    pm.dispose(); rt.dispose();
    for (const m of this.gloss) { m.envMap = env; m.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ the old monitor
  /** The tube: the terminal's canvas, bowed like glass, with scanlines, a vignette and a slow warm-up. */
  private crtShader(m: THREE.MeshBasicMaterial) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.crt.time; sh.uniforms.uPower = this.crt.power; sh.uniforms.uTint = this.crt.tint;
      sh.fragmentShader = "uniform float uTime;\nuniform float uPower;\nuniform vec3 uTint;\n" + sh.fragmentShader.replace("#include <map_fragment>", `
        #ifdef USE_MAP
          vec2 cc = vMapUv * 2.0 - 1.0;
          cc *= (1.0 + ${CRT_K.toFixed(3)} * dot(cc, cc)) * ${CRT_S.toFixed(3)};
          vec2 tuv = cc * 0.5 + 0.5;
          vec2 e = smoothstep(vec2(0.0), vec2(0.015), tuv) * smoothstep(vec2(0.0), vec2(0.015), 1.0 - tuv);
          float edge = e.x * e.y;
          // the picture opens out from a bright line as the tube warms
          float open = smoothstep(0.0, 0.3, uPower);
          float band = step(abs(tuv.y - 0.5), 0.5 * open + 0.004);
          vec3 tex = texture2D(map, vec2(tuv.x, 0.5 + (tuv.y - 0.5) / max(open, 0.01))).rgb;
          // a little colour bleed sideways, like a real phosphor
          tex = max(tex, texture2D(map, tuv + vec2(0.0016, 0.0)).rgb * 0.55);
          float scan = 0.8 + 0.2 * sin(tuv.y * 768.0 * 3.14159);
          float vig = 1.0 - 0.42 * dot(cc, cc);
          float flick = 0.975 + 0.025 * sin(uTime * 53.0) + 0.012 * sin(uTime * 7.3);
          float roll = 0.03 * smoothstep(0.0, 0.03, abs(fract(tuv.y * 0.5 - uTime * 0.08) - 0.5) - 0.47);
          vec3 glass = uTint * vec3(0.007, 0.0065, 0.006) * vig;  // the tube's own faint glow, even dark, in its phosphor's colour
          // lit phosphor is brighter than anything the lamp lights: past white, so the text glows
          float lit = smoothstep(0.15, 0.9, max(tex.r, max(tex.g, tex.b)));
          vec3 col = (tex * (0.85 + 0.85 * lit) * scan * flick + roll * uTint) * vig * band * smoothstep(0.0, 1.0, uPower * 1.4);
          col += uTint * (1.0 - smoothstep(0.0, 0.004, abs(tuv.y - 0.5))) * (1.0 - open) * step(0.02, uPower) * 2.0;
          // the bowed glass catches the room: a soft sheen high on the left, a thin bright rim along the top
          vec2 sp = vMapUv * 2.0 - 1.0;
          float sheen = smoothstep(1.1, 0.0, length((sp - vec2(-0.45, 0.62)) * vec2(0.9, 1.6)));
          float rim = smoothstep(0.82, 0.93, sp.y) * smoothstep(1.0, 0.95, sp.y) * (1.0 - smoothstep(0.55, 1.0, abs(sp.x)));
          vec3 refl = vec3(1.0, 0.86, 0.68) * (sheen * 0.03 + rim * 0.05);
          diffuseColor.rgb = (col + glass) * edge + refl;
        #endif`);
    };
    m.customProgramCacheKey = () => "crt";
  }
  /** Screens give off light of their own: brighter than white where they're lit, so they glow. */
  private screenGlow(m: THREE.MeshBasicMaterial, k: number) {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        diffuseColor.rgb *= 1.0 + ${k.toFixed(2)} * smoothstep(0.35, 1.0, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));`);
    };
    m.customProgramCacheKey = () => `screen-${k}`;
  }
  /** Warm the tube up (or let it go dark). */
  setCrtPower(on: boolean) { this.crtOn = on ? 1 : 0.35; }
  /** Switched off at the terminal: the picture folds to a line and goes. */
  crtOff() { this.crtOn = 0; }
  /** The phosphor's colour (linear rgb), for the tube's glow and its warm-up line. */
  setCrtTint(r: number, g: number, b: number) { this.crt.tint.value.set(r, g, b); }

  // ------------------------------------------------------------------ drawn surfaces
  /** Clickable regions on a live surface ("screen"); glTF surfaces have v running down. */
  setRegions(name: string, d: Drawn | null) {
    if (!d) { this.regions.delete(name); return; }
    this.regions.set(name, { regions: d.regions, w: d.canvas.width, h: d.canvas.height, flipY: false });
  }

  // ------------------------------------------------------------------ clock, keys, settings
  /** The wall clock keeps the visitor's own time. A click knocks the battery out (and it stops);
   *  another click puts it back. */
  private clickClock() {
    const bat = this.nodes.get("clock_battery");
    if (!bat) return;
    bat.userData.home ??= bat.position.clone();
    const home = bat.userData.home as THREE.Vector3;
    const floor = new THREE.Vector3(home.x - 0.22, 0.012, home.z + 0.06);
    const a = bat.position.clone(), b = this.clockStopped === null ? floor : home.clone();
    this.clockStopped = this.clockStopped === null ? Date.now() : null;
    this.moving.add(bat);
    this.anims.push({
      t: 0, dur: this.reduced ? 0.001 : 0.9,
      step: (k) => {
        const fall = b.y < a.y;
        const e = fall ? k * k : ease(k);
        bat.position.lerpVectors(a, b, e);
        if (fall) { bat.position.y += Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 0.05; bat.rotation.z = k * 4; }
        else bat.rotation.z = (1 - k) * 4;
      },
      done: () => this.moving.delete(bat),
    });
  }

  private tickClock() {
    const now = new Date(this.clockStopped ?? Date.now());
    const s = now.getSeconds() + (this.clockStopped ? 0 : Math.min(1, (now.getMilliseconds() / 1000) * 6)); // quartz tick
    const m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
    const set = (name: string, turns: number) => {
      const p = this.pivots.get(`clock_${name}`);
      if (!p) return;
      p.quaternion.copy(p.userData.q0).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -turns * Math.PI * 2));
    };
    set("hour", h / 12); set("minute", m / 60); set("second", s / 60);
  }

  // ------------------------------------------------------------------ things the terminal and the page can ask for
  /** Flicks the desk lamp; returns whether it is now on. */
  toggleLamp() {
    this.lampTarget = 1 - this.lampTarget; this.toys.set("lamp", this.clock.elapsedTime);
    return this.lampTarget === 0;
  }
  /** Draws or opens the curtains; returns whether they are now shut. */
  toggleCurtains() { this.curtainTarget = 1 - this.curtainTarget; return this.curtainTarget === 1; }
  /** Lifts the mug for a sip. */
  sip() { this.toys.set("mug", this.clock.elapsedTime); }
  /** Lightning outside. The thunder is the page's to play; with reduced motion there is no flash, and this says so. */
  strike(big = false) {
    this.ev.thunder?.(big);
    if (this.reduced) return false;
    this.flash = { at: this.clock.elapsedTime, amp: big ? 1.35 : 1 };
    return true;
  }
  /** Rain, or snow. */
  setSnow(on: boolean) { this.snowTarget = on ? 1 : 0; }
  get snowing() { return this.snowTarget === 1; }
  /** Fireworks over the skyline for `seconds`, about `rate` shells a second. None with reduced motion
   *  (they flash), and this says so. */
  fireworks(seconds: number, rate = 1) {
    if (this.reduced || !this.city) return false;
    const t = this.clock.elapsedTime;
    if (this.fw.until < t) this.fw.next = t;
    this.fw.until = Math.max(this.fw.until, t + seconds); this.fw.rate = rate;
    return true;
  }
  get firing() { return this.fw.until > this.clock.elapsedTime; }
  /** Sends shells up while a show runs; returns how much the bursts light the room this frame. */
  private tickFireworks(t: number) {
    const slots = this.city?.fireworks;
    if (!slots) return 0;
    if (t < this.fw.until && t >= this.fw.next) {
      // the slot whose burst is longest gone; a new shell climbs for .8 s from somewhere along the skyline
      const free = slots.reduce((a, b) => (b.z < a.z ? b : a));
      free.set(0.3 + Math.random() * 0.62, 0.56 + Math.random() * 0.26, t + 0.8, Math.random());
      this.ev.burst?.(0.8);
      // now and then two go up together
      this.fw.next = t + (Math.random() < 0.25 ? 0.12 : (0.4 + Math.random() * 1.2) / this.fw.rate);
    }
    let on = false, glow = 0;
    for (const s of slots) {
      const age = t - s.z;
      if (age > -0.8 && age < 2.8) on = true;
      if (age > 0 && age < 1) glow += Math.exp(-age * 5) * 0.05;
    }
    this.city?.setFireworksOn(on);
    return glow;
  }
  /** Every figurine on the shelf hops in turn, after `delay` seconds (time for the camera to get there). */
  wave(delay = 0) {
    const t = this.clock.elapsedTime + (this.reduced ? 0 : delay);
    FIGURES.forEach((f, i) => this.toys.set(f, t + i * 0.13));
    this.toys.set("dragonball", t);
  }
  /** The ball, clicked seven times: a strike close by, and the lamp dips for a second as the power does. */
  private wish() {
    this.strike(true);
    this.ev.secret?.("wish");
    if (this.reduced || !this.lampReady || this.lampTarget !== 0) return;
    this.lampTarget = 1;
    setTimeout(() => { if (!this.disposed && this.lampTarget === 1) this.toggleLamp(); }, 1400);
  }

  private tapRandomKey() {
    const codes = [...this.keyBase.keys()].filter((c) => c.startsWith("Key"));
    const c = codes[Math.floor(Math.random() * codes.length)];
    this.pressed.add(c); this.ev.key?.(c);
    setTimeout(() => this.pressed.delete(c), 110);
  }

  setSettings(s: Settings) {
    this.settings = { ...s };
    if (this.post) { this.post.bloom.enabled = s.glow; this.post.setGrain(s.grain); }
    const full = Math.min(devicePixelRatio, 2);
    this.dpr = s.quality === "smooth" ? Math.min(1, full) : full;
    this.renderer.setPixelRatio(this.dpr); this.resize();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.resize);
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerleave", this.onLeave);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointerup", this.onUp);
    removeEventListener("pointermove", this.onDrag);
    removeEventListener("pointerup", this.onDragEnd);
    removeEventListener("keydown", this.onKeyDown);
    removeEventListener("keyup", this.onKeyUp);
    removeEventListener("blur", this.onBlur);
    this.post?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
