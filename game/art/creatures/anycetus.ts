import { bestPath, type BgpPath } from "@/lib/net/internet";
import { validateRoute, type Roa, type RovState, type Route } from "@/lib/net/rpki";
import { Painter } from "@/lib/paint";
import type { SpriteDef } from "@/lib/pixel";
import type { AnimSet, CreatureArt } from "../creature";

/**
 * Anycetus, the gym 17 boss: a deep-sea whale that carries the same address in
 * three places. Three identical beacon towers ride its back (anycast
 * instances); each tower's pips count the AS hops of the path to it, and the
 * one BGP picks lights up. A shield on its flank shows the RPKI origin
 * validation of the announcement it is judging (tick, cross or query), and it
 * rests its belly on a coil of undersea cable. Hurt and faint go dark.
 * Original design.
 *
 * 96×96 like every boss, built with the shaded-primitive painter. Drawn
 * facing right; the stage mirrors foes so in battle it faces the player.
 */
const PALETTE = {
  o: "#0c1424",
  // back, highlight → shadow
  A: "#8fd0f0",
  B: "#4c93c8",
  C: "#2c6098",
  D: "#193a66",
  // belly pleats, highlight → shadow
  E: "#f2f4e8",
  F: "#c4d4d4",
  G: "#8aa4b4",
  // beacon stone, highlight → shadow
  H: "#f0e4cc",
  I: "#b49c80",
  J: "#6c5a50",
  // lamp: lit, glow, off
  L: "#fff6a0",
  M: "#ffb830",
  e: "#46506a",
  // RPKI shield: valid, invalid, not found
  V: "#58e08a",
  X: "#ff6464",
  U: "#ffc44d",
  // cable and copper repeater
  Q: "#4a4f5c",
  R: "#262a34",
  S: "#e08a4c",
  // hop pips (lit path) and eye
  p: "#7ff4ff",
  w: "#ffffff",
  k: "#05080f",
};

const BACK = "ABCD";
const BELLY = "EEFG";

export interface Scene {
  /** AS hops to each of the three sites, left → right as drawn. */
  hops: readonly [number, number, number];
  /** The announcement the shield is judging. */
  route: Route;
}

/** The ROAs the whale checks announcements against (documentation prefixes and ASNs). */
export const ROAS: readonly Roa[] = [
  { prefix: "192.0.2.0/24", asn: 64500 },
  { prefix: "198.51.100.0/24", asn: 64501 },
];

/** One per idle frame: each client sits a different number of AS hops from the sites. */
export const SCENES: readonly Scene[] = [
  { hops: [1, 3, 4], route: { prefix: "192.0.2.0/24", originAs: 64500 } },
  { hops: [3, 1, 2], route: { prefix: "198.51.100.0/24", originAs: 64501 } },
  // a more specific than the ROA allows: invalid, even from the right origin
  { hops: [4, 3, 2], route: { prefix: "192.0.2.0/25", originAs: 64500 } },
  // no ROA covers it
  { hops: [2, 4, 3], route: { prefix: "203.0.113.0/24", originAs: 64502 } },
];

/** Which site BGP picks when everything but AS_PATH length ties. */
export function chosenSite(hops: readonly number[]): number {
  const paths: BgpPath[] = hops.map((n, i) => ({
    id: String(i),
    localPref: 100,
    asPath: Array.from({ length: n }, (_, k) => 64510 + k),
    origin: "IGP",
    ebgp: true,
    igpCost: 0,
    routerId: `10.0.0.${i + 1}`,
  }));
  return Number(bestPath(paths).best.id);
}

export const sealState = (s: Scene): RovState => validateRoute(s.route, ROAS);

export const TOWER_X = [24, 39, 54] as const;
export const TOWER_TOP = 30;
export const SEAL_POS = { x: 42, y: 66 } as const;

const SEALS: Record<RovState | "dark", { colour: string; glyph: string[] }> = {
  valid: { colour: "V", glyph: [".....", "....k", "...k.", "k.k..", ".k..."] },
  invalid: { colour: "X", glyph: ["k...k", ".k.k.", "..k..", ".k.k.", "k...k"] },
  "not-found": { colour: "U", glyph: [".kkk.", "...k.", "..k..", ".....", "..k.."] },
  dark: { colour: "e", glyph: [".....", ".....", ".....", ".....", "....."] },
};

