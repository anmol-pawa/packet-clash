// Layer 3 engine (8.1b): routing tables, longest-prefix forwarding, TTL, ICMP echo/unreachable/time-exceeded, traceroute.
import { formatIp, maskOf, parseIp } from "../ipv4";
import { ROUTE_CODE, route, selectRoute, type Route } from "../iproute";
import { BROADCAST_MAC, run, type Frame, type Hop, type Icmp, type IpHandler, type TraceEvent } from "./l2";
import { device, iface, sameSubnet, type Device, type Iface, type Network } from "./model";
import { checkAcl, describeVerdict, inSession, natInbound, natOutbound, openSession } from "./services";

export const DEFAULT_TTL = 64;
export const DEFAULT_MTU = 1500;
/** A default `ping` is 56 data bytes + 8 ICMP + 20 IP. */
export const DEFAULT_SIZE = 84;

/**
 * Connected, static and OSPF routes, plus a default route via the gateway for hosts. A learned or static route
 * (or gateway) is only installed while its next hop sits on a usable connected subnet, so a less specific route can take over.
 */
export function routesOf(d: Device, usable: (n: Iface) => boolean = (n) => n.up): Route[] {
  const live = d.ifaces.filter((n): n is Iface & { ip: number; prefix: number } => n.ip !== undefined && n.prefix !== undefined && usable(n));
  const out: Route[] = live.map((n) => route(`${formatIp((n.ip & maskOf(n.prefix)) >>> 0)}/${n.prefix}`, "connected", 0));
  const reachable = (hop: number) => live.some((n) => sameSubnet(n.ip, hop, n.prefix));
  out.push(...[...(d.statics ?? []), ...(d.ospfRoutes ?? [])].filter((r) => reachable(parseIp(r.nextHop!))));
  if (d.kind === "host" && d.gateway !== undefined && reachable(d.gateway)) out.push(route("0.0.0.0/0", "static", 0, { nextHop: formatIp(d.gateway) }));
  return out;
}

/** `show ip route` style lines for a device. */
export function routeTable(d: Device): string[] {
  return routesOf(d).map((r) => `${ROUTE_CODE[r.source]}  ${formatIp(r.prefix.network)}/${r.prefix.prefix}${r.nextHop ? ` via ${r.nextHop}` : " is directly connected"}`);
}

const ownsIp = (d: Device, ip: number): boolean => d.ifaces.some((n) => n.ip === ip);

/** Which egress interface and next-hop IP a packet to `dst` takes from `d`, or null (no route). */
export function lookup(d: Device, dst: number): { iface: string; nextHop: number } | null {
  const r = selectRoute(routesOf(d), dst);
  if (!r) return null;
  const nextHop = r.source === "connected" ? dst : parseIp(r.nextHop!);
  const out = d.ifaces.find((n) => n.up && n.ip !== undefined && n.prefix !== undefined && sameSubnet(n.ip, nextHop, n.prefix));
  return out ? { iface: out.name, nextHop } : null;
}

/** ARP for `target` out of `nicName` (nested run on its own queue). Returns the MAC or null. */
function resolve(net: Network, d: Device, nicName: string, target: number, trace: TraceEvent[], onIp: IpHandler): string | null {
  const cached = d.arp.get(target);
  if (cached) return cached;
  const nic = iface(net, { device: d.name, iface: nicName });
  trace.push({ t: "send", device: d.name, iface: nicName, note: `ARP request: who has ${formatIp(target)}?` });
  run(net, { device: d.name, iface: nicName }, { src: nic.mac, dst: BROADCAST_MAC, payload: { kind: "arp-request", senderIp: nic.ip!, targetIp: target } }, trace, onIp);
  return d.arp.get(target) ?? null;
}

export type PingOutcome =
  | { kind: "reply"; from: number }
  | { kind: "unreachable"; from: number; code: 0 | 1 | 4 | 13; mtu?: number }
  | { kind: "time-exceeded"; from: number }
  | { kind: "no-route" }
  | { kind: "timeout" };

interface Ctx { origin: string; id: number; seq: number; outcome: PingOutcome | null; trace: TraceEvent[] }

