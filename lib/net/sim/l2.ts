// Layer 2 engine (8.1a): MAC learning, VLAN tags, flooding and ARP, with an event trace.
import { formatIp } from "../ipv4";
import {
  device, iface, peer, portCarries, sameSubnet,
  type Device, type Endpoint, type Network,
} from "./model";

export const BROADCAST_MAC = "ff:ff:ff:ff:ff:ff";

export type Payload =
  | { kind: "arp-request"; senderIp: number; targetIp: number }
  | { kind: "arp-reply"; senderIp: number; targetIp: number }
  | { kind: "dhcp"; msg: DhcpMsg }
  | { kind: "ip"; src: number; dst: number; ttl: number; icmp: Icmp; /** IP total length in bytes (default 84, a 56-byte ping). */ size?: number; /** Don't Fragment flag. */ df?: boolean };

/** DHCP messages (RFC 2131), carried straight over L2 here: the client has no address yet. */
export interface DhcpMsg {
  op: "discover" | "offer" | "request" | "ack" | "nak";
  xid: number;
  clientMac: string;
  yiaddr?: number;
  prefix?: number;
  gateway?: number;
  dns?: number;
  leaseSeconds?: number;
  serverId?: number;
  /** Relay agent address (the router interface that forwarded the broadcast). */
  giaddr?: number;
}

/** ICMP messages the simulator models (RFC 792). `quoted` is the destination of the packet an error is about. */
export type Icmp =
  | { type: "echo-request"; id: number; seq: number }
  | { type: "echo-reply"; id: number; seq: number }
  | { type: "unreachable"; code: 0 | 1 | 4 | 13; quoted: number; id: number; seq: number; /** Code 4 (fragmentation needed): next-hop MTU, RFC 1191. */ mtu?: number }
  | { type: "time-exceeded"; quoted: number; id: number; seq: number };

export interface Frame {
  src: string;
  dst: string;
  /** 802.1Q tag on the wire; undefined = untagged. */
  tag?: number;
  payload: Payload;
}

export type TraceEvent =
  | { t: "send"; device: string; iface: string; note: string }
  | { t: "learn"; device: string; mac: string; port: string; vlan: number }
  | { t: "flood"; device: string; vlan: number; ports: string[] }
  | { t: "forward"; device: string; port: string; vlan: number }
  | { t: "drop"; device: string; iface: string; reason: string }
  | { t: "arp-learn"; device: string; ip: string; mac: string }
  | { t: "deliver"; device: string; note: string }
  | { t: "route"; device: string; dst: string; nextHop: string; iface: string; ttl: number }
  | { t: "icmp"; device: string; note: string }
  | { t: "nat"; device: string; note: string }
  | { t: "conflict"; device: string; ip: string; macs: [string, string] };

export interface RunResult { trace: TraceEvent[]; looped: boolean }

const MAX_STEPS = 2000;

export interface Hop { to: Endpoint; frame: Frame }

/** Receives IP packets on a host or router interface (installed by the L3 layer). */
export type IpHandler = (net: Network, d: Device, nicName: string, f: Frame, trace: TraceEvent[], queue: Hop[]) => void;

/** Frame leaving `out` of a switch/host: tag according to the port mode. Returns null if the VLAN is not allowed. */
export function egress(mode: ReturnType<typeof iface>["mode"], vlan: number, f: Frame): Frame | null {
  if (mode.kind === "access") return mode.vlan === vlan ? { ...f, tag: undefined } : null;
  if (!portCarries(mode, vlan)) return null;
  return { ...f, tag: vlan === mode.native ? undefined : vlan };
}

/** The VLAN a frame belongs to when it arrives on `mode`, or null if it must be dropped. */
export function ingressVlan(mode: ReturnType<typeof iface>["mode"], f: Frame): number | null {
  if (mode.kind === "access") return f.tag === undefined ? mode.vlan : null;
  const v = f.tag ?? mode.native;
  return portCarries(mode, v) ? v : null;
}

export function transmit(net: Network, from: Endpoint, frame: Frame, trace: TraceEvent[], queue: Hop[]): void {
  const nic = iface(net, from);
  if (!nic.up) { trace.push({ t: "drop", device: from.device, iface: from.iface, reason: "interface down" }); return; }
  const far = peer(net, from);
  if (!far) { trace.push({ t: "drop", device: from.device, iface: from.iface, reason: "no cable" }); return; }
  if (!iface(net, far).up) { trace.push({ t: "drop", device: far.device, iface: far.iface, reason: "interface down" }); return; }
  queue.push({ to: far, frame });
}

