import { describe, expect, it } from "vitest";
import { CLI_SANDBOX } from "@/lib/net/cli/sandbox";
import { openTerminal, promptOf, recall, submit, tab, type Terminal } from "@/lib/net/cli/terminal";
import { ping } from "@/lib/net/sim/l3";
import { buildNetwork } from "@/lib/net/sim/topology";

const open = (): Terminal => openTerminal(buildNetwork(CLI_SANDBOX).net);
const type = (t: Terminal, name: string, ...lines: string[]) => lines.reduce((acc, l) => submit(acc, name, l), t);
const last = (t: Terminal, name: string, n = 1) => t.consoles[name].lines.slice(-n);

const addresses = (i: string, a: string, mask: string) => [`int ${i}`, `ip address ${a} ${mask}`];
function configured(): Terminal {
  let t = type(open(), "R1", "en", "conf t", ...addresses("g0/0", "192.168.1.1", "255.255.255.0"), ...addresses("g0/1", "10.0.0.1", "255.255.255.252"), "router ospf 1", "network 0.0.0.0 255.255.255.255 area 0");
  t = type(t, "R2", "en", "conf t", ...addresses("g0/0", "10.0.0.2", "255.255.255.252"), ...addresses("g0/1", "192.168.2.1", "255.255.255.0"), "router ospf 1", "network 0.0.0.0 255.255.255.255 area 0");
  return t;
}

describe("terminal", () => {
  it("shares one network between consoles, each with its own mode", () => {
    const t = configured();
    expect(ping(structuredClone(t.net), "PC1", "192.168.2.10").outcome.kind).toBe("reply");
    expect(promptOf(t, "R1")).toBe("R1(config-router)#");
    expect(promptOf(t, "SW1")).toBe("SW1>");
    expect(Object.keys(t.consoles).sort()).toEqual(["R1", "R2", "SW1", "SW2"]);
  });
  it("echoes the prompt and command, then the output", () => {
    const t = type(open(), "R1", "enable");
    expect(t.consoles.R1.lines).toEqual(["R1>enable"]);
  });
  it("pings from a router, five echoes at a time", () => {
    expect(last(type(configured(), "R1", "end", "ping 192.168.2.10"), "R1", 2)).toEqual(["!!!!!", "Success rate is 100 percent (5/5)"]);
    expect(last(type(configured(), "R1", "do ping 192.168.2.10"), "R1", 2)[0]).toBe("!!!!!");
    expect(last(type(open(), "R1", "ping 192.168.2.10"), "R1", 2)).toEqual([".....", "Success rate is 0 percent (0/5)"]);
  });
  it("completes unique words, stops at the common prefix and lists choices", () => {
    const t = type(open(), "R1", "enable");
    expect(tab(t, "R1", "conf").line).toBe("configure ");
    expect(tab(t, "R1", "sh ip int br").line).toBe("sh ip int brief ");
    const many = tab(t, "R1", "e");
    expect(many.line).toBe("e");
    expect(last(many.terminal, "R1")[0]).toBe("enable  exit");
    const config = type(t, "R1", "conf t");
    expect(tab(config, "R1", "do sho").line).toBe("do show ");
    expect(tab(config, "R1", "rou").line).toBe("router ");
    expect(tab(config, "R1", "zzz").line).toBe("zzz");
    expect(tab(config, "R1", "router ").line).toBe("router ");
  });
  it("walks history without help requests or repeats", () => {
    const t = type(open(), "R1", "enable", "show ?", "show ip route", "show ip route");
    expect(t.consoles.R1.history).toEqual(["enable", "show ip route"]);
    const up = recall(t, "R1", 2, -1);
    expect(up).toEqual({ at: 1, line: "show ip route" });
    expect(recall(t, "R1", up.at, -1).line).toBe("enable");
    expect(recall(t, "R1", 0, -1).at).toBe(0);
    expect(recall(t, "R1", up.at, 1)).toEqual({ at: 2, line: "" });
  });
  it("does not change the terminal it was given", () => {
    const t = type(open(), "R1", "enable", "conf t", "int g0/0");
    submit(t, "R1", "ip address 192.168.1.1 255.255.255.0");
    expect(t.net.devices.get("R1")!.ifaces[0].ip).toBeUndefined();
  });
});
