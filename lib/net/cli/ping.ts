// `ping` from a router or switch (8.4c): five echoes through the simulator, one character each.
import { parseIp } from "../ipv4";
import { ping, type PingOutcome } from "../sim/l3";
import type { Network } from "../sim/model";

const COUNT = 5;
/** IOS sends 100-byte echoes by default. */
const SIZE = 100;

const symbol = (o: PingOutcome): string => {
  switch (o.kind) {
    case "reply": return "!";
    case "unreachable": return o.code === 4 ? "M" : "U";
    case "time-exceeded": return "&";
    default: return ".";
  }
};

/** Runs on a copy of the network, so pinging leaves the session's network as it was. */
export function cliPing(net: Network, from: string, target: string): string[] {
  const copy = structuredClone(net);
  const results = Array.from({ length: COUNT }, () => symbol(ping(copy, from, parseIp(target), { size: SIZE }).outcome));
  const ok = results.filter((r) => r === "!").length;
  return [
    "Type escape sequence to abort.",
    `Sending ${COUNT}, ${SIZE}-byte ICMP Echos to ${target}, timeout is 2 seconds:`,
    results.join(""),
    `Success rate is ${(ok * 100) / COUNT} percent (${ok}/${COUNT})`,
  ];
}
