import { describe, expect, it } from "vitest";
import { execute, openSession, prompt, type Session } from "@/lib/net/cli/session";
import { ping, traceroute } from "@/lib/net/sim/l3";
import { ospfNeighbors } from "@/lib/net/sim/ospf";
import { formatIp } from "@/lib/net/ipv4";
import { buildNetwork, type TopoSpec } from "@/lib/net/sim/topology";

const host = (name: string, ip: string, gateway: string) => ({ name, kind: "host" as const, x: 0, y: 0, ip, gateway });
const box = (name: string, kind: "router" | "switch") => ({ name, kind, x: 0, y: 0 });

/** A triangle of routers with a LAN on R1 and R3. */
const TRIANGLE: TopoSpec = {
  devices: [
    host("PC1", "192.168.1.10/24", "192.168.1.1"), host("PC3", "192.168.3.10/24", "192.168.3.1"),
    box("R1", "router"), box("R2", "router"), box("R3", "router"),
  ],
  cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "R3:g0/0"], ["R1:g0/2", "R3:g0/2"], ["PC3:eth0", "R3:g0/1"]],
};

const run = (s: Session, ...lines: string[]) => lines.reduce((acc, l) => execute(acc.session, l), { session: s, output: [] as string[] });
const on = (s: Session, name: string, ...lines: string[]): Session => run(openSession(s.net, name), "enable", "configure terminal", ...lines).session;
const show = (s: Session, name: string, line: string) => run(openSession(s.net, name), "enable", line).output;
const pings = (s: Session, from: string, to: string) => ping(structuredClone(s.net), from, to).outcome.kind;
const O = (s: Session, name: string) => show(s, name, "show ip route").filter((l) => l.startsWith("O") || l.startsWith("  "));

const addr = (i: string, a: string, mask = "255.255.255.0") => [`int ${i}`, `ip address ${a} ${mask}`];
const OSPF = ["router ospf 1", "network 0.0.0.0 255.255.255.255 area 0"];

function addressed(): Session {
  let s = openSession(buildNetwork(TRIANGLE).net, "R1");
  s = on(s, "R1", ...addr("g0/0", "192.168.1.1"), ...addr("g0/1", "10.0.12.1"), ...addr("g0/2", "10.0.13.1"));
  s = on(s, "R2", ...addr("g0/0", "10.0.12.2"), ...addr("g0/1", "10.0.23.2"));
  return on(s, "R3", ...addr("g0/0", "10.0.23.3"), ...addr("g0/1", "192.168.3.1"), ...addr("g0/2", "10.0.13.3"));
}
const converged = (): Session => ["R1", "R2", "R3"].reduce((s, r) => on(s, r, ...OSPF), addressed());

describe("OSPF neighbours and routes", () => {
  it("needs OSPF before the far LAN is reachable", () => {
    expect(pings(addressed(), "PC1", "192.168.3.10")).not.toBe("reply");
    const s = converged();
    expect(pings(s, "PC1", "192.168.3.10")).toBe("reply");
    expect(pings(s, "PC3", "192.168.1.10")).toBe("reply");
  });
  it("installs the lowest-cost path, adding outgoing interface costs, with AD 110", () => {
    // Gigabit cost is 1: R1 -> R3 (1) + R3's LAN (1) = 2.
    expect(O(converged(), "R1")).toContain("O        192.168.3.0/24 [110/2] via 10.0.13.3, GigabitEthernet0/2");
  });
  it("lists both next hops for equal-cost paths", () => {
    // 10.0.23.0/24 is cost 2 through R2 or through R3.
    expect(O(converged(), "R1").join("\n")).toMatch(/10\.0\.23\.0\/24 \[110\/2\] via 10\.0\.12\.2, GigabitEthernet0\/1\n +\[110\/2\] via 10\.0\.13\.3, GigabitEthernet0\/2/);
  });
  it("reroutes when a cost is raised or a link is shut", () => {
    const costly = on(converged(), "R1", "int g0/2", "ip ospf cost 10");
    expect(O(costly, "R1")).toContain("O        192.168.3.0/24 [110/3] via 10.0.12.2, GigabitEthernet0/1");
    const hops = traceroute(structuredClone(costly.net), "PC1", "192.168.3.10").hops.map((h) => formatIp(h.from!));
    expect(hops).toEqual(["192.168.1.1", "10.0.12.2", "10.0.23.3", "192.168.3.10"]);
    const cut = on(converged(), "R3", "int g0/2", "shutdown");
    expect(O(cut, "R1")).toContain("O        192.168.3.0/24 [110/3] via 10.0.12.2, GigabitEthernet0/1");
    expect(pings(cut, "PC1", "192.168.3.10")).toBe("reply");
  });
  it("shows FULL neighbours with the higher router ID as DR", () => {
    const rows = show(converged(), "R1", "show ip ospf neighbor");
    // Automatic router IDs are each router's highest address: R2 = 10.0.23.2, R3 = 192.168.3.1.
    expect(rows[1]).toMatch(/^10\.0\.23\.2 +1 +FULL\/BDR +10\.0\.12\.2 +GigabitEthernet0\/1$/);
    expect(rows[2]).toMatch(/^192\.168\.3\.1 +1 +FULL\/DR +10\.0\.13\.3 +GigabitEthernet0\/2$/);
    const renamed = on(converged(), "R2", "router ospf 1", "router-id 223.0.0.2");
    expect(show(renamed, "R1", "show ip ospf neighbor")[1]).toMatch(/^223\.0\.0\.2 +1 +FULL\/DR /);
  });
  it("prefers a static route, and keeps a floating static as the backup", () => {
    const floating = on(converged(), "R1", "ip route 192.168.3.0 255.255.255.0 10.0.12.2 200");
    expect(O(floating, "R1").join()).toContain("[110/2]");
    expect(show(floating, "R1", "show ip route").join()).not.toContain("[200/0]");
    const gone = on(floating, "R1", "no router ospf 1");
    expect(show(gone, "R1", "show ip route").join()).toContain("[200/0] via 10.0.12.2");
    const primary = on(converged(), "R1", "ip route 192.168.3.0 255.255.255.0 10.0.12.2");
    expect(show(primary, "R1", "show ip route").join()).toContain("S        192.168.3.0/24 [1/0] via 10.0.12.2");
  });
});

