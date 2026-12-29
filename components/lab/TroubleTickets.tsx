"use client";
import { useEffect, useMemo, useState } from "react";
import { TICKETS } from "@/content/lab/tickets";
import { guessCause, isSolved, newRun, orderedCauses, orderedCommands, runCommand, scoreRun, type TicketRun } from "@/lib/net/tickets";
import { TopologyDiagram } from "@/components/lab/TopologyDiagram";

const KEY = "packet-clash-tickets";

function loadBest(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === "number")) as Record<string, number> : {};
  } catch { return {}; }
}

/** `/lab/tickets`: run diagnostics, call the root cause, get scored. */
export function TroubleTickets() {
  const [idx, setIdx] = useState(0);
  const [run, setRun] = useState<TicketRun>(newRun);
  const [best, setBest] = useState<Record<string, number>>({});
  const t = TICKETS[idx];
  const commands = useMemo(() => orderedCommands(t), [t]);
  const causes = useMemo(() => orderedCauses(t), [t]);
  const solved = isSolved(t, run);
  const score = scoreRun(t, run);

  useEffect(() => { const h = setTimeout(() => setBest(loadBest()), 0); return () => clearTimeout(h); }, []);

  const pick = (i: number) => { setIdx(i); setRun(newRun()); window.scrollTo(0, 0); };
  const guess = (id: string) => {
    const next = guessCause(t, run, id);
    setRun(next);
    if (!isSolved(t, next)) return;
    const total = scoreRun(t, next).total;
    if (total > (best[t.id] ?? -1)) {
      const all = { ...best, [t.id]: total };
      setBest(all);
      try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
    }
  };

  const btn = "pixel-button min-h-11 px-3 py-2 text-[10px]";
  const row = "w-full min-w-0 break-words rounded border-2 border-[#3b3470] bg-[#14102e] px-3 py-2 text-left";

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="tickets">
      <nav className="flex flex-wrap gap-2" aria-label="Tickets">
        {TICKETS.map((x, i) => (
          <button key={x.id} className={`${btn} min-w-11`} aria-pressed={i === idx} onClick={() => pick(i)} style={i === idx ? { outline: "2px solid #ffd257" } : undefined} data-testid={`ticket-pick-${x.id}`} aria-label={`Ticket ${i + 1}: ${x.title}${x.id in best ? `, best ${best[x.id]}` : ""}`}>
            {x.id in best ? "✓" : ""}{i + 1}
          </button>
        ))}
      </nav>

      <section className="pixel-box flex flex-col gap-1 p-3">
        <h2 className="font-pixel text-[10px] leading-relaxed text-[#ffd257]">TICKET {idx + 1}/{TICKETS.length}: {t.title}</h2>
        <p className="text-base leading-snug">{t.report}</p>
        {t.id in best && <p className="text-sm text-[#9d93d6]">Best score {best[t.id]}/100</p>}
      </section>

      {t.spec && <TopologyDiagram spec={t.spec} />}

      <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Diagnostics">
        <h3 className="font-pixel text-[10px] text-[#ffd257]">DIAGNOSTICS · {run.ran.length} RUN · PAR {t.par}</h3>
        {commands.map((c) => {
          const done = run.ran.includes(c.id);
          return (
            <div key={c.id} className="flex min-w-0 flex-col gap-1">
              <button className={`${row} min-h-11 font-mono text-sm`} onClick={() => setRun((r) => runCommand(t, r, c.id))} disabled={done || solved} data-testid={`ticket-cmd-${c.id}`}>
                {c.label}
              </button>
              {done && <pre className="max-w-full overflow-x-auto rounded bg-black/60 p-2 font-mono text-xs leading-relaxed text-[#6bf0a8]" tabIndex={0} data-testid={`ticket-out-${c.id}`}>{c.run().join("\n")}</pre>}
              {solved && <p className="text-sm text-[#9d93d6]">{c.kind === "key" ? "★ Key: " : c.kind === "herring" ? "✗ Red herring: " : "• "}{c.note}</p>}
            </div>
          );
        })}
      </section>

      <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Root cause">
        <h3 className="font-pixel text-[10px] text-[#ffd257]">ROOT CAUSE?</h3>
        {causes.map((c) => {
          const tried = run.guesses.includes(c.id);
          const right = c.id === t.causes[0].id;
          return (
            <button key={c.id} className={`${row} min-h-11 text-base`} onClick={() => guess(c.id)} disabled={tried || solved} style={tried ? { borderColor: right ? "#6bf0a8" : "#ff8a8a" } : undefined} data-testid={`ticket-cause-${c.id}`}>
              {tried ? (right ? "✓ " : "✗ ") : ""}{c.text}
            </button>
          );
        })}
        <div aria-live="polite">
          {!solved && run.guesses.length > 0 && <p className="text-sm" style={{ color: "#ff8a8a" }}>Not that. The evidence says otherwise: keep digging.</p>}
          {solved && (
            <div className="flex flex-col gap-2" data-testid="ticket-result">
              <p className="font-digits text-3xl text-white">{score.total}/100 {"★".repeat(score.stars)}</p>
              <p className="text-sm">Root cause {score.cause}/60 · Efficiency {score.efficiency}/25 · Focus {score.focus}/15</p>
              {!score.evidence && <p className="text-sm">No efficiency points: the call came before any key evidence.</p>}
              <p className="text-base"><strong>Fix:</strong> {t.fix}</p>
              <p className="text-base" style={{ color: "#6bf0a8" }}>{t.lesson}</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => pick(idx)} data-testid="ticket-retry">RETRY</button>
          {solved && idx + 1 < TICKETS.length && <button className={btn} onClick={() => pick(idx + 1)} data-testid="ticket-next">NEXT ▶</button>}
        </div>
      </section>
    </div>
  );
}
