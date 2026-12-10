// DNS resolution for the simulator (8.1c-b). A query is a UDP packet in real life; here reachability of each
// server is decided by a real simulated ping (so routing, VLANs, ACLs and NAT all matter) and the answer by the records.
import { formatIp, parseIp } from "../ipv4";
import { ping } from "./l3";
import { device, type Device, type Network } from "./model";

/** Add an A record to the DNS service on `name` (creating it on first use). Names are case-insensitive. */
export function addDnsRecord(net: Network, name: string, host: string, ip: string): void {
  const d = device(net, name);
  if (d.kind === "switch") throw new Error(`${name} is a switch and cannot serve DNS`);
  d.dnsServer ??= { records: new Map() };
  d.dnsServer.records.set(host.toLowerCase(), parseIp(ip));
}

/** `ip name-server` on a host, or `forwarder` on a server (its upstream resolver). */
export function setDnsServer(net: Network, name: string, server: string): void {
  device(net, name).dns = parseIp(server);
}
export function setDnsForwarder(net: Network, name: string, server: string): void {
  const d = device(net, name);
  if (!d.dnsServer) d.dnsServer = { records: new Map() };
  d.dnsServer.forwarder = parseIp(server);
}

export type DnsOutcome =
  | { kind: "answer"; ip: number; servers: string[] }
  | { kind: "nxdomain"; servers: string[] }
  | { kind: "timeout"; server: number | null; reason: string }
  | { kind: "servfail"; servers: string[] };

const owner = (net: Network, ip: number): Device | undefined =>
  [...net.devices.values()].find((x) => x.ifaces.some((n) => n.ip === ip));

function ask(net: Network, from: string, server: number, host: string, depth: number, seen: string[]): DnsOutcome {
  const probe = ping(net, from, server);
  if (probe.outcome.kind !== "reply") return { kind: "timeout", server, reason: `no response from ${formatIp(server)} (${probe.outcome.kind})` };
  const d = owner(net, server);
  if (!d?.dnsServer) return { kind: "timeout", server, reason: `${formatIp(server)} runs no DNS service` };
  const servers = [...seen, d.name];
  const hit = d.dnsServer.records.get(host);
  if (hit !== undefined) return { kind: "answer", ip: hit, servers };
  if (d.dnsServer.forwarder === undefined) return { kind: "nxdomain", servers };
  if (depth >= 8) return { kind: "servfail", servers };
  const up = ask(net, d.name, d.dnsServer.forwarder, host, depth + 1, servers);
  // A dead upstream makes the recursive server answer SERVFAIL; the client sees a failure, not silence.
  return up.kind === "timeout" ? { kind: "servfail", servers } : up;
}

/** `nslookup host` from a host: ask its configured resolver, which may recurse through its forwarder chain. */
export function resolveName(net: Network, from: string, host: string): DnsOutcome {
  const d = device(net, from);
  if (d.dns === undefined) return { kind: "timeout", server: null, reason: "no DNS server configured" };
  return ask(net, from, d.dns, host.toLowerCase().replace(/\.$/, ""), 0, []);
}

/** Resolve a name and ping the result, as `ping www.example.com` does. */
export function pingName(net: Network, from: string, host: string): { dns: DnsOutcome; ping?: ReturnType<typeof ping> } {
  const dns = resolveName(net, from, host);
  return dns.kind === "answer" ? { dns, ping: ping(net, from, dns.ip) } : { dns };
}
