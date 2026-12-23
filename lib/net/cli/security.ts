// Access lists and NAT at the CLI (8.4b-2): numbered and named lists with sequence numbers, `ip access-group`,
// static NAT and PAT driven by a source list. Pure apart from the session copy of the network.
import { aclKindOfNumber, parseAclLine, type AclAction, type AclEntry } from "../acl";
import { formatIp, parseIp } from "../ipv4";
import type { Device, NatConfig } from "../sim/model";
import { ipArg, numArg, restArg, wordArg } from "./args";
import { change } from "./config";
import { ifaceArg } from "./iface";
import { aclKind, isNumberedAcl } from "./show";
import type { Ctx, Node } from "./types";

type Kind = "standard" | "extended";
type Run = NonNullable<Node["run"]>;

/** The entry a list of this kind would hold for `action rest`, or null when the line does not fit it. */
function entryOf(kind: Kind, action: AclAction, rest: readonly string[]): AclEntry | null {
  // A standard line may name one host by its bare address.
  const tokens = kind === "standard" && rest.length === 1 && rest[0].toLowerCase() !== "any" ? ["host", ...rest] : rest;
  try {
    const e = parseAclLine([action, ...tokens].join(" "));
    return e.standard === (kind === "standard") ? e : null;
  } catch {
    return null;
  }
}

const numbered = (entries: readonly AclEntry[]): AclEntry[] => entries.map((e, i) => ({ ...e, seq: e.seq ?? (i + 1) * 10 }));
const sameRule = (a: AclEntry, b: AclEntry): boolean => JSON.stringify({ ...a, seq: 0 }) === JSON.stringify({ ...b, seq: 0 });

function ensureList(d: Device, name: string, kind: Kind): AclEntry[] {
  d.acls ??= new Map();
  d.aclKinds ??= new Map();
  if (!d.acls.has(name)) { d.acls.set(name, []); d.aclKinds.set(name, kind); }
  return d.acls.get(name)!;
}

function addEntry(d: Device, name: string, kind: Kind, entry: AclEntry, seq?: number): string[] {
  const list = numbered(ensureList(d, name, kind));
  if (seq !== undefined && list.some((e) => e.seq === seq)) return ["% Duplicate sequence number"];
  // IOS ignores a line that is already in the list.
  if (list.some((e) => sameRule(e, entry))) return [];
  const next = { ...entry, seq: seq ?? (list.at(-1)?.seq ?? 0) + 10 };
  d.acls!.set(name, [...list, next].sort((a, b) => a.seq! - b.seq!));
  return [];
}

function removeList(d: Device, name: string): void {
  d.acls?.delete(name);
  d.aclKinds?.delete(name);
}

/** `permit ...` and `deny ...` nodes whose rest of line must fit a list of `kind`. */
function entryNodes(kind: Kind, run: (c: Ctx, action: AclAction, entry: AclEntry, args: readonly string[]) => string[] | void): Node[] {
  const label = kind === "standard" ? "any | host A.B.C.D | A.B.C.D WILDCARD" : "PROTOCOL SOURCE DESTINATION [eq PORT]";
  return (["permit", "deny"] as const).map((action) => ({
    word: action,
    help: `Specify packets to ${action === "permit" ? "forward" : "reject"}`,
    children: [restArg(label, "The match, as in `any` or `tcp any host 10.0.0.5 eq www`", (t) => entryOf(kind, action, t) !== null, {
      run: change((c, args) => run(c, action, entryOf(kind, action, args.at(-1)!.split(" "))!, args)),
    })],
  }));
}

/** Commands inside `ip access-list standard|extended NAME`. */
export function aclModeTree(kind: Kind): Node[] {
  const add = (c: Ctx, entry: AclEntry, seq?: number) => addEntry(c.dev, c.next.acl!, kind, entry, seq);
  const withSeq = entryNodes(kind, (c, _action, entry, args) => add(c, entry, Number(args[0])));
  return [
    ...entryNodes(kind, (c, _action, entry) => add(c, entry)),
    numArg(1, 2147483647, "Sequence number", { children: withSeq }),
    { word: "no", help: "Remove a line", children: [
      ...entryNodes(kind, (c, _action, entry) => {
        c.dev.acls!.set(c.next.acl!, numbered(c.dev.acls!.get(c.next.acl!)!).filter((e) => !sameRule(e, entry)));
      }),
      numArg(1, 2147483647, "Sequence number of the line to remove", { run: change((c, [seq]) => {
        c.dev.acls!.set(c.next.acl!, numbered(c.dev.acls!.get(c.next.acl!)!).filter((e) => e.seq !== Number(seq)));
      }) }),
    ] },
  ];
}

const enterList = (kind: Kind): Run => change((c, [name]) => {
  const clash = c.dev.acls?.has(name) && aclKind(c.dev, name) !== kind;
  const wrongNumber = isNumberedAcl(name) && aclKindOfNumber(Number(name)) !== kind;
  if (clash || wrongNumber) return [`% ${name} cannot be used for a ${kind} access list`];
  ensureList(c.dev, name, kind);
  c.next = { net: c.next.net, device: c.next.device, mode: kind === "standard" ? "config-std-nacl" : "config-ext-nacl", acl: name };
});

