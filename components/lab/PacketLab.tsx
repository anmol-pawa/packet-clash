"use client";
import { useEffect, useRef, useState } from "react";
import { PixelSprite } from "@/components/ui/PixelSprite";
import { BITLING, BITLING_DIM } from "@/game/art/mascot";
import { TASK_KINDS, TASK_LABEL, buildTask, gradeBytes, gradeSum, type BuildTask, type DecodeTask, type SumTask, type TaskKind } from "@/lib/net/packetTasks";

const KEY = "packet-clash-packet-lab";
const btn = "pixel-button min-h-11 min-w-11 px-2 py-2 text-[10px]";
const GOOD = "#6bf0a8";
const BAD = "#ff8a8a";

function loadCleared(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

const newSeed = () => Math.floor(Math.random() * 2 ** 30) + 1;

/** `/lab/packets`: assemble headers, compute checksums and decode dumps. */
export function PacketLab() {
  const [kind, setKind] = useState<TaskKind>("ip-build");
  const [seed, setSeed] = useState(1);
  const [cleared, setCleared] = useState<string[]>([]);
  useEffect(() => { const t = setTimeout(() => setCleared(loadCleared()), 0); return () => clearTimeout(t); }, []);

  const clear = () => {
    if (cleared.includes(kind)) return;
    const next = [...cleared, kind];
    setCleared(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const task = buildTask(kind, seed);
  const id = `${kind}:${seed}`;

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="packet-lab">
      <nav className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Task type">
        {TASK_KINDS.map((k) => (
          <button key={k} className={btn} aria-pressed={k === kind} onClick={() => { setKind(k); setSeed(newSeed()); }} style={k === kind ? { outline: "2px solid #fff" } : undefined} data-testid={`task-${k}`}>
            {cleared.includes(k) ? "✓ " : ""}{TASK_LABEL[k]}
          </button>
        ))}
      </nav>
      <h2 className="font-pixel text-[10px] leading-relaxed text-[#ffd257]">{task.title.toUpperCase()}</h2>
      {"fields" in task ? (
        <Builder key={id} task={task} onClear={clear} />
      ) : "questions" in task ? (
        <Decoder key={id} task={task} onClear={clear} />
      ) : (
        <Summer key={id} task={task} onClear={clear} />
      )}
      <button className={btn} onClick={() => setSeed(newSeed())} data-testid="task-new">NEW PACKET ↻</button>
    </div>
  );
}

function Brief({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="pixel-box grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 p-3 text-sm leading-snug sm:text-lg">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-[#9d93d6]">{k}</dt>
          <dd className="min-w-0 break-words text-white">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Dump({ lines }: { lines: string[] }) {
  return (
    <pre className="overflow-x-auto whitespace-pre rounded-sm bg-black/60 p-2 font-mono text-[9px] leading-relaxed text-[#8af77a] min-[400px]:text-[10px] sm:text-sm" tabIndex={0} data-testid="packet-dump">
      {lines.join("\n")}
    </pre>
  );
}

/** Sixteen hex keys plus delete, pinned to the bottom so no phone keyboard is needed. */
function HexPad({ onDigit, onDelete, onSubmit, submitLabel }: { onDigit: (d: string) => void; onDelete: () => void; onSubmit: () => void; submitLabel: string }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9a-f]$/i.test(e.key)) onDigit(e.key.toLowerCase());
      else if (e.key === "Backspace") { e.preventDefault(); onDelete(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="sticky bottom-0 z-10 grid grid-cols-6 gap-1.5 bg-[#120e26]/95 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]" role="group" aria-label="Hex keypad">
      {[..."0123456789abcdef"].map((d) => (
        <button key={d} className="pixel-button min-h-11 font-mono text-base" onClick={() => onDigit(d)} data-testid={`hex-${d}`}>
          {d.toUpperCase()}
        </button>
      ))}
      <button className="pixel-button min-h-11 text-sm" aria-label="Delete" onClick={onDelete} data-testid="hex-delete">⌫</button>
      <button className="pixel-button min-h-11 px-0 text-[9px]" onClick={onSubmit} data-testid="hex-submit">{submitLabel}</button>
    </div>
  );
}

function Verdict({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div className="pixel-box flex items-center gap-3 p-3" role="status" data-testid="packet-verdict">
      <PixelSprite frames={ok ? [BITLING, BITLING_DIM] : [BITLING_DIM]} scale={2} label="Bitling" />
      <p className="min-w-0 font-pixel text-[10px] leading-relaxed" style={{ color: ok ? GOOD : BAD }}>{children}</p>
    </div>
  );
}

function Builder({ task, onClear }: { task: BuildTask; onClear: () => void }) {
  const locked = new Set(task.fields.filter((f) => f.locked).flatMap((f) => Array.from({ length: f.size }, (_, i) => f.at + i)));
  const open = task.answer.map((_, i) => i).filter((i) => !locked.has(i));
  const [bytes, setBytes] = useState<string[]>(() => task.answer.map((_, i) => (locked.has(i) ? "00" : "")));
  const [at, setAt] = useState(open[0]);
  const [checked, setChecked] = useState(false);
  const results = checked ? gradeBytes(task, bytes) : null;
  const solved = !!results?.every((r) => r.ok);
  const fieldOf = (i: number) => task.fields.find((f) => i >= f.at && i < f.at + f.size)!;

  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keep the selected byte visible above the pinned keypad; not on first load.
    if (at !== open[0] || bytes[at]) grid.current?.querySelector(`[data-testid="byte-${at}"]`)?.scrollIntoView({ block: "nearest" });
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i: number, v: string) => { setBytes((b) => b.map((x, j) => (j === i ? v : x))); setChecked(false); };
  const digit = (d: string) => {
    const v = bytes[at].length === 1 ? bytes[at] + d : d;
    set(at, v);
    if (v.length === 2) setAt(open[open.indexOf(at) + 1] ?? at);
  };
  const del = () => {
    if (bytes[at]) set(at, bytes[at].slice(0, -1));
    else {
      const prev = open[open.indexOf(at) - 1];
      if (prev !== undefined) { setAt(prev); set(prev, ""); }
    }
  };
  const check = () => {
    setChecked(true);
    if (gradeBytes(task, bytes).every((r) => r.ok)) onClear();
  };

  return (
    <>
      <Brief rows={task.brief} />
      <p className="text-base text-[#c9c1ff]" data-testid="packet-field">
        Byte {at}: <span className="text-white">{fieldOf(at).name}</span>
      </p>
      <div ref={grid} className="grid grid-cols-[2rem_repeat(4,minmax(0,1fr))] items-center gap-1.5" role="group" aria-label="Header bytes">
        {bytes.map((b, i) => {
          const res = results?.find((r) => i >= r.at && i < r.at + r.size);
          return (
            <div key={i} className="contents">
              {i % 4 === 0 && <span className="font-mono text-xs text-[#9d93d6]">{i}</span>}
              <button
                className="min-h-11 scroll-mb-52 rounded-sm border-2 bg-black/60 font-mono text-base text-[#8af77a] disabled:opacity-50"
                style={{ borderColor: i === at ? "#ffd257" : res ? (res.ok ? GOOD : BAD) : "#3b3175" }}
                disabled={locked.has(i)}
                aria-pressed={i === at}
                aria-label={`Byte ${i}, ${fieldOf(i).name}, ${b || "empty"}`}
                onClick={() => { setAt(i); if (bytes[i].length === 1) set(i, ""); }}
                data-testid={`byte-${i}`}
              >
                {b ? b.toUpperCase() : "··"}
              </button>
            </div>
          );
        })}
      </div>
      <HexPad onDigit={digit} onDelete={del} onSubmit={check} submitLabel="SEND" />
      {results && (
        <>
          <Verdict ok={solved}>{solved ? "HEADER ACCEPTED! The checksum comes next." : `DROPPED: ${results.filter((r) => !r.ok).length} field(s) are wrong.`}</Verdict>
          <ul className="pixel-box flex flex-col gap-1 p-3 text-base leading-snug" data-testid="packet-results">
            {results.map((r) => (
              <li key={r.name} style={{ color: r.ok ? GOOD : BAD }}>
                {r.ok ? "✓" : "✗"} {r.name}
                {!r.ok && <span className="block text-[#c9c1ff]">{r.expected.toUpperCase()}. {r.why}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Summer({ task, onClear }: { task: SumTask; onClear: () => void }) {
  const [value, setValue] = useState("");
  const [ok, setOk] = useState<boolean | null>(null);
  const [shown, setShown] = useState(false);
  const check = () => {
    const right = gradeSum(task, value);
    setOk(right);
    if (right && !shown) onClear();
  };
  return (
    <>
      <Brief rows={task.brief} />
      <Dump lines={task.dump} />
      {ok !== null && <Verdict ok={ok}>{ok ? "CHECKSUM VERIFIED!" : value.length < 4 ? "ENTER ALL FOUR HEX DIGITS." : "BAD CHECKSUM: the receiver drops it."}</Verdict>}
      {shown && (
        <ol className="pixel-box list-decimal break-words p-3 pl-8 text-base leading-snug text-[#c9c1ff]" data-testid="packet-steps">
          {task.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
      )}
      {ok !== null && !shown && (
        <button className={btn} onClick={() => setShown(true)} data-testid="show-work">SHOW THE WORKING</button>
      )}
      <output className="pixel-box p-2 text-center font-mono text-2xl tracking-[0.3em] text-[#8af77a]" aria-label="Your checksum" data-testid="sum-value">
        {value.toUpperCase().padEnd(4, "·")}
      </output>
      <HexPad
        onDigit={(d) => { setValue((v) => (v.length < 4 ? v + d : v)); setOk(null); }}
        onDelete={() => { setValue((v) => v.slice(0, -1)); setOk(null); }}
        onSubmit={check}
        submitLabel="CHECK"
      />
    </>
  );
}

function Decoder({ task, onClear }: { task: DecodeTask; onClear: () => void }) {
  const [picks, setPicks] = useState<(number | undefined)[]>([]);
  const answered = task.questions.filter((_, i) => picks[i] !== undefined).length;
  const score = task.questions.filter((q, i) => picks[i] === q.answer).length;
  const done = answered === task.questions.length;
  const choose = (i: number, c: number) => {
    if (picks[i] !== undefined) return;
    const next = [...picks];
    next[i] = c;
    setPicks(next);
    if (task.questions.every((q, j) => next[j] === q.answer)) onClear();
  };
  return (
    <>
      <p className="text-base text-[#c9c1ff]">The dump starts at the first byte of the IPv4 header. Neither header has options.</p>
      <div className="sticky top-0 z-10 bg-[#120e26] py-1">
        <Dump lines={task.dump} />
      </div>
      {task.questions.map((q, i) => (
        <section key={q.id} className="pixel-box flex flex-col gap-2 p-3" data-testid={`decode-q${i}`}>
          <p className="text-lg leading-snug text-white">{q.prompt}</p>
          <div className="grid grid-cols-2 gap-2">
            {q.choices.map((c, j) => {
              const state = picks[i] === undefined ? undefined : j === q.answer ? GOOD : j === picks[i] ? BAD : undefined;
              return (
                <button key={c} className="min-h-11 rounded-sm border-2 bg-black/40 px-2 py-1 text-base leading-tight text-white" style={{ borderColor: state ?? "#3b3175" }} aria-pressed={picks[i] === j} onClick={() => choose(i, j)}>
                  {state ? (state === GOOD ? "✓ " : "✗ ") : ""}{c}
                </button>
              );
            })}
          </div>
          {picks[i] !== undefined && <p className="text-base leading-snug text-[#c9c1ff]">{q.explain}</p>}
        </section>
      ))}
      {done && <Verdict ok={score === task.questions.length}>{score}/{task.questions.length} DECODED{score === task.questions.length ? ": FLAWLESS!" : ". Try another packet."}</Verdict>}
    </>
  );
}
