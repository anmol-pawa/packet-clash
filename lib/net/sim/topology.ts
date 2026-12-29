// Topology spec (8.2a): a plain, serialisable description of a drawn network that
// the canvas edits and the simulator runs. Pure: no DOM.
import { parseIp, formatIp } from "../ipv4";
import { addHost, addRoute, addRouter, addSwitch, connect, createNetwork, device, setAccess, setIfaceIp, setTrunk, type DeviceKind, type Network } from "./model";
import type { TraceEvent } from "./l2";
import { ping, type PingResult } from "./l3";
import { addDnsRecord, pingName, setDnsForwarder, setDnsServer, type DnsOutcome } from "./dns";
import { addDhcpPool, dhcpClient, setHelper } from "./dhcp";
import { applyAcl, defineAcl, natOverload, natStatic, setInspect, setNatRole } from "./services";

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
  /** Switch port modes, one per line: "fa0/1 access 10" or "fa0/8 trunk" (optionally "trunk native 99 allowed 10,20"). */
  ports?: string[];
  /**
   * Router services, one per line (IOS-flavoured):
   * "acl NAME: deny icmp host 10.0.0.5 any", "apply g0/0 in NAME",
   * "nat inside g0/0", "nat outside g0/1", "nat overload g0/1", "nat static 10.0.0.5 203.0.113.9",
   * "helper g0/0 10.0.0.5" (ip helper-address), "inspect g0/1" (stateful firewall on that interface).
   */
  services?: string[];
  /** Host: gets address, mask and gateway from DHCP instead of `ip` and `gateway`. */
  dhcp?: boolean;
  /** Host or router serving DHCP: pools as "NAME 10.0.0.0/24 gateway 10.0.0.1", optionally followed by "dns 10.0.0.53". */
  dhcpPools?: string[];
  /** Host: resolver address ("ip name-server"). */
  dns?: string;
  /** Host or router running DNS: records as "www.example.com 10.0.0.5". */
  dnsRecords?: string[];
  /** DNS server's upstream resolver address. */
  dnsForwarder?: string;
  /** Host: interface MTU in bytes (default 1500). */
  mtu?: number;
  /** Router: interface name -> MTU in bytes. */
  ifaceMtu?: Record<string, number>;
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
  const setMtu = (dev: string, nic: string, v: number): void => {
    if (!Number.isInteger(v) || v < 68 || v > 9216) problems.push(`${dev} ${nic}: bad MTU ${v}`);
    else device(net, dev).ifaces.find((i) => i.name === nic)!.mtu = v;
  };
  for (const d of spec.devices) {
    if (d.kind === "host" && d.mtu !== undefined) setMtu(d.name, "eth0", d.mtu);
    if (d.kind === "router") for (const [p, v] of Object.entries(d.ifaceMtu ?? {})) setMtu(d.name, p, v);
  }
  for (const d of spec.devices) {
    for (const line of d.kind === "switch" ? d.ports ?? [] : []) {
      if (!line.trim()) continue;
      try { applyPortLine(net, d.name, line); } catch (e) { problems.push(`${d.name}: bad port line "${line}" (${(e as Error).message})`); }
    }
    if (d.kind === "router") applyServices(net, d.name, d.services ?? [], problems);
  }
  for (const d of spec.devices) {
    if (d.dns) {
      if (d.kind === "switch" || parseAddr(d.dns) === null) problems.push(`${d.name}: bad DNS server ${d.dns}`);
      else setDnsServer(net, d.name, d.dns);
    }
    if (d.dnsForwarder) {
      if (d.kind === "switch" || parseAddr(d.dnsForwarder) === null) problems.push(`${d.name}: bad DNS forwarder ${d.dnsForwarder}`);
      else setDnsForwarder(net, d.name, d.dnsForwarder);
    }
    for (const line of d.dnsRecords ?? []) {
      if (!line.trim()) continue;
      const m = /^\s*(\S+)\s+(\S+)\s*$/.exec(line);
      if (!m || parseAddr(m[2]) === null || d.kind === "switch") problems.push(`${d.name}: bad DNS record "${line}"`);
      else addDnsRecord(net, d.name, m[1], m[2]);
    }
  }
  for (const d of spec.devices) {
    for (const line of d.kind === "router" ? d.routes ?? [] : []) {
      if (!line.trim()) continue;
      const r = parseRouteLine(line);
      if (!r) problems.push(`${d.name}: bad route "${line}"`);
      else addRoute(net, d.name, r.prefix, r.nextHop);
    }
  }
  for (const d of spec.devices) {
    for (const line of d.dhcpPools ?? []) {
      if (!line.trim()) continue;
      const m = /^\s*(\S+)\s+(\S+)\s+gateway\s+(\S+)(?:\s+dns\s+(\S+))?\s*$/i.exec(line);
      if (!m || !parseCidr(m[2]) || parseAddr(m[3]) === null || (m[4] !== undefined && parseAddr(m[4]) === null) || d.kind === "switch") problems.push(`${d.name}: bad DHCP pool "${line}"`);
      else try { addDhcpPool(net, d.name, { name: m[1], network: m[2], gateway: m[3], dns: m[4] }); } catch (e) { problems.push(`${d.name}: bad DHCP pool "${line}" (${(e as Error).message})`); }
    }
  }
  // Clients run DORA last, once cabling, VLANs and routes are all in place. No answer leaves them without an address.
  for (const d of spec.devices) if (d.kind === "host" && d.dhcp) dhcpClient(net, d.name);
  return { net, problems };
}

