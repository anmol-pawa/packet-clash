import { describe, expect, it } from "vitest";
import { TICKETS, ticketById } from "@/content/lab/tickets";
import { gradeChallenge } from "@/lib/net/sim/challenges";
import { buildNetwork } from "@/lib/net/sim/topology";
import { guessCause, isSolved, newRun, orderedCauses, runCommand, scoreRun } from "@/lib/net/tickets";

const out = (ticket: string, cmd: string) => ticketById(ticket)!.commands.find((c) => c.id === cmd)!.run().join("\n");

describe("trouble tickets", () => {
  it("ships 15 tickets with unique ids, causes and a mix of evidence and red herrings", () => {
    expect(TICKETS).toHaveLength(15);
    expect(new Set(TICKETS.map((t) => t.id)).size).toBe(15);
    for (const t of TICKETS) {
      expect(t.causes).toHaveLength(4);
      expect(new Set(t.causes.map((c) => c.id)).size).toBe(4);
      expect(new Set(t.commands.map((c) => c.id)).size).toBe(t.commands.length);
      expect(t.commands.some((c) => c.kind === "key")).toBe(true);
      expect(t.commands.filter((c) => c.kind === "herring").length).toBeGreaterThanOrEqual(2);
      expect(t.par).toBeGreaterThanOrEqual(1);
      for (const c of t.commands) {
        const lines = c.run();
        expect(lines.length, `${t.id}/${c.id}`).toBeGreaterThan(0);
        expect(lines.join("\n"), `${t.id}/${c.id}`).not.toMatch(/% (Invalid|Incomplete|Ambiguous)|cannot (ping|look up)|undefined|NaN/);
      }
    }
  });

  for (const t of TICKETS.filter((x) => x.spec)) {
    it(`${t.id}: the incident reproduces and only the true cause's repair clears it`, () => {
      const c = { checks: t.checks! };
      expect(buildNetwork(t.spec!).problems).toEqual([]);
      expect(gradeChallenge(t.spec!, c).solved).toBe(false);
      t.causes.forEach((cause, i) => {
        const fixed = cause.repair!(t.spec!);
        expect(buildNetwork(fixed).problems, cause.id).toEqual([]);
        expect(gradeChallenge(fixed, c).solved, cause.id).toBe(i === 0);
      });
    });
  }

  it("simulator outputs carry the evidence their debrief claims", () => {
    expect(out("large-uploads", "big")).toContain("100% loss");
    expect(out("large-uploads", "mid")).toContain("0% loss");
    expect(out("large-uploads", "acl")).toContain("172.16.0.2");
    expect(out("one-office", "hq")).toContain("192.168.2.0");
    expect(out("one-office", "hq")).not.toContain("192.168.3.0");
    expect(out("one-office", "ping-wan")).toContain("!!!!!");
    expect(out("intermittent-printer", "arp")).toContain("duplicate IP");
    expect(out("new-floor", "cfg")).toContain("address  (none)");
    expect(out("new-floor", "run")).not.toContain("helper-address");
    expect(out("names-fail", "cfg")).toContain("DNS      10.0.0.35");
    expect(out("names-fail", "name")).toContain("timed out");
    expect(out("names-fail", "direct")).toContain("10.0.0.80");
    expect(out("names-fail", "ip")).toContain("0% loss");
    expect(out("one-desk", "vlan")).toMatch(/20\s.*Fa0\/2/i);
    expect(out("after-change", "fin")).toContain("unreachable");
    expect(out("routing-loop", "ping")).toContain("TTL expired");
    expect(out("routing-loop", "trace")).toMatch(/1 {2}192\.168\.1\.1\n 2 {2}172\.16\.0\.2\n 3 {2}/);
  });

  it("authored numbers match the solvers' textbook values", () => {
    expect(out("slow-office", "iperf")).toContain("2.91 Mbits/sec"); // 65535 B × 8 / 180 ms
    expect(out("slow-office", "syn")).toContain("wscale 9"); // BDP 22.5 MB
    expect(ticketById("slow-office")!.fix).toContain("22.5 MB");
    expect(out("intermittent-timeouts", "ss")).toBe("28232");
    expect(ticketById("intermittent-timeouts")!.commands.find((c) => c.id === "range")!.note).toContain("470");
  });

  const t = TICKETS[0];
  const [right, wrong, wrong2] = [t.causes[0].id, t.causes[1].id, t.causes[2].id];
  const play = (cmds: string[], guesses: string[]) =>
    guesses.reduce((r, g) => guessCause(t, r, g), cmds.reduce((r, c) => runCommand(t, r, c), newRun()));

  it("scores a clean diagnosis 100", () => {
    expect(scoreRun(t, play(["ping", "big", "acl"], [right]))).toMatchObject({ cause: 60, efficiency: 25, focus: 15, total: 100, stars: 3 });
  });

  it("charges extra steps, red herrings, wrong calls and blind guesses", () => {
    expect(scoreRun(t, play(["ping", "big", "acl", "cfg", "routes"], [right]))).toMatchObject({ efficiency: 15, focus: 5, total: 80 });
    expect(scoreRun(t, play(["big"], [wrong, right])).cause).toBe(35);
    expect(scoreRun(t, play(["big"], [wrong, wrong2, right])).cause).toBe(15);
    expect(scoreRun(t, play([], [right]))).toMatchObject({ efficiency: 0, total: 75, evidence: false });
    // Evidence gathered only after a wrong call does not count.
    let r = guessCause(t, newRun(), wrong);
    r = guessCause(t, runCommand(t, r, "big"), right);
    expect(scoreRun(t, r).efficiency).toBe(0);
    expect(scoreRun(t, play(["big"], [wrong])).total).toBe(0);
  });

  it("freezes a solved run and ignores repeats and unknown ids", () => {
    const r = play(["big", "big", "nope"], [right]);
    expect(r.ran).toEqual(["big"]);
    expect(isSolved(t, r)).toBe(true);
    expect(runCommand(t, r, "acl")).toBe(r);
    expect(guessCause(t, r, wrong)).toBe(r);
  });

  it("does not always show the true cause first", () => {
    const positions = TICKETS.map((x) => orderedCauses(x).findIndex((c) => c.id === x.causes[0].id));
    expect(new Set(positions).size).toBeGreaterThanOrEqual(3);
  });
});
