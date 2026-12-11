"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  cableDevices, describeEvent, describeOutcome, nextName, pingFrom, portNames, removeDevice, tracePath,
  type TopoDevice, type TopoSpec,
} from "@/lib/net/sim/topology";
import type { DeviceKind } from "@/lib/net/sim/model";

const W = 320, H = 240;

const START: TopoSpec = {
  devices: [
    { name: "PC1", kind: "host", x: 40, y: 50, ip: "192.168.1.10/24", gateway: "192.168.1.1" },
    { name: "PC2", kind: "host", x: 40, y: 190, ip: "192.168.2.10/24", gateway: "192.168.2.1" },
    { name: "SW1", kind: "switch", x: 110, y: 50 },
    { name: "SW2", kind: "switch", x: 110, y: 190 },
    { name: "R1", kind: "router", x: 190, y: 120, ifaceIps: { "g0/0": "192.168.1.1/24", "g0/1": "192.168.2.1/24" } },
    { name: "PC3", kind: "host", x: 280, y: 120, ip: "10.0.0.5/24", gateway: "10.0.0.1" },
  ],
  cables: [["PC1:eth0", "SW1:fa0/1"], ["SW1:fa0/2", "R1:g0/0"], ["PC2:eth0", "SW2:fa0/1"], ["SW2:fa0/2", "R1:g0/1"]],
};

const COLORS: Record<DeviceKind, string> = { host: "#5ad1a5", switch: "#6ea8ff", router: "#ffb347" };
const GLYPH: Record<DeviceKind, string> = { host: "PC", switch: "SW", router: "RT" };

const nodeOf = (e: string) => e.split(":")[0];

