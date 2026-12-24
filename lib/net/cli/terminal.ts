// State of the on-screen terminal (8.4c): one shared network, with a mode and scrollback per device,
// plus command history and tab completion. Pure: every function returns a new value.
import type { Network } from "../sim/model";
import { completeLine, execute, openSession, prompt, type Session } from "./session";

const MAX_LINES = 400;
const MAX_HISTORY = 50;

interface Console { session: Omit<Session, "net">; lines: string[]; history: string[] }

export interface Terminal { net: Network; consoles: Record<string, Console> }

export function openTerminal(net: Network): Terminal {
  const consoles: Record<string, Console> = {};
  for (const d of net.devices.values()) {
    if (d.kind !== "host") consoles[d.name] = { session: { device: d.name, mode: "user" }, lines: [], history: [] };
  }
  return { net, consoles };
}

const sessionOf = (t: Terminal, name: string): Session => ({ ...(t.consoles[name]?.session ?? openSession(t.net, name)), net: t.net });

export const promptOf = (t: Terminal, name: string): string => prompt(sessionOf(t, name));

function write(t: Terminal, name: string, lines: string[], patch: Partial<Console> = {}): Terminal {
  const c = t.consoles[name];
  const next = { ...c, ...patch, lines: [...c.lines, ...lines].slice(-MAX_LINES) };
  return { ...t, consoles: { ...t.consoles, [name]: next } };
}

export function submit(t: Terminal, name: string, line: string): Terminal {
  const before = sessionOf(t, name);
  const { session, output } = execute(before, line);
  const { net, ...rest } = session;
  const history = line.trim() && !line.trimEnd().endsWith("?") && t.consoles[name].history.at(-1) !== line
    ? [...t.consoles[name].history, line].slice(-MAX_HISTORY) : t.consoles[name].history;
  return write({ ...t, net }, name, [`${prompt(before)}${line}`, ...output], { session: rest, history });
}

/** The Tab key: completes the word, and lists the choices in the scrollback when there are several. */
export function tab(t: Terminal, name: string, line: string): { terminal: Terminal; line: string } {
  const c = completeLine(sessionOf(t, name), line);
  return { terminal: c.options.length ? write(t, name, [`${promptOf(t, name)}${line}`, c.options.join("  ")]) : t, line: c.line };
}

/** Up (-1) and down (+1) through history. `at === history.length` is the empty line after the newest entry. */
export function recall(t: Terminal, name: string, at: number, step: -1 | 1): { at: number; line: string } {
  const h = t.consoles[name].history;
  const next = Math.min(h.length, Math.max(0, at + step));
  return { at: next, line: h[next] ?? "" };
}
