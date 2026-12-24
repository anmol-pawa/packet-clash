// IOS-style command parsing (8.4a): a command tree, unique-prefix abbreviations and `?` help. Pure.

/** A non-keyword argument. `read` consumes one or more tokens and returns the value, or null if they do not fit. */
export interface ArgSpec {
  label: string;
  help: string;
  read: (tokens: readonly string[]) => { value: string; used: number } | null;
}

export interface CommandNode<C> {
  /** Full keyword; any unique prefix of it is accepted. Absent for argument nodes. */
  word?: string;
  arg?: ArgSpec;
  help: string;
  /** Present when the command may end here. */
  run?: (ctx: C, args: readonly string[]) => string[];
  children?: CommandNode<C>[];
}

export interface Token { text: string; col: number }

export const tokenize = (line: string): Token[] => [...line.matchAll(/\S+/g)].map((m) => ({ text: m[0], col: m.index! }));

export type Parsed<C> =
  | { kind: "run"; run: NonNullable<CommandNode<C>["run"]>; args: string[] }
  | { kind: "empty" }
  | { kind: "incomplete" }
  | { kind: "ambiguous" }
  /** `col` is where the first token that does not fit starts. */
  | { kind: "invalid"; col: number };

type Step<C> = { node: CommandNode<C>; used: number; value?: string } | { error: "ambiguous" | "invalid" };

function step<C>(nodes: readonly CommandNode<C>[], tokens: readonly Token[], i: number): Step<C> {
  const t = tokens[i].text.toLowerCase();
  const words = nodes.filter((n) => n.word?.startsWith(t));
  const hit = words.find((n) => n.word === t) ?? (words.length === 1 ? words[0] : undefined);
  if (hit) return { node: hit, used: 1 };
  if (words.length > 1) return { error: "ambiguous" };
  for (const n of nodes) {
    const r = n.arg?.read(tokens.slice(i).map((x) => x.text));
    if (r) return { node: n, used: r.used, value: r.value };
  }
  return { error: "invalid" };
}

export function parse<C>(root: readonly CommandNode<C>[], line: string): Parsed<C> {
  const tokens = tokenize(line);
  if (!tokens.length) return { kind: "empty" };
  let nodes = root;
  let node: CommandNode<C> | undefined;
  const args: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    const s = step(nodes, tokens, i);
    if ("error" in s) return s.error === "ambiguous" ? { kind: "ambiguous" } : { kind: "invalid", col: tokens[i].col };
    node = s.node;
    if (s.value !== undefined) args.push(s.value);
    i += s.used;
    nodes = node.children ?? [];
  }
  return node?.run ? { kind: "run", run: node.run, args } : { kind: "incomplete" };
}

const nameOf = <C>(n: CommandNode<C>): string => n.word ?? n.arg!.label;

/**
 * `?` help for the text typed before the question mark. Stuck to a word ("sh?") it lists the keywords that
 * start that way; after a space ("show ?") it lists what may come next.
 */
export function help<C>(root: readonly CommandNode<C>[], line: string): { lines: string[] } | { error: Parsed<C> } {
  const tokens = tokenize(line);
  const partial = tokens.length && !/\s$/.test(line) ? tokens.pop()! : undefined;
  let nodes = root;
  let node: CommandNode<C> | undefined;
  for (let i = 0; i < tokens.length; ) {
    const s = step(nodes, tokens, i);
    if ("error" in s) return { error: s.error === "ambiguous" ? { kind: "ambiguous" } : { kind: "invalid", col: tokens[i].col } };
    node = s.node;
    i += s.used;
    nodes = node.children ?? [];
  }
  if (partial) {
    const words = nodes.flatMap((n) => (n.word?.startsWith(partial.text.toLowerCase()) ? [n.word] : [])).sort();
    return words.length ? { lines: [words.join("  ")] } : { error: { kind: "invalid", col: partial.col } };
  }
  const rows = nodes.map((n) => [nameOf(n), n.help] as const).sort(([a], [b]) => a.localeCompare(b));
  if (node?.run) rows.push(["<cr>", ""]);
  const width = Math.max(0, ...rows.map(([n]) => n.length));
  return { lines: rows.map(([n, h]) => `  ${n.padEnd(width)}  ${h}`.trimEnd()) };
}

export interface Completion {
  /** The line with the last word completed as far as it is unambiguous. */
  line: string;
  /** The keywords still possible, when there is more than one. */
  options: string[];
}

/** Tab completion of the keyword being typed. Arguments and lines ending in a space are left alone. */
export function complete<C>(root: readonly CommandNode<C>[], line: string): Completion {
  const tokens = tokenize(line);
  if (!tokens.length || /\s$/.test(line)) return { line, options: [] };
  const partial = tokens.pop()!;
  let nodes = root;
  for (let i = 0; i < tokens.length; ) {
    const s = step(nodes, tokens, i);
    if ("error" in s) return { line, options: [] };
    i += s.used;
    nodes = s.node.children ?? [];
  }
  const typed = partial.text.toLowerCase();
  const words = nodes.flatMap((n) => (n.word?.startsWith(typed) ? [n.word] : [])).sort();
  if (!words.length) return { line, options: [] };
  const head = line.slice(0, partial.col);
  if (words.length === 1) return { line: `${head}${words[0]} `, options: [] };
  let common = words[0];
  while (!words.every((w) => w.startsWith(common))) common = common.slice(0, -1);
  return { line: head + common, options: words };
}
