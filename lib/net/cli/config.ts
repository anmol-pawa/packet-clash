// Configuration commands (8.4b-1): interfaces and addresses, static routes, VLANs and trunks. Pure apart
// from the session copy of the network that `execute` hands the handlers.
import { route } from "../iproute";
import { formatIp, maskOf, parseIp, usableHosts } from "../ipv4";
import type { Device, Iface, Network, Switchport } from "../sim/model";
import { ipArg, numArg, parseVlanList, vlanListArg, wordArg } from "./args";
import type { ArgSpec } from "./parser";
import { longName, switchportOf } from "./show";
import type { Ctx, Node } from "./types";

/** An interface name, typed in one word or two: `g0/0`, `gi 0/0`, `FastEthernet0/1`. */
export function ifaceArg(dev: Device): ArgSpec {
  return {
    label: "IFACE",
    help: `Interface, for example ${longName(dev.ifaces[0].name)}`,
    read: (tokens) => {
      for (const used of [1, 2]) {
        if (tokens.length < used) break;
        const m = /^([a-z]+)(\d+\/\d+)$/i.exec(tokens.slice(0, used).join(""));
        if (!m) continue;
        const [, type, num] = m;
        const hit = dev.ifaces.find((n) => {
          const full = longName(n.name).toLowerCase();
          return full.startsWith(type.toLowerCase()) && full.replace(/^[a-z]+/, "") === num;
        });
        if (hit) return { value: hit.name, used };
      }
      return null;
    },
  };
}

/** Learned state (ARP, MAC tables, firewall sessions) ages out whenever the configuration changes. */
export function flushLearned(net: Network): void {
  for (const d of net.devices.values()) {
    d.arp.clear();
    d.macTable.clear();
    d.sessions?.clear();
  }
}

const current = (c: Ctx): Iface => c.dev.ifaces.find((n) => n.name === c.next.iface)!;

/** A handler that changes configuration: run `edit`, which returns any message, then forget learned state. */
const change = (edit: (c: Ctx, args: readonly string[]) => string[] | void) => (c: Ctx, args: readonly string[]): string[] => {
  const out = edit(c, args) ?? [];
  flushLearned(c.next.net);
  return out;
};

/** A dotted mask as a prefix length, or null when its one bits are not contiguous. */
function prefixOfMask(mask: string): number | null {
  const m = parseIp(mask);
  for (let p = 0; p <= 32; p++) if (maskOf(p) === m) return p;
  return null;
}

function setAddress(c: Ctx, [address, mask]: readonly string[]): string[] | void {
  const ip = parseIp(address);
  const prefix = prefixOfMask(mask);
  if (prefix === null || prefix === 0) return [`% Invalid mask ${mask}`];
  const first = ip >>> 24;
  if (first === 0 || first === 127 || first >= 224) return [`Not a valid host address - ${address}`];
  const network = (ip & maskOf(prefix)) >>> 0;
  const broadcast = (network + 2 ** (32 - prefix) - 1) >>> 0;
  if (usableHosts(prefix) > 2 && (ip === network || ip === broadcast)) return [`Bad mask /${prefix} for address ${address}`];
  // A router will not put the same subnet (or an overlapping one) on two interfaces.
  const clash = c.dev.ifaces.find((n) => {
    if (n.name === c.next.iface || n.ip === undefined || n.prefix === undefined) return false;
    const m = maskOf(Math.min(prefix, n.prefix));
    return ((n.ip & m) >>> 0) === ((ip & m) >>> 0);
  });
  if (clash) return [`% ${formatIp(network)} overlaps with ${longName(clash.name)}`];
  const nic = current(c);
  nic.ip = ip;
  nic.prefix = prefix;
}

/** `ip route NET MASK NEXTHOP [DISTANCE]` */
function addStatic(c: Ctx, [net, mask, hop, distance]: readonly string[]): string[] | void {
  const prefix = prefixOfMask(mask);
  if (prefix === null || ((parseIp(net) & ~maskOf(prefix)) >>> 0) !== 0) return ["%Inconsistent address and mask"];
  if (c.dev.ifaces.some((n) => n.ip === parseIp(hop))) return ["%Invalid next hop address (it's this router)"];
  const next = route(`${net}/${prefix}`, "static", 0, { nextHop: formatIp(parseIp(hop)), ad: distance === undefined ? undefined : Number(distance) });
  const rest = (c.dev.statics ?? []).filter((r) => !(r.prefix.network === next.prefix.network && r.prefix.prefix === prefix && r.nextHop === next.nextHop));
  c.dev.statics = [...rest, next];
}

