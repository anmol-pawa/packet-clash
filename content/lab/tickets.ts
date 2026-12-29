// The 15 trouble tickets (8.8). Nine run on the simulator; six replay authored traces whose
// numbers come from the lib/net solvers.
import { maxConnsPerSec, windowLimitedBps, windowScaleShift, bdpBytes } from "@/lib/net/perf";
import { arpLines, hostConfigLines, lookupLines, pingLines, showLines, tracerouteLines, type Cause, type Relevance, type Ticket, type TicketCommand } from "@/lib/net/tickets";
import type { TopoSpec } from "@/lib/net/sim/topology";

const cmd = (id: string, label: string, kind: Relevance, run: () => string[], note: string): TicketCommand => ({ id, label, kind, run, note });
const said = (id: string, label: string, kind: Relevance, lines: string[], note: string): TicketCommand => cmd(id, label, kind, () => lines, note);
const cause = (id: string, text: string, repair?: Cause["repair"]): Cause => ({ id, text, repair });
const edit = (name: string, patch: Partial<TopoSpec["devices"][number]>) => (s: TopoSpec): TopoSpec => ({
  ...s, devices: s.devices.map((d) => (d.name === name ? { ...d, ...patch } : d)),
});

// --- 1. only large uploads fail ---
const uploads: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 30, y: 120, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "R1", kind: "router", x: 110, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "172.16.0.1/30" }, routes: ["10.0.0.0/24 via 172.16.0.2"],
      services: ["acl EDGE: deny icmp host 172.16.0.2 any", "acl EDGE: permit ip any any", "apply g0/1 in EDGE"] },
    { name: "R2", kind: "router", x: 210, y: 120, ifaceIps: { "g0/0": "172.16.0.2/30", "g0/1": "10.0.0.1/24" }, routes: ["192.168.1.0/24 via 172.16.0.1"], ifaceMtu: { "g0/1": 1400 } },
    { name: "Files", kind: "host", x: 290, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
  ],
  cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "Files:eth0"]],
};

// --- 2. one office cannot reach the intranet ---
const office: TopoSpec = {
  devices: [
    { name: "PC-Leeds", kind: "host", x: 30, y: 60, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
    { name: "R-Leeds", kind: "router", x: 110, y: 60, ifaceIps: { "g0/0": "192.168.2.1/24", "g0/1": "172.16.2.2/30" }, routes: ["10.0.0.0/24 via 172.16.2.1"] },
    { name: "PC-York", kind: "host", x: 30, y: 180, ip: "192.168.3.10/24", gateway: "192.168.3.1" },
    { name: "R-York", kind: "router", x: 110, y: 180, ifaceIps: { "g0/0": "192.168.3.1/24", "g0/1": "172.16.3.2/30" }, routes: ["10.0.0.0/24 via 172.16.3.1"] },
    { name: "R-HQ", kind: "router", x: 200, y: 120, ifaceIps: { "g0/0": "172.16.2.1/30", "g0/1": "172.16.3.1/30", "g0/2": "10.0.0.1/24" }, routes: ["192.168.2.0/24 via 172.16.2.2"] },
    { name: "Intranet", kind: "host", x: 290, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
  ],
  cables: [["PC-Leeds:eth0", "R-Leeds:g0/0"], ["R-Leeds:g0/1", "R-HQ:g0/0"], ["PC-York:eth0", "R-York:g0/0"], ["R-York:g0/1", "R-HQ:g0/1"], ["R-HQ:g0/2", "Intranet:eth0"]],
};

// --- 3. intermittent drops: duplicate address ---
const twins: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 40, y: 60, ip: "192.168.1.20/24", gateway: "192.168.1.1" },
    { name: "SW1", kind: "switch", x: 150, y: 120 },
    { name: "Printer", kind: "host", x: 270, y: 60, ip: "192.168.1.50/24", gateway: "192.168.1.1" },
    { name: "NewCam", kind: "host", x: 270, y: 180, ip: "192.168.1.50/24", gateway: "192.168.1.1" },
    { name: "R1", kind: "router", x: 40, y: 180, ifaceIps: { "g0/0": "192.168.1.1/24" } },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["Printer:eth0", "SW1:fa0/2"], ["NewCam:eth0", "SW1:fa0/3"], ["R1:g0/0", "SW1:fa0/4"]],
};

// --- 4. new floor gets no address ---
const floor: TopoSpec = {
  devices: [
    { name: "Desk1", kind: "host", x: 30, y: 60, dhcp: true },
    { name: "Desk2", kind: "host", x: 30, y: 180, dhcp: true },
    { name: "SW1", kind: "switch", x: 110, y: 120 },
    { name: "R1", kind: "router", x: 190, y: 120, ifaceIps: { "g0/0": "192.168.4.1/24", "g0/1": "10.0.0.1/24" }, services: [] },
    { name: "DHCP", kind: "host", x: 280, y: 120, ip: "10.0.0.5/24", gateway: "10.0.0.1", dhcpPools: ["FLOOR4 192.168.4.0/24 gateway 192.168.4.1"] },
  ],
  cables: [["Desk1:eth0", "SW1:fa0/1"], ["Desk2:eth0", "SW1:fa0/2"], ["SW1:fa0/3", "R1:g0/0"], ["R1:g0/1", "DHCP:eth0"]],
};

