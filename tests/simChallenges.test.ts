import { describe, expect, it } from "vitest";
import { CHALLENGES, gradeChallenge } from "@/lib/net/sim/challenges";
import { buildNetwork, parseRouteLine, pingFrom } from "@/lib/net/sim/topology";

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

  it("parses route lines", () => {
    expect(parseRouteLine("10.0.0.0/8 via 1.2.3.4")).toEqual({ prefix: "10.0.0.0/8", nextHop: "1.2.3.4" });
    expect(parseRouteLine("10.0.0.0/8 1.2.3.4")).toBeNull();
    expect(parseRouteLine("10.0.0.0 via 1.2.3.4")).toBeNull();
  });
});
