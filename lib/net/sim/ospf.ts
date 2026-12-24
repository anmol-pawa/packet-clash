// Single-area OSPF on the simulator (8.4b-3): neighbours, DR/BDR roles and SPF routes. Pure and
// deterministic. There are no hello packets or timers: `converge` computes the settled state directly,
// so call it after anything that changes addresses, links or OSPF configuration.
import { formatIp, maskOf } from "../ipv4";
import { route, type Route } from "../iproute";
import { electDr, ospfCost } from "../ospf";
import { egress, ingressVlan, type Frame } from "./l2";
import { device, iface, peer, sameSubnet, type Device, type Endpoint, type Iface, type Network } from "./model";

/** Every simulated router interface is GigabitEthernet. */
const BANDWIDTH_MBPS = 1000;
/** `maximum-paths` default: equal-cost next hops installed per prefix. */
export const MAX_PATHS = 4;
const DEFAULT_PRIORITY = 1;

type Addressed = Iface & { ip: number; prefix: number };

export const interfaceCost = (n: Iface): number => n.ospfCost ?? ospfCost(BANDWIDTH_MBPS);

const linkUp = (net: Network, d: Device, n: Iface): boolean => {
  const far = peer(net, { device: d.name, iface: n.name });
  return n.up && far !== null && iface(net, far).up;
};

/** The router ID in use, or null when the router has no address to take one from. */
export function routerId(d: Device): number | null {
  if (d.ospf?.routerId !== undefined) return d.ospf.routerId;
  const ips = d.ifaces.flatMap((n) => (n.up && n.ip !== undefined ? [n.ip] : []));
  return ips.length ? Math.max(...ips) : null;
}

export function isPassive(d: Device, name: string): boolean {
  return d.ospf !== undefined && d.ospf.passiveDefault !== d.ospf.passiveExceptions.has(name);
}

/** Interfaces OSPF runs on: matched by a `network` statement and up. */
function enabled(net: Network, d: Device): Addressed[] {
  const cfg = d.ospf;
  if (!cfg || routerId(d) === null) return [];
  return d.ifaces.filter((n): n is Addressed =>
    n.ip !== undefined && n.prefix !== undefined && linkUp(net, d, n) &&
    cfg.networks.some((s) => ((n.ip! & ~s.wildcard) >>> 0) === ((s.address & ~s.wildcard) >>> 0)));
}

/** Router interfaces an untagged multicast from `from` reaches, following switch VLANs and trunks. */
function reach(net: Network, from: Endpoint): Endpoint[] {
  const found: Endpoint[] = [];
  const seen = new Set<string>();
  const queue: { to: Endpoint; frame: Frame }[] = [];
  const frame: Frame = { src: "", dst: "", payload: { kind: "arp-request", senderIp: 0, targetIp: 0 } };
  const send = (out: Endpoint, f: Frame) => {
    const far = peer(net, out);
    if (far && iface(net, out).up && iface(net, far).up) queue.push({ to: far, frame: f });
  };
  send(from, frame);
  for (let hop = queue.shift(); hop; hop = queue.shift()) {
    const d = device(net, hop.to.device);
    if (d.kind !== "switch") {
      if (d.kind === "router" && hop.frame.tag === undefined) found.push(hop.to);
      continue;
    }
    const inName = hop.to.iface;
    const vlan = ingressVlan(iface(net, hop.to).mode, hop.frame);
    if (vlan === null || seen.has(`${d.name}/${vlan}`)) continue;
    seen.add(`${d.name}/${vlan}`);
    for (const o of d.ifaces) {
      if (o.name === inName) continue;
      const tagged = egress(o.mode, vlan, hop.frame);
      if (tagged) send({ device: d.name, iface: o.name }, tagged);
    }
  }
  return found;
}

export interface OspfNeighbor {
  /** Local interface name. */
  local: string;
  device: string;
  routerId: number;
  address: number;
  priority: number;
  /** The neighbour's role on the segment. */
  role: "DR" | "BDR" | "DROTHER";
  state: "FULL" | "2WAY" | "EXSTART" | "EXCHANGE";
}

interface Segment { nic: Addressed; neighbors: OspfNeighbor[]; /** This router is synchronised with the DR. */ attached: boolean }