/** `no ip route NET MASK [NEXTHOP [DISTANCE]]` */
function removeStatic(c: Ctx, [net, mask, hop]: readonly string[]): string[] | void {
  const prefix = prefixOfMask(mask);
  const before = c.dev.statics ?? [];
  const after = before.filter((r) => !(r.prefix.network === parseIp(net) && r.prefix.prefix === prefix && (hop === undefined || r.nextHop === formatIp(parseIp(hop)))));
  if (after.length === before.length) return ["%No matching route to delete"];
  c.dev.statics = after;
}

/** `ip route ...` below the `route` keyword; `run` receives network, mask, next hop and distance. */
function routeArgs(run: NonNullable<Node["run"]>, hopOptional: boolean): Node[] {
  return [ipArg("Destination prefix", { children: [ipArg("Destination prefix mask", {
    run: hopOptional ? run : undefined,
    children: [ipArg("Forwarding router's address", { run, children: [numArg(1, 255, "Distance metric for this route", { run })] })],
  })] })];
}

/** Remember a VLAN that exists, so it stays in the table when its last port leaves. */
function declareVlan(d: Device, id: number): boolean {
  d.vlans ??= new Map();
  if (d.vlans.has(id) || id === 1) return false;
  d.vlans.set(id, undefined);
  return true;
}

/** Apply new switch port settings and/or a new mode to the current interface. */
function setPort(c: Ctx, patch: Partial<Switchport>, kind?: "access" | "trunk"): void {
  const nic = current(c);
  if (nic.mode.kind === "access") declareVlan(c.dev, nic.mode.vlan);
  const p = { ...switchportOf(nic), ...patch };
  nic.switchport = p;
  nic.mode = (kind ?? nic.mode.kind) === "access" ? { kind: "access", vlan: p.access } : { kind: "trunk", native: p.native, allowed: p.allowed };
}

const RESERVED = (id: number): boolean => id >= 1002 && id <= 1005;

function accessVlan(c: Ctx, [id]: readonly string[]): string[] {
  const vlan = Number(id);
  if (RESERVED(vlan)) return [`% VLAN ${vlan} is reserved and cannot carry access ports`];
  const created = declareVlan(c.dev, vlan);
  setPort(c, { access: vlan });
  return created ? [`% Access VLAN does not exist. Creating vlan ${vlan}`] : [];
}

const ALL_VLANS = (): number[] => Array.from({ length: 4094 }, (_, i) => i + 1);

/** `switchport trunk allowed vlan [add|remove] LIST | all | none` */
function allowed(op: "set" | "add" | "remove") {
  return (c: Ctx, [list]: readonly string[]): void => {
    const vlans = parseVlanList(list)!;
    const have = switchportOf(current(c)).allowed;
    const old = have === "all" ? ALL_VLANS() : have;
    const next = op === "set" ? vlans : op === "add" ? [...new Set([...old, ...vlans])].sort((a, b) => a - b) : old.filter((v) => !vlans.includes(v));
    setPort(c, { allowed: next.length === 4094 ? "all" : next });
  };
}

function switchportNode(): Node {
  const native = (run: NonNullable<Node["run"]>): Node => numArg(1, 4094, "VLAN ID of the native VLAN", { run });
  return { word: "switchport", help: "Set switching characteristics", children: [
    { word: "access", help: "Access mode settings", children: [{ word: "vlan", help: "Set the access VLAN", children: [numArg(1, 4094, "VLAN ID", { run: change(accessVlan) })] }] },
    { word: "mode", help: "Set the port mode", children: [
      { word: "access", help: "Untagged port in one VLAN", run: change((c) => setPort(c, {}, "access")) },
      { word: "trunk", help: "802.1Q trunk", run: change((c) => setPort(c, {}, "trunk")) },
    ] },
    { word: "trunk", help: "Trunk settings", children: [
      { word: "allowed", help: "VLANs the trunk carries", children: [{ word: "vlan", help: "Allowed VLANs", children: [
        { word: "add", help: "Add VLANs to the list", children: [vlanListArg("VLAN list", { run: change(allowed("add")) })] },
        { word: "all", help: "All VLANs", run: change((c) => setPort(c, { allowed: "all" })) },
        { word: "none", help: "No VLANs", run: change((c) => setPort(c, { allowed: [] })) },
        { word: "remove", help: "Remove VLANs from the list", children: [vlanListArg("VLAN list", { run: change(allowed("remove")) })] },
        vlanListArg("VLAN list that replaces the current one", { run: change(allowed("set")) }),
      ] }] },
      { word: "native", help: "Untagged VLAN on the trunk", children: [{ word: "vlan", help: "Set the native VLAN", children: [native(change((c, [id]) => setPort(c, { native: Number(id) })))] }] },
    ] },
  ] };
}

