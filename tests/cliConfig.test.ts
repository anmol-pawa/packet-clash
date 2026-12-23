import { describe, expect, it } from "vitest";
import { execute, openSession, prompt, type Session } from "@/lib/net/cli/session";
import { formatVlanList } from "@/lib/net/cli/show";
import { ping } from "@/lib/net/sim/l3";
import { buildNetwork, type TopoSpec } from "@/lib/net/sim/topology";

/** Two LANs behind two routers with nothing configured on the routers or the switch VLANs. */
const SPEC: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 0, y: 0, ip: "192.168.10.10/24", gateway: "192.168.10.1" },
    { name: "PC2", kind: "host", x: 0, y: 0, ip: "10.0.20.10/24", gateway: "10.0.20.1" },
    { name: "PC3", kind: "host", x: 0, y: 0, ip: "192.168.10.11/24", gateway: "192.168.10.1" },
    { name: "SW1", kind: "switch", x: 0, y: 0 },
    { name: "SW2", kind: "switch", x: 0, y: 0 },
    { name: "R1", kind: "router", x: 0, y: 0 },
    { name: "R2", kind: "router", x: 0, y: 0 },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["PC3:eth0", "SW2:fa0/1"], ["SW1:fa0/8", "SW2:fa0/8"], ["R1:g0/0", "SW1:fa0/2"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "PC2:eth0"]],
};

const run = (s: Session, ...lines: string[]) => lines.reduce((acc, l) => execute(acc.session, l), { session: s, output: [] as string[] });
const enter = (s: Session, name: string): Session => run(openSession(s.net, name), "enable", "configure terminal").session;
const start = (name: string): Session => enter(openSession(buildNetwork(SPEC).net, "R1"), name);
const pings = (s: Session, from: string, to: string) => ping(structuredClone(s.net), from, to).outcome.kind;
const show = (s: Session, line: string) => run(s, `do ${line}`).output;

function routed(): Session {
  let s = run(start("R1"), "int g0/0", "ip address 192.168.10.1 255.255.255.0", "int g0/1", "ip add 172.16.0.1 255.255.255.252", "ip route 10.0.20.0 255.255.255.0 172.16.0.2").session;
  s = run(enter(s, "R2"), "int g0/0", "ip address 172.16.0.2 255.255.255.252", "int g0/1", "ip address 10.0.20.1 255.255.255.0", "ip route 192.168.10.0 255.255.255.0 172.16.0.1").session;
  return s;
}

