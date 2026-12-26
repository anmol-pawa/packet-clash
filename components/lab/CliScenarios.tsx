"use client";
import { useEffect, useState } from "react";
import { CliConsole } from "@/components/lab/CliConsole";
import { TopologyDiagram } from "@/components/lab/TopologyDiagram";
import { CLI_LABS } from "@/content/lab/cliLabs";
import { gradeLab, labNetwork, type CliLab, type LabResult } from "@/lib/net/cli/labs";
import { openTerminal } from "@/lib/net/cli/terminal";

const KEY = "packet-clash-cli-labs";
const open = (lab: CliLab) => openTerminal(labNetwork(lab));

function loadSolved(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

/** What is plugged in where, and the addresses already set. */
function facts(lab: CliLab): { cables: string[]; addresses: string[] } {
  return {
    cables: lab.spec.cables.map(([a, b]) => `${a.replace(":", " ")} — ${b.replace(":", " ")}`),
    addresses: lab.spec.devices.flatMap((d) => [
      ...(d.ip ? [`${d.name} ${d.ip}${d.gateway ? `, gateway ${d.gateway}` : ""}`] : []),
      ...Object.entries(d.ifaceIps ?? {}).map(([port, ip]) => `${d.name} ${port} ${ip}`),
      ...(d.dhcp ? [`${d.name} asks DHCP`] : []),
      ...(d.dhcpPools ?? []).map((pool) => `${d.name} pool ${pool}`),
      ...(d.routes ?? []).map((r) => `${d.name} route ${r}`),
    ]),
  };
}

export function CliScenarios() {
  const [idx, setIdx] = useState(0);
  const lab = CLI_LABS[idx];
  const [term, setTerm] = useState(() => open(CLI_LABS[0]));
  // Bumped on every new start so the console drops its input line and device tab.
  const [run, setRun] = useState(0);
  const [results, setResults] = useState<LabResult[] | null>(null);
  const [hints, setHints] = useState(0);
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => { const t = setTimeout(() => setDone(loadSolved()), 0); return () => clearTimeout(t); }, []);

  const start = (i: number) => { setIdx(i); setTerm(open(CLI_LABS[i])); setRun(run + 1); setResults(null); setHints(0); };
  const check = () => {
    const g = gradeLab(term.net, lab);
    setResults(g.results);
    if (g.solved && !done.includes(lab.id)) {
      const next = [...done, lab.id];
      setDone(next);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    }
  };

  const solved = !!results && results.every((r) => r.passed);
  const { cables, addresses } = facts(lab);
  const btn = "pixel-button min-h-11 min-w-11 px-3 py-2 text-[10px]";

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="scenarios">
      <nav className="flex flex-wrap gap-2" aria-label="Scenarios">
        {CLI_LABS.map((l, i) => (
          <button key={l.id} className={btn} aria-pressed={i === idx} aria-label={`Scenario ${i + 1}: ${l.title}${done.includes(l.id) ? ", solved" : ""}`} onClick={() => start(i)} style={i === idx ? { outline: "2px solid #ffd257" } : undefined} data-testid={`scenario-${l.id}`}>
            {done.includes(l.id) ? "✓ " : ""}{i + 1}
          </button>
        ))}
      </nav>

      <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Brief">
        <h2 className="font-pixel text-[10px] text-[#ffd257]">{lab.title}</h2>
        <p className="text-sm">{lab.brief}</p>
        <ol className="list-decimal pl-5 text-sm" data-testid="scenario-tasks">{lab.tasks.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>

      <TopologyDiagram spec={lab.spec} />

      <details className="pixel-box p-3 text-sm" data-testid="scenario-wiring">
        <summary className="min-h-11 cursor-pointer py-2 font-pixel text-[10px] text-[#ffd257]">PORTS AND ADDRESSES</summary>
        <ul className="font-mono text-xs">{cables.map((c) => <li key={c}>{c}</li>)}</ul>
        <ul className="mt-2 font-mono text-xs">{addresses.map((a) => <li key={a}>{a}</li>)}</ul>
      </details>

      <CliConsole key={run} term={term} onTerm={(t) => { setTerm(t); setResults(null); }} />

      <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Grading">
        {results && (
          <ul className="text-sm" data-testid="scenario-results">
            {results.map((r) => <li key={r.label} style={{ color: r.passed ? "#6bf0a8" : "#ff8a8a" }}>{r.passed ? "✓" : "✗"} {r.label}</li>)}
          </ul>
        )}
        <p className="text-sm" role="status" data-testid="scenario-status">
          {!results ? "Press CHECK when the network is ready." : solved ? `SOLVED! ${lab.lesson}` : `${results.filter((r) => r.passed).length} of ${results.length} checks pass.`}
        </p>
        {hints > 0 && <ol className="list-decimal pl-5 text-sm" data-testid="scenario-hints">{lab.hints.slice(0, hints).map((h) => <li key={h}>{h}</li>)}</ol>}
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={check} data-testid="scenario-check">CHECK</button>
          <button className={btn} onClick={() => setHints((h) => Math.min(3, h + 1))} disabled={hints >= 3} data-testid="scenario-hint">HINT {hints}/3</button>
          <button className={btn} onClick={() => start(idx)} data-testid="scenario-reset">RESET</button>
          {solved && idx + 1 < CLI_LABS.length && <button className={btn} onClick={() => start(idx + 1)}>NEXT ▶</button>}
        </div>
      </section>
    </div>
  );
}
