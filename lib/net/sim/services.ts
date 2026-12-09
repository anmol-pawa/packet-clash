// Router services for the simulator (8.1c-a): ACLs on interfaces and NAT/PAT for ICMP echo.
// Order of operations follows IOS: inbound ACL, (outside to inside NAT), routing, (inside to outside NAT), outbound ACL.
import { evaluateAcl, parseAclLine, type AclVerdict } from "../acl";
import { formatIp, parseIp } from "../ipv4";
import { device, ep, iface, type Device, type NatConfig, type NatEntry, type Network } from "./model";

function router(net: Network, name: string): Device {
  const d = device(net, name);
  if (d.kind !== "router") throw new Error(`${name} is not a router`);
  return d;
}

/** `ip access-list extended NAME` with its lines, e.g. `deny icmp host 10.0.0.5 any`. Replaces an existing list. */
export function defineAcl(net: Network, name: string, aclName: string, lines: readonly string[]): void {
  const d = router(net, name);
  d.acls = new Map(d.acls ?? []);
  d.acls.set(aclName, lines.map(parseAclLine));
}

/** `ip access-group NAME in|out` on `r1:g0/0`. */
export function applyAcl(net: Network, target: string, aclName: string, dir: "in" | "out"): void {
  const e = ep(target);
  const d = router(net, e.device);
  if (!d.acls?.has(aclName)) throw new Error(`no access list ${aclName} on ${e.device}`);
  iface(net, e)[dir === "in" ? "aclIn" : "aclOut"] = aclName;
}

export interface AclDecision { permitted: boolean; acl?: string; verdict?: AclVerdict }

/** Check an ICMP packet against the ACL (if any) on one direction of an interface. */
export function checkAcl(d: Device, aclName: string | undefined, src: number, dst: number): AclDecision {
  if (!aclName) return { permitted: true };
  const acl = d.acls?.get(aclName);
  if (!acl) return { permitted: true };
  const verdict = evaluateAcl(acl, { protocol: "icmp", src, dst });
  return { permitted: verdict.action === "permit", acl: aclName, verdict };
}

export const describeVerdict = (v: AclDecision): string =>
  v.verdict!.line === null ? `ACL ${v.acl}: implicit deny` : `ACL ${v.acl}: line ${v.verdict!.line + 1} denies`;

function natOf(d: Device): NatConfig {
  d.nat ??= { statics: [], table: [] };
  return d.nat;
}

/** `ip nat inside` / `ip nat outside` on an interface. */
export function setNatRole(net: Network, target: string, role: "inside" | "outside"): void {
  const e = ep(target);
  router(net, e.device);
  iface(net, e).nat = role;
}

/** `ip nat inside source list ... interface <iface> overload`. */
export function natOverload(net: Network, name: string, outsideIface: string): void {
  natOf(router(net, name)).overload = outsideIface;
}

/** `ip nat inside source static <inside> <global>`. */
export function natStatic(net: Network, name: string, inside: string, global: string): void {
  natOf(router(net, name)).statics.push({ inside: parseIp(inside), global: parseIp(global) });
}

/** `show ip nat translations`. */
export function natTranslations(d: Device): string[] {
  const n = d.nat;
  if (!n) return [];
  const out = n.statics.map((s) => `--- ${formatIp(s.global)} ${formatIp(s.inside)}`);
  for (const e of n.table) out.push(`icmp ${formatIp(e.globalIp)}:${e.globalId} ${formatIp(e.insideIp)}:${e.insideId} ${formatIp(e.outsideIp)}:${e.globalId} ${formatIp(e.outsideIp)}:${e.insideId}`);
  return out;
}

/** Inside to outside: rewrite the source. Returns the new source and echo id, or null when no rule applies. */
export function natOutbound(d: Device, egress: string, src: number, dst: number, id: number): { src: number; id: number } | null {
  const n = d.nat;
  if (!n) return null;
  const st = n.statics.find((s) => s.inside === src);
  if (st) return { src: st.global, id };
  if (n.overload === undefined || n.overload !== egress) return null;
  const globalIp = d.ifaces.find((i) => i.name === egress)?.ip;
  if (globalIp === undefined) return null;
  const existing = n.table.find((e) => e.insideIp === src && e.insideId === id && e.outsideIp === dst);
  if (existing) return { src: existing.globalIp, id: existing.globalId };
  // Keep the original id when free; otherwise take the next free one from 1024 (port-style overload).
  let globalId = id;
  const taken = (x: number) => n.table.some((e) => e.globalIp === globalIp && e.globalId === x);
  if (taken(globalId)) { globalId = 1024; while (taken(globalId)) globalId++; }
  const entry: NatEntry = { insideIp: src, insideId: id, globalIp, globalId, outsideIp: dst };
  n.table.push(entry);
  return { src: globalIp, id: globalId };
}

/** Outside to inside: rewrite the destination of a return packet (or a static-NAT'd destination). */
export function natInbound(d: Device, dst: number, id: number | undefined): { dst: number; id: number | undefined } | null {
  const n = d.nat;
  if (!n) return null;
  const st = n.statics.find((s) => s.global === dst);
  if (st) return { dst: st.inside, id };
  if (id === undefined) return null;
  const e = n.table.find((x) => x.globalIp === dst && x.globalId === id);
  return e ? { dst: e.insideIp, id: e.insideId } : null;
}