describe("addresses and static routes", () => {
  it("builds a routed network from the CLI alone", () => {
    expect(pings(start("R1"), "PC1", "10.0.20.10")).not.toBe("reply");
    const s = routed();
    expect(pings(s, "PC1", "10.0.20.10")).toBe("reply");
    expect(pings(s, "PC2", "192.168.10.10")).toBe("reply");
  });
  it("leaves the session it was given untouched", () => {
    const s = run(start("R1"), "int g0/0").session;
    execute(s, "ip address 192.168.10.1 255.255.255.0");
    expect(s.net.devices.get("R1")!.ifaces[0].ip).toBeUndefined();
  });
  it("drops back to global config when a global command is typed on an interface", () => {
    const s = run(start("R1"), "int g0/0", "ip route 10.0.0.0 255.0.0.0 192.168.10.2").session;
    expect(prompt(s)).toBe("R1(config)#");
    expect(s.net.devices.get("R1")!.statics).toHaveLength(1);
  });
  it("refuses network, broadcast, multicast, bad-mask and overlapping addresses", () => {
    const s = run(start("R1"), "int g0/0", "ip address 10.1.1.1 255.255.255.0", "int g0/1").session;
    const cases: [string, RegExp][] = [
      ["10.2.0.0 255.255.255.0", /Bad mask \/24 for address 10\.2\.0\.0/],
      ["10.2.0.255 255.255.255.0", /Bad mask \/24/],
      ["224.0.0.5 255.255.255.0", /Not a valid host address/],
      ["10.2.0.1 255.0.255.0", /Invalid mask/],
      ["10.1.1.130 255.255.255.128", /overlaps with GigabitEthernet0\/0/],
    ];
    for (const [a, why] of cases) {
      const r = run(s, `ip address ${a}`);
      expect(r.output.join()).toMatch(why);
      expect(r.session.net.devices.get("R1")!.ifaces[1].ip).toBeUndefined();
    }
    // A /31 point-to-point link (RFC 3021) may use both of its addresses.
    expect(run(s, "ip address 10.3.0.0 255.255.255.254").output).toEqual([]);
  });
  it("shuts and re-enables an interface, and removes its address", () => {
    const s = enter(routed(), "R1");
    const down = run(s, "int g0/1", "shutdown").session;
    expect(show(down, "show ip int brief")[2]).toMatch(/administratively down/);
    expect(pings(down, "PC1", "10.0.20.10")).not.toBe("reply");
    const up = run(down, "no shut").session;
    expect(pings(up, "PC1", "10.0.20.10")).toBe("reply");
    expect(run(up, "no ip address").session.net.devices.get("R1")!.ifaces[1].ip).toBeUndefined();
  });
  it("installs a floating static only when the primary is gone", () => {
    const s = run(enter(routed(), "R1"), "ip route 10.0.20.0 255.255.255.0 192.168.10.2 200").session;
    expect(show(s, "show ip route").join("\n")).toContain("[1/0] via 172.16.0.2");
    expect(show(s, "show ip route").join("\n")).not.toContain("[200/0]");
    expect(show(s, "show run")).toContain("ip route 10.0.20.0 255.255.255.0 192.168.10.2 200");
    const failed = run(s, "int g0/1", "shutdown").session;
    expect(show(failed, "show ip route").join("\n")).toContain("10.0.20.0/24 [200/0] via 192.168.10.2");
  });
  it("removes routes and checks the mask", () => {
    const s = enter(routed(), "R1");
    expect(run(s, "ip route 10.0.20.5 255.255.255.0 172.16.0.2").output).toEqual(["%Inconsistent address and mask"]);
    expect(run(s, "ip route 10.9.0.0 255.255.0.0 172.16.0.1").output.join()).toMatch(/this router/);
    expect(run(s, "no ip route 10.9.0.0 255.255.0.0").output).toEqual(["%No matching route to delete"]);
    const gone = run(s, "no ip route 10.0.20.0 255.255.255.0").session;
    expect(gone.net.devices.get("R1")!.statics).toHaveLength(0);
    expect(pings(gone, "PC1", "10.0.20.10")).not.toBe("reply");
  });
  it("sets and clears a helper address", () => {
    const s = run(start("R1"), "int g0/0", "ip helper-address 10.0.9.9").session;
    expect(show(s, "show run")).toContain(" ip helper-address 10.0.9.9");
    expect(show(run(s, "no ip helper-address").session, "show run").join()).not.toContain("helper");
  });
  it("offers help with argument hints", () => {
    expect(run(start("R1"), "ip route ?").output.join()).toContain("A.B.C.D");
    expect(run(start("R1"), "ip route 10.0.0.0 255.0.0.0 1.1.1.1 ?").output.join("\n")).toMatch(/<1-255>[\s\S]*<cr>/);
    expect(run(start("R1"), "ip route 10.0.0.0 255.0.0.0").output).toEqual(["% Incomplete command."]);
  });
});

