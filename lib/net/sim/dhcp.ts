// DHCP for the simulator (8.1c-b): DORA over the L2 engine, address pools and relay (`ip helper-address`).
// Pure and deterministic: the lowest free address is always offered first.
import { formatIp, maskOf, parseIp } from "../ipv4";
import { dhcpTimers } from "../application";
import { BROADCAST_MAC, run, transmit, type DhcpMsg, type Frame, type Hop, type IpHandler, type TraceEvent } from "./l2";
import { ping } from "./l3";
import { device, ep, iface, sameSubnet, type Device, type DhcpLease, type DhcpPool, type DhcpServer, type Network } from "./model";

function serverOf(d: Device): DhcpServer {
  d.dhcpServer ??= { pools: [], leases: [], offers: new Map() };
  return d.dhcpServer;
}

/** `ip dhcp pool` on a router or host. `exclude` entries are "a.b.c.d" or "a.b.c.d-a.b.c.e" (`ip dhcp excluded-address`). */
export function addDhcpPool(net: Network, name: string, o: { name: string; network: string; gateway?: string; dns?: string; exclude?: string[]; leaseSeconds?: number }): void {
  const d = device(net, name);
  if (d.kind === "switch") throw new Error(`${name} is a switch and cannot serve DHCP`);
  const [addr, p] = o.network.split("/");
  const prefix = Number(p);
  if (!Number.isInteger(prefix) || prefix < 8 || prefix > 30) throw new Error(`bad prefix in ${o.network}`);
  const pool: DhcpPool = {
    name: o.name, network: (parseIp(addr) & maskOf(prefix)) >>> 0, prefix,
    gateway: o.gateway ? parseIp(o.gateway) : undefined,
    dns: o.dns ? parseIp(o.dns) : undefined,
    exclude: (o.exclude ?? []).map((x) => { const [a, b] = x.split("-"); return { from: parseIp(a), to: parseIp(b ?? a) }; }),
    leaseSeconds: o.leaseSeconds ?? 86400,
  };
  serverOf(d).pools.push(pool);
}

/** `ip helper-address` on a router interface. */
export function setHelper(net: Network, target: string, server: string): void {
  const e = ep(target);
  if (device(net, e.device).kind !== "router") throw new Error(`${e.device} is not a router`);
  iface(net, e).helper = parseIp(server);
}

/** `show ip dhcp binding` style lines. */
export function dhcpBindings(d: Device): string[] {
  return (d.dhcpServer?.leases ?? []).map((l) => `${formatIp(l.ip)}  ${l.mac}  ${l.leaseSeconds}s  pool ${l.pool}`);
}

const excluded = (p: DhcpPool, ip: number): boolean => p.exclude.some((r) => ip >= r.from && ip <= r.to);

/** The lowest address in the pool that is a usable host address, not excluded, not the gateway and not held by someone else. */
function pickAddress(d: Device, pool: DhcpPool, mac: string): number | null {
  const s = serverOf(d);
  const mine = s.leases.find((l) => l.mac === mac && l.pool === pool.name);
  if (mine) return mine.ip;
  const size = 2 ** (32 - pool.prefix);
  const own = new Set(d.ifaces.filter((n) => n.ip !== undefined).map((n) => n.ip!));
  const offered = new Set(s.offers.values());
  for (let i = 1; i < size - 1; i++) {
    const ip = (pool.network + i) >>> 0;
    if (excluded(pool, ip) || ip === pool.gateway || own.has(ip)) continue;
    if (s.leases.some((l) => l.ip === ip && l.mac !== mac) || offered.has(ip)) continue;
    return ip;
  }
  return null;
}

/** The pool a request is served from: by the relay address when relayed, else by the receiving interface's subnet. */
function poolFor(d: Device, anchor: number): DhcpPool | undefined {
  return d.dhcpServer?.pools.find((p) => sameSubnet(p.network, anchor, p.prefix));
}


/** Server side of one message. Returns the reply (offer, ack or nak) or null. */
function serve(d: Device, anchor: number, serverId: number, m: DhcpMsg, trace: TraceEvent[]): DhcpMsg | null {
  const pool = poolFor(d, anchor);
  if (!pool) { trace.push({ t: "drop", device: d.name, iface: "-", reason: `no DHCP pool for ${formatIp(anchor)}` }); return null; }
  const s = serverOf(d);
  const base = { xid: m.xid, clientMac: m.clientMac, prefix: pool.prefix, gateway: pool.gateway, dns: pool.dns, leaseSeconds: pool.leaseSeconds, serverId, giaddr: m.giaddr };
  if (m.op === "discover") {
    const ip = pickAddress(d, pool, m.clientMac);
    if (ip === null) { trace.push({ t: "drop", device: d.name, iface: "-", reason: `pool ${pool.name} exhausted` }); return null; }
    s.offers.set(m.clientMac, ip);
    return { ...base, op: "offer", yiaddr: ip };
  }
  if (m.op === "request") {
    const offered = s.offers.get(m.clientMac) ?? s.leases.find((l) => l.mac === m.clientMac)?.ip;
    if (offered === undefined || offered !== m.yiaddr) return { ...base, op: "nak" };
    s.offers.delete(m.clientMac);
    s.leases = s.leases.filter((l) => l.mac !== m.clientMac);
    const lease: DhcpLease = { mac: m.clientMac, ip: offered, pool: pool.name, leaseSeconds: pool.leaseSeconds };
    s.leases.push(lease);
    return { ...base, op: "ack", yiaddr: offered };
  }
  return null;
}

