/** Figures for gym 18's lesson cards (ROADMAP 9.2a), drawn in code like the rest in ./lessons. */
import { QUIC_MIN_INITIAL, AMPLIFICATION_FACTOR, connectionAllowed, l4Load, l7Load, type NetworkPolicy, type Pod } from "@/lib/net/modern";
import type { SpriteDef } from "@/lib/pixel";
import { PURPLE, RUST, TEAL, chip, frame } from "./internetFigures";

const INK = "#f4f1ff";
const DIM = "#8f86c4";
const GOOD = "#6fe3a0";
const BAD = "#e0564c";
const WARM = "#ffb35c";
const COOL = "#5cc8ff";

/** Three gRPC clients, one connection each, in front of two backends. */
export const GRPC_DEMO = { clientRps: [900, 100, 500], backends: 2 } as const;
export const grpcDemo = () => ({ l4: l4Load(GRPC_DEMO.clientRps, GRPC_DEMO.backends), l7: l7Load(GRPC_DEMO.clientRps, GRPC_DEMO.backends) });

export const POLICY_PODS: Record<"web" | "api" | "db", Pod> = {
  web: { name: "web", labels: { app: "web" } },
  api: { name: "api", labels: { app: "api" } },
  db: { name: "db", labels: { app: "db" } },
};
export const DB_POLICY: readonly NetworkPolicy[] = [{ name: "db-from-api", selects: { app: "db" }, ingress: [{ peer: { app: "api" }, port: 5432 }] }];
export const netpolDemo = () => ({
  api: connectionAllowed(DB_POLICY, POLICY_PODS.api, POLICY_PODS.db, 5432),
  web: connectionAllowed(DB_POLICY, POLICY_PODS.web, POLICY_PODS.db, 5432),
});

export function meshFigure(): SpriteDef {
  const c = frame("WHERE THE PROXY LIVES", 112);
  c.text(8, 16, "SIDECAR: ONE PER POD", DIM);
  chip(c, 8, 25, 34, "APP A", ...TEAL);
  chip(c, 44, 25, 34, "PROXY", ...PURPLE);
  chip(c, 84, 25, 34, "PROXY", ...PURPLE);
  chip(c, 120, 25, 34, "APP B", ...TEAL);
  c.hline(78, 31, 6, GOOD);
  c.text(8, 42, "MTLS BETWEEN PROXIES", GOOD);
  c.text(8, 58, "AMBIENT: ONE PER NODE", DIM);
  chip(c, 8, 67, 34, "APP A", ...TEAL);
  chip(c, 44, 67, 34, "ZTUN", ...PURPLE);
  chip(c, 84, 67, 34, "ZTUN", ...PURPLE);
  chip(c, 120, 67, 34, "APP B", ...TEAL);
  c.hline(78, 73, 6, GOOD);
  chip(c, 50, 84, 62, "WAYPOINT", ...RUST);
  c.text(8, 101, "WAYPOINT ONLY FOR L7 RULES", WARM);
  return c.sprite();
}

export function grpcFigure(): SpriteDef {
  const c = frame("ONE CONNECTION MANY CALLS", 112);
  const d = grpcDemo();
  const row = (y: number, label: string, loads: readonly number[], colour: string) => {
    c.text(8, y, label, DIM);
    loads.forEach((load, i) => {
      c.text(8, y + 10 + i * 10, `POD ${i + 1}`, INK);
      c.rect(40, y + 10 + i * 10, Math.max(2, Math.round(load / 18)), 6, colour);
      c.text(46 + Math.round(load / 18), y + 10 + i * 10, `${load}`, colour);
    });
  };
  row(18, "L4: EACH CONNECTION", d.l4, BAD);
  row(62, "L7: EACH REQUEST", d.l7, GOOD);
  c.text(8, 100, "REQUESTS PER SECOND", DIM);
  return c.sprite();
}

export function h3Figure(): SpriteDef {
  const c = frame("FINDING HTTP/3", 112);
  chip(c, 8, 18, 44, "CLIENT", ...TEAL);
  chip(c, 108, 18, 44, "SERVER", ...PURPLE);
  c.hline(52, 22, 56, COOL);
  c.ctext(80, 34, "TCP FIRST, ALT-SVC", COOL);
  c.hline(52, 46, 56, GOOD);
  c.ctext(80, 51, "NEXT TIME: QUIC/UDP 443", GOOD);
  c.text(8, 66, "OR AN HTTPS DNS RECORD", INK);
  c.text(8, 74, "NAMES H3 BEFORE ANY CONNECT", INK);
  c.text(8, 88, "UDP BLOCKED: STAY ON TCP", WARM);
  c.text(8, 100, `FIRST INITIAL: ${QUIC_MIN_INITIAL} B, REPLY ${AMPLIFICATION_FACTOR}X`, DIM);
  return c.sprite();
}

export function zeroTrustFigure(): SpriteDef {
  const c = frame("CHECK EVERY REQUEST", 104);
  chip(c, 6, 40, 44, "CALLER", ...TEAL);
  chip(c, 62, 40, 30, "PEP", ...RUST);
  chip(c, 106, 40, 48, "SERVICE", ...TEAL);
  chip(c, 55, 16, 44, "PDP", ...PURPLE);
  c.hline(50, 46, 12, GOOD);
  c.hline(92, 46, 14, GOOD);
  c.vline(77, 29, 11, WARM);
  c.text(8, 62, "IDENTITY: SHORT-LIVED CERT", INK);
  c.text(8, 72, "PDP DECIDES, PEP ENFORCES", INK);
  c.text(8, 88, "THE NETWORK YOU ARE ON", WARM);
  c.text(8, 96, "PROVES NOTHING", WARM);
  return c.sprite();
}

export function kubeFigure(): SpriteDef {
  const c = frame("WHO MAY REACH THE DB", 104);
  const d = netpolDemo();
  chip(c, 8, 18, 38, "WEB", ...TEAL);
  chip(c, 8, 48, 38, "API", ...TEAL);
  chip(c, 112, 33, 40, "DB", ...PURPLE);
  c.hline(46, 24, 66, d.web ? GOOD : BAD, 3);
  c.hline(46, 54, 66, d.api ? GOOD : BAD);
  c.text(54, 30, d.web ? "ALLOWED" : "DROPPED", d.web ? GOOD : BAD);
  c.text(54, 60, d.api ? "ALLOWED" : "DROPPED", d.api ? GOOD : BAD);
  c.text(8, 78, "POLICY ON DB: FROM API", INK);
  c.text(8, 86, "ON TCP 5432 ONLY", INK);
  c.text(8, 94, "NO POLICY: ALL ALLOWED", WARM);
  return c.sprite();
}

export function ebpfFigure(): SpriteDef {
  const c = frame("CODE IN THE KERNEL", 112);
  chip(c, 44, 15, 72, "VERIFIER", ...RUST);
  c.vline(80, 28, 8, GOOD);
  chip(c, 8, 38, 44, "NIC XDP", ...TEAL);
  chip(c, 60, 38, 40, "TC", ...TEAL);
  chip(c, 108, 38, 46, "SOCKET", ...TEAL);
  c.hline(52, 44, 8, INK);
  c.hline(100, 44, 8, INK);
  chip(c, 52, 66, 56, "MAPS", ...PURPLE);
  c.vline(80, 52, 14, WARM);
  c.text(8, 86, "VERIFIED BEFORE LOADING", GOOD);
  c.text(8, 96, "MAPS SHARE STATE WITH", DIM);
  c.text(8, 104, "USER SPACE", DIM);
  return c.sprite();
}