/** Send an IP packet that originates at `d` (echo request, or an ICMP reply/error it generates). */
function originate(net: Network, d: Device, pkt: Extract<Frame["payload"], { kind: "ip" }>, trace: TraceEvent[], queue: Hop[], onIp: IpHandler): boolean {
  const hop = lookup(d, pkt.dst);
  if (!hop) { trace.push({ t: "drop", device: d.name, iface: "-", reason: `no route to ${formatIp(pkt.dst)}` }); return false; }
  return emit(net, d, hop, pkt, trace, queue, onIp);
}

function emit(net: Network, d: Device, hop: { iface: string; nextHop: number }, pkt: Extract<Frame["payload"], { kind: "ip" }>, trace: TraceEvent[], queue: Hop[], onIp: IpHandler): boolean {
  const mac = resolve(net, d, hop.iface, hop.nextHop, trace, onIp);
  if (!mac) { trace.push({ t: "drop", device: d.name, iface: hop.iface, reason: `ARP for ${formatIp(hop.nextHop)} unanswered` }); return false; }
  const nic = iface(net, { device: d.name, iface: hop.iface });
  trace.push({ t: "route", device: d.name, dst: formatIp(pkt.dst), nextHop: formatIp(hop.nextHop), iface: hop.iface, ttl: pkt.ttl });
  const far = net.cables.find((c) => (c.a.device === d.name && c.a.iface === hop.iface) || (c.b.device === d.name && c.b.iface === hop.iface));
  if (!far) { trace.push({ t: "drop", device: d.name, iface: hop.iface, reason: "no cable" }); return true; }
  const to = far.a.device === d.name && far.a.iface === hop.iface ? far.b : far.a;
  if (!nic.up || !iface(net, to).up) { trace.push({ t: "drop", device: d.name, iface: hop.iface, reason: "interface down" }); return true; }
  queue.push({ to, frame: { src: nic.mac, dst: mac, payload: pkt } });
  return true;
}

/** An ICMP error or reply from `d` back to `to`; routers source it from the ingress interface. */
function respond(net: Network, d: Device, srcIp: number, to: number, icmp: Icmp, trace: TraceEvent[], queue: Hop[], onIp: IpHandler): void {
  trace.push({ t: "icmp", device: d.name, note: `${icmp.type} to ${formatIp(to)}` });
  originate(net, d, { kind: "ip", src: srcIp, dst: to, ttl: DEFAULT_TTL, icmp }, trace, queue, onIp);
}