function applyPortLine(net: Network, sw: string, line: string): void {
  const m = /^\s*(\S+)\s+(access|trunk)(?:\s+(.*))?$/i.exec(line);
  if (!m) throw new Error("expected 'PORT access N' or 'PORT trunk'");
  const target = `${sw}:${m[1]}`;
  if (m[2].toLowerCase() === "access") {
    const v = Number(m[3]);
    if (!Number.isInteger(v)) throw new Error("access needs a VLAN number");
    setAccess(net, target, v);
  } else {
    const am = /^\s*(?:native\s+(\d+))?\s*(?:allowed\s+([\d,\s]+))?$/i.exec(m[3] ?? "");
    if (!am) throw new Error("expected 'trunk [native N] [allowed 10,20]'");
    const native = am[1] === undefined ? undefined : Number(am[1]);
    if (native !== undefined && (native < 1 || native > 4094)) throw new Error(`bad VLAN ${native}`);
    setTrunk(net, target, { native, allowed: am[2]?.split(",").map((x) => Number(x.trim())).filter(Number.isFinite) });
  }
}

function applyServices(net: Network, name: string, lines: readonly string[], problems: string[]): void {
  const acls = new Map<string, string[]>();
  const applies: [string, "in" | "out", string][] = [];
  const bad = (l: string, why: string) => problems.push(`${name}: bad line "${l}" (${why})`);
  const later: (() => void)[] = [];
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    let m: RegExpExecArray | null;
    if ((m = /^acl\s+(\S+?)\s*:\s*(.+)$/i.exec(l))) acls.set(m[1], [...(acls.get(m[1]) ?? []), m[2]]);
    else if ((m = /^apply\s+(\S+)\s+(in|out)\s+(\S+)$/i.exec(l))) applies.push([m[1], m[2].toLowerCase() as "in" | "out", m[3]]);
    else if ((m = /^nat\s+(inside|outside)\s+(\S+)$/i.exec(l))) later.push(() => setNatRole(net, `${name}:${m![2]}`, m![1].toLowerCase() as "inside" | "outside"));
    else if ((m = /^nat\s+overload\s+(\S+)$/i.exec(l))) later.push(() => natOverload(net, name, m![1]));
    else if ((m = /^helper\s+(\S+)\s+(\S+)$/i.exec(l))) {
      if (parseAddr(m[2]) === null) bad(l, "bad server address");
      else later.push(() => setHelper(net, `${name}:${m![1]}`, m![2]));
    } else if ((m = /^inspect\s+(\S+)$/i.exec(l))) later.push(() => setInspect(net, `${name}:${m![1]}`));
    else if ((m = /^nat\s+static\s+(\S+)\s+(\S+)$/i.exec(l))) later.push(() => natStatic(net, name, m![1], m![2]));
    else { bad(l, "unknown command"); continue; }
  }
  const attempt = (l: string, f: () => void) => { try { f(); } catch (e) { bad(l, (e as Error).message); } };
  for (const [a, lns] of acls) attempt(`acl ${a}`, () => defineAcl(net, name, a, lns));
  for (const [p, dir, a] of applies) attempt(`apply ${p} ${dir} ${a}`, () => applyAcl(net, `${name}:${p}`, a, dir));
  later.forEach((f) => attempt("service", f));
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
    case "conflict": return `${e.device} sees ${e.ip} claimed by two MACs: ${e.macs[0]} and ${e.macs[1]} (duplicate IP)`;
  }
}

