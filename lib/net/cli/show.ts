// The core `show` commands (8.4a), generated from live simulator state. Pure.
import { formatAclLine, formatAddr, type AclEntry } from "../acl";
import { formatIp, maskOf, parseIp } from "../ipv4";
import { routesOf } from "../sim/l3";
import { natTranslations } from "../sim/services";
import { ospfNeighbors } from "../sim/ospf";
import { peer, iface, sameSubnet, type Device, type Iface, type Network, type Switchport } from "../sim/model";

/** `fa0/1` -> `FastEthernet0/1`, `g0/0` -> `GigabitEthernet0/0`. */
export const longName = (name: string): string => name.replace(/^fa/, "FastEthernet").replace(/^g(?=\d)/, "GigabitEthernet");
/** `fa0/1` -> `Fa0/1`. */
const shortName = (name: string): string => name.replace(/^fa/, "Fa").replace(/^g(?=\d)/, "Gi");

export interface LinkState { status: "up" | "down" | "administratively down"; protocol: "up" | "down" }

/** Line and protocol state: shut ports are administratively down; no cable, or a shut far end, is down/down. */
export function linkState(net: Network, d: Device, n: Iface): LinkState {
  if (!n.up) return { status: "administratively down", protocol: "down" };
  const far = peer(net, { device: d.name, iface: n.name });
  return far && iface(net, far).up ? { status: "up", protocol: "up" } : { status: "down", protocol: "down" };
}

export function showIpInterfaceBrief(net: Network, d: Device): string[] {
  const row = (a: string, b: string, c: string, e: string, f: string, g: string) => `${a.padEnd(23)}${b.padEnd(16)}${c.padEnd(4)}${e.padEnd(7)}${f.padEnd(22)}${g}`;
  return [
    row("Interface", "IP-Address", "OK?", "Method", "Status", "Protocol"),
    ...d.ifaces.map((n) => {
      const s = linkState(net, d, n);
      return row(longName(n.name), n.ip === undefined ? "unassigned" : formatIp(n.ip), "YES", n.ip === undefined ? "unset" : "manual", s.status, s.protocol);
    }),
  ];
}

export function showIpRoute(net: Network, d: Device): string[] {
  const up = (n: Iface) => linkState(net, d, n).protocol === "up";
  const all = routesOf(d, up);
  const connected = all.filter((r) => r.source === "connected");
  const key = (r: { prefix: { network: number; prefix: number } }) => `${r.prefix.network}/${r.prefix.prefix}`;
  const taken = new Set(connected.map(key));
  const rows: { network: number; prefix: number; lines: string[] }[] = [];
  const cidr = (network: number, prefix: number) => `${formatIp(network)}/${prefix}`;
  for (const n of d.ifaces) {
    if (n.ip === undefined || n.prefix === undefined || !up(n)) continue;
    const network = (n.ip & maskOf(n.prefix)) >>> 0;
    rows.push({ network, prefix: n.prefix, lines: [`C        ${cidr(network, n.prefix)} is directly connected, ${longName(n.name)}`] });
    rows.push({ network: n.ip, prefix: 32, lines: [`L        ${cidr(n.ip, 32)} is directly connected, ${longName(n.name)}`] });
  }
  // A connected route (distance 0) beats anything else for the same prefix.
  const learned = new Map<string, typeof all>();
  for (const r of all) {
    if (r.source === "connected" || taken.has(key(r))) continue;
    // Only the lowest distance, then lowest metric, is installed; a floating static waits in the wings.
    const group = learned.get(key(r));
    const better = group ? r.ad - group[0].ad || r.metric - group[0].metric : -1;
    if (better < 0) learned.set(key(r), [r]);
    else if (better === 0) group!.push(r);
  }
  let lastResort: string | undefined;
  for (const [, group] of learned) {
    const { network, prefix } = group[0].prefix;
    const code = group[0].source === "ospf" ? "O " : prefix === 0 ? "S*" : "S ";
    const head = `${code}       ${cidr(network, prefix)} `;
    if (prefix === 0) lastResort = group[0].nextHop;
    const out = (hop: string) => (group[0].source === "ospf" ? `, ${longName(d.ifaces.find((n) => n.ip !== undefined && n.prefix !== undefined && up(n) && sameSubnet(n.ip, parseIp(hop), n.prefix))!.name)}` : "");
    rows.push({ network, prefix, lines: group.map((r, i) => `${i ? " ".repeat(head.length) : head}[${r.ad}/${r.metric}] via ${r.nextHop}${out(r.nextHop!)}`) });
  }
  rows.sort((a, b) => a.network - b.network || a.prefix - b.prefix);
  return [
    "Codes: L - local, C - connected, S - static, O - OSPF, * - candidate default",
    "",
    lastResort ? `Gateway of last resort is ${lastResort} to network 0.0.0.0` : "Gateway of last resort is not set",
    "",
    ...rows.flatMap((r) => r.lines),
  ];
}

