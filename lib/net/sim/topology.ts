// Topology spec (8.2a): a plain, serialisable description of a drawn network that
// the canvas edits and the simulator runs. Pure: no DOM.
import { parseIp, formatIp } from "../ipv4";
import { addHost, addRoute, addRouter, addSwitch, connect, createNetwork, device, setIfaceIp, type DeviceKind, type Network } from "./model";
import type { TraceEvent } from "./l2";
import { ping, type PingResult } from "./l3";

export interface TopoDevice {
  name: string;
  kind: DeviceKind;
  x: number;
  y: number;
  /** Host: "10.0.0.5/24" (single interface). */
  ip?: string;
  gateway?: string;
  /** Router: interface name -> "10.0.0.1/24". */
  ifaceIps?: Record<string, string>;
  /** Router static routes as "10.0.0.0/24 via 172.16.0.2". */
  routes?: string[];
}

export interface TopoSpec {
  devices: TopoDevice[];
  /** Cables as "device:iface" pairs. */
  cables: [string, string][];
}

export const PORTS: Record<DeviceKind, number> = { host: 1, switch: 8, router: 3 };

/** Parse "a.b.c.d/n" strictly; returns null when invalid. */
export function parseCidr(s: string): { ip: number; prefix: number } | null {
  const m = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  let ip: number;
  try { ip = parseIp(m[1]); } catch { return null; }
  const prefix = Number(m[2]);
  if (prefix > 32) return null;
  return { ip, prefix };
}

/** Parse "a.b.c.d/n via x.x.x.x"; null when malformed. */
export function parseRouteLine(s: string): { prefix: string; nextHop: string } | null {
  const m = /^\s*(\S+)\s+via\s+(\S+)\s*$/i.exec(s);
  if (!m || !parseCidr(m[1]) || parseAddr(m[2]) === null) return null;
  return { prefix: m[1], nextHop: m[2] };
}

export function parseAddr(s: string): number | null {
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(s.trim())) return null;
  try { return parseIp(s.trim()); } catch { return null; }
}

export function portNames(kind: DeviceKind): string[] {
  if (kind === "host") return ["eth0"];
  return Array.from({ length: PORTS[kind] }, (_, i) => (kind === "switch" ? `fa0/${i + 1}` : `g0/${i}`));
}

/** First port of `name` that no cable uses, or null when the device is full. */
export function freePort(spec: TopoSpec, name: string): string | null {
  const d = spec.devices.find((x) => x.name === name);
  if (!d) return null;
  const used = new Set(spec.cables.flatMap(([a, b]) => [a, b]).filter((e) => e.split(":")[0] === name).map((e) => e.split(":")[1]));
  return portNames(d.kind).find((p) => !used.has(p)) ?? null;
}

/** Add a cable between two devices on their first free ports. Returns the new spec or an error. */
export function cableDevices(spec: TopoSpec, a: string, b: string): { spec: TopoSpec; error?: string } {
  if (a === b) return { spec, error: "Pick two different devices." };
  const pa = freePort(spec, a), pb = freePort(spec, b);
  if (!pa) return { spec, error: `${a} has no free port.` };
  if (!pb) return { spec, error: `${b} has no free port.` };
  return { spec: { ...spec, cables: [...spec.cables, [`${a}:${pa}`, `${b}:${pb}`]] } };
}

export function removeDevice(spec: TopoSpec, name: string): TopoSpec {
  return {
    devices: spec.devices.filter((d) => d.name !== name),
    cables: spec.cables.filter(([a, b]) => a.split(":")[0] !== name && b.split(":")[0] !== name),
  };
}

export function nextName(spec: TopoSpec, kind: DeviceKind): string {
  const base = kind === "host" ? "PC" : kind === "switch" ? "SW" : "R";
  for (let i = 1; ; i++) if (!spec.devices.some((d) => d.name === `${base}${i}`)) return `${base}${i}`;
}

