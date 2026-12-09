import { describe, expect, it } from "vitest";
import { formatIp, parseIp } from "@/lib/net/ipv4";
import { ping } from "@/lib/net/sim/l3";
import { addHost, addRoute, addRouter, addSwitch, connect, createNetwork, device, type Network } from "@/lib/net/sim/model";
import { setIfaceIp } from "@/lib/net/sim/model";
import { applyAcl, defineAcl, natOverload, natStatic, natTranslations, setNatRole } from "@/lib/net/sim/services";

/** h1, h2 (LAN 192.168.1.0/24) - sw1 - r1 (NAT edge) - ISP link 203.0.113.0/30 - isp - srv (198.51.100.0/24). */
function edge(): Network {
  const n = createNetwork();
  addHost(n, "h1", { ip: "192.168.1.10/24", gateway: "192.168.1.1" });
  addHost(n, "h2", { ip: "192.168.1.11/24", gateway: "192.168.1.1" });
  addHost(n, "srv", { ip: "198.51.100.10/24", gateway: "198.51.100.1" });
  addSwitch(n, "sw1", 3);
  addRouter(n, "r1", 2); addRouter(n, "isp", 2);
  setIfaceIp(n, "r1:g0/0", "192.168.1.1/24"); setIfaceIp(n, "r1:g0/1", "203.0.113.2/30");
  setIfaceIp(n, "isp:g0/0", "203.0.113.1/30"); setIfaceIp(n, "isp:g0/1", "198.51.100.1/24");
  connect(n, "h1", "sw1:fa0/1"); connect(n, "h2", "sw1:fa0/2"); connect(n, "sw1:fa0/3", "r1:g0/0");
  connect(n, "r1:g0/1", "isp:g0/0"); connect(n, "isp:g0/1", "srv");
  addRoute(n, "r1", "0.0.0.0/0", "203.0.113.1");
  return n; // the ISP has no route to 192.168.1.0/24: private space is not routed on the Internet
}

describe("NAT / PAT", () => {
  it("fails without NAT because the ISP cannot return to a private address", () => {
    const r = ping(edge(), "h1", "198.51.100.10");
    expect(r.outcome.kind).toBe("timeout"); // the reply dies at the ISP (no route to 192.168.1.0/24)
  });
  it("overload rewrites the source to the outside interface and the reply gets back", () => {
    const n = edge();
    setNatRole(n, "r1:g0/0", "inside"); setNatRole(n, "r1:g0/1", "outside");
    natOverload(n, "r1", "g0/1");
    const r = ping(n, "h1", "198.51.100.10");
    expect(r.outcome).toEqual({ kind: "reply", from: parseIp("198.51.100.10") });
    expect(device(n, "r1").nat!.table).toEqual([{ insideIp: parseIp("192.168.1.10"), insideId: 1, globalIp: parseIp("203.0.113.2"), globalId: 1, outsideIp: parseIp("198.51.100.10") }]);
    expect(r.trace.some((e) => e.t === "nat" && e.note.startsWith("outbound 192.168.1.10 -> 203.0.113.2"))).toBe(true);
  });
  it("two inside hosts sharing an echo id are told apart by the translated id", () => {
    const n = edge();
    setNatRole(n, "r1:g0/0", "inside"); setNatRole(n, "r1:g0/1", "outside");
    natOverload(n, "r1", "g0/1");
    expect(ping(n, "h1", "198.51.100.10").outcome.kind).toBe("reply");
    expect(ping(n, "h2", "198.51.100.10").outcome.kind).toBe("reply");
    const t = device(n, "r1").nat!.table;
    expect(t.map((e) => formatIp(e.globalIp))).toEqual(["203.0.113.2", "203.0.113.2"]);
    expect(t.map((e) => e.globalId)).toEqual([1, 1024]); // h2's id 1 collides, so it is moved
    expect(natTranslations(device(n, "r1"))).toHaveLength(2);
  });
  it("static NAT maps one inside host to a fixed global address and allows inbound", () => {
    const n = edge();
    setNatRole(n, "r1:g0/0", "inside"); setNatRole(n, "r1:g0/1", "outside");
    natStatic(n, "r1", "192.168.1.10", "203.0.113.2");
    expect(ping(n, "h1", "198.51.100.10").outcome.kind).toBe("reply");
    // srv pings the inside-global address: r1 translates the destination to the inside host, which answers.
    addRoute(n, "isp", "203.0.113.2/32", "203.0.113.2");
    const r = ping(n, "srv", "203.0.113.2");
    expect(r.outcome.kind).toBe("reply");
    expect(r.trace.some((e) => e.t === "nat" && e.note.startsWith("inbound 203.0.113.2 -> 192.168.1.10"))).toBe(true);
  });
});

