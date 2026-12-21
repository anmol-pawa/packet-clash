// Fix-the-network challenges (8.3): a broken topology plus required/forbidden pings.
// Graded by running the simulator, never by comparing to a hand-typed answer.
import { describeDns, describeOutcome, lookupFrom, pingFrom, type TopoSpec } from "./topology";

export interface Check {
  from: string;
  /** Device name or dotted address. */
  to: string;
  /** "ok" = a reply must come back; "fail" = it must not. */
  expect: "ok" | "fail";
  /**
   * "ping" (default): ICMP echo to a device or address.
   * "lookup": `to` is a host name; ok = it resolves and the answer replies to a ping.
   * "clean": like ping, but the ARP exchange must also show no duplicate-address conflict.
   */
  kind?: "ping" | "lookup" | "clean";
  /** Ping only: IP packet size in bytes, with the Don't Fragment bit, and whether the sender reacts to "fragmentation needed". */
  size?: number;
  df?: boolean;
  pmtud?: boolean;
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
  const results = c.checks.map((check): CheckResult => {
    if (check.kind === "lookup") {
      const l = lookupFrom(spec, check.from, check.to);
      const ok = l.dns?.kind === "answer" && l.ping?.outcome.kind === "reply";
      const detail = l.dns ? describeDns(l.dns) + (l.dns.kind === "answer" && l.ping ? `; ${describeOutcome(l.ping)}` : "") : l.error ?? "cannot look up";
      return { check, passed: check.expect === "ok" ? ok : !ok, detail };
    }
    const r = pingFrom(spec, check.from, check.to, { size: check.size, df: check.df, pmtud: check.pmtud });
    const conflict = check.kind === "clean" && !!r.result?.trace.some((e) => e.t === "conflict");
    const replied = r.result?.outcome.kind === "reply" && !conflict;
    const detail = conflict ? "Duplicate IP: two different MAC addresses answered the ARP request" : r.result ? describeOutcome(r.result) : r.error ?? "cannot ping";
    return { check, passed: check.expect === "ok" ? replied : !replied, detail };
  });
  return { results, solved: results.every((x) => x.passed) };
}