export function TopologyCanvas() {
  const [spec, setSpec] = useState<TopoSpec>(START);
  const [sel, setSel] = useState<string | null>("PC1");
  const [cabling, setCabling] = useState<string | null>(null);
  const [cableMode, setCableMode] = useState(false);
  const [target, setTarget] = useState("PC2");
  const [msg, setMsg] = useState("Tap a device to edit it. Press PING to send a packet.");
  const [events, setEvents] = useState<string[]>([]);
  const [anim, setAnim] = useState<{ path: string[]; step: number } | null>(null);
  const [outcomeOk, setOutcomeOk] = useState<boolean | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ name: string; moved: boolean } | null>(null);

  const dev = (n: string) => spec.devices.find((d) => d.name === n);
  const selected = sel ? dev(sel) : undefined;
  const pos = useMemo(() => new Map(spec.devices.map((d) => [d.name, d])), [spec.devices]);

  useEffect(() => {
    if (!anim) return;
    if (anim.step >= anim.path.length) { const t = setTimeout(() => setAnim(null), 600); return () => clearTimeout(t); }
    const t = setTimeout(() => setAnim({ ...anim, step: anim.step + 1 }), 380);
    return () => clearTimeout(t);
  }, [anim]);

  const update = (name: string, patch: Partial<TopoDevice>) =>
    setSpec((s) => ({ ...s, devices: s.devices.map((d) => (d.name === name ? { ...d, ...patch } : d)) }));

  const toLocal = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const onDown = (e: React.PointerEvent, name: string) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { name, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || cableMode) return;
    const p = toLocal(e);
    d.moved = true;
    update(d.name, { x: Math.round(Math.max(18, Math.min(W - 18, p.x))), y: Math.round(Math.max(18, Math.min(H - 18, p.y))) });
  };
  const onUp = (name: string) => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) return;
    if (cableMode) {
      if (!cabling) { setCabling(name); setMsg(`Cable from ${name}: tap the other device.`); return; }
      const r = cableDevices(spec, cabling, name);
      if (r.error) setMsg(r.error);
      else { setSpec(r.spec); setMsg(`Cabled ${cabling} to ${name}.`); }
      setCabling(null);
      return;
    }
    setSel(name);
  };

  const add = (kind: DeviceKind) => {
    const name = nextName(spec, kind);
    const d: TopoDevice = { name, kind, x: 160, y: 30 + (spec.devices.length % 6) * 30 };
    setSpec((s) => ({ ...s, devices: [...s.devices, d] }));
    setSel(name);
    setMsg(`Added ${name}. Drag it into place.`);
  };

  const uncable = (a: string, b: string) => setSpec((s) => ({ ...s, cables: s.cables.filter(([x, y]) => !(x === a && y === b)) }));

  const doPing = () => {
    if (!selected || selected.kind === "switch") { setMsg("Select a PC or router as the source."); return; }
    const r = pingFrom(spec, selected.name, target);
    if (!r.result) { setMsg(r.error ?? "Cannot ping."); setEvents([]); return; }
    setMsg(describeOutcome(r.result));
    setOutcomeOk(r.result.outcome.kind === "reply");
    setEvents(r.result.trace.map(describeEvent));
    const path = tracePath(r.result.trace);
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) setAnim({ path, step: 0 });
  };

  const hot = anim && anim.step < anim.path.length ? anim.path[anim.step] : null;
  const btn = "pixel-button min-h-11 px-3 py-2 text-[10px]";
  const field = "w-full rounded border border-[#3b3470] bg-[#14102e] px-2 py-2 text-base text-white";

  return (
    <div className="flex flex-col gap-3 md:flex-row" data-testid="sim">
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Devices">
          <button className={btn} onClick={() => add("host")}>+ PC</button>
          <button className={btn} onClick={() => add("switch")}>+ SWITCH</button>
          <button className={btn} onClick={() => add("router")}>+ ROUTER</button>
          <button className={btn} aria-pressed={cableMode} onClick={() => { setCableMode(!cableMode); setCabling(null); setMsg(cableMode ? "Cable mode off." : "Cable mode: tap two devices."); }} style={cableMode ? { outline: "2px solid #ffd257" } : undefined}>
            {cableMode ? "CABLE: ON" : "CABLE"}
          </button>
        </div>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none rounded border-2 border-[#3b3470] bg-[#0f0c24]" role="img" aria-label="Network topology" data-testid="sim-canvas" onPointerMove={onMove}>
          {spec.cables.map(([a, b]) => {
            const pa = pos.get(nodeOf(a)), pb = pos.get(nodeOf(b));
            if (!pa || !pb) return null;
            return <line key={a + b} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#6b62b0" strokeWidth={2} />;
          })}
          {spec.devices.map((d) => (
            <g key={d.name} transform={`translate(${d.x} ${d.y})`} onPointerDown={(e) => onDown(e, d.name)} onPointerUp={() => onUp(d.name)} style={{ cursor: "pointer" }} data-testid={`node-${d.name}`}>
              <circle r={22} fill="transparent" />
              <rect x={-14} y={-12} width={28} height={24} rx={3} fill={hot === d.name ? "#fff" : COLORS[d.kind]} stroke={sel === d.name || cabling === d.name ? "#ffd257" : "#14102e"} strokeWidth={sel === d.name || cabling === d.name ? 3 : 2} />
              <text y={4} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#14102e" fontWeight="bold">{GLYPH[d.kind]}</text>
              <text y={25} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#d7d2ff">{d.name}</text>
            </g>
          ))}
        </svg>
        <p className="min-h-10 text-sm" role="status" data-testid="sim-msg" style={{ color: outcomeOk === null ? "#d7d2ff" : outcomeOk ? "#6bf0a8" : "#ff8a8a" }}>{msg}</p>
      </div>

      <div className="flex flex-1 flex-col gap-2">
        <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Selected device">
          {selected ? (
            <>
              <h2 className="font-pixel text-[10px] text-[#ffd257]">{selected.name} ({selected.kind})</h2>
              {selected.kind === "host" && (
                <>
                  <label className="text-xs">Address (CIDR)<input className={field} inputMode="decimal" value={selected.ip ?? ""} placeholder="192.168.1.10/24" onChange={(e) => update(selected.name, { ip: e.target.value })} /></label>
                  <label className="text-xs">Gateway<input className={field} inputMode="decimal" value={selected.gateway ?? ""} placeholder="192.168.1.1" onChange={(e) => update(selected.name, { gateway: e.target.value })} /></label>
                </>
              )}
              {selected.kind === "router" && portNames("router").map((p) => (
                <label key={p} className="text-xs">{p} address<input className={field} inputMode="decimal" value={selected.ifaceIps?.[p] ?? ""} placeholder="10.0.0.1/24" onChange={(e) => update(selected.name, { ifaceIps: { ...selected.ifaceIps, [p]: e.target.value } })} /></label>
              ))}
              {selected.kind === "switch" && <p className="text-xs">Learns MACs and forwards frames; no settings needed here.</p>}
              <ul className="text-xs">
                {spec.cables.filter(([a, b]) => nodeOf(a) === selected.name || nodeOf(b) === selected.name).map(([a, b]) => (
                  <li key={a + b} className="flex items-center justify-between gap-2">
                    <span>{a} ↔ {b}</span>
                    <button className="pixel-button min-h-11 px-2 text-[10px]" onClick={() => uncable(a, b)} aria-label={`Unplug ${a} from ${b}`}>UNPLUG</button>
                  </li>
                ))}
              </ul>
              <button className={btn} onClick={() => { setSpec(removeDevice(spec, selected.name)); setSel(null); }}>DELETE DEVICE</button>
            </>
          ) : <p className="text-xs">No device selected.</p>}
        </section>

        <section className="pixel-box flex flex-col gap-2 p-3" aria-label="Ping">
          <label className="text-xs">Ping target (name or address)
            <input className={field} value={target} onChange={(e) => setTarget(e.target.value)} list="sim-targets" />
            <datalist id="sim-targets">{spec.devices.filter((d) => d.kind !== "switch").map((d) => <option key={d.name} value={d.name} />)}</datalist>
          </label>
          <button className={btn} onClick={doPing} data-testid="sim-ping">PING FROM {selected && selected.kind !== "switch" ? selected.name : "…"}</button>
          <button className={btn} onClick={() => { setSpec(START); setEvents([]); setMsg("Reset."); setOutcomeOk(null); }}>RESET</button>
        </section>

        <section className="pixel-box max-h-64 overflow-y-auto p-3" aria-label="Packet trace">
          <h2 className="mb-1 font-pixel text-[10px] text-[#ffd257]">TRACE</h2>
          <ol className="list-decimal pl-5 text-xs leading-5" data-testid="sim-trace">
            {events.length === 0 ? <li className="list-none">Nothing sent yet.</li> : events.map((l, i) => <li key={i}>{l}</li>)}
          </ol>
        </section>
      </div>
    </div>
  );
}
