// Network simulator model (8.1a): hosts, switches, interfaces, cables.
// Pure and deterministic: no DOM, no randomness, no clocks.
import { formatIp, maskOf, parseIp } from "../ipv4";
import { route, type Route } from "../iproute";
import type { AclEntry } from "../acl";

export type PortMode = { kind: "access"; vlan: number } | { kind: "trunk"; native: number; allowed: readonly number[] | "all" };

export interface Switchport { access: number; native: number; allowed: readonly number[] | "all" }

export interface Iface {
  name: string;
  mac: string;
  up: boolean;
  /** IP MTU in bytes (default 1500). */
  mtu?: number;
  /** Layer 3 address (hosts, routers). */
  ip?: number;
  prefix?: number;
  /** Layer 2 behaviour (switch ports). */
  mode: PortMode;
  /** Switch port settings as typed at the CLI: each survives while the other port mode is active. */
  switchport?: Switchport;
  /** Router: ACL names applied to this interface per direction (8.1c). */
  aclIn?: string;
  aclOut?: string;
  /** Router: NAT role of this interface (8.1c). */
  nat?: "inside" | "outside";
  /** Router: `ip helper-address`, the DHCP server DHCP broadcasts on this interface are relayed to (8.1c-b). */
  helper?: number;
  /** Router: stateful inspection. Only packets belonging to a session that left through here may come back in. */
  inspect?: boolean;
  /** Router: `ip ospf cost`, overriding the bandwidth-derived cost. */
  ospfCost?: number;
}

/** A DHCP address pool (8.1c-b). `network` is the subnet; excluded addresses are never leased. */
export interface DhcpPool {
  name: string;
  network: number;
  prefix: number;
  gateway?: number;
  dns?: number;
  exclude: { from: number; to: number }[];
  leaseSeconds: number;
}

export interface DhcpLease { mac: string; ip: number; pool: string; leaseSeconds: number }

export interface DhcpServer { pools: DhcpPool[]; leases: DhcpLease[]; offers: Map<string, number> }

/** An authoritative-plus-forwarding DNS server (8.1c-b): A records, and an upstream to ask for names it does not own. */
export interface DnsServer { records: Map<string, number>; forwarder?: number }

/** One PAT translation: inside-local (ip, echo id) <-> inside-global (ip, echo id). */
export interface NatEntry { insideIp: number; insideId: number; globalIp: number; globalId: number; outsideIp: number }

export interface NatConfig {
  /** Interface whose address inside sources are overloaded onto (PAT), if any. */
  overload?: string;
  /** Access list choosing which inside sources PAT translates; unset means all of them. */
  overloadAcl?: string;
  /** Static one-to-one mappings, inside-local ip -> inside-global ip. */
  statics: { inside: number; global: number }[];
  table: NatEntry[];
}

/** Single-area OSPF as configured under `router ospf` (8.4b-3). */
export interface OspfConfig {
  processId: number;
  /** `router-id`; unset means the highest address on an up interface. */
  routerId?: number;
  /** `network <address> <wildcard> area 0` statements. */
  networks: { address: number; wildcard: number }[];
  passiveDefault: boolean;
  /** Interfaces that are the opposite of the default (passive, or with `passiveDefault` not passive). */
  passiveExceptions: Set<string>;
}

export type DeviceKind = "host" | "switch" | "router";

export interface Device {
  name: string;
  kind: DeviceKind;
  ifaces: Iface[];
  /** Host: default gateway. */
  gateway?: number;
  /** Host: ARP cache, ip -> mac. */
  arp: Map<number, string>;
  /** Router: static routes (connected routes come from the interfaces). */
  statics?: Route[];
  /** Router: OSPF configuration, and the routes `converge` last computed from it. */
  ospf?: OspfConfig;
  ospfRoutes?: Route[];
  /** Switch: VLANs known by number, with their names (undefined = default name). */
  vlans?: Map<number, string | undefined>;
  /** Switch: MAC table keyed `${vlan}/${mac}` -> port name. */
  macTable: Map<string, string>;
  /** Router: named access lists (8.1c). */
  acls?: Map<string, AclEntry[]>;
  /** Router: whether each CLI-made list is standard or extended (an empty list has no lines to tell by). */
  aclKinds?: Map<string, "standard" | "extended">;
  /** Router: NAT configuration and translation table (8.1c). */
  nat?: NatConfig;
  /** Router or host: DHCP server state (8.1c-b). */
  dhcpServer?: DhcpServer;
  /** Router: sessions opened out of an inspected interface, as "src>dst>id". */
  sessions?: Set<string>;
  /** Router or host: DNS server state (8.1c-b). */
  dnsServer?: DnsServer;
  /** Host: configured DNS resolver address. */
  dns?: number;
}

export interface Endpoint { device: string; iface: string }
export interface Cable { a: Endpoint; b: Endpoint }

export interface Network {
  devices: Map<string, Device>;
  cables: Cable[];
  nextMac: number;
}

export function createNetwork(): Network {
  return { devices: new Map(), cables: [], nextMac: 1 };
}

