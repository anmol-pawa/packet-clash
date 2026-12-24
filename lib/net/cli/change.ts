// The wrapper every configuration handler goes through.
import { converge } from "../sim/ospf";
import type { Network } from "../sim/model";
import type { Ctx } from "./types";

/** Learned state (ARP, MAC tables, firewall sessions) ages out whenever the configuration changes, and OSPF reconverges. */
export function flushLearned(net: Network): void {
  for (const d of net.devices.values()) {
    d.arp.clear();
    d.macTable.clear();
    d.sessions?.clear();
    if (d.nat) d.nat.table = [];
  }
  converge(net);
}

/** A handler that changes configuration: run `edit`, which returns any message, then forget learned state. */
export const change = (edit: (c: Ctx, args: readonly string[]) => string[] | void) => (c: Ctx, args: readonly string[]): string[] => {
  const out = edit(c, args) ?? [];
  flushLearned(c.next.net);
  return out;
};
