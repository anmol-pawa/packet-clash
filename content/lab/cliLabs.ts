// CLI lab scenarios (8.5a-c). Briefs and hints are original wording.
import type { CliLab, LabCheck } from "@/lib/net/cli/labs";

const reaches = (from: string, name: string, to: string): LabCheck => ({ kind: "ping", from, to, expect: "ok", label: `${from} can ping ${name}` });
const blocked = (from: string, name: string, to: string): LabCheck => ({ kind: "ping", from, to, expect: "fail", label: `${from} cannot ping ${name}` });

const vlanSwitch = (name: string, hosts: [string, string]): [string, string[]] => [name, [
  "enable", "configure terminal",
  "vlan 10", "name SALES", "vlan 20", "name ENG", "exit",
  `interface ${hosts[0]}`, "switchport access vlan 10",
  `interface ${hosts[1]}`, "switchport access vlan 20",
  "interface fa0/8", "switchport mode trunk", "switchport trunk native vlan 99", "switchport trunk allowed vlan 10,20",
]];

const vlanChecks = (sw: string): LabCheck[] => [
  { kind: "show", device: sw, command: "show vlan brief", line: "^10\\s+SALES\\s+active\\s.*Fa0/1\\b", label: `${sw}: VLAN 10 is named SALES and holds fa0/1` },
  { kind: "show", device: sw, command: "show vlan brief", line: "^20\\s+ENG\\s+active\\s.*Fa0/2\\b", label: `${sw}: VLAN 20 is named ENG and holds fa0/2` },
  ...([
    ["switchport mode trunk", "is a trunk"],
    ["switchport trunk native vlan 99", "uses native VLAN 99"],
    ["switchport trunk allowed vlan 10,20", "allows only VLANs 10 and 20"],
  ] as const).map(([line, what]): LabCheck => ({ kind: "show", device: sw, command: "show running-config", section: "interface FastEthernet0/8", line: `^ ${line}$`, label: `${sw}: fa0/8 ${what}` })),
];

const ospfRouter = (name: string, id: string, networks: string[], passive: boolean): [string, string[]] => [name, [
  "enable", "configure terminal", "router ospf 1", `router-id ${id}`,
  ...networks.map((n) => `network ${n} area 0`),
  ...(passive ? ["passive-interface g0/0"] : []),
]];

