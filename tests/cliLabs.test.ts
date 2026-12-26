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
  it("catches a standard list placed next to the source", () => {
    const l = lab("acl-placement");
    const near: CliLab["solution"] = [["R1", ["enable", "configure terminal", "access-list 1 deny host 192.168.1.11", "access-list 1 permit any", "interface g0/0", "ip access-group 1 in"]]];
    expect(failed(l, solve({ ...l, solution: near }))).toContain("PC2 can ping the Lab");
  });
  it("catches the extended list placed at the far router", () => {
    const l = lab("acl-placement");
    const far: CliLab["solution"] = [l.solution[0], ["R2", ["enable", "configure terminal", "access-list 101 deny ip host 192.168.1.10 host 192.168.3.10", "access-list 101 permit ip any any", "interface g0/2", "ip access-group 101 out"]]];
    expect(failed(l, solve({ ...l, solution: far }))).toEqual(["R1 has an extended access list", "R1 filters inbound on the office interface"]);
  });
  it("catches an inbound list that names the private address", () => {
    const l = lab("static-nat");
    const net = solve({ ...l, solution: l.solution.map(([d, lines]) => [d, lines.map((x) => x.replace("permit icmp any host 203.0.113.10", "permit icmp any host 192.168.1.20"))]) });
    expect(failed(l, net)).toEqual(["Customer can ping the published address", "Server can ping the customer"]);
  });
  it("gives no lease while the server has no route back to the relay", () => {
    const l = lab("dhcp-relay");
    const net = solve(l, (x) => !x.startsWith("ip route"));
    expect(failed(l, net)).toEqual(l.checks.map((c) => c.label));
  });
  it("leases only the floor whose interface relays", () => {
    const l = lab("dhcp-relay");
    let seen = 0;
    const net = solve(l, (x) => !x.startsWith("ip helper") || ++seen === 1);
    expect(failed(l, net)).toEqual(["PC2 is leased an address for its floor", "PC2 can ping the server"]);
  });
  it("types every preconfigured line without a CLI error", () => {
    for (const l of CLI_LABS) if (l.preconfig) expect(() => solve({ ...l, preconfig: [], solution: l.preconfig! })).not.toThrow();
  });
  it("catches a cost changed at one end only", () => {
    const l = lab("ospf-cost");
    expect(failed(l, solve({ ...l, solution: [l.solution[0]] }))).toEqual(["R3 reaches the far LAN through R2 only"]);
  });
  it("catches a cost that only ties the two paths", () => {
    const l = lab("ospf-cost");
    const net = solve({ ...l, solution: l.solution.map(([d, lines]) => [d, lines.map((x) => x.replace("cost 10", "cost 2"))]) });
    // Equal cost installs both, printing the second next hop on its own line.
    const table = execute({ ...openSession(net, "R1"), mode: "priv" }, "show ip route").output.join("\n");
    expect(table).toContain("via 10.0.13.2");
    expect(failed(l, net)).toEqual(["R1 reaches the far LAN through R2 only", "R3 reaches the far LAN through R2 only"]);
  });
  it("catches a missing route back to the office", () => {
    const l = lab("default-isp");
    expect(failed(l, solve(l, (x) => !x.includes("255.255.255.240")))).toEqual(["PC1 can ping the web server", "Web can ping PC1"]);
  });
  it("catches guests left unfiltered", () => {
    const l = lab("switch-and-router");
    expect(failed(l, solve(l, (x) => !x.startsWith("ip access-group")))).toEqual(["R1 filters PC2's traffic to the server", "R1 filters PC3's traffic to the server"]);
  });
  it("reads only the named block of a configuration", () => {
    const lines = ["interface A", " x", "!", "interface B", " y", "!"];
    expect(sectionOf(lines, "interface B")).toEqual([" y"]);
    expect(sectionOf(lines, "interface C")).toEqual([]);
  });
});
