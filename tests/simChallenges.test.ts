import { describe, expect, it } from "vitest";
import { CHALLENGES, gradeChallenge } from "@/lib/net/sim/challenges";
import { buildNetwork, lookupFrom, parseRouteLine, pingFrom } from "@/lib/net/sim/topology";

describe("fix-the-network challenges", () => {
  it("has unique ids and three-rung hints", () => {
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
    for (const c of CHALLENGES) expect(c.hints.every((h) => h.length > 10)).toBe(true);
  });

  for (const c of CHALLENGES) {
    it(`${c.id}: broken as shipped, solved by the known fix, no address problems`, () => {
      expect(buildNetwork(c.spec).problems).toEqual([]);
      expect(gradeChallenge(c.spec, c).solved).toBe(false);
      const fixed = c.fix(c.spec);
      expect(buildNetwork(fixed).problems).toEqual([]);
      const g = gradeChallenge(fixed, c);
      expect(g.results.filter((r) => !r.passed)).toEqual([]);
      expect(g.solved).toBe(true);
    });
  }

  it("wrong mask: PC1 /28 sees the server as off-subnet and has no route", () => {
    const c = CHALLENGES[0];
    expect(pingFrom(c.spec, "PC1", "Server").result?.outcome.kind).toBe("no-route");
  });

  it("wrong gateway: only PC1 fails to reach Web; PC2 works", () => {
    const c = CHALLENGES[1];
    const g = gradeChallenge(c.spec, c);
    expect(g.results.map((r) => r.passed)).toEqual([true, false, true]);
  });

  it("missing return route: forward path works, so the failure is the reply", () => {
    const c = CHALLENGES[2];
    const { net } = buildNetwork(c.spec);
    expect(net.devices.get("R1")!.statics).toHaveLength(1);
    expect(net.devices.get("R2")!.statics ?? []).toHaveLength(0);
    expect(pingFrom(c.spec, "PC1", "PC2").result?.outcome.kind).not.toBe("reply");
  });

  it("a fix that is only half right does not solve the return-route challenge", () => {
    const c = CHALLENGES[2];
    const wrong = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "R2" ? { ...d, routes: ["192.168.1.0/24 via 172.16.0.9"] } : d)) };
    expect(gradeChallenge(wrong, c).solved).toBe(false);
  });

  it("a forbidden check passes only when the ping fails", () => {
    const c = CHALLENGES[0];
    expect(gradeChallenge(c.fix(c.spec), { checks: [{ from: "PC1", to: "Server", expect: "fail" }] }).solved).toBe(false);
    expect(gradeChallenge(c.spec, { checks: [{ from: "PC1", to: "Server", expect: "fail" }] }).solved).toBe(true);
  });

  it("ACL: the broken list blocks staff and lets the guest through; removing the ACL is not a fix", () => {
    const c = CHALLENGES.find((x) => x.id === "acl-wrong-flow")!;
    expect(gradeChallenge(c.spec, c).results.map((r) => r.passed)).toEqual([false, false]);
    const noAcl = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "R1" ? { ...d, services: [] } : d)) };
    expect(gradeChallenge(noAcl, c).results.map((r) => r.passed)).toEqual([true, false]);
    expect(pingFrom(c.spec, "PC1", "Server").result?.outcome.kind).toBe("unreachable");
  });

  it("VLAN: ARP across the trunk fails until both access ports share a VLAN", () => {
    const c = CHALLENGES.find((x) => x.id === "vlan-mismatch")!;
    expect(pingFrom(c.spec, "PC1", "PC2").result?.outcome.kind).toBe("timeout");
    const wrongFix = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "SW2" ? { ...d, ports: ["fa0/1 access 10", "fa0/8 access 10"] } : d)) };
    expect(buildNetwork(wrongFix).problems).toEqual([]);
    // An access-mode uplink sends untagged frames, which SW1's trunk puts in native VLAN 1, not 10.
    expect(gradeChallenge(wrongFix, c).solved).toBe(false);
  });

  it("NAT: roles alone are not enough, overload alone is not enough", () => {
    const c = CHALLENGES.find((x) => x.id === "missing-nat")!;
    const withR1 = (services: string[]) => ({ ...c.spec, devices: c.spec.devices.map((d) => (d.name === "R1" ? { ...d, services } : d)) });
    expect(gradeChallenge(withR1(["nat inside g0/0", "nat outside g0/1"]), c).solved).toBe(false);
    expect(gradeChallenge(withR1(["nat overload g0/1"]), c).solved).toBe(false);
    expect(gradeChallenge(withR1(["nat inside g0/0", "nat outside g0/1", "nat overload g0/1"]), c).solved).toBe(true);
  });

  it("reports bad service and port lines instead of throwing", () => {
    const c = CHALLENGES.find((x) => x.id === "missing-nat")!;
    const spec = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "R1" ? { ...d, services: ["nat sideways g0/0", "apply g0/0 in NOPE"] } : d)) };
    expect(buildNetwork(spec).problems).toHaveLength(2);
    const sw = { devices: [{ name: "S", kind: "switch" as const, x: 0, y: 0, ports: ["fa0/1 access x", "fa0/2 hub"] }], cables: [] };
    expect(buildNetwork(sw).problems).toHaveLength(2);
  });

  it("parses route lines", () => {
    expect(parseRouteLine("10.0.0.0/8 via 1.2.3.4")).toEqual({ prefix: "10.0.0.0/8", nextHop: "1.2.3.4" });
    expect(parseRouteLine("10.0.0.0/8 1.2.3.4")).toBeNull();
    expect(parseRouteLine("10.0.0.0 via 1.2.3.4")).toBeNull();
  });
});