/** Build a runnable Network. Invalid addresses are skipped and reported in `problems`. */
export function buildNetwork(spec: TopoSpec): { net: Network; problems: string[] } {
  const net = createNetwork();
  const problems: string[] = [];
  for (const d of spec.devices) {
    if (d.kind === "host") {
      const ok = d.ip && parseCidr(d.ip);
      if (d.ip && !ok) problems.push(`${d.name}: bad address ${d.ip}`);
      const gw = d.gateway && parseAddr(d.gateway) !== null ? d.gateway : undefined;
      if (d.gateway && !gw) problems.push(`${d.name}: bad gateway ${d.gateway}`);
      addHost(net, d.name, { ip: ok ? d.ip : undefined, gateway: gw });
    } else if (d.kind === "switch") addSwitch(net, d.name, PORTS.switch);
    else {
      addRouter(net, d.name, PORTS.router);
      for (const [p, ip] of Object.entries(d.ifaceIps ?? {})) {
        if (!parseCidr(ip)) problems.push(`${d.name} ${p}: bad address ${ip}`);
        else setIfaceIp(net, `${d.name}:${p}`, ip);
      }
    }
  }
  for (const [a, b] of spec.cables) connect(net, a, b);
  for (const d of spec.devices) {
    for (const line of d.kind === "router" ? d.routes ?? [] : []) {
      if (!line.trim()) continue;
      const r = parseRouteLine(line);
      if (!r) problems.push(`${d.name}: bad route "${line}"`);
      else addRoute(net, d.name, r.prefix, r.nextHop);
    }
  }
  return { net, problems };
}

/** Devices touched by a trace in order, consecutive repeats collapsed: the path the packet animation follows. */
export function tracePath(trace: TraceEvent[]): string[] {
  const out: string[] = [];
  for (const e of trace) {
    if (e.t === "learn" || e.t === "arp-learn" || e.t === "nat") continue;
    if (out[out.length - 1] !== e.device) out.push(e.device);
  }
  return out;
}

/** One readable line per trace event. */
export function describeEvent(e: TraceEvent): string {
  switch (e.t) {
    case "send": return `${e.device} sends: ${e.note}`;
    case "learn": return `${e.device} learns ${e.mac} on ${e.port} (VLAN ${e.vlan})`;
    case "flood": return `${e.device} floods VLAN ${e.vlan} out ${e.ports.join(", ")}`;
    case "forward": return `${e.device} forwards out ${e.port} (VLAN ${e.vlan})`;
    case "drop": return `${e.device} drops: ${e.reason}`;
    case "arp-learn": return `${e.device} caches ARP ${e.ip} = ${e.mac}`;
    case "deliver": return `${e.device} receives: ${e.note}`;
    case "route": return `${e.device} routes ${e.dst} via ${e.nextHop} out ${e.iface} (TTL ${e.ttl})`;
    case "icmp": return `${e.device}: ${e.note}`;
    case "nat": return `${e.device} NAT: ${e.note}`;
  }
}

export function describeOutcome(r: PingResult): string {
  const o = r.outcome;
  switch (o.kind) {
    case "reply": return `Reply from ${formatIp(o.from)}`;
    case "unreachable": return `Destination unreachable from ${formatIp(o.from)} (code ${o.code})`;
    case "time-exceeded": return `TTL expired in transit at ${formatIp(o.from)}`;
    case "no-route": return "No route to the destination from the source";
    case "timeout": return "Request timed out";
  }
}

/** Ping from `src` to a device name or dotted address, on a freshly built network. */
export function pingFrom(spec: TopoSpec, src: string, target: string): { result: PingResult | null; error?: string; problems: string[] } {
  const { net, problems } = buildNetwork(spec);
  let dst: number | null = parseAddr(target);
  if (dst === null) {
    const t = spec.devices.find((d) => d.name === target);
    const ip = t ? (t.kind === "host" ? t.ip : Object.values(t.ifaceIps ?? {})[0]) : undefined;
    const c = ip ? parseCidr(ip) : null;
    if (!c) return { result: null, error: `${target} has no valid address to ping.`, problems };
    dst = c.ip;
  }
  if (!device(net, src).ifaces[0] || device(net, src).kind === "switch") return { result: null, error: "Pick a host or router as the source.", problems };
  return { result: ping(net, src, dst), problems };
}
