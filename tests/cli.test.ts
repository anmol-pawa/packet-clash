import { describe, expect, it } from "vitest";
import { parseAclLine } from "@/lib/net/acl";
import { execute, openSession, prompt, type Session } from "@/lib/net/cli/session";
import { ping } from "@/lib/net/sim/l3";
import { buildNetwork, type TopoSpec } from "@/lib/net/sim/topology";

const SPEC: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 0, y: 0, ip: "192.168.10.10/24", gateway: "192.168.10.1" },
    { name: "PC2", kind: "host", x: 0, y: 0, ip: "10.0.20.10/24", gateway: "10.0.20.1" },
    { name: "SW1", kind: "switch", x: 0, y: 0, ports: ["fa0/1 access 10", "fa0/2 access 10", "fa0/8 trunk native 99 allowed 10,20"] },
    {
      name: "R1", kind: "router", x: 0, y: 0,
      ifaceIps: { "g0/0": "192.168.10.1/24", "g0/1": "172.16.0.1/30" },
      routes: ["10.0.20.0/24 via 172.16.0.2", "0.0.0.0/0 via 172.16.0.2", "10.9.0.0/16 via 203.0.113.1"],
      services: ["acl GUARD: deny icmp host 192.168.10.99 any", "acl GUARD: permit ip any any", "apply g0/0 in GUARD", "nat inside g0/0", "nat outside g0/1", "nat overload g0/1"],
    },
    { name: "R2", kind: "router", x: 0, y: 0, ifaceIps: { "g0/0": "172.16.0.2/30", "g0/1": "10.0.20.1/24" } },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["R1:g0/0", "SW1:fa0/2"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "PC2:eth0"]],
};

const net = () => buildNetwork(SPEC).net;
const run = (s: Session, ...lines: string[]) => lines.reduce((acc, l) => execute(acc.session, l), { session: s, output: [] as string[] });
const priv = (name: string, n = net()) => run(openSession(n, name), "enable").session;

describe("modes and prompts", () => {
  it("walks user > privileged > config > interface and back", () => {
    let s = openSession(net(), "R1");
    const seen = [prompt(s)];
    for (const line of ["enable", "configure terminal", "interface g0/1", "exit", "interface GigabitEthernet0/0", "end", "disable"]) {
      s = execute(s, line).session;
      seen.push(prompt(s));
    }
    expect(seen).toEqual(["R1>", "R1#", "R1(config)#", "R1(config-if)#", "R1(config)#", "R1(config-if)#", "R1#", "R1>"]);
  });
  it("remembers the interface and allows switching straight to another", () => {
    const s = run(priv("R1"), "conf t", "int gi 0/1").session;
    expect(s.iface).toBe("g0/1");
    expect(run(s, "int g0/2").session.iface).toBe("g0/2");
    expect(run(s, "exit").session.iface).toBeUndefined();
  });
  it("does not mutate the session it was given", () => {
    const s = openSession(net(), "R1");
    execute(s, "enable");
    expect(s.mode).toBe("user");
  });
  it("gives hosts no CLI", () => expect(() => openSession(net(), "PC1")).toThrow(/host/));
});