// --- 5. "the internet is down": DHCP hands out a dead resolver ---
const names: TopoSpec = {
  devices: [
    { name: "Laptop", kind: "host", x: 30, y: 120, dhcp: true },
    { name: "SW1", kind: "switch", x: 110, y: 120 },
    { name: "R1", kind: "router", x: 110, y: 40, ifaceIps: { "g0/0": "10.0.0.1/24" } },
    { name: "DHCP", kind: "host", x: 220, y: 40, ip: "10.0.0.5/24", gateway: "10.0.0.1", dhcpPools: ["LAN 10.0.0.0/24 gateway 10.0.0.1 dns 10.0.0.35"] },
    { name: "DNS", kind: "host", x: 260, y: 120, ip: "10.0.0.53/24", gateway: "10.0.0.1", dnsRecords: ["wiki.corp.example 10.0.0.80"] },
    { name: "Wiki", kind: "host", x: 220, y: 200, ip: "10.0.0.80/24", gateway: "10.0.0.1" },
  ],
  cables: [["Laptop:eth0", "SW1:fa0/1"], ["R1:g0/0", "SW1:fa0/2"], ["DHCP:eth0", "SW1:fa0/3"], ["DNS:eth0", "SW1:fa0/4"], ["Wiki:eth0", "SW1:fa0/5"]],
};

// --- 6. one desk, wrong VLAN ---
const desk: TopoSpec = {
  devices: [
    { name: "Asha", kind: "host", x: 30, y: 60, ip: "192.168.10.11/24", gateway: "192.168.10.1" },
    { name: "Ben", kind: "host", x: 30, y: 180, ip: "192.168.10.12/24", gateway: "192.168.10.1" },
    { name: "SW1", kind: "switch", x: 140, y: 120, ports: ["fa0/1 access 10", "fa0/2 access 20", "fa0/3 access 10"] },
    { name: "R1", kind: "router", x: 220, y: 120, ifaceIps: { "g0/0": "192.168.10.1/24", "g0/1": "10.0.0.1/24" } },
    { name: "App", kind: "host", x: 300, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
  ],
  cables: [["Asha:eth0", "SW1:fa0/1"], ["Ben:eth0", "SW1:fa0/2"], ["SW1:fa0/3", "R1:g0/0"], ["R1:g0/1", "App:eth0"]],
};

// --- 7. after last night's change: ACL order ---
const aclLines = (first: string, second: string) => [`acl SERVERS: ${first}`, `acl SERVERS: ${second}`, "acl SERVERS: permit ip any any", "apply g0/0 in SERVERS"];
const aclDeny = "deny ip 192.168.1.0 0.0.0.255 any";
const aclPermit = "permit ip host 192.168.1.10 any";
const change: TopoSpec = {
  devices: [
    { name: "Finance", kind: "host", x: 30, y: 60, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "Intern", kind: "host", x: 30, y: 180, ip: "192.168.1.11/24", gateway: "192.168.1.1" },
    { name: "SW1", kind: "switch", x: 110, y: 120 },
    { name: "R1", kind: "router", x: 200, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "10.0.0.1/24" }, services: aclLines(aclDeny, aclPermit) },
    { name: "Ledger", kind: "host", x: 290, y: 120, ip: "10.0.0.10/24", gateway: "10.0.0.1" },
  ],
  cables: [["Finance:eth0", "SW1:fa0/1"], ["Intern:eth0", "SW1:fa0/2"], ["SW1:fa0/3", "R1:g0/0"], ["R1:g0/1", "Ledger:eth0"]],
};

// --- 8. new subnet has no internet: NAT ---
const nat: TopoSpec = {
  devices: [
    { name: "Old-PC", kind: "host", x: 30, y: 60, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "New-PC", kind: "host", x: 30, y: 180, ip: "192.168.5.10/24", gateway: "192.168.5.1" },
    { name: "R1", kind: "router", x: 120, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "203.0.113.2/30", "g0/2": "192.168.5.1/24" }, routes: ["0.0.0.0/0 via 203.0.113.1"],
      services: ["nat inside g0/0", "nat outside g0/1", "nat overload g0/1"] },
    { name: "ISP", kind: "router", x: 210, y: 120, ifaceIps: { "g0/0": "203.0.113.1/30", "g0/1": "198.51.100.1/24" } },
    { name: "Web", kind: "host", x: 295, y: 120, ip: "198.51.100.10/24", gateway: "198.51.100.1" },
  ],
  cables: [["Old-PC:eth0", "R1:g0/0"], ["New-PC:eth0", "R1:g0/2"], ["R1:g0/1", "ISP:g0/0"], ["ISP:g0/1", "Web:eth0"]],
};

// --- 9. routing loop: a mistyped next hop ---
const loop: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 30, y: 120, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "R1", kind: "router", x: 110, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "172.16.0.1/30" }, routes: ["0.0.0.0/0 via 172.16.0.2"] },
    { name: "R2", kind: "router", x: 190, y: 120, ifaceIps: { "g0/0": "172.16.0.2/30", "g0/1": "10.20.0.1/24", "g0/2": "172.16.1.1/30" }, routes: ["192.168.1.0/24 via 172.16.0.1", "10.30.0.0/24 via 172.16.0.1"] },
    { name: "DB", kind: "host", x: 260, y: 50, ip: "10.20.0.10/24", gateway: "10.20.0.1" },
    { name: "R3", kind: "router", x: 250, y: 170, ifaceIps: { "g0/0": "172.16.1.2/30", "g0/1": "10.30.0.1/24" }, routes: ["0.0.0.0/0 via 172.16.1.1"] },
    { name: "NewDB", kind: "host", x: 300, y: 115, ip: "10.30.0.10/24", gateway: "10.30.0.1" },
  ],
  cables: [["PC1:eth0", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "DB:eth0"], ["R2:g0/2", "R3:g0/0"], ["R3:g0/1", "NewDB:eth0"]],
};