export const describeCheck = (c: Check): string =>
  c.kind === "lookup"
    ? `${c.from} ${c.expect === "ok" ? "can" : "must not"} resolve and reach ${c.to}`
    : `${c.from} ${c.expect === "ok" ? "can" : "must not"} ping ${c.to}${c.kind === "clean" ? " with no ARP conflict" : ""}${c.size ? ` (${c.size}-byte packets${c.df ? ", DF set" : ""})` : ""}`;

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
  {
    id: "wrong-dns",
    title: "The name that goes nowhere",
    brief: "The laptop can ping the web server by address, but a lookup of www.shop.example fails. The company resolver at 10.0.0.53 knows the name. Fix the laptop.",
    spec: {
      devices: [
        { name: "Laptop", kind: "host", x: 40, y: 120, ip: "10.0.0.20/24", gateway: "10.0.0.1", dns: "10.0.0.35" },
        { name: "SW1", kind: "switch", x: 120, y: 120 },
        { name: "R1", kind: "router", x: 120, y: 40, ifaceIps: { "g0/0": "10.0.0.1/24" } },
        { name: "Resolver", kind: "host", x: 210, y: 70, ip: "10.0.0.53/24", gateway: "10.0.0.1", dnsRecords: ["www.shop.example 10.0.0.80"] },
        { name: "Web", kind: "host", x: 210, y: 170, ip: "10.0.0.80/24", gateway: "10.0.0.1" },
      ],
      cables: [["Laptop:eth0", "SW1:fa0/1"], ["R1:g0/0", "SW1:fa0/2"], ["Resolver:eth0", "SW1:fa0/3"], ["Web:eth0", "SW1:fa0/4"]],
    },
    checks: [{ from: "Laptop", to: "Web", expect: "ok" }, { from: "Laptop", to: "www.shop.example", expect: "ok", kind: "lookup" }],
    hints: [
      "Pinging the address works, so layers 1 to 3 are fine. What does the laptop need before it can turn a name into an address?",
      "A host sends its DNS queries to the resolver address in its own settings. Is anything answering at that address?",
      "The laptop points at 10.0.0.35, but the resolver lives at 10.0.0.53. Digits swapped.",
    ],
    lesson: "Name resolution is a separate step before any packet to the server. The laptop asked 10.0.0.35, where nothing runs DNS, so the query timed out even though the network was perfect. Always test by IP first to split a connectivity fault from a naming fault.",
    fix: (s) => edit(s, "Laptop", { dns: "10.0.0.53" }),
  },
  {
    id: "duplicate-ip",
    title: "Two hosts, one address",
    brief: "PC1 and PC3 were both given 192.168.1.10. PC2's pings to .10 are unreliable because two machines answer its ARP request. Give the newcomer a free address.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 40, y: 60, ip: "192.168.1.10/24" },
        { name: "PC2", kind: "host", x: 40, y: 180, ip: "192.168.1.20/24" },
        { name: "SW1", kind: "switch", x: 150, y: 120 },
        { name: "PC3", kind: "host", x: 270, y: 120, ip: "192.168.1.10/24" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["PC3:eth0", "SW1:fa0/3"]],
    },
    checks: [{ from: "PC2", to: "192.168.1.10", expect: "ok", kind: "clean" }, { from: "PC2", to: "192.168.1.30", expect: "ok", kind: "clean" }],
    hints: [
      "The pings may even succeed. Look at the ARP exchange: how many machines answer the same question?",
      "Every address on a subnet must belong to exactly one interface. List the addresses of all three hosts.",
      "PC1 and PC3 share 192.168.1.10. Move PC3 to the unused 192.168.1.30 (PC2 is now checked on .30).",
    ],
    lesson: "ARP asks who has an IP and trusts every answer, so with two owners the cache flips between two MACs and traffic goes to either machine. Modern OSes send a gratuitous ARP probe to detect this and complain; DHCP servers probe or track leases to avoid handing out a duplicate.",
    fix: (s) => edit(s, "PC3", { ip: "192.168.1.30/24" }),
  },
  {
    id: "mtu-blackhole",
    title: "The packets that vanish",
    brief: "Small pings from PC1 to the server work, but anything near full size (1500-byte packets with Don't Fragment set, like TCP data) just times out. The path crosses a 1400-byte link. Make full-size traffic work.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 120, ip: "192.168.1.10/24", gateway: "192.168.1.1", mtu: 1500 },
        { name: "R1", kind: "router", x: 110, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "172.16.0.1/30" }, routes: ["10.0.0.0/24 via 172.16.0.2"],
          services: ["acl EDGE: deny icmp host 172.16.0.2 any", "acl EDGE: permit icmp any any", "apply g0/1 in EDGE"] },
        { name: "R2", kind: "router", x: 210, y: 120, ifaceIps: { "g0/0": "172.16.0.2/30", "g0/1": "10.0.0.1/24" }, routes: ["192.168.1.0/24 via 172.16.0.1"], ifaceMtu: { "g0/1": 1400 } },
        { name: "Server", kind: "host", x: 290, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "Server:eth0"]],
    },
    checks: [
      { from: "PC1", to: "Server", expect: "ok" },
      { from: "PC1", to: "Server", expect: "ok", size: 1500, df: true, pmtud: true },
    ],
    hints: [
      "Small packets pass and big ones vanish silently. A silent drop of only large DF packets points at MTU, not routing.",
      "R2's LAN-facing link has MTU 1400. It drops a 1500-byte DF packet and sends ICMP 'fragmentation needed' back from 172.16.0.2. Does that message reach PC1?",
      "R1's ACL denies ICMP from 172.16.0.2, which swallows the 'fragmentation needed' message. Remove that deny line (or lower PC1's MTU to 1400).",
    ],
    lesson: "Path MTU discovery relies on ICMP type 3 code 4 coming back from the router with the smaller link. A firewall or ACL that drops all ICMP creates a black hole: the sender keeps retrying full-size packets that die silently while small ones work. Allow that ICMP message, or clamp the MSS or MTU at the edge.",
    fix: (s) => edit(s, "R1", { services: ["acl EDGE: permit icmp any any", "apply g0/1 in EDGE"] }),
  },
  {
    id: "native-vlan",
    title: "The leaky trunk",
    brief: "PC1 and PC2 are both in VLAN 10, on two switches joined by a trunk, but PC1 cannot reach PC2. Worse, PC1 can reach the guest PC, which sits in VLAN 1. Fix the trunk.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 70, ip: "192.168.10.11/24" },
        { name: "SW1", kind: "switch", x: 110, y: 120, ports: ["fa0/1 access 10", "fa0/8 trunk native 10"] },
        { name: "SW2", kind: "switch", x: 210, y: 120, ports: ["fa0/1 access 10", "fa0/2 access 1", "fa0/8 trunk"] },
        { name: "PC2", kind: "host", x: 290, y: 70, ip: "192.168.10.12/24" },
        { name: "Guest", kind: "host", x: 290, y: 180, ip: "192.168.10.99/24" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["SW1:fa0/8", "SW2:fa0/8"], ["SW2:fa0/1", "PC2:eth0"], ["SW2:fa0/2", "Guest:eth0"]],
    },
    checks: [
      { from: "PC1", to: "PC2", expect: "ok" },
      { from: "PC2", to: "PC1", expect: "ok" },
      { from: "PC1", to: "Guest", expect: "fail" },
    ],
    hints: [
      "Traffic crosses between VLAN 10 and VLAN 1 somewhere. Which link carries more than one VLAN?",
      "A trunk sends its native VLAN untagged. The receiver files an untagged frame under its own native VLAN. Compare the two ends.",
      "SW1 says 'trunk native 10' while SW2 keeps the default native VLAN 1. Make both ends match.",
    ],
    lesson: "802.1Q sends the native VLAN without a tag, so SW1's VLAN 10 frames arrived at SW2 as VLAN 1: PC2 never saw them and the guest did. Set the same native VLAN on both ends, ideally an unused one. Real Cisco switches log a CDP native VLAN mismatch, and per-VLAN spanning tree may block the affected VLANs; this simulator has no spanning tree, so you see the raw leak.",
    fix: (s) => edit(s, "SW1", { ports: ["fa0/1 access 10", "fa0/8 trunk"] }),
  },
  {
    id: "dhcp-relay",
    title: "No address for the new office",
    brief: "PC1 and PC2 are set to DHCP, but neither gets an address. The DHCP server has a pool for them and sits on another subnet behind R1. Fix R1.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 60, dhcp: true },
        { name: "PC2", kind: "host", x: 30, y: 180, dhcp: true },
        { name: "SW1", kind: "switch", x: 110, y: 120 },
        { name: "R1", kind: "router", x: 190, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.0.1/24" }, services: [] },
        { name: "DHCP", kind: "host", x: 280, y: 120, ip: "10.0.0.5/24", gateway: "10.0.0.1", dhcpPools: ["OFFICE 192.168.1.0/24 gateway 192.168.1.1"] },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/3", "R1:g0/0"], ["R1:g0/1", "DHCP:eth0"]],
    },
    checks: [
      { from: "PC1", to: "DHCP", expect: "ok" },
      { from: "PC2", to: "DHCP", expect: "ok" },
      { from: "PC1", to: "PC2", expect: "ok" },
    ],
    hints: [
      "A new client has no address, so how does it ask for one? Think about how far that kind of packet travels.",
      "DHCP discover is a broadcast, and routers do not forward broadcasts. Something on R1 must pass it on to 10.0.0.5.",
      "Add a relay on the interface that faces the clients: helper g0/0 10.0.0.5 (IOS: ip helper-address 10.0.0.5).",
    ],
    lesson: "DHCP discovery is a broadcast, so it stops at the router. ip helper-address on the client-facing interface relays it as unicast and writes that interface's address into the giaddr field; the server uses giaddr to pick the pool, so one server can serve many subnets. Without a lease, many hosts fall back to a 169.254.x.x link-local address.",
    fix: (s) => edit(s, "R1", { services: ["helper g0/0 10.0.0.5"] }),
  },
  {
    id: "asymmetric-firewall",
    title: "Out one door, back the other",
    brief: "Two stateful firewalls sit side by side. PC1's requests reach the server, yet no reply arrives. Fix the routing. The server must still not be able to start a connection to PC1.",
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 24, y: 120, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 86, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "172.16.1.1/30", "g0/2": "172.16.3.1/30" }, routes: ["10.0.0.0/24 via 172.16.1.2"] },
        { name: "FW-A", kind: "router", x: 160, y: 60, ifaceIps: { "g0/0": "172.16.1.2/30", "g0/1": "172.16.2.1/30" }, routes: ["10.0.0.0/24 via 172.16.2.2", "192.168.1.0/24 via 172.16.1.1"], services: ["inspect g0/1"] },
        { name: "FW-B", kind: "router", x: 160, y: 180, ifaceIps: { "g0/0": "172.16.3.2/30", "g0/1": "172.16.4.1/30" }, routes: ["10.0.0.0/24 via 172.16.4.2", "192.168.1.0/24 via 172.16.3.1"], services: ["inspect g0/1"] },
        { name: "R2", kind: "router", x: 234, y: 120, ifaceIps: { "g0/0": "172.16.2.2/30", "g0/1": "172.16.4.2/30", "g0/2": "10.0.0.1/24" }, routes: ["192.168.1.0/24 via 172.16.4.1"] },
        { name: "Server", kind: "host", x: 296, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "FW-A:g0/0"], ["R1:g0/2", "FW-B:g0/0"], ["FW-A:g0/1", "R2:g0/0"], ["FW-B:g0/1", "R2:g0/1"], ["R2:g0/2", "Server:eth0"]],
    },
    checks: [{ from: "PC1", to: "Server", expect: "ok" }, { from: "Server", to: "PC1", expect: "fail" }],
    hints: [
      "Trace both directions separately. Which firewall sees the request, and which one sees the reply?",
      "A stateful firewall only lets a reply in if it watched the request go out. R1 sends via FW-A; check the route R2 uses to come back.",
      "R2 returns traffic via FW-B (172.16.4.1). Point its 192.168.1.0/24 route at FW-A instead: 172.16.2.1. Keep the inspection.",
    ],
    lesson: "Stateful firewalls keep a session table. FW-A recorded the request, but the reply went to FW-B, which had never heard of it and dropped it silently. Keep both directions on the same firewall (symmetric routing), or cluster the firewalls so they share session state. Turning inspection off would 'fix' the ping by letting anyone outside connect in.",
    fix: (s) => edit(s, "R2", { routes: ["192.168.1.0/24 via 172.16.2.1"] }),
  },
];

export const challengeById = (id: string): Challenge | undefined => CHALLENGES.find((c) => c.id === id);