function makeHandler(ctx: Ctx): IpHandler {
  const onIp: IpHandler = (net, d, nicName, f, trace, queue) => {
    if (f.payload.kind !== "ip") return;
    let p = f.payload;
    const nic = iface(net, { device: d.name, iface: nicName });
    const origSrc = p.src;
    const echoish = p.icmp.type === "echo-request" || p.icmp.type === "echo-reply";
    const refuse = (why: string): void => {
      trace.push({ t: "drop", device: d.name, iface: nicName, reason: why });
      if (echoish && nic.ip !== undefined) respond(net, d, nic.ip, origSrc, { type: "unreachable", code: 13, quoted: p.dst, id: (p.icmp as { id: number }).id, seq: (p.icmp as { seq: number }).seq }, trace, queue, onIp);
    };
    if (d.kind === "router") {
      const inAcl = checkAcl(d, nic.aclIn, p.src, p.dst);
      if (!inAcl.permitted) return refuse(`${describeVerdict(inAcl)} (in on ${nicName})`);
      // A stateful firewall drops silently, so the sender just times out.
      if (nic.inspect && !inSession(d, p)) {
        trace.push({ t: "drop", device: d.name, iface: nicName, reason: `no session for this packet (stateful inspection on ${nicName})` });
        return;
      }
      if (nic.nat === "outside") {
        const t = natInbound(d, p.dst, (p.icmp as { id?: number }).id);
        if (t) {
          trace.push({ t: "nat", device: d.name, note: `inbound ${formatIp(p.dst)} -> ${formatIp(t.dst)}` });
          p = { ...p, dst: t.dst, icmp: t.id === undefined ? p.icmp : ({ ...p.icmp, id: t.id } as Icmp) };
        }
      }
    }
    if (ownsIp(d, p.dst)) {
      const m = p.icmp;
      if (m.type === "echo-request") {
        trace.push({ t: "deliver", device: d.name, note: `echo request from ${formatIp(p.src)}` });
        respond(net, d, p.dst, p.src, { type: "echo-reply", id: m.id, seq: m.seq }, trace, queue, onIp);
      } else if (d.name === ctx.origin && m.id === ctx.id && m.seq === ctx.seq) {
        trace.push({ t: "deliver", device: d.name, note: `ICMP ${m.type} from ${formatIp(p.src)}` });
        if (m.type === "echo-reply") ctx.outcome = { kind: "reply", from: p.src };
        else if (m.type === "time-exceeded") ctx.outcome = { kind: "time-exceeded", from: p.src };
        else ctx.outcome = { kind: "unreachable", from: p.src, code: m.code, mtu: m.type === "unreachable" ? m.mtu : undefined };
      }
      return;
    }
    if (d.kind !== "router") { trace.push({ t: "drop", device: d.name, iface: nicName, reason: "not my IP and hosts do not forward" }); return; }
    // Forwarding. ICMP errors are never generated about ICMP errors (RFC 1812), only about echoes.
    const aboutEcho = p.icmp.type === "echo-request" || p.icmp.type === "echo-reply";
    const ttl = p.ttl - 1;
    if (ttl <= 0) {
      trace.push({ t: "drop", device: d.name, iface: nicName, reason: "TTL expired" });
      if (aboutEcho && nic.ip !== undefined) respond(net, d, nic.ip, p.src, { type: "time-exceeded", quoted: p.dst, id: (p.icmp as { id: number }).id, seq: (p.icmp as { seq: number }).seq }, trace, queue, onIp);
      return;
    }
    const hop = lookup(d, p.dst);
    const id = (p.icmp as { id: number }).id, seq = (p.icmp as { seq: number }).seq;
    if (!hop) {
      trace.push({ t: "drop", device: d.name, iface: nicName, reason: `no route to ${formatIp(p.dst)}` });
      if (aboutEcho && nic.ip !== undefined) respond(net, d, nic.ip, p.src, { type: "unreachable", code: 0, quoted: p.dst, id, seq }, trace, queue, onIp);
      return;
    }
    let out = { ...p, ttl };
    const egress = iface(net, { device: d.name, iface: hop.iface });
    if (nic.nat === "inside" && egress.nat === "outside") {
      const t = natOutbound(d, hop.iface, p.src, p.dst, id);
      if (t) {
        trace.push({ t: "nat", device: d.name, note: `outbound ${formatIp(p.src)} -> ${formatIp(t.src)} (id ${id} -> ${t.id})` });
        out = { ...out, src: t.src, icmp: { ...p.icmp, id: t.id } as Icmp };
      }
    }
    const outAcl = checkAcl(d, egress.aclOut, out.src, out.dst);
    if (!outAcl.permitted) return refuse(`${describeVerdict(outAcl)} (out on ${hop.iface})`);
    if (egress.inspect && out.icmp.type === "echo-request") openSession(d, out.src, out.dst, out.icmp.id);
    const outMtu = egress.mtu ?? DEFAULT_MTU;
    if ((out.size ?? DEFAULT_SIZE) > outMtu) {
      if (out.df) {
        trace.push({ t: "drop", device: d.name, iface: hop.iface, reason: `${out.size} bytes exceed MTU ${outMtu} and DF is set` });
        if (aboutEcho && nic.ip !== undefined) respond(net, d, nic.ip, p.src, { type: "unreachable", code: 4, quoted: p.dst, id, seq, mtu: outMtu }, trace, queue, onIp);
        return;
      }
      trace.push({ t: "icmp", device: d.name, note: `fragments ${out.size} bytes to fit MTU ${outMtu}` });
    }
    const sent = emit(net, d, hop, out, trace, queue, onIp);
    if (!sent && aboutEcho && nic.ip !== undefined) respond(net, d, nic.ip, p.src, { type: "unreachable", code: 1, quoted: p.dst, id, seq }, trace, queue, onIp);
  };
  return onIp;
}

