import { describe, expect, it } from "vitest";
import { buildNetwork, cableDevices, describeOutcome, freePort, nextName, parseCidr, pingFrom, removeDevice, tracePath, type TopoSpec } from "@/lib/net/sim/topology";

const lan: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 0, y: 0, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "PC2", kind: "host", x: 0, y: 0, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
    { name: "SW1", kind: "switch", x: 0, y: 0 },
    { name: "SW2", kind: "switch", x: 0, y: 0 },
    { name: "R1", kind: "router", x: 0, y: 0, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "192.168.2.1/24" } },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["SW1:fa0/2", "R1:g0/0"], ["PC2:eth0", "SW2:fa0/1"], ["SW2:fa0/2", "R1:g0/1"]],
};

describe("topology spec", () => {
  it("parses CIDR strictly", () => {
    expect(parseCidr("10.0.0.5/24")).toEqual({ ip: 0x0a000005, prefix: 24 });
    for (const bad of ["10.0.0.5", "10.0.0.5/33", "10.0.0/24", "300.1.1.1/24", "a.b.c.d/8"]) expect(parseCidr(bad)).toBeNull();
  });

  it("pings across a router: reply, with the path PC1 -> SW1 -> R1 -> SW2 -> PC2", () => {
    const { result, problems } = pingFrom(lan, "PC1", "PC2");
    expect(problems).toEqual([]);
    expect(result?.outcome.kind).toBe("reply");
    const path = tracePath(result!.trace);
    expect(path[0]).toBe("PC1");
    expect(path).toContain("R1");
    expect(path.indexOf("SW1")).toBeLessThan(path.indexOf("R1"));
    expect(path.indexOf("R1")).toBeLessThan(path.indexOf("SW2"));
    expect(path).toContain("PC2");
  });

  it("a wrong gateway breaks the ping", () => {
    const bad: TopoSpec = { ...lan, devices: lan.devices.map((d) => (d.name === "PC1" ? { ...d, gateway: "192.168.1.99" } : d)) };
    expect(pingFrom(bad, "PC1", "192.168.2.10").result?.outcome.kind).not.toBe("reply");
  });

  it("an unplugged cable breaks the ping", () => {
    const cut: TopoSpec = { ...lan, cables: lan.cables.filter(([a]) => a !== "SW1:fa0/2") };
    const r = pingFrom(cut, "PC1", "PC2").result!;
    expect(r.outcome.kind).not.toBe("reply");
    expect(describeOutcome(r)).not.toMatch(/^Reply/);
  });

  it("reports bad addresses instead of throwing", () => {
    const bad: TopoSpec = { ...lan, devices: lan.devices.map((d) => (d.name === "PC1" ? { ...d, ip: "192.168.1.10/40" } : d)) };
    expect(buildNetwork(bad).problems).toEqual(["PC1: bad address 192.168.1.10/40"]);
  });

  it("cabling uses free ports, refuses full devices and self-cables", () => {
    let s: TopoSpec = { devices: lan.devices.slice(0, 3), cables: [] };
    expect(freePort(s, "PC1")).toBe("eth0");
    s = cableDevices(s, "PC1", "SW1").spec;
    expect(s.cables).toEqual([["PC1:eth0", "SW1:fa0/1"]]);
    expect(freePort(s, "PC1")).toBeNull();
    expect(cableDevices(s, "PC1", "PC2").error).toMatch(/no free port/);
    expect(cableDevices(s, "SW1", "SW1").error).toBeTruthy();
    s = cableDevices(s, "PC2", "SW1").spec;
    expect(s.cables[1]).toEqual(["PC2:eth0", "SW1:fa0/2"]);
  });

  it("removing a device removes its cables; names stay unique", () => {
    const s = removeDevice(lan, "SW1");
    expect(s.cables.some(([a, b]) => a.startsWith("SW1") || b.startsWith("SW1"))).toBe(false);
    expect(nextName(lan, "host")).toBe("PC3");
    expect(nextName(lan, "router")).toBe("R2");
  });
});
