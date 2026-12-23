// The interface-name argument, shared by several command trees.
import type { Device } from "../sim/model";
import type { ArgSpec } from "./parser";
import { longName } from "./show";

/** An interface name, typed in one word or two: `g0/0`, `gi 0/0`, `FastEthernet0/1`. */
export function ifaceArg(dev: Device): ArgSpec {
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
