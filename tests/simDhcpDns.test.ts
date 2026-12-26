import { describe, expect, it } from "vitest";
import { dhcpTimers } from "@/lib/net/application";
import { formatIp, parseIp } from "@/lib/net/ipv4";
import { addDhcpPool, dhcpBindings, dhcpClient, setHelper } from "@/lib/net/sim/dhcp";
import { addDnsRecord, pingName, resolveName, setDnsForwarder, setDnsServer } from "@/lib/net/sim/dns";
import { ping } from "@/lib/net/sim/l3";
import { addHost, addRoute, addRouter, addSwitch, connect, createNetwork, device, setIfaceIp, setAccess, type Network } from "@/lib/net/sim/model";
import { applyAcl, defineAcl } from "@/lib/net/sim/services";

/** c1, c2 (no address) - sw - r1 (gateway and DHCP server for 192.168.1.0/24). */
function lan(): Network {
  const n = createNetwork();
  addHost(n, "c1"); addHost(n, "c2");
  addSwitch(n, "sw", 3);
  addRouter(n, "r1", 1);
  setIfaceIp(n, "r1:g0/0", "192.168.1.1/24");
  connect(n, "c1", "sw:fa0/1"); connect(n, "c2", "sw:fa0/2"); connect(n, "sw:fa0/3", "r1:g0/0");
  return n;
}

describe("DHCP", () => {
  it("runs discover, offer, request, ack and configures the client", () => {
    const n = lan();
    addDhcpPool(n, "r1", { name: "LAN", network: "192.168.1.0/24", gateway: "192.168.1.1", dns: "8.8.8.8", exclude: ["192.168.1.1-192.168.1.9"], leaseSeconds: 3600 });
    const r = dhcpClient(n, "c1");
    expect(r.bound).toBe(true);
    expect(formatIp(r.ip!)).toBe("192.168.1.10"); // .1-.9 excluded, so the first free address is .10
    expect(r.prefix).toBe(24);
    expect(formatIp(r.gateway!)).toBe("192.168.1.1");
    expect(formatIp(r.dns!)).toBe("8.8.8.8");
    expect(r.timers).toEqual(dhcpTimers(3600)); // T1 = 1800, T2 = 3150
    expect(r.timers).toEqual({ t1: 1800, t2: 3150 });
    const notes = r.trace.flatMap((e) => (e.t === "send" || e.t === "deliver" ? [e.note] : []));
    const order = ["DHCP discover", "DHCP offer 192.168.1.10", "DHCP request 192.168.1.10", "DHCP ack 192.168.1.10", "DHCP ack: bound"];
    let at = -1;
    for (const o of order) { const i = notes.findIndex((x, k) => k > at && x.startsWith(o)); expect(i, o).toBeGreaterThan(at); at = i; }
    // the leased host can now reach its gateway
    expect(ping(n, "c1", "192.168.1.1").outcome.kind).toBe("reply");
  });
  it("hands out distinct addresses and renews the same one", () => {
    const n = lan();
    addDhcpPool(n, "r1", { name: "LAN", network: "192.168.1.0/24", gateway: "192.168.1.1", exclude: ["192.168.1.1-192.168.1.9"] });
    expect(formatIp(dhcpClient(n, "c1").ip!)).toBe("192.168.1.10");
    expect(formatIp(dhcpClient(n, "c2").ip!)).toBe("192.168.1.11");
    expect(formatIp(dhcpClient(n, "c1").ip!)).toBe("192.168.1.10"); // same MAC keeps its binding
    expect(dhcpBindings(device(n, "r1"))).toHaveLength(2);
  });
  it("never leases network, broadcast or the router's own address, and runs dry", () => {
    const n = lan();
    addDhcpPool(n, "r1", { name: "TINY", network: "192.168.1.0/30" }); // hosts .1 (router) and .2 only
    expect(formatIp(dhcpClient(n, "c1").ip!)).toBe("192.168.1.2");
    const second = dhcpClient(n, "c2");
    expect(second.bound).toBe(false);
    expect(second.trace.some((e) => e.t === "drop" && e.reason.includes("exhausted"))).toBe(true);
  });
  it("fails when no server answers on the segment", () => {
    const r = dhcpClient(lan(), "c1");
    expect(r.bound).toBe(false);
  });
  it("does not cross VLANs: a client in another VLAN gets nothing", () => {
    const n = lan();
    addDhcpPool(n, "r1", { name: "LAN", network: "192.168.1.0/24" });
    setAccess(n, "sw:fa0/2", 20);
    expect(dhcpClient(n, "c2").bound).toBe(false);
    expect(dhcpClient(n, "c1").bound).toBe(true);
  });
  it("relays through a router with ip helper-address and picks the pool by giaddr", () => {
    // c1 - sw - r1 (relay, 10.1.0.1/24) - r2 (server, 10.9.0.2/24 on the link)
    const n = createNetwork();
    addHost(n, "c1"); addSwitch(n, "sw", 2); addRouter(n, "r1", 2); addRouter(n, "r2", 1);
    setIfaceIp(n, "r1:g0/0", "10.1.0.1/24"); setIfaceIp(n, "r1:g0/1", "10.9.0.1/24"); setIfaceIp(n, "r2:g0/0", "10.9.0.2/24");
    connect(n, "c1", "sw:fa0/1"); connect(n, "sw:fa0/2", "r1:g0/0"); connect(n, "r1:g0/1", "r2:g0/0");
    addRoute(n, "r2", "10.1.0.0/24", "10.9.0.1");
    addDhcpPool(n, "r2", { name: "REMOTE", network: "10.1.0.0/24", gateway: "10.1.0.1", exclude: ["10.1.0.1"] });
    expect(dhcpClient(n, "c1").bound).toBe(false); // no helper-address yet
    setHelper(n, "r1:g0/0", "10.9.0.2");
    const r = dhcpClient(n, "c1");
    expect(r.bound).toBe(true);
    expect(formatIp(r.ip!)).toBe("10.1.0.2");
    expect(ping(n, "c1", "10.9.0.2").outcome.kind).toBe("reply");
  });
  it("relay fails when the server is unreachable (missing return route)", () => {
    const n = createNetwork();
    addHost(n, "c1"); addSwitch(n, "sw", 2); addRouter(n, "r1", 2); addRouter(n, "r2", 1);
    setIfaceIp(n, "r1:g0/0", "10.1.0.1/24"); setIfaceIp(n, "r1:g0/1", "10.9.0.1/24"); setIfaceIp(n, "r2:g0/0", "10.9.0.2/24");
    connect(n, "c1", "sw:fa0/1"); connect(n, "sw:fa0/2", "r1:g0/0"); connect(n, "r1:g0/1", "r2:g0/0");
    addDhcpPool(n, "r2", { name: "REMOTE", network: "10.1.0.0/24" });
    setHelper(n, "r1:g0/0", "10.9.0.2");
    // The offer is unicast to giaddr 10.1.0.1, which r2 cannot reach until it has a route back.
    const lost = dhcpClient(n, "c1");
    expect(lost.bound).toBe(false);
    expect(lost.trace.some((e) => e.t === "drop" && e.reason.includes("no path back"))).toBe(true);
    addRoute(n, "r2", "10.1.0.0/24", "10.9.0.1");
    expect(dhcpClient(n, "c1").bound).toBe(true);
    setHelper(n, "r1:g0/0", "10.9.0.99");
    expect(dhcpClient(n, "c1").bound).toBe(false);
  });
});

