import { describe, expect, it } from "vitest";
import { execute, openSession, prompt, type Session } from "@/lib/net/cli/session";
import { ping } from "@/lib/net/sim/l3";
import { buildNetwork, type TopoSpec } from "@/lib/net/sim/topology";

/** Two inside hosts, one router, one server on the far side. The server has no route back to 192.168.1.0/24. */
const SPEC: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 0, y: 0, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "PC2", kind: "host", x: 0, y: 0, ip: "192.168.1.20/24", gateway: "192.168.1.1" },
    { name: "SW1", kind: "switch", x: 0, y: 0 },
    { name: "R1", kind: "router", x: 0, y: 0, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "203.0.113.1/24" } },
    { name: "SRV", kind: "host", x: 0, y: 0, ip: "203.0.113.50/24" },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["R1:g0/0", "SW1:fa0/3"], ["R1:g0/1", "SRV:eth0"]],
};

const run = (s: Session, ...lines: string[]) => lines.reduce((acc, l) => execute(acc.session, l), { session: s, output: [] as string[] });
const start = (): Session => run(openSession(buildNetwork(SPEC).net, "R1"), "enable", "conf t").session;
const pings = (s: Session, from: string, to = "203.0.113.50") => ping(structuredClone(s.net), from, to).outcome.kind;
const show = (s: Session, line: string) => run(s, `do ${line}`).output;
const router = (s: Session) => s.net.devices.get("R1")!;

const withPat = (...acl: string[]) => run(start(), ...acl, "int g0/0", "ip nat inside", "int g0/1", "ip nat outside", "exit", "ip nat inside source list 1 interface g0/1 overload").session;

describe("NAT", () => {
  it("translates only what the source list permits", () => {
    expect(pings(start(), "PC1")).not.toBe("reply");
    const all = withPat("access-list 1 permit 192.168.1.0 0.0.0.255");
    expect(pings(all, "PC1")).toBe("reply");
    expect(pings(all, "PC2")).toBe("reply");
    const one = withPat("access-list 1 permit host 192.168.1.10");
    expect(pings(one, "PC1")).toBe("reply");
    expect(pings(one, "PC2")).not.toBe("reply");
  });
  it("translates nothing when the list does not exist", () => expect(pings(withPat(), "PC1")).not.toBe("reply"));
  it("shows translations, giving a colliding ping id a new port", () => {
    const s = withPat("access-list 1 permit 192.168.1.0 0.0.0.255");
    ping(s.net, "PC1", "203.0.113.50");
    ping(s.net, "PC2", "203.0.113.50");
    const out = show(s, "show ip nat translations");
    expect(out[0]).toMatch(/^Pro +Inside global +Inside local +Outside local +Outside global$/);
    expect(out[1].split(/ +/)).toEqual(["icmp", "203.0.113.1:1", "192.168.1.10:1", "203.0.113.50:1", "203.0.113.50:1"]);
    expect(out[2].split(/ +/)).toEqual(["icmp", "203.0.113.1:1024", "192.168.1.20:1", "203.0.113.50:1", "203.0.113.50:1024"]);
  });
  it("maps a server statically and removes the mapping", () => {
    const s = run(start(), "int g0/0", "ip nat inside", "int g0/1", "ip nat outside", "ip nat inside source static 192.168.1.10 203.0.113.9").session;
    expect(pings(s, "PC1")).toBe("reply");
    expect(show(s, "show ip nat trans")[1].split(/ +/)).toEqual(["---", "203.0.113.9", "192.168.1.10", "---", "---"]);
    expect(run(s, "ip nat inside source static 192.168.1.20 203.0.113.9").output.join()).toMatch(/already exists/);
    const gone = run(s, "no ip nat inside source static 192.168.1.10 203.0.113.9").session;
    expect(pings(gone, "PC1")).not.toBe("reply");
  });
  it("removes PAT and interface roles", () => {
    const s = withPat("access-list 1 permit any");
    expect(show(s, "show run")).toContain("ip nat inside source list 1 interface GigabitEthernet0/1 overload");
    expect(show(s, "show run").join()).not.toContain("NAT-INSIDE");
    const gone = run(s, "no ip nat inside source list 1 interface g0/1 overload", "int g0/0", "no ip nat inside").session;
    expect(router(gone).nat?.overload).toBeUndefined();
    expect(router(gone).ifaces[0].nat).toBeUndefined();
  });
});

