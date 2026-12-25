"use client";
import { useState } from "react";
import { CliConsole } from "@/components/lab/CliConsole";
import { CLI_PLAN, CLI_SANDBOX } from "@/lib/net/cli/sandbox";
import { openTerminal, type Terminal } from "@/lib/net/cli/terminal";
import { buildNetwork } from "@/lib/net/sim/topology";
import { ping } from "@/lib/net/sim/l3";

const fresh = (): Terminal => openTerminal(buildNetwork(CLI_SANDBOX).net);
const HOSTS = CLI_SANDBOX.devices.filter((d) => d.kind === "host");

export function CliTerminal() {
  const [term, setTerm] = useState(fresh);
  // Bumped by RESET so the console forgets its input line and device tab.
  const [run, setRun] = useState(0);
  const [check, setCheck] = useState<string | null>(null);

  const testPings = () => {
    const net = structuredClone(term.net);
    setCheck(HOSTS.map((from) => {
      const to = HOSTS.find((h) => h !== from)!;
      const r = ping(net, from.name, to.ip!.split("/")[0]);
      return `${from.name} > ${to.name}: ${r.outcome.kind === "reply" ? "reply" : "no reply"}`;
    }).join(" · "));
  };

  const btn = "pixel-button min-h-11 min-w-11 px-3 py-2 text-[10px]";

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="cli">
      <section className="pixel-box flex flex-col gap-1 p-3 text-sm" aria-label="Address plan">
        <p className="font-mono text-xs">PC1 (.1.10) - SW1 - R1 - R2 - SW2 - PC2 (.2.10)</p>
        {CLI_PLAN.map((l) => <p key={l}>{l}</p>)}
      </section>

      <CliConsole key={run} first="R1" term={term} onTerm={(t) => { setTerm(t); setCheck(null); }} />

      <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Test">
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={testPings} data-testid="cli-ping">PING BETWEEN PCS</button>
          <button className={btn} onClick={() => { setTerm(fresh()); setRun(run + 1); setCheck(null); }} data-testid="cli-reset">RESET LAB</button>
        </div>
        {check && <p className="text-sm" role="status" data-testid="cli-result">{check}</p>}
      </section>
    </div>
  );
}