function listNameNodes(run: (kind: Kind) => Run): Node[] {
  return (["standard", "extended"] as const).map((kind) => ({ word: kind, help: `${kind === "standard" ? "Standard" : "Extended"} access list`, children: [wordArg("Access list name or number", { run: run(kind) })] }));
}

/** `access-list N permit|deny ...`; the number decides whether the list is standard or extended. */
function numberedNodes(): Node[] {
  const branch = (kind: Kind, min: number, max: number): Node => numArg(min, max, `IP ${kind} access list`, {
    children: entryNodes(kind, (c, _action, entry, [number]) => addEntry(c.dev, number, kind, entry)),
  });
  return [branch("standard", 1, 99), branch("extended", 100, 199), branch("standard", 1300, 1999), branch("extended", 2000, 2699)];
}

const natOf = (d: Device): NatConfig => (d.nat ??= { statics: [], table: [] });

function addStaticNat(c: Ctx, [inside, global]: readonly string[]): string[] | void {
  const entry = { inside: parseIp(inside), global: parseIp(global) };
  const nat = natOf(c.dev);
  const clash = nat.statics.find((s) => s.inside === entry.inside || s.global === entry.global);
  if (clash && (clash.inside !== entry.inside || clash.global !== entry.global)) return [`% Similar static entry (${formatIp(clash.inside)} -> ${formatIp(clash.global)}) already exists`];
  if (!clash) nat.statics.push(entry);
}

function removeStaticNat(c: Ctx, [inside, global]: readonly string[]): string[] | void {
  const nat = natOf(c.dev);
  const after = nat.statics.filter((s) => s.inside !== parseIp(inside) || s.global !== parseIp(global));
  if (after.length === nat.statics.length) return ["%Translation not found"];
  nat.statics = after;
}

/** `ip nat inside source ...`, shared by the command and its `no` form. */
function natNode(dev: Device, overload: Run, fixed: Run): Node {
  return { word: "nat", help: "Network address translation", children: [{ word: "inside", help: "Inside address translation", children: [{ word: "source", help: "Source address translation", children: [
    { word: "list", help: "Access list choosing the sources", children: [wordArg("Access list name or number", { children: [{ word: "interface", help: "Overload an interface address", children: [{
      arg: ifaceArg(dev), help: "Outside interface", children: [{ word: "overload", help: "Port address translation", run: overload }],
    }] }] })] },
    { word: "static", help: "One-to-one mapping", children: [ipArg("Inside local address", { children: [ipArg("Inside global address", { run: fixed })] })] },
  ] }] }] };
}

/** Router global configuration: the nodes to merge under `ip`, `no ip`, `no` and the top level. */
export function globalSecurity(dev: Device): { ip: Node[]; noIp: Node[]; no: Node[]; top: Node[] } {
  const overload = change((c, [list, out]) => { const nat = natOf(c.dev); nat.overload = out; nat.overloadAcl = list; });
  const noOverload = change((c, [list, out]) => {
    const nat = natOf(c.dev);
    if (nat.overload !== out || (nat.overloadAcl ?? "NAT-INSIDE") !== list) return ["%Dynamic mapping not found"];
    nat.overload = undefined;
    nat.overloadAcl = undefined;
  });
  const lists: Node = { word: "access-list", help: "Named access list", children: listNameNodes(enterList) };
  const noLists: Node = { word: "access-list", help: "Named access list", children: listNameNodes((kind) => change((c, [name]) => {
    if (c.dev.acls?.has(name) && aclKind(c.dev, name) === kind) removeList(c.dev, name);
  })) };
  return {
    ip: [lists, natNode(dev, overload, change(addStaticNat))],
    noIp: [noLists, natNode(dev, noOverload, change(removeStaticNat))],
    no: [{ word: "access-list", help: "Remove a numbered list", children: [numArg(1, 2699, "Access list number", { run: change((c, [n]) => removeList(c.dev, n)) })] }],
    top: [{ word: "access-list", help: "Add to a numbered access list", children: numberedNodes() }],
  };
}

/** Interface configuration: `ip access-group` and `ip nat`, to merge under `ip` and `no ip`. */
export function ifaceSecurity(): { set: Node[]; unset: Node[] } {
  const current = (c: Ctx) => c.dev.ifaces.find((n) => n.name === c.next.iface)!;
  const group = (run: (dir: "in" | "out") => Run): Node => ({ word: "access-group", help: "Filter with an access list", children: [wordArg("Access list name or number", { children: [
    { word: "in", help: "Inbound packets", run: run("in") },
    { word: "out", help: "Outbound packets", run: run("out") },
  ] })] });
  const role = (run: (r: "inside" | "outside") => Run): Node => ({ word: "nat", help: "NAT interface role", children: (["inside", "outside"] as const).map((r) => ({ word: r, help: `${r} interface`, run: run(r) })) });
  const key = (dir: "in" | "out") => (dir === "in" ? "aclIn" : "aclOut");
  return {
    set: [
      group((dir) => change((c, [name]) => { current(c)[key(dir)] = name; })),
      role((r) => change((c) => { current(c).nat = r; })),
    ],
    unset: [
      group((dir) => change((c, [name]) => { const n = current(c); if (n[key(dir)] === name) n[key(dir)] = undefined; })),
      role((r) => change((c) => { const n = current(c); if (n.nat === r) n.nat = undefined; })),
    ],
  };
}