/** Locally administered MACs handed out in order, so runs are reproducible. */
export function allocMac(net: Network): string {
  const n = net.nextMac++;
  const bytes = [0x02, 0x00, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join(":");
}

function newIface(net: Network, name: string, mode: PortMode): Iface {
  return { name, mac: allocMac(net), up: true, mode };
}

function add(net: Network, d: Device): Device {
  if (net.devices.has(d.name)) throw new Error(`duplicate device ${d.name}`);
  net.devices.set(d.name, d);
  return d;
}

/** A host with one interface `eth0`. `ip` is "10.0.0.5/24"; `gateway` is a dotted quad. */
export function addHost(net: Network, name: string, o: { ip?: string; gateway?: string } = {}): Device {
  const nic = newIface(net, "eth0", { kind: "access", vlan: 1 });
  if (o.ip) {
    const [addr, p] = o.ip.split("/");
    nic.ip = parseIp(addr);
    nic.prefix = Number(p);
    if (!Number.isInteger(nic.prefix) || nic.prefix < 0 || nic.prefix > 32) throw new Error(`bad prefix in ${o.ip}`);
  }
  return add(net, {
    name, kind: "host", ifaces: [nic], arp: new Map(), macTable: new Map(),
    gateway: o.gateway ? parseIp(o.gateway) : undefined,
  });
}

/** A switch with `ports` access ports `fa0/1`..`fa0/N`, all in VLAN 1. */
export function addSwitch(net: Network, name: string, ports: number): Device {
  const ifaces = Array.from({ length: ports }, (_, i) => newIface(net, `fa0/${i + 1}`, { kind: "access", vlan: 1 }));
  return add(net, { name, kind: "switch", ifaces, arp: new Map(), macTable: new Map() });
}

/** A router with `ports` routed interfaces `g0/0`..`g0/N-1`, no addresses yet. */
export function addRouter(net: Network, name: string, ports: number): Device {
  const ifaces = Array.from({ length: ports }, (_, i) => newIface(net, `g0/${i}`, { kind: "access", vlan: 1 }));
  return add(net, { name, kind: "router", ifaces, arp: new Map(), macTable: new Map(), statics: [] });
}

/** Address a specific interface: `setIfaceIp(net, "r1:g0/0", "10.0.0.1/24")`. */
export function setIfaceIp(net: Network, target: string, ip: string): void {
  const [addr, p] = ip.split("/");
  const nic = iface(net, ep(target));
  const prefix = Number(p);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error(`bad prefix in ${ip}`);
  nic.ip = parseIp(addr);
  nic.prefix = prefix;
}

/** `ip route <prefix> <nextHop>` on a router (administrative distance 1). */
export function addRoute(net: Network, name: string, prefix: string, nextHop: string): void {
  const d = device(net, name);
  if (d.kind !== "router") throw new Error(`${name} is not a router`);
  d.statics = [...(d.statics ?? []), route(prefix, "static", 0, { nextHop })];
}

export function device(net: Network, name: string): Device {
  const d = net.devices.get(name);
  if (!d) throw new Error(`no device ${name}`);
  return d;
}

export function iface(net: Network, ep: Endpoint): Iface {
  const i = device(net, ep.device).ifaces.find((x) => x.name === ep.iface);
  if (!i) throw new Error(`no interface ${ep.device} ${ep.iface}`);
  return i;
}

/** Parse "sw1:fa0/1" or "h1" (a host's only NIC). */
export function ep(s: string): Endpoint {
  const [d, i] = s.split(":");
  return { device: d, iface: i ?? "eth0" };
}

export function connect(net: Network, a: string, b: string): Cable {
  const ea = ep(a), eb = ep(b);
  iface(net, ea); iface(net, eb);
  for (const c of net.cables) {
    for (const e of [ea, eb]) {
      if ([c.a, c.b].some((x) => x.device === e.device && x.iface === e.iface)) throw new Error(`${e.device} ${e.iface} is already cabled`);
    }
  }
  const cable = { a: ea, b: eb };
  net.cables.push(cable);
  return cable;
}

/** The far end of the cable on `from`, or null when nothing is plugged in. */
export function peer(net: Network, from: Endpoint): Endpoint | null {
  for (const c of net.cables) {
    if (c.a.device === from.device && c.a.iface === from.iface) return c.b;
    if (c.b.device === from.device && c.b.iface === from.iface) return c.a;
  }
  return null;
}

export function setAccess(net: Network, target: string, vlan: number): void {
  if (vlan < 1 || vlan > 4094) throw new Error(`bad VLAN ${vlan}`);
  iface(net, ep(target)).mode = { kind: "access", vlan };
}

export function setTrunk(net: Network, target: string, o: { native?: number; allowed?: readonly number[] | "all" } = {}): void {
  iface(net, ep(target)).mode = { kind: "trunk", native: o.native ?? 1, allowed: o.allowed ?? "all" };
}

export function setIp(net: Network, name: string, ip: string): void {
  const [addr, p] = ip.split("/");
  const nic = device(net, name).ifaces[0];
  nic.ip = parseIp(addr);
  nic.prefix = Number(p);
}

export const describeIface = (i: Iface): string => (i.ip === undefined ? i.name : `${i.name} ${formatIp(i.ip)}/${i.prefix}`);

/** True when both addresses fall in the same subnet under `prefix`. */
export function sameSubnet(a: number, b: number, prefix: number): boolean {
  const m = maskOf(prefix);
  return ((a & m) >>> 0) === ((b & m) >>> 0);
}

export function portCarries(mode: PortMode, vlan: number): boolean {
  if (mode.kind === "access") return mode.vlan === vlan;
  return mode.allowed === "all" || mode.allowed.includes(vlan);
}
