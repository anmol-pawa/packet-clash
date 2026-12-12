// Fix-the-network challenges (8.3): a broken topology plus required/forbidden pings.
// Graded by running the simulator, never by comparing to a hand-typed answer.
import { describeOutcome, pingFrom, type TopoSpec } from "./topology";

export interface Check {
  from: string;
  /** Device name or dotted address. */
  to: string;
  /** "ok" = a reply must come back; "fail" = it must not. */
  expect: "ok" | "fail";
}

export interface Challenge {
  id: string;
  title: string;
  brief: string;
  spec: TopoSpec;
  checks: Check[];
  /** Three-rung hint ladder, vaguest first. */
  hints: [string, string, string];
  /** Shown after solving: why it was broken. */
  lesson: string;
  /** A known-good edit, used by tests to prove the challenge is solvable. */
  fix: (s: TopoSpec) => TopoSpec;
}

export interface CheckResult { check: Check; passed: boolean; detail: string }

export function gradeChallenge(spec: TopoSpec, c: Pick<Challenge, "checks">): { results: CheckResult[]; solved: boolean } {
  const results = c.checks.map((check) => {
    const r = pingFrom(spec, check.from, check.to);
    const replied = r.result?.outcome.kind === "reply";
    const detail = r.result ? describeOutcome(r.result) : r.error ?? "cannot ping";
    return { check, passed: check.expect === "ok" ? replied : !replied, detail };
  });
  return { results, solved: results.every((x) => x.passed) };
}

export const describeCheck = (c: Check): string =>
  `${c.from} ${c.expect === "ok" ? "can" : "must not"} ping ${c.to}`;

const edit = (s: TopoSpec, name: string, patch: Partial<TopoSpec["devices"][number]>): TopoSpec => ({
  ...s, devices: s.devices.map((d) => (d.name === name ? { ...d, ...patch } : d)),
});

export const CHALLENGES: Challenge[] = [
  {
    id: "wrong-mask",
    title: "The shrunken subnet",
    brief: "PC1 and the file server sit on the same switch, but PC1 cannot reach the server. Fix the one setting that is wrong.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 50, y: 120, ip: "192.168.10.20/28" },
        { name: "SW1", kind: "switch", x: 160, y: 120 },
        { name: "Server", kind: "host", x: 270, y: 120, ip: "192.168.10.100/24" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["Server:eth0", "SW1:fa0/2"]],
    },
    checks: [{ from: "PC1", to: "Server", expect: "ok" }, { from: "Server", to: "PC1", expect: "ok" }],
    hints: [
      "Compare how each host sees the other: is the server inside PC1's own subnet?",
      "A /28 holds 16 addresses. Which block is 192.168.10.20 in, and is .100 in it?",
      "PC1 needs the same mask as the server, so the two share one network.",
    ],
    lesson: "With /28, PC1's network is 192.168.10.16-31, so .100 looked off-subnet. PC1 had no gateway, so it never even sent the packet. Hosts decide on-link or via-gateway purely from address and mask.",
    fix: (s) => edit(s, "PC1", { ip: "192.168.10.20/24" }),
  },
  {
    id: "wrong-gateway",
    title: "Gateway off by one",
    brief: "PC1 reaches its neighbours but not the web server behind the router. Find the setting that is wrong.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 40, y: 70, ip: "192.168.1.10/24", gateway: "192.168.1.254" },
        { name: "SW1", kind: "switch", x: 110, y: 120 },
        { name: "PC2", kind: "host", x: 40, y: 180, ip: "192.168.1.11/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 190, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.0.1/24" } },
        { name: "Web", kind: "host", x: 280, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/3", "R1:g0/0"], ["R1:g0/1", "Web:eth0"]],
    },
    checks: [
      { from: "PC1", to: "PC2", expect: "ok" },
      { from: "PC1", to: "Web", expect: "ok" },
      { from: "PC2", to: "Web", expect: "ok" },
    ],
    hints: [
      "PC2 reaches the web server and PC1 does not. What differs between the two hosts?",
      "Compare PC1's gateway with the router's address on its LAN.",
      "The default gateway must be an address the router actually owns on PC1's subnet: 192.168.1.1.",
    ],
    lesson: "ARP for 192.168.1.254 got no answer because nobody owns that address, so off-subnet traffic had no first hop. The gateway must be a router interface address on the host's own subnet.",
    fix: (s) => edit(s, "PC1", { gateway: "192.168.1.1" }),
  },
  {
    id: "missing-return-route",
    title: "One-way street",
    brief: "Two sites are joined by routers. PC1 can send to PC2 but never gets a reply. Fix the routing, not the hosts.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 120, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 110, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "172.16.0.1/30" }, routes: ["192.168.2.0/24 via 172.16.0.2"] },
        { name: "R2", kind: "router", x: 210, y: 120, ifaceIps: { "g0/0": "172.16.0.2/30", "g0/1": "192.168.2.1/24" }, routes: [] },
        { name: "PC2", kind: "host", x: 290, y: 120, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "PC2:eth0"]],
    },
    checks: [{ from: "PC1", to: "PC2", expect: "ok" }, { from: "PC2", to: "PC1", expect: "ok" }],
    hints: [
      "The request arrives. Think about the path the reply takes.",
      "Does R2 know where 192.168.1.0/24 lives? Routers only know connected networks and what you teach them.",
      "On R2, add a static route for 192.168.1.0/24 via R1's side of the link, 172.16.0.1.",
    ],
    lesson: "Routing is per direction. R1 knew the way to site B, but R2 had no route back to 192.168.1.0/24, so the echo reply was dropped. Always check the return path.",
    fix: (s) => edit(s, "R2", { routes: ["192.168.1.0/24 via 172.16.0.1"] }),
  },
];

export const challengeById = (id: string): Challenge | undefined => CHALLENGES.find((c) => c.id === id);