describe("fix-the-network challenges 7-8 (DNS, duplicate IP)", () => {
  const byId = (id: string) => CHALLENGES.find((c) => c.id === id)!;

  it("wrong DNS: the address pings fine, only the lookup fails with a timeout", () => {
    const c = byId("wrong-dns");
    const g = gradeChallenge(c.spec, c);
    expect(g.results.map((r) => r.passed)).toEqual([true, false]);
    expect(g.results[1].detail).toMatch(/DNS timed out/);
    expect(lookupFrom(c.spec, "Laptop", "www.shop.example").dns?.kind).toBe("timeout");
  });

  it("wrong DNS: the right resolver answers 10.0.0.80, unknown names are NXDOMAIN", () => {
    const fixed = byId("wrong-dns").fix(byId("wrong-dns").spec);
    const l = lookupFrom(fixed, "Laptop", "WWW.shop.example");
    expect(l.dns).toMatchObject({ kind: "answer", ip: 0x0a000050 });
    expect(l.ping?.outcome.kind).toBe("reply");
    expect(lookupFrom(fixed, "Laptop", "nope.example").dns?.kind).toBe("nxdomain");
  });

  it("wrong DNS: a resolver address that is unused is still a bad config, not a crash", () => {
    const c = byId("wrong-dns");
    const bad = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "Laptop" ? { ...d, dns: "banana" } : d)) };
    expect(buildNetwork(bad).problems).toEqual(['Laptop: bad DNS server banana']);
  });

  it("duplicate IP: the ping still replies, but the ARP exchange shows two MACs", () => {
    const c = byId("duplicate-ip");
    const r = pingFrom(c.spec, "PC2", "192.168.1.10").result!;
    expect(r.trace.filter((e) => e.t === "conflict")).toHaveLength(1);
    const g = gradeChallenge(c.spec, c);
    expect(g.results[0].passed).toBe(false);
    expect(g.results[0].detail).toMatch(/Duplicate IP/);
    expect(g.results[1].passed).toBe(false);
  });

  it("duplicate IP: moving PC1 instead of PC3 also fixes it, and a clean network has no conflict event", () => {
    const c = byId("duplicate-ip");
    const alt = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "PC1" ? { ...d, ip: "192.168.1.30/24" } : d)) };
    const g = gradeChallenge(alt, c);
    expect(g.solved).toBe(true);
    expect(pingFrom(alt, "PC2", "192.168.1.30").result!.trace.some((e) => e.t === "conflict")).toBe(false);
  });
});

