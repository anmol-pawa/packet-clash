"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { promptOf, recall, submit, tab, type Terminal } from "@/lib/net/cli/terminal";

const btn = "pixel-button min-h-11 min-w-11 px-3 py-2 text-[10px]";

/** The on-screen terminal: device tabs, scrollback, input line and phone keys. The network lives in `term`. */
export function CliConsole({ term, onTerm, first }: { term: Terminal; onTerm: (t: Terminal) => void; first?: string }) {
  const devices = Object.keys(term.consoles);
  const [picked, setName] = useState(first ?? devices[0]);
  const name = term.consoles[picked] ? picked : devices[0];
  const [line, setLine] = useState("");
  const [at, setAt] = useState<number | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { lines, history } = term.consoles[name];
  const shownPrompt = useMemo(() => promptOf(term, name), [term, name]);

  useEffect(() => { const el = screen.current; if (el) { el.scrollTop = el.scrollHeight; el.scrollLeft = 0; } }, [lines, name]);

  const run = (text: string) => {
    onTerm(submit(term, name, text));
    setAt(null);
    // As on a router, asking for help keeps what was typed.
    setLine(text.trimEnd().endsWith("?") ? text.trimEnd().slice(0, -1) : "");
  };
  const enter = (e: FormEvent) => { e.preventDefault(); run(line); };
  const completeWord = () => {
    const r = tab(term, name, line);
    onTerm(r.terminal);
    setLine(r.line);
  };
  const move = (step: -1 | 1) => {
    const r = recall(term, name, at ?? history.length, step);
    setAt(r.at);
    setLine(r.line);
  };
  const onKey = (e: KeyboardEvent) => {
    // Tab on an empty line still moves focus, so keyboard users are not trapped.
    if (e.key === "Tab" && !e.shiftKey && line.trim()) { e.preventDefault(); completeWord(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
  };
  // Keeps the phone keyboard open when a key below the input is tapped.
  const keep = (action: () => void) => () => { action(); input.current?.focus(); };

  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Devices">
        {devices.map((d) => (
          <button key={d} className={btn} aria-pressed={d === name} onClick={() => { setName(d); setAt(null); setLine(""); }} style={d === name ? { outline: "2px solid #ffd257" } : undefined} data-testid={`cli-dev-${d}`}>{d}</button>
        ))}
      </nav>

      <div className="pixel-box flex min-w-0 flex-col gap-2 p-2">
        <div ref={screen} className="h-72 overflow-auto rounded bg-[#07060f] p-2 font-mono text-[11px] leading-snug text-[#b8f5c8] sm:h-96 sm:text-[13px]" role="log" aria-label={`${name} console`} tabIndex={0} data-testid="cli-screen">
          <pre className="w-max min-w-full font-mono">{[`${name} console. Type ? for help, starting with "enable".`, ...lines].join("\n")}</pre>
        </div>
        <form onSubmit={enter} className="flex items-center gap-2">
          <label htmlFor="cli-line" className="shrink-0 font-mono text-xs text-[#b8f5c8]">{shownPrompt}</label>
          <input id="cli-line" ref={input} value={line} onChange={(e) => setLine(e.target.value)} onKeyDown={onKey}
            className="min-w-0 flex-1 rounded border border-[#3b3470] bg-[#07060f] px-2 py-2 font-mono text-base text-white"
            autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="send" data-testid="cli-input" />
        </form>
        <div className="flex flex-wrap gap-2" aria-label="Terminal keys">
          <button type="button" className={btn} onClick={keep(completeWord)} data-testid="cli-tab">TAB</button>
          <button type="button" className={btn} onClick={keep(() => run(`${line}?`))} data-testid="cli-help">?</button>
          <button type="button" className={btn} onClick={keep(() => move(-1))} aria-label="Previous command" data-testid="cli-up">▲</button>
          <button type="button" className={btn} onClick={keep(() => move(1))} aria-label="Next command" data-testid="cli-down">▼</button>
          <button type="button" className={btn} onClick={keep(() => run(line))} data-testid="cli-enter">ENTER</button>
        </div>
      </div>
    </>
  );
}
