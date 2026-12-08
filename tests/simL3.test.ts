import { describe, expect, it } from "vitest";
import { formatIp } from "@/lib/net/ipv4";
import { lookup, ping, routeTable, routesOf, traceroute } from "@/lib/net/sim/l3";
import { selectRoute } from "@/lib/net/iproute";
import { addHost, addRoute, addRouter, addSwitch, connect, createNetwork, device, setIfaceIp, type Network } from "@/lib/net/sim/model";

/** h1 - sw1 - r1 - r2 - sw2 - h2, two LANs joined by a /30 link. */
function twoLans(opts: { routes?: boolean } = {}): Network {
  const n = createNetwork();
  addHost(n, "h1", { ip: "192.168.1.10/24", gateway: "192.168.1.1" });
  addHost(n, "h2", { ip: "192.168.2.10/24", gateway: "192.168.2.1" });
  addSwitch(n, "sw1", 2); addSwitch(n, "sw2", 2);
  addRouter(n, "r1", 2); addRouter(n, "r2", 2);
  setIfaceIp(n, "r1:g0/0", "192.168.1.1/24"); setIfaceIp(n, "r1:g0/1", "10.0.0.1/30");
  setIfaceIp(n, "r2:g0/0", "10.0.0.2/30"); setIfaceIp(n, "r2:g0/1", "192.168.2.1/24");
  connect(n, "h1", "sw1:fa0/1"); connect(n, "sw1:fa0/2", "r1:g0/0");
  connect(n, "r1:g0/1", "r2:g0/0");
  connect(n, "r2:g0/1", "sw2:fa0/1"); connect(n, "sw2:fa0/2", "h2");
  if (opts.routes !== false) {
    addRoute(n, "r1", "192.168.2.0/24", "10.0.0.2");
    addRoute(n, "r2", "192.168.1.0/24", "10.0.0.1");
  }
  return n;
}

describe("routing tables", () => {
  it("derives connected, static and default routes", () => {
    const n = twoLans();
    expect(routeTable(device(n, "r1"))).toEqual([
      "C  192.168.1.0/24 is directly connected",
      "C  10.0.0.0/30 is directly connected",
      "S  192.168.2.0/24 via 10.0.0.2",
    ]);
    expect(routeTable(device(n, "h1")).at(-1)).toBe("S  0.0.0.0/0 via 192.168.1.1");
  });
  it("uses longest prefix match, agreeing with lib/net/iproute", () => {
    const n = twoLans();
    addRoute(n, "r1", "0.0.0.0/0", "10.0.0.2");
    addRoute(n, "r1", "192.168.0.0/16", "10.0.0.2");
    const r1 = device(n, "r1");
    expect(selectRoute(routesOf(r1), "192.168.1.77")!.prefix.prefix).toBe(24); // connected /24 beats the /16
    expect(selectRoute(routesOf(r1), "192.168.9.9")!.prefix.prefix).toBe(16);
    expect(selectRoute(routesOf(r1), "8.8.8.8")!.prefix.prefix).toBe(0);
    expect(formatIp(lookup(r1, 0xc0a80909)!.nextHop)).toBe("10.0.0.2");
    expect(lookup(r1, 0xc0a80163)!.iface).toBe("g0/0"); // on-link: next hop is the destination itself
  });
});

describe("ping across routers", () => {
  it("succeeds, ARPing at every hop and decrementing TTL", () => {
    const n = twoLans();
    const r = ping(n, "h1", "192.168.2.10");
    expect(r.outcome).toEqual({ kind: "reply", from: 0xc0a8020a });
    const routes = r.trace.filter((e) => e.t === "route");
    // request: h1, r1, r2 ; reply: h2, r2, r1
    expect(routes.map((e) => e.t === "route" && `${e.device}:${e.ttl}`)).toEqual(["h1:64", "r1:63", "r2:62", "h2:64", "r2:63", "r1:62"]);
    expect(r.trace.filter((e) => e.t === "send" && e.note.startsWith("ARP request")).length).toBeGreaterThanOrEqual(3);
    expect(device(n, "h1").arp.size).toBe(1); // only the gateway, never h2
  });
  it("is quicker the second time (ARP caches warm) and still deterministic", () => {
    const n = twoLans();
    const a = ping(n, "h1", "192.168.2.10");
    const b = ping(n, "h1", "192.168.2.10");
    expect(b.outcome.kind).toBe("reply");
    expect(b.trace.length).toBeLessThan(a.trace.length);
    expect(JSON.stringify(ping(twoLans(), "h1", "192.168.2.10").trace)).toBe(JSON.stringify(a.trace));
  });
});

