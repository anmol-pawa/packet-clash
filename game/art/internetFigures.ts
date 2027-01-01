/** Figures for gym 17's lesson cards (ROADMAP 9.1a), drawn in code like the rest in ./lessons. */
import { bestPath, dnssecStatus, rttMs, selectRoute, type BgpPath, type Zone } from "@/lib/net/internet";
import type { SpriteDef } from "@/lib/pixel";
import { Canvas } from "./lessons";

const OUTLINE = "#140f26";
const INK = "#f4f1ff";
const DIM = "#8f86c4";
const GOOD = "#6fe3a0";
const BAD = "#e0564c";
const WARM = "#ffb35c";
const COOL = "#5cc8ff";

export const HIJACK_DEMO = {
  routes: [
    { prefix: "203.0.113.0/24", originAs: 64500 },
    { prefix: "203.0.113.0/25", originAs: 64666 },
  ],
  roas: [{ prefix: "203.0.113.0/24", asn: 64500 }],
  dest: "203.0.113.10",
} as const;

export function hijackDemo() {
  const { dest, routes, roas } = HIJACK_DEMO;
  return { open: selectRoute(dest, routes, roas, false)!.originAs, filtered: selectRoute(dest, routes, roas, true)!.originAs };
}

/** Two ways into one prefix: a longer path through a customer beats a shorter one through a provider. */
export const POLICY_PATHS: readonly BgpPath[] = [
  { id: "customer", localPref: 200, asPath: [64501, 64502, 64510], origin: "IGP", ebgp: true, igpCost: 10, routerId: "10.0.0.1" },
  { id: "provider", localPref: 100, asPath: [64503, 64510], origin: "IGP", ebgp: true, igpCost: 10, routerId: "10.0.0.2" },
];
export const policyDemo = () => bestPath(POLICY_PATHS);

const signed = (name: string): Zone => ({ name, signed: true, ds: true, dsMatches: true, sigValid: true });
export const DNSSEC_ZONES: readonly Zone[] = [signed("org"), signed("example.org")];
export const dnssecDemo = () => ({
  ok: dnssecStatus(DNSSEC_ZONES),
  noDs: dnssecStatus([DNSSEC_ZONES[0], { ...DNSSEC_ZONES[1], ds: false }]),
  stale: dnssecStatus([DNSSEC_ZONES[0], { ...DNSSEC_ZONES[1], sigValid: false }]),
});

export const LONGHAUL_KM = { origin: 5570, edge: 200 } as const;
export const longhaulDemo = () => ({ origin: rttMs(LONGHAUL_KM.origin), edge: rttMs(LONGHAUL_KM.edge) });

/** An outlined chip with a highlight row and a centred label. */
export function chip(c: Canvas, x: number, y: number, w: number, label: string, fill: string, hi: string) {
  c.rect(x, y, w, 13, OUTLINE);
  c.rect(x + 1, y + 1, w - 2, 11, fill);
  c.hline(x + 1, y + 1, w - 2, hi);
  c.ctext(x + Math.floor(w / 2), y + 4, label, INK);
}

export const PURPLE = ["#4a3f8f", "#6d60bd"] as const;
export const TEAL = ["#2d7fa8", "#4fa9d4"] as const;
export const RUST = ["#9c4a2c", "#c96a3f"] as const;

export function frame(title: string, h: number): Canvas {
  const c = new Canvas(160, h);
  c.panel();
  c.ctext(80, 4, title, INK);
  return c;
}

export function policyFigure(): SpriteDef {
  const c = frame("WHO EXPORTS TO WHOM", 104);
  chip(c, 14, 14, 56, "PROVIDER A", ...PURPLE);
  chip(c, 90, 14, 56, "PROVIDER B", ...PURPLE);
  chip(c, 56, 48, 48, "YOU", ...TEAL);
  c.vline(60, 27, 21, GOOD);
  c.text(28, 36, "ROUTES", GOOD);
  c.vline(100, 27, 21, BAD);
  c.text(104, 36, "LEAK", BAD);
  c.hline(70, 20, 20, BAD, 3);
  c.text(8, 68, "CUSTOMER ROUTES: TO EVERYONE", GOOD);
  c.text(8, 78, "PEER OR PROVIDER ROUTES:", WARM);
  c.text(8, 86, "TO CUSTOMERS ONLY", WARM);
  return c.sprite();
}