export const CLI_LABS: CliLab[] = [
  {
    id: "vlans-trunk",
    title: "Two teams, two switches",
    brief: "Sales and Engineering share two switches. Keep the teams apart at layer 2, and let each team talk across the link between the switches. The PCs stay in one IP range until they are renumbered, so VLANs are the only thing separating them.",
    tasks: [
      "On SW1 and SW2 create VLAN 10 named SALES and VLAN 20 named ENG.",
      "Put fa0/1 (PC1, PC3) in VLAN 10 and fa0/2 (PC2, PC4) in VLAN 20.",
      "Make fa0/8 an 802.1Q trunk with native VLAN 99, carrying only VLANs 10 and 20.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 40, ip: "10.1.1.1/24" },
        { name: "PC2", kind: "host", x: 30, y: 130, ip: "10.1.1.2/24" },
        { name: "SW1", kind: "switch", x: 110, y: 85 },
        { name: "SW2", kind: "switch", x: 210, y: 85 },
        { name: "PC3", kind: "host", x: 290, y: 40, ip: "10.1.1.3/24" },
        { name: "PC4", kind: "host", x: 290, y: 130, ip: "10.1.1.4/24" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/8", "SW2:fa0/8"], ["PC3:eth0", "SW2:fa0/1"], ["PC4:eth0", "SW2:fa0/2"]],
    },
    checks: [
      reaches("PC1", "PC3", "10.1.1.3"),
      reaches("PC2", "PC4", "10.1.1.4"),
      blocked("PC1", "PC2", "10.1.1.2"),
      blocked("PC1", "PC4", "10.1.1.4"),
      ...vlanChecks("SW1"),
      ...vlanChecks("SW2"),
    ],
    hints: [
      "Three jobs on each switch: create the VLANs, assign the access ports, then build the link between switches.",
      "VLANs are made in global configuration (vlan 10, then name). Ports are set in interface configuration with switchport commands.",
      "On fa0/8: switchport mode trunk, switchport trunk native vlan 99, switchport trunk allowed vlan 10,20. Do the same on both switches.",
    ],
    lesson: "An access port puts untagged frames into one VLAN. A trunk carries several VLANs and tags each frame with its VLAN ID, except the native VLAN, which travels untagged and so must match on both ends.",
    solution: [vlanSwitch("SW1", ["fa0/1", "fa0/2"]), vlanSwitch("SW2", ["fa0/1", "fa0/2"])],
  },
  {
    id: "floating-static",
    title: "The spare cable",
    brief: "Two sites are joined by a main link and a spare one. Route over the main link, and have the spare take over by itself if the main cable is pulled.",
    tasks: [
      "Address the spare link: R1 g0/2 is 10.0.1.1/30 and R2 g0/2 is 10.0.1.2/30.",
      "On both routers add a static route to the other LAN over the main link (R1 next hop 10.0.0.2, R2 next hop 10.0.0.1).",
      "On both routers add a backup route over the spare link with administrative distance 200.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 90, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 110, y: 90, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.0.1/30" } },
        { name: "R2", kind: "router", x: 210, y: 90, ifaceIps: { "g0/0": "10.0.0.2/30", "g0/1": "192.168.2.1/24" } },
        { name: "PC2", kind: "host", x: 290, y: 90, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R1:g0/2", "R2:g0/2"], ["R2:g0/1", "PC2:eth0"]],
    },
    checks: [
      reaches("PC1", "PC2", "192.168.2.10"),
      reaches("PC2", "PC1", "192.168.1.10"),
      { kind: "show", device: "R1", command: "show ip route", line: "^S\\s+192\\.168\\.2\\.0/24 \\[1/0\\] via 10\\.0\\.0\\.2", label: "R1 routes over the main link" },
      { kind: "show", device: "R2", command: "show ip route", line: "^S\\s+192\\.168\\.1\\.0/24 \\[1/0\\] via 10\\.0\\.0\\.1", label: "R2 routes over the main link" },
      { kind: "show", device: "R1", command: "show running-config", line: "^ip route 192\\.168\\.2\\.0 255\\.255\\.255\\.0 10\\.0\\.1\\.2 200$", label: "R1 holds a backup route at distance 200" },
      { kind: "show", device: "R2", command: "show running-config", line: "^ip route 192\\.168\\.1\\.0 255\\.255\\.255\\.0 10\\.0\\.1\\.1 200$", label: "R2 holds a backup route at distance 200" },
      { kind: "ping", from: "PC1", to: "192.168.2.10", expect: "ok", down: ["R1:g0/1", "R2:g0/0"], label: "PC1 still reaches PC2 with the main cable pulled" },
    ],
    hints: [
      "A router only knows its connected networks until you teach it more. Both directions need teaching.",
      "ip route takes a network, a mask, a next hop and, optionally, a distance. Lower distance wins.",
      "On R1: ip route 192.168.2.0 255.255.255.0 10.0.0.2 and the same again with 10.0.1.2 200. Mirror it on R2.",
    ],
    lesson: "A floating static route is an ordinary static route with a worse (higher) administrative distance. It stays out of the routing table until the preferred route disappears.",
    solution: [
      ["R1", ["enable", "configure terminal", "interface g0/2", "ip address 10.0.1.1 255.255.255.252", "exit", "ip route 192.168.2.0 255.255.255.0 10.0.0.2", "ip route 192.168.2.0 255.255.255.0 10.0.1.2 200"]],
      ["R2", ["enable", "configure terminal", "interface g0/2", "ip address 10.0.1.2 255.255.255.252", "exit", "ip route 192.168.1.0 255.255.255.0 10.0.0.1", "ip route 192.168.1.0 255.255.255.0 10.0.1.1 200"]],
    ],
  },
  {
    id: "ospf-three",
    title: "Let the routers talk",
    brief: "Three routers in a row, all addressed, none with a route beyond its own cables. Run single-area OSPF so the two LANs reach each other, and keep OSPF hellos off the LANs.",
    tasks: [
      "Run OSPF process 1 in area 0 on R1, R2 and R3, covering every addressed interface.",
      "Set the router IDs to 1.1.1.1, 2.2.2.2 and 3.3.3.3.",
      "Make the LAN interfaces (g0/0 on R1 and R3) passive.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 24, y: 90, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 90, y: 90, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.12.1/30" } },
        { name: "R2", kind: "router", x: 160, y: 90, ifaceIps: { "g0/0": "10.0.12.2/30", "g0/1": "10.0.23.1/30" } },
        { name: "R3", kind: "router", x: 230, y: 90, ifaceIps: { "g0/0": "192.168.3.1/24", "g0/1": "10.0.23.2/30" } },
        { name: "PC3", kind: "host", x: 296, y: 90, ip: "192.168.3.10/24", gateway: "192.168.3.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "R3:g0/1"], ["R3:g0/0", "PC3:eth0"]],
    },
    checks: [
      reaches("PC1", "PC3", "192.168.3.10"),
      reaches("PC3", "PC1", "192.168.1.10"),
      ...["1.1.1.1", "3.3.3.3"].map((id): LabCheck => ({ kind: "show", device: "R2", command: "show ip ospf neighbor", line: `^${id.replaceAll(".", "\\.")}\\s+\\d+\\s+FULL/`, label: `R2 is FULL with neighbour ${id}` })),
      { kind: "show", device: "R1", command: "show ip ospf neighbor", line: "^2\\.2\\.2\\.2\\s+\\d+\\s+FULL/", label: "R1 sees R2 as 2.2.2.2" },
      { kind: "show", device: "R1", command: "show ip route", line: "^O\\s+192\\.168\\.3\\.0/24 ", label: "R1 learns the far LAN from OSPF" },
      ...["R1", "R3"].map((r): LabCheck => ({ kind: "show", device: r, command: "show running-config", section: "router ospf 1", line: "^ passive-interface GigabitEthernet0/0$", label: `${r}: the LAN interface is passive` })),
    ],
    hints: [
      "Each router needs to be told which of its interfaces take part. Neighbours only form where both ends do.",
      "Under router ospf 1, a network statement takes an address and a wildcard mask (the inverse of the subnet mask): /30 is 0.0.0.3.",
      "R1: router-id 1.1.1.1, network 192.168.1.0 0.0.0.255 area 0, network 10.0.12.0 0.0.0.3 area 0, passive-interface g0/0. Follow the same pattern on R2 and R3.",
    ],
    lesson: "A network statement picks interfaces whose address falls in the range; OSPF then advertises their subnets. A passive interface is still advertised but sends no hellos, so no neighbour can form on a user LAN.",
    solution: [
      ospfRouter("R1", "1.1.1.1", ["192.168.1.0 0.0.0.255", "10.0.12.0 0.0.0.3"], true),
      ospfRouter("R2", "2.2.2.2", ["10.0.12.0 0.0.0.3", "10.0.23.0 0.0.0.3"], false),
      ospfRouter("R3", "3.3.3.3", ["192.168.3.0 0.0.0.255", "10.0.23.0 0.0.0.3"], true),
    ],
  },
  {
    id: "pat-edge",
    title: "One address for the office",
    brief: "The office uses private addresses and the outside server has no route back to them. Share R1's outside address with PAT, but the lobby kiosk (PC2) must not get out at all.",
    tasks: [
      "Mark R1 g0/0 as NAT inside and g0/1 as NAT outside.",
      "Overload g0/1 for sources in 192.168.1.0/24, chosen by an access list.",
      "Have R1 filter PC2 (192.168.1.11) so nothing it sends reaches the outside server, without affecting PC1.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 40, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "PC2", kind: "host", x: 30, y: 130, ip: "192.168.1.11/24", gateway: "192.168.1.1" },
        { name: "SW1", kind: "switch", x: 110, y: 85 },
        { name: "R1", kind: "router", x: 200, y: 85, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "203.0.113.1/24" } },
        { name: "Server", kind: "host", x: 290, y: 85, ip: "203.0.113.50/24" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/8", "R1:g0/0"], ["R1:g0/1", "Server:eth0"]],
    },
    checks: [
      reaches("PC1", "the server", "203.0.113.50"),
      { kind: "ping", from: "PC2", to: "203.0.113.50", expect: "filtered", label: "R1 filters PC2's traffic to the server" },
      reaches("PC2", "PC1", "192.168.1.10"),
      { kind: "show", device: "R1", command: "show running-config", line: "^ip nat inside source list \\S+ interface GigabitEthernet0/1 overload$", label: "PAT overloads g0/1 from a source list" },
      { kind: "show", device: "R1", command: "show ip nat translations", after: [{ from: "PC1", to: "203.0.113.50" }], line: "^icmp\\s+203\\.0\\.113\\.1:\\d+\\s+192\\.168\\.1\\.10:", label: "PC1 appears in the translation table as 203.0.113.1" },
    ],
    hints: [
      "PAT needs three things: which side is inside, which is outside, and which sources to translate.",
      "Interfaces take ip nat inside or ip nat outside. The global ip nat inside source command ties an access list to the outside interface with overload.",
      "access-list 1 permit 192.168.1.0 0.0.0.255 picks the NAT sources. To block PC2, deny ip host 192.168.1.11 any in list 100, then permit ip any any, and apply it in on g0/0.",
    ],
    lesson: "PAT shares one address by keeping ports (for ping, the ICMP identifier) apart. The NAT source list only chooses what gets translated; to block a host outright, filter it with an interface access list.",
    solution: [["R1", [
      "enable", "configure terminal",
      "access-list 1 permit 192.168.1.0 0.0.0.255",
      "access-list 100 deny ip host 192.168.1.11 any", "access-list 100 permit ip any any",
      "interface g0/0", "ip nat inside", "ip access-group 100 in",
      "interface g0/1", "ip nat outside", "exit",
      "ip nat inside source list 1 interface g0/1 overload",
    ]]],
  },
  {
    id: "acl-placement",
    title: "Put the filter in the right place",
    brief: "Staff and guests share an office LAN. Guests must not reach Payroll, and staff must not reach the test Lab. Everything else stays open. Routing is already done; the work is choosing the kind of access list, the router, the interface and the direction.",
    tasks: [
      "Keep PC2 (guest) away from Payroll with a standard access list on R2, placed so PC2 can still reach the Lab.",
      "Keep PC1 (staff) away from the Lab with an extended access list on R1, so the traffic is dropped before it crosses the link.",
      "Leave all other traffic alone.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 24, y: 40, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "PC2", kind: "host", x: 24, y: 140, ip: "192.168.1.11/24", gateway: "192.168.1.1" },
        { name: "SW1", kind: "switch", x: 82, y: 90 },
        { name: "R1", kind: "router", x: 142, y: 90, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.0.1/30" }, routes: ["192.168.2.0/24 via 10.0.0.2", "192.168.3.0/24 via 10.0.0.2"] },
        { name: "R2", kind: "router", x: 216, y: 90, ifaceIps: { "g0/0": "10.0.0.2/30", "g0/1": "192.168.2.1/24", "g0/2": "192.168.3.1/24" }, routes: ["192.168.1.0/24 via 10.0.0.1"] },
        { name: "Payroll", kind: "host", x: 290, y: 40, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
        { name: "Lab", kind: "host", x: 290, y: 140, ip: "192.168.3.10/24", gateway: "192.168.3.1" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/8", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "Payroll:eth0"], ["R2:g0/2", "Lab:eth0"]],
    },
    checks: [
      reaches("PC1", "Payroll", "192.168.2.10"),
      reaches("PC2", "the Lab", "192.168.3.10"),
      reaches("Lab", "Payroll", "192.168.2.10"),
      { kind: "ping", from: "PC2", to: "192.168.2.10", expect: "filtered", label: "A router refuses PC2's traffic to Payroll" },
      { kind: "ping", from: "PC1", to: "192.168.3.10", expect: "filtered", label: "A router refuses PC1's traffic to the Lab" },
      { kind: "show", device: "R2", command: "show running-config", line: "^(access-list ([1-9]\\d?|1[3-9]\\d\\d) |ip access-list standard )", label: "R2 has a standard access list" },
      { kind: "show", device: "R2", command: "show running-config", section: "interface GigabitEthernet0/1", line: "^ ip access-group \\S+ out$", label: "R2 filters outbound on the Payroll interface" },
      { kind: "show", device: "R1", command: "show running-config", line: "^(access-list (1\\d\\d|2[0-6]\\d\\d) |ip access-list extended )", label: "R1 has an extended access list" },
      { kind: "show", device: "R1", command: "show running-config", section: "interface GigabitEthernet0/0", line: "^ ip access-group \\S+ in$", label: "R1 filters inbound on the office interface" },
    ],
    hints: [
      "Ask what each kind of list can match. One sees only the source address; the other sees source and destination.",
      "A source-only list placed early blocks that source from everywhere, so it goes near the destination. A list that names both ends can go near the source.",
      "R2: access-list 1 deny host 192.168.1.11, access-list 1 permit any, then ip access-group 1 out on g0/1. R1: access-list 101 deny ip host 192.168.1.10 host 192.168.3.10, access-list 101 permit ip any any, then ip access-group 101 in on g0/0.",
    ],
    lesson: "Standard lists match only the source, so put them close to the destination. Extended lists match source and destination, so put them close to the source and save the bandwidth. Every list ends in an implicit deny, so permit what should still pass.",
    solution: [
      ["R2", ["enable", "configure terminal", "access-list 1 deny host 192.168.1.11", "access-list 1 permit any", "interface g0/1", "ip access-group 1 out"]],
      ["R1", ["enable", "configure terminal", "access-list 101 deny ip host 192.168.1.10 host 192.168.3.10", "access-list 101 permit ip any any", "interface g0/0", "ip access-group 101 in"]],
    ],
  },
  {
    id: "static-nat",
    title: "Publish the server",
    brief: "A server on a private address has to be reachable from a customer on the outside, at 203.0.113.10. Nothing else behind or on R1 should answer the outside. The simulator tests with ping, so allow ICMP to stand in for the real service.",
    tasks: [
      "Mark R1 g0/0 as NAT inside and g0/1 as NAT outside.",
      "Map the server, 192.168.1.20, one to one to 203.0.113.10.",
      "Filter inbound on g0/1 so outsiders can send ICMP to 203.0.113.10 and nothing else.",
    ],
    spec: {
      devices: [
        { name: "Server", kind: "host", x: 30, y: 40, ip: "192.168.1.20/24", gateway: "192.168.1.1" },
        { name: "PC1", kind: "host", x: 30, y: 130, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "SW1", kind: "switch", x: 110, y: 85 },
        { name: "R1", kind: "router", x: 200, y: 85, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "203.0.113.1/24" } },
        { name: "Customer", kind: "host", x: 286, y: 85, ip: "203.0.113.50/24" },
      ],
      cables: [["Server:eth0", "SW1:fa0/1"], ["PC1:eth0", "SW1:fa0/2"], ["SW1:fa0/8", "R1:g0/0"], ["R1:g0/1", "Customer:eth0"]],
    },
    checks: [
      reaches("Customer", "the published address", "203.0.113.10"),
      reaches("Server", "the customer", "203.0.113.50"),
      reaches("PC1", "the server", "192.168.1.20"),
      { kind: "show", device: "R1", command: "show ip nat translations", line: "^---\\s+203\\.0\\.113\\.10\\s+192\\.168\\.1\\.20\\s", label: "R1 holds a static translation for the server" },
      { kind: "ping", from: "Customer", to: "203.0.113.1", expect: "filtered", label: "R1 refuses outsiders pinging its own address" },
    ],
    hints: [
      "A one-to-one mapping works in both directions, unlike overload, which only remembers connections started inside.",
      "ip nat inside source static takes the inside local address, then the inside global one. The inbound filter is checked before the address is translated back.",
      "ip nat inside source static 192.168.1.20 203.0.113.10, then access-list 100 permit icmp any host 203.0.113.10 and ip access-group 100 in on g0/1.",
    ],
    lesson: "Static NAT gives an inside host a fixed outside address, so outsiders can start the conversation. An inbound list on the outside interface runs before the translation, so it must name the inside global address, not the private one.",
    solution: [["R1", [
      "enable", "configure terminal",
      "ip nat inside source static 192.168.1.20 203.0.113.10",
      "access-list 100 permit icmp any host 203.0.113.10",
      "interface g0/0", "ip nat inside",
      "interface g0/1", "ip nat outside", "ip access-group 100 in",
    ]]],
  },
  {
    id: "dhcp-relay",
    title: "One server, two floors",
    brief: "Both floors use DHCP, but the only DHCP server sits two routers away. It already has a pool for each floor. Neither PC gets an address.",
    tasks: [
      "Have R1 relay DHCP from both floor interfaces (g0/0 and g0/2) to 10.0.0.5.",
      "Make sure the server's answers can get back: check what R2 knows how to reach.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 30, y: 40, dhcp: true },
        { name: "PC2", kind: "host", x: 30, y: 140, dhcp: true },
        { name: "R1", kind: "router", x: 115, y: 90, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.12.1/30", "g0/2": "192.168.2.1/24" }, routes: ["10.0.0.0/24 via 10.0.12.2"] },
        { name: "R2", kind: "router", x: 205, y: 90, ifaceIps: { "g0/0": "10.0.12.2/30", "g0/1": "10.0.0.1/24" } },
        { name: "DHCP", kind: "host", x: 290, y: 90, ip: "10.0.0.5/24", gateway: "10.0.0.1", dhcpPools: ["FLOOR1 192.168.1.0/24 gateway 192.168.1.1", "FLOOR2 192.168.2.0/24 gateway 192.168.2.1"] },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["PC2:eth0", "R1:g0/2"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "DHCP:eth0"]],
    },
    checks: [
      { kind: "lease", host: "PC1", subnet: "192.168.1.0/24", gateway: "192.168.1.1", label: "PC1 is leased an address for its floor" },
      { kind: "lease", host: "PC2", subnet: "192.168.2.0/24", gateway: "192.168.2.1", label: "PC2 is leased an address for its floor" },
      reaches("PC1", "the server", "10.0.0.5"),
      reaches("PC2", "the server", "10.0.0.5"),
    ],
    hints: [
      "A client with no address can only broadcast, and a router does not forward broadcasts.",
      "ip helper-address goes on the interface that faces the clients. The relay writes that interface's address into the request, and the server replies to it.",
      "R1: ip helper-address 10.0.0.5 on g0/0 and on g0/2. R2: ip route 192.168.1.0 255.255.255.0 10.0.12.1 and ip route 192.168.2.0 255.255.255.0 10.0.12.1.",
    ],
    lesson: "A relay turns the client's broadcast into a unicast and fills in giaddr with its own interface address. The server picks the pool from giaddr and sends the reply there, so it needs a route back to every relayed subnet.",
    solution: [
      ["R1", ["enable", "configure terminal", "interface g0/0", "ip helper-address 10.0.0.5", "interface g0/2", "ip helper-address 10.0.0.5"]],
      ["R2", ["enable", "configure terminal", "ip route 192.168.1.0 255.255.255.0 10.0.12.1", "ip route 192.168.2.0 255.255.255.0 10.0.12.1"]],
    ],
  },
  {
    id: "ospf-cost",
    title: "Take the long way",
    brief: "R1 and R3 have a direct link, but it is a metered backup. OSPF is already running and picks it because it is the shorter path. Make traffic between the two LANs go through R2, and still fall back to the direct link if that path fails.",
    tasks: [
      "Change OSPF interface costs so R1 reaches 192.168.3.0/24 through R2, and R3 reaches 192.168.1.0/24 through R2.",
      "Keep the direct link (g0/2 on R1 and R3) in OSPF so it can take over.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 24, y: 150, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
        { name: "R1", kind: "router", x: 86, y: 150, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.12.1/30", "g0/2": "10.0.13.1/30" } },
        { name: "R2", kind: "router", x: 160, y: 60, ifaceIps: { "g0/0": "10.0.12.2/30", "g0/1": "10.0.23.1/30" } },
        { name: "R3", kind: "router", x: 234, y: 150, ifaceIps: { "g0/0": "192.168.3.1/24", "g0/1": "10.0.23.2/30", "g0/2": "10.0.13.2/30" } },
        { name: "PC3", kind: "host", x: 296, y: 150, ip: "192.168.3.10/24", gateway: "192.168.3.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "R3:g0/1"], ["R1:g0/2", "R3:g0/2"], ["R3:g0/0", "PC3:eth0"]],
    },
    preconfig: [
      ospfRouter("R1", "1.1.1.1", ["192.168.1.0 0.0.0.255", "10.0.0.0 0.0.255.255"], true),
      ospfRouter("R2", "2.2.2.2", ["10.0.0.0 0.0.255.255"], false),
      ospfRouter("R3", "3.3.3.3", ["192.168.3.0 0.0.0.255", "10.0.0.0 0.0.255.255"], true),
    ],
    checks: [
      reaches("PC1", "PC3", "192.168.3.10"),
      { kind: "show", device: "R1", command: "show ip route", line: "^O\\s+192\\.168\\.3\\.0/24 \\[110/\\d+\\] via 10\\.0\\.12\\.2,", never: "via 10\\.0\\.13\\.2\\b", label: "R1 reaches the far LAN through R2 only" },
      { kind: "show", device: "R3", command: "show ip route", line: "^O\\s+192\\.168\\.1\\.0/24 \\[110/\\d+\\] via 10\\.0\\.23\\.1,", never: "via 10\\.0\\.13\\.1\\b", label: "R3 reaches the far LAN through R2 only" },
      { kind: "ping", from: "PC1", to: "192.168.3.10", expect: "ok", down: ["R1:g0/1", "R2:g0/0"], label: "With the R1 to R2 cable pulled, PC1 still reaches PC3" },
      { kind: "ping", from: "PC1", to: "192.168.3.10", expect: "ok", down: ["R2:g0/1", "R3:g0/1"], label: "With the R2 to R3 cable pulled, PC1 still reaches PC3" },
    ],
    hints: [
      "OSPF adds up the cost of every outgoing interface on the way, and the lowest total wins. show ip route prints it after the 110.",
      "Every link here costs 1. The path through R2 totals 3 and the direct one 2, so the direct link must cost more than 2.",
      "On R1 and on R3: interface g0/2, ip ospf cost 10.",
    ],
    lesson: "OSPF cost is added along the outgoing interfaces, so each direction is decided separately: change both ends or the two directions take different paths. A tie installs both routes and shares the traffic.",
    solution: ["R1", "R3"].map((r): [string, string[]] => [r, ["enable", "configure terminal", "interface g0/2", "ip ospf cost 10"]]),
  },
  {
    id: "default-isp",
    title: "The way out",
    brief: "The office has a public block, 203.0.113.0/28, and the provider already routes it to your edge router R2. Inside, nobody knows the way out. Use default routes rather than listing internet networks.",
    tasks: [
      "Give R1 a default route towards R2.",
      "Give R2 a default route towards the ISP (192.0.2.2).",
      "Make sure replies arriving at R2 can reach the office LAN.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 24, y: 90, ip: "203.0.113.10/28", gateway: "203.0.113.1" },
        { name: "R1", kind: "router", x: 88, y: 90, ifaceIps: { "g0/0": "203.0.113.1/28", "g0/1": "10.0.0.1/30" } },
        { name: "R2", kind: "router", x: 160, y: 90, ifaceIps: { "g0/0": "10.0.0.2/30", "g0/1": "192.0.2.1/30" } },
        { name: "ISP", kind: "router", x: 232, y: 90, ifaceIps: { "g0/0": "192.0.2.2/30", "g0/1": "198.51.100.1/24" }, routes: ["203.0.113.0/28 via 192.0.2.1"] },
        { name: "Web", kind: "host", x: 296, y: 90, ip: "198.51.100.10/24", gateway: "198.51.100.1" },
      ],
      cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "ISP:g0/0"], ["ISP:g0/1", "Web:eth0"]],
    },
    checks: [
      reaches("PC1", "the web server", "198.51.100.10"),
      reaches("Web", "PC1", "203.0.113.10"),
      { kind: "show", device: "R1", command: "show ip route", line: "^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 10\\.0\\.0\\.2", label: "R1 has a default route to R2" },
      { kind: "show", device: "R2", command: "show ip route", line: "^S\\*\\s+0\\.0\\.0\\.0/0 \\[1/0\\] via 192\\.0\\.2\\.2", label: "R2 has a default route to the ISP" },
    ],
    hints: [
      "A default route matches every destination, but any more specific route beats it.",
      "It is written as network 0.0.0.0 with mask 0.0.0.0. R2 also needs to know where 203.0.113.0/28 lives.",
      "R1: ip route 0.0.0.0 0.0.0.0 10.0.0.2. R2: ip route 0.0.0.0 0.0.0.0 192.0.2.2 and ip route 203.0.113.0 255.255.255.240 10.0.0.1.",
    ],
    lesson: "Longest prefix match puts 0.0.0.0/0 last, so it is used only when nothing else fits. Without a specific route back to the LAN, R2 would send replies out of its own default to the ISP, which returns them: a routing loop that ends when TTL runs out.",
    solution: [
      ["R1", ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 10.0.0.2"]],
      ["R2", ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 192.0.2.2", "ip route 203.0.113.0 255.255.255.240 10.0.0.1"]],
    ],
  },
  {
    id: "switch-and-router",
    title: "Build the floor",
    brief: "A new floor: two switches and a router with nothing configured on the office side. Staff are VLAN 10, guests VLAN 20. R1 routes between them over one cable per VLAN. Guests must not reach the file server.",
    tasks: [
      "On both switches create VLANs 10 and 20, and make fa0/8 a trunk.",
      "SW1: PC1 (fa0/1) in VLAN 10, PC2 (fa0/2) in VLAN 20. SW2: R1 g0/0 (fa0/1) in VLAN 10, R1 g0/1 (fa0/2) and PC3 (fa0/3) in VLAN 20.",
      "Address R1: g0/0 is 192.168.10.1/24 and g0/1 is 192.168.20.1/24.",
      "Stop the guest subnet, 192.168.20.0/24, reaching the server with an access list on R1.",
    ],
    spec: {
      devices: [
        { name: "PC1", kind: "host", x: 24, y: 40, ip: "192.168.10.10/24", gateway: "192.168.10.1" },
        { name: "PC2", kind: "host", x: 24, y: 140, ip: "192.168.20.10/24", gateway: "192.168.20.1" },
        { name: "SW1", kind: "switch", x: 90, y: 90 },
        { name: "SW2", kind: "switch", x: 165, y: 90 },
        { name: "PC3", kind: "host", x: 165, y: 170, ip: "192.168.20.11/24", gateway: "192.168.20.1" },
        { name: "R1", kind: "router", x: 235, y: 90, ifaceIps: { "g0/2": "10.0.0.1/24" } },
        { name: "Server", kind: "host", x: 296, y: 90, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
      ],
      cables: [["PC1:eth0", "SW1:fa0/1"], ["PC2:eth0", "SW1:fa0/2"], ["SW1:fa0/8", "SW2:fa0/8"], ["SW2:fa0/1", "R1:g0/0"], ["SW2:fa0/2", "R1:g0/1"], ["SW2:fa0/3", "PC3:eth0"], ["R1:g0/2", "Server:eth0"]],
    },
    checks: [
      reaches("PC1", "PC2 through R1", "192.168.20.10"),
      reaches("PC2", "PC3", "192.168.20.11"),
      reaches("PC1", "the server", "10.0.0.10"),
      { kind: "ping", from: "PC2", to: "10.0.0.10", expect: "filtered", label: "R1 filters PC2's traffic to the server" },
      { kind: "ping", from: "PC3", to: "10.0.0.10", expect: "filtered", label: "R1 filters PC3's traffic to the server" },
      { kind: "show", device: "SW1", command: "show vlan brief", line: "^10\\s.*Fa0/1\\b", label: "SW1: fa0/1 is in VLAN 10" },
      { kind: "show", device: "SW1", command: "show vlan brief", line: "^20\\s.*Fa0/2\\b", label: "SW1: fa0/2 is in VLAN 20" },
      { kind: "show", device: "SW2", command: "show vlan brief", line: "^10\\s.*Fa0/1\\b", label: "SW2: fa0/1 is in VLAN 10" },
      { kind: "show", device: "SW2", command: "show vlan brief", line: "^20\\s.*Fa0/2, Fa0/3\\b", label: "SW2: fa0/2 and fa0/3 are in VLAN 20" },
      ...["SW1", "SW2"].map((sw): LabCheck => ({ kind: "show", device: sw, command: "show running-config", section: "interface FastEthernet0/8", line: "^ switchport mode trunk$", label: `${sw}: fa0/8 is a trunk` })),
    ],
    hints: [
      "Work outwards: layer 2 first (VLANs, access ports, trunk), then the router's addresses, then the filter.",
      "A router port plugged into an access port belongs to that VLAN without any VLAN setting of its own. For the filter, a source-only list placed next to the server is enough.",
      "R1: access-list 1 deny 192.168.20.0 0.0.0.255, access-list 1 permit any, then ip access-group 1 out on g0/2.",
    ],
    lesson: "Each VLAN is its own broadcast domain and subnet, so traffic between VLANs has to pass through a router. One cable per VLAN works for two; a router on a stick or a layer 3 switch does the same job without a port for every VLAN.",
    solution: [
      ["SW1", ["enable", "configure terminal", "vlan 10", "vlan 20", "exit", "interface fa0/1", "switchport access vlan 10", "interface fa0/2", "switchport access vlan 20", "interface fa0/8", "switchport mode trunk"]],
      ["SW2", ["enable", "configure terminal", "vlan 10", "vlan 20", "exit", "interface fa0/1", "switchport access vlan 10", "interface fa0/2", "switchport access vlan 20", "interface fa0/3", "switchport access vlan 20", "interface fa0/8", "switchport mode trunk"]],
      ["R1", ["enable", "configure terminal", "interface g0/0", "ip address 192.168.10.1 255.255.255.0", "interface g0/1", "ip address 192.168.20.1 255.255.255.0", "exit", "access-list 1 deny 192.168.20.0 0.0.0.255", "access-list 1 permit any", "interface g0/2", "ip access-group 1 out"]],
    ],
  },
];
