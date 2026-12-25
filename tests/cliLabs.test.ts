import { describe, expect, it } from "vitest";
import { CLI_LABS } from "@/content/lab/cliLabs";
import { gradeLab, labNetwork, sectionOf, type CliLab } from "@/lib/net/cli/labs";
import { execute, openSession } from "@/lib/net/cli/session";
import type { Network } from "@/lib/net/sim/model";

/** Type a solution into the lab's network, failing on any CLI error. */
function solve(lab: CliLab, edit: (line: string) => boolean = () => true): Network {
  let net = labNetwork(lab);
  for (const [name, lines] of lab.solution) {
    let s = openSession(net, name);
    for (const line of lines.filter(edit)) {
      const r = execute(s, line);
      expect(r.output.filter((o) => /Invalid|Incomplete|Ambiguous|\^$|^% (?!Access VLAN)/.test(o)), `${name}: ${line}`).toEqual([]);
      s = r.session;
    }
    net = s.net;
  }
  return net;
}

const lab = (id: string) => CLI_LABS.find((l) => l.id === id)!;
const failed = (l: CliLab, net: Network) => gradeLab(net, l).results.filter((r) => !r.passed).map((r) => r.label);

describe("CLI lab scenarios", () => {
  it("have unique ids, tasks and three hints", () => {
    expect(new Set(CLI_LABS.map((l) => l.id)).size).toBe(CLI_LABS.length);
    for (const l of CLI_LABS) {
      expect(l.tasks.length).toBeGreaterThan(0);
      expect(l.hints).toHaveLength(3);
    }
  });
  for (const l of CLI_LABS) {
    it(`${l.id}: starts unsolved and the typed solution passes every check`, () => {
      expect(gradeLab(labNetwork(l), l).solved).toBe(false);
      expect(failed(l, solve(l))).toEqual([]);
    });
  }
  it("grades on copies, so checking changes nothing", () => {
    const net = solve(lab("pat-edge"));
    const before = structuredClone(net);
    gradeLab(net, lab("pat-edge"));
    expect(net).toEqual(before);
  });
  it("catches a trunk left allowing every VLAN", () => {
    const l = lab("vlans-trunk");
    expect(failed(l, solve(l, (x) => !x.includes("allowed")))).toEqual(["SW1: fa0/8 allows only VLANs 10 and 20", "SW2: fa0/8 allows only VLANs 10 and 20"]);
  });
  it("catches a missing backup route by pulling the main cable", () => {
    const l = lab("floating-static");
    expect(failed(l, solve(l, (x) => !x.endsWith(" 200")))).toContain("PC1 still reaches PC2 with the main cable pulled");
  });
  it("catches LAN interfaces left active", () => {
    const l = lab("ospf-three");
    expect(failed(l, solve(l, (x) => !x.startsWith("passive")))).toEqual(["R1: the LAN interface is passive", "R3: the LAN interface is passive"]);
  });
  it("catches a kiosk that still gets out", () => {
    const l = lab("pat-edge");
    expect(failed(l, solve(l, (x) => !x.startsWith("ip access-group")))).toEqual(["R1 filters PC2's traffic to the server"]);
  });
  it("is not satisfied by merely leaving the kiosk out of NAT", () => {
    const l = lab("pat-edge");
    const net = solve({ ...l, solution: l.solution.map(([d, lines]) => [d, lines.map((x) => (x.startsWith("access-list 1 ") ? "access-list 1 permit host 192.168.1.10" : x))]) }, (x) => !x.startsWith("ip access-group"));
    expect(failed(l, net)).toEqual(["R1 filters PC2's traffic to the server"]);
  });
  it("reads only the named block of a configuration", () => {
    const lines = ["interface A", " x", "!", "interface B", " y", "!"];
    expect(sectionOf(lines, "interface B")).toEqual([" y"]);
    expect(sectionOf(lines, "interface C")).toEqual([]);
  });
});
