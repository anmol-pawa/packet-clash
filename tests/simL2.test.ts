import { describe, expect, it } from "vitest";
import { arp, run, BROADCAST_MAC, type TraceEvent } from "@/lib/net/sim/l2";
import { addHost, addSwitch, connect, createNetwork, device, setAccess, setTrunk } from "@/lib/net/sim/model";

const kinds = (t: TraceEvent[], k: TraceEvent["t"]) => t.filter((e) => e.t === k);

function lan() {
  const n = createNetwork();
  addSwitch(n, "sw", 4);
  for (const [i, h] of ["a", "b", "c"].entries()) {
    addHost(n, h, { ip: `192.168.1.${i + 1}/24` });
    connect(n, h, `sw:fa0/${i + 1}`);
  }
  return n;
}

describe("ARP on a single switch", () => {
  it("floods the request, unicasts the reply and learns both MACs", () => {
    const n = lan();
    const r = arp(n, "a", "192.168.1.2");
    expect(r.mac).toBe(device(n, "b").ifaces[0].mac);
    expect(device(n, "b").arp.get(0xc0a80101)).toBe(device(n, "a").ifaces[0].mac); // b learned a from the request
    expect(device(n, "c").arp.size).toBe(0); // c ignored a request for someone else
    expect(kinds(r.trace, "flood")).toHaveLength(1);
    expect(kinds(r.trace, "forward")).toHaveLength(1); // the reply is not flooded
    expect(device(n, "sw").macTable.size).toBe(2);
  });
  it("is deterministic", () => {
    expect(JSON.stringify(arp(lan(), "a", "192.168.1.3").trace)).toBe(JSON.stringify(arp(lan(), "a", "192.168.1.3").trace));
  });
  it("answers from the cache without sending", () => {
    const n = lan();
    arp(n, "a", "192.168.1.2");
    expect(arp(n, "a", "192.168.1.2").trace).toHaveLength(0);
  });
  it("refuses off-subnet targets and hosts without an IP", () => {
    const n = lan();
    expect(arp(n, "a", "10.0.0.1").mac).toBeNull();
    addHost(n, "d");
    connect(n, "d", "sw:fa0/4");
    expect(arp(n, "d", "192.168.1.1").mac).toBeNull();
  });
  it("returns null when the target is missing", () => {
    expect(arp(lan(), "a", "192.168.1.99").mac).toBeNull();
  });
});

describe("MAC learning", () => {
  it("unicasts once the destination is known and filters same-port frames", () => {
    const n = lan();
    arp(n, "a", "192.168.1.2");
    const sw = device(n, "sw");
    expect(sw.macTable.get(`1/${device(n, "a").ifaces[0].mac}`)).toBe("fa0/1");
    const t = run(n, { device: "a", iface: "eth0" }, { src: device(n, "a").ifaces[0].mac, dst: device(n, "b").ifaces[0].mac, payload: { kind: "arp-request", senderIp: 0xc0a80101, targetIp: 0xc0a80102 } });
    expect(kinds(t.trace, "flood")).toHaveLength(0);
    expect(kinds(t.trace, "forward")).toHaveLength(2); // the unicast request, then b's unicast reply
  });
});

