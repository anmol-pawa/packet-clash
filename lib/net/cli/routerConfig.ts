// `router ospf` configuration mode (8.4b-3).
import { formatIp, parseIp } from "../ipv4";
import type { Device, OspfConfig } from "../sim/model";
import { ipArg, numArg } from "./args";
import { change } from "./change";
import { ifaceArg } from "./iface";
import type { Ctx, Node } from "./types";

type Run = NonNullable<Node["run"]>;

const enter = change((c, [pid]) => {
  const processId = Number(pid);
  const have = c.dev.ospf?.processId;
  if (have !== undefined && have !== processId) return [`% This simulator runs one OSPF process per router: process ${have} is already configured`];
  c.dev.ospf ??= { processId, networks: [], passiveDefault: false, passiveExceptions: new Set() };
  c.next = { net: c.next.net, device: c.next.device, mode: "config-router" };
});

const processArg = (run: Run): Node => ({ word: "ospf", help: "Open Shortest Path First", children: [numArg(1, 65535, "Process ID", { run })] });

export const routerNode = (): Node => ({ word: "router", help: "Enable a routing process", children: [processArg(enter)] });

export const noRouterNode = (): Node => ({ word: "router", help: "Remove a routing process", children: [processArg(change((c, [pid]) => {
  if (c.dev.ospf?.processId === Number(pid)) c.dev.ospf = undefined;
}))] });

/** The handlers only run in router mode, which is entered with a process in place. */
const cfg = (c: Ctx): OspfConfig => c.dev.ospf!;

/** `A.B.C.D WILDCARD area N`; `run` receives address, wildcard and area. */
function networkNode(help: string, run: Run): Node {
  return { word: "network", help, children: [ipArg("Network number", { children: [ipArg("Wildcard bits", { children: [
    { word: "area", help: "OSPF area", children: [numArg(0, 4294967295, "Area ID", { run })] },
  ] })] })] };
}

/** The statement as IOS stores it: address bits covered by the wildcard are cleared. */
const statement = (address: string, wildcard: string) => {
  const w = parseIp(wildcard);
  return { address: (parseIp(address) & ~w) >>> 0, wildcard: w };
};

const same = (a: { address: number; wildcard: number }, b: { address: number; wildcard: number }) => a.address === b.address && a.wildcard === b.wildcard;

function passiveNode(dev: Device, passive: boolean): Node {
  return { word: "passive-interface", help: passive ? "Stop sending hellos on an interface" : "Send hellos again", children: [
    { word: "default", help: "All interfaces", run: change((c) => { cfg(c).passiveDefault = passive; cfg(c).passiveExceptions.clear(); }) },
    { arg: ifaceArg(dev), help: "", run: change((c, [name]) => {
      const o = cfg(c);
      if (o.passiveDefault === passive) o.passiveExceptions.delete(name);
      else o.passiveExceptions.add(name);
    }) },
  ] };
}

export function routerConfigTree(dev: Device): Node[] {
  return [
    networkNode("Run OSPF on matching interfaces", change((c, [address, wildcard, area]) => {
      if (Number(area) !== 0) return ["% This simulator models single-area OSPF: use area 0"];
      const s = statement(address, wildcard);
      if (!cfg(c).networks.some((n) => same(n, s))) cfg(c).networks.push(s);
    })),
    { word: "router-id", help: "Set the router ID", children: [ipArg("OSPF router ID", { run: change((c, [id]) => {
      if (parseIp(id) === 0) return [`% Invalid router ID ${formatIp(0)}`];
      cfg(c).routerId = parseIp(id);
    }) })] },
    passiveNode(dev, true),
    { word: "no", help: "Negate a command", children: [
      networkNode("Remove a network statement", change((c, [address, wildcard, area]) => {
        const s = statement(address, wildcard);
        const after = cfg(c).networks.filter((n) => Number(area) !== 0 || !same(n, s));
        if (after.length === cfg(c).networks.length) return ["% No such network statement"];
        cfg(c).networks = after;
      })),
      { word: "router-id", help: "Choose the router ID automatically", run: change((c) => { cfg(c).routerId = undefined; }) },
      passiveNode(dev, false),
    ] },
  ];
}