describe("failures", () => {
  it("a missing return route times out: the request arrives, the reply is dropped at r2", () => {
    const n = twoLans();
    device(n, "r2").statics = [];
    const r = ping(n, "h1", "192.168.2.10");
    expect(r.outcome).toEqual({ kind: "timeout" });
    expect(r.trace.some((e) => e.t === "deliver" && e.device === "h2" && e.note.startsWith("echo request"))).toBe(true);
    expect(r.trace.some((e) => e.t === "drop" && e.device === "r2" && e.reason.startsWith("no route to 192.168.1.10"))).toBe(true);
  });
  it("a missing forward route gives destination-net-unreachable from the router that lacks it", () => {
    const n = twoLans();
    device(n, "r1").statics = [];
    const r = ping(n, "h1", "192.168.2.10");
    expect(r.outcome).toEqual({ kind: "unreachable", from: 0xc0a80101, code: 0 });
  });
  it("an unused address on a connected LAN gives host-unreachable (ARP fails at the last router)", () => {
    const n = twoLans();
    const r = ping(n, "h1", "192.168.2.99");
    expect(r.outcome).toEqual({ kind: "unreachable", from: 0x0a000002, code: 1 });
  });
  it("a wrong gateway on the host means nobody answers ARP", () => {
    const n = twoLans();
    device(n, "h1").gateway = 0xc0a80163; // 192.168.1.99 does not exist
    const r = ping(n, "h1", "192.168.2.10");
    expect(r.outcome).toEqual({ kind: "timeout" });
  });
  it("no gateway and an off-subnet target means no route at the source", () => {
    const n = twoLans();
    device(n, "h1").gateway = undefined;
    expect(ping(n, "h1", "192.168.2.10").outcome).toEqual({ kind: "no-route" });
  });
  it("a wrong mask makes the host think a remote address is local, so ARP goes unanswered", () => {
    const n = twoLans();
    device(n, "h1").ifaces[0].prefix = 8; // 192.0.0.0/8 now covers 192.168.2.10
    expect(ping(n, "h1", "192.168.2.10").outcome).toEqual({ kind: "timeout" });
  });
  it("an interface that is down breaks the path", () => {
    const n = twoLans();
    device(n, "r1").ifaces[1].up = false;
    expect(ping(n, "h1", "192.168.2.10").outcome.kind).not.toBe("reply");
  });
});

describe("TTL and traceroute", () => {
  it("TTL 1 dies at the first router, which answers time-exceeded from its ingress address", () => {
    const n = twoLans();
    expect(ping(n, "h1", "192.168.2.10", { ttl: 1 }).outcome).toEqual({ kind: "time-exceeded", from: 0xc0a80101 });
    expect(ping(n, "h1", "192.168.2.10", { ttl: 2 }).outcome).toEqual({ kind: "time-exceeded", from: 0x0a000002 });
    expect(ping(n, "h1", "192.168.2.10", { ttl: 3 }).outcome.kind).toBe("reply");
  });
  it("traceroute lists each router's ingress address, then the destination", () => {
    const t = traceroute(twoLans(), "h1", "192.168.2.10");
    expect(t.reached).toBe(true);
    expect(t.hops.map((h) => h.from && formatIp(h.from))).toEqual(["192.168.1.1", "10.0.0.2", "192.168.2.10"]);
    expect(t.hops.map((h) => h.outcome)).toEqual(["time-exceeded", "time-exceeded", "reply"]);
  });
  it("traceroute stops at the router that has no route", () => {
    const n = twoLans();
    device(n, "r2").statics = [];
    const t = traceroute(n, "h1", "192.168.2.10", 5);
    expect(t.hops.slice(0, 2).map((h) => h.outcome)).toEqual(["time-exceeded", "timeout"]); // r2 cannot route its own time-exceeded back
    expect(t.reached).toBe(false);
  });
  it("a routing loop is cut off by TTL, not by the step cap", () => {
    const n = twoLans();
    addRoute(n, "r2", "172.16.0.0/16", "10.0.0.1");
    addRoute(n, "r1", "172.16.0.0/16", "10.0.0.2");
    const r = ping(n, "h1", "172.16.5.5");
    expect(r.looped).toBe(false);
    expect(r.outcome.kind).toBe("time-exceeded");
  });
  it("pinging your own address stays on the box", () => {
    expect(ping(twoLans(), "h1", "192.168.1.10").outcome).toEqual({ kind: "reply", from: 0xc0a8010a });
  });
});