export interface PingResult { outcome: PingOutcome; trace: TraceEvent[]; looped: boolean }

/** One ICMP echo from host `name` to `dst`. Deterministic: no clocks, no randomness. */
export function ping(net: Network, name: string, dst: string | number, o: { ttl?: number; trace?: TraceEvent[]; /** IP total length; capped at the source MTU like a TCP sender would. */ size?: number; df?: boolean; /** On "fragmentation needed", retry once at the reported MTU (path MTU discovery). */ pmtud?: boolean } = {}): PingResult {
  const d = device(net, name);
  const dstIp = typeof dst === "string" ? parseIp(dst) : dst;
  const trace = o.trace ?? [];
  const src = d.ifaces.find((n) => n.ip !== undefined);
  const ctx: Ctx = { origin: name, id: 1, seq: 1, outcome: null, trace };
  if (!src || src.ip === undefined) { trace.push({ t: "drop", device: name, iface: d.ifaces[0]?.name ?? "-", reason: "no IP address" }); return { outcome: { kind: "no-route" }, trace, looped: false }; }
  const onIp = makeHandler(ctx);
  const queue: Hop[] = [];
  // A ping to one of our own addresses never leaves the box.
  if (ownsIp(d, dstIp)) { trace.push({ t: "deliver", device: name, note: "loopback" }); return { outcome: { kind: "reply", from: dstIp }, trace, looped: false }; }
  const hop = lookup(d, dstIp);
  if (!hop) { trace.push({ t: "drop", device: name, iface: src.name, reason: `no route to ${formatIp(dstIp)}` }); return { outcome: { kind: "no-route" }, trace, looped: false }; }
  const nic = iface(net, { device: name, iface: hop.iface });
  const size = o.size === undefined ? undefined : Math.min(o.size, nic.mtu ?? DEFAULT_MTU);
  const pkt = { kind: "ip" as const, src: nic.ip!, dst: dstIp, ttl: o.ttl ?? DEFAULT_TTL, icmp: { type: "echo-request" as const, id: ctx.id, seq: ctx.seq }, size, df: o.df };
  trace.push({ t: "send", device: name, iface: hop.iface, note: `ICMP echo request to ${formatIp(dstIp)} (TTL ${pkt.ttl})` });
  emit(net, d, hop, pkt, trace, queue, onIp);
  // Drain the packets queued by emit through the L2 engine.
  let looped = false;
  const first = queue.shift();
  if (first) {
    const r = run(net, { device: name, iface: hop.iface }, first.frame, trace, onIp);
    looped = r.looped;
  }
  const outcome: PingOutcome = ctx.outcome ?? { kind: "timeout" };
  if (o.pmtud && o.df && outcome.kind === "unreachable" && outcome.code === 4 && outcome.mtu !== undefined && size !== undefined && outcome.mtu < size) {
    trace.push({ t: "icmp", device: name, note: `path MTU ${outcome.mtu} learned, resending smaller` });
    return ping(net, name, dstIp, { ...o, size: outcome.mtu, pmtud: false, trace });
  }
  return { outcome, trace, looped };
}

export interface TraceHop { ttl: number; from: number | null; outcome: PingOutcome["kind"] }

/** `traceroute`: echo requests with TTL 1, 2, ... until the destination answers or `maxHops` is reached. */
export function traceroute(net: Network, name: string, dst: string, maxHops = 30): { hops: TraceHop[]; reached: boolean; trace: TraceEvent[] } {
  const trace: TraceEvent[] = [];
  const hops: TraceHop[] = [];
  for (let ttl = 1; ttl <= maxHops; ttl++) {
    const r = ping(net, name, dst, { ttl, trace });
    const o = r.outcome;
    const from = o.kind === "reply" || o.kind === "unreachable" || o.kind === "time-exceeded" ? o.from : null;
    hops.push({ ttl, from, outcome: o.kind });
    if (o.kind === "reply") return { hops, reached: true, trace };
    if (o.kind === "no-route" || o.kind === "unreachable") return { hops, reached: false, trace };
  }
  return { hops, reached: false, trace };
}