describe("parsing", () => {
  const s = () => openSession(net(), "R1");
  it("accepts unique prefixes in any case", () => {
    expect(run(s(), "EN").session.mode).toBe("priv");
    expect(run(priv("R1"), "conf t").session.mode).toBe("config");
    const long = run(priv("R1"), "show ip interface brief").output;
    expect(run(priv("R1"), "sh ip int br").output).toEqual(long);
  });
  it("reports ambiguous and incomplete commands", () => {
    expect(run(s(), "e").output).toEqual(['% Ambiguous command:  "e"']);
    expect(run(priv("R1"), "show ip").output).toEqual(["% Incomplete command."]);
  });
  it("points the marker at the first bad word, counting the prompt", () => {
    const out = run(s(), "show ip bogus").output;
    expect(out[0].indexOf("^")).toBe("R1>".length + "show ip ".length);
    expect(out[1]).toBe("% Invalid input detected at '^' marker.");
    const viaDo = run(priv("R1"), "conf t", "do sh nope").output;
    expect(viaDo[0].indexOf("^")).toBe("R1(config)#".length + "do sh ".length);
  });
  it("keeps privileged and config commands out of the wrong mode", () => {
    for (const line of ["configure terminal", "show running-config", "interface g0/0"]) expect(run(s(), line).output.join()).toMatch(/Invalid input|Ambiguous/);
    expect(run(priv("R1"), "conf t", "show ip route").output.join()).toMatch(/Invalid input/);
  });
  it("rejects interfaces the device does not have", () => {
    for (const bad of ["int g0/9", "int fa0/1", "int g10/0"]) expect(run(priv("R1"), "conf t", bad).session.mode).toBe("config");
  });
  it("ignores an empty line", () => expect(run(s(), "   ").output).toEqual([]));
});

describe("? help", () => {
  it("lists completions of a partial word", () => {
    expect(run(openSession(net(), "R1"), "e?").output).toEqual(["enable  exit"]);
    expect(run(priv("R1"), "sh ip ro?").output).toEqual(["route"]);
  });
  it("lists what may follow a word, with <cr> when the command is complete", () => {
    const show = run(priv("R1"), "show ?").output.join("\n");
    expect(show).toMatch(/ip\b/);
    expect(show).toMatch(/running-config/);
    expect(show).not.toMatch(/vlan/);
    expect(run(priv("SW1"), "show ?").output.join("\n")).toMatch(/vlan/);
    expect(run(priv("R1"), "show ip route ?").output).toEqual(["  <cr>"]);
  });
  it("lists the commands of the current mode and leaves the mode alone", () => {
    const r = run(priv("R1"), "conf t", "?");
    expect(r.session.mode).toBe("config");
    expect(r.output.map((l) => l.trim().split(" ")[0])).toEqual(["access-list", "do", "end", "exit", "interface", "ip", "no", "router"]);
    expect(run(priv("R1"), "conf t", "do ?").output.join()).toMatch(/show/);
  });
});

describe("show ip route", () => {
  it("shows connected, local and static routes, with the default as gateway of last resort", () => {
    const out = run(priv("R1"), "show ip route").output;
    expect(out).toContain("Gateway of last resort is 172.16.0.2 to network 0.0.0.0");
    expect(out.slice(4)).toEqual([
      "S*       0.0.0.0/0 [1/0] via 172.16.0.2",
      "S        10.0.20.0/24 [1/0] via 172.16.0.2",
      "C        172.16.0.0/30 is directly connected, GigabitEthernet0/1",
      "L        172.16.0.1/32 is directly connected, GigabitEthernet0/1",
      "C        192.168.10.0/24 is directly connected, GigabitEthernet0/0",
      "L        192.168.10.1/32 is directly connected, GigabitEthernet0/0",
    ]);
  });
  it("drops the routes of a link that goes down, and matches what the simulator forwards", () => {
    const n = net();
    expect(ping(n, "PC1", "10.0.20.10").outcome.kind).toBe("reply");
    n.devices.get("R1")!.ifaces[1].up = false;
    const out = run(priv("R1", n), "sh ip route").output.join("\n");
    expect(out).not.toMatch(/172\.16|10\.0\.20/);
    expect(out).toContain("Gateway of last resort is not set");
    expect(ping(n, "PC1", "10.0.20.10").outcome.kind).toBe("unreachable");
  });
  it("is not a command on a layer 2 switch", () => expect(run(priv("SW1"), "show ip route").output.join()).toMatch(/Invalid input/));
});