describe("ACLs on interfaces", () => {
  it("an inbound deny returns unreachable code 13 from the ingress interface", () => {
    const n = edge();
    defineAcl(n, "r1", "BLOCK", ["deny icmp host 192.168.1.10 any", "permit ip any any"]);
    applyAcl(n, "r1:g0/0", "BLOCK", "in");
    const r = ping(n, "h1", "198.51.100.10");
    expect(r.outcome).toEqual({ kind: "unreachable", from: parseIp("192.168.1.1"), code: 13 });
    expect(r.trace.some((e) => e.t === "drop" && e.reason.includes("line 1 denies"))).toBe(true);
    // h2 matches the permit line and is unaffected by the ACL (it times out on the missing return route instead).
    expect(ping(n, "h2", "198.51.100.10").outcome.kind).toBe("timeout");
  });
  it("the implicit deny drops anything the list does not permit", () => {
    const n = edge();
    defineAcl(n, "r1", "ONLY-H2", ["permit icmp host 192.168.1.11 any"]);
    applyAcl(n, "r1:g0/0", "ONLY-H2", "in");
    const r = ping(n, "h1", "198.51.100.10");
    expect(r.outcome).toMatchObject({ kind: "unreachable", code: 13 });
    expect(r.trace.some((e) => e.t === "drop" && e.reason.includes("implicit deny"))).toBe(true);
  });
  it("an outbound ACL sees the translated (inside global) source", () => {
    const n = edge();
    setNatRole(n, "r1:g0/0", "inside"); setNatRole(n, "r1:g0/1", "outside");
    natOverload(n, "r1", "g0/1");
    defineAcl(n, "r1", "OUT", ["deny icmp host 192.168.1.10 any", "permit icmp host 203.0.113.2 any"]);
    applyAcl(n, "r1:g0/1", "OUT", "out");
    expect(ping(n, "h1", "198.51.100.10").outcome.kind).toBe("reply"); // line 1 never matches: src is already translated
  });
  it("an inbound ACL on the outside interface sees the pre-translation destination and can block the reply", () => {
    const n = edge();
    setNatRole(n, "r1:g0/0", "inside"); setNatRole(n, "r1:g0/1", "outside");
    natOverload(n, "r1", "g0/1");
    defineAcl(n, "r1", "NOREPLY", ["deny icmp host 198.51.100.10 any"]);
    applyAcl(n, "r1:g0/1", "NOREPLY", "in");
    expect(ping(n, "h1", "198.51.100.10").outcome.kind).toBe("timeout"); // reply dropped; ICMP errors are not sent about replies
  });
  it("ACLs never filter traffic a router originates", () => {
    const n = edge();
    defineAcl(n, "r1", "DENYALL", ["deny ip any any"]);
    applyAcl(n, "r1:g0/1", "DENYALL", "out");
    expect(() => applyAcl(n, "r1:g0/1", "MISSING", "out")).toThrow();
    expect(ping(n, "isp", "203.0.113.2").outcome.kind).toBe("reply");
  });
});
