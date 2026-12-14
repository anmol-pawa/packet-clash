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
  {
    id: "acl-wrong-flow",
    title: "Blocking the wrong guest",
    brief: "PC2 is a guest laptop that must not reach the server. PC1 is staff and must. Right now it is the other way round. Edit R1's access list.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 40, y: 70, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "SW1", kind: "switch", x: 110, y: 120 },
        { name: "PC2", kind: "host", x: 40, y: 180, ip: "192.168.1.11/24", gateway: "192.168.1.1" },
        {
          name: "R1", kind: "router", x: 190, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.0.1/24" },
          services: ["acl GUESTS: deny icmp host 192.168.1.10 any", "acl GUESTS: permit ip any any", "apply g0/0 in GUESTS"],
        },
        { name: "Server", kind: "host", x: 280, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/3", "R1:g0/0"], ["R1:g0/1", "Server:eth0"]],
    },
    checks: [{ from: "PC1", to: "Server", expect: "ok" }, { from: "PC2", to: "Server", expect: "fail" }],
    hints: [
      "Which host does the deny line name, and which host did the brief say to block?",
      "ACL lines match the packet's source address; the first matching line wins.",
      "Change the deny line to host 192.168.1.11 and keep 'permit ip any any' after it so everyone else still gets through.",
    ],
    lesson: "ACLs are literal. The deny matched the staff address, so the guest slipped through the final permit. Verify the source you mean, keep specific denies before the broad permit, and remember the implicit deny at the end of every list.",
    fix: (s) => edit(s, "R1", { services: ["acl GUESTS: deny icmp host 192.168.1.11 any", "acl GUESTS: permit ip any any", "apply g0/0 in GUESTS"] }),
  },
  {
    id: "vlan-mismatch",
    title: "Same subnet, different VLAN",
    brief: "PC1 and PC2 share 192.168.10.0/24 and are cabled through two switches joined by a trunk, yet they cannot ping. Their addresses are fine.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 120, ip: "192.168.10.11/24" },
        { name: "SW1", kind: "switch", x: 110, y: 120, ports: ["fa0/1 access 10", "fa0/8 trunk"] },
        { name: "SW2", kind: "switch", x: 210, y: 120, ports: ["fa0/1 access 20", "fa0/8 trunk"] },
        { name: "PC2", kind: "host", x: 290, y: 120, ip: "192.168.10.12/24" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["SW1:fa0/8", "SW2:fa0/8"], ["SW2:fa0/1", "PC2:eth0"]],
    },
    checks: [{ from: "PC1", to: "PC2", expect: "ok" }, { from: "PC2", to: "PC1", expect: "ok" }],
    hints: [
      "The ARP request never gets an answer. Where could a broadcast be stopped even though the hosts are on the same subnet?",
      "A switch only forwards a frame within its own VLAN. Compare the access VLAN on each host's port.",
      "SW2's port fa0/1 is in VLAN 20 while PC1 is in VLAN 10: put it in VLAN 10.",
    ],
    lesson: "A VLAN is a broadcast domain, so ARP from VLAN 10 never reached a VLAN 20 port. The trunk carried both VLANs fine. Matching IP subnets are not enough: the access ports must also match.",
    fix: (s) => edit(s, "SW2", { ports: ["fa0/1 access 10", "fa0/8 trunk"] }),
  },
  {
    id: "missing-nat",
    title: "Private address on the Internet",
    brief: "The office PC reaches its own router but not the Internet server. The ISP only routes public addresses, so it cannot answer 192.168.1.0/24. Finish the NAT on R1.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 120, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 110, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "203.0.113.2/30" }, routes: ["0.0.0.0/0 via 203.0.113.1"], services: [] },
        { name: "ISP", kind: "router", x: 210, y: 120, ifaceIps: { "g0/0": "203.0.113.1/30", "g0/1": "198.51.100.1/24" } },
        { name: "Server", kind: "host", x: 290, y: 120, ip: "198.51.100.10/24", gateway: "198.51.100.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "ISP:g0/0"], ["ISP:g0/1", "Server:eth0"]],
    },
    checks: [{ from: "PC1", to: "Server", expect: "ok" }],
    hints: [
      "The request reaches the server. Does the server's reply know how to get back to 192.168.1.10?",
      "NAT needs three things: which interface is inside, which is outside, and a rule that translates (overload shares one public address).",
      "Add: nat inside g0/0, nat outside g0/1, nat overload g0/1.",
    ],
    lesson: "Private RFC 1918 addresses are not routed on the Internet, so replies to 192.168.1.10 died at the ISP. PAT on R1 rewrote the source to its public address 203.0.113.2 and mapped replies back. Marking inside and outside interfaces is as necessary as the overload rule.",
    fix: (s) => edit(s, "R1", { services: ["nat inside g0/0", "nat outside g0/1", "nat overload g0/1"] }),
  },
];

export const challengeById = (id: string): Challenge | undefined => CHALLENGES.find((c) => c.id === id);