export function hijackFigure(): SpriteDef {
  const c = frame("LONGEST PREFIX WINS", 104);
  const d = hijackDemo();
  chip(c, 6, 15, 70, "/24 OWNER", ...TEAL);
  chip(c, 84, 15, 70, "/25 THIEF", ...RUST);
  c.ctext(41, 31, `AS${HIJACK_DEMO.routes[0].originAs}`, COOL);
  c.ctext(119, 31, `AS${HIJACK_DEMO.routes[1].originAs}`, WARM);
  c.text(8, 46, `PACKET TO ${HIJACK_DEMO.dest}`, INK);
  c.text(8, 60, "NO VALIDATION:", DIM);
  c.text(8, 68, `GOES TO AS${d.open}`, BAD);
  c.text(8, 82, "DROP RPKI INVALID:", DIM);
  c.text(8, 90, `GOES TO AS${d.filtered}`, GOOD);
  return c.sprite();
}

export function anycastFigure(): SpriteDef {
  const c = frame("ONE ADDRESS MANY SITES", 104);
  chip(c, 8, 16, 42, "SITE A", ...TEAL);
  chip(c, 59, 16, 42, "SITE B", ...TEAL);
  chip(c, 110, 16, 42, "SITE C", ...TEAL);
  c.ctext(80, 33, "ALL ANNOUNCE 192.0.2.1", COOL);
  chip(c, 14, 60, 48, "USER 1", ...PURPLE);
  chip(c, 98, 60, 48, "USER 2", ...PURPLE);
  c.vline(29, 29, 31, GOOD);
  c.vline(131, 29, 31, GOOD);
  c.text(8, 82, "ROUTING PICKS THE SITE BY", INK);
  c.text(8, 90, "POLICY. NOT ALWAYS NEAREST.", INK);
  return c.sprite();
}

export function dnssecFigure(): SpriteDef {
  const c = frame("CHAIN OF TRUST", 118);
  const d = dnssecDemo();
  chip(c, 46, 13, 68, "ROOT KEY", ...PURPLE);
  chip(c, 46, 37, 68, "ORG KEY", ...PURPLE);
  chip(c, 36, 61, 88, "EXAMPLE.ORG", ...TEAL);
  c.vline(80, 26, 11, GOOD);
  c.vline(80, 50, 11, GOOD);
  c.text(86, 29, "DS", WARM);
  c.text(86, 53, "DS", WARM);
  c.text(8, 82, `ALL MATCH: ${d.ok.toUpperCase()}`, GOOD);
  c.text(8, 92, `NO DS: ${d.noDs.toUpperCase()}`, WARM);
  c.text(8, 102, `EXPIRED SIG: ${d.stale.toUpperCase()}`, BAD);
  return c.sprite();
}

export function longhaulFigure(): SpriteDef {
  const c = frame("DISTANCE COSTS TIME", 104);
  const d = longhaulDemo();
  chip(c, 6, 16, 40, "USER", ...PURPLE);
  chip(c, 62, 16, 36, "EDGE", ...TEAL);
  chip(c, 112, 16, 42, "ORIGIN", ...RUST);
  c.hline(46, 22, 16, GOOD);
  c.hline(98, 22, 14, DIM, 2);
  c.text(8, 38, "FIBRE: 200 KM PER MS", INK);
  c.text(8, 52, `EDGE ${LONGHAUL_KM.edge} KM`, GOOD);
  c.rect(8, 60, Math.max(3, Math.round(d.edge * 2)), 6, GOOD);
  c.text(20, 60, `RTT ${d.edge} MS`, GOOD);
  c.text(8, 74, `ORIGIN ${LONGHAUL_KM.origin} KM`, WARM);
  c.rect(8, 82, Math.round(d.origin * 2), 6, BAD);
  c.text(8, 92, `RTT ${d.origin.toFixed(1)} MS`, WARM);
  return c.sprite();
}