/** The 9×9 shield on the flank. */
export function sealRows(state: RovState | "dark"): string[] {
  const { colour, glyph } = SEALS[state];
  const widths = [9, 9, 9, 9, 9, 9, 7, 5, 3];
  return widths.map((w, y) => {
    const pad = (9 - w) / 2;
    return Array.from({ length: 9 }, (_, x) => {
      if (x < pad || x >= pad + w) return ".";
      if (x === pad || x === pad + w - 1 || y === 0 || y === 8) return "o";
      return glyph[y - 1]?.[x - 2] === "k" ? "k" : colour;
    }).join("");
  });
}

type Eyes = "open" | "fierce" | "shut" | "ko";

interface Pose {
  bx: number;
  by: number;
  /** Index into SCENES, or -1 = dark. */
  scene: number;
  /** Every beacon blazes and the blowhole spouts (attack). */
  surge: boolean;
  /** Fluke and flipper lift. */
  flick: number;
  spout: number;
  eyes: Eyes;
  /** Towers lean and sink (faint). */
  slump: number;
}

const REST: Pose = { bx: 0, by: 0, scene: 0, surge: false, flick: 0, spout: 0, eyes: "open", slump: 0 };

function cable(p: Painter) {
  p.tube([[8, 87], [24, 92], [48, 89], [70, 93], [88, 88]], [2.5, 2.5, 2.5, 2.5, 2.5], "QQR", { rim: "o" });
  // a repeater housing on the seabed run
  p.ellipse(20, 90, 5, 3, "SSJ", { rim: "o" });
}

function whale(p: Painter, pose: Pose, back: boolean) {
  const { bx, by, flick } = pose;
  // tail stock and flukes
  p.tube([[26 + bx, 72 + by], [15 + bx, 66 + by], [11 + bx, 54 + by - flick]], [11, 6, 3], BACK, { rim: "D" });
  p.tube([[11 + bx, 54 + by - flick], [9 + bx, 46 + by - flick * 2], [8 + bx, 41 + by - flick * 2]], [4, 3.5, 1.5], BACK, { rim: "D" });
  p.tube([[11 + bx, 54 + by - flick], [17 + bx, 46 + by - flick * 2], [23 + bx, 43 + by - flick * 2]], [4, 3.5, 1.5], BACK, { rim: "D" });
  // body and blunt head
  p.ellipse(47 + bx, 69 + by, 33, 18, BACK, { rim: "D" });
  p.ellipse(68 + bx, 68 + by, 22, 17, BACK);
  if (!back) {
    // pleated throat
    p.ellipse(64 + bx, 79 + by, 25, 9, BELLY, { clip: true });
    for (const dy of [77, 81, 84]) p.tube([[48 + bx, dy + by], [66 + bx, dy + 2 + by], [86 + bx, dy - 2 + by]], [0.6, 0.6, 0.6], "G", { clip: true });
    // mouth line
    p.tube([[62 + bx, 73 + by], [76 + bx, 74 + by], [89 + bx, 69 + by]], [0.8, 0.8, 0.8], "o", { clip: true });
  } else {
    // dorsal stripe down the spine
    p.tube([[20 + bx, 68 + by], [42 + bx, 62 + by], [66 + bx, 61 + by], [84 + bx, 66 + by]], [1, 2, 2, 1], "D", { clip: true });
  }
  // pectoral flipper (it may lift, but never digs below the frame)
  const lift = Math.max(flick, -1);
  p.tube([[55 + bx, 77 + by], [47 + bx, 84 + by - lift], [37 + bx, 86 + by - lift]], [5, 3.5, 1.5], "BCD", { rim: "o" });
}

function eye(p: Painter, pose: Pose) {
  const x = 75 + pose.bx;
  const y = 62 + pose.by;
  if (pose.eyes === "shut") p.stamp(x, y + 2, ["kkkkkk"]);
  else if (pose.eyes === "ko") p.stamp(x, y, ["k...k", ".k.k.", "..k..", ".k.k.", "k...k"]);
  else {
    p.stamp(x, y, [".wwww.", "wwwkkw", "wwkkwk", "wwkkkk", ".wwkk."]);
    if (pose.eyes === "fierce") p.stamp(x - 1, y - 2, ["kk......", "..kkkk..", "......kk"]);
  }
}

