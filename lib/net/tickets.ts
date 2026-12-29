// Trouble tickets (8.8): an incident, a menu of diagnostic commands and a root cause to call.
// Command output is produced by the simulator (or an authored trace); scoring is pure.
import { openSession, execute } from "./cli/session";
import { device } from "./sim/model";
import { traceroute } from "./sim/l3";
import { formatIp } from "./ipv4";
import type { Check } from "./sim/challenges";
import { buildNetwork, describeDns, describeEvent, describeOutcome, lookupFrom, pingFrom, type TopoSpec } from "./sim/topology";
import { rng, shuffled } from "../rng";

/** "key": evidence that pins the cause. "ok": a sensible check. "herring": a distraction. */
export type Relevance = "key" | "ok" | "herring";

export interface TicketCommand {
  id: string;
  /** Where it is run and what is typed, e.g. "PC1$ ping 10.0.0.10". */
  label: string;
  run: () => string[];
  kind: Relevance;
  /** Debrief: what this output told you (or why it was a detour). */
  note: string;
}

export interface Cause {
  id: string;
  text: string;
  /** Simulator tickets: the change you would make if you believed this cause. Only the true one may clear the incident. */
  repair?: (s: TopoSpec) => TopoSpec;
}

export interface Ticket {
  id: string;
  title: string;
  report: string;
  /** Simulator-backed tickets: the broken network and the checks that describe the incident. */
  spec?: TopoSpec;
  checks?: Check[];
  commands: TicketCommand[];
  /** `causes[0]` is the true root cause; the screen shuffles them. */
  causes: Cause[];
  /** Commands an efficient engineer needs before calling it. */
  par: number;
  fix: string;
  lesson: string;
}

// --- command builders for simulator tickets ---

export function pingLines(spec: TopoSpec, from: string, to: string, o: { size?: number; df?: boolean } = {}): string[] {
  const r = pingFrom(spec, from, to, o);
  const head = o.size ? `PING ${to}: ${o.size - 28} data bytes (${o.size}-byte packet)${o.df ? ", DF set" : ""}` : `PING ${to}`;
  if (!r.result) return [head, r.error ?? "cannot ping"];
  const ok = r.result.outcome.kind === "reply";
  return [head, describeOutcome(r.result), `1 sent, ${ok ? 1 : 0} received, ${ok ? 0 : 100}% loss`];
}

export function tracerouteLines(spec: TopoSpec, from: string, to: string, maxHops = 6): string[] {
  const { net } = buildNetwork(spec);
  const t = traceroute(net, from, to, maxHops);
  return [
    `traceroute to ${to}, ${maxHops} hops max`,
    ...t.hops.map((h) => `${String(h.ttl).padStart(2)}  ${h.from === null ? "* * *" : formatIp(h.from)}`),
  ];
}

export function hostConfigLines(spec: TopoSpec, name: string): string[] {
  const d = device(buildNetwork(spec).net, name);
  const nic = d.ifaces[0];
  const dash = (n: number | undefined) => (n === undefined ? "(none)" : formatIp(n));
  return [
    `${name} eth0  MAC ${nic.mac}  MTU ${nic.mtu ?? 1500}`,
    `  address  ${nic.ip === undefined ? "(none)" : `${formatIp(nic.ip)}/${nic.prefix}`}`,
    `  gateway  ${dash(d.gateway)}`,
    `  DNS      ${dash(d.dns)}`,
    ...(spec.devices.find((x) => x.name === name)?.dhcp ? ["  source   DHCP"] : ["  source   static"]),
  ];
}

export function lookupLines(spec: TopoSpec, from: string, host: string, server?: string): string[] {
  let s = spec;
  if (server) {
    // A DHCP client overwrites its resolver when it leases, so freeze the lease before naming a server.
    const frozen = spec.devices.find((d) => d.name === from)?.dhcp ? { dhcp: false, ip: leased(spec, from), gateway: gatewayOf(spec, from) } : {};
    s = { ...spec, devices: spec.devices.map((d) => (d.name === from ? { ...d, ...frozen, dns: server } : d)) };
  }
  const r = lookupFrom(s, from, host);
  return [`nslookup ${host}${server ? ` ${server}` : ""}`, r.dns ? describeDns(r.dns) : r.error ?? "cannot look up"];
}

