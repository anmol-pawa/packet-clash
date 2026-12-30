/**
 * Internet-scale routing and delivery (ROADMAP 9.1): BGP best-path choice,
 * export policy and route leaks, hijacks under longest-prefix match, DNSSEC
 * chain status, fibre latency budgets and 95th-percentile transit billing.
 */
import { parseCidr, parseIp } from "./ipv4";
import { validateRoute, type Roa } from "./rpki";

export type Origin = "IGP" | "EGP" | "INCOMPLETE";

export interface BgpPath {
  id: string;
  localPref: number;
  asPath: readonly number[];
  origin: Origin;
  /** Multi-exit discriminator; a missing MED counts as 0, the lowest (RFC 4271 9.1.2.2). */
  med?: number;
  /** Learned over eBGP (true) or iBGP. */
  ebgp: boolean;
  /** IGP cost to the next hop. */
  igpCost: number;
  routerId: string;
}

export type BgpStep = "only path" | "local preference" | "AS_PATH length" | "origin" | "MED" | "eBGP over iBGP" | "IGP cost" | "router ID";

const ORIGIN_RANK: Record<Origin, number> = { IGP: 0, EGP: 1, INCOMPLETE: 2 };

function lowest<T>(xs: readonly T[], key: (x: T) => number): T[] {
  const min = Math.min(...xs.map(key));
  return xs.filter((x) => key(x) === min);
}

/** MED is only comparable between paths from the same neighbouring AS (the first AS in the AS_PATH). */
function byMed(paths: readonly BgpPath[]): BgpPath[] {
  return paths.filter((p) => !paths.some((q) => q.asPath[0] === p.asPath[0] && (q.med ?? 0) < (p.med ?? 0)));
}

/**
 * The RFC 4271 decision process as routers commonly run it (vendor extras such
 * as Cisco's weight are left out). `decidedBy` is the step that removed the last rival.
 */
export function bestPath(paths: readonly BgpPath[]): { best: BgpPath; decidedBy: BgpStep } {
  if (paths.length === 0) throw new RangeError("no paths");
  const steps: readonly [BgpStep, (ps: readonly BgpPath[]) => BgpPath[]][] = [
    ["local preference", (ps) => lowest(ps, (p) => -p.localPref)],
    ["AS_PATH length", (ps) => lowest(ps, (p) => p.asPath.length)],
    ["origin", (ps) => lowest(ps, (p) => ORIGIN_RANK[p.origin])],
    ["MED", byMed],
    ["eBGP over iBGP", (ps) => lowest(ps, (p) => (p.ebgp ? 0 : 1))],
    ["IGP cost", (ps) => lowest(ps, (p) => p.igpCost)],
    ["router ID", (ps) => lowest(ps, (p) => parseIp(p.routerId))],
  ];
  let left = [...paths];
  let decidedBy: BgpStep = "only path";
  for (const [step, keep] of steps) {
    if (left.length === 1) break;
    const next = keep(left);
    if (next.length < left.length) decidedBy = step;
    left = next;
  }
  return { best: left[0], decidedBy };
}

/** What the neighbour is to us. "self" marks a route we originate. */
export type Relation = "customer" | "peer" | "provider";

/**
 * The usual commercial export policy (Gao-Rexford): our own and customer routes
 * go to everyone; routes from a peer or provider go only to customers.
 */
export function mayExport(learnedFrom: Relation | "self", to: Relation): boolean {
  return learnedFrom === "self" || learnedFrom === "customer" || to === "customer";
}

/** One hop an announcement takes: what the receiver is to the sender. */
export type Hop = Relation;

/**
 * An announcement's journey as the relation of each receiver to its sender
 * (from the origin outwards). Returns the index of the first hop that leaks, or null.
 */
export function firstLeak(hops: readonly Hop[]): number | null {
  let learnedFrom: Relation | "self" = "self";
  for (let i = 0; i < hops.length; i++) {
    if (!mayExport(learnedFrom, hops[i])) return i;
    // If I sent to my provider, the provider learned it from a customer, and so on.
    learnedFrom = hops[i] === "provider" ? "customer" : hops[i] === "customer" ? "provider" : "peer";
  }
  return null;
}

export interface Announcement {
  prefix: string;
  originAs: number;
}

/**
 * Where a packet to `dest` goes: longest matching prefix among the announcements,
 * after dropping RPKI-invalid ones when the router enforces origin validation.
 * Equal lengths are left to BGP policy, so the first listed wins here.
 */
export function selectRoute(dest: string, routes: readonly Announcement[], roas: readonly Roa[], enforceRov: boolean): Announcement | null {
  const ip = parseIp(dest);
  let best: Announcement | null = null;
  let bestLen = -1;
  for (const r of routes) {
    const c = parseCidr(r.prefix);
    const mask = c.prefix === 0 ? 0 : (0xffffffff << (32 - c.prefix)) >>> 0;
    if (((ip & mask) >>> 0) !== c.network) continue;
    if (enforceRov && validateRoute(r, roas) === "invalid") continue;
    if (c.prefix > bestLen) {
      best = r;
      bestLen = c.prefix;
    }
  }
  return best;
}

export interface Zone {
  name: string;
  /** The zone publishes DNSKEY and RRSIG records. */
  signed: boolean;
  /** The parent holds a DS record for this zone. */
  ds: boolean;
  /** The parent's DS digest matches one of this zone's DNSKEYs. */
  dsMatches: boolean;
  /** The signatures are inside their validity window. */
  sigValid: boolean;
}

export type DnssecStatus = "secure" | "insecure" | "bogus";

/**
 * A validating resolver walking down from the trusted root (RFC 4035 4.3).
 * `zones` lists the delegations below the root, top first. No DS at a
 * delegation ends the chain (insecure, assuming the absence is itself signed);
 * a DS that cannot be matched by valid signatures is bogus.
 */
export function dnssecStatus(zones: readonly Zone[]): DnssecStatus {
  for (const z of zones) {
    if (!z.ds) return "insecure";
    if (!z.signed || !z.dsMatches || !z.sigValid) return "bogus";
  }
  return "secure";
}

/** Signal speed in fibre used throughout: about two thirds of c, 200 km per millisecond. */
export const FIBRE_KM_PER_MS = 200;

export const oneWayMs = (km: number): number => km / FIBRE_KM_PER_MS;
export const rttMs = (km: number): number => 2 * oneWayMs(km);

export type Setup = "tcp+tls1.3" | "quic";

/** Round trips before the first response byte on a new connection (no 0-RTT): handshakes plus the request itself. */
export const firstByteRtts = (setup: Setup): number => (setup === "quic" ? 2 : 3);

/** Time to first byte over `km` of fibre, ignoring server and queueing time. */
export const firstByteMs = (km: number, setup: Setup): number => firstByteRtts(setup) * rttMs(km);

/**
 * 95th-percentile billing: sort the samples, discard the top 5% and bill the
 * highest one left (nearest-rank percentile).
 */
export function percentile95(samples: readonly number[]): number {
  if (samples.length === 0) throw new RangeError("no samples");
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil((samples.length * 95) / 100) - 1];
}
