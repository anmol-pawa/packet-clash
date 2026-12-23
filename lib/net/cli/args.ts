// Argument readers for configuration commands. Pure.
import { parseIp } from "../ipv4";
import type { Node } from "./types";

type Run = NonNullable<Node["run"]>;
type Extra = { run?: Run; children?: Node[] };

function arg(label: string, help: string, ok: (t: string) => boolean, extra: Extra): Node {
  return { help, arg: { label, help, read: (tokens) => (ok(tokens[0]) ? { value: tokens[0], used: 1 } : null) }, ...extra };
}

const isIp = (t: string): boolean => {
  try { parseIp(t); return true; } catch { return false; }
};

export const ipArg = (help: string, extra: Extra): Node => arg("A.B.C.D", help, isIp, extra);
export const numArg = (min: number, max: number, help: string, extra: Extra): Node =>
  arg(`<${min}-${max}>`, help, (t) => /^\d+$/.test(t) && Number(t) >= min && Number(t) <= max, extra);
export const wordArg = (help: string, extra: Extra): Node => arg("WORD", help, (t) => t.length <= 32, extra);

/** `10,20,30-32` -> the VLAN numbers, or null when it is not a list of VLANs. */
export function parseVlanList(t: string): number[] | null {
  const out: number[] = [];
  for (const part of t.split(",")) {
    const m = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(part);
    if (!m) return null;
    const a = Number(m[1]), b = Number(m[2] ?? m[1]);
    if (a < 1 || b > 4094 || a > b) return null;
    for (let v = a; v <= b; v++) out.push(v);
  }
  return out;
}

export const vlanListArg = (help: string, extra: Extra): Node => arg("WORD", help, (t) => parseVlanList(t) !== null, extra);

/** Everything left on the line, when `ok` accepts it. */
export function restArg(label: string, help: string, ok: (tokens: readonly string[]) => boolean, extra: Extra): Node {
  return { help, arg: { label, help, read: (tokens) => (ok(tokens) ? { value: tokens.join(" "), used: tokens.length } : null) }, ...extra };
}
