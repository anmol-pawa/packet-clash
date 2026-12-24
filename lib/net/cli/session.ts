// The IOS-style CLI emulator (8.4a): modes, prompts and command dispatch over a simulated router or switch.
// Pure: `execute` returns the next session (with its own copy of the network when configuring).
import { complete, help, parse, tokenize, type Completion, type Parsed } from "./parser";
import { showIpInterfaceBrief, showAccessLists, showIpNatTranslations, showIpOspfNeighbor, showIpRoute, showRunningConfig, showVlanBrief } from "./show";
import { device, type Device, type Network } from "../sim/model";
import type { Ctx, Node } from "./types";
import { globalConfig, ifaceConfigTree, vlanConfigTree } from "./config";
import { ifaceArg } from "./iface";
import { ipArg } from "./args";
import { cliPing } from "./ping";
import { routerConfigTree } from "./routerConfig";
import { aclModeTree } from "./security";

export type Mode = "user" | "priv" | "config" | "config-if" | "config-vlan" | "config-router" | "config-std-nacl" | "config-ext-nacl";

export interface Session {
  net: Network;
  device: string;
  mode: Mode;
  /** The interface being configured in `config-if`. */
  iface?: string;
  /** The VLAN being configured in `config-vlan`. */
  vlan?: number;
  /** The access list being edited in the two nacl modes. */
  acl?: string;
}

export function openSession(net: Network, name: string): Session {
  if (device(net, name).kind === "host") throw new Error(`${name} is a host: only routers and switches have a CLI`);
  return { net, device: name, mode: "user" };
}

export function prompt(s: Session): string {
  const suffix = { user: ">", priv: "#", config: "(config)#", "config-if": "(config-if)#", "config-vlan": "(config-vlan)#", "config-router": "(config-router)#", "config-std-nacl": "(config-std-nacl)#", "config-ext-nacl": "(config-ext-nacl)#" }[s.mode];
  return `${s.device}${suffix}`;
}

const goto = (mode: Mode, ...out: string[]) => (c: Ctx): string[] => {
  c.next = { net: c.next.net, device: c.next.device, mode };
  return out;
};

function showNode(dev: Device, privileged: boolean): Node {
  const ip: Node = { word: "ip", help: "IP information", children: [
    { word: "interface", help: "Interface status and addresses", children: [{ word: "brief", help: "One line per interface", run: (c) => showIpInterfaceBrief(c.next.net, c.dev) }] },
    ...(dev.kind === "router" ? [{ word: "route", help: "Routing table", run: (c: Ctx) => showIpRoute(c.next.net, c.dev) }] : []),
  ] };
  const children: Node[] = [ip];
  if (dev.kind === "router") {
    const lists: Node = { word: "access-lists", help: "Access lists", run: (c) => showAccessLists(c.dev) };
    ip.children!.push({ word: "ospf", help: "OSPF information", children: [{ word: "neighbor", help: "Neighbour table", run: (c) => showIpOspfNeighbor(c.next.net, c.dev) }] });
    ip.children!.push(lists, { word: "nat", help: "NAT information", children: [{ word: "translations", help: "Translation table", run: (c) => showIpNatTranslations(c.dev) }] });
    children.push(lists);
  }
  if (dev.kind === "switch") children.push({ word: "vlan", help: "VLAN information", children: [{ word: "brief", help: "VLANs and their access ports", run: (c) => showVlanBrief(c.dev) }] });
  if (privileged) children.push({ word: "running-config", help: "Current configuration", run: (c) => showRunningConfig(c.dev) });
  return { word: "show", help: "Show running system information", children };
}

const pingNode = (): Node => ({ word: "ping", help: "Send echo messages", children: [ipArg("Target address", { run: (c, [ip]) => cliPing(c.next.net, c.dev.name, ip) })] });

function interfaceNode(dev: Device): Node {
  return { word: "interface", help: "Configure an interface", children: [{
    arg: ifaceArg(dev),
    help: "",
    run: (c, [name]) => { c.next = { net: c.next.net, device: c.next.device, mode: "config-if", iface: name }; return []; },
  }] };
}