export function describeOutcome(r: PingResult): string {
  const o = r.outcome;
  switch (o.kind) {
    case "reply": return `Reply from ${formatIp(o.from)}`;
    case "unreachable": return o.code === 4 ? `Fragmentation needed and DF set (from ${formatIp(o.from)}, next-hop MTU ${o.mtu})` : `Destination unreachable from ${formatIp(o.from)} (code ${o.code})`;
    case "time-exceeded": return `TTL expired in transit at ${formatIp(o.from)}`;
    case "no-route": return "No route to the destination from the source";
    case "timeout": return "Request timed out";
  }
}

/** Ping from `src` to a device name or dotted address, on a freshly built network. */
export function pingFrom(spec: TopoSpec, src: string, target: string, opts: { size?: number; df?: boolean; pmtud?: boolean } = {}): { result: PingResult | null; error?: string; problems: string[] } {
  const { net, problems } = buildNetwork(spec);
  let dst: number | null = parseAddr(target);
  if (spec.devices.find((d) => d.name === src)?.dhcp && net.devices.get(src)?.ifaces[0].ip === undefined) return { result: null, error: `${src} has no address: no DHCP offer reached it.`, problems };
  if (dst === null && spec.devices.find((d) => d.name === target)?.dhcp) dst = net.devices.get(target)!.ifaces[0].ip ?? null;
  if (dst === null) {
    const t = spec.devices.find((d) => d.name === target);
    const ip = t ? (t.kind === "host" ? t.ip : Object.values(t.ifaceIps ?? {})[0]) : undefined;
    const c = ip ? parseCidr(ip) : null;
    if (!c) return { result: null, error: `${target} has no valid address to ping.`, problems };
    dst = c.ip;
  }
  if (!device(net, src).ifaces[0] || device(net, src).kind === "switch") return { result: null, error: "Pick a host or router as the source.", problems };
  return { result: ping(net, src, dst, opts), problems };
}

/** `nslookup host` from `src` on a freshly built network, and a ping of the answer. */
export function lookupFrom(spec: TopoSpec, src: string, host: string): { dns: DnsOutcome | null; ping?: PingResult; error?: string; problems: string[] } {
  const { net, problems } = buildNetwork(spec);
  const sd = net.devices.get(src);
  if (!sd || sd.kind === "switch") return { dns: null, error: "Pick a host or router as the source.", problems };
  const r = pingName(net, src, host);
  return { dns: r.dns, ping: r.ping, problems };
}

export const describeDns = (o: DnsOutcome): string => {
  switch (o.kind) {
    case "answer": return `Answer ${formatIp(o.ip)} (via ${o.servers.join(" > ")})`;
    case "nxdomain": return "NXDOMAIN: the server says that name does not exist";
    case "servfail": return "SERVFAIL: the server could not get an answer upstream";
    case "timeout": return `DNS timed out: ${o.reason}`;
  }
};