/** Who `d` hears on `nic`, and the adjacency state with each. */
function segment(net: Network, d: Device, nic: Addressed): Segment {
  const none = { nic, neighbors: [], attached: false };
  if (isPassive(d, nic.name)) return none;
  const me = { device: d.name, iface: nic.name };
  const mine = routerId(d)!;
  const peers = reach(net, me).flatMap((e) => {
    const other = device(net, e.device);
    if (other === d || routerId(other) === null) return [];
    const n = enabled(net, other).find((x) => x.name === e.iface);
    // Hellos must go both ways, and agree on subnet and mask; duplicate router IDs never pair up.
    if (!n || isPassive(other, n.name) || n.prefix !== nic.prefix || !sameSubnet(n.ip, nic.ip, nic.prefix) || routerId(other) === mine) return [];
    if (!reach(net, e).some((back) => back.device === me.device && back.iface === me.iface)) return [];
    return [{ other, n, id: routerId(other)! }];
  });
  if (!peers.length) return none;
  // Equal priorities, so the highest router ID wins (a fresh election: everyone started together).
  const candidates = [{ name: d.name, id: mine, mtu: nic.mtu ?? 1500 }, ...peers.map((p) => ({ name: p.other.name, id: p.id, mtu: p.n.mtu ?? 1500 }))];
  const { dr, bdr } = electDr(candidates.map((c) => ({ name: c.name, routerId: formatIp(c.id), priority: DEFAULT_PRIORITY })));
  const roleOf = (name: string): OspfNeighbor["role"] => (name === dr?.name ? "DR" : name === bdr?.name ? "BDR" : "DROTHER");
  const myRole = roleOf(d.name);
  const neighbors = peers.map((p): OspfNeighbor => {
    const role = roleOf(p.other.name);
    // Only pairs involving the DR or BDR exchange databases; an MTU mismatch stalls that exchange.
    const exchanges = myRole !== "DROTHER" || role !== "DROTHER";
    const [mtu, theirs] = [nic.mtu ?? 1500, p.n.mtu ?? 1500];
    // Only the smaller-MTU end rejects the database descriptions (RFC 2328 10.6). The larger end gets
    // as far as Exchange if it is the slave (lower router ID), else it also waits in ExStart.
    const stalled = mtu > theirs && mine < p.id ? "EXCHANGE" : "EXSTART";
    const state = !exchanges ? "2WAY" : mtu !== theirs ? stalled : "FULL";
    return { local: nic.name, device: p.other.name, routerId: p.id, address: p.n.ip, priority: DEFAULT_PRIORITY, role, state };
  });
  const drMtu = candidates.find((c) => c.name === dr!.name)!.mtu;
  return { nic, neighbors, attached: (nic.mtu ?? 1500) === drMtu };
}

const segments = (net: Network, d: Device): Segment[] => enabled(net, d).map((n) => segment(net, d, n));

export function ospfNeighbors(net: Network, name: string): OspfNeighbor[] {
  return segments(net, device(net, name)).flatMap((s) => s.neighbors);
}

interface Edge { to: string; cost: number; via: number }

/** Dijkstra from `source` over the adjacencies, keeping every equal-cost first hop. */
function spf(graph: ReadonlyMap<string, readonly Edge[]>, source: string): Map<string, { cost: number; hops: Set<number> }> {
  const best = new Map([[source, { cost: 0, hops: new Set<number>() }]]);
  const done = new Set<string>();
  for (;;) {
    let at: string | undefined;
    for (const [name, b] of best) if (!done.has(name) && (at === undefined || b.cost < best.get(at)!.cost)) at = name;
    if (at === undefined) return best;
    done.add(at);
    const here = best.get(at)!;
    for (const e of graph.get(at) ?? []) {
      const cost = here.cost + e.cost;
      const hops = at === source ? new Set([e.via]) : here.hops;
      const old = best.get(e.to);
      if (!old || cost < old.cost) best.set(e.to, { cost, hops: new Set(hops) });
      else if (cost === old.cost) for (const h of hops) old.hops.add(h);
    }
  }
}

/** Recompute every router's OSPF routes from the current configuration and links. */
export function converge(net: Network): void {
  const routers = [...net.devices.values()].filter((d) => d.kind === "router");
  for (const d of routers) d.ospfRoutes = undefined;
  const speakers = routers.filter((d) => d.ospf);
  if (!speakers.length) return;
  const all = new Map(speakers.map((d) => [d.name, segments(net, d)]));
  // A link is usable when both ends are synchronised through the segment's DR.
  const graph = new Map(speakers.map((d) => [d.name, all.get(d.name)!.flatMap((s) =>
    s.neighbors.flatMap((n): Edge[] => {
      const far = all.get(n.device)!.find((x) => x.neighbors.some((y) => y.device === d.name && y.address === s.nic.ip));
      return s.attached && far?.attached ? [{ to: n.device, cost: interfaceCost(s.nic), via: n.address }] : [];
    }))]));
  const networkOf = (n: Addressed) => `${formatIp((n.ip & maskOf(n.prefix)) >>> 0)}/${n.prefix}`;
  for (const d of speakers) {
    const connected = new Set(d.ifaces.flatMap((n) => (n.up && n.ip !== undefined && n.prefix !== undefined ? [networkOf(n as Addressed)] : [])));
    const found = new Map<string, { cost: number; hops: Set<number> }>();
    for (const [name, path] of spf(graph, d.name)) {
      if (name === d.name) continue;
      // Passive interfaces are advertised too: they only stay silent.
      for (const s of all.get(name)!) {
        const prefix = networkOf(s.nic);
        if (connected.has(prefix)) continue;
        const cost = path.cost + interfaceCost(s.nic);
        const old = found.get(prefix);
        if (!old || cost < old.cost) found.set(prefix, { cost, hops: new Set(path.hops) });
        else if (cost === old.cost) for (const h of path.hops) old.hops.add(h);
      }
    }
    d.ospfRoutes = [...found].flatMap(([prefix, f]): Route[] =>
      [...f.hops].sort((a, b) => a - b).slice(0, MAX_PATHS).map((hop) => route(prefix, "ospf", f.cost, { nextHop: formatIp(hop) })));
  }
}