describe("show ip interface brief", () => {
  it("reports address and line state", () => {
    const n = net();
    n.devices.get("R2")!.ifaces[0].up = false;
    const out = run(priv("R1", n), "show ip interface brief").output;
    expect(out[1]).toMatch(/^GigabitEthernet0\/0 +192\.168\.10\.1 +YES manual up +up$/);
    expect(out[2]).toMatch(/^GigabitEthernet0\/1 +172\.16\.0\.1 +YES manual down +down$/);
    expect(out[3]).toMatch(/^GigabitEthernet0\/2 +unassigned +YES unset +down +down$/);
    expect(run(priv("R2", n), "show ip int brief").output[1]).toMatch(/administratively down +down$/);
  });
});

describe("show vlan brief", () => {
  it("lists access ports per VLAN and leaves trunks out", () => {
    const out = run(priv("SW1"), "show vlan brief").output;
    expect(out[2]).toMatch(/^1 +default +active +Fa0\/3, Fa0\/4, Fa0\/5, Fa0\/6$/);
    expect(out[3].trim()).toBe("Fa0/7");
    expect(out[4]).toMatch(/^10 +VLAN0010 +active +Fa0\/1, Fa0\/2$/);
    expect(out.join()).not.toContain("Fa0/8");
    expect(out.at(-1)).toMatch(/^1005 +trnet-default +act\/unsup/);
  });
  it("is not a command on a router", () => expect(run(priv("R1"), "show vlan brief").output.join()).toMatch(/Invalid input/));
});

describe("show running-config", () => {
  const block = (out: string[], head: string) => out.slice(out.indexOf(head), out.indexOf("!", out.indexOf(head)));
  it("renders a router's interfaces, NAT, routes and ACLs", () => {
    const out = run(priv("R1"), "sh run").output;
    expect(out).toContain("hostname R1");
    expect(block(out, "interface GigabitEthernet0/0")).toEqual(["interface GigabitEthernet0/0", " ip address 192.168.10.1 255.255.255.0", " ip access-group GUARD in", " ip nat inside"]);
    expect(out).toContain("ip nat inside source list NAT-INSIDE interface GigabitEthernet0/1 overload");
    expect(out).toContain("ip route 10.0.20.0 255.255.255.0 172.16.0.2");
    // Configured but not installed: the next hop is unreachable.
    expect(out).toContain("ip route 10.9.0.0 255.255.0.0 203.0.113.1");
    const acl = block(out, "ip access-list extended GUARD").slice(1);
    expect(acl).toEqual([" deny icmp host 192.168.10.99 any", " permit ip any any"]);
    expect(() => acl.map(parseAclLine)).not.toThrow();
    expect(out.at(-1)).toBe("end");
  });
  it("renders a switch's port modes, and works through `do`", () => {
    const out = run(priv("SW1"), "conf t", "do show run").output;
    expect(block(out, "interface FastEthernet0/1")).toEqual(["interface FastEthernet0/1", " switchport access vlan 10", " switchport mode access"]);
    expect(block(out, "interface FastEthernet0/8")).toEqual(["interface FastEthernet0/8", " switchport trunk native vlan 99", " switchport trunk allowed vlan 10,20", " switchport mode trunk"]);
  });
  it("renders shutdown, DHCP and DNS", () => {
    const n = buildNetwork({
      devices: [{ name: "R1", kind: "router", x: 0, y: 0, ifaceIps: { "g0/0": "10.0.0.1/24" }, dhcpPools: ["LAN 10.0.0.0/24 gateway 10.0.0.1"], dnsRecords: ["files.lan 10.0.0.5"], services: ["helper g0/0 10.0.9.9"] }],
      cables: [],
    }).net;
    n.devices.get("R1")!.ifaces[1].up = false;
    const out = run(priv("R1", n), "show run").output;
    expect(block(out, "ip dhcp pool LAN")).toEqual(["ip dhcp pool LAN", " network 10.0.0.0 255.255.255.0", " default-router 10.0.0.1"]);
    expect(out).toContain("ip host files.lan 10.0.0.5");
    expect(out).toContain(" ip helper-address 10.0.9.9");
    expect(block(out, "interface GigabitEthernet0/1")).toEqual(["interface GigabitEthernet0/1", " no ip address", " shutdown"]);
  });
});
