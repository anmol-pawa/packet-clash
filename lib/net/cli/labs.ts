// CLI lab scenarios (8.5): grading. A lab is graded on the learner's network by simulated pings and by
// reading `show` output, both on copies, so checking never changes what the learner sees.
import type { Network } from "../sim/model";
import { iface, ep, sameSubnet } from "../sim/model";
import { parseIp } from "../ipv4";
import { dhcpClient } from "../sim/dhcp";
import { ping } from "../sim/l3";
import { buildNetwork, parseCidr, type TopoSpec } from "../sim/topology";
import { flushLearned } from "./change";
import { execute, openSession } from "./session";

export type LabCheck =
  | {
      /** A DHCP client must be leased an address in `subnet` ("192.168.1.0/24") with this default gateway. */
      kind: "lease";
      host: string;
      subnet: string;
      gateway: string;
      label: string;
    }
  | {
      kind: "ping";
      from: string;
      /** Dotted address. */
      to: string;
      /** "filtered": a router must refuse it (ICMP administratively prohibited), not merely leave it unanswered. */
      expect: "ok" | "fail" | "filtered";
      /** Interfaces ("R1:g0/1") shut for this check only, as if a cable were pulled. */
      down?: string[];
      label: string;
    }
  | {
      kind: "show";
      device: string;
      /** A privileged-mode command, run through the CLI engine. */
      command: string;
      /** Regular expression (case-insensitive) one output line must match. */
      line: string;
      /** Regular expression no output line may match. */
      never?: string;
      /** Only look inside the block that starts with this line, as in "interface FastEthernet0/8". */
      section?: string;
      /** Pings sent first, so tables such as NAT translations have something to show. */
      after?: { from: string; to: string }[];
      label: string;
    };

export interface CliLab {
  id: string;
  title: string;
  brief: string;
  tasks: string[];
  spec: TopoSpec;
  /** Configuration already on the devices when the lab starts, typed from user mode. */
  preconfig?: [device: string, lines: string[]][];
  checks: LabCheck[];
  /** Three rungs, vaguest first. */
  hints: [string, string, string];
  lesson: string;
  /** A known-good answer, typed per device from user mode. Tests run it to prove the lab is solvable. */
  solution: [device: string, lines: string[]][];
}

export interface LabResult { label: string; passed: boolean }

/** Type `lines` into one device and return the network that results. */
function typed(net: Network, name: string, lines: readonly string[]): Network {
  let s = openSession(net, name);
  for (const line of lines) s = execute(s, line).session;
  return s.net;
}

export const labNetwork = (lab: CliLab): Network => (lab.preconfig ?? []).reduce((net, [name, lines]) => typed(net, name, lines), buildNetwork(lab.spec).net);

/** The lines from `header` up to the next "!" of a configuration, header excluded. */
export function sectionOf(lines: readonly string[], header: string): string[] {
  const start = lines.indexOf(header);
  if (start < 0) return [];
  const end = lines.indexOf("!", start);
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

/** DHCP clients ask again, since what the learner has configured decides what they get. */
function renew(net: Network, clients: readonly string[]): void {
  for (const name of clients) dhcpClient(net, name);
}

function runCheck(net: Network, check: LabCheck, clients: readonly string[]): boolean {
  const copy = structuredClone(net);
  if (check.kind === "lease") {
    flushLearned(copy);
    renew(copy, clients);
    const host = copy.devices.get(check.host)!;
    const { ip, prefix } = host.ifaces[0];
    const want = parseCidr(check.subnet)!;
    return ip !== undefined && prefix === want.prefix && sameSubnet(ip, want.ip, prefix) && host.gateway === parseIp(check.gateway);
  }
  if (check.kind === "ping") {
    for (const target of check.down ?? []) iface(copy, ep(target)).up = false;
    flushLearned(copy);
    renew(copy, clients);
    const o = ping(copy, check.from, check.to).outcome;
    if (check.expect === "filtered") return o.kind === "unreachable" && o.code === 13;
    return (o.kind === "reply") === (check.expect === "ok");
  }
  flushLearned(copy);
  renew(copy, clients);
  for (const p of check.after ?? []) ping(copy, p.from, p.to);
  const output = execute({ ...openSession(copy, check.device), mode: "priv" }, check.command).output;
  const lines = check.section ? sectionOf(output, check.section) : output;
  const wanted = new RegExp(check.line, "i");
  const banned = check.never === undefined ? null : new RegExp(check.never, "i");
  return lines.some((l) => wanted.test(l)) && !(banned && lines.some((l) => banned.test(l)));
}

export function gradeLab(net: Network, lab: CliLab): { results: LabResult[]; solved: boolean } {
  const clients = lab.spec.devices.filter((d) => d.dhcp).map((d) => d.name);
  const results = lab.checks.map((c) => ({ label: c.label, passed: runCheck(net, c, clients) }));
  return { results, solved: results.every((r) => r.passed) };
}