/** The dead timer column of IOS is left out: the simulator has no clock. */
export function showIpOspfNeighbor(net: Network, d: Device): string[] {
  const rows = ospfNeighbors(net, d.name);
  if (!rows.length) return [];
  const row = (a: string, b: string, c: string, e: string, f: string) => `${a.padEnd(16)}${b.padEnd(6)}${c.padEnd(16)}${e.padEnd(16)}${f}`;
  return [
    row("Neighbor ID", "Pri", "State", "Address", "Interface"),
    ...rows.map((n) => row(formatIp(n.routerId), String(n.priority), `${n.state}/${n.role}`, formatIp(n.address), longName(n.local))),
  ];
}

function ospfConfig(d: Device): string[] {
  const o = d.ospf;
  if (!o) return [];
  const passive = [...o.passiveExceptions].map((n) => ` ${o.passiveDefault ? "no " : ""}passive-interface ${longName(n)}`);
  return [
    `router ospf ${o.processId}`,
    ...(o.routerId === undefined ? [] : [` router-id ${formatIp(o.routerId)}`]),
    ...(o.passiveDefault ? [" passive-interface default"] : []),
    ...passive,
    ...o.networks.map((n) => ` network ${formatIp(n.address)} ${formatIp(n.wildcard)} area 0`),
    "!",
  ];
}

export function showVlanBrief(d: Device): string[] {
  const ports = new Map<number, string[]>([[1, []]]);
  // Trunk ports belong to no single VLAN, so IOS leaves them out of this table.
  for (const id of d.vlans?.keys() ?? []) ports.set(id, ports.get(id) ?? []);
  for (const n of d.ifaces) if (n.mode.kind === "access") ports.set(n.mode.vlan, [...(ports.get(n.mode.vlan) ?? []), shortName(n.name)]);
  const row = (id: string, name: string, status: string, list: string) => `${id.padEnd(5)}${name.padEnd(33)}${status.padEnd(10)}${list}`.trimEnd();
  const out = [row("VLAN", "Name", "Status", "Ports"), `---- ${"-".repeat(32)} --------- ${"-".repeat(31)}`];
  for (const [id, list] of [...ports].sort(([a], [b]) => a - b)) {
    const name = id === 1 ? "default" : d.vlans?.get(id) ?? `VLAN${String(id).padStart(4, "0")}`;
    const chunks = list.length ? Array.from({ length: Math.ceil(list.length / 4) }, (_, i) => list.slice(i * 4, i * 4 + 4).join(", ")) : [""];
    chunks.forEach((c, i) => out.push(i ? " ".repeat(48) + c : row(String(id), name, "active", c)));
  }
  for (const [id, name] of [[1002, "fddi-default"], [1003, "token-ring-default"], [1004, "fddinet-default"], [1005, "trnet-default"]] as const) out.push(row(String(id), name, "act/unsup", ""));
  return out;
}