const leased = (spec: TopoSpec, name: string): string | undefined => {
  const n = device(buildNetwork(spec).net, name).ifaces[0];
  return n.ip === undefined ? undefined : `${formatIp(n.ip)}/${n.prefix}`;
};
const gatewayOf = (spec: TopoSpec, name: string): string | undefined => {
  const g = device(buildNetwork(spec).net, name).gateway;
  return g === undefined ? undefined : formatIp(g);
};

/** ARP activity seen while `from` pings `to`: who claimed which address. */
export function arpLines(spec: TopoSpec, from: string, to: string): string[] {
  const r = pingFrom(spec, from, to);
  const seen = (r.result?.trace ?? []).filter((e) => (e.t === "arp-learn" && e.device === from) || (e.t === "conflict" && e.device === from)).map(describeEvent);
  return [`arp activity on ${from} while pinging ${to}`, ...(seen.length ? seen : ["no ARP reply seen"])];
}

/** A `show` command typed on a router or switch console. */
export function showLines(spec: TopoSpec, name: string, command: string): string[] {
  let s = openSession(buildNetwork(spec).net, name);
  s = execute(s, "enable").session;
  return execute(s, command).output;
}

// --- play state and scoring ---

export interface TicketRun {
  /** Command ids in the order first run. */
  ran: string[];
  /** Cause ids guessed, in order. */
  guesses: string[];
  /** How many commands had been run at the first guess. */
  stepsAtFirstGuess: number | null;
}

export const newRun = (): TicketRun => ({ ran: [], guesses: [], stepsAtFirstGuess: null });

export const isSolved = (t: Ticket, r: TicketRun): boolean => r.guesses.includes(t.causes[0].id);

export function runCommand(t: Ticket, r: TicketRun, id: string): TicketRun {
  if (isSolved(t, r) || r.ran.includes(id) || !t.commands.some((c) => c.id === id)) return r;
  return { ...r, ran: [...r.ran, id] };
}

export function guessCause(t: Ticket, r: TicketRun, id: string): TicketRun {
  if (isSolved(t, r) || r.guesses.includes(id) || !t.causes.some((c) => c.id === id)) return r;
  return { ...r, guesses: [...r.guesses, id], stepsAtFirstGuess: r.stepsAtFirstGuess ?? r.ran.length };
}

export interface Score { cause: number; efficiency: number; focus: number; total: number; stars: 0 | 1 | 2 | 3; evidence: boolean }

/**
 * Out of 100: root cause 60 (35 on the second call, 15 on the third), efficiency 25 (5 off per step
 * over par; nothing for calling it with no key evidence), focus 15 (5 off per red herring).
 */
export function scoreRun(t: Ticket, r: TicketRun): Score {
  const attempt = r.guesses.indexOf(t.causes[0].id);
  const before = r.ran.slice(0, r.stepsAtFirstGuess ?? r.ran.length);
  const evidence = t.commands.some((c) => c.kind === "key" && before.includes(c.id));
  if (attempt < 0) return { cause: 0, efficiency: 0, focus: 0, total: 0, stars: 0, evidence };
  const cause = [60, 35, 15][attempt] ?? 0;
  const efficiency = evidence ? Math.max(0, 25 - 5 * Math.max(0, r.ran.length - t.par)) : 0;
  const herrings = t.commands.filter((c) => c.kind === "herring" && r.ran.includes(c.id)).length;
  const focus = Math.max(0, 15 - 5 * herrings);
  const total = cause + efficiency + focus;
  return { cause, efficiency, focus, total, stars: total >= 90 ? 3 : total >= 65 ? 2 : 1, evidence };
}

/** Stable per-ticket shuffles, so position never gives the answer away. */
const seedOf = (id: string): number => [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
export const orderedCauses = (t: Ticket): Cause[] => shuffled(rng(seedOf(t.id)), t.causes);
export const orderedCommands = (t: Ticket): TicketCommand[] => shuffled(rng(seedOf(t.id) ^ 0x5eed), t.commands);