// --- authored traces ---
const RTT = 0.18;
const LINK = 1e9;
const capped = (windowLimitedBps(65535, RTT) / 1e6).toFixed(2);
const bdpMB = (bdpBytes(LINK, RTT) / 1e6).toFixed(1);
const shift = windowScaleShift(bdpBytes(LINK, RTT));
const PORT_LOW = 32768;
const PORT_HIGH = 60999;
const TIME_WAIT = 60;
const portRate = maxConnsPerSec(PORT_LOW, PORT_HIGH, TIME_WAIT);

export const TICKETS: Ticket[] = [
  {
    id: "large-uploads",
    title: "Only large uploads fail",
    report: "Staff can open the file server and download from it, but any upload bigger than a few KB stalls and times out.",
    spec: uploads,
    checks: [{ from: "PC1", to: "Files", expect: "ok", size: 1500, df: true, pmtud: true }],
    commands: [
      cmd("ping", "PC1$ ping 10.0.0.10", "ok", () => pingLines(uploads, "PC1", "10.0.0.10"), "Small packets get through, so addressing and routing work."),
      cmd("big", "PC1$ ping -M do -s 1472 10.0.0.10", "key", () => pingLines(uploads, "PC1", "10.0.0.10", { size: 1500, df: true }), "A full-size DF packet vanishes silently: size matters."),
      cmd("mid", "PC1$ ping -M do -s 1372 10.0.0.10", "key", () => pingLines(uploads, "PC1", "10.0.0.10", { size: 1400, df: true }), "1400 bytes passes, so some link on the path has an MTU of about 1400."),
      cmd("acl", "R1# show access-lists", "key", () => showLines(uploads, "R1", "show access-lists"), "R1 drops ICMP from R2, which is where 'fragmentation needed' comes from."),
      cmd("trace", "PC1$ traceroute 10.0.0.10", "ok", () => tracerouteLines(uploads, "PC1", "10.0.0.10"), "The path is as expected, but R2's hop is silent: its ICMP never comes back."),
      cmd("cfg", "PC1$ ip addr", "herring", () => hostConfigLines(uploads, "PC1"), "The host settings are normal; small traffic already proved that."),
      cmd("routes", "R2# show ip route", "herring", () => showLines(uploads, "R2", "show ip route"), "Routes are fine: the same routes carry the small packets."),
    ],
    causes: [
      cause("pmtud", "A path MTU black hole: the ICMP 'fragmentation needed' reply is filtered", edit("R1", { services: ["acl EDGE: permit ip any any", "apply g0/1 in EDGE"] })),
      cause("route", "R2 is missing the return route to the office", edit("R2", { routes: ["192.168.1.0/24 via 172.16.0.1", "0.0.0.0/0 via 172.16.0.1"] })),
      cause("dup", "The file server's IP address is used twice", edit("10.0.0.10", { ip: "10.0.0.11/24" })),
      cause("gw", "PC1 has the wrong default gateway", edit("PC1", { gateway: "192.168.1.1" })),
    ],
    par: 3,
    fix: "Let ICMP type 3 code 4 through on R1 (or clamp TCP MSS on the small link).",
    lesson: "Path MTU discovery needs ICMP type 3 code 4. Filter it and small requests work while full-size segments die silently.",
  },
  {
    id: "one-office",
    title: "One office can't reach the intranet",
    report: "York cannot load the intranet at all. Leeds, set up last year, is fine. York was connected this morning.",
    spec: office,
    checks: [{ from: "PC-York", to: "Intranet", expect: "ok" }],
    commands: [
      cmd("ping-york", "PC-York$ ping 10.0.0.10", "ok", () => pingLines(office, "PC-York", "10.0.0.10"), "Confirms the symptom: no reply."),
      cmd("ping-leeds", "PC-Leeds$ ping 10.0.0.10", "ok", () => pingLines(office, "PC-Leeds", "10.0.0.10"), "The server and HQ LAN are healthy."),
      cmd("ping-gw", "PC-York$ ping 192.168.3.1", "ok", () => pingLines(office, "PC-York", "192.168.3.1"), "York's LAN and gateway work."),
      cmd("ping-wan", "R-York$ ping 172.16.3.1", "ok", () => showLines(office, "R-York", "ping 172.16.3.1"), "The WAN link to HQ is up."),
      cmd("hq", "R-HQ# show ip route", "key", () => showLines(office, "R-HQ", "show ip route"), "HQ has a route back to Leeds (192.168.2.0/24) but none to York."),
      cmd("york", "R-York# show ip route", "ok", () => showLines(office, "R-York", "show ip route"), "York knows the way to HQ."),
      cmd("cfg", "Intranet$ ip addr", "herring", () => hostConfigLines(office, "Intranet"), "Leeds already proved the server is configured well."),
      cmd("cfg-pc", "PC-York$ ip addr", "herring", () => hostConfigLines(office, "PC-York"), "The host settings are correct."),
    ],
    causes: [
      cause("return", "HQ has no return route to York's subnet", edit("R-HQ", { routes: ["192.168.2.0/24 via 172.16.2.2", "192.168.3.0/24 via 172.16.3.2"] })),
      cause("fwd", "R-York has no route towards the HQ LAN", edit("R-York", { routes: ["10.0.0.0/24 via 172.16.3.1", "0.0.0.0/0 via 172.16.3.1"] })),
      cause("gw", "The intranet server has the wrong default gateway", edit("Intranet", { gateway: "10.0.0.1" })),
      cause("host", "PC-York has the wrong subnet mask", edit("PC-York", { ip: "192.168.3.10/25" })),
    ],
    par: 3,
    fix: "On R-HQ: ip route 192.168.3.0 255.255.255.0 172.16.3.2",
    lesson: "Every new subnet needs a route in both directions. A working site is your control: compare its routes with the broken one's.",
  },
  {
    id: "intermittent-printer",
    title: "The printer that comes and goes",
    report: "Printing to 192.168.1.50 works, then fails, then works. It started after a security camera was installed.",
    spec: twins,
    checks: [{ from: "PC1", to: "192.168.1.50", expect: "ok", kind: "clean" }],
    commands: [
      cmd("ping", "PC1$ ping 192.168.1.50", "ok", () => pingLines(twins, "PC1", "192.168.1.50"), "A single ping can succeed even on a broken network."),
      cmd("arp", "PC1$ arp (while pinging .50)", "key", () => arpLines(twins, "PC1", "192.168.1.50"), "Two MAC addresses claim 192.168.1.50."),
      cmd("cam", "NewCam$ ip addr", "key", () => hostConfigLines(twins, "NewCam"), "The camera was given the printer's address."),
      cmd("vlan", "SW1# show vlan brief", "herring", () => showLines(twins, "SW1", "show vlan brief"), "Everything is in one VLAN, as designed."),
      cmd("gw", "PC1$ ping 192.168.1.1", "herring", () => pingLines(twins, "PC1", "192.168.1.1"), "The printer is on-link; the gateway is not involved."),
      cmd("cfg", "PC1$ ip addr", "ok", () => hostConfigLines(twins, "PC1"), "PC1 is on the same subnet as the printer."),
    ],
    causes: [
      cause("dup", "Two devices use the same IP address", edit("NewCam", { ip: "192.168.1.51/24" })),
      cause("mask", "PC1 has the wrong subnet mask", edit("PC1", { ip: "192.168.1.20/23" })),
      cause("cable", "The printer is plugged into the wrong switch port", (s) => ({ ...s, cables: s.cables.map(([a, b]) => (a === "Printer:eth0" ? [a, "SW1:fa0/5"] : [a, b])) })),
      cause("gw", "The router is answering for the printer", edit("R1", { ifaceIps: { "g0/0": "192.168.1.254/24" } })),
    ],
    par: 2,
    fix: "Give the camera a free address, ideally from a DHCP reservation.",
    lesson: "An address owned twice makes ARP caches flip between two MACs, which looks like a flaky device. ARP output shows it at once.",
  },
  {
    id: "new-floor",
    title: "The new floor is offline",
    report: "Nobody on floor 4 can get online. Their PCs show no usable address. The DHCP server serves other floors fine.",
    spec: floor,
    checks: [{ from: "Desk1", to: "DHCP", expect: "ok" }],
    commands: [
      cmd("cfg", "Desk1$ ip addr", "ok", () => hostConfigLines(floor, "Desk1"), "No address: DHCP never completed."),
      cmd("run", "R1# show running-config", "key", () => showLines(floor, "R1", "show running-config"), "The client-facing interface g0/0 has no ip helper-address."),
      cmd("srv", "R1# ping 10.0.0.5", "ok", () => showLines(floor, "R1", "ping 10.0.0.5"), "The router reaches the DHCP server."),
      cmd("ifs", "R1# show ip interface brief", "ok", () => showLines(floor, "R1", "show ip interface brief"), "Both router interfaces are up."),
      cmd("vlan", "SW1# show vlan brief", "herring", () => showLines(floor, "SW1", "show vlan brief"), "The floor shares one VLAN with the router port."),
      cmd("desk2", "Desk2$ ip addr", "herring", () => hostConfigLines(floor, "Desk2"), "Same symptom as Desk1: nothing new."),
    ],
    causes: [
      cause("relay", "The router does not relay DHCP broadcasts to the server", edit("R1", { services: ["helper g0/0 10.0.0.5"] })),
      cause("pool", "The DHCP pool for floor 4 is missing", edit("DHCP", { dhcpPools: ["FLOOR4 192.168.4.0/24 gateway 192.168.4.1", "SPARE 192.168.9.0/24 gateway 192.168.9.1"] })),
      cause("route", "The DHCP server has no route to floor 4", edit("DHCP", { gateway: "10.0.0.1" })),
      cause("vlan", "The switch ports are in the wrong VLAN", edit("SW1", { ports: ["fa0/1 access 1", "fa0/2 access 1", "fa0/3 access 1"] })),
    ],
    par: 2,
    fix: "On R1 g0/0: ip helper-address 10.0.0.5",
    lesson: "DHCP discovery is a broadcast and stops at the router unless a relay forwards it as unicast.",
  },
  {
    id: "names-fail",
    title: "\"The internet is down\"",
    report: "A user says nothing loads. Their laptop shows it is connected with an address.",
    spec: names,
    checks: [{ from: "Laptop", to: "wiki.corp.example", expect: "ok", kind: "lookup" }],
    commands: [
      cmd("ip", "Laptop$ ping 10.0.0.80", "key", () => pingLines(names, "Laptop", "10.0.0.80"), "Reaching by address works, so the network path is fine."),
      cmd("name", "Laptop$ nslookup wiki.corp.example", "key", () => lookupLines(names, "Laptop", "wiki.corp.example"), "Name lookups time out."),
      cmd("direct", "Laptop$ nslookup wiki.corp.example 10.0.0.53", "key", () => lookupLines(names, "Laptop", "wiki.corp.example", "10.0.0.53"), "The real DNS server answers when asked directly."),
      cmd("cfg", "Laptop$ ip addr", "key", () => hostConfigLines(names, "Laptop"), "DHCP handed out 10.0.0.35 as the resolver."),
      cmd("gw", "Laptop$ ping 10.0.0.1", "ok", () => pingLines(names, "Laptop", "10.0.0.1"), "The gateway answers."),
      cmd("vlan", "SW1# show vlan brief", "herring", () => showLines(names, "SW1", "show vlan brief"), "A reachable address already ruled out layer 2."),
      cmd("routes", "R1# show ip route", "herring", () => showLines(names, "R1", "show ip route"), "Everything here is on one subnet."),
    ],
    causes: [
      cause("opt", "DHCP hands out the wrong DNS server address", edit("DHCP", { dhcpPools: ["LAN 10.0.0.0/24 gateway 10.0.0.1 dns 10.0.0.53"] })),
      cause("record", "The DNS record for the wiki is missing", edit("DNS", { dnsRecords: ["wiki.corp.example 10.0.0.80", "www.corp.example 10.0.0.80"] })),
      cause("gw", "DHCP hands out the wrong default gateway", edit("DHCP", { dhcpPools: ["LAN 10.0.0.0/24 gateway 10.0.0.1 dns 10.0.0.35"] })),
      cause("web", "The wiki server is down", edit("Wiki", { ip: "10.0.0.80/24" })),
    ],
    par: 3,
    fix: "Correct the DNS server option in the pool to 10.0.0.53, then renew the leases.",
    lesson: "Split the problem: if an address works and a name does not, it is DNS. Then check which resolver the client was told to use.",
  },
  {
    id: "one-desk",
    title: "One desk, no network",
    report: "Ben moved desks and lost access to the app. Asha, next to them, is fine.",
    spec: desk,
    checks: [{ from: "Ben", to: "App", expect: "ok" }],
    commands: [
      cmd("ping", "Ben$ ping 10.0.0.10", "ok", () => pingLines(desk, "Ben", "10.0.0.10"), "Confirms the symptom."),
      cmd("gw", "Ben$ ping 192.168.10.1", "ok", () => pingLines(desk, "Ben", "192.168.10.1"), "Ben cannot even reach the gateway: look at layers 1 and 2."),
      cmd("vlan", "SW1# show vlan brief", "key", () => showLines(desk, "SW1", "show vlan brief"), "Ben's port fa0/2 is in VLAN 20; everyone else is in 10."),
      cmd("cfg", "Ben$ ip addr", "ok", () => hostConfigLines(desk, "Ben"), "Address, mask and gateway match Asha's subnet."),
      cmd("routes", "R1# show ip route", "herring", () => showLines(desk, "R1", "show ip route"), "Asha crosses the same router, so routing is fine."),
      cmd("app", "App$ ip addr", "herring", () => hostConfigLines(desk, "App"), "The server works for others."),
    ],
    causes: [
      cause("vlan", "Ben's switch port is in the wrong VLAN", edit("SW1", { ports: ["fa0/1 access 10", "fa0/2 access 10", "fa0/3 access 10"] })),
      cause("gw", "Ben has the wrong default gateway", edit("Ben", { gateway: "192.168.10.1" })),
      cause("ip", "Ben's IP address clashes with Asha's", edit("Ben", { ip: "192.168.10.13/24" })),
      cause("router", "The router is missing a route to the app subnet", edit("R1", { routes: ["10.0.0.0/24 via 10.0.0.10"] })),
    ],
    par: 2,
    fix: "On SW1 fa0/2: switchport access vlan 10",
    lesson: "If a host cannot reach its own gateway and its IP settings are right, check the port's VLAN.",
  },
  {
    id: "after-change",
    title: "Broke after last night's change",
    report: "The change: \"only Finance may reach the ledger from this LAN\". Now Finance cannot reach it either.",
    spec: change,
    checks: [{ from: "Finance", to: "Ledger", expect: "ok" }, { from: "Intern", to: "Ledger", expect: "fail" }],
    commands: [
      cmd("fin", "Finance$ ping 10.0.0.10", "ok", () => pingLines(change, "Finance", "10.0.0.10"), "R1 answers 'unreachable': something is filtering."),
      cmd("acl", "R1# show access-lists", "key", () => showLines(change, "R1", "show access-lists"), "The subnet deny sits above the Finance permit, so the permit never matches."),
      cmd("run", "R1# show running-config", "ok", () => showLines(change, "R1", "show running-config"), "The list is applied inbound on g0/0."),
      cmd("int", "Intern$ ping 10.0.0.10", "ok", () => pingLines(change, "Intern", "10.0.0.10"), "The intern is blocked, as intended."),
      cmd("routes", "R1# show ip route", "herring", () => showLines(change, "R1", "show ip route"), "Both subnets are connected; routing did not change."),
      cmd("vlan", "SW1# show vlan brief", "herring", () => showLines(change, "SW1", "show vlan brief"), "A reply from R1 proves layer 2 works."),
    ],
    causes: [
      cause("order", "ACL lines are in the wrong order: the broad deny matches first", edit("R1", { services: aclLines(aclPermit, aclDeny) })),
      cause("dir", "The ACL is applied in the wrong direction", edit("R1", { services: aclLines(aclDeny, aclPermit).map((l) => l.replace("in SERVERS", "out SERVERS")) })),
      cause("host", "The permit line names the wrong host", edit("R1", { services: aclLines(aclDeny, "permit ip host 192.168.1.11 any") })),
      cause("gw", "Finance has the wrong default gateway", edit("Finance", { gateway: "192.168.1.1" })),
    ],
    par: 2,
    fix: "Put 'permit ip host 192.168.1.10 any' above the subnet deny.",
    lesson: "ACLs stop at the first match. Specific lines go above broad ones.",
  },
  {
    id: "new-subnet-internet",
    title: "New team, no internet",
    report: "A second LAN was added to R1 today. The old LAN browses fine; the new one reaches the router and nothing beyond.",
    spec: nat,
    checks: [{ from: "New-PC", to: "Web", expect: "ok" }],
    commands: [
      cmd("new", "New-PC$ ping 198.51.100.10", "ok", () => pingLines(nat, "New-PC", "198.51.100.10"), "Confirms the symptom."),
      cmd("old", "Old-PC$ ping 198.51.100.10", "ok", () => pingLines(nat, "Old-PC", "198.51.100.10"), "The uplink, default route and ISP work."),
      cmd("run", "R1# show running-config", "key", () => showLines(nat, "R1", "show running-config"), "g0/2 is not marked 'ip nat inside', so its private source leaves untranslated."),
      cmd("routes", "R1# show ip route", "ok", () => showLines(nat, "R1", "show ip route"), "R1 has both LANs and a default route."),
      cmd("cfg", "New-PC$ ip addr", "herring", () => hostConfigLines(nat, "New-PC"), "The host settings are right."),
      cmd("web", "Web$ ip addr", "herring", () => hostConfigLines(nat, "Web"), "The server answers others."),
    ],
    causes: [
      cause("nat", "The new interface is not part of NAT", edit("R1", { services: ["nat inside g0/0", "nat inside g0/2", "nat outside g0/1", "nat overload g0/1"] })),
      cause("route", "R1 lacks a route for the new LAN", edit("R1", { routes: ["0.0.0.0/0 via 203.0.113.1", "192.168.5.0/24 via 192.168.5.10"] })),
      cause("gw", "New-PC has the wrong default gateway", edit("New-PC", { gateway: "192.168.5.1" })),
      cause("mask", "The new LAN's mask is too long", edit("New-PC", { ip: "192.168.5.10/25" })),
    ],
    par: 2,
    fix: "On R1 g0/2: ip nat inside",
    lesson: "Private addresses are not routed on the internet. Each new inside interface must be added to NAT.",
  },
  {
    id: "routing-loop",
    title: "The request that goes in circles",
    report: "The reporting job cannot reach the new database at 10.30.0.10. The older database at 10.20.0.10 is fine.",
    spec: loop,
    checks: [{ from: "PC1", to: "10.30.0.10", expect: "ok" }],
    commands: [
      cmd("ping", "PC1$ ping 10.30.0.10", "ok", () => pingLines(loop, "PC1", "10.30.0.10"), "TTL expired: the packet is bouncing, not being dropped for lack of a route."),
      cmd("trace", "PC1$ traceroute 10.30.0.10", "key", () => tracerouteLines(loop, "PC1", "10.30.0.10"), "The hops alternate between two routers."),
      cmd("r2", "R2# show ip route", "key", () => showLines(loop, "R2", "show ip route"), "R2 sends 10.30.0.0/24 to 172.16.0.1 (R1), whose default points back at R2. R3 is at 172.16.1.2."),
      cmd("r1", "R1# show ip route", "ok", () => showLines(loop, "R1", "show ip route"), "R1 only has a default towards R2."),
      cmd("old", "PC1$ ping 10.20.0.10", "ok", () => pingLines(loop, "PC1", "10.20.0.10"), "The path to R2 is healthy."),
      cmd("cfg", "PC1$ ip addr", "herring", () => hostConfigLines(loop, "PC1"), "The host sends to its gateway correctly."),
      cmd("ifs", "R1# show ip interface brief", "herring", () => showLines(loop, "R1", "show ip interface brief"), "Interfaces are up, or traceroute would stop."),
    ],
    causes: [
      cause("loop", "A routing loop: R2's route for the new subnet points back at R1", edit("R2", { routes: ["192.168.1.0/24 via 172.16.0.1", "10.30.0.0/24 via 172.16.1.2"] })),
      cause("ttl", "The hosts' starting TTL is too small for the path", (s) => s),
      cause("r1", "R1 needs a specific route for 10.30.0.0/24 via R2", edit("R1", { routes: ["0.0.0.0/0 via 172.16.0.2", "10.30.0.0/24 via 172.16.0.2"] })),
      cause("gw", "PC1 has the wrong default gateway", edit("PC1", { gateway: "192.168.1.1" })),
    ],
    par: 2,
    fix: "On R2, point 10.30.0.0/24 at R3 (172.16.1.2), not at R1.",
    lesson: "'TTL expired' plus alternating traceroute hops means a loop. TTL exists so that such packets die.",
  },
  {
    id: "slow-office",
    title: "Site slow for one office",
    report: "Copying from London to the Singapore office crawls at about 3 Mbps, on a 1 Gbps path with no packet loss. Offices near London are fast.",
    commands: [
      said("ping", "client$ ping -c 5 fileserver", "key", ["5 packets transmitted, 5 received, 0% packet loss", `rtt min/avg/max = 179.6/${(RTT * 1000).toFixed(1)}/180.9 ms`], "A long, clean path: loss is not the problem, distance matters."),
      said("iperf", "client$ iperf3 -c fileserver", "key", [`[SUM] 0.00-10.00 sec  ${capped} Mbits/sec  retransmits 0`], `The rate equals one 65,535-byte window per 180 ms (${capped} Mbps).`),
      said("syn", "client$ tcpdump 'tcp[tcpflags] & tcp-syn != 0'", "key", [`out SYN      win 65535 <mss 1460,sackOK,wscale ${shift}>`, "in  SYN-ACK  win 65535 <mss 1460,sackOK>"], "The SYN offers window scaling; the SYN-ACK arriving back has none."),
      said("syn-srv", "server$ tcpdump 'tcp[tcpflags] & tcp-syn != 0'", "key", ["in  SYN      win 65535 <mss 1460,sackOK>", "out SYN-ACK  win 65535 <mss 1460,sackOK>"], "The option was already gone when the SYN arrived: something in between removed it."),
      said("cpu", "server$ top", "herring", ["%Cpu(s):  3.1 us,  1.0 sy, 95.6 id"], "The server is idle."),
      said("dns", "client$ dig fileserver", "herring", ["status: NOERROR, Query time: 14 msec"], "DNS delays the start of a transfer, not its rate."),
      said("if", "switch# show interfaces (client port)", "herring", ["1000Mb/s full duplex, 0 input errors, 0 CRC, 0 collisions"], "The local link is clean."),
    ],
    causes: [
      cause("wscale", "A middlebox strips the TCP window-scale option"),
      cause("loss", "Packet loss on the long-haul link is shrinking the congestion window"),
      cause("duplex", "A duplex mismatch on the client's switch port"),
      cause("disk", "The file server's CPU cannot keep up"),
    ],
    par: 3,
    fix: `Stop the firewall rewriting TCP options. Filling this path needs about ${bdpMB} MB in flight (window scale ${shift}).`,
    lesson: "Throughput is at most window / RTT. Without window scaling the window stops at 65,535 bytes, and scaling is only used if both SYNs carry the option (RFC 7323).",
  },
  {
    id: "duplex",
    title: "A crawling workstation",
    report: "One workstation manages a tiny fraction of 100 Mbps during backups. Web pages feel almost normal.",
    commands: [
      said("sw", "switch# show interfaces fa0/7", "key", ["Full-duplex, 100Mb/s (configured: duplex full, speed 100)", "4183 input errors, 3920 CRC, 263 runts, 0 collisions"], "The switch is forced to full duplex and receives damaged, cut-off frames."),
      said("nic", "pc$ ethtool eth0", "key", ["Auto-negotiation: on", "Speed: 100Mb/s", "Duplex: Half"], "The auto-negotiating PC fell back to half duplex."),
      said("errs", "pc$ ethtool -S eth0", "key", ["tx_errors: 512", "tx_late_collisions: 498"], "Late collisions are the half-duplex side of a mismatch."),
      said("ping", "pc$ ping -c 10 gateway", "ok", ["10 packets transmitted, 10 received, 0% packet loss", "rtt avg = 0.4 ms"], "Light traffic rarely collides, so ping looks healthy."),
      said("ip", "pc$ ip addr", "herring", ["inet 10.1.4.27/24"], "Addressing does not cause frame errors."),
      said("dns", "pc$ dig backup-server", "herring", ["status: NOERROR, Query time: 2 msec"], "Name resolution is fast."),
      said("stp", "switch# show spanning-tree interface fa0/7", "herring", ["Role Desg, State FWD, Type P2p Edge"], "The port is forwarding normally."),
    ],
    causes: [
      cause("duplex", "Duplex mismatch: the port is hard-coded, the PC auto-negotiates"),
      cause("mtu", "The MTU differs between the PC and the switch"),
      cause("stp", "Spanning tree keeps blocking the port"),
      cause("window", "The backup server's TCP window is too small"),
    ],
    par: 2,
    fix: "Set both ends the same way, normally auto-negotiation on both.",
    lesson: "When one side is forced, the other cannot negotiate duplex and assumes half. CRC errors and runts on one end with late collisions on the other are the signature.",
  },
  {
    id: "intermittent-timeouts",
    title: "Intermittent timeouts at peak",
    report: "At busy times some calls from the order service to one payment API fail to connect. CPU and bandwidth look fine.",
    commands: [
      said("log", "app$ tail app.log", "key", ["connect payments.example:443 failed: Cannot assign requested address (EADDRNOTAVAIL)"], "The failure is local: the kernel has no source port to give."),
      said("ss", "app$ ss -Htan state time-wait dst payments.example | wc -l", "key", [String(PORT_HIGH - PORT_LOW + 1)], "Every ephemeral port to that destination is sitting in TIME_WAIT."),
      said("range", "app$ sysctl net.ipv4.ip_local_port_range", "key", [`net.ipv4.ip_local_port_range = ${PORT_LOW} ${PORT_HIGH}`], `With ${TIME_WAIT} s of TIME_WAIT this allows about ${portRate} new connections a second to one address and port.`),
      said("rate", "app$ grep 'new connections/s' metrics", "key", [`new connections/s to payments.example: peak ${portRate + 130}`], "The service opens a new connection for every request, faster than ports free up."),
      said("ping", "app$ ping -c 3 payments.example", "herring", ["3 packets transmitted, 3 received, 0% packet loss"], "The path is fine; the SYN is never sent."),
      said("mtu", "app$ ping -M do -s 1472 payments.example", "herring", ["1480 bytes from payments.example: icmp_seq=1"], "MTU trouble stalls transfers, not connection setup."),
      said("dns", "app$ dig payments.example", "herring", ["status: NOERROR, one A record, Query time: 3 msec"], "Resolution works."),
    ],
    causes: [
      cause("ports", "Ephemeral port exhaustion from opening a connection per request"),
      cause("syn", "The payment API's SYN backlog is overflowing"),
      cause("bw", "The uplink is saturated at peak"),
      cause("dns", "DNS intermittently returns a dead address"),
    ],
    par: 2,
    fix: "Reuse connections with a keep-alive pool. Widening the port range only buys time.",
    lesson: "A connection is identified by four values, so to one destination address and port the source port is the only variable. Active closers hold it in TIME_WAIT.",
  },
  {
    id: "random-502",
    title: "Random 502s behind the balancer",
    report: "About one request in a thousand returns 502, mostly after quiet moments. The application logs show no errors.",
    commands: [
      said("lb", "lb$ tail error.log", "key", ["upstream prematurely closed connection while reading response header from upstream"], "The backend closed a connection the balancer had just reused."),
      said("lbcfg", "lb$ grep keepalive_timeout upstream.conf", "key", ["upstream app { keepalive 32; keepalive_timeout 60s; }"], "The balancer keeps idle upstream connections for 60 s."),
      said("appcfg", "app$ grep keepAlive server.js", "key", ["server.keepAliveTimeout = 5000;"], "The backend drops them after only 5 s."),
      said("cap", "app$ tcpdump port 8080", "key", ["12:00:05.000 app > lb  FIN  (idle 5.000 s)", "12:00:05.001 lb > app  PSH  GET /cart", "12:00:05.001 app > lb  RST"], "A request crossed the backend's close on the wire."),
      said("cpu", "app$ uptime", "herring", ["load average: 0.41, 0.38, 0.35"], "The backend is not busy."),
      said("health", "lb$ curl app:8080/healthz", "herring", ["HTTP/1.1 200 OK"], "A new connection works; the fault needs an idle, reused one."),
      said("tls", "client$ openssl s_client -connect shop.example:443", "herring", ["Verify return code: 0 (ok)"], "A TLS fault would fail before any HTTP status."),
    ],
    causes: [
      cause("ka", "The backend's keep-alive timeout is shorter than the balancer's"),
      cause("over", "The backends are overloaded and time out"),
      cause("health", "The health check marks healthy backends as down"),
      cause("cert", "One backend has an expired certificate"),
    ],
    par: 3,
    fix: "Make the backend's idle timeout longer than the balancer's (for example 65 s against 60 s).",
    lesson: "Whoever sends requests should close idle connections first. If the server closes first, a reused connection can race the FIN.",
  },
  {
    id: "cert-some-clients",
    title: "Certificate errors for some clients",
    report: "Since the certificate renewal, desktop browsers are fine but a partner's script and some phones reject the site.",
    commands: [
      said("s_client", "ops$ openssl s_client -connect api.example:443 -servername api.example", "key", ["Certificate chain", " 0 s:CN=api.example  i:CN=Example Issuing CA", "verify error: unable to get local issuer certificate", "verify error: unable to verify the first certificate"], "The server sends only its own certificate, not the intermediate that signed it."),
      said("curl", "partner$ curl https://api.example/", "ok", ["curl: (60) SSL certificate problem: unable to get local issuer certificate"], "The client cannot build a path to a trusted root."),
      said("dates", "ops$ openssl x509 -noout -dates -ext subjectAltName -in server.crt", "ok", ["notAfter is 80 days from now", "DNS:api.example"], "Not expired, and the name matches."),
      said("conf", "ops$ grep ssl_certificate nginx.conf", "key", ["ssl_certificate server.crt;   # leaf only, not the full chain"], "The configured file holds just the leaf."),
      said("dns", "partner$ dig api.example", "herring", ["status: NOERROR, one A record"], "They reach the right server."),
      said("ping", "partner$ ping -c 3 api.example", "herring", ["3 packets transmitted, 3 received"], "The TLS error already proves the network path."),
      said("clock", "partner$ date", "herring", ["The clock is correct."], "A wrong clock would report an expiry or not-yet-valid error."),
    ],
    causes: [
      cause("chain", "The server does not send the intermediate certificate"),
      cause("expired", "The new certificate has expired"),
      cause("name", "The certificate does not cover the host name"),
      cause("tls", "The partner only speaks an old TLS version"),
    ],
    par: 1,
    fix: "Serve the full chain: the leaf followed by the intermediate.",
    lesson: "Some clients cache or fetch a missing intermediate, so a broken chain can look fine on a developer's browser. Test with openssl s_client.",
  },
  {
    id: "old-server",
    title: "Half the users see the old site",
    report: "DNS was repointed to a new server six hours ago. Some users still land on the old one.",
    commands: [
      said("auth", "ops$ dig @ns1.example www.shop.example", "key", ["www.shop.example. 86400 IN A 203.0.113.20   (new server)"], "The authoritative data is already correct."),
      said("res", "user$ dig www.shop.example", "key", ["www.shop.example. 51000 IN A 203.0.113.10   (old server)"], "This resolver still holds the old answer, with hours left to live."),
      said("zone", "ops$ git log -p zone", "key", ["TTL stayed 86400 before and during the change"], "The TTL was never lowered ahead of the move."),
      said("old", "user$ curl -I http://203.0.113.10/", "ok", ["HTTP/1.1 200 OK (old release)"], "The old server is still serving, so nothing errors."),
      said("new", "ops$ curl -I http://203.0.113.20/", "ok", ["HTTP/1.1 200 OK (new release)"], "The new server works."),
      said("lb", "ops$ show load-balancer pools", "herring", ["no load balancer in this path"], "Nothing balances between the two."),
      said("trace", "user$ traceroute 203.0.113.20", "herring", ["reaches 203.0.113.20 in 9 hops"], "Routing to the new server is fine."),
    ],
    causes: [
      cause("ttl", "Resolvers are still caching the old record until its TTL expires"),
      cause("prop", "The authoritative server has not been updated"),
      cause("bgp", "Some users are routed to the old address by BGP"),
      cause("cdn", "The load balancer is still sending traffic to the old server"),
    ],
    par: 2,
    fix: "Keep the old server up until the old TTL has passed. Next time lower the TTL a day or more beforehand.",
    lesson: "DNS has no push: caches keep an answer for its TTL (86,400 s is a day). Plan migrations around it.",
  },
];

export const ticketById = (id: string): Ticket | undefined => TICKETS.find((t) => t.id === id);