describe("access lists", () => {
  const applied = (s: Session) => run(s, "int g0/0", "ip access-group FILTER in").session;
  const named = (): Session => run(start(), "ip route 0.0.0.0 0.0.0.0 203.0.113.50", "ip access-list extended FILTER", "deny icmp host 192.168.1.10 any", "permit ip any any").session;
  /** A target on the router itself, so no return route is needed. */
  const gw = "203.0.113.1";

  it("enters nacl mode and filters on the applied interface", () => {
    const s = named();
    expect(prompt(s)).toBe("R1(config-ext-nacl)#");
    const on = applied(s);
    expect(pings(on, "PC1", gw)).toBe("unreachable");
    expect(pings(on, "PC2", gw)).toBe("reply");
    expect(pings(run(on, "int g0/0", "no ip access-group FILTER in").session, "PC1", gw)).toBe("reply");
  });
  it("orders lines by sequence number and removes by number", () => {
    const s = run(applied(named()), "ip access-list extended FILTER", "5 permit icmp host 192.168.1.10 host 203.0.113.1").session;
    expect(pings(s, "PC1", gw)).toBe("reply");
    expect(show(s, "show access-lists")).toEqual([
      "Extended IP access list FILTER",
      "    5 permit icmp host 192.168.1.10 host 203.0.113.1",
      "    10 deny icmp host 192.168.1.10 any",
      "    20 permit ip any any",
    ]);
    expect(run(s, "10 permit ip any any").output).toEqual(["% Duplicate sequence number"]);
    const cut = run(s, "no 5").session;
    expect(pings(cut, "PC1", gw)).toBe("unreachable");
    expect(show(cut, "show ip access-lists")[1]).toBe("    10 deny icmp host 192.168.1.10 any");
    expect(show(run(cut, "no deny icmp host 192.168.1.10 any").session, "show access-lists")).toHaveLength(2);
  });
  it("applies the implicit deny, but an empty or missing list filters nothing", () => {
    const only = run(start(), "access-list 10 deny 192.168.1.10", "int g0/0", "ip access-group 10 in").session;
    expect(pings(only, "PC1", gw)).toBe("unreachable");
    expect(pings(only, "PC2", gw)).toBe("unreachable");
    expect(pings(run(only, "no access-list 10").session, "PC2", gw)).toBe("reply");
    const empty = run(start(), "ip access-list extended FILTER", "exit", "int g0/0", "ip access-group FILTER in").session;
    expect(pings(empty, "PC1", gw)).toBe("reply");
  });
  it("writes numbered and standard lists the IOS way", () => {
    const s = run(start(), "access-list 10 permit 192.168.1.0 0.0.0.255", "access-list 110 deny tcp any host 203.0.113.50 eq 80").session;
    expect(show(s, "show access-lists")).toEqual([
      "Standard IP access list 10",
      "    10 permit 192.168.1.0, wildcard bits 0.0.0.255",
      "Extended IP access list 110",
      "    10 deny tcp any host 203.0.113.50 eq www",
    ]);
    expect(show(s, "show run")).toContain("access-list 10 permit 192.168.1.0 0.0.0.255");
  });
  it("rejects lines that do not fit the list's kind", () => {
    for (const bad of ["access-list 10 permit ip any any", "access-list 110 permit any", "access-list 200 permit any"]) expect(run(start(), bad).output.join()).toMatch(/Invalid input/);
    expect(run(start(), "ip access-list standard 150").output.join()).toMatch(/cannot be used/);
    expect(run(start(), "ip access-list standard A", "permit tcp any any").output.join()).toMatch(/Invalid input/);
    expect(run(start(), "ip access-list standard A", "exit", "ip access-list extended A").output.join()).toMatch(/cannot be used/);
  });
  it("falls back to global commands and removes named lists", () => {
    const s = run(named(), "no ip access-list extended FILTER").session;
    expect(prompt(s)).toBe("R1(config)#");
    expect(router(s).acls?.has("FILTER")).toBe(false);
  });
  it("offers no router security commands on a switch", () => {
    const sw = run(openSession(buildNetwork(SPEC).net, "SW1"), "enable", "conf t").session;
    expect(run(sw, "access-list 1 permit any").output.join()).toMatch(/Invalid input/);
    expect(run(sw, "do show access-lists").output.join()).toMatch(/Invalid input/);
  });
});