function hostReceive(net: Network, d: Device, nicName: string, f: Frame, trace: TraceEvent[], queue: Hop[], onIp?: IpHandler): void {
  const nic = iface(net, { device: d.name, iface: nicName });
  if (f.tag !== undefined) { trace.push({ t: "drop", device: d.name, iface: nicName, reason: "tagged frame on host port" }); return; }
  if (f.dst !== nic.mac && f.dst !== BROADCAST_MAC) { trace.push({ t: "drop", device: d.name, iface: nicName, reason: "not for this MAC" }); return; }
  const p = f.payload;
  if (p.kind === "dhcp") {
    if (onIp) onIp(net, d, nicName, f, trace, queue);
    return;
  }
  if (nic.ip === undefined) { trace.push({ t: "drop", device: d.name, iface: nicName, reason: "no IP address" }); return; }
  if (p.kind === "ip") {
    if (onIp) onIp(net, d, nicName, f, trace, queue);
    else trace.push({ t: "drop", device: d.name, iface: nicName, reason: "IP not handled at layer 2" });
    return;
  }
  if (p.kind === "arp-request") {
    // An outside interface also answers for static NAT global addresses (the IOS ARP alias).
    const alias = nic.nat === "outside" && d.nat?.statics.some((s) => s.global === p.targetIp);
    if (p.targetIp !== nic.ip && !alias) { trace.push({ t: "drop", device: d.name, iface: nicName, reason: "ARP for another IP" }); return; }
    d.arp.set(p.senderIp, f.src);
    trace.push({ t: "arp-learn", device: d.name, ip: formatIp(p.senderIp), mac: f.src });
    const reply: Frame = { src: nic.mac, dst: f.src, payload: { kind: "arp-reply", senderIp: p.targetIp, targetIp: p.senderIp } };
    trace.push({ t: "send", device: d.name, iface: nicName, note: `ARP reply: ${formatIp(p.targetIp)} is at ${nic.mac}` });
    transmit(net, { device: d.name, iface: nicName }, reply, trace, queue);
  } else {
    const prev = d.arp.get(p.senderIp);
    // Two different MACs claiming one IP in the same exchange: a duplicate address.
    if (prev !== undefined && prev !== f.src) trace.push({ t: "conflict", device: d.name, ip: formatIp(p.senderIp), macs: [prev, f.src] });
    d.arp.set(p.senderIp, f.src);
    trace.push({ t: "arp-learn", device: d.name, ip: formatIp(p.senderIp), mac: f.src });
    trace.push({ t: "deliver", device: d.name, note: "ARP reply received" });
  }
}

function switchReceive(net: Network, d: Device, inName: string, f: Frame, trace: TraceEvent[], queue: Hop[]): void {
  const inNic = iface(net, { device: d.name, iface: inName });
  const vlan = ingressVlan(inNic.mode, f);
  if (vlan === null) { trace.push({ t: "drop", device: d.name, iface: inName, reason: inNic.mode.kind === "access" ? "tagged frame on access port" : `VLAN ${f.tag ?? (inNic.mode as { native: number }).native} not allowed on port` }); return; }
  if (f.src !== BROADCAST_MAC) {
    const key = `${vlan}/${f.src}`;
    if (d.macTable.get(key) !== inName) { d.macTable.set(key, inName); trace.push({ t: "learn", device: d.name, mac: f.src, port: inName, vlan }); }
  }
  const known = f.dst === BROADCAST_MAC ? undefined : d.macTable.get(`${vlan}/${f.dst}`);
  if (known !== undefined) {
    if (known === inName) { trace.push({ t: "drop", device: d.name, iface: inName, reason: "destination is on the ingress port (filtered)" }); return; }
    const out = iface(net, { device: d.name, iface: known });
    const tagged = egress(out.mode, vlan, f);
    if (!tagged) { trace.push({ t: "drop", device: d.name, iface: known, reason: "VLAN not allowed out of port" }); return; }
    trace.push({ t: "forward", device: d.name, port: known, vlan });
    transmit(net, { device: d.name, iface: known }, tagged, trace, queue);
    return;
  }
  const ports: string[] = [];
  const sends: Array<[string, Frame]> = [];
  for (const o of d.ifaces) {
    if (o.name === inName || !o.up || !peer(net, { device: d.name, iface: o.name })) continue; // unplugged ports are down
    const t = egress(o.mode, vlan, f);
    if (t) { ports.push(o.name); sends.push([o.name, t]); }
  }
  trace.push({ t: "flood", device: d.name, vlan, ports });
  for (const [name, fr] of sends) transmit(net, { device: d.name, iface: name }, fr, trace, queue);
}

/** Deliver `frame` out of `from` and run until the network is quiet (or the step cap trips on a loop). */
export function run(net: Network, from: Endpoint, frame: Frame, trace: TraceEvent[] = [], onIp?: IpHandler): RunResult {
  const queue: Hop[] = [];
  transmit(net, from, frame, trace, queue);
  let steps = 0;
  while (queue.length) {
    if (++steps > MAX_STEPS) { trace.push({ t: "drop", device: from.device, iface: from.iface, reason: "forwarding loop (step limit)" }); return { trace, looped: true }; }
    const hop = queue.shift()!;
    const d = device(net, hop.to.device);
    if (d.kind === "switch") switchReceive(net, d, hop.to.iface, hop.frame, trace, queue);
    else hostReceive(net, d, hop.to.iface, hop.frame, trace, queue, onIp);
  }
  return { trace, looped: false };
}

/** Host `name` ARPs for `target`. Returns the learned MAC or null. Hosts outside the subnet are not asked. */
export function arp(net: Network, name: string, target: string | number, trace: TraceEvent[] = []): { mac: string | null; trace: TraceEvent[]; looped: boolean } {
  const h = device(net, name);
  const nic = h.ifaces[0];
  const targetIp = typeof target === "string" ? parseIpLoose(target) : target;
  if (nic.ip === undefined || nic.prefix === undefined) { trace.push({ t: "drop", device: name, iface: nic.name, reason: "no IP address" }); return { mac: null, trace, looped: false }; }
  if (!sameSubnet(nic.ip, targetIp, nic.prefix)) { trace.push({ t: "drop", device: name, iface: nic.name, reason: "target is off-subnet; ARP for the gateway instead" }); return { mac: null, trace, looped: false }; }
  const cached = h.arp.get(targetIp);
  if (cached) return { mac: cached, trace, looped: false };
  trace.push({ t: "send", device: name, iface: nic.name, note: `ARP request: who has ${formatIp(targetIp)}?` });
  const r = run(net, { device: name, iface: nic.name }, { src: nic.mac, dst: BROADCAST_MAC, payload: { kind: "arp-request", senderIp: nic.ip, targetIp } }, trace);
  return { mac: h.arp.get(targetIp) ?? null, trace, looped: r.looped };
}

function parseIpLoose(s: string): number {
  const p = s.split(".").map(Number);
  return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
}