function handler(): IpHandler {
  return (net, d, nicName, f, trace, queue: Hop[]) => {
    if (f.payload.kind !== "dhcp") return;
    const m = f.payload.msg;
    const nic = iface(net, { device: d.name, iface: nicName });
    const here = { device: d.name, iface: nicName };
    const reply = (msg: DhcpMsg, dst: string): void => {
      trace.push({ t: "send", device: d.name, iface: nicName, note: `DHCP ${msg.op}${msg.yiaddr !== undefined ? ` ${formatIp(msg.yiaddr)}` : ""}` });
      transmit(net, here, { src: nic.mac, dst, payload: { kind: "dhcp", msg } }, trace, queue);
    };
    if (m.op === "discover" || m.op === "request") {
      if (nic.ip === undefined) return; // a client ignores other clients' broadcasts
      if (d.dhcpServer) {
        const r = serve(d, m.giaddr ?? nic.ip, nic.ip, m, trace);
        if (r) reply(r, m.clientMac);
        return;
      }
      if (d.kind === "router" && nic.helper !== undefined) {
        // Relay: unicast to the server over routed paths. Reachability is tested with a real ping from this router.
        const probe = ping(net, d.name, nic.helper);
        trace.push({ t: "icmp", device: d.name, note: `relay to ${formatIp(nic.helper)}: ${probe.outcome.kind}` });
        if (probe.outcome.kind !== "reply") { trace.push({ t: "drop", device: d.name, iface: nicName, reason: `DHCP server ${formatIp(nic.helper)} unreachable` }); return; }
        const srv = [...net.devices.values()].find((x) => x.dhcpServer && x.ifaces.some((n) => n.ip === nic.helper));
        if (!srv) { trace.push({ t: "drop", device: d.name, iface: nicName, reason: `no DHCP service at ${formatIp(nic.helper)}` }); return; }
        const relayed: DhcpMsg = { ...m, giaddr: m.giaddr ?? nic.ip };
        // The server answers by unicast to giaddr (RFC 2131 4.1), so without a route back no offer arrives.
        const back = ping(net, srv.name, relayed.giaddr!);
        if (back.outcome.kind !== "reply") { trace.push({ t: "drop", device: srv.name, iface: "-", reason: `no path back to the relay ${formatIp(relayed.giaddr!)}` }); return; }
        const r = serve(srv, relayed.giaddr!, nic.helper, relayed, trace);
        if (r) reply(r, m.clientMac);
      }
      return;
    }
    // offer / ack / nak: only the client that asked cares.
    if (m.clientMac !== nic.mac) return;
    const host = d;
    if (m.op === "offer") {
      trace.push({ t: "deliver", device: d.name, note: `DHCP offer ${formatIp(m.yiaddr!)} from ${formatIp(m.serverId!)}` });
      const req: DhcpMsg = { op: "request", xid: m.xid, clientMac: nic.mac, yiaddr: m.yiaddr, serverId: m.serverId };
      trace.push({ t: "send", device: d.name, iface: nicName, note: `DHCP request ${formatIp(m.yiaddr!)}` });
      transmit(net, here, { src: nic.mac, dst: BROADCAST_MAC, payload: { kind: "dhcp", msg: req } }, trace, queue);
    } else if (m.op === "ack") {
      nic.ip = m.yiaddr; nic.prefix = m.prefix;
      host.gateway = m.gateway; host.dns = m.dns;
      trace.push({ t: "deliver", device: d.name, note: `DHCP ack: bound ${formatIp(m.yiaddr!)}/${m.prefix}` });
    } else {
      trace.push({ t: "deliver", device: d.name, note: "DHCP nak" });
    }
  };
}

export interface DhcpResult {
  bound: boolean;
  ip?: number;
  prefix?: number;
  gateway?: number;
  dns?: number;
  /** Renewal (T1) and rebinding (T2) timers in seconds, from the lease time (RFC 2131). */
  timers?: { t1: number; t2: number };
  trace: TraceEvent[];
}

/** The host broadcasts DISCOVER and runs DORA to completion. A host that already has an address first drops it. */
export function dhcpClient(net: Network, name: string): DhcpResult {
  const d = device(net, name);
  if (d.kind !== "host") throw new Error(`${name} is not a host`);
  const nic = d.ifaces[0];
  nic.ip = undefined; nic.prefix = undefined; d.gateway = undefined; d.dns = undefined;
  const trace: TraceEvent[] = [];
  const xid = net.nextMac; // deterministic transaction id
  const msg: DhcpMsg = { op: "discover", xid, clientMac: nic.mac };
  trace.push({ t: "send", device: name, iface: nic.name, note: "DHCP discover (broadcast)" });
  const frame: Frame = { src: nic.mac, dst: BROADCAST_MAC, payload: { kind: "dhcp", msg } };
  run(net, { device: name, iface: nic.name }, frame, trace, handler());
  if (nic.ip === undefined) return { bound: false, trace };
  const lease = [...net.devices.values()].flatMap((x) => x.dhcpServer?.leases ?? []).find((l) => l.mac === nic.mac);
  return { bound: true, ip: nic.ip, prefix: nic.prefix, gateway: d.gateway, dns: d.dns, timers: lease ? dhcpTimers(lease.leaseSeconds) : undefined, trace };
}

