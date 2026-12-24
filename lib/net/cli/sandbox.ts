// The starting network of `/lab/cli`: hosts are addressed, the routers and switches are blank.
import type { TopoSpec } from "../sim/topology";

export const CLI_SANDBOX: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 24, y: 40, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "SW1", kind: "switch", x: 84, y: 40 },
    { name: "R1", kind: "router", x: 138, y: 40 },
    { name: "R2", kind: "router", x: 198, y: 40 },
    { name: "SW2", kind: "switch", x: 252, y: 40 },
    { name: "PC2", kind: "host", x: 300, y: 40, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["SW1:fa0/8", "R1:g0/0"], ["R1:g0/1", "R2:g0/0"], ["R2:g0/1", "SW2:fa0/8"], ["SW2:fa0/1", "PC2:eth0"]],
};

/** What to type where, shown beside the terminal. */
export const CLI_PLAN: readonly string[] = [
  "R1: g0/0 192.168.1.1/24, g0/1 10.0.0.1/30",
  "R2: g0/0 10.0.0.2/30, g0/1 192.168.2.1/24",
  "Then route between the two LANs: static routes, or OSPF.",
];