describe("MTU, DF and path MTU discovery (8.3d)", () => {
  const c = CHALLENGES.find((x) => x.id === "mtu-blackhole")!;
  const big = { size: 1500, df: true };
  it("small pings work, full-size DF pings time out silently behind the ICMP filter", () => {
    expect(pingFrom(c.spec, "PC1", "Server").result?.outcome.kind).toBe("reply");
    expect(pingFrom(c.spec, "PC1", "Server", big).result?.outcome.kind).toBe("timeout");
  });
  it("with ICMP allowed the sender is told MTU 1400 (RFC 1191)", () => {
    const fixed = c.fix(c.spec);
    const o = pingFrom(fixed, "PC1", "Server", big).result!.outcome;
    expect(o).toMatchObject({ kind: "unreachable", code: 4, mtu: 1400 });
    expect(pingFrom(fixed, "PC1", "Server", { ...big, pmtud: true }).result?.outcome.kind).toBe("reply");
  });
  it("lowering PC1's MTU to 1400 also fixes it, even with the filter in place", () => {
    const s = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "PC1" ? { ...d, mtu: 1400 } : d)) };
    expect(pingFrom(s, "PC1", "Server", { ...big, pmtud: true }).result?.outcome.kind).toBe("reply");
  });
  it("without DF the router fragments and the packet gets through", () => {
    expect(pingFrom(c.spec, "PC1", "Server", { size: 1500 }).result?.outcome.kind).toBe("reply");
  });
  it("a bad MTU is reported, not thrown", () => {
    const s = { ...c.spec, devices: c.spec.devices.map((d) => (d.name === "PC1" ? { ...d, mtu: 10 } : d)) };
    expect(buildNetwork(s).problems[0]).toMatch(/bad MTU/);
  });
});

describe("native VLAN, DHCP relay and asymmetric firewall challenges (8.3e)", () => {
  const byId = (id: string) => CHALLENGES.find((c) => c.id === id)!;
  const patch = (c: (typeof CHALLENGES)[number], name: string, p: object) => ({ ...c.spec, devices: c.spec.devices.map((d) => (d.name === name ? { ...d, ...p } : d)) });

  it("ships all twelve challenges", () => {
    expect(CHALLENGES).toHaveLength(12);
  });

  it("native VLAN mismatch leaks VLAN 10 into VLAN 1; any matching native VLAN fixes it", () => {
    const c = byId("native-vlan");
    expect(gradeChallenge(c.spec, c).results.map((r) => r.passed)).toEqual([false, false, false]);
    const both99 = { ...c.spec, devices: c.spec.devices.map((d) => (d.kind === "switch" ? { ...d, ports: d.ports!.map((l) => l.replace(/trunk.*/, "trunk native 99")) } : d)) };
    expect(buildNetwork(both99).problems).toEqual([]);
    expect(gradeChallenge(both99, c).solved).toBe(true);
    expect(buildNetwork(patch(c, "SW1", { ports: ["fa0/8 trunk native 5000"] })).problems).toHaveLength(1);
    expect(buildNetwork(patch(c, "SW1", { ports: ["fa0/8 trunk nonsense"] })).problems).toHaveLength(1);
  });

  it("without a relay the clients get no address; with it they lease from the pool picked by giaddr", () => {
    const c = byId("dhcp-relay");
    expect(pingFrom(c.spec, "PC1", "DHCP").error).toContain("no DHCP offer");
    const { net } = buildNetwork(c.fix(c.spec));
    expect(["PC1", "PC2"].map((n) => net.devices.get(n)!.ifaces[0].ip! & 255)).toEqual([2, 3]); // .1 is the gateway, then lowest free
    // The relay must be on the client-facing interface and point at the server.
    expect(gradeChallenge(patch(c, "R1", { services: ["helper g0/1 10.0.0.5"] }), c).solved).toBe(false);
    expect(gradeChallenge(patch(c, "R1", { services: ["helper g0/0 10.0.0.9"] }), c).solved).toBe(false);
    expect(buildNetwork(patch(c, "R1", { services: ["helper g0/0 nowhere"] })).problems).toHaveLength(1);
    expect(buildNetwork(patch(c, "DHCP", { dhcpPools: ["OFFICE 192.168.1.0/24"] })).problems).toHaveLength(1);
  });

  it("stateful firewalls drop a reply that returns on the other path", () => {
    const c = byId("asymmetric-firewall");
    const r = pingFrom(c.spec, "PC1", "Server").result!;
    expect(r.outcome.kind).toBe("timeout");
    expect(r.trace.some((e) => e.t === "drop" && e.device === "FW-B" && e.reason.includes("no session"))).toBe(true);
    // Moving the forward path onto FW-B is just as symmetric.
    expect(gradeChallenge(patch(c, "R1", { routes: ["10.0.0.0/24 via 172.16.3.2"] }), c).solved).toBe(true);
  });

  it("removing inspection is not a fix: the server could then start a connection", () => {
    const c = byId("asymmetric-firewall");
    expect(gradeChallenge(patch(c, "FW-B", { services: [] }), c).results.map((r) => r.passed)).toEqual([true, false]);
  });
});