/** h - sw - r1 - r2 (DNS: records, forwarder to r3 root) ... */
function dnsNet(): Network {
  const n = createNetwork();
  addHost(n, "h", { ip: "10.0.0.10/24", gateway: "10.0.0.1" });
  addHost(n, "ns1", { ip: "10.0.1.53/24", gateway: "10.0.1.1" });
  addHost(n, "ns2", { ip: "10.0.2.53/24", gateway: "10.0.2.1" });
  addHost(n, "web", { ip: "10.0.2.80/24", gateway: "10.0.2.1" });
  addRouter(n, "r", 3);
  setIfaceIp(n, "r:g0/0", "10.0.0.1/24"); setIfaceIp(n, "r:g0/1", "10.0.1.1/24"); setIfaceIp(n, "r:g0/2", "10.0.2.1/24");
  addSwitch(n, "sw2", 3);
  connect(n, "h", "r:g0/0"); connect(n, "ns1", "r:g0/1"); connect(n, "sw2:fa0/1", "r:g0/2"); connect(n, "ns2", "sw2:fa0/2");
  connect(n, "web", "sw2:fa0/3");
  return n;
}

describe("DNS", () => {
  it("fails without a configured resolver", () => {
    const r = resolveName(dnsNet(), "h", "example.test");
    expect(r.kind).toBe("timeout");
  });
  it("answers from the resolver's own records, case-insensitively", () => {
    const n = dnsNet();
    addDnsRecord(n, "ns1", "WWW.Example.test", "10.0.2.80");
    setDnsServer(n, "h", "10.0.1.53");
    const r = resolveName(n, "h", "www.example.test.");
    expect(r).toEqual({ kind: "answer", ip: parseIp("10.0.2.80"), servers: ["ns1"] });
  });
  it("NXDOMAIN for an unknown name without a forwarder", () => {
    const n = dnsNet();
    setDnsServer(n, "h", "10.0.1.53"); addDnsRecord(n, "ns1", "a.test", "1.1.1.1");
    expect(resolveName(n, "h", "b.test").kind).toBe("nxdomain");
  });
  it("recurses through a forwarder and reports the chain", () => {
    const n = dnsNet();
    addDnsRecord(n, "ns1", "local.test", "10.0.0.99");
    addDnsRecord(n, "ns2", "www.example.test", "10.0.2.80");
    setDnsServer(n, "h", "10.0.1.53"); setDnsForwarder(n, "ns1", "10.0.2.53");
    const r = resolveName(n, "h", "www.example.test");
    expect(r).toEqual({ kind: "answer", ip: parseIp("10.0.2.80"), servers: ["ns1", "ns2"] });
    const p = pingName(n, "h", "www.example.test");
    expect(p.ping?.outcome).toEqual({ kind: "reply", from: parseIp("10.0.2.80") });
  });
  it("wrong DNS server address times out, a dead upstream gives SERVFAIL", () => {
    const n = dnsNet();
    addDnsRecord(n, "ns2", "x.test", "10.0.2.80");
    setDnsServer(n, "h", "10.0.1.54");
    expect(resolveName(n, "h", "x.test").kind).toBe("timeout");
    setDnsServer(n, "h", "10.0.1.53"); setDnsForwarder(n, "ns1", "10.0.2.77");
    expect(resolveName(n, "h", "x.test").kind).toBe("servfail");
  });
  it("an ACL that blocks the resolver breaks resolution (even though the name exists)", () => {
    const n = dnsNet();
    addDnsRecord(n, "ns1", "a.test", "1.2.3.4");
    setDnsServer(n, "h", "10.0.1.53");
    expect(resolveName(n, "h", "a.test").kind).toBe("answer");
    defineAcl(n, "r", "NODNS", ["deny icmp host 10.0.0.10 host 10.0.1.53", "permit ip any any"]);
    applyAcl(n, "r:g0/0", "NODNS", "in");
    expect(resolveName(n, "h", "a.test").kind).toBe("timeout");
  });
});