describe("what stops an adjacency", () => {
  const neighbours = (s: Session, r = "R1") => ospfNeighbors(s.net, r).map((n) => n.device);
  it("passive-interface silences hellos but still advertises the subnet", () => {
    const lan = on(converged(), "R3", "router ospf 1", "passive-interface g0/1");
    expect(O(lan, "R1").join()).toContain("192.168.3.0/24");
    const wan = on(converged(), "R1", "router ospf 1", "passive-interface g0/2");
    expect(neighbours(wan)).toEqual(["R2"]);
    expect(neighbours(wan, "R3")).toEqual(["R2"]);
    const all = on(converged(), "R1", "router ospf 1", "passive-interface default");
    expect(neighbours(all)).toEqual([]);
    expect(neighbours(on(all, "R1", "router ospf 1", "no passive-interface g0/1"))).toEqual(["R2"]);
  });
  it("a network statement that misses the interface", () => {
    const s = on(converged(), "R3", "router ospf 1", "no network 0.0.0.0 255.255.255.255 area 0", "network 10.0.23.0 0.0.0.255 area 0");
    expect(neighbours(s)).toEqual(["R2"]);
    expect(O(s, "R1").join()).not.toContain("192.168.3.0");
  });
  it("mismatched masks and duplicate router IDs", () => {
    const mask = on(converged(), "R2", "int g0/0", "ip address 10.0.12.2 255.255.255.128");
    expect(neighbours(mask)).toEqual(["R3"]);
    let dup = on(converged(), "R1", "router ospf 1", "router-id 1.1.1.1");
    dup = on(dup, "R2", "router ospf 1", "router-id 1.1.1.1");
    expect(neighbours(dup)).toEqual(["R3"]);
  });
  it("an MTU mismatch stalls the adjacency and no routes use the link", () => {
    const s = converged();
    s.net.devices.get("R3")!.ifaces[2].mtu = 1400;
    const t = on(s, "R1", "int g0/0", "no shutdown");
    expect(show(t, "R1", "show ip ospf neighbor").join("\n")).toMatch(/EXCHANGE\/DR +10\.0\.13\.3/);
    expect(show(t, "R3", "show ip ospf neighbor").join("\n")).toMatch(/EXSTART\/DROTHER|EXSTART\/BDR/);
    expect(O(t, "R1")).toContain("O        192.168.3.0/24 [110/3] via 10.0.12.2, GigabitEthernet0/1");
  });
});

describe("a shared segment behind switches", () => {
  const LAN: TopoSpec = {
    devices: [box("SW1", "switch"), box("SW2", "switch"), box("R1", "router"), box("R2", "router"), box("R3", "router"), box("R4", "router")],
    cables: [["R1:g0/0", "SW1:fa0/1"], ["R2:g0/0", "SW1:fa0/2"], ["R3:g0/0", "SW2:fa0/1"], ["R4:g0/0", "SW2:fa0/2"], ["SW1:fa0/8", "SW2:fa0/8"]],
  };
  const lan = (): Session => [1, 2, 3, 4].reduce((s, i) => on(s, `R${i}`, ...addr("g0/0", `10.0.0.${i}`), ...OSPF), openSession(buildNetwork(LAN).net, "R1"));
  it("elects one DR and one BDR, and leaves the DROTHER pair at 2WAY", () => {
    expect(ospfNeighbors(lan().net, "R1").map((n) => `${n.device} ${n.state}/${n.role}`)).toEqual(["R2 2WAY/DROTHER", "R3 FULL/BDR", "R4 FULL/DR"]);
  });
  it("follows VLAN membership across the switches", () => {
    const s = on(lan(), "SW2", "int fa0/1", "switchport access vlan 20");
    expect(ospfNeighbors(s.net, "R1").map((n) => n.device)).toEqual(["R2", "R4"]);
    expect(ospfNeighbors(s.net, "R3")).toEqual([]);
  });
});

describe("router configuration mode", () => {
  it("has its own prompt, help and running-config block", () => {
    const s = on(addressed(), "R1", "router ospf 7");
    expect(prompt(s)).toBe("R1(config-router)#");
    expect(run(s, "?").output.join("\n")).toMatch(/passive-interface/);
    const done = run(s, "router-id 1.1.1.1", "netw 10.0.12.9 0.0.0.255 area 0", "passive-int g0/0", "int g0/1", "ip ospf cost 5").session;
    const config = show(done, "R1", "show run");
    for (const line of ["router ospf 7", " router-id 1.1.1.1", " passive-interface GigabitEthernet0/0", " network 10.0.12.0 0.0.0.255 area 0", " ip ospf cost 5"]) expect(config).toContain(line);
  });
  it("refuses other areas and a second process", () => {
    const s = on(addressed(), "R1", "router ospf 1");
    expect(run(s, "network 10.0.0.0 0.255.255.255 area 1").output[0]).toMatch(/single-area/);
    expect(run(s, "exit", "router ospf 2").output[0]).toMatch(/one OSPF process/);
  });
});
