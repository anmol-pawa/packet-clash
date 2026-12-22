// The IOS-style CLI emulator (8.4a): modes, prompts and command dispatch over a simulated router or switch.
// Pure apart from the Network it is given: `execute` returns the next session instead of mutating this one.
import { help, parse, tokenize, type ArgSpec, type CommandNode, type Parsed } from "./parser";
import { longName, showIpInterfaceBrief, showIpRoute, showRunningConfig, showVlanBrief } from "./show";
import { device, type Device, type Network } from "../sim/model";

export type Mode = "user" | "priv" | "config" | "config-if";

export interface Session {
  net: Network;
  device: string;
  mode: Mode;
  /** The interface being configured in `config-if`. */
  iface?: string;
}

export function openSession(net: Network, name: string): Session {
  if (device(net, name).kind === "host") throw new Error(`${name} is a host: only routers and switches have a CLI`);
  return { net, device: name, mode: "user" };
}

export function prompt(s: Session): string {
  const suffix = { user: ">", priv: "#", config: "(config)#", "config-if": "(config-if)#" }[s.mode];
  return `${s.device}${suffix}`;
}

/** Command handlers change `next`, the session that `execute` will return. */
interface Ctx { next: Session; dev: Device }
type Node = CommandNode<Ctx>;

const goto = (mode: Mode, ...out: string[]) => (c: Ctx): string[] => {
  c.next = { net: c.next.net, device: c.next.device, mode };
  return out;
};

/** An interface name, typed in one word or two: `g0/0`, `gi 0/0`, `FastEthernet0/1`. */
function ifaceArg(dev: Device): ArgSpec {
  return {
    label: "IFACE",
    help: `Interface, for example ${longName(dev.ifaces[0].name)}`,
    read: (tokens) => {
      for (const used of [1, 2]) {
        if (tokens.length < used) break;
        const m = /^([a-z]+)(\d+\/\d+)$/i.exec(tokens.slice(0, used).join(""));
        if (!m) continue;
        const [, type, num] = m;
        const hit = dev.ifaces.find((n) => {
          const full = longName(n.name).toLowerCase();
          return full.startsWith(type.toLowerCase()) && full.replace(/^[a-z]+/, "") === num;
        });
        if (hit) return { value: hit.name, used };
      }
      return null;
    },
  };
}

function showNode(dev: Device, privileged: boolean): Node {
  const ip: Node = { word: "ip", help: "IP information", children: [
    { word: "interface", help: "Interface status and addresses", children: [{ word: "brief", help: "One line per interface", run: (c) => showIpInterfaceBrief(c.next.net, c.dev) }] },
    ...(dev.kind === "router" ? [{ word: "route", help: "Routing table", run: (c: Ctx) => showIpRoute(c.next.net, c.dev) }] : []),
  ] };
  const children: Node[] = [ip];
  if (dev.kind === "switch") children.push({ word: "vlan", help: "VLAN information", children: [{ word: "brief", help: "VLANs and their access ports", run: (c) => showVlanBrief(c.dev) }] });
  if (privileged) children.push({ word: "running-config", help: "Current configuration", run: (c) => showRunningConfig(c.dev) });
  return { word: "show", help: "Show running system information", children };
}

function interfaceNode(dev: Device): Node {
  return { word: "interface", help: "Configure an interface", children: [{
    arg: ifaceArg(dev),
    help: "",
    run: (c, [name]) => { c.next = { ...c.next, mode: "config-if", iface: name }; return []; },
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
        showNode(dev, false),
      ];
    case "priv":
      return [
        { word: "configure", help: "Enter configuration mode", children: [{ word: "terminal", help: "Configure from this terminal", run: goto("config", "Enter configuration commands, one per line.  End with CNTL/Z.") }] },
        { word: "disable", help: "Return to user mode", run: goto("user") },
        { word: "enable", help: "Stay in privileged mode", run: () => [] },
        leave("user"),
        showNode(dev, true),
      ];
    case "config":
      return [doNode, end, leave("priv"), interfaceNode(dev)];
    case "config-if":
      return [doNode, end, leave("config"), interfaceNode(dev)];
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

/** Run one typed line. A trailing `?` asks for help and leaves the session unchanged. */
export function execute(s: Session, line: string): Result {
  let tree = commandTree(s);
  let body = line;
  // Where `body` starts on screen (after the prompt), so the ^ marker lands under the bad word.
  let offset = prompt(s).length;
  const [first, second] = tokenize(line);
  if (s.mode.startsWith("config") && first?.text.toLowerCase() === "do" && (second || /^\s*do\s/i.test(line))) {
    const cut = first.col + first.text.length + 1;
    body = line.slice(cut);
    offset += cut;
    tree = commandTree({ ...s, mode: "priv" }).filter((n) => n.word === "show");
  }
  if (body.trimEnd().endsWith("?")) {
    const h = help(tree, body.trimEnd().slice(0, -1));
    return { session: s, output: "lines" in h ? h.lines : errorLines(h.error, line, offset) };
  }
  const p = parse(tree, body);
  if (p.kind !== "run") return { session: s, output: errorLines(p, line, offset) };
  const ctx: Ctx = { next: s, dev: device(s.net, s.device) };
  const output = p.run(ctx, p.args);
  return { session: ctx.next, output };
}