function noSwitchportNode(): Node {
  return { word: "switchport", help: "Reset switching characteristics", children: [
    { word: "access", help: "Access mode settings", children: [{ word: "vlan", help: "Back to VLAN 1", run: change((c) => setPort(c, { access: 1 })) }] },
    { word: "trunk", help: "Trunk settings", children: [
      { word: "allowed", help: "VLANs the trunk carries", children: [{ word: "vlan", help: "Allow all VLANs", run: change((c) => setPort(c, { allowed: "all" })) }] },
      { word: "native", help: "Untagged VLAN", children: [{ word: "vlan", help: "Back to VLAN 1", run: change((c) => setPort(c, { native: 1 })) }] },
    ] },
  ] };
}

/** Commands available in interface configuration mode. */
export function ifaceConfigTree(dev: Device): Node[] {
  const shut = (up: boolean) => change((c) => { current(c).up = up; });
  const no: Node[] = [{ word: "shutdown", help: "Bring the interface up", run: shut(true) }];
  const out: Node[] = [{ word: "shutdown", help: "Shut the interface down", run: shut(false) }];
  if (dev.kind === "router") {
    out.push({ word: "ip", help: "Interface IP settings", children: [
      { word: "address", help: "Set the IP address", children: [ipArg("IP address", { children: [ipArg("IP subnet mask", { run: change(setAddress) })] })] },
      { word: "helper-address", help: "Relay DHCP broadcasts to a server", children: [ipArg("Server address", { run: change((c, [a]) => { current(c).helper = parseIp(a); }) })] },
    ] });
    const clearIp = change((c) => { const n = current(c); n.ip = undefined; n.prefix = undefined; });
    no.push({ word: "ip", help: "Interface IP settings", children: [
      { word: "address", help: "Remove the IP address", run: clearIp },
      { word: "helper-address", help: "Stop relaying DHCP", run: change((c) => { current(c).helper = undefined; }) },
    ] });
  } else {
    out.push(switchportNode());
    no.push(noSwitchportNode());
  }
  out.push({ word: "no", help: "Negate a command", children: no });
  return out;
}

/** Commands of global configuration mode, apart from the ones every config mode has. */
export function globalConfig(dev: Device): Node[] {
  if (dev.kind === "router") {
    return [
      { word: "ip", help: "Global IP settings", children: [{ word: "route", help: "Add a static route", children: routeArgs(change(addStatic), false) }] },
      { word: "no", help: "Negate a command", children: [{ word: "ip", help: "Global IP settings", children: [{ word: "route", help: "Remove a static route", children: routeArgs(change(removeStatic), true) }] }] },
    ];
  }
  return [{ word: "vlan", help: "Create or edit a VLAN", children: [numArg(1, 4094, "VLAN ID", { run: (c, [id]) => {
    const vlan = Number(id);
    if (RESERVED(vlan)) return [`% VLAN ${vlan} is reserved`];
    declareVlan(c.dev, vlan);
    c.next = { net: c.next.net, device: c.next.device, mode: "config-vlan", vlan };
    return [];
  } })] }];
}

export function vlanConfigTree(): Node[] {
  return [{ word: "name", help: "Name the VLAN", children: [wordArg("VLAN name", { run: (c, [name]) => {
    if (c.next.vlan === 1) return ["%Default VLAN 1 may not have its name changed."];
    c.dev.vlans!.set(c.next.vlan!, name);
    return [];
  } })] }];
}