describe("VLANs and trunks", () => {
  const vlans = (): Session => {
    let s = run(start("SW1"), "vlan 10", "name STAFF", "int fa0/1", "switchport mode access", "switchport access vlan 10", "int fa0/8", "switchport mode trunk").session;
    s = run(enter(s, "SW2"), "int fa0/1", "switchport access vlan 10", "int fa0/8", "switchport mode trunk").session;
    return s;
  };

  it("carries a VLAN across a trunk and isolates other VLANs", () => {
    expect(pings(start("SW1"), "PC1", "192.168.10.11")).toBe("reply");
    expect(pings(vlans(), "PC1", "192.168.10.11")).toBe("reply");
    const moved = run(enter(vlans(), "SW2"), "int fa0/1", "switchport access vlan 20").session;
    expect(pings(moved, "PC1", "192.168.10.11")).not.toBe("reply");
  });
  it("creates a missing access VLAN and keeps VLANs that lose their ports", () => {
    const r = run(start("SW1"), "int fa0/1", "switchport access vlan 30");
    expect(r.output).toEqual(["% Access VLAN does not exist. Creating vlan 30"]);
    const s = run(r.session, "no switchport access vlan").session;
    expect(show(s, "show vlan brief").join("\n")).toMatch(/30 +VLAN0030 +active *$/m);
  });
  it("names VLANs and refuses reserved ones", () => {
    const s = vlans();
    expect(show(enter(s, "SW1"), "show vlan brief").join("\n")).toMatch(/10 +STAFF +active +Fa0\/1/);
    expect(show(enter(s, "SW1"), "show run")).toContain(" name STAFF");
    expect(run(start("SW1"), "vlan 1002").output.join()).toMatch(/reserved/);
    expect(run(start("SW1"), "vlan 1", "name x").output.join()).toMatch(/Default VLAN 1/);
    expect(prompt(run(start("SW1"), "vlan 10").session)).toBe("SW1(config-vlan)#");
  });
  it("edits the allowed list with add, remove, none and all", () => {
    const trunk = run(enter(vlans(), "SW1"), "int fa0/8").session;
    const only20 = run(trunk, "switchport trunk allowed vlan 20").session;
    expect(pings(only20, "PC1", "192.168.10.11")).not.toBe("reply");
    const added = run(only20, "switchport trunk allowed vlan add 10-12").session;
    expect(pings(added, "PC1", "192.168.10.11")).toBe("reply");
    expect(show(added, "show run")).toContain(" switchport trunk allowed vlan 10-12,20");
    expect(show(run(added, "switchport trunk allowed vlan remove 10,11,12,20").session, "show run")).toContain(" switchport trunk allowed vlan none");
    expect(show(run(trunk, "switchport trunk allowed vlan remove 10").session, "show run")).toContain(" switchport trunk allowed vlan 1-9,11-4094");
    expect(show(run(added, "switchport trunk allowed vlan all").session, "show run").join()).not.toContain("allowed");
  });
  it("shows a native VLAN mismatch leaking traffic between VLANs", () => {
    let s = run(start("SW1"), "int fa0/1", "switchport access vlan 10", "int fa0/8", "switchport mode trunk", "switchport trunk native vlan 10").session;
    s = run(enter(s, "SW2"), "int fa0/1", "switchport access vlan 20", "int fa0/8", "switchport mode trunk", "switchport trunk native vlan 20").session;
    expect(pings(s, "PC1", "192.168.10.11")).toBe("reply");
  });
  it("keeps trunk settings while the port is in access mode", () => {
    const s = run(start("SW1"), "int fa0/8", "switchport trunk native vlan 99").session;
    expect(s.net.devices.get("SW1")!.ifaces[7].mode).toEqual({ kind: "access", vlan: 1 });
    expect(run(s, "switchport mode trunk").session.net.devices.get("SW1")!.ifaces[7].mode).toEqual({ kind: "trunk", native: 99, allowed: "all" });
  });
  it("does not offer router commands on a switch or the reverse", () => {
    expect(run(start("SW1"), "int fa0/1", "ip address 1.1.1.1 255.0.0.0").output.join()).toMatch(/Invalid input/);
    expect(run(start("R1"), "vlan 10").output.join()).toMatch(/Invalid input/);
  });
  it("formats VLAN lists", () => {
    expect(formatVlanList([3, 1, 2, 7, 9, 8, 20, 21])).toBe("1-3,7-9,20,21");
    expect(formatVlanList([])).toBe("none");
  });
});