describe("VLANs", () => {
  it("keeps a broadcast inside its VLAN", () => {
    const n = lan();
    setAccess(n, "sw:fa0/2", 20); // b moves to VLAN 20
    const r = arp(n, "a", "192.168.1.2");
    expect(r.mac).toBeNull();
    expect(kinds(r.trace, "flood")[0]).toMatchObject({ vlan: 1, ports: ["fa0/3"] });
    expect(arp(n, "a", "192.168.1.3").mac).toBe(device(n, "c").ifaces[0].mac);
  });
  it("carries VLANs over a tagged trunk and respects the allowed list", () => {
    const n = createNetwork();
    addSwitch(n, "s1", 3); addSwitch(n, "s2", 3);
    addHost(n, "a", { ip: "10.0.20.1/24" }); addHost(n, "b", { ip: "10.0.20.2/24" });
    connect(n, "a", "s1:fa0/1"); connect(n, "b", "s2:fa0/1"); connect(n, "s1:fa0/3", "s2:fa0/3");
    for (const p of ["s1:fa0/1", "s2:fa0/1"]) setAccess(n, p, 20);
    setTrunk(n, "s1:fa0/3"); setTrunk(n, "s2:fa0/3");
    const ok = arp(n, "a", "10.0.20.2");
    expect(ok.mac).toBe(device(n, "b").ifaces[0].mac);
    expect(device(n, "s2").macTable.get(`20/${device(n, "a").ifaces[0].mac}`)).toBe("fa0/3");
    // prune VLAN 20 from one trunk end: the ARP no longer arrives
    const n2 = createNetwork();
    addSwitch(n2, "s1", 3); addSwitch(n2, "s2", 3);
    addHost(n2, "a", { ip: "10.0.20.1/24" }); addHost(n2, "b", { ip: "10.0.20.2/24" });
    connect(n2, "a", "s1:fa0/1"); connect(n2, "b", "s2:fa0/1"); connect(n2, "s1:fa0/3", "s2:fa0/3");
    for (const p of ["s1:fa0/1", "s2:fa0/1"]) setAccess(n2, p, 20);
    setTrunk(n2, "s1:fa0/3", { allowed: [10, 30] }); setTrunk(n2, "s2:fa0/3");
    expect(arp(n2, "a", "10.0.20.2").mac).toBeNull();
  });
  it("native VLAN mismatch leaks frames into the other VLAN", () => {
    const n = createNetwork();
    addSwitch(n, "s1", 3); addSwitch(n, "s2", 3);
    addHost(n, "a", { ip: "10.0.0.1/24" }); addHost(n, "b", { ip: "10.0.0.2/24" });
    connect(n, "a", "s1:fa0/1"); connect(n, "b", "s2:fa0/1"); connect(n, "s1:fa0/3", "s2:fa0/3");
    setAccess(n, "s1:fa0/1", 10); setAccess(n, "s2:fa0/1", 99);
    setTrunk(n, "s1:fa0/3", { native: 10 }); setTrunk(n, "s2:fa0/3", { native: 99 });
    expect(arp(n, "a", "10.0.0.2").mac).toBe(device(n, "b").ifaces[0].mac);
  });
  it("drops tagged frames arriving on an access port", () => {
    const n = lan();
    const t = run(n, { device: "a", iface: "eth0" }, { src: device(n, "a").ifaces[0].mac, dst: BROADCAST_MAC, tag: 5, payload: { kind: "arp-request", senderIp: 1, targetIp: 2 } });
    expect(kinds(t.trace, "drop")[0]).toMatchObject({ reason: "tagged frame on access port" });
  });
});

describe("faults and loops", () => {
  it("drops on down interfaces and missing cables", () => {
    const n = lan();
    device(n, "b").ifaces[0].up = false;
    expect(arp(n, "a", "192.168.1.2").mac).toBeNull();
    const m = createNetwork();
    addHost(m, "x", { ip: "10.0.0.1/24" });
    expect(kinds(arp(m, "x", "10.0.0.2").trace, "drop")[0]).toMatchObject({ reason: "no cable" });
  });
  it("trips the step limit on a switch loop instead of hanging", () => {
    const n = createNetwork();
    addSwitch(n, "s1", 3); addSwitch(n, "s2", 3); addHost(n, "a", { ip: "10.0.0.1/24" });
    connect(n, "a", "s1:fa0/1"); connect(n, "s1:fa0/2", "s2:fa0/1"); connect(n, "s1:fa0/3", "s2:fa0/2");
    const r = arp(n, "a", "10.0.0.2");
    expect(r.looped).toBe(true);
  });
  it("rejects duplicate cabling and devices", () => {
    const n = lan();
    expect(() => connect(n, "c", "sw:fa0/4")).toThrow(/already cabled/);
    expect(() => addHost(n, "a")).toThrow(/duplicate/);
  });
});
