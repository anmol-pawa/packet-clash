import type { DeviceKind } from "@/lib/net/sim/model";
import type { TopoSpec } from "@/lib/net/sim/topology";

const COLORS: Record<DeviceKind, string> = { host: "#5ad1a5", switch: "#6ea8ff", router: "#ffb347" };
const GLYPH: Record<DeviceKind, string> = { host: "PC", switch: "SW", router: "RT" };
const nodeOf = (e: string) => e.split(":")[0];

/** A read-only drawing of a topology spec, scaled to the width it is given. */
export function TopologyDiagram({ spec }: { spec: TopoSpec }) {
  const pos = new Map(spec.devices.map((d) => [d.name, d]));
  const ys = spec.devices.map((d) => d.y);
  return (
    <svg viewBox={`0 ${Math.min(...ys) - 30} 320 ${Math.max(...ys) - Math.min(...ys) + 70}`} className="w-full rounded border-2 border-[#3b3470] bg-[#0f0c24]" role="img" aria-label="Network diagram">
      {spec.cables.map(([a, b]) => {
        const pa = pos.get(nodeOf(a)), pb = pos.get(nodeOf(b));
        if (!pa || !pb) return null;
        // A second cable between the same two devices is drawn below the first, so both show.
        const twins = spec.cables.filter(([x, y]) => nodeOf(x) === pa.name && nodeOf(y) === pb.name);
        const n = twins.findIndex(([x]) => x === a);
        return n === 0
          ? <line key={a + b} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#6b62b0" strokeWidth={2} />
          : <path key={a + b} d={`M ${pa.x} ${pa.y} Q ${(pa.x + pb.x) / 2} ${(pa.y + pb.y) / 2 + 44 * n} ${pb.x} ${pb.y}`} fill="none" stroke="#6b62b0" strokeWidth={2} strokeDasharray="4 3" />;
      })}
      {spec.devices.map((d) => (
        <g key={d.name} transform={`translate(${d.x} ${d.y})`}>
          <rect x={-14} y={-12} width={28} height={24} rx={3} fill={COLORS[d.kind]} stroke="#14102e" strokeWidth={2} />
          <text y={4} textAnchor="middle" fontSize={9} fontFamily="monospace" fill="#14102e" fontWeight="bold">{GLYPH[d.kind]}</text>
          <text y={25} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#d7d2ff">{d.name}</text>
        </g>
      ))}
    </svg>
  );
}
