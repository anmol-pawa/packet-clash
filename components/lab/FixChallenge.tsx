"use client";
import { useEffect, useState } from "react";
import { CHALLENGES, describeCheck, gradeChallenge, type CheckResult } from "@/lib/net/sim/challenges";
import { portNames, type TopoSpec } from "@/lib/net/sim/topology";
import type { DeviceKind } from "@/lib/net/sim/model";

const KEY = "packet-clash-fixed";
const COLORS: Record<DeviceKind, string> = { host: "#5ad1a5", switch: "#6ea8ff", router: "#ffb347" };
const GLYPH: Record<DeviceKind, string> = { host: "PC", switch: "SW", router: "RT" };
const nodeOf = (e: string) => e.split(":")[0];

function loadSolved(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

export function FixChallenge() {
  const [idx, setIdx] = useState(0);
  const c = CHALLENGES[idx];
  const [spec, setSpec] = useState<TopoSpec>(c.spec);
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [solved, setSolved] = useState(false);
  const [hints, setHints] = useState(0);
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => { const t = setTimeout(() => setDone(loadSolved()), 0); return () => clearTimeout(t); }, []);

  const pick = (i: number) => { setIdx(i); setSpec(CHALLENGES[i].spec); setResults(null); setSolved(false); setHints(0); };
  const update = (name: string, patch: Partial<TopoSpec["devices"][number]>) =>
    setSpec((s) => ({ ...s, devices: s.devices.map((d) => (d.name === name ? { ...d, ...patch } : d)) }));

  const check = () => {
    const g = gradeChallenge(spec, c);
    setResults(g.results);
    setSolved(g.solved);
    if (g.solved && !done.includes(c.id)) {
      const next = [...done, c.id];
      setDone(next);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    }
  };

  const pos = new Map(spec.devices.map((d) => [d.name, d]));
  const btn = "pixel-button min-h-11 px-3 py-2 text-[10px]";
  const field = "w-full rounded border border-[#3b3470] bg-[#14102e] px-2 py-2 text-base text-white";

  return (
    <div className="flex flex-col gap-3" data-testid="fix">
      <nav className="flex flex-wrap gap-2" aria-label="Challenges">
        {CHALLENGES.map((x, i) => (
          <button key={x.id} className={`${btn} min-w-11`} aria-pressed={i === idx} onClick={() => pick(i)} style={i === idx ? { outline: "2px solid #ffd257" } : undefined} data-testid={`fix-pick-${x.id}`}>
            {done.includes(x.id) ? "✓ " : ""}{i + 1}
          </button>
        ))}
      </nav>

      <section className="pixel-box flex flex-col gap-1 p-3">
        <h2 className="font-pixel text-[10px] text-[#ffd257]">{c.title}</h2>
        <p className="text-sm">{c.brief}</p>
      </section>

      <svg viewBox={`0 ${Math.min(...spec.devices.map((d) => d.y)) - 30} 320 ${Math.max(...spec.devices.map((d) => d.y)) - Math.min(...spec.devices.map((d) => d.y)) + 70}`} className="w-full rounded border-2 border-[#3b3470] bg-[#0f0c24]" role="img" aria-label="Network diagram">
        {spec.cables.map(([a, b]) => {
          const pa = pos.get(nodeOf(a)), pb = pos.get(nodeOf(b));
          return pa && pb ? <line key={a + b} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#6b62b0" strokeWidth={2} /> : null;
        })}
        {spec.devices.map((d) => (
          <g key={d.name} transform={`translate(${d.x} ${d.y})`}>
            <rect x={-14} y={-12} width={28} height={24} rx={3} fill={COLORS[d.kind]} stroke="#14102e" strokeWidth={2} />
            <text y={4} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#14102e" fontWeight="bold">{GLYPH[d.kind]}</text>
            <text y={25} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#d7d2ff">{d.name}</text>
          </g>
        ))}
      </svg>

      <section className="grid gap-2 sm:grid-cols-2" aria-label="Device settings">
        {spec.devices.filter((d) => d.kind !== "switch" || d.ports).map((d) => (
          <div key={d.name} className="pixel-box flex flex-col gap-2 p-3">
            <h3 className="font-pixel text-[10px] text-[#ffd257]">{d.name}</h3>
            {d.kind === "switch" ? (
              <label className="text-xs">Ports (one per line: <code>fa0/1 access 10</code>, <code>fa0/8 trunk native 99</code>)
                <textarea className={field} rows={3} value={(d.ports ?? []).join("\n")} onChange={(e) => update(d.name, { ports: e.target.value.split("\n") })} data-testid={`${d.name}-ports`} />
              </label>
            ) : d.kind === "host" ? (
              <>
                {d.dhcp ? <p className="text-sm" data-testid={`${d.name}-dhcp`}>Address, mask and gateway: from DHCP.</p> : (<>
                <label className="text-xs">Address (CIDR)<input className={field} inputMode="decimal" value={d.ip ?? ""} onChange={(e) => update(d.name, { ip: e.target.value })} data-testid={`${d.name}-ip`} /></label>
                <label className="text-xs">Gateway<input className={field} inputMode="decimal" value={d.gateway ?? ""} placeholder="none" onChange={(e) => update(d.name, { gateway: e.target.value || undefined })} data-testid={`${d.name}-gw`} /></label>
                </>)}
                {d.dhcpPools && <p className="break-words text-xs">DHCP pools: {d.dhcpPools.join("; ")}</p>}
                {d.mtu !== undefined && <label className="text-xs">MTU (bytes)<input className={field} inputMode="numeric" value={d.mtu} onChange={(e) => update(d.name, { mtu: Number(e.target.value.replace(/\D/g, "")) })} data-testid={`${d.name}-mtu`} /></label>}
                {d.dns !== undefined && <label className="text-xs">DNS server<input className={field} inputMode="decimal" value={d.dns} placeholder="none" onChange={(e) => update(d.name, { dns: e.target.value })} data-testid={`${d.name}-dns`} /></label>}
              </>
            ) : (
              <>
                {portNames("router").filter((p) => d.ifaceIps?.[p]).map((p) => (
                  <label key={p} className="text-xs">{p}<input className={field} inputMode="decimal" value={d.ifaceIps?.[p] ?? ""} onChange={(e) => update(d.name, { ifaceIps: { ...d.ifaceIps, [p]: e.target.value } })} /></label>
                ))}
                <label className="text-xs">Static routes (one per line: <code>10.0.0.0/24 via 172.16.0.2</code>)
                  <textarea className={field} rows={2} value={(d.routes ?? []).join("\n")} onChange={(e) => update(d.name, { routes: e.target.value.split("\n") })} data-testid={`${d.name}-routes`} />
                </label>
                {d.services && (
                  <label className="text-xs">Services (ACL, NAT, DHCP relay, firewall; one per line: <code>acl NAME: deny icmp host 10.0.0.5 any</code>, <code>apply g0/0 in NAME</code>, <code>nat inside g0/0</code>, <code>nat outside g0/1</code>, <code>nat overload g0/1</code>, <code>helper g0/0 10.0.0.5</code>, <code>inspect g0/1</code>)
                    <textarea className={field} rows={4} value={d.services.join("\n")} onChange={(e) => update(d.name, { services: e.target.value.split("\n") })} data-testid={`${d.name}-services`} />
                  </label>
                )}
              </>
            )}
          </div>
        ))}
      </section>

      <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Goals">
        <h3 className="font-pixel text-[10px] text-[#ffd257]">GOALS</h3>
        <ul className="text-sm" data-testid="fix-goals">
          {c.checks.map((k, i) => {
            const r = results?.[i];
            return <li key={i}>{r ? (r.passed ? "✓ " : "✗ ") : "• "}{describeCheck(k)}{r ? ` — ${r.detail}` : ""}</li>;
          })}
        </ul>
        {solved && <p className="text-sm" style={{ color: "#6bf0a8" }} data-testid="fix-solved">FIXED! {c.lesson}</p>}
        {results && !solved && <p className="text-sm" style={{ color: "#ff8a8a" }}>Not yet. Look at the failing line and ask what that packet needs.</p>}
        {hints > 0 && <ol className="list-decimal pl-5 text-sm">{c.hints.slice(0, hints).map((h) => <li key={h}>{h}</li>)}</ol>}
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={check} data-testid="fix-check">CHECK</button>
          <button className={btn} onClick={() => setHints((h) => Math.min(3, h + 1))} disabled={hints >= 3}>HINT {hints}/3</button>
          <button className={btn} onClick={() => pick(idx)}>RESET</button>
          {solved && idx + 1 < CHALLENGES.length && <button className={btn} onClick={() => pick(idx + 1)}>NEXT ▶</button>}
        </div>
      </section>
    </div>
  );
}