/** A switch port's settings, derived from its mode until the CLI has stored its own. */
export function switchportOf(n: Iface): Switchport {
  if (n.switchport) return n.switchport;
  return n.mode.kind === "access" ? { access: n.mode.vlan, native: 1, allowed: "all" } : { access: 1, native: n.mode.native, allowed: n.mode.allowed };
}

/** `[10, 11, 12, 20]` -> `10-12,20`; an empty list is `none`. */
export function formatVlanList(vlans: readonly number[]): string {
  const sorted = [...new Set(vlans)].sort((a, b) => a - b);
  const runs: [number, number][] = [];
  for (const v of sorted) {
    const last = runs.at(-1);
    if (last && v === last[1] + 1) last[1] = v;
    else runs.push([v, v]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a}${b === a + 1 ? "," : "-"}${b}`)).join(",") || "none";
}

const dotted = (prefix: number): string => formatIp(maskOf(prefix));

export const isNumberedAcl = (name: string): boolean => /^\d+$/.test(name);

export function aclKind(d: Device, name: string): "standard" | "extended" {
  return d.aclKinds?.get(name) ?? (d.acls?.get(name)?.every((e) => e.standard) ? "standard" : "extended");
}

/** An extended list cannot hold a source-only line, so spell it out as `ip <source> any`. */
const aclText = (kind: "standard" | "extended", e: AclEntry): string =>
  kind === "extended" && e.standard ? `${e.action} ip ${formatAddr(e.src)} any` : formatAclLine(e);

function aclConfig(d: Device, name: string, entries: readonly AclEntry[]): string[] {
  const kind = aclKind(d, name);
  if (isNumberedAcl(name)) return [...entries.map((e) => `access-list ${name} ${aclText(kind, e)}`), "!"];
  return [`ip access-list ${kind} ${name}`, ...entries.map((e) => ` ${aclText(kind, e)}`), "!"];
}

export function showAccessLists(d: Device): string[] {
  return [...(d.acls ?? [])].flatMap(([name, entries]) => {
    const kind = aclKind(d, name);
    const line = (e: AclEntry, i: number) => {
      let text = aclText(kind, e);
      // IOS writes a standard list's entries as `permit <address>, wildcard bits <wildcard>`.
      if (kind === "standard") {
        const { addr, wildcard } = e.src;
        text = `${e.action} ${wildcard === 0xffffffff ? "any" : wildcard === 0 ? formatIp(addr) : `${formatIp(addr)}, wildcard bits ${formatIp(wildcard)}`}`;
      }
      return `    ${e.seq ?? (i + 1) * 10} ${text}`;
    };
    return [`${kind === "standard" ? "Standard" : "Extended"} IP access list ${name}`, ...entries.map(line)];
  });
}

export function showIpNatTranslations(d: Device): string[] {
  const rows = natTranslations(d).map((l) => l.split(" "));
  if (!rows.length) return [];
  const format = (cells: string[]) => `${cells[0].padEnd(5)}${[1, 2, 3, 4].map((i) => (cells[i] ?? "---").padEnd(22)).join("")}`.trimEnd();
  return [["Pro", "Inside global", "Inside local", "Outside local", "Outside global"], ...rows].map(format);
}

function ifaceConfig(d: Device, n: Iface): string[] {
  const out = [`interface ${longName(n.name)}`];
  if (d.kind === "switch") {
    const p = switchportOf(n);
    if (p.access !== 1) out.push(` switchport access vlan ${p.access}`);
    if (p.native !== 1) out.push(` switchport trunk native vlan ${p.native}`);
    if (p.allowed !== "all") out.push(` switchport trunk allowed vlan ${formatVlanList(p.allowed)}`);
    out.push(` switchport mode ${n.mode.kind}`);
  } else {
    out.push(n.ip === undefined || n.prefix === undefined ? " no ip address" : ` ip address ${formatIp(n.ip)} ${dotted(n.prefix)}`);
    if (n.mtu !== undefined && n.mtu !== 1500) out.push(` ip mtu ${n.mtu}`);
    if (n.helper !== undefined) out.push(` ip helper-address ${formatIp(n.helper)}`);
    if (n.aclIn) out.push(` ip access-group ${n.aclIn} in`);
    if (n.aclOut) out.push(` ip access-group ${n.aclOut} out`);
    if (n.nat) out.push(` ip nat ${n.nat}`);
    if (n.ospfCost !== undefined) out.push(` ip ospf cost ${n.ospfCost}`);
    if (n.inspect) out.push(" ! stateful inspection: only replies to sessions opened out of here get in");
  }
  if (!n.up) out.push(" shutdown");
  return [...out, "!"];
}

function dhcpConfig(d: Device): string[] {
  const out: string[] = [];
  const pools = d.dhcpServer?.pools ?? [];
  for (const p of pools) for (const x of p.exclude) out.push(`ip dhcp excluded-address ${formatIp(x.from)}${x.to === x.from ? "" : ` ${formatIp(x.to)}`}`);
  if (out.length) out.push("!");
  for (const p of pools) {
    out.push(`ip dhcp pool ${p.name}`, ` network ${formatIp(p.network)} ${dotted(p.prefix)}`);
    if (p.gateway !== undefined) out.push(` default-router ${formatIp(p.gateway)}`);
    if (p.dns !== undefined) out.push(` dns-server ${formatIp(p.dns)}`);
    const s = p.leaseSeconds;
    if (s !== 86400) out.push(` lease ${Math.floor(s / 86400)} ${Math.floor((s % 86400) / 3600)} ${Math.floor((s % 3600) / 60)}`);
    out.push("!");
  }
  return out;
}

export function showRunningConfig(d: Device): string[] {
  const servers = new Set([d.dns, d.dnsServer?.forwarder].filter((x): x is number => x !== undefined));
  const dns = [
    ...(d.dnsServer?.records.size ? ["ip dns server", ...[...d.dnsServer.records].map(([host, ip]) => `ip host ${host} ${formatIp(ip)}`)] : []),
    ...[...servers].map((ip) => `ip name-server ${formatIp(ip)}`),
  ];
  const nat: string[] = [];
  const natList = d.nat?.overloadAcl ?? "NAT-INSIDE";
  if (d.nat?.overload !== undefined) nat.push(`ip nat inside source list ${natList} interface ${longName(d.nat.overload)} overload`);
  for (const s of d.nat?.statics ?? []) nat.push(`ip nat inside source static ${formatIp(s.inside)} ${formatIp(s.global)}`);
  const routes = (d.statics ?? []).map((r) => `ip route ${formatIp(r.prefix.network)} ${dotted(r.prefix.prefix)} ${r.nextHop}${r.ad === 1 ? "" : ` ${r.ad}`}`);
  const vlans = [...(d.vlans ?? [])].filter(([id]) => id !== 1).sort(([a], [b]) => a - b).flatMap(([id, name]) => [`vlan ${id}`, ...(name ? [` name ${name}`] : []), "!"]);
  const acls = [...(d.acls ?? [])].flatMap(([name, entries]) => aclConfig(d, name, entries));
  // A drawn topology's PAT has no list of its own: show the permit-any it behaves like.
  if (d.nat?.overload !== undefined && d.nat.overloadAcl === undefined) acls.push("ip access-list standard NAT-INSIDE", " permit any", "!");
  const block = (lines: string[]) => (lines.length ? [...lines, "!"] : []);
  const body = [
    "!",
    `hostname ${d.name}`,
    "!",
    ...dhcpConfig(d),
    ...block(dns),
    ...vlans,
    ...d.ifaces.flatMap((n) => ifaceConfig(d, n)),
    ...ospfConfig(d),
    ...block(nat),
    ...block(routes),
    ...acls,
    "end",
  ];
  return ["Building configuration...", "", "Current configuration:", ...body];
}