/** The command tree for a mode. `do` is handled by `execute`; it is listed here so `?` shows it. */
export function commandTree(s: Session): Node[] {
  const dev = device(s.net, s.device);
  const leave = (mode: Mode): Node => ({ word: "exit", help: "Leave this mode", run: goto(mode) });
  const end: Node = { word: "end", help: "Return to privileged mode", run: goto("priv") };
  const doNode: Node = { word: "do", help: "Run a privileged command from here" };
  switch (s.mode) {
    case "user":
      return [
        { word: "enable", help: "Enter privileged mode", run: goto("priv") },
        { word: "exit", help: "End the session", run: () => ["This is the simulator console, so the session stays open."] },
        ...(dev.kind === "router" ? [pingNode()] : []),
        showNode(dev, false),
      ];
    case "priv":
      return [
        { word: "configure", help: "Enter configuration mode", children: [{ word: "terminal", help: "Configure from this terminal", run: goto("config", "Enter configuration commands, one per line.  End with CNTL/Z.") }] },
        { word: "disable", help: "Return to user mode", run: goto("user") },
        { word: "enable", help: "Stay in privileged mode", run: () => [] },
        leave("user"),
        ...(dev.kind === "router" ? [pingNode()] : []),
        showNode(dev, true),
      ];
    case "config":
      return [doNode, end, leave("priv"), interfaceNode(dev), ...globalConfig(dev)];
    case "config-if":
      return [doNode, end, leave("config"), interfaceNode(dev), ...ifaceConfigTree(dev)];
    case "config-vlan":
      return [doNode, end, leave("config"), ...vlanConfigTree()];
    case "config-router":
      return [doNode, end, leave("config"), ...routerConfigTree(dev)];
    case "config-std-nacl":
    case "config-ext-nacl":
      return [doNode, end, leave("config"), ...aclModeTree(s.mode === "config-std-nacl" ? "standard" : "extended")];
  }
}

export interface Result { session: Session; output: string[] }

function errorLines(p: Parsed<Ctx>, line: string, offset: number): string[] {
  switch (p.kind) {
    case "incomplete": return ["% Incomplete command."];
    case "ambiguous": return [`% Ambiguous command:  "${line.trim()}"`];
    case "invalid": return [`${" ".repeat(offset + p.col)}^`, "% Invalid input detected at '^' marker."];
    default: return [];
  }
}

/** The tree and text a line is read with: inside config modes, `do` runs a privileged `show` or `ping`. */
function scope(s: Session, line: string): { tree: Node[]; body: string; cut: number } {
  const [first, second] = tokenize(line);
  if (s.mode.startsWith("config") && first?.text.toLowerCase() === "do" && (second || /^\s*do\s/i.test(line))) {
    const cut = first.col + first.text.length + 1;
    return { tree: commandTree({ ...s, mode: "priv" }).filter((n) => n.word === "show" || n.word === "ping"), body: line.slice(cut), cut };
  }
  return { tree: commandTree(s), body: line, cut: 0 };
}

export function completeLine(s: Session, line: string): Completion {
  const { tree, body, cut } = scope(s, line);
  const c = complete(tree, body);
  return { line: line.slice(0, cut) + c.line, options: c.options };
}

/** Run one typed line. A trailing `?` asks for help and leaves the session unchanged. */
export function execute(s: Session, line: string): Result {
  const { tree, body, cut } = scope(s, line);
  // Where `body` starts on screen (after the prompt), so the ^ marker lands under the bad word.
  const offset = prompt(s).length + cut;
  if (body.trimEnd().endsWith("?")) {
    const h = help(tree, body.trimEnd().slice(0, -1));
    return { session: s, output: "lines" in h ? h.lines : errorLines(h.error, line, offset) };
  }
  let p = parse(tree, body);
  let from = s;
  // As on IOS, a global command typed in a sub-mode runs and drops back to global configuration.
  if (p.kind === "invalid" && body === line && s.mode.startsWith("config-")) {
    const global: Session = { net: s.net, device: s.device, mode: "config" };
    const q = parse(commandTree(global), line);
    if (q.kind === "run") { p = q; from = global; }
  }
  if (p.kind !== "run") return { session: s, output: errorLines(p, line, offset) };
  // Configuration commands edit a copy, so the session passed in stays as it was.
  const net = s.mode.startsWith("config") ? structuredClone(s.net) : s.net;
  const ctx: Ctx = { next: { ...from, net }, dev: device(net, s.device) };
  const output = p.run(ctx, p.args);
  return { session: ctx.next, output };
}