/** One lighthouse: lamp room on top, a stone shaft with 1–4 hop pips. */
function tower(p: Painter, x: number, top: number, hops: number, lit: boolean, dark: boolean) {
  p.tube([[x + 4.5, top + 11], [x + 4.5, 57]], [4, 5], "HHIJ", { rim: "o" });
  const lamp = dark ? "e" : lit ? "L" : "e";
  const glow = dark ? "e" : lit ? "M" : "e";
  p.stamp(x, top, ["....o....", "...ooo...", "..ooooo..", ".ooooooo.", `.o${glow}${lamp}${lamp}${lamp}${glow}o.`, `.o${lamp}${lamp}${lamp}${lamp}${lamp}o.`, `.o${glow}${lamp}${lamp}${lamp}${glow}o.`, "ooooooooo"]);
  if (lit && !dark) p.stamp(x - 2, top + 3, ["M...........M", ".............", "MM.........MM", ".............", "M...........M"]);
  for (let i = 0; i < hops; i++) {
    const c = dark ? "e" : lit ? "p" : "k";
    const y = top + 22 - i * 3;
    // a sunken tower hides the pips that slid under the whale's back
    if (y < 53) p.stamp(x + 3, y, [c.repeat(3), c.repeat(3)]);
  }
}

function spout(p: Painter, pose: Pose) {
  if (!pose.spout) return;
  const x = 72 + pose.bx;
  const h = pose.spout;
  p.tube([[x, 53 + pose.by], [x + 2, 53 - h]], [2, 3], "wEA");
  p.tube([[x + 2, 53 - h], [x + 10, 50 - h]], [3, 2], "wEA");
  p.tube([[x + 2, 53 - h], [x - 1, 47 - h]], [2.5, 1.5], "wEA");
  p.tube([[x + 10, 50 - h], [x + 15, 56 - h]], [2, 1], "wEA");
}

function draw(pose: Pose, back: boolean): SpriteDef {
  const p = new Painter(96, 96);
  const scene = pose.scene >= 0 ? SCENES[pose.scene] : null;
  const dark = !scene && !pose.surge;
  cable(p);
  whale(p, pose, back);
  const best = scene && !pose.surge ? chosenSite(scene.hops) : -1;
  TOWER_X.forEach((x, i) => {
    const hops = pose.surge ? 1 : scene ? scene.hops[i] : 1;
    tower(p, x + pose.bx, TOWER_TOP + pose.by + pose.slump + (pose.slump ? i * 2 : 0), hops, pose.surge || i === best, dark);
  });
  p.stamp(SEAL_POS.x + pose.bx, SEAL_POS.y + pose.by, sealRows(pose.surge ? "valid" : scene ? sealState(scene) : "dark"));
  if (!back) eye(p, pose);
  else p.stamp(73 + pose.bx, 55 + pose.by, ["kk.kk", ".k.k."]);
  spout(p, pose);
  p.outline("o");
  return p.sprite(PALETTE);
}

function anims(back: boolean): AnimSet {
  const f = (o: Partial<Pose>) => draw({ ...REST, ...o }, back);
  const bob = [
    { by: 0, flick: 0, spout: 0 },
    { by: -1, flick: 1, spout: 0 },
    { by: -1, flick: 2, spout: 4 },
    { by: 0, flick: 1, spout: 0 },
  ];
  return {
    idle: [0, 1, 2, 3].map((scene) => f({ ...bob[scene], scene })),
    attack: [
      f({ bx: -3, by: -2, eyes: "fierce", surge: true, flick: 4, spout: 12 }),
      f({ bx: 5, by: 1, eyes: "fierce", surge: true, flick: -2, spout: 22 }),
    ],
    hurt: [
      f({ bx: -3, by: 1, eyes: "shut", scene: -1, flick: -1 }),
      f({ bx: -1, by: 1, eyes: "shut", scene: -1 }),
    ],
    faint: [
      f({ by: 3, eyes: "ko", scene: -1, flick: -3, slump: 4 }),
      f({ by: 5, eyes: "ko", scene: -1, flick: -6, slump: 10 }),
    ],
  };
}

export const ANYCETUS: CreatureArt = {
  id: "anycetus",
  name: "Anycetus",
  size: 96,
  front: anims(false),
  back: anims(true),
  idleFps: 2,
  signature: "ANYCAST SPOUT",
  blurb:
    "A whale that answers to one address from three beacons. BGP lights the one with the shortest AS path, and its shield shows whether RPKI says the announcement is valid, invalid or not found.",
};
